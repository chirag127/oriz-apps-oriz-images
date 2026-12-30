// Tool registry for Oriz Images: single source of truth for sidebar nav, home hub, sitemap, SEO and pages.
import type { FaqItem } from '@chirag127/oriz-seo';

export type ImageToolGroupId = 'optimize' | 'photos' | 'ai' | 'qr';

export type ImageToolSlug =
  | 'compress'
  | 'resize'
  | 'crop'
  | 'convert'
  | 'passport-photo'
  | 'exif'
  | 'background-remove'
  | 'ocr'
  | 'alt-text'
  | 'generate'
  | 'qr'
  | 'qr-scan';

export interface ImageToolDef {
  readonly slug: ImageToolSlug;
  readonly group: ImageToolGroupId;
  readonly name: string;
  readonly shortName: string;
  readonly tagline: string;
  readonly description: string;
  readonly howToTitle: string;
  readonly steps: readonly { readonly title: string; readonly text: string }[];
  readonly faqs: readonly FaqItem[];
  readonly related: readonly ImageToolSlug[];
  /** Suppresses AdSlot on AI-output screens per round 21 AdSense policy. */
  readonly noAds?: boolean;
}

export const IMAGE_GROUPS: readonly { readonly id: ImageToolGroupId; readonly title: string }[] = [
  { id: 'optimize', title: 'Optimize & convert' },
  { id: 'photos', title: 'Photos & privacy' },
  { id: 'ai', title: 'OCR & AI vision' },
  { id: 'qr', title: 'QR & barcodes' },
];

