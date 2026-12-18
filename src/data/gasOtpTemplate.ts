/**
 * Pure-JS SHA-256 / HMAC-SHA256 / PBKDF2-HMAC-SHA256 kernel also embedded inside
 * the copyable Google Apps Script (`Code.gs`) template. Keeping a shared source
 * guarantees identical hashes across Browser WebCrypto, Node `crypto`, and GAS V8.
 */
export function jsSha256Raw(bytes: Uint8Array): Uint8Array {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const len = bytes.length;
  const bitLenHi = Math.floor((len * 8) / 0x100000000);
  const bitLenLo = (len * 8) >>> 0;
  const padLen = ((len + 8) >> 6) * 64 + 64;
  const buf = new Uint8Array(padLen);
  buf.set(bytes);
  buf[len] = 0x80;
  buf[padLen - 8] = (bitLenHi >>> 24) & 0xff;
  buf[padLen - 7] = (bitLenHi >>> 16) & 0xff;
  buf[padLen - 6] = (bitLenHi >>> 8) & 0xff;
  buf[padLen - 5] = bitLenHi & 0xff;
  buf[padLen - 4] = (bitLenLo >>> 24) & 0xff;
  buf[padLen - 3] = (bitLenLo >>> 16) & 0xff;
  buf[padLen - 2] = (bitLenLo >>> 8) & 0xff;
  buf[padLen - 1] = bitLenLo & 0xff;

  const W = new Uint32Array(64);
  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4;
      W[i] = ((buf[j] << 24) | (buf[j + 1] << 16) | (buf[j + 2] << 8) | buf[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = ((W[i - 15] >>> 7) | (W[i - 15] << 25)) ^ ((W[i - 15] >>> 18) | (W[i - 15] << 14)) ^ (W[i - 15] >>> 3);
      const s1 = ((W[i - 2] >>> 17) | (W[i - 2] << 15)) ^ ((W[i - 2] >>> 19) | (W[i - 2] << 13)) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    out[i * 4] = (H[i] >>> 24) & 0xff;
    out[i * 4 + 1] = (H[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (H[i] >>> 8) & 0xff;
    out[i * 4 + 3] = H[i] & 0xff;
  }
  return out;
}

export function jsPbkdf2Sha256Hex(
  password: string,
  saltHex: string,
  iterations: number,
  keyBytes: number = 32,
): string {
  const enc = new TextEncoder();
  let key: Uint8Array = enc.encode(password);
  if (key.length > 64) key = jsSha256Raw(key);
  const ipad = new Uint8Array(64);
  const opad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    const k = i < key.length ? key[i] : 0;
    ipad[i] = k ^ 0x36;
    opad[i] = k ^ 0x5c;
  }
  const hmacBlock = (msg: Uint8Array): Uint8Array => {
    const inner = new Uint8Array(64 + msg.length);
    inner.set(ipad);
    inner.set(msg, 64);
    const ih = jsSha256Raw(inner);
    const outer = new Uint8Array(96);
    outer.set(opad);
    outer.set(ih, 64);
    return jsSha256Raw(outer);
  };

  const salt = new Uint8Array(saltHex.length / 2);
  for (let i = 0; i < salt.length; i++) {
    salt[i] = parseInt(saltHex.slice(i * 2, i * 2 + 2), 16);
  }

  const blocks = Math.ceil(keyBytes / 32);
  const dk = new Uint8Array(blocks * 32);
  const initBuf = new Uint8Array(salt.length + 4);
  initBuf.set(salt);

  for (let b = 1; b <= blocks; b++) {
    initBuf[salt.length] = (b >>> 24) & 0xff;
    initBuf[salt.length + 1] = (b >>> 16) & 0xff;
    initBuf[salt.length + 2] = (b >>> 8) & 0xff;
    initBuf[salt.length + 3] = b & 0xff;
    let u = hmacBlock(initBuf);
    const t = new Uint8Array(u);
    for (let c = 2; c <= iterations; c++) {
      u = hmacBlock(u);
      for (let j = 0; j < 32; j++) t[j] ^= u[j];
    }
    dk.set(t, (b - 1) * 32);
  }

  let hex = '';
  for (let i = 0; i < keyBytes; i++) {
    hex += dk[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export const GAS_CODE_TEMPLATE = `/**
 * QualityHub Cloud Sync + Encrypted Recovery Email & Gmail OTP Bridge
 * Paste this complete file into script.google.com -> Code.gs, then Deploy -> Manage deployments -> Edit -> New version.
 */

// Optional: set your Gmail address if different from the script owner. Leave blank to auto-use the deploying Google account.
const ADMIN_EMAIL = '';

const SHEET_STATE_CHUNK_LEN = 40000;
const PROP_STATE_CHUNK_LEN = 7500;
const OTP_TTL_SEC = 600;
const OTP_COOLDOWN_MS = 60000;
const OTP_WINDOW_MS = 15 * 60 * 1000;
const OTP_MAX_WINDOW = 5;
const OTP_MAX_ATTEMPTS = 5;
const ADMIN_TOKEN_TTL_MS = 4 * 60 * 60 * 1000;

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getMasterKeyHex_() {
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('QH_GAS_MASTER_KEY');
  if (!key || key.length < 32) {
    key = bytesToHex_(sha256Bytes_(Utilities.getUuid() + ':' + Date.now() + ':' + Utilities.getUuid()));
    props.setProperty('QH_GAS_MASTER_KEY', key);
  }
  return key;
}

function resolveAdminEmail_() {
  const manual = String(ADMIN_EMAIL || '').trim().toLowerCase();
  if (manual && manual.indexOf('@') > 0) return manual;
  try {
    const eff = String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
    if (eff && eff.indexOf('@') > 0) return eff;
  } catch (e) {}
  return '';
}

function loadAppStateRaw_() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss) {
      const sh = ss.getSheets()[0];
      const chunkCount = Number(sh.getRange('B1').getValue() || 0);
      if (chunkCount > 0) {
        const vals = sh.getRange(1, 1, chunkCount, 1).getValues();
        return vals.map(function (r) { return String(r[0] || ''); }).join('');
      }
      const single = String(sh.getRange('A1').getValue() || '');
      if (single) return single;
    }
  } catch (e) {}

  const props = PropertiesService.getScriptProperties();
  const count = Number(props.getProperty('QH_STATE_CHUNKS') || 0);
  if (count > 0) {
    let out = '';
    for (let i = 0; i < count; i++) {
      out += props.getProperty('QH_STATE_' + i) || '';
    }
    return out;
  }
  return props.getProperty('QH_APP_STATE') || '';
}

function saveAppStateRaw_(jsonStr) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss) {
      const sh = ss.getSheets()[0];
      const chunks = [];
      for (let i = 0; i < jsonStr.length; i += SHEET_STATE_CHUNK_LEN) {
        chunks.push([jsonStr.slice(i, i + SHEET_STATE_CHUNK_LEN)]);
      }
      if (!chunks.length) chunks.push(['']);
      sh.getRange(1, 1, Math.max(chunks.length + 2, 10), 1).clearContent();
      sh.getRange(1, 1, chunks.length, 1).setValues(chunks);
      sh.getRange('B1').setValue(chunks.length);
      return;
    }
  } catch (e) {}

  const props = PropertiesService.getScriptProperties();
  const prevCount = Number(props.getProperty('QH_STATE_CHUNKS') || 0);
  const nextCount = Math.max(1, Math.ceil(jsonStr.length / PROP_STATE_CHUNK_LEN));
  const updates = { QH_STATE_CHUNKS: String(nextCount) };
  for (let i = 0; i < nextCount; i++) {
    updates['QH_STATE_' + i] = jsonStr.slice(i * PROP_STATE_CHUNK_LEN, (i + 1) * PROP_STATE_CHUNK_LEN);
  }
  props.setProperties(updates, false);
  for (let i = nextCount; i < prevCount; i++) {
    props.deleteProperty('QH_STATE_' + i);
  }
}

function loadAppState_() {
  const raw = loadAppStateRaw_();
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (e) { return null; }
}

function doGet(e) {
  const action = e && e.parameter && e.parameter.action;
  if (action === 'otpStatus') {
    return jsonOut_({
      ok: true,
      gasOtpReady: true,
      mode: 'gas',
      hasAdminEmailFallback: Boolean(resolveAdminEmail_()),
    });
  }
  const raw = loadAppStateRaw_();
  if (!raw) return jsonOut_({ empty: true });
  return ContentService.createTextOutput(raw).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '';
    if (!rawBody) return jsonOut_({ ok: false, error: 'Empty request body.' });
    const payload = JSON.parse(rawBody);

    if (payload && payload.qhOtpAction) {
      return handleOtpAction_(payload);
    }

    if (payload && payload.action === 'sendOtp') {
      const secret = PropertiesService.getScriptProperties().getProperty('GAS_OTP_SECRET') || '';
      if (!secret || !constEq_(String(payload.secret || ''), secret)) {
        return jsonOut_({ ok: false, error: 'Invalid GAS_OTP_SECRET.' });
      }
      MailApp.sendEmail({
        to: String(payload.to || ''),
        subject: String(payload.subject || 'QualityHub OTP'),
        body: String(payload.text || ''),
      });
      return jsonOut_({ ok: true, sent: true });
    }

    if (payload && (Array.isArray(payload.sections) || payload.teams)) {
      saveAppStateRaw_(rawBody);
      return jsonOut_({ ok: true, upd: payload.upd || new Date().toISOString() });
    }

    return jsonOut_({ ok: false, error: 'Ignored unknown payload.' });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function handleOtpAction_(payload) {
  const act = String(payload.qhOtpAction || '');
  const now = Date.now();

  if (act === 'adminSession') {
    const cache = CacheService.getScriptCache();
    const rlKey = 'qh_admin_login_rl';
    const rawRl = cache.get(rlKey);
    const rl = rawRl ? JSON.parse(rawRl) : null;
    if (rl && rl.lockedUntil && rl.lockedUntil > now) {
      const waitSec = Math.ceil((rl.lockedUntil - now) / 1000);
      return jsonOut_({ ok: false, error: 'Too many wrong Admin PIN tries. Wait ' + waitSec + 's.' });
    }
    const pin = String(payload.adminPin || '').trim();
    const state = loadAppState_();
    const storedHash = state && state.master && state.master.pin ? String(state.master.pin) : '';
    if (!storedHash || !verifyPinGas_('master', pin, storedHash)) {
      const fails = (rl && rl.fails ? Number(rl.fails) : 0) + 1;
      const lockMs = fails >= 8 ? 120000 : fails >= 5 ? 30000 : 0;
      cache.put(rlKey, JSON.stringify({ fails: fails, lockedUntil: lockMs ? now + lockMs : 0 }), 300);
      return jsonOut_({ ok: false, error: 'Wrong Admin PIN or Admin PIN not published to cloud yet.' });
    }
    cache.remove(rlKey);
    const exp = now + ADMIN_TOKEN_TTL_MS;
    const msg = 'master:' + exp + ':' + storedHash.slice(0, 16);
    const sig = hmacHex_(getMasterKeyHex_(), msg);
    return jsonOut_({ ok: true, token: exp + '.' + sig });
  }

  if (act === 'saveEmail' || act === 'clearEmail') {
    const scopeKey = String(payload.scopeKey || '');
    const state = loadAppState_();
    const storedHash = state && state.master && state.master.pin ? String(state.master.pin) : '';
    if (!verifyAdminToken_(String(payload.gasToken || ''), storedHash, now)) {
      return jsonOut_({ ok: false, error: 'Admin session expired. Re-enter Admin PIN.' });
    }
    if (!scopeKey || !/^[a-z0-9:_-]{2,64}$/i.test(scopeKey)) {
      return jsonOut_({ ok: false, error: 'Invalid account scope.' });
    }
    const props = PropertiesService.getScriptProperties();
    const propKey = 'QH_EMAIL_' + scopeKey;
    if (act === 'clearEmail') {
      props.deleteProperty(propKey);
      return jsonOut_({ ok: true, encEmail: '' });
    }
    const cleanEmail = String(payload.email || '').trim().toLowerCase();
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(cleanEmail)) {
      return jsonOut_({ ok: false, error: 'Please enter a valid email address.' });
    }
    const encrypted = sealEmail_(cleanEmail, scopeKey);
    props.setProperty(propKey, encrypted);
    const tag = hmacHex_(getMasterKeyHex_(), 'marker:' + scopeKey + ':' + cleanEmail).slice(0, 10);
    return jsonOut_({ ok: true, encEmail: 'gasenc$v1$' + scopeKey + '$' + tag });
  }

  if (act === 'requestOtp') {
    const role = String(payload.role || '');
    const rsec = String(payload.rsec || '');
    const rfl = Number(payload.rfl || 0);
    const scopeKey = scopeKeyForRole_(role, rsec, rfl);
    if (!scopeKey) return jsonOut_({ ok: false, error: 'Invalid role selection.' });

    const cache = CacheService.getScriptCache();
    const rateKey = 'qh_rate_' + scopeKey;
    const rawRate = cache.get(rateKey);
    const rate = rawRate ? JSON.parse(rawRate) : null;
    if (rate) {
      if (now - rate.lastSentAt < OTP_COOLDOWN_MS) {
        const waitSec = Math.ceil((OTP_COOLDOWN_MS - (now - rate.lastSentAt)) / 1000);
        return jsonOut_({ ok: false, error: 'Please wait ' + waitSec + 's before requesting another OTP.' });
      }
      if (now - rate.windowStart < OTP_WINDOW_MS && rate.count >= OTP_MAX_WINDOW) {
        const waitMin = Math.ceil((OTP_WINDOW_MS - (now - rate.windowStart)) / 60000);
        return jsonOut_({ ok: false, error: 'Too many OTP requests. Try again in ' + waitMin + ' min.' });
      }
    }

    const props = PropertiesService.getScriptProperties();
    const sealed = props.getProperty('QH_EMAIL_' + scopeKey) || '';
    let recipient = sealed ? unsealEmail_(sealed, scopeKey) : '';
    if (!recipient && role === 'master') {
      recipient = resolveAdminEmail_();
    }
    if (!recipient) {
      return jsonOut_({
        ok: false,
        noRecoveryEmail: true,
        error: 'No encrypted recovery email is set for this account. Ask Admin to save a recovery email under Control -> Accounts.',
      });
    }

    const rndBytes = sha256Bytes_(Utilities.getUuid() + ':' + now + ':' + Math.random());
    const n32 = ((rndBytes[0] << 24) | (rndBytes[1] << 16) | (rndBytes[2] << 8) | rndBytes[3]) >>> 0;
    const otp = String(100000 + (n32 % 900000));
    const salt = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
    const otpHash = hmacHex_(getMasterKeyHex_(), scopeKey + ':' + salt + ':' + otp);

    cache.put('qh_otp_' + scopeKey, JSON.stringify({
      salt: salt,
      otpHash: otpHash,
      exp: now + OTP_TTL_SEC * 1000,
      attemptsLeft: OTP_MAX_ATTEMPTS,
    }), OTP_TTL_SEC);

    const nextRate = !rate || now - rate.windowStart >= OTP_WINDOW_MS
      ? { lastSentAt: now, windowStart: now, count: 1 }
      : { lastSentAt: now, windowStart: rate.windowStart, count: rate.count + 1 };
    cache.put(rateKey, JSON.stringify(nextRate), 900);

    const roleLabel = getRoleLabel_(loadAppState_(), role, rsec, rfl);
    MailApp.sendEmail({
      to: recipient,
      subject: 'QualityHub PIN Reset OTP (' + roleLabel + ')',
      body: [
        'QualityHub Security Verification',
        '',
        'Account: ' + roleLabel,
        'Your 6-digit OTP code is: ' + otp,
        '',
        'This code expires in 10 minutes and can only be used once.',
        'If you did not request a PIN reset, please ignore this email.',
      ].join('\\n'),
    });
    return jsonOut_({ ok: true, cooldownSec: 60 });
  }

  if (act === 'verifyOtp') {
    const role = String(payload.role || '');
    const rsec = String(payload.rsec || '');
    const rfl = Number(payload.rfl || 0);
    const otp = String(payload.otp || '').trim();
    const newPin = String(payload.newPin || '').trim();
    const scopeKey = scopeKeyForRole_(role, rsec, rfl);
    if (!scopeKey) return jsonOut_({ ok: false, error: 'Invalid verification request.' });
    if (newPin.length < 4) return jsonOut_({ ok: false, error: 'PIN must be at least 4 characters.' });

    const cache = CacheService.getScriptCache();
    const otpKey = 'qh_otp_' + scopeKey;
    const rawRec = cache.get(otpKey);
    if (!rawRec) return jsonOut_({ ok: false, error: 'OTP expired or missing. Request a new code.' });
    const rec = JSON.parse(rawRec);
    if (now >= rec.exp) {
      cache.remove(otpKey);
      return jsonOut_({ ok: false, error: 'OTP expired. Request a new code.' });
    }
    if (rec.attemptsLeft <= 0) {
      cache.remove(otpKey);
      return jsonOut_({ ok: false, error: 'Too many wrong OTP codes. Request a new OTP.' });
    }
    const candidateHash = hmacHex_(getMasterKeyHex_(), scopeKey + ':' + rec.salt + ':' + otp);
    if (!/^[0-9]{6}$/.test(otp) || !constEq_(candidateHash, rec.otpHash)) {
      rec.attemptsLeft -= 1;
      if (rec.attemptsLeft <= 0) cache.remove(otpKey);
      else cache.put(otpKey, JSON.stringify(rec), OTP_TTL_SEC);
      return jsonOut_({ ok: false, error: 'Invalid OTP code.' });
    }
    cache.remove(otpKey);

    const newPinHash = hashPinGas_(newPin);
    const state = loadAppState_();
    if (state) {
      if (role === 'master' && state.master) state.master.pin = newPinHash;
      else if (role === 'qm' && state.qm) state.qm.pin = newPinHash;
      else if (role === 'mgr' && Array.isArray(state.floors)) {
        const fl = state.floors.find(function (f) { return f.n === rfl; });
        if (fl && fl.mgr) fl.mgr.pin = newPinHash;
      } else if ((role === 'c1' || role === 'c2') && Array.isArray(state.sections)) {
        const sc = state.sections.find(function (s) { return s.id === rsec; });
        if (sc && sc.teams && sc.teams[role] && sc.teams[role].ctrl) {
          sc.teams[role].ctrl.pin = newPinHash;
        }
      }
      const prevMs = state.upd ? Date.parse(state.upd) : NaN;
      const nowMs = Date.now();
      state.upd = Number.isFinite(prevMs) && prevMs >= nowMs
        ? new Date(prevMs + 1).toISOString()
        : new Date(nowMs).toISOString();
      saveAppStateRaw_(JSON.stringify(state));
    }
    return jsonOut_({ ok: true, newPinHash: newPinHash });
  }

  return jsonOut_({ ok: false, error: 'Unknown OTP action.' });
}

function scopeKeyForRole_(role, rsec, rfl) {
  if (role === 'master' || role === 'qm') return role;
  if (role === 'mgr') return 'mgr:' + rfl;
  if (role === 'c1' || role === 'c2') return role + ':' + rsec;
  return '';
}

function getRoleLabel_(state, role, rsec, rfl) {
  if (role === 'master') return 'Admin';
  if (role === 'qm') return (state && state.qm && state.qm.n) || 'Quality Manager';
  if (role === 'mgr' && state && Array.isArray(state.floors)) {
    const fl = state.floors.find(function (f) { return f.n === rfl; });
    return (fl && fl.mgr && fl.mgr.n) || ('Floor ' + rfl + ' Manager');
  }
  if ((role === 'c1' || role === 'c2') && state && Array.isArray(state.sections)) {
    const sc = state.sections.find(function (s) { return s.id === rsec; });
    return (sc && sc.teams && sc.teams[role] && sc.teams[role].ctrl && sc.teams[role].ctrl.n) || role.toUpperCase();
  }
  return role.toUpperCase();
}

function verifyAdminToken_(token, storedMasterPin, now) {
  if (!token || !storedMasterPin) return false;
  const dot = token.indexOf('.');
  if (dot <= 0) return false;
  const exp = Number(token.slice(0, dot));
  const sig = token.slice(dot + 1);
  if (!Number.isFinite(exp) || now >= exp) return false;
  const expected = hmacHex_(getMasterKeyHex_(), 'master:' + exp + ':' + storedMasterPin.slice(0, 16));
  return constEq_(sig, expected);
}

function sealEmail_(plainEmail, scopeKey) {
  const ivHex = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
  const plainBytes = strToUtf8Bytes_(plainEmail);
  const cipher = new Uint8Array(plainBytes.length);
  let blockIdx = -1;
  let blockHex = '';
  for (let i = 0; i < plainBytes.length; i++) {
    const bIdx = Math.floor(i / 32);
    if (bIdx !== blockIdx) {
      blockIdx = bIdx;
      blockHex = hmacHex_(getMasterKeyHex_(), 'enc:' + scopeKey + ':' + ivHex + ':' + bIdx);
    }
    const off = (i % 32) * 2;
    cipher[i] = plainBytes[i] ^ parseInt(blockHex.slice(off, off + 2), 16);
  }
  const cHex = bytesToHex_(cipher);
  const tag = hmacHex_(getMasterKeyHex_(), 'mac:' + scopeKey + ':' + ivHex + ':' + cHex);
  return 's1$' + ivHex + '$' + cHex + '$' + tag;
}

function unsealEmail_(sealed, scopeKey) {
  const parts = String(sealed || '').split('$');
  if (parts.length !== 4 || parts[0] !== 's1') return '';
  const ivHex = parts[1], cHex = parts[2], tag = parts[3];
  const expectedTag = hmacHex_(getMasterKeyHex_(), 'mac:' + scopeKey + ':' + ivHex + ':' + cHex);
  if (!constEq_(tag, expectedTag)) return '';
  const plain = new Uint8Array(cHex.length / 2);
  let blockIdx = -1;
  let blockHex = '';
  for (let i = 0; i < plain.length; i++) {
    const bIdx = Math.floor(i / 32);
    if (bIdx !== blockIdx) {
      blockIdx = bIdx;
      blockHex = hmacHex_(getMasterKeyHex_(), 'enc:' + scopeKey + ':' + ivHex + ':' + bIdx);
    }
    const off = (i % 32) * 2;
    plain[i] = parseInt(cHex.slice(i * 2, i * 2 + 2), 16) ^ parseInt(blockHex.slice(off, off + 2), 16);
  }
  return Utilities.newBlob(Array.prototype.slice.call(plain)).getDataAsString('UTF-8');
}

function constEq_(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

function hashPinGas_(pin) {
  const saltBytes = sha256Bytes_(Utilities.getUuid() + ':' + Date.now() + ':' + Math.random()).slice(0, 16);
  const saltHex = bytesToHex_(saltBytes);
  return 'pbkdf2$120000$' + saltHex + '$' + pbkdf2Sha256Hex_(pin, saltHex, 120000, 32);
}

function verifyPinGas_(role, inputPin, storedHash) {
  if (!storedHash || !inputPin) return false;
  if (storedHash.indexOf('pbkdf2$') === 0) {
    const parts = storedHash.split('$');
    if (parts.length !== 4) return false;
    const iters = Number(parts[1]);
    const saltHex = parts[2];
    const expectedHex = parts[3];
    if (!Number.isFinite(iters) || iters < 10000 || !saltHex || !expectedHex) return false;
    return constEq_(pbkdf2Sha256Hex_(inputPin, saltHex, iters, expectedHex.length / 2), expectedHex);
  }
  const roleHash = bytesToHex_(sha256Bytes_('qlt:' + (role ? role + ':' : '') + inputPin));
  const legacyHash = bytesToHex_(sha256Bytes_('qlt:' + inputPin));
  return constEq_(storedHash, roleHash) || constEq_(storedHash, legacyHash);
}

function strToUtf8Bytes_(str) {
  const signed = Utilities.newBlob(String(str || ''), 'text/plain; charset=utf-8').getBytes();
  const out = new Uint8Array(signed.length);
  for (let i = 0; i < signed.length; i++) out[i] = signed[i] & 0xff;
  return out;
}

function bytesToHex_(bytes) {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) hex += (bytes[i] & 0xff).toString(16).padStart(2, '0');
  return hex;
}

function sha256Bytes_(str) {
  return jsSha256Raw_(strToUtf8Bytes_(str));
}

function hmacHex_(keyStr, msgStr) {
  let key = strToUtf8Bytes_(keyStr);
  if (key.length > 64) key = jsSha256Raw_(key);
  const ipad = new Uint8Array(64), opad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    const k = i < key.length ? key[i] : 0;
    ipad[i] = k ^ 0x36;
    opad[i] = k ^ 0x5c;
  }
  const msg = strToUtf8Bytes_(msgStr);
  const inner = new Uint8Array(64 + msg.length);
  inner.set(ipad); inner.set(msg, 64);
  const ih = jsSha256Raw_(inner);
  const outer = new Uint8Array(96);
  outer.set(opad); outer.set(ih, 64);
  return bytesToHex_(jsSha256Raw_(outer));
}

const JS_SHA256_K_ = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

function jsSha256Raw_(bytes) {
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ]);
  const len = bytes.length;
  const bitLenHi = Math.floor((len * 8) / 0x100000000);
  const bitLenLo = (len * 8) >>> 0;
  const padLen = ((len + 8) >> 6) * 64 + 64;
  const buf = new Uint8Array(padLen);
  buf.set(bytes);
  buf[len] = 0x80;
  buf[padLen - 8] = (bitLenHi >>> 24) & 0xff;
  buf[padLen - 7] = (bitLenHi >>> 16) & 0xff;
  buf[padLen - 6] = (bitLenHi >>> 8) & 0xff;
  buf[padLen - 5] = bitLenHi & 0xff;
  buf[padLen - 4] = (bitLenLo >>> 24) & 0xff;
  buf[padLen - 3] = (bitLenLo >>> 16) & 0xff;
  buf[padLen - 2] = (bitLenLo >>> 8) & 0xff;
  buf[padLen - 1] = bitLenLo & 0xff;
  const W = new Uint32Array(64);
  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4;
      W[i] = ((buf[j] << 24) | (buf[j + 1] << 16) | (buf[j + 2] << 8) | buf[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = ((W[i - 15] >>> 7) | (W[i - 15] << 25)) ^ ((W[i - 15] >>> 18) | (W[i - 15] << 14)) ^ (W[i - 15] >>> 3);
      const s1 = ((W[i - 2] >>> 17) | (W[i - 2] << 15)) ^ ((W[i - 2] >>> 19) | (W[i - 2] << 13)) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + JS_SHA256_K_[i] + W[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    out[i * 4] = (H[i] >>> 24) & 0xff;
    out[i * 4 + 1] = (H[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (H[i] >>> 8) & 0xff;
    out[i * 4 + 3] = H[i] & 0xff;
  }
  return out;
}

function pbkdf2Sha256Hex_(password, saltHex, iterations, keyBytes) {
  let key = strToUtf8Bytes_(password);
  if (key.length > 64) key = jsSha256Raw_(key);
  const ipad = new Uint8Array(64), opad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    const k = i < key.length ? key[i] : 0;
    ipad[i] = k ^ 0x36;
    opad[i] = k ^ 0x5c;
  }
  function hmacBlk(msg) {
    const inner = new Uint8Array(64 + msg.length);
    inner.set(ipad); inner.set(msg, 64);
    const ih = jsSha256Raw_(inner);
    const outer = new Uint8Array(96);
    outer.set(opad); outer.set(ih, 64);
    return jsSha256Raw_(outer);
  }
  const salt = new Uint8Array(saltHex.length / 2);
  for (let i = 0; i < salt.length; i++) salt[i] = parseInt(saltHex.slice(i * 2, i * 2 + 2), 16);
  const blocks = Math.ceil(keyBytes / 32);
  const dk = new Uint8Array(blocks * 32);
  const initBuf = new Uint8Array(salt.length + 4);
  initBuf.set(salt);
  for (let b = 1; b <= blocks; b++) {
    initBuf[salt.length] = (b >>> 24) & 0xff;
    initBuf[salt.length + 1] = (b >>> 16) & 0xff;
    initBuf[salt.length + 2] = (b >>> 8) & 0xff;
    initBuf[salt.length + 3] = b & 0xff;
    let u = hmacBlk(initBuf);
    const t = new Uint8Array(u);
    for (let c = 2; c <= iterations; c++) {
      u = hmacBlk(u);
      for (let j = 0; j < 32; j++) t[j] ^= u[j];
    }
    dk.set(t, (b - 1) * 32);
  }
  let hex = '';
  for (let i = 0; i < keyBytes; i++) hex += dk[i].toString(16).padStart(2, '0');
  return hex;
}
`;
