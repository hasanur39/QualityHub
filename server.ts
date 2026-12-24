import 'dotenv/config';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import nodemailer from 'nodemailer';
import { INITIAL_DATA } from './src/data/initialData.ts';
import type { QualityHubData, Role } from './src/types.ts';
import {
  OtpStore,
  SessionRateLimiter,
  decryptRecoveryEmail,
  deriveKey32,
  encryptRecoveryEmail,
  getRolePinAndEncEmailFromData,
  hashPinNode,
  isValidEmail,
  issueServerToken,
  normalizeEmail,
  resolveListenOptions,
  scopeKeyForRole,
  verifyPinNode,
  verifyServerToken,
} from './src/server/otpService.ts';

const CLOUD_SYNC_URL =
  'https://script.google.com/macros/s/AKfycbzkYBj-FrJcJu2mMyH1YAhep1BgmGMbZqRIEdcejAvwzWdxup_-x0woyhEc-MAZqx6xXQ/exec';

function nextMonotonicTimestamp(prevUpd?: string, nowMs: number = Date.now()): string {
  const nowIso = new Date(nowMs).toISOString();
  if (!prevUpd) return nowIso;
  const prevMs = Date.parse(prevUpd);
  if (Number.isFinite(prevMs) && prevMs >= nowMs) {
    return new Date(prevMs + 1).toISOString();
  }
  return nowIso;
}

function isValidFloorNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 500;
}

