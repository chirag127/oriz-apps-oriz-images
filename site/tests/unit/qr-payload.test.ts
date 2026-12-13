import { describe, expect, it } from 'vitest';
import {
  buildEmail,
  buildSms,
  buildUpi,
  buildUrl,
  buildVcard,
  buildWifi,
  encodePayload,
  escapeMecard,
  isSafeActionLink,
  parseQrAiIntent,
} from '@/lib/qr-payload';

describe('QR payload builders', () => {
  it('escapes MECARD characters', () => {
    expect(escapeMecard('a;b,c:d"e\\f')).toBe('a\\;b\\,c\\:d\\"e\\\\f');
  });
  it('builds Wi-Fi payloads', () => {
    expect(buildWifi({ ssid: 'Cafe;Net', password: 'p:w' })).toBe('WIFI:T:WPA;S:Cafe\\;Net;P:p\\:w;;');
    expect(buildWifi({ ssid: 'Open', encryption: 'nopass', hidden: true })).toBe(
      'WIFI:T:nopass;S:Open;H:true;;',
    );
    expect(buildWifi({ ssid: '  ' })).toBe('');
  });
  it('builds vCard 3.0', () => {
    const v = buildVcard({ firstName: 'Asha', lastName: 'Rao', phone: '+91 98765 43210' });
    expect(v).toContain('BEGIN:VCARD');
    expect(v).toContain('N:Rao;Asha;;;');
    expect(v).toContain('FN:Asha Rao');
    expect(v).toContain('TEL;TYPE=CELL:+91 98765 43210');
    expect(buildVcard({})).toBe('');
  });
  it('builds UPI intents', () => {
    expect(buildUpi({ pa: 'shop@upi', pn: 'Shop Name', am: '199.50', tn: 'Tea' })).toBe(
      'upi://pay?pa=shop%40upi&pn=Shop+Name&am=199.50&cu=INR&tn=Tea',
    );
    expect(buildUpi({ pa: '' })).toBe('');
  });
  it('builds URL, email and SMS', () => {
    expect(buildUrl('oriz.in')).toBe('https://oriz.in');
    expect(buildUrl('http://x.y')).toBe('http://x.y');
    expect(buildUrl('upi://pay?pa=a')).toBe('upi://pay?pa=a');
    expect(buildEmail({ to: 'a@b.in', subject: 'Hi' })).toBe('mailto:a@b.in?subject=Hi');
    expect(buildSms({ to: '+911234', body: 'Hello' })).toBe('SMSTO:+911234:Hello');
    expect(encodePayload('url', { url: '' })).toBe('');
  });
});

describe('parseQrAiIntent', () => {
  it('parses fenced JSON and coerces numbers', () => {
    const r = parseQrAiIntent('```json\n{"type":"upi","fields":{"pa":"a@b","am":100}}\n```');
    expect(r).toEqual({ type: 'upi', fields: { pa: 'a@b', am: '100' } });
  });
  it('rejects unknown types and broken JSON', () => {
    expect(parseQrAiIntent('{"type":"fax","fields":{}}')).toBeNull();
    expect(parseQrAiIntent('no json here')).toBeNull();
    expect(parseQrAiIntent('{"type":"url",')).toBeNull();
  });
});

describe('isSafeActionLink', () => {
  it('allows only known schemes', () => {
    expect(isSafeActionLink('https://oriz.in')).toBe(true);
    expect(isSafeActionLink('upi://pay?pa=a')).toBe(true);
    expect(isSafeActionLink('javascript:alert(1)')).toBe(false);
    expect(isSafeActionLink('WIFI:T:WPA;S:x;;')).toBe(false);
  });
});
