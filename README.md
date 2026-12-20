# QualityHub

Offline-first Finishing Quality leave tracking, line station layout, night-duty roster, bilingual daily quiz (**English / বাংলা**), minimal weather clock, and team cloud sync for **Standard Stitches Ltd**.

Built with the **Thread & Tape** garment-floor design system: woven cloth ground, dashed stitch cards, four-hole button avatars, theme-coloured Week Tape with leave indicators, searchable quality pickers, and embedded offline Bangla & English fonts.

## Highlights

- **5 Themes + Auto**: `Chalk` (light), `Indigo Night` (dark), `Sage & Sand`, `Navy & Grey`, `Terracotta & Ivory`, and `Auto` (follows device preference).
- **Brand Identity**: Transparent Q-mark logo paired with a written two-tone **QualityHub** wordmark that adapts dynamically to every theme.
- **Offline + Online Ready**: Works immediately offline right after APK install or first web open — all English (`DM Sans`, `Archivo Black`) and Bangla (`Noto Sans Bengali`) fonts are bundled inside the app.
- **Minimal Clock Vibes**: Hero clock card subtly adapts its background to **sunny**, **night**, **winter**, and **rain** conditions based on Bangladesh local time, season, and live weather.
- **Automatic Live Updates (No Reinstall Needed)**:
  - **App Updates**: Every push to `main` builds a new **auto-incremented version** (`major.minor.<commit_count>`) on GitHub Pages and Android Releases. Already-installed Android APKs detect and stage new updates in the background and show a one-tap **Reload** banner — all local data stays intact.
  - **Data Sync**: Changes pushed by editors sync automatically to all connected devices via Google Apps Script (`CLOUD_SYNC_URL`) with offline queue protection.

## Android APK & Web App

- **Android APK**: Download the latest **`QualityHub.apk`** from **GitHub Releases (`latest`)**. The in-app install button is intentionally removed since the APK ships directly from GitHub Actions.
- **Web App (GitHub Pages)**: Served automatically from `main` via `.github/workflows/deploy.yml`.

## Quick Commands

- `npm run dev` — Start development server on port `3000`
- `npm run build` — Build production web bundle (`dist/`) and standalone HTML (`dist-standalone/index.html`)
- `npm run build:pages` — Build and refresh GitHub Pages static folder (`docs/`)
- `npm run build:standalone` — Build only the standalone single-file `dist-standalone/index.html`
- `npm start` — Run production Express server on port `3000`
- `npm run lint` — TypeScript type check (`tsc --noEmit`)
- `node scripts/app-version.mjs --json` — Print the auto-resolved app version and build number

## Documentation

See [`DOCUMENTATION.md`](./DOCUMENTATION.md) for full architecture, Thread & Tape theme tokens, offline/online sync reconciliation, Android APK OTA update mechanics, auto-versioning setup, security RBAC, and troubleshooting.
