# QualityHub Documentation

**QualityHub** is an installable offline-first Finishing Quality Management & Night Duty Roster Progressive Web App (PWA) built for **Standard Stitches Ltd** using **React 19**, **Vite 8**, **TypeScript**, and an **Express 4** backend (`server.ts`), with strict bilingual UI (**English / বাংলা**), 6 themes, multi-display `1080p+` / `4K` responsiveness, Google Apps Script cloud sync, and a zero-server single-file standalone `index.html` distribution.

---

## 1. Architecture & Tech Stack

- **Frontend**: React 19 SPA (`src/App.tsx`, `src/components/*`, `src/index.css`)
- **PWA & Offline Engine (`vite.config.ts`, `src/hooks/usePWAInstall.ts`, `src/components/PWAInstallButton.tsx`)**:
  - Uses `vite-plugin-pwa` (Workbox) to precache the full HTML/JS/CSS bundle, QualityHub icons, and high-resolution clock wallpaper (`clock-wallpaper-hd.jpg`) so the app launches and operates **100% offline** after first visit or desktop/mobile installation.
  - Serves `manifest.webmanifest` (`name: "QualityHub"`, `short_name: "QualityHub"`, `display: "standalone"`), `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`, and `icon.svg`.
  - Uses `NetworkOnly` rules for `/version.json`, `/api/*`, `/download/*`, and Google Apps Script endpoints, and `NetworkFirst` (4s timeout) for live Bangladesh weather.
- **Standalone Single-File Build (`vite.config.standalone.ts`, `scripts/build-standalone.mjs`)**:
  - Compiles the complete QualityHub app (all React/TypeScript logic, styles, inline SVG icons, base64 `1080p+` wallpaper, pure-JS cryptography, 210 bilingual MCQs, and Google Sheet `CLOUD_SYNC_URL` sync) into a single self-contained **`dist-standalone/index.html`** (`~875 KB`) with zero external script/CSS dependencies.
  - Runs automatically inside `npm run build` (and standalone via `npm run build:standalone`), syncing the built file into `dist-standalone/index.html` and the downloadable artifact output.
  - Designed to open directly from `file://` or `content://` storage as well as static HTTP hosts, including a pure-JS `SHA-256` / `HMAC-SHA256` / `PBKDF2-SHA256` fallback (`src/utils/crypto.ts`) when `crypto.subtle` is unavailable in insecure file contexts.
- **Backend (`server.ts`)**:
  - Serves Vite middleware in development (including a no-WebSocket `/@vite/client` shim when `DISABLE_HMR=true` so preview frames run with zero console/WS errors) and `dist/` static assets in production on port `3000`.
  - Exposes `GET /download/index.html` (`Content-Disposition: attachment; filename="index.html"`, `Cache-Control: no-store`, no `ETag`) strictly to authenticated **Admin (`master`)** Bearer sessions (`403 Forbidden` for all non-admins and unauthenticated requests), persisting a secure `0600` runtime signing key across restarts when environment secrets are unset.
  - Exposes encrypted recovery email & OTP password-recovery endpoints (`/api/auth/*`).
  - Serves `/version.json` and `/sw.js` with `Cache-Control: no-store` headers so updates apply cleanly.
- **Persistence & Sync (`src/utils/cloudSync.ts`, `src/utils/storage.ts`)**:
  - Local `localStorage` persistence (`qlt-data`, `qlt-cache`, `qlt-cloud-pending`, `qlt-fac`, `qlt-sec`, `qlt-tf`, `qlt-theme`, `qlt-lang`, `qlt-clk`, per-user quiz state `qlt-quiz:*`).
  - Automatic background pull & push with the Google Apps Script cloud store (`CLOUD_SYNC_URL`) using monotonic `upd` timestamps so offline changes queue safely and sync automatically when online.

---

## 2. Adaptive Multi-Display & High-Resolution (`1080p+`) Design

- **Edge-to-Edge Viewport & Mobile Safety**: Uses `viewport-fit=cover` safe-area insets, `overflow-x: clip`, and `touch-action: manipulation` across compact phones (`360px`+) and tablets (`768px`+).
- **Multi-Column Desktop & 4K Scaling**:
  - `960px+` switches Dashboard cards, Night Duty sequences/serials, and Profile summaries + monthly calendars into balanced 2-column and auto-fit CSS Grid layouts.
  - Fluid typography and wider containers scale smoothly across Full HD (`1920×1080`), QHD (`2560×1440`), and 4K UHD (`3840×2160`) displays while centering toast notifications cleanly.
