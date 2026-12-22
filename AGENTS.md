# Oriz Images: agent instructions

## Commands

Run in `site`; commands come from `site/package.json`.

- Install: `pnpm install`.
- dev: `pnpm run dev`.
- build: `pnpm run build`.
- typecheck: `pnpm run typecheck`.
- check: `pnpm run check`.
- lint: `pnpm run lint`.
- test: `pnpm run test`.
- check:budget: `pnpm run check:budget`.
- preview: `pnpm run preview`.

## Ownership

- This scope is `subs/oriz-apps/subs/oriz-apps-oriz-images` inside the ORIZ family.
- Repository knowledge: [okf/index.md](./okf/index.md).
- Family instructions: [oriz-site AGENTS.md](../../../../AGENTS.md).
- Workspace standards: [C:/ws/AGENTS.md](../../../../../../../../AGENTS.md).
- Parent instructions: [AGENTS.md](../../AGENTS.md).
- Parent bundle: [okf/index.md](../../okf/index.md).
- Parent instructions: [AGENTS.md](../../AGENTS.md).
- Put implementation details and review lessons in the owning repository bundle. Work in the child first, then update parent Git pointers bottom-up.
- This checkout still uses Next.js according to its manifest. That is a retained implementation, not the family's current Astro direction.

## Rules

- Every page stays at or under 220 KB gzip first-load JS. Load heavy libraries with dynamic `import()`.
- No CDN for code: `scripts/copy-assets.ts` copies ZXing, AVIF and Tesseract runtime files into `public/wasm/`. Model weights load from the Hugging Face CDN only after the user taps Download.
- No AI call and no model download on page load (an e2e test checks this).
- No ads on AI output screens (`noAds` in `lib/registry.ts`).
- Tool copy, SEO, sidebar and sitemap all read `lib/registry.ts`.
- Deploy only to `*.workers.dev`. Do not add `oriz.in` routes here.
- Never create `log.md` or `CLAUDE.md`.
- Keep credentials out of tracked files. Preserve existing child work. Do not create CLAUDE.md or log.md.
