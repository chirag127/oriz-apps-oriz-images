// Pure QR payload builders — migrated from chirag127/oriz-qr and expanded with parser helpers.

export type WifiEnc = 'WPA' | 'WEP' | 'nopass';

/** Escape reserved chars in WIFI: / MECARD-style payloads (\ ; , : "). */
export function escapeMecard(v: string): string {
  return v.replace(/([\\;,:"])/g, '\\$1');
}

export interface WifiInput {
  readonly ssid: string;
  readonly password?: string;
  readonly encryption?: WifiEnc;
  readonly hidden?: boolean;
}

/** WIFI:T:WPA;S:ssid;P:pass;H:true;; */
export function buildWifi({ ssid, password = '', encryption = 'WPA', hidden = false }: WifiInput): string {
  const cleanSsid = ssid.trim();
  if (!cleanSsid) return '';
  const enc = encryption === 'nopass' ? 'nopass' : encryption;
  const parts = [`T:${enc}`, `S:${escapeMecard(cleanSsid)}`];
  if (enc !== 'nopass') parts.push(`P:${escapeMecard(password)}`);
  if (hidden) parts.push('H:true');
  return `WIFI:${parts.join(';')};;`;
}

export interface VcardInput {
  readonly firstName?: string;
  readonly lastName?: string;
  readonly org?: string;
  readonly title?: string;
  readonly phone?: string;
  readonly email?: string;
  readonly url?: string;
  readonly address?: string;
}

/** vCard 3.0 contact payload. */
export function buildVcard(i: VcardInput): string {
  const first = (i.firstName ?? '').trim();
  const last = (i.lastName ?? '').trim();
  const hasAny =
    first ||
    last ||
    i.org?.trim() ||
    i.title?.trim() ||
    i.phone?.trim() ||
    i.email?.trim() ||
    i.url?.trim() ||
    i.address?.trim();
  if (!hasAny) return '';
  const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
  lines.push(`N:${last};${first};;;`);
  const fn = [first, last].filter(Boolean).join(' ');
  if (fn) lines.push(`FN:${fn}`);
  if (i.org?.trim()) lines.push(`ORG:${i.org.trim()}`);
  if (i.title?.trim()) lines.push(`TITLE:${i.title.trim()}`);
  if (i.phone?.trim()) lines.push(`TEL;TYPE=CELL:${i.phone.trim()}`);
  if (i.email?.trim()) lines.push(`EMAIL:${i.email.trim()}`);
  if (i.url?.trim()) lines.push(`URL:${i.url.trim()}`);
  if (i.address?.trim()) lines.push(`ADR:;;${i.address.trim()};;;;`);
  lines.push('END:VCARD');
  return lines.join('\n');
}

export interface UpiInput {
  readonly pa: string;
  readonly pn?: string;
  readonly am?: string;
  readonly cu?: string;
  readonly tn?: string;
}

/** upi://pay?pa=...&pn=...&am=...&cu=INR&tn=... (BharatQR / UPI intent). */
export function buildUpi({ pa, pn, am, cu = 'INR', tn }: UpiInput): string {
  const vpa = pa.trim();
  if (!vpa) return '';
  const q = new URLSearchParams();
  q.set('pa', vpa);
  if (pn?.trim()) q.set('pn', pn.trim());
  if (am != null && String(am).trim() !== '') q.set('am', String(am).trim());
  if (cu?.trim()) q.set('cu', cu.trim());
  if (tn?.trim()) q.set('tn', tn.trim());
  return `upi://pay?${q.toString()}`;
}

export interface EmailInput {
  readonly to: string;
  readonly subject?: string;
  readonly body?: string;
}

/** mailto:to?subject=...&body=... */
export function buildEmail({ to, subject, body }: EmailInput): string {
  const addr = to.trim();
  if (!addr) return '';
  const q = new URLSearchParams();
  if (subject?.trim()) q.set('subject', subject.trim());
  if (body?.trim()) q.set('body', body.trim());
  const qs = q.toString();
  return `mailto:${addr}${qs ? `?${qs}` : ''}`;
}

export interface SmsInput {
  readonly to: string;
  readonly body?: string;
}

/** SMSTO:number:message */
export function buildSms({ to, body }: SmsInput): string {
  const num = to.trim();
  if (!num) return '';
  return body?.trim() ? `SMSTO:${num}:${body.trim()}` : `SMSTO:${num}`;
}

export function buildText(raw: string): string {
  return raw;
}

/** Normalize a URL — add https:// if the user omitted a scheme. */
export function buildUrl(raw: string): string {
  const v = raw.trim();
  if (!v) return '';
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v) || /^(mailto|tel|upi|sms|geo|bitcoin):/i.test(v)) return v;
  return `https://${v}`;
}

export type PayloadType = 'url' | 'text' | 'wifi' | 'vcard' | 'upi' | 'email' | 'sms';

export const PAYLOAD_TYPES: readonly { readonly id: PayloadType; readonly label: string }[] = [
  { id: 'url', label: 'URL' },
  { id: 'upi', label: 'UPI' },
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'vcard', label: 'Contact' },
  { id: 'text', label: 'Text' },
  { id: 'email', label: 'Email' },
  { id: 'sms', label: 'SMS' },
];