function parseCloudDataForServer(raw: unknown, depth: number = 0): QualityHubData | null {
  if (raw == null || depth > 6) return null;
  let candidate: unknown = raw;
  if (typeof candidate === 'string') {
    const trimmed = candidate.trim();
    if (!trimmed) return null;
    try {
      candidate = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (typeof candidate !== 'object' || candidate === null) return null;
  const record = candidate as Record<string, unknown>;
  for (const wrapperKey of ['data', 'state', 'payload', 'result']) {
    if (record[wrapperKey] !== undefined && !record.sections && !record.teams) {
      return parseCloudDataForServer(record[wrapperKey], depth + 1);
    }
  }
  const hasSections = Array.isArray(record.sections) && record.sections.length > 0;
  const hasTeams = typeof record.teams === 'object' && record.teams !== null;
  if (!hasSections && !hasTeams) return null;
  return record as unknown as QualityHubData;
}

function serializeDataForServer(data: QualityHubData): string {
  return JSON.stringify(data, (k, v) => (k === 'tm' ? undefined : v));
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EPHEMERAL_ENC_FALLBACK = crypto.randomBytes(32);
const EPHEMERAL_AUTH_FALLBACK = crypto.randomBytes(32);

interface RuntimeKeyStore {
  encKey: Buffer;
  authKey: Buffer;
}

let cachedRuntimeKeys: RuntimeKeyStore | null = null;

function getRuntimeFallbackKeys(): RuntimeKeyStore {
  if (!cachedRuntimeKeys) {
    // Strictly in-memory fallback keys — never write secret key material to /tmp or disk
    cachedRuntimeKeys = {
      encKey: EPHEMERAL_ENC_FALLBACK,
      authKey: EPHEMERAL_AUTH_FALLBACK,
    };
  }
  return cachedRuntimeKeys;
}

function getEmailEncKey(): Buffer {
  const fallback = getRuntimeFallbackKeys().encKey;
  const explicit = cleanEnvStr(process.env.EMAIL_ENCRYPTION_KEY);
  if (explicit) return deriveKey32(explicit, fallback);
  const seed =
    cleanEnvStr(process.env.AUTH_SESSION_SECRET) ||
    cleanEnvStr(process.env.GAS_OTP_SECRET) ||
    cleanEnvStr(process.env.SMTP_PASS);
  return seed ? deriveKey32(`qh-email-enc-v1:${seed}`, fallback) : fallback;
}

export function getAuthSigningKey(): Buffer {
  const fallback = getRuntimeFallbackKeys().authKey;
  const explicit = cleanEnvStr(process.env.AUTH_SESSION_SECRET);
  if (explicit) return deriveKey32(explicit, fallback);
  const seed =
    cleanEnvStr(process.env.EMAIL_ENCRYPTION_KEY) ||
    cleanEnvStr(process.env.GAS_OTP_SECRET) ||
    cleanEnvStr(process.env.SMTP_PASS);
  return seed ? deriveKey32(`qh-auth-sign-v1:${seed}`, fallback) : fallback;
}

const otpStore = new OtpStore(crypto.createHmac('sha256', getAuthSigningKey()).update('otp-store').digest());
const sessionRateLimiter = new SessionRateLimiter();
const otpIpRateLimiter = new SessionRateLimiter();
let cachedCloudData: QualityHubData | null = null;

function isValidRole(r: unknown): r is Exclude<Role, ''> {
  return r === 'master' || r === 'qm' || r === 'mgr' || r === 'c1' || r === 'c2';
}

async function fetchAuthoritativeCloudData(): Promise<QualityHubData | null> {
  try {
    const sep = CLOUD_SYNC_URL.includes('?') ? '&' : '?';
    const res = await fetch(`${CLOUD_SYNC_URL}${sep}_=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const text = await res.text();
    if (!text.trim()) return null;
    const parsed = parseCloudDataForServer(JSON.parse(text));
    if (parsed) cachedCloudData = parsed;
    return parsed;
  } catch {
    return null;
  }
}

async function resolveAuthoritativeState(): Promise<QualityHubData> {
  const live = await fetchAuthoritativeCloudData();
  return live || cachedCloudData || INITIAL_DATA;
}

async function pushCloudStateFromServer(data: QualityHubData): Promise<void> {
  try {
    await fetch(CLOUD_SYNC_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: serializeDataForServer(data),
      redirect: 'follow',
      signal: AbortSignal.timeout(6000),
    });
  } catch {
    // Client will also persist and retry sync
  }
}

function cleanEnvStr(val: string | undefined): string {
  const s = (val || '').trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1).trim();
  }
  return s;
}

function getMailMode(): 'smtp' | 'gas' | 'unconfigured' {
  if (cleanEnvStr(process.env.SMTP_USER) && cleanEnvStr(process.env.SMTP_PASS)) return 'smtp';
  if (cleanEnvStr(process.env.GAS_OTP_SECRET)) return 'gas';
  return 'unconfigured';
}

async function sendOtpEmail(
  toEmail: string,
  roleLabel: string,
  otp: string,
): Promise<{ ok: boolean; error?: string; code?: string }> {
  const mode = getMailMode();
  const subject = `QualityHub PIN Reset OTP (${roleLabel})`;
  const text = [
    `QualityHub Security Verification`,
    ``,
    `Account: ${roleLabel}`,
    `Your 6-digit OTP code is: ${otp}`,
    ``,
    `This code expires in 10 minutes and can only be used once.`,
    `If you did not request a PIN reset, please ignore this email.`,
  ].join('\n');

  let smtpErrorHint = '';

  if (mode === 'smtp') {
    const rawHost = cleanEnvStr(process.env.SMTP_HOST);
    const isValidHostname = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(rawHost);
    const host = isValidHostname ? rawHost : 'smtp.gmail.com';
    const configuredPort = Number(cleanEnvStr(process.env.SMTP_PORT)) || 465;
    const user = cleanEnvStr(process.env.SMTP_USER);
    let pass = cleanEnvStr(process.env.SMTP_PASS);
    if (host.toLowerCase().includes('gmail') && /^[a-z ]+$/i.test(pass)) {
      const compact = pass.replace(/\s+/g, '');
      if (compact.length === 16) pass = compact;
    }
    const fromAddr = cleanEnvStr(process.env.SMTP_FROM) || user;

    const tryPorts = configuredPort === 465 ? [465, 587] : [configuredPort];
    let lastErr: { code?: string; responseCode?: number; command?: string } | null = null;

    for (const port of tryPorts) {
      try {
        const transporter = nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          auth: { user, pass },
          connectionTimeout: 8000,
          greetingTimeout: 8000,
          socketTimeout: 10000,
        });
        await transporter.sendMail({
          from: fromAddr,
          to: toEmail,
          subject,
          text,
        });
        return { ok: true };
      } catch (err) {
        const e = err as { code?: string; responseCode?: number; command?: string };
        lastErr = e;
        const code = e?.code || (e?.responseCode ? `SMTP_${e.responseCode}` : 'SMTP_ERROR');
        console.error('[OTP SMTP attempt failed]', { port, code, responseCode: e?.responseCode, command: e?.command });
        if (e?.responseCode === 535 || code === 'EAUTH') break;
      }
    }

    const code = lastErr?.code || (lastErr?.responseCode ? `SMTP_${lastErr.responseCode}` : 'SMTP_ERROR');
    smtpErrorHint =
      lastErr?.responseCode === 535 || code === 'EAUTH'
        ? 'Mail server rejected SMTP username/app-password (EAUTH). Verify SMTP_USER and Gmail App Password.'
        : code === 'ETIMEDOUT' || code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === 'EDNS'
          ? `Could not connect to SMTP mail server (${code}). Check SMTP_HOST / SMTP_PORT.`
          : `Failed to send OTP email (${code}).`;

    if (!cleanEnvStr(process.env.GAS_OTP_SECRET)) {
      return { ok: false, error: smtpErrorHint, code };
    }
  }

  if (cleanEnvStr(process.env.GAS_OTP_SECRET)) {
    const res = await fetch(CLOUD_SYNC_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'sendOtp',
        secret: cleanEnvStr(process.env.GAS_OTP_SECRET),
        to: toEmail,
        subject,
        text,
      }),
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return { ok: false, error: smtpErrorHint || 'Google Apps Script mail endpoint returned an error.' };
    }
    const raw = await res.text();
    try {
      const parsed = JSON.parse(raw) as { ok?: boolean; sent?: boolean; error?: string };
      if (parsed.ok === false || parsed.error) {
        return { ok: false, error: parsed.error || smtpErrorHint || 'Apps Script rejected OTP send.' };
      }
      if (parsed.sent === true || parsed.ok === true) {
        return { ok: true };
      }
    } catch {
      // Fall through if GAS returned non-JSON or old doPost response
    }
    return {
      ok: false,
      error:
        smtpErrorHint ||
        'Your Google Apps Script Web App does not handle sendOtp yet. Update Code.gs or configure SMTP secrets.',
    };
  }

  return {
    ok: false,
    error: 'Email delivery is not configured on the server yet.',
  };
}

function latestMtimeMs(targetPath: string): number {
  if (!fs.existsSync(targetPath)) return 0;
  const st = fs.statSync(targetPath);
  if (!st.isDirectory()) return st.mtimeMs;
  let maxMs = st.mtimeMs;
  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'dist-standalone') continue;
    const childMs = latestMtimeMs(path.join(targetPath, entry.name));
    if (childMs > maxMs) maxMs = childMs;
  }
  return maxMs;
}

let standaloneRebuildPromise: Promise<void> | null = null;

async function ensureFreshStandaloneHtml(rootDir: string, standalonePath: string): Promise<void> {
  if (process.env.NODE_ENV === 'production') return;
  const outMtime = fs.existsSync(standalonePath) ? fs.statSync(standalonePath).mtimeMs : 0;
  const srcLatest = Math.max(
    latestMtimeMs(path.join(rootDir, 'src')),
    latestMtimeMs(path.join(rootDir, 'package.json')),
    latestMtimeMs(path.join(rootDir, 'vite.config.standalone.ts')),
    latestMtimeMs(path.join(rootDir, 'scripts', 'build-standalone.mjs')),
    latestMtimeMs(path.join(rootDir, 'public', 'icon.svg')),
    latestMtimeMs(path.join(rootDir, 'public', 'clock-wallpaper-hd.jpg')),
  );
  if (outMtime >= srcLatest && outMtime > 0) return;

  if (!standaloneRebuildPromise) {
    standaloneRebuildPromise = new Promise<void>((resolve, reject) => {
      execFile(
        process.platform === 'win32' ? 'npm.cmd' : 'npm',
        ['run', 'build:standalone'],
        { cwd: rootDir, timeout: 60000 },
        (err) => {
          standaloneRebuildPromise = null;
          if (err) reject(err);
          else resolve();
        },
      );
    });
  }
  await standaloneRebuildPromise;
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
    );
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self' data: blob:",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: https:",
        "font-src 'self' data:",
        "connect-src 'self' https://script.google.com https://script.googleusercontent.com https://api.open-meteo.com https://hasanur39.github.io",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; '),
    );
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
    }
    next();
  });

  app.get('/version.json', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  async function handleAdminStandaloneDownload(
    bearer: string,
    res: express.Response,
    asAttachment: boolean,
  ): Promise<void> {
    if (!bearer) {
      res.status(403).json({ error: 'Only an authenticated Admin can download the offline HTML.' });
      return;
    }

    const authState = await resolveAuthoritativeState();
    const liveMasterPin = authState.master?.pin || '';
    const claims = liveMasterPin
      ? verifyServerToken(bearer, getAuthSigningKey(), liveMasterPin)
      : null;
    if (!claims || claims.role !== 'master') {
      res.status(403).json({ error: 'Only an authenticated Admin can download the offline HTML.' });
      return;
    }

    const standalonePath = path.resolve(__dirname, 'dist-standalone', 'index.html');
    try {
      await ensureFreshStandaloneHtml(__dirname, standalonePath);
    } catch {
      // Fall back to existing file if on-demand dev rebuild fails
    }
    if (!fs.existsSync(standalonePath)) {
      res.status(404).send('Standalone index.html not built yet. Run npm run build:standalone.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    if (asAttachment) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
      res.sendFile(standalonePath, { etag: false, lastModified: false });
      return;
    }

    // Serve fetch-based download as application/octet-stream (with X-Content-Type-Options: nosniff)
    // so reverse-proxy HTML sub_filters (e.g. nginx sub_filter_types text/html) never inject
    // preview wrapper scripts into the self-contained offline index.html payload.
    const htmlBuffer = fs.readFileSync(standalonePath);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.send(htmlBuffer);
  }

  app.get('/download/index.html', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const headerToken = typeof req.headers['x-admin-token'] === 'string' ? req.headers['x-admin-token'].trim() : '';
    const bearer = (authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '') || headerToken;
    await handleAdminStandaloneDownload(bearer, res, true);
  });

  app.post('/api/download/standalone', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const headerToken = typeof req.headers['x-admin-token'] === 'string' ? req.headers['x-admin-token'].trim() : '';
    const bodyToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const token = bodyToken || headerToken || (authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '');
    await handleAdminStandaloneDownload(token, res, false);
  });

  // Report mail capability only (never exposes email addresses or secrets)
  app.get('/api/auth/mail-status', (_req, res) => {
    const mode = getMailMode();
    res.json({
      configured: mode !== 'unconfigured',
      mode,
      hasAdminEnvEmail: isValidEmail(process.env.ADMIN_RECOVERY_EMAIL || ''),
    });
  });

  // Issue a short-lived HMAC Bearer session token held strictly in browser JS memory
  app.post('/api/auth/session', async (req, res) => {
    const { role, rsec = '', rfl = 0, pin } = req.body ?? {};
    if (!isValidRole(role) || typeof rsec !== 'string' || !isValidFloorNumber(rfl) || typeof pin !== 'string') {
      res.status(400).json({ error: 'Invalid login payload' });
      return;
    }

    const clientIp = (req.ip || req.socket?.remoteAddress || 'unknown').trim();
    const rateKey = `${clientIp}:${scopeKeyForRole(role, rsec, rfl)}`;
    const waitSec = sessionRateLimiter.checkLockout(rateKey);
    if (waitSec > 0) {
      res.setHeader('Retry-After', String(waitSec));
      res.status(429).json({
        error: `Too many failed PIN attempts. Wait ${waitSec}s before trying again.`,
        waitSec,
      });
      return;
    }

    const authState = await resolveAuthoritativeState();
    const hashToCheck = getRolePinAndEncEmailFromData(authState, role, rsec, rfl).pinHash;

    if (!hashToCheck) {
      res.status(401).json({ error: 'Account PIN not configured' });
      return;
    }

    const valid = await verifyPinNode(role, pin.trim(), hashToCheck);
    if (!valid) {
      const locked = sessionRateLimiter.recordFailure(rateKey);
      if (locked > 0) {
        res.setHeader('Retry-After', String(locked));
        res.status(429).json({
          error: `Too many failed PIN attempts. Locked for ${locked}s.`,
          waitSec: locked,
        });
        return;
      }
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    sessionRateLimiter.clear(rateKey);
    const token = issueServerToken(role, rsec, rfl, hashToCheck, getAuthSigningKey());
    res.json({ ok: true, token });
  });

  // Admin-only route to AES-256-GCM encrypt a user's recovery email bound to their role scope
  app.post('/api/auth/encrypt-email', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const authState = await resolveAuthoritativeState();
    const liveMasterPin = authState.master?.pin || '';

    const claims = liveMasterPin
      ? verifyServerToken(bearer, getAuthSigningKey(), liveMasterPin)
      : null;
    if (!claims || claims.role !== 'master') {
      res.status(403).json({ error: 'Only an authenticated Admin can update recovery emails.' });
      return;
    }

    const { targetRole, rsec = '', rfl = 0, email } = req.body ?? {};
    if (!isValidRole(targetRole) || typeof rsec !== 'string' || !isValidFloorNumber(rfl) || typeof email !== 'string') {
      res.status(400).json({ error: 'Invalid recovery email request.' });
      return;
    }

    const clean = normalizeEmail(email);
    if (!clean) {
      res.json({ ok: true, encEmail: '' });
      return;
    }
    if (!isValidEmail(clean)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const scopeKey = scopeKeyForRole(targetRole, rsec, rfl);
    const encEmail = encryptRecoveryEmail(clean, scopeKey, getEmailEncKey());
    res.json({ ok: true, encEmail });
  });

  // Request a 6-digit OTP sent strictly to the encrypted recovery email (never exposed to browser)
  app.post('/api/auth/otp/request', async (req, res) => {
    const { role, rsec = '', rfl = 0, encEmail: clientEncEmail = '' } = req.body ?? {};
    if (!isValidRole(role) || typeof rsec !== 'string' || !isValidFloorNumber(rfl)) {
      res.status(400).json({ error: 'Invalid role selection.' });
      return;
    }

    const clientIp = (req.ip || req.socket?.remoteAddress || 'unknown').trim();
    const ipWaitSec = otpIpRateLimiter.checkLockout(`otp-req:${clientIp}`);
    if (ipWaitSec > 0) {
      res.setHeader('Retry-After', String(ipWaitSec));
      res.status(429).json({
        error: `Too many OTP requests. Please wait ${ipWaitSec}s.`,
        waitSec: ipWaitSec,
      });
      return;
    }

    const scopeKey = scopeKeyForRole(role, rsec, rfl);
    const quota = otpStore.checkSendQuota(scopeKey);
    if (!quota.ok) {
      otpIpRateLimiter.recordFailure(`otp-req:${clientIp}`);
      res.status(429).json({
        error: `Please wait ${quota.waitSec}s before requesting another OTP.`,
        waitSec: quota.waitSec,
      });
      return;
    }

    const mailMode = getMailMode();
    if (mailMode === 'unconfigured') {
      res.status(503).json({
        needsMailSetup: true,
        error: 'Email delivery is not configured yet. Set Gmail SMTP secrets or Google Apps Script OTP bridge.',
      });
      return;
    }

    const cloudData = await fetchAuthoritativeCloudData();
    const cloudRoleInfo = cloudData
      ? getRolePinAndEncEmailFromData(cloudData, role, rsec, rfl)
      : null;

    const safeClientEnc =
      typeof clientEncEmail === 'string' && clientEncEmail.length <= 2048 ? clientEncEmail : '';
    const encToken = cloudRoleInfo?.encEmail || safeClientEnc;
    let recipientEmail = encToken ? decryptRecoveryEmail(encToken, scopeKey, getEmailEncKey()) : null;

    if (!recipientEmail && role === 'master') {
      const envAdminEmail = (
        cleanEnvStr(process.env.ADMIN_RECOVERY_EMAIL) || cleanEnvStr(process.env.SMTP_USER)
      ).toLowerCase();
      if (isValidEmail(envAdminEmail)) {
        recipientEmail = envAdminEmail;
      }
    }

    if (!recipientEmail) {
      res.status(400).json({
        noRecoveryEmail: true,
        error:
          'No encrypted recovery email is set for this account. Ask Admin to save a recovery email under Control → Accounts.',
      });
      return;
    }

    const { otp } = otpStore.createChallenge(scopeKey);
    const roleLabel = cloudRoleInfo?.label || role.toUpperCase();

    try {
      const sent = await sendOtpEmail(recipientEmail, roleLabel, otp);
      if (!sent.ok) {
        otpStore.clearChallenge(scopeKey);
        res.status(502).json({ error: sent.error || 'Failed to send OTP email.' });
        return;
      }
      res.json({ ok: true, cooldownSec: 60 });
    } catch {
      otpStore.clearChallenge(scopeKey);
      res.status(502).json({ error: 'Failed to send OTP email. Check mail server credentials.' });
    }
  });

  // Verify 6-digit OTP and set a new PBKDF2 PIN hash
  app.post('/api/auth/otp/verify', async (req, res) => {
    const { role, rsec = '', rfl = 0, otp = '', newPin = '' } = req.body ?? {};
    if (
      !isValidRole(role) ||
      typeof rsec !== 'string' ||
      !isValidFloorNumber(rfl) ||
      typeof otp !== 'string' ||
      typeof newPin !== 'string'
    ) {
      res.status(400).json({ error: 'Invalid verification request.' });
      return;
    }

    const cleanPin = newPin.trim();
    if (cleanPin.length < 4) {
      res.status(400).json({ error: 'PIN must be at least 4 characters.' });
      return;
    }

    const clientIp = (req.ip || req.socket?.remoteAddress || 'unknown').trim();
    const ipVerifyWait = otpIpRateLimiter.checkLockout(`otp-ver:${clientIp}`);
    if (ipVerifyWait > 0) {
      res.setHeader('Retry-After', String(ipVerifyWait));
      res.status(429).json({
        error: `Too many invalid OTP attempts. Wait ${ipVerifyWait}s.`,
        waitSec: ipVerifyWait,
      });
      return;
    }

    const scopeKey = scopeKeyForRole(role, rsec, rfl);
    const check = otpStore.verifyChallenge(scopeKey, otp);
    if (!check.ok) {
      otpIpRateLimiter.recordFailure(`otp-ver:${clientIp}`);
      const msg =
        check.reason === 'expired'
          ? 'OTP expired. Request a new code.'
          : check.reason === 'attempts'
            ? 'Too many wrong OTP codes. Request a new OTP.'
            : 'Invalid OTP code.';
      res.status(401).json({ error: msg, reason: check.reason });
      return;
    }
    otpIpRateLimiter.clear(`otp-ver:${clientIp}`);

    const newPinHash = await hashPinNode(cleanPin);

    // Sync new PIN hash straight to Google Apps Script cloud if reachable
    const cloudData = await fetchAuthoritativeCloudData();
    if (cloudData) {
      const next = structuredClone(cloudData);
      if (role === 'master') next.master.pin = newPinHash;
      else if (role === 'qm') next.qm.pin = newPinHash;
      else if (role === 'mgr') {
        const fl = next.floors.find((f) => f.n === rfl);
        if (fl) fl.mgr.pin = newPinHash;
      } else {
        const sec = next.sections.find((s) => s.id === rsec);
        if (sec) sec.teams[role].ctrl.pin = newPinHash;
      }
      next.upd = nextMonotonicTimestamp(cloudData.upd);
      cachedCloudData = next;
      await pushCloudStateFromServer(next);
    }

    res.json({ ok: true, newPinHash });
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}

async function startServer() {
  const { port, host } = resolveListenOptions();
  const app = createApp();
  const httpServer = http.createServer(app);
  let viteInstance: { close: () => Promise<void>; middlewares: express.RequestHandler } | null = null;

  if (process.env.NODE_ENV !== 'production') {
    if (process.env.DISABLE_HMR === 'true') {
      const noHmrClientJs = [
        'const sheetsMap = new Map();',
        'const linkSheetsMap = new Map();',
        'if ("document" in globalThis) {',
        '  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => sheetsMap.set(el.getAttribute("data-vite-dev-id"), el));',
        '  document.querySelectorAll(\'link[rel="stylesheet"][data-vite-dev-id]\').forEach((el) => linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el));',
        '}',
        'export function updateStyle(id, content) {',
        '  if (linkSheetsMap.has(id)) return;',
        '  let style = sheetsMap.get(id);',
        '  if (!style) {',
        '    style = document.createElement("style");',
        '    style.setAttribute("type", "text/css");',
        '    style.setAttribute("data-vite-dev-id", id);',
        '    style.textContent = content;',
        '    document.head.appendChild(style);',
        '  } else if (style.textContent !== content) {',
        '    style.textContent = content;',
        '  }',
        '  sheetsMap.set(id, style);',
        '}',
        'export function removeStyle(id) {',
        '  if (linkSheetsMap.has(id)) {',
        '    document.querySelectorAll(`link[rel="stylesheet"][data-vite-dev-id="${CSS.escape(id)}"]`).forEach((el) => el.remove());',
        '    linkSheetsMap.delete(id);',
        '  }',
        '  const style = sheetsMap.get(id);',
        '  if (style) {',
        '    document.head.removeChild(style);',
        '    sheetsMap.delete(id);',
        '  }',
        '}',
        'export function injectQuery(url, queryToInject) {',
        '  if (url[0] !== "." && url[0] !== "/") return url;',
        '  const pathname = url.replace(/[?#].*$/, "");',
        '  const { search, hash } = new URL(url, "http://vite.dev");',
        '  return `${pathname}?${queryToInject}${search ? "&" + search.slice(1) : ""}${hash || ""}`;',
        '}',
        'export function createHotContext() {',
        '  const noop = () => {};',
        '  return { data: {}, accept: noop, acceptExports: noop, dispose: noop, prune: noop, invalidate: noop, decline: noop, on: noop, off: noop, send: noop };',
        '}',
        'export class ErrorOverlay { constructor() {} }',
      ].join('\n');
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(noHmrClientJs);
      });
    }
    const viteReadyPromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: { server: httpServer },
            ws: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
            hmr: process.env.DISABLE_HMR === 'true' ? false : undefined,
          },
          appType: 'spa',
        }),
      )
      .then((vite) => {
        viteInstance = vite;
        return vite;
      });
    viteReadyPromise.catch((err) => {
      console.error('[Vite dev middleware initialization failed]', err);
    });
    app.use(async (req, res, next) => {
      try {
        const vite = await viteReadyPromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.get('/sw.js', (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      next();
    });
    app.get('/manifest.webmanifest', (_req, res, next) => {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      next();
    });
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  httpServer.on('error', (err) => {
    console.error('[Server listen error]', err);
    process.exitCode = 1;
  });

  const shutdown = () => {
    const forceExitTimer = setTimeout(() => process.exit(0), 1200);
    forceExitTimer.unref();
    httpServer.closeIdleConnections?.();
    void Promise.resolve(viteInstance?.close()).finally(() => {
      httpServer.closeAllConnections?.();
      httpServer.close(() => process.exit(0));
    });
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);

  httpServer.listen(port, host, () => {
    console.log(`QualityHub server listening on http://${host}:${port}`);
    void fetchAuthoritativeCloudData();
  });
}

const isEntrypoint = (() => {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(__filename);
  } catch {
    return path.resolve(process.argv[1]) === __filename;
  }
})();

if (isEntrypoint) {
  void startServer();
}
