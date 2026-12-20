# QualityHub Documentation

**QualityHub** is an offline-first Finishing Quality Management & Night Duty Roster application built for **Standard Stitches Ltd** using **React 19**, **Vite 8**, **TypeScript**, **Tailwind CSS 4**, and an **Express 4** backend (`server.ts`), packaged for both **GitHub Pages** and a native **Android APK** (`android/`) with **in-place over-the-air (OTA) updates** and **automatic version incrementing**.

---

## 1. Design System — "Thread & Tape"

Inspired by the garment floor, every screen shares CSS variables in `src/index.css`:

| Theme | IDs | Ground | Cards | Ink | Tape / Accent |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Chalk** (Light) | `matcha`, `velvetLight` | `#EDF0F7` | `#FFFFFF` | `#131A3E` | Indigo `#2B3BD6` / Tape `#FFB224` |
| **Indigo Night** (Dark) | `obsidian`, `velour`, `velvetDark` | `#0A0F2E` | `#131A46` | `#F2F4FF` | Marigold `#FFB224` |
| **Sage & Sand** | `sage` | `#E8DCC4` | `#F7F1E3` | `#2B3526` | Sage `#A7B89A` |
| **Navy & Grey** | `navy` | `#D1D5DB` | `#EEF0F3` | `#0D1B2A` | Navy `#0D1B2A` |
| **Terracotta & Ivory** | `terra` | `#F5F1E8` | `#FFFDF8` | `#3A1F17` | Terracotta `#E07A5F` |

- **Two-Tone Wordmark**: The logo image (`src/assets/app-logo.png`) is a transparent Q-mark. The **QualityHub** brand name is rendered as crisp text using `--brand-a` (`Quality`) and `--brand-b` (`Hub`), so both tones automatically shift with every theme.
- **Leave Colours (consistent in every theme)**: Casual (`--cl`), Medical (`--ml`), Absent (`--ab`).
- **Offline Fonts**: `DM Sans` (400–800), `Archivo Black` (400), and `Noto Sans Bengali` (400–800) are bundled locally via `@fontsource/*` with tabular numerals and dedicated Bangla line-height/weight overrides for crisp digit legibility (including `১`).
- **Signature Components**:
  - Woven-cloth ground (crossing 6px faint threads)
  - Woven brand label with dashed stitch border & hang-tag floor selector pill
  - Four-hole button avatars in 7 thread colours
  - **Week Tape Card**: Theme-coloured measuring tape for the 7 days, full-height today slider, dimmed past days, aligned red leave-count badges, night-duty moon markers, **On leave** legend, and tap-to-inspect expandable leave list
  - **Searchable Quality Select (`QualitySelect.tsx`)**: Sticky search bar at the top of every quality picker (filters by name, card `#`, mobile numbers, line `#`, and flags)
  - Floating rounded bottom dock on phones (`320px+`) and sticky left rail on desktop (`1024px+`)

---

## 2. Hero Clock & Minimal Weather Vibes

Implemented in `src/components/ClockCard.tsx` and `src/utils/clockAtmosphere.ts`:

- **4 Minimal Vibes** (rendered as subtle, low-opacity CSS shapes behind the clock text, disabled automatically under `prefers-reduced-motion`):
  - **Sunny** (`vibe-sunny`): Soft warm amber glow and dashed solar ring in the top corner.
  - **Night** (`vibe-night`): Subtle crescent shimmer with 5 gently twinkling stars.
  - **Winter** (`vibe-winter`): Cool frosted mist with 6 slow-drifting frost specks (auto-detected during Bangladesh winter months Dec–Feb, cool temps ≤ 21 °C, or fog).
  - **Rain** (`vibe-rain`): Soft slate haze with 6 thin diagonal rain streaks.
- **Live Weather**: Uses Open-Meteo (`23.8483°N, 90.2667°E` — Savar/Dhaka) with a 2-hour localStorage cache so the clock and vibe keep working smoothly offline.

---

## 3. Auto-Incrementing Version System

Previously, `package.json` and `public/version.json` held a static `"1.0.0"`, causing every push to keep reporting version `1`. Now a single shared helper handles versioning across web, GitHub Pages, and Android:

- **Script**: `scripts/app-version.mjs`
- **Formula**: `<major>.<minor>.<build>` where:
  - `major.minor` comes from `package.json` (currently `1.1`)
  - `build` is resolved from full Git commit count (`git rev-list --count HEAD`) so **every push to `main` strictly increments the version** and stays identical between GitHub Pages and the Android APK
  - Fallback order when `.git` is unavailable: `APP_BUILD_NUMBER` / `GITHUB_RUN_NUMBER` env var → `package.json` patch digit
- **Workflow Integration**:
  - `.github/workflows/deploy.yml` uses `fetch-depth: 0` and builds `dist/` + `dist/version.json` (`{ version, build, updatedAt }`)
  - `.github/workflows/build-apk.yml` uses `fetch-depth: 0` and exports both `APP_VERSION_NAME` and `APP_VERSION_CODE` into Gradle (`android/app/build.gradle`)
  - Both Vite builds (`vite.config.ts` and `vite.config.standalone.ts`) inject `__APP_VERSION__` from `scripts/app-version.mjs`

