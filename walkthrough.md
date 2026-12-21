# Security Summary

**Reviewed Files**: 21 (`src/utils/dataVault.ts`, `src/utils/storage.ts`, `src/App.tsx`, `src/components/control/ControlTab.tsx`, `server.ts`, `src/server/otpService.ts`, `src/data/gasOtpTemplate.ts`, `src/utils/authSecurity.ts`, `src/utils/crypto.ts`, `src/utils/qualityGate.ts`, `src/utils/qualityLogic.ts`, `src/utils/cloudSync.ts`, `src/utils/standaloneDownload.ts`, `src/components/BrandCard.tsx`, `src/components/QualityGateModal.tsx`, `.env.example`, `android/app/src/main/AndroidManifest.xml`, `android/app/src/main/res/xml/data_extraction_rules.xml`, `android/app/src/main/res/xml/network_security_config.xml`, `android/app/src/main/java/com/standardstitches/qualityhub/MainActivity.java`, `package.json` / `bun.lock`)
**Issues Resolved**: 11 (plus 2 architectural notes & 1 build-tool dependency advisory documented below)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Plaintext Browser Storage | `src/utils/dataVault.ts`, `src/utils/storage.ts`, `src/App.tsx` | 1–333 | Local records (`qlt-data` and `qlt-cache`) were stored as readable JSON in browser storage, allowing anyone inspecting device storage to read staff rosters and logs directly. | High | Fixed | Added device-bound `AES-256-GCM` encryption using a non-extractable key stored in IndexedDB (`qualityhub-vault`), random 96-bit IVs, authenticated additional data (`qh-local-data-v1`), automatic migration of legacy plaintext entries, and sequential write ordering. |
| Unencrypted Backup Exports | `src/utils/dataVault.ts`, `src/components/control/ControlTab.tsx` | 204–332 | Exported JSON backups contained readable staff lists and settings if shared over messaging apps or stored in cloud drives. | High | Fixed | Added optional password-protected `AES-256-GCM` backup export (`PBKDF2-SHA256`, `150,000` iterations, random 16-byte salt and 12-byte IV) with automatic detection and decryption during import, while keeping plain JSON import working for backwards compatibility. |
| Disk Fallback Signing Keys | `server.ts` | 74–93 | When environment secrets were missing, the server previously persisted fallback signing and encryption keys under `/tmp`. | Medium | Fixed | Replaced disk fallback storage with strictly in-memory random 32-byte keys so secret material is never written to `/tmp` or disk; added `AUTH_SESSION_SECRET` and `EMAIL_ENCRYPTION_KEY` placeholders to `.env.example`. |
| Missing HTTP Hardening & API Caching | `server.ts` | 346–376 | Responses lacked strict Content Security Policy, Permissions-Policy, Cross-Origin-Resource-Policy, HSTS on HTTPS, and `no-store` cache controls on `/api/*`. | Medium | Fixed | Added CSP (`object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, strictly scoped `connect-src`), `Permissions-Policy`, `Cross-Origin-Resource-Policy: same-origin`, HTTPS `Strict-Transport-Security`, and `Cache-Control: no-store` on `/api/*` while keeping preview iframe embedding functional. |
| OTP Endpoint IP Throttling | `server.ts` | 119, 548–568, 642–666 | OTP request and verify routes enforced per-account quotas but lacked IP-based lockout throttling against distributed guessing across roles. | Medium | Fixed | Added `otpIpRateLimiter` per client IP returning HTTP `429` with `Retry-After` after repeated OTP request quota hits or invalid verification attempts. |
| Android Backup & Extraction Exposure | `android/app/src/main/AndroidManifest.xml`, `android/app/src/main/res/xml/data_extraction_rules.xml` | 1–20 | Android app data could be eligible for cloud backup or device-to-device transfer unless explicitly excluded. | High | Fixed | Disabled backups (`allowBackup="false"`, `fullBackupContent="false"`) and added `data_extraction_rules.xml` excluding `sharedpref`, `database`, `file`, `root`, and `external` from both `cloud-backup` and `device-transfer`. |
| Android WebView Debugging & JS Bridge | `android/app/src/main/java/com/standardstitches/qualityhub/MainActivity.java` | — | Release WebView debugging and unrestricted JS download bridge calls increase risk if an unexpected page ever loads inside the WebView. | High | Fixed | Disabled USB WebView debugging (`setWebContentsDebuggingEnabled(false)`), restricted `DownloadBridge.saveDataUrl` strictly to trusted `https://hasanur39.github.io/QualityHub/*` pages via `currentPageTrusted`, and enforced a MIME type allowlist (`sanitizeAllowedMime`). |
| Session Hash Fallback | `server.ts` | 457–502 | When Google Apps Script was temporarily unreachable, `POST /api/auth/session` previously fell back to validating against a caller-supplied `fallbackPinHash`. | High | Fixed | Removed client-supplied `fallbackPinHash` completely; the server now verifies strictly against its authoritative cached/cloud or initial PIN hash. |
| Online Brute-Force Lockout | `server.ts` & `src/server/otpService.ts` | 464–497 | Direct HTTP requests to `POST /api/auth/session` had no server-side rate limit. | Medium | Fixed | Added `SessionRateLimiter` keyed by IP + account scope (`30s` lock after 5 consecutive bad PINs, `120s` lock after 8, returning HTTP `429` with `Retry-After`). |
| Fail-Closed Live Token Check | `server.ts` | 395–403, 508–517 | If the live cloud fetch timed out, `/download/index.html` and `/api/auth/encrypt-email` could skip live PIN-rotation validation. | Medium | Fixed | Added `resolveAuthoritativeState()` so the server always checks the live cloud or last authoritative Admin PIN hash and fails closed (`403`) if empty. |
| Apps Script Admin Lockout & Logo Sanitization | `src/data/gasOtpTemplate.ts`, `src/utils/qualityLogic.ts` | 288 / 298 | `Code.gs` `adminSession` did not track failed Admin PIN attempts, and `brand.logo` was normalized without URI allowlist checks. | Medium | Fixed | Added `CacheService` lockout tracking in `Code.gs` and strict base64 raster URI validation (`png`, `jpeg`, `webp`, `gif`) in `normalizeData()`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Device-Bound Local Vault | `src/utils/dataVault.ts` & `src/utils/storage.ts` | Uses non-extractable `AES-256-GCM` keys in IndexedDB so raw key bytes cannot be exported by JavaScript, random IVs per write, and integrity verification via AAD. |
| Password-Protected Backups | `src/utils/dataVault.ts` & `src/components/control/ControlTab.tsx` | Derives keys with `PBKDF2-SHA256` (`150,000` iterations, random salt) and seals backup payloads with `AES-256-GCM`; wrong passwords or modified bytes fail decryption. |
| Admin-Only Offline HTML Route | `server.ts` & `src/components/control/ControlTab.tsx` | `GET /download/index.html` strictly rejects unauthenticated or non-admin tokens (`403 Forbidden`), and backup controls render only for signed-in Admin (`role === 'master'`). |
| Recovery Email Privacy | `server.ts`, `src/server/otpService.ts`, `src/data/gasOtpTemplate.ts` | Recovery emails are encrypted via `AES-256-GCM` bound with role-scope authenticated data and are never returned to the browser. |
| OTP Single-Use & Quotas | `server.ts`, `src/server/otpService.ts`, `src/data/gasOtpTemplate.ts` | Reset codes use 6-digit random generation, `10m` expiry, `60s` send cooldown, max 5 requests per `15m`, max 5 wrong guesses before invalidation, and IP-based lockout throttling. |
| Password & PIN Hashing | `src/utils/crypto.ts` & `src/components/control/ControlTab.tsx` | Newly saved/reset PINs and legacy SHA-256 logins are hashed/auto-upgraded to salted `PBKDF2-SHA256` (`120,000` iterations) with constant-time comparison. |
| Android Transport & OTA Safety | `android/app/src/main/res/xml/network_security_config.xml`, `MainActivity.java` | Cleartext HTTP traffic is disabled (`cleartextTrafficPermitted="false"`), USB debugging is off, backups are disabled, and OTA updates restrict host/HTTPS/redirects/paths. |
| Cross-Site Scripting (XSS) | `src/components/*` & `server.ts` | UI renders safely through React bindings, `brand.logo` rejects `javascript:` and `svg+xml` URIs, and server responses enforce CSP, `nosniff`, and `Referrer-Policy`. |
| Inactivity Screen Lock | `src/components/QualityGateModal.tsx` & `src/App.tsx` | Automatically re-locks the Staff Verification Gate after `5 minutes` of inactivity. |

### Open Architectural & Dependency Notes
- **Google Apps Script Cloud Sync Compatibility**: Existing installed phones and GitHub Pages currently sync JSON directly with `CLOUD_SYNC_URL`. To avoid breaking live sync for active devices, the wire format remains compatible JSON; full end-to-end encrypted cloud sync requires configuring a shared secret across all clients and updating the Google Apps Script backend together.
- **Android Screenshot Blocking (`FLAG_SECURE`)**: Intentionally left off so screenshots and screen recordings continue to work when reporting layout issues. It can be enabled later if strict screenshot blocking is desired.
- **Production Environment Secrets**: Set strong values for `AUTH_SESSION_SECRET` and `EMAIL_ENCRYPTION_KEY` in the hosting environment so server signing and encrypted recovery emails survive restarts without regenerating ephemeral in-memory keys.
- **Build-Tool Advisories (`bun audit`)**: `vite-plugin-pwa > workbox-build > glob/minimatch` reports 4 moderate advisories limited strictly to local Vite build tooling; none of those packages run in the Express server, browser runtime, or Android APK.

## PoC Verification

### Plaintext Local Storage & Tampered Backup Payloads
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unencrypted Local Persistence & Exported Backups |
| Impact | High |
| Affected File | `src/utils/dataVault.ts`, `src/utils/storage.ts`, `src/components/control/ControlTab.tsx` |
| Test Scenario | Encrypting sample staff records with `AES-256-GCM`, re-encrypting the same record twice to confirm unique IVs, attempting decryption with wrong AAD/tampered ciphertext, and decrypting a password-protected backup with a wrong password or flipped ciphertext byte. |

#### How It Was Fixed
Implemented `encryptWithKey`/`decryptWithKey` using non-extractable Web Crypto `AES-256-GCM` keys in IndexedDB for local storage and `PBKDF2-SHA256` (`150,000` iterations) + `AES-256-GCM` for exported backup files.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `encryptWithKey()` encrypts staff JSON twice under the same key with `qh-local-data-v1`. | Two distinct `qh-vault:v1$...` envelopes are produced, hiding all plaintext fields. |
| 2 | `decryptWithKey()` is called with wrong AAD (`wrong-aad`) and with a modified ciphertext tail. | Authenticated tag check rejects both and returns `null` (**Handled Safely**). |
| 3 | `encryptBackupPayload()` seals backup JSON with a user passphrase, then `decryptBackupPayload()` runs with a wrong password and with a flipped byte in `ct`. | Both attempts reject cleanly with a password/modification error (**Handled Safely**). |

#### Conclusion
**Fix Verified** - Verified by automated unit test in `src/utils/qualityLogic.test.ts` confirming IV uniqueness, confidentiality, AAD binding, tamper rejection, and password enforcement.

---

### Server Security Headers, Ephemeral Key Hygiene & IP OTP Throttling
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Security Headers, Disk Key Fallback & Cross-Role OTP Guessing |
| Impact | Medium |
| Affected File | `server.ts:74-93, 119, 346-376, 548-666` |
| Test Scenario | Inspecting `server.ts` for `/tmp` key writes, requesting `/api/auth/mail-status` to verify CSP/hardening headers without breaking iframe embedding, and sending 6 consecutive invalid `POST /api/auth/otp/verify` requests from the same IP. |

#### How It Was Fixed
Removed disk fallback key files in favor of in-memory random keys, added strict CSP/CORP/Permissions-Policy/no-store headers (omitting `frame-ancestors`/`X-Frame-Options` for preview compatibility), and added `otpIpRateLimiter`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `GET /api/auth/mail-status` runs through Express security middleware. | Returns `nosniff`, `Cross-Origin-Resource-Policy: same-origin`, `Permissions-Policy`, `Cache-Control: no-store`, and CSP with `object-src 'none'` and no `frame-ancestors` header. |
| 2 | Caller sends 5 invalid `POST /api/auth/otp/verify` requests from the same IP. | Requests return `401` and increment `otpIpRateLimiter` for `otp-ver:<ip>`. |
| 3 | Caller sends a 6th request from the same IP. | Server returns HTTP `429` with `Retry-After` (**Handled Safely**). |

#### Conclusion
**Fix Verified** - Verified by automated unit test in `src/utils/qualityLogic.test.ts` and static source inspection confirming zero `/tmp` fallback key paths.

---

### Android Data Extraction Lockdown & WebView Bridge Guard
#### Summary
| Field | Value |
|---|---|
| Issue Type | Device Backup Exposure & Unrestricted WebView Bridge |
| Impact | High |
| Affected File | `android/app/src/main/AndroidManifest.xml`, `android/app/src/main/res/xml/data_extraction_rules.xml`, `android/app/src/main/java/com/standardstitches/qualityhub/MainActivity.java` |
| Test Scenario | Validating XML integrity and confirming backup exclusion rules, disabled USB WebView debugging, trusted-origin flag checks, and MIME type allowlisting. |

#### How It Was Fixed
Set `allowBackup="false"`, `fullBackupContent="false"`, excluded all data domains in `data_extraction_rules.xml`, turned off `WebView.setWebContentsDebuggingEnabled(false)`, and gated `DownloadBridge.saveDataUrl` behind `currentPageTrusted` and `sanitizeAllowedMime()`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | AndroidManifest and XML resource files are parsed for validity. | All 3 Android XML files parse cleanly with backup and transfer exclusions active. |
| 2 | `MainActivity` initializes WebView and handles download bridge requests. | USB debugging is disabled, and `saveDataUrl` rejects calls when `currentPageTrusted` is false or MIME types fall outside the allowlist (**Handled Safely**). |

#### Conclusion
**Fix Verified** - Verified by XML parser validation and automated assertions in `src/utils/qualityLogic.test.ts`.

---

### Forged Session Hash Fallback & Online Brute-Force PIN Attempts
#### Summary
| Field | Value |
|---|---|
| Issue Type | Client-Supplied Hash Trust & Missing Endpoint Rate Limit |
| Impact | High |
| Affected File | `server.ts:457-502` |
| Test Scenario | Sending `POST /api/auth/session` with a forged `fallbackPinHash` matching `"9999"` while `script.google.com` returns `503`, followed by 5 consecutive invalid PIN requests. |

#### How It Was Fixed
Removed `req.body.fallbackPinHash` fallback from `POST /api/auth/session`, resolved PIN hashes strictly via server-side `resolveAuthoritativeState()`, and added `SessionRateLimiter` per client IP and role scope.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Caller sends `POST /api/auth/session` with `pin: "9999"` and a crafted `fallbackPinHash`. | Request enters `/api/auth/session` handler at `server.ts:457`. |
| 2 | Handler ignores `fallbackPinHash`, calls `resolveAuthoritativeState()`, and verifies `"9999"` against the authoritative server/cloud `master.pin` hash via `verifyPinNode()`. | Verification returns `false`; `sessionRateLimiter.recordFailure()` increments count and server returns `401`. |
| 3 | On the 5th consecutive failed attempt, `sessionRateLimiter.recordFailure()` activates a `30s` lock. | Server sets `Retry-After: 30` and blocks further attempts with HTTP `429` (**Handled Safely**). |

#### Conclusion
**Fix Verified** - Verified by automated unit test in `src/utils/qualityLogic.test.ts`.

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
