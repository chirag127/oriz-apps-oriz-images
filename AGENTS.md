# Oriz Images: agent instructions

Free image tools that run in the browser, served at `oriz.in/images/` (Next.js `basePath` `/images`).
Files never leave the device. Read `okf/index.md` first.

## Location

- Git submodule of the `oriz-apps` umbrella at `apps/oriz-images/`
  (workspace path `repos/own/public/oriz-apps/apps/oriz-images`).
- Commit and push here first, then bump the pointer in `oriz-apps`.
- The build reads nothing outside this folder. Kit tarballs are copied into `vendor/`
  from `repos/own/public/oriz-kit/.tarballs` (from here: `../../../oriz-misc/subs/oriz-kit/.tarballs`).

## Tools (12)

Compress to KB, resize and batch, crop and rotate, format converter (HEIC, AVIF, WebP, PNG, JPG),
passport and exam photo sizer, EXIF viewer and stripper with smart tags, background remover (on device),
OCR (Tesseract.js, 11 languages), alt text (Chrome AI, SmolVLM or cloud), AI image generator (Pollinations),
QR generator (uqr), QR and barcode scanner (barcode-detector with ZXing WASM).

## Stack

- Next.js 16.5.1 App Router, `output: 'export'`, `trailingSlash: true`, `basePath: '/images'`, webpack build.
- React 19, Tailwind 4, shadcn/ui default look, system font. Shell from `@chirag127/layout`.
- Kit packages are vendored tarballs in `vendor/` (`file:` dependencies): layout, seo, oz-ai, ai-settings, ads.
- Image libraries: pica, @jsquash/avif, heic-to, exifr, culori, uqr, barcode-detector, react-dropzone, fflate.
- On-device AI: `@huggingface/transformers` (MODNet, BiRefNet-lite, SmolVLM) and `tesseract.js`, through `@chirag127/oz-ai`.
- Hosting: one assets-only Cloudflare Worker `oriz-images`, `assets.base_path` `/images`, no main script.

## Commands

| Job | Command | Healthy output (tail) |
| --- | --- | --- |
| Type-check | `pnpm typecheck` | no output, exit 0 |
| Lint | `pnpm lint` | `Checked N files ... No fixes applied.` |
| Unit tests | `pnpm test` | `Tests  N passed (N)` |
| Build | `pnpm build` | `postbuild: ... all assets prefixed /images/_next/.` |
| JS budget | `pnpm check:budget` | `Budget OK (limit 220 KB gzip per page, ...)` |
| End-to-end | `pnpm test:e2e` (set `E2E_PORT` if 4323 is taken) | `N passed` |
| Preview | `pnpm preview` | serves `out/` at `http://127.0.0.1:4323/images/` |

## Rules

- Every page stays at or under 220 KB gzip first-load JS. Load heavy libraries with dynamic `import()`.
- No CDN for code: `scripts/copy-assets.ts` copies ZXing, AVIF and Tesseract runtime files into `public/wasm/`.
  Model weights load from the Hugging Face CDN only after the user taps Download.
- No AI call and no model download on page load (an e2e test checks this).
- No ads on AI output screens (`noAds` in `lib/registry.ts`).
- Tool copy, SEO, sidebar and sitemap all read `lib/registry.ts`.
- Deploy only to `*.workers.dev`. Do not add `oriz.in` routes here.
- Never create `log.md` or `CLAUDE.md`.