To verify locally:
```bash
node scripts/app-version.mjs --json
```

---

## 4. Android APK: Offline, Online & Live Updates Without Reinstall

The Android wrapper (`android/app/src/main/java/com/standardstitches/qualityhub/MainActivity.java`) ships a complete offline-ready copy of `dist/` inside `assets/www/`.

### How Offline + Online Works
1. **First Open Offline**: All HTML, JS, CSS, icons, and `.woff2` fonts load directly from `assets/www/` (or `files/ota_www/current/` once updated) — zero internet required.
2. **Service Worker Conflict Prevention**: The APK intercepts `sw.js` with a clean no-op so native atomic OTA manages caching cleanly without competing caches.
3. **In-Place App Updates (No Uninstall / Reinstall)**:
   - On launch and resume (5-minute cooldown), the APK checks `https://hasanur39.github.io/QualityHub/index.html` and `version.json` with cache-busting query strings.
   - If the SHA-256 hash differs from the currently active bundle, it downloads the new `index.html`, JS, CSS, and referenced `.woff2`/image assets into `ota_www/staging/`, verifies critical files, and **atomically swaps** `staging → current`.
   - A Thread & Tape banner appears at the bottom: **`Update vX.Y.Z ready · Tap to reload`**.
   - Tapping the banner reloads the updated app immediately while **preserving all `localStorage` data, login sessions, themes, and offline drafts**.
4. **Live Data Updates to Everyone**:
   - Powered by `src/utils/cloudSync.ts` talking to Google Apps Script (`CLOUD_SYNC_URL`) using `POST` with `text/plain;charset=utf-8` (avoids CORS preflight).
   - Every mutation stamps a monotonic ISO `upd` timestamp and sets `qlt-cloud-pending` until confirmed by the server, ensuring offline edits are never overwritten by older remote pulls.
   - Installed apps pull automatically on app launch, returning online (`online` event), tab foreground (`visibilitychange`), **every 30s** for editors / devices with pending changes, and **every 2 min** for view-only devices.
   - Manual refresh is available anytime from the **Check for updates** button in the dashboard footer.

### Note on In-App Install Button
Because mobile users install the signed/release **`QualityHub.apk`** directly from **GitHub Releases**, the web PWA `Install App` button has been removed from the header, modal, and footer for a cleaner interface.

---

## 5. Responsive Phone-to-4K Support

- Edge-to-edge `viewport-fit=cover` safe-area insets for notched phones and gesture navigation bars.
- Dedicated compact-phone rules (`@media (max-width: 380px)`) tighten topbar spacing, hang-tag width, woven label padding, card radius/padding, and bottom dock button widths so `320px–360px` screens never overflow horizontally.
- Scales cleanly from phones → tablets (`720px+`) → desktop split rail (`1024px+`) → Full HD (`1920px+`) and 4K (`2560px+`).

---

## 6. Two-Layer Security & Roles

### Layer 1: Quality Staff Verification Gate (`QualityGateModal.tsx`)
- Requires **ID Card Number**, **Full Designation**, and **Floor**, unlocking straight into the staff member's assigned factory/floor/section/team.
- Includes **Admin Sign-In Mode** with PIN & encrypted Email OTP recovery.
- Automatically locks after **5 minutes** of inactivity without clearing Control drafts.

### Layer 2: Control Tab RBAC (`src/utils/authSecurity.ts`)
- PBKDF2-SHA256 PIN hashing (`120,000` iterations) + HMAC-signed 8-hour sessions (`qlt-session`) + brute-force lockout protection.
- Roles: **Admin (`master`)**, **Quality Manager (`qm`)**, **Floor Manager (`mgr`)**, and **Controller 1 / 2 (`c1`, `c2`)**.

---

## 7. Build, Verify & Release Checklist

```bash
# Type check
npm run lint

# Build web app (dist/) + standalone offline HTML (dist-standalone/)
npm run build

# Build & update GitHub Pages folder (docs/)
npm run build:pages

# Start local dev server (port 3000)
npm run dev

# Run production server (port 3000)
npm start

# Check resolved version
node scripts/app-version.mjs --json
```

### Troubleshooting
- **Version didn't bump on push**: Ensure GitHub Actions checkout uses `fetch-depth: 0` (already configured in both `.github/workflows/deploy.yml` and `.github/workflows/build-apk.yml`).
- **APK didn't show update banner**: Confirm GitHub Pages finished deploying (`docs/` or `deploy.yml`), verify `https://hasanur39.github.io/QualityHub/version.json` shows the new version, then reopen the APK online or tap **Check for updates** in the dashboard footer.
- **Data didn't reach another device**: Check internet connectivity and confirm the editing device has no unsynced offline banner (`qlt-cloud-pending`). Pull triggers automatically when online and on tab focus.
- **Android APK signing**: Optional release keystore secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) ensure seamless APK-over-APK updates if installing a new APK binary manually. Without those secrets, GitHub Actions signs with the debug keystore and **in-place OTA updates still work automatically** for all installed devices.