export type QrFields = Record<string, string | boolean>;

export function encodePayload(type: PayloadType, f: QrFields): string {
  const str = (k: string): string => (typeof f[k] === 'string' ? f[k] : '');
  switch (type) {
    case 'text':
      return buildText(str('text'));
    case 'url':
      return buildUrl(str('url'));
    case 'wifi':
      return buildWifi({
        ssid: str('ssid'),
        password: str('password'),
        encryption: (str('encryption') || 'WPA') as WifiEnc,
        hidden: f.hidden === true,
      });
    case 'vcard':
      return buildVcard({
        firstName: str('firstName'),
        lastName: str('lastName'),
        org: str('org'),
        title: str('title'),
        phone: str('phone'),
        email: str('email'),
        url: str('url'),
        address: str('address'),
      });
    case 'upi':
      return buildUpi({ pa: str('pa'), pn: str('pn'), am: str('am'), tn: str('tn') });
    case 'email':
      return buildEmail({ to: str('to'), subject: str('subject'), body: str('body') });
    case 'sms':
      return buildSms({ to: str('to'), body: str('body') });
  }
}

export interface ParsedQrIntent {
  readonly type: PayloadType;
  readonly fields: QrFields;
}

export const QR_AI_INSTRUCTION = [
  'Convert the user request into a compact JSON object for a QR code.',
  'Format: {"type":"url|text|wifi|vcard|upi|email|sms","fields":{...}}.',
  'Field keys: url:{url}; text:{text}; wifi:{ssid,password,encryption:"WPA"|"WEP"|"nopass",hidden:boolean};',
  'vcard:{firstName,lastName,org,title,phone,email,url,address}; upi:{pa,pn,am,tn}; email:{to,subject,body}; sms:{to,body}.',
  'Return raw JSON only, no markdown fences.',
].join(' ');

/** Parse an AI JSON response safely into a typed QR payload intent. */
export function parseQrAiIntent(raw: string): ParsedQrIntent | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as {
      type?: unknown;
      fields?: unknown;
    };
    const valid = PAYLOAD_TYPES.some((t) => t.id === parsed.type);
    if (!valid || typeof parsed.fields !== 'object' || parsed.fields === null) return null;
    const fields: QrFields = {};
    for (const [k, v] of Object.entries(parsed.fields as Record<string, unknown>)) {
      if (typeof v === 'string' || typeof v === 'boolean') fields[k] = v;
      else if (typeof v === 'number') fields[k] = String(v);
    }
    return { type: parsed.type as PayloadType, fields };
  } catch {
    return null;
  }
}

/** Check whether a scanned barcode value is a safe navigable link. */
export function isSafeActionLink(raw: string): boolean {
  const trimmed = raw.trim();
  return /^(https?:\/\/|mailto:|tel:|upi:\/\/|sms:)/i.test(trimmed);
}
