---
type: Policy
title: "Decisions"
description: "Library choices, AI tiers, presets and verified facts for oriz-images."
tags: [decisions, ai, presets, libraries]
generated: { by: "omp/gemini-4-carbon", at: "2026-12-22T20:00:00Z" }
---

# Decisions

## Features (grill rounds 20 and 21)

- Kept AI: alt text (vision), AI image generation (Pollinations), AI assist to fill a QR from words and to improve a prompt.
- Dropped: "plain words to edit settings". Sliders are faster.
- No-AI swap: tags and filename suggestions come from EXIF date, size, orientation and OKLCH colors (`lib/smart-tags.ts`).
- AI output screens (alt text, generator) show no ads.

## Libraries

- pica for resizing, @jsquash/avif for AVIF when the browser cannot encode it, heic-to for HEIC, exifr for EXIF,
  culori for color names and WCAG contrast, uqr for QR SVG, barcode-detector (ZXing WASM) for scanning,
  react-dropzone for file input, fflate for ZIP.
- `browser-image-compression` (old app) was replaced by a binary search over quality plus step-down scaling.
- `jsqr` and `qrcode` (old app) were replaced by barcode-detector and uqr.

## Verified facts

- IBPS photo 200 x 230 px, 20 to 50 KB; signature 140 x 60 px, 10 to 20 KB. [VERIFIED, ibpsreg.ibps.in guideline PDF]
- UPSC photo 20 to 200 KB JPG. [VERIFIED, upsconline.nic.in upload instructions PDF]
- US DS-160: square 600 to 1200 px, JPEG, at most 240 KB. [VERIFIED, travel.state.gov]
- SSC and PAN presets are common values, not checked against a current notice. [LIKELY] The inputs stay editable.
- Pollinations image GET works keyless with CORS `*`, but repeated requests from one IP get HTTP 402 quickly. [VERIFIED 2026-12-11]
  The tool shows a "busy, wait a minute" message on 402 and 429.

## Gotchas

- transformers.js loads its ONNX runtime WASM from jsDelivr by default (about 14 to 27 MB, too big to self-host
  comfortably). Accepted: it loads only after the user taps Download.
- `onnxruntime-node`, `protobufjs` and `tesseract.js` install scripts are denied in `pnpm-workspace.yaml`; the
  browser build does not need them.
