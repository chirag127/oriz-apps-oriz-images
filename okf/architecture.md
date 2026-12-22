---
type: Architecture
title: "Architecture"
description: "How oriz-images is built and served at oriz.in/images from one static Next.js export."
tags: [architecture, nextjs, cloudflare, images]
generated: { by: "omp/gemini-4-carbon", at: "2026-12-22T20:00:00Z" }
---

# Architecture

## Location

- Since 2026-12-11 this repository is a Git submodule of the `oriz-apps` umbrella at `apps/oriz-images/`.
  The old workspace path `repos/own/public/oriz-images` is gone.
- No script, config or CI step reads a path outside this folder. Kit packages are vendored tarballs in
  `vendor/`; their source is `repos/own/public/oriz-kit/.tarballs` (`../../../oriz-misc/subs/oriz-kit/.tarballs` from here).

## Base path

- `next.config.mjs` sets `basePath: '/images'`. `next/link` adds the prefix, so code uses `/compress/` style hrefs.
- `wrangler.jsonc` sets `assets.base_path: "/images"`. The `out/` folder is flat (no `images/` folder inside).
- Plain strings that are not links (WASM URLs, the Tesseract worker path) add `BASE_PATH` from `lib/seo.ts` by hand.
- Canonical URLs come from `@chirag127/seo` with `SITE.url = https://oriz.in/images/`.

## Build output

- `scripts/copy-assets.ts` copies `zxing_reader.wasm`, `avif_enc.wasm` and the Tesseract worker and LSTM core
  files into `public/wasm/` (gitignored).
- `scripts/postbuild.ts` flattens Next.js 16 RSC segment folders, fails above 19,000 files, and fails if any
  HTML still points at an unprefixed `/_next/` URL.
- `scripts/check-budget.ts` measures first-load JS per page (220 KB gzip limit).
- `scripts/serve-out.ts` mimics the Worker for e2e: `/images/*` from `out/`, the 404 page otherwise.

## Code layout

- `lib/registry.ts`: the 12 tools, groups, copy, how-to steps, FAQs, related tools, `noAds`.
- `lib/*.ts` pure modules (unit-tested): `image-math`, `qr-payload`, `presets`, `smart-tags`, `photo-frame`, `pollinations`.
- `lib/browser-image.ts`: decode (HEIC through heic-to), pica resize, encode (AVIF through jSquash), target-KB search, ZIP.
- `lib/ai-client.ts`: settings store, AI client and on-device singletons from the kit.
- `lib/ai-features.ts`: the AI features (`alt-text` and `qr-fill` with a `no-log` floor, `image-prompt` with none)
  and `privacyForFeature()`. Every `chat()` call and `Assist` button passes the feature's privacy level.
  The app has no settings panel of its own; the header gear links to `https://oriz.in/settings/`.
- `components/tool/ToolPage.tsx`: the static frame of each tool page, with WebApplication, HowTo, FAQPage and BreadcrumbList JSON-LD.
- `components/tools/*Tool.tsx`: one client component per tool.

## Hosting

- One assets-only Worker named `oriz-images`, no `main`, `run_worker_first: false`, `not_found_handling: 404-page`.
- CI (`.github/workflows/ci.yml`) runs the checks and deploys `main` to workers.dev with repo secrets
  `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Routes on oriz.in are added by the Finalize stage.