- **Razor-Sharp Assets & Vector Graphics**:
  - Uses a crisp `1472×2570` (`1080p+`) progressive JPEG clock wallpaper (`public/clock-wallpaper-hd.jpg`) paired with `shapeRendering="geometricPrecision"` and `textRendering="geometricPrecision"` across SVG line flowcharts, monthly charts, brand emblems, and translucent analog clock dials.

---

## 3. Two-Layer Security & Access Hierarchy

### Layer 1: Quality Staff Verification Gate (`QualityGateModal.tsx` & `src/utils/qualityGate.ts`)
- Displays factory header **Standard Stitches Ltd** (or matched floor factory) and requires **ID Card Number**, **Full Designation** (expanded & auto-collected from configured staff profiles), and **Floor**.
- On match, unlocks directly to the staff member's assigned **Factory**, **Floor**, **Section**, and **Team**. Unmatched entries show **Invalid insert** (`তথ্য সঠিক নয় — আবার যাচাই করুন` in Bangla).
- **Admin Sign-In Mode**: Allows Admin (`master`) unlock with Admin PIN and Email OTP recovery.
- **Screen-Lock Inactivity Timeout**: Automatically re-locks the Staff Gate after **5 minutes** (`300,000 ms`) of inactivity while preserving any open Control session and unsaved drafts underneath.

### Layer 2: Control Tab RBAC Hierarchy (`src/utils/authSecurity.ts`)
- Uses HMAC-signed session tokens (`qlt-session`) bound to role, section/floor scope, active PIN hash, and an 8-hour TTL, backed by PBKDF2-SHA256 hashing (`120,000` iterations) and brute-force lockout protection (`30s` lock after 5 failed tries, `120s` after 8).

| Role Key | Role Name | Scope & Permissions |
| :--- | :--- | :--- |
| `master` | **Admin** | Full authority across all Factories, Floors, Sections, Teams, Brand/Factory setup, Quiz Bank, Backup Export/Import, Encrypted Recovery Emails, and **resetting any other user's PIN**. |
| `qm` | **Quality Manager** | Cross-floor and cross-section operational management (Leave, Quality staff, Posts, Night Duty, Notices, Sections) and Floor Manager/Controller details. Cannot reset other users' PINs or access Backup/Admin settings. |
| `mgr` | **Floor Manager** | Scoped strictly to their assigned **Floor**. Manages sections, notices, and Controllers on that floor only. |
| `c1` / `c2` | **Controller 1 / 2** | Scoped strictly to their assigned **Team & Section**. Manages leaves, staff profiles, posts, night duty, and team notices. |

- **Control Logout Unsaved Guard**: Prevents accidental loss by prompting **Save & Publish & Logout**, **Logout Without Saving**, or **Cancel** whenever drafts or pending cloud updates exist.

### Encrypted Email OTP Recovery (`server.ts`, `src/server/otpService.ts`, `src/data/gasOtpTemplate.ts`)
- Recovery emails are encrypted with `AES-256-GCM` bound via AAD to role scope (`master`, `qm`, `mgr:<floor>`, `c1:<sectionId>`, `c2:<sectionId>`) and hidden from all UI views.
- OTP resets (`10 min` TTL, `60s` resend cooldown, max `5` attempts) work via Express SMTP **or** via the built-in Gmail Apps Script (`Code.gs`) relay.

---

## 4. Core Features

### Living Clock Wallpaper, Analog Theme Dial & Bangladesh Weather (`ClockCard.tsx`, `src/utils/clockAtmosphere.ts`)
- **Clock-Linked Offline Skies**: Automatically switches the wallpaper sky across **Dawn** (`05:00–06:59`), **Sunny Day** (`07:00–16:59`), **Dusk** (`17:00–18:59`), and **Night with moon & stars** (`19:00–04:59`) purely from device time — works identically offline and online.
- **Theme-Reactive Semi-Transparent Analog Clock**: Clicking `◐` switches between Digital and translucent Analog dial whose colors dynamically follow all 6 app themes (`Auto`, `Midnight`, `Aurora`, `Graphite`, `Light`, `Emerald`).
- **Real-Time Bangladesh Weather Strip**: Fetches live conditions & temperature (`°C` / `°সে`) for Bangladesh (`23.8103°N, 90.4125°E`) via Open-Meteo when online, triggering live rain/storm overlays while falling back cleanly offline.

