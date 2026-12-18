# Security Summary

**Reviewed Files**: 14 (`server.ts`, `src/server/otpService.ts`, `src/data/gasOtpTemplate.ts`, `src/utils/authSecurity.ts`, `src/utils/crypto.ts`, `src/utils/qualityGate.ts`, `src/utils/qualityLogic.ts`, `src/utils/cloudSync.ts`, `src/utils/standaloneDownload.ts`, `src/components/BrandCard.tsx`, `src/components/QualityGateModal.tsx`, `src/components/control/ControlTab.tsx`, `src/App.tsx`, `package.json` / `bun.lock`)
**Issues Resolved**: 5 (plus 1 architectural trade-off & 1 build-tool dependency advisory documented below)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Session Hash Fallback | `server.ts` | 375 | When Google Apps Script was temporarily unreachable, `POST /api/auth/session` fell back to validating against a caller-supplied `fallbackPinHash` from the request body, which could let an attacker mint a valid session token by supplying their own hash. | High | Fixed | Removed client-supplied `fallbackPinHash` completely; the server now verifies strictly against its authoritative cached/cloud or initial PIN hash. |
| Online Brute-Force Lockout | `server.ts` & `src/server/otpService.ts` | 371 / 374 | PIN lockout was previously enforced in browser storage (`qlt-auth-rl`), while direct HTTP requests to `POST /api/auth/session` had no server-side rate limit. | Medium | Fixed | Added `SessionRateLimiter` keyed by IP + account scope (`30s` lock after 5 consecutive bad PINs, `120s` lock after 8, returning HTTP `429` with `Retry-After`). |
| Fail-Closed Live Token Check | `server.ts` | 328 & 407 | If the live cloud fetch timed out, `/download/index.html` and `/api/auth/encrypt-email` passed `undefined` for the Admin PIN hash check, skipping live PIN-rotation validation. | Medium | Fixed | Added `resolveAuthoritativeState()` so the server always checks the live cloud or last authoritative Admin PIN hash and fails closed (`403`) if empty. |
| Apps Script Admin Lockout | `src/data/gasOtpTemplate.ts` | 288 | In the Google Apps Script (`Code.gs`) template, `requestOtp` and `verifyOtp` were rate-limited, but `adminSession` did not track failed Admin PIN attempts. | Medium | Fixed | Added `CacheService` lockout tracking (`qh_admin_login_rl`) locking `adminSession` for `30s` / `120s` after repeated failed attempts. |
| Custom Brand Logo Validation | `src/utils/qualityLogic.ts` | 298 | `normalizeData()` previously stored `brand.logo` directly before rendering components checked the URL format. | Low | Fixed | Sanitized `brand.logo` inside `normalizeData()` so only safe base64 raster image URIs (`png`, `jpeg`, `webp`, `gif`) are kept. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Admin-Only Offline HTML Route | `server.ts` & `src/components/control/ControlTab.tsx` | `GET /download/index.html` strictly rejects unauthenticated or non-admin tokens (`403 Forbidden`), and `master-backup-card` renders only for signed-in Admin (`role === 'master'`). |
| Recovery Email Privacy | `server.ts`, `src/server/otpService.ts`, `src/data/gasOtpTemplate.ts` | Recovery emails are encrypted via `AES-256-GCM` bound with role-scope authenticated data (or sealed in Apps Script `ScriptProperties`) and are never returned to the browser. |
| OTP Single-Use & Quotas | `src/server/otpService.ts` & `src/data/gasOtpTemplate.ts` | Reset codes use 6-digit random generation, `10m` expiry, `60s` send cooldown, max 5 requests per `15m`, and max 5 wrong guesses before automatic invalidation. |
| Password & PIN Hashing | `src/utils/crypto.ts` & `src/components/control/ControlTab.tsx` | All newly saved/reset PINs and any legacy SHA-256 logins are hashed/auto-upgraded to salted `PBKDF2-SHA256` (`120,000` iterations) with constant-time comparison. |
| Cross-Site Scripting (XSS) | `src/components/*` & `server.ts` | UI text renders safely through React bindings (zero `innerHTML` / `dangerouslySetInnerHTML` HTML injection), and responses include `X-Content-Type-Options: nosniff` and `Referrer-Policy`. |
| Inactivity Screen Lock | `src/components/QualityGateModal.tsx` & `src/App.tsx` | Automatically re-locks the Staff Verification Gate after `5 minutes` of inactivity. |

