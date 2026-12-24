# Oriz Images

Free image tools that run in your browser, at [oriz.in/images](https://oriz.in/images/). Your images are not uploaded.

- Compress an image to a target KB (20 KB, 50 KB, 100 KB and more), single or batch to ZIP
- Resize and batch resize (pica Lanczos3)
- Crop, rotate and flip
- Convert HEIC, PNG, JPG, WebP and AVIF
- Passport and exam photo sizer (IBPS, UPSC, SSC, PAN, Indian passport, US DS-160) with a 4 x 6 print sheet
- EXIF viewer and stripper, with GPS warning, smart tags and filename suggestions (no AI)
- Background remover on your device (MODNet or BiRefNet-lite)
- OCR in English and 10 Indian languages (Tesseract.js)
- Alt text with Chrome built-in AI, on-device SmolVLM or your own AI provider
- AI image generator (Pollinations, safety filter on)
- QR code generator (URL, UPI, Wi-Fi, contact, email, SMS) and QR or barcode scanner

## Develop

```sh
cd site
pnpm install
pnpm dev          # http://localhost:3000/images/
pnpm check        # typecheck, lint, unit tests
pnpm build && pnpm check:budget && pnpm test:e2e
```

## Where it lives

This repository is a Git submodule of the [oriz-apps](https://github.com/chirag127/oriz-apps) umbrella,
at `subs/oriz-apps-oriz-images/`. In this workspace the path is
`repos/own/public/oriz-site/subs/oriz-apps/subs/oriz-apps-oriz-images`.
Kit packages are vendored tarballs in `site/vendor/`, so the build needs nothing outside this repository.

Migrated from `oriz-img` and `oriz-qr`. MIT licensed.
