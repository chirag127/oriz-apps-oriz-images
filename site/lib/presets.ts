// Presets for Indian exam portals, ID documents and visa photos.
// Users can always override width, height, DPI and max KB if a notification changes.

export interface PhotoPreset {
  readonly id: string;
  readonly name: string;
  readonly category: 'exam' | 'id' | 'visa';
  readonly widthPx: number;
  readonly heightPx: number;
  readonly physicalLabel: string;
  readonly dpi: number;
  readonly minKb?: number;
  readonly maxKb: number;
  readonly background: string;
  readonly note: string;
}

export const PHOTO_PRESETS: readonly PhotoPreset[] = [
  {
    id: 'ibps-photo',
    name: 'IBPS Photo',
    category: 'exam',
    widthPx: 200,
    heightPx: 230,
    physicalLabel: '3.5 × 4.5 cm',
    dpi: 200,
    minKb: 20,
    maxKb: 50,
    background: '#ffffff',
    note: 'IBPS guideline: 200 × 230 px preferred, 20–50 KB JPG.',
  },
  {
    id: 'ibps-sign',
    name: 'IBPS Signature',
    category: 'exam',
    widthPx: 140,
    heightPx: 60,
    physicalLabel: '140 × 60 px',
    dpi: 200,
    minKb: 10,
    maxKb: 20,
    background: '#ffffff',
    note: 'IBPS guideline: 140 × 60 px preferred, 10–20 KB JPG on white paper.',
  },
  {
    id: 'upsc-photo',
    name: 'UPSC Online Photo',
    category: 'exam',
    widthPx: 550,
    heightPx: 550,
    physicalLabel: 'Square (550 × 550 px)',
    dpi: 300,
    minKb: 20,
    maxKb: 200,
    background: '#ffffff',
    note: 'UPSC guideline: 20–200 KB JPG. Adjust dimensions if your exam notice lists a specific pixel box.',
  },
  {
    id: 'ssc-photo',
    name: 'SSC Photo (3.5 × 4.5 cm)',
    category: 'exam',
    widthPx: 413,
    heightPx: 531,
    physicalLabel: '3.5 × 4.5 cm @ 300 DPI',
    dpi: 300,
    minKb: 20,
    maxKb: 50,
    background: '#ffffff',
    note: 'Common SSC dimensions (3.5 × 4.5 cm, 20–50 KB JPG). Verify with your active SSC notice.',
  },
  {
    id: 'pan-photo',
    name: 'PAN Card Photo (2.5 × 3.5 cm)',
    category: 'id',
    widthPx: 213,
    heightPx: 213,
    physicalLabel: '2.5 × 3.5 cm / 213 × 213 px',
    dpi: 200,
    maxKb: 50,
    background: '#ffffff',
    note: 'Common PAN portal preset (200 DPI, max 50 KB JPG). Edit width/height for Protean or UTIITSL as needed.',
  },
  {
    id: 'india-passport',
    name: 'Indian Passport (2 × 2 in)',
    category: 'id',
    widthPx: 600,
    heightPx: 600,
    physicalLabel: '51 × 51 mm (2 × 2 in @ 300 DPI)',
    dpi: 300,
    maxKb: 200,
    background: '#ffffff',
    note: 'Standard 2 × 2 inch square passport photo on a plain white background.',
  },
  {
    id: 'us-ds160',
    name: 'US Visa DS-160',
    category: 'visa',
    widthPx: 600,
    heightPx: 600,
    physicalLabel: '600 × 600 px (Square)',
    dpi: 300,
    maxKb: 240,
    background: '#ffffff',
    note: 'U.S. Department of State: square 600 × 600 to 1200 × 1200 px, JPEG, max 240 KB.',
  },
  {
    id: 'schengen-visa',
    name: 'Schengen / EU / UK Visa',
    category: 'visa',
    widthPx: 413,
    heightPx: 531,
    physicalLabel: '35 × 45 mm @ 300 DPI',
    dpi: 300,
    maxKb: 200,
    background: '#f5f5f5',
    note: 'Standard 35 × 45 mm biometric visa photo at 300 DPI.',
  },
];

export const TARGET_KB_PRESETS = [20, 50, 100, 200, 500, 1024] as const;

export function getPhotoPreset(id: string): PhotoPreset {
  return PHOTO_PRESETS.find((p) => p.id === id) ?? (PHOTO_PRESETS[0] as PhotoPreset);
}