### Open Architectural & Dependency Notes
- **Public Google Apps Script Sync (`Needs Follow-Up` by design for serverless/GitHub Pages mode)**: Because `hasanur39.github.io/quality-hub/` and the standalone offline `index.html` read/write directly to `CLOUD_SYNC_URL` without a backend server, that endpoint URL is visible inside browser JavaScript, returns staff profiles + PIN hashes (`doGet`), and accepts state writes (`doPost`) without requiring a verified role token. If public internet users ever obtain the URL, someone inspecting browser network requests could read staff records, run offline guessing against any remaining legacy unsalted PIN hashes, or overwrite Sheet state. **Mitigation**: have every Manager and Controller sign in once so all PINs auto-upgrade to `120,000`-iteration PBKDF2, update your Google Sheet `Code.gs` from the updated template in the app, and—if you need strict enterprise isolation—host behind an authenticated database (such as Firebase Auth + Firestore or Cloud SQL) instead of direct client-to-Apps-Script sync.
- **Build-Tool Advisories (`bun audit`)**: `vite-plugin-pwa > workbox-build > glob/minimatch` reports 3 moderate advisories limited strictly to the local Vite build tooling (`vite-plugin-pwa` is already at latest `2.0.0`); none of those packages run in the Express server or user browsers.

## PoC Verification

### Forged Session Hash Fallback & Online Brute-Force PIN Attempts
#### Summary
| Field | Value |
|---|---|
| Issue Type | Client-Supplied Hash Trust & Missing Endpoint Rate Limit |
| Impact | High |
| Affected File | `server.ts:363-402` |
| Test Scenario | Sending `POST /api/auth/session` with a forged `fallbackPinHash` matching `"9999"` while `script.google.com` returns `503`, followed by 5 consecutive invalid PIN requests. |

#### How It Was Fixed
Removed `req.body.fallbackPinHash` fallback from `POST /api/auth/session`, resolved PIN hashes strictly via server-side `resolveAuthoritativeState()`, and added `SessionRateLimiter` per client IP and role scope.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Caller sends `POST /api/auth/session` with `pin: "9999"` and a crafted `fallbackPinHash`. | Request enters `/api/auth/session` handler at `server.ts:363`. |
| 2 | Handler ignores `fallbackPinHash`, calls `resolveAuthoritativeState()` (`server.ts:382`), and verifies `"9999"` against the authoritative server/cloud `master.pin` hash via `verifyPinNode()`. | Verification returns `false`; `sessionRateLimiter.recordFailure()` increments count and server returns `401`. |
| 3 | On the 5th consecutive failed attempt, `sessionRateLimiter.recordFailure()` activates a `30s` lock. | Server sets `Retry-After: 30` and blocks further attempts with HTTP `429` (**Handled Safely**). |

#### Conclusion
**Fix Verified** - Verified by automated unit test in `src/utils/qualityLogic.test.ts` where requests `1–4` with a crafted `fallbackPinHash` return `401` and request `5` returns `429` with `X-Content-Type-Options: nosniff`.

---

### Unsafe Custom Logo Data URI via Backup JSON
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Data URI in State Normalization |
| Impact | Low |
| Affected File | `src/utils/qualityLogic.ts:298-302` |
| Test Scenario | Calling `normalizeData()` on an imported backup whose `brand.logo` is `"javascript:alert(1)"` or `"data:image/svg+xml;base64,PHN2Zz4="`. |

#### How It Was Fixed
Added strict allowlist validation inside `normalizeData()` requiring `brand.logo` to match `^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$`, clearing anything else to `""`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Backup JSON or remote cloud payload enters `normalizeData()`. | `rawBrand.logo` is inspected at `src/utils/qualityLogic.ts:298`. |
| 2 | Regex validates only base64-encoded raster images (`png`, `jpeg`, `webp`, `gif`). | Both `javascript:` and `svg+xml` strings fail the check and normalize to `""` (**Handled Safely**). |

#### Conclusion
**Fix Verified** - Verified by automated unit assertions in `src/utils/qualityLogic.test.ts` while valid PNG data URIs remain preserved.
