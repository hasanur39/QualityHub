# QualityHub

Offline-first Finishing Quality leave tracking, line station layout, night-duty roster, bilingual daily quiz (`English / বাংলা`), live Bangladesh weather clock, and Google Apps Script cloud sync for **Standard Stitches Ltd**.

## Quick Commands

- `npm run dev` — Start development server on port `3000`
- `npm run build` — Build both the installable PWA (`dist/`) and the standalone single-file `dist-standalone/index.html`
- `npm run build:standalone` — Build only the standalone single-file `dist-standalone/index.html`
- `npm start` — Run production Express server on port `3000` (includes Admin-only `GET /download/index.html`)
- `npm run lint` — Run TypeScript type check (`tsc --noEmit`)
- `npx --yes tsx --test src/utils/qualityLogic.test.ts` — Run automated unit and bundle tests

See [`DOCUMENTATION.md`](./DOCUMENTATION.md) for full architecture, security RBAC, standalone `file://` usage, and deployment instructions.