### Sections, Floors & Line Post Layout (`LinesTab.tsx`, `src/data/initialData.ts`)
- Tracks **6 workflow stations** (`7` assignable post slots per line):
  1. `Inside Table` (2 slots)
  2. `Outside Table` (1 slot)
  3. `Measurement – Waist Band` & `Measurement – Hip` (1 slot each)
  4. `Lot Pass Table` (1 slot)
  5. `Getup Table` (1 slot)
  6. `Inseam Measurement` (1 slot)
- Supports **`Controller`** assignment (`line: -1, post: 'ctrl'`) shown in line headers without occupying station slots.
- **Dual Mobile Numbers**: All person/account forms include a `+` toggle for `Mobile 2`.

### Night Duty Rotation & Leave Rules (`src/utils/qualityLogic.ts`)
- **Exclusions**: Personnel at **Lot Pass Table (`lot`)** or **Controller (`ctrl`)** are automatically excluded from night duty queues and make-up owe calculations.
- **2-Week Team Rotation & 1-Night Rest Gap**: Teams alternate weekly across active night weekdays; skips anyone on leave, enforces a rest night before/after any recorded or planned duty, and schedules owed make-up turns on alternating rest-safe days.

### Bilingual Daily Quiz (`src/data/quizBank.ts`, `src/utils/quizLogic.ts`, `QuizModal.tsx`)
- Embeds **210 bilingual MCQs** offline (**94 Measurements / 60" Tape** + **116 Quality Control**) plus Admin custom questions (`quizCustom`).
- Deterministically shuffles daily pools per user and picks **2 MCQs per day** (1 Measurement + 1 Quality Control) with shuffled options.
- Strict EN/BN separation: toggling **English** switches all UI, quiz questions, options, explanations, weather, and clock periods to English; toggling **বাংলা** switches everything to Bangla.

---

## 5. Distribution: PWA & Single-File Standalone `index.html`

### Option A: Single Standalone `index.html` (Admin-Only Distribution)
- **Strictly Admin (`master`) Only**: The **`⬇ Download Offline HTML`** (`⬇ অফলাইন অ্যাপ ফাইল ডাউনলোড`) button is visible and enabled exclusively inside **Control → Backup & share data** for an authenticated Admin account (`server.ts` enforces HTTP `403` for non-admin or unauthenticated access to `/download/index.html`; if an Admin session token expires after a container reset, tapping download automatically clears the stale token and reveals the inline Admin PIN unlock prompt).
- This button also works when the standalone `index.html` is hosted statically (such as **GitHub Pages**) or opened directly from disk (`file://`) — **only** the signed-in Admin sees it, and tapping it saves a fresh clean copy of `index.html`.
- Once downloaded by Admin and shared internally, staff can open that `index.html` directly in Chrome, Edge, Brave, or mobile browser (`file://` or hosted statically anywhere) — cloud sync, PIN authentication, daily quizzes, and weather all work without a backend server.

### Option B: Installing QualityHub as Desktop / Mobile App (PWA)
1. Open the shared QualityHub link in Chrome, Edge, Brave, or Safari.
2. Click **`Install App`** (`অ্যাপ ইনস্টল`) in the header (or browser address-bar install icon → *Install QualityHub*).
3. Launches in its own standalone window and continues working offline with queued cloud sync.

### Hosting Under a Clean Branded URL
1. Run `npm run build` to produce both `dist/` (PWA) and `dist-standalone/index.html`.
2. Deploy via `npm start` (`node server.ts`) to Cloud Run, VPS, or static+Node host and map your custom subdomain (`qualityhub.<your-domain>`).

---

## 6. Versioning & Commands

- **Single Source of Truth (`package.json`)**: `vite.config.ts` and `vite.config.standalone.ts` read `package.json` `"version"` into `__APP_VERSION__`, and `vite.config.ts` emits matching `dist/version.json`. Keep `public/version.json` synced for `npm run dev`.
- **Commands**:
  - `npm run dev` — Start development server (`tsx server.ts`) on port `3000`
  - `npm run build` — Build production PWA (`dist/`) and standalone single-file HTML (`dist-standalone/index.html`)
  - `npm run build:standalone` — Rebuild only the single-file standalone bundle (`dist-standalone/index.html`)
  - `npm start` — Serve production build (`node server.ts`) on port `3000`
  - `npm run lint` — TypeScript check (`tsc --noEmit`)
  - `npx --yes tsx --test src/utils/qualityLogic.test.ts` — Run unit & bundle verification tests (`42` tests)