export const IMAGE_TOOLS: readonly ImageToolDef[] = [
  {
    slug: 'compress',
    group: 'optimize',
    name: 'Compress image to target KB',
    shortName: 'Compress to KB',
    tagline: 'Shrink JPEG, WebP, PNG or AVIF images to an exact KB cap for forms and exam portals.',
    description:
      'Compress images to 20 KB, 50 KB, 100 KB, 200 KB or any custom size in your browser with binary-search quality tuning. Supports batch compression to ZIP with zero uploads.',
    howToTitle: 'How to compress an image to a target KB size',
    steps: [
      {
        title: 'Add one or more images',
        text: 'Drop JPEG, PNG, WebP or HEIC files into the tool. Nothing leaves your device.',
      },
      {
        title: 'Pick a target KB or quality',
        text: 'Choose a preset like 20 KB, 50 KB or 200 KB, or drag the quality slider.',
      },
      {
        title: 'Compare and download',
        text: 'Slide the before/after preview and download one file or a ZIP archive.',
      },
    ],
    faqs: [
      {
        question: 'How does target-KB compression hit exact limits like 20 KB or 50 KB?',
        answer:
          'The tool runs a fast binary search over encoder quality and, if needed, scales down dimensions step by step until the file fits under your KB cap.',
      },
      {
        question: 'Are my photos uploaded to a server?',
        answer: 'No. Every encode happens locally in your browser using Canvas, pica and WebAssembly codecs.',
      },
      {
        question: 'Can I compress multiple images at once?',
        answer: 'Yes. Drop a batch of files and download them all together in a single ZIP archive.',
      },
    ],
    related: ['passport-photo', 'resize', 'convert', 'exif'],
  },
  {
    slug: 'resize',
    group: 'optimize',
    name: 'Resize & batch resize images',
    shortName: 'Resize & batch',
    tagline: 'Resize photos by pixel box, exact dimensions or percentage with Lanczos resampling.',
    description:
      'High-quality browser image resizer powered by pica Lanczos resampling in a Web Worker. Resize one photo or a whole batch and download as ZIP without uploading.',
    howToTitle: 'How to resize images in your browser',
    steps: [
      { title: 'Drop your images', text: 'Select one image or a folder of photos to resize together.' },
      {
        title: 'Set dimensions or scale',
        text: 'Fit inside a max width and height box, or scale by a percentage.',
      },
      {
        title: 'Download resized files',
        text: 'Inspect the before/after comparison and save individual images or a ZIP.',
      },
    ],
    faqs: [
      {
        question: 'Why does pica look sharper than plain canvas resizing?',
        answer:
          'Pica uses multi-pass Lanczos filtering with optional unsharp masking in a Web Worker instead of coarse browser downscaling.',
      },
      {
        question: 'Will resizing stretch my image?',
        answer:
          'Fit-box and percentage modes always preserve your aspect ratio. Upscaling stays off unless you enable it.',
      },
    ],
    related: ['compress', 'crop', 'passport-photo', 'convert'],
  },
  {
    slug: 'crop',
    group: 'optimize',
    name: 'Crop, rotate & flip image',
    shortName: 'Crop & rotate',
    tagline: 'Drag or type an exact crop box, lock aspect ratios, and rotate or flip photos locally.',
    description:
      'Crop images visually with pointer or keyboard controls, lock 1:1, 4:3, 16:9 or 3.5×4.5 ratios, and rotate or flip photos completely offline in your browser.',
    howToTitle: 'How to crop and rotate an image',
    steps: [
      { title: 'Open a photo', text: 'Drop any PNG, JPEG, WebP or HEIC photo onto the canvas.' },
      {
        title: 'Adjust crop and orientation',
        text: 'Pick an aspect ratio preset, drag the frame, or rotate 90 degrees.',
      },
      {
        title: 'Export cleanly',
        text: 'Choose JPEG, PNG or WebP and download the cropped result with EXIF stripped.',
      },
    ],
    faqs: [
      {
        question: 'Can I set exact pixel coordinates for my crop?',
        answer: 'Yes. Both the visual overlay and numeric X, Y, width and height inputs stay in sync.',
      },
      {
        question: 'Does cropping strip GPS and camera metadata?',
        answer: 'Yes. Re-encoding through canvas removes EXIF, GPS location and camera serial tags.',
      },
    ],
    related: ['passport-photo', 'resize', 'compress', 'exif'],
  },
  {
    slug: 'convert',
    group: 'optimize',
    name: 'Image format converter (HEIC, AVIF, WebP, PNG, JPG)',
    shortName: 'Format converter',
    tagline: 'Convert iPhone HEIC/HEIF photos and standard images to JPG, PNG, WebP or AVIF.',
    description:
      'Convert HEIC, PNG, JPEG, WebP and GIF images to JPG, PNG, WebP or AVIF in your browser using heic-to and jSquash AVIF WASM. Batch convert and download as ZIP.',
    howToTitle: 'How to convert image formats including HEIC and AVIF',
    steps: [
      {
        title: 'Add images or HEIC files',
        text: 'Drop one or more photos, including iPhone .heic and .heif files.',
      },
      { title: 'Choose output format', text: 'Select JPEG, PNG, WebP or AVIF and set the quality level.' },
      {
        title: 'Convert and download',
        text: 'Save the converted image or download all files in a single ZIP.',
      },
    ],
    faqs: [
      {
        question: 'Does HEIC conversion work without uploading my iPhone photos?',
        answer: 'Yes. The heic-to WebAssembly decoder runs entirely inside your browser tab.',
      },
      {
        question: 'How does AVIF encoding work in browsers that do not support canvas AVIF?',
        answer: 'The tool loads the jSquash libavif WebAssembly encoder from our own origin on demand.',
      },
    ],
    related: ['compress', 'resize', 'exif', 'background-remove'],
  },
  {
    slug: 'passport-photo',
    group: 'photos',
    name: 'Passport & Indian exam photo sizer',
    shortName: 'Passport & exam photo',
    tagline: 'Size photos and signatures for IBPS, UPSC, SSC, PAN, Indian Passport and US DS-160.',
    description:
      'Resize and compress photos and signatures to exact pixels, centimetres and KB caps for IBPS, UPSC, SSC, PAN card, Indian Passport and US DS-160 visa portals. Optional 4×6 print sheet.',
    howToTitle: 'How to size a passport or exam portal photo',
    steps: [
      {
        title: 'Choose an exam or ID preset',
        text: 'Pick IBPS, UPSC, SSC, PAN, Indian Passport, US DS-160 or custom pixels and KB.',
      },
      {
        title: 'Upload and center your face',
        text: 'Drop your photo and adjust horizontal/vertical framing or background color.',
      },
      {
        title: 'Download portal JPG or print sheet',
        text: 'Download an exact-KB JPG ready to upload, or a 4×6 inch printable sheet.',
      },
    ],
    faqs: [
      {
        question: 'What if my exam notification updates its pixel or KB requirement?',
        answer:
          'Every preset populates editable width, height and max KB inputs so you can match any current official notice.',
      },
      {
        question: 'Does this work for signatures too?',
        answer:
          'Yes. Pick the IBPS Signature preset (140 × 60 px, 10–20 KB) or enter custom signature dimensions.',
      },
    ],
    related: ['compress', 'crop', 'background-remove', 'exif'],
  },
  {
    slug: 'exif',
    group: 'photos',
    name: 'EXIF metadata viewer, stripper & smart tags',
    shortName: 'EXIF & smart tags',
    tagline: 'Inspect camera and GPS EXIF data, scrub it clean, and get color and filename tags.',
    description:
      'Read camera, lens, timestamp and GPS EXIF metadata locally, strip every tag before sharing online, and generate deterministic tags and filenames from date, size and OKLCH colors.',
    howToTitle: 'How to view and remove EXIF metadata from a photo',
    steps: [
      {
        title: 'Load a photo',
        text: 'Drop a JPEG, PNG, WebP or HEIC image to inspect its embedded metadata.',
      },
      {
        title: 'Review tags and GPS warning',
        text: 'Check camera model, capture date, GPS coordinates and extracted color swatches.',
      },
      {
        title: 'Download a clean copy',
        text: 'Click Strip EXIF to re-encode the image without GPS or camera metadata.',
      },
    ],
    faqs: [
      {
        question: 'How are smart tags and filename suggestions generated without AI?',
        answer:
          'The tool combines your capture date, pixel resolution, orientation and dominant OKLCH colors locally in JavaScript.',
      },
      {
        question: 'Is GPS data completely gone after stripping?',
        answer:
          'Yes. Re-encoding pixels through canvas writes a brand-new image file with no EXIF, IPTC or XMP segments.',
      },
    ],
    related: ['compress', 'convert', 'passport-photo', 'ocr'],
  },
  {
    slug: 'background-remove',
    group: 'photos',
    name: 'On-device background remover',
    shortName: 'Remove background',
    tagline: 'Cut out subjects in your browser with MODNet (6.6 MB) or opt-in BiRefNet HD.',
    description:
      'Remove photo backgrounds locally using transformers.js (MODNet 6.6 MB default or BiRefNet-lite 114.5 MB WebGPU HD). Model downloads only after you tap; images stay on device.',
    howToTitle: 'How to remove an image background on your device',
    steps: [
      {
        title: 'Download the model once',
        text: 'Tap Download MODNet (6.6 MB) or opt into BiRefNet HD. The browser caches it locally.',
      },
      {
        title: 'Drop your photo',
        text: 'Select a portrait or product photo. Pixels never leave your computer or phone.',
      },
      {
        title: 'Pick transparent or solid background',
        text: 'Export a transparent PNG or place the subject on white or any custom color.',
      },
    ],
    faqs: [
      {
        question: 'Why does it ask me to tap Download first?',
        answer:
          'To respect mobile data plans and Data Saver, no AI model ever downloads automatically on page load.',
      },
      {
        question: 'Which model should I pick?',
        answer:
          'MODNet (6.6 MB) runs fast on phones and laptops for portraits. BiRefNet-lite (114.5 MB, WebGPU) gives finer edges for objects.',
      },
    ],
    related: ['passport-photo', 'crop', 'convert', 'alt-text'],
  },
  {
    slug: 'ocr',
    group: 'ai',
    name: 'Image to text (OCR)',
    shortName: 'OCR text extract',
    tagline: 'Extract text from screenshots, scans and photos in English and 10 Indian languages.',
    description:
      'Run private on-device OCR with Tesseract.js in English, Hindi, Bengali, Tamil, Telugu, Marathi, Kannada, Gujarati, Malayalam, Punjabi and Urdu. No image upload.',
    howToTitle: 'How to extract text from an image with OCR',
    steps: [
      {
        title: 'Pick the text language',
        text: 'Choose English or an Indian language and tap to download its compact language pack once.',
      },
      { title: 'Drop an image or screenshot', text: 'Load a scan, receipt, page photo or screenshot.' },
      {
        title: 'Copy or download the text',
        text: 'Edit the extracted text in place, copy it to clipboard, or save as a .txt file.',
      },
    ],
    faqs: [
      {
        question: 'Which Indian languages are supported?',
        answer:
          'Hindi, Bengali, Tamil, Telugu, Marathi, Kannada, Gujarati, Malayalam, Punjabi and Urdu alongside English.',
      },
      {
        question: 'Does OCR send my document to the cloud?',
        answer:
          'No. Both the Tesseract WebAssembly engine and the language model run strictly inside your browser.',
      },
    ],
    related: ['alt-text', 'exif', 'crop', 'qr-scan'],
  },
  {
    slug: 'alt-text',
    group: 'ai',
    name: 'Alt text & image caption generator',
    shortName: 'Alt text & caption',
    tagline: 'Write accessible alt text with Chrome built-in AI, on-device SmolVLM or an eligible vision provider.',
    description:
      'Generate concise, accessible alt text and captions for images using Chrome Prompt API, opt-in on-device SmolVLM-256M, or your configured AI provider in Settings.',
    howToTitle: 'How to generate accessible alt text for an image',
    steps: [
      { title: 'Load an image', text: 'Drop the photo or graphic you need to describe.' },
      {
        title: 'Choose a vision mode',
        text: 'Use Chrome built-in AI, download SmolVLM-256M on device, or use an eligible configured vision provider.',
      },
      {
        title: 'Refine and copy',
        text: 'Edit the alt text, shorten it with AI assist, and copy plain text or an HTML img snippet.',
      },
    ],
    faqs: [
      {
        question: 'Can I generate alt text completely offline?',
        answer:
          'Yes. Use Chrome built-in Prompt API where supported, or opt in to download SmolVLM-256M (about 189 MB, Wi-Fi recommended).',
      },
      {
        question: 'Why are no ads shown on the AI output panel?',
        answer: 'We keep AI-generated output areas ad-free for policy compliance and clean reading.',
      },
    ],
    related: ['ocr', 'exif', 'generate', 'background-remove'],
    noAds: true,
  },
  {
    slug: 'generate',
    group: 'ai',
    name: 'AI image generator',
    shortName: 'AI image generator',
    tagline: 'Create illustrations and concept art with keyless Pollinations image generation.',
    description:
      'Generate images from a text prompt using Pollinations with the safety filter on, size presets, seed control and an AI prompt improver. Free, no account needed.',
    howToTitle: 'How to generate an AI image from a prompt',
    steps: [
      {
        title: 'Describe the image',
        text: 'Write a clear prompt or tap AI assist to expand a short idea into visual detail.',
      },
      {
        title: 'Pick size and style',
        text: 'Choose square, landscape or portrait dimensions and an optional seed.',
      },
      {
        title: 'Generate and download',
        text: 'Accept the once-per-device AI notice, generate the image and save it as PNG or JPEG.',
      },
    ],
    faqs: [
      {
        question: 'Where is my prompt sent when generating an image?',
        answer:
          'Image prompts are sent to Pollinations (image.pollinations.ai) with safe=true enabled. Do not enter private or personal information.',
      },
      {
        question: 'Why might generation ask me to retry?',
        answer:
          'Free keyless image services apply rate limits per network. Waiting a few seconds or changing the seed usually resolves it.',
      },
    ],
    related: ['alt-text', 'resize', 'compress', 'convert'],
    noAds: true,
  },
  {
    slug: 'qr',
    group: 'qr',
    name: 'QR code generator (URL, UPI, Wi-Fi, Contact)',
    shortName: 'QR generator',
    tagline: 'Create clean SVG and PNG QR codes for links, UPI payments, Wi-Fi, contacts, email and SMS.',
    description:
      'Free browser-only QR code maker powered by uqr. Supports URL, BharatQR/UPI payments, Wi-Fi credentials, vCard contacts, custom colors with contrast check, logo overlay and SVG/PNG export.',
    howToTitle: 'How to create a custom QR code',
    steps: [
      {
        title: 'Pick a QR type',
        text: 'Choose URL, UPI, Wi-Fi, Contact (vCard), Text, Email or SMS, or describe it with AI assist.',
      },
      {
        title: 'Customize style and logo',
        text: 'Set ink and paper colors (checked for scannable contrast), error correction and an optional center logo.',
      },
      {
        title: 'Download PNG or vector SVG',
        text: 'Export a crisp SVG for print or a 512 px PNG for digital sharing.',
      },
    ],
    faqs: [
      {
        question: 'Do these QR codes ever expire?',
        answer:
          'Never. They are static QR codes that encode your data directly with no redirect service or tracking link.',
      },
      {
        question: 'What contrast ratio should I keep so phones can scan my QR?',
        answer:
          'Keep a dark foreground on a light background with at least 4.5:1 WCAG contrast, and use High/Max error correction when adding a logo.',
      },
    ],
    related: ['qr-scan', 'convert', 'resize', 'compress'],
  },
  {
    slug: 'qr-scan',
    group: 'qr',
    name: 'QR & barcode scanner',
    shortName: 'QR & barcode scan',
    tagline: 'Scan QR codes and barcodes from your camera or any image file with ZXing WebAssembly.',
    description:
      'Decode QR codes, EAN-13, UPC-A, Code 128, PDF417 and Data Matrix barcodes from your webcam or uploaded images locally using barcode-detector and same-origin ZXing WASM.',
    howToTitle: 'How to scan a QR code or barcode in your browser',
    steps: [
      {
        title: 'Choose camera or image file',
        text: 'Start your device camera or drop a screenshot or photo containing a code.',
      },
      {
        title: 'Decode locally',
        text: 'The browser detects QR and 1D/2D barcodes without sending frames to any server.',
      },
      {
        title: 'Copy or open safely',
        text: 'Review the decoded text and format before copying or opening a link.',
      },
    ],
    faqs: [
      {
        question: 'Which barcode formats are supported?',
        answer:
          'QR Code, EAN-13, EAN-8, UPC-A, UPC-E, Code 128, Code 39, ITF, Aztec, Data Matrix and PDF417.',
      },
      {
        question: 'Does the camera feed leave my device?',
        answer:
          'No. Video frames are decoded strictly inside your browser tab and stop immediately when you close or pause scanning.',
      },
    ],
    related: ['qr', 'ocr', 'crop', 'exif'],
  },
];

const BY_SLUG = new Map<ImageToolSlug, ImageToolDef>(IMAGE_TOOLS.map((t) => [t.slug, t]));

export function getImageTool(slug: ImageToolSlug): ImageToolDef {
  const tool = BY_SLUG.get(slug);
  if (!tool) throw new Error(`Unknown image tool: ${slug}`);
  return tool;
}

export function toolHref(slug: ImageToolSlug): string {
  return `/${slug}/`;
}

export function getRelatedImageTools(slug: ImageToolSlug): readonly ImageToolDef[] {
  return getImageTool(slug).related.map(getImageTool);
}
