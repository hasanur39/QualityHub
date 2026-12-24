import crypto from 'node:crypto';
import type { QualityHubData, Role, TeamKey } from '../types.ts';

const EMAIL_TOKEN_PREFIX = 'gcm$v1';
const PBKDF2_PREFIX = 'pbkdf2';
const PBKDF2_ITERATIONS = 120_000;

export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const OTP_COOLDOWN_MS = 60 * 1000; // 60 seconds between sends
export const OTP_REQUEST_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const OTP_MAX_REQUESTS_PER_WINDOW = 5;
export const OTP_MAX_ATTEMPTS = 5;
export const SERVER_TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

export interface ServerSessionClaims {
  role: Exclude<Role, ''>;
  rsec: string;
  rfl: number;
  pinSig: string;
  exp: number;
}

export interface OtpChallengeRecord {
  scopeKey: string;
  salt: string;
  otpHash: string;
  exp: number;
  attemptsLeft: number;
}

export interface OtpSendRateRecord {
  lastSentAt: number;
  windowStart: number;
  count: number;
}

export function isValidEmail(email: string): boolean {
  const clean = email.trim();
  if (!clean || clean.length > 160) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function deriveKey32(secret: string | undefined, fallbackKey: Buffer): Buffer {
  if (secret && secret.trim().length > 0) {
    return crypto.createHash('sha256').update(secret.trim(), 'utf8').digest();
  }
  return fallbackKey;
}

export function constantTimeEqualStr(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ab.length !== bb.length) {
    crypto.timingSafeEqual(ab, ab);
    return false;
  }
  return crypto.timingSafeEqual(ab, bb);
}

export function scopeKeyForRole(
  role: Exclude<Role, ''>,
  rsec: string,
  rfl: number,
): string {
  if (role === 'master' || role === 'qm') return role;
  if (role === 'mgr') return `mgr:${rfl}`;
  return `${role}:${rsec}`;
}

export function encryptRecoveryEmail(
  plainEmail: string,
  scopeKey: string,
  key32: Buffer,
): string {
  const clean = normalizeEmail(plainEmail);
  if (!isValidEmail(clean)) {
    throw new Error('Invalid recovery email address');
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key32, iv);
  cipher.setAAD(Buffer.from(`qh-email-v1:${scopeKey}`, 'utf8'));
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${EMAIL_TOKEN_PREFIX}$${iv.toString('hex')}$${tag.toString('hex')}$${encrypted.toString('hex')}`;
}

export function decryptRecoveryEmail(
  token: string,
  scopeKey: string,
  key32: Buffer,
): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('$');
  if (parts.length !== 5 || `${parts[0]}$${parts[1]}` !== EMAIL_TOKEN_PREFIX) {
    return null;
  }
  try {
    const iv = Buffer.from(parts[2], 'hex');
    const tag = Buffer.from(parts[3], 'hex');
    const ciphertext = Buffer.from(parts[4], 'hex');
    if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) {
      return null;
    }
    const decipher = crypto.createDecipheriv('aes-256-gcm', key32, iv);
    decipher.setAAD(Buffer.from(`qh-email-v1:${scopeKey}`, 'utf8'));
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    return isValidEmail(decrypted) ? decrypted : null;
  } catch {
    return null;
  }
}

export function sha256HexNode(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export function hashPinNode(pin: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16);
    crypto.pbkdf2(pin, salt, PBKDF2_ITERATIONS, 32, 'sha256', (err, derived) => {
      if (err) return reject(err);
      resolve(`${PBKDF2_PREFIX}$${PBKDF2_ITERATIONS}$${salt.toString('hex')}$${derived.toString('hex')}`);
    });
  });
}

export function verifyPinNode(role: string, inputPin: string, storedHash: string): Promise<boolean> {
  if (!storedHash || !inputPin) return Promise.resolve(false);

  if (storedHash.startsWith(`${PBKDF2_PREFIX}$`)) {
    const parts = storedHash.split('$');
    if (parts.length !== 4) return Promise.resolve(false);
    const iterations = Number(parts[1]);
    const salt = Buffer.from(parts[2], 'hex');
    const expectedHex = parts[3];
    if (!Number.isFinite(iterations) || iterations < 10_000 || salt.length === 0 || !expectedHex) {
      return Promise.resolve(false);
    }
    return new Promise((resolve) => {
      crypto.pbkdf2(inputPin, salt, iterations, expectedHex.length / 2, 'sha256', (err, derived) => {
        if (err) return resolve(false);
        resolve(constantTimeEqualStr(derived.toString('hex'), expectedHex));
      });
    });
  }

  const roleHash = sha256HexNode(`qlt:${role ? role + ':' : ''}${inputPin}`);
  const legacyHash = sha256HexNode(`qlt:${inputPin}`);
  return Promise.resolve(
    constantTimeEqualStr(storedHash, roleHash) || constantTimeEqualStr(storedHash, legacyHash),
  );
}

export function issueServerToken(
  role: Exclude<Role, ''>,
  rsec: string,
  rfl: number,
  pinHash: string,
  signingKey32: Buffer,
  now: number = Date.now(),
): string {
  const claims: ServerSessionClaims = {
    role,
    rsec,
    rfl,
    pinSig: sha256HexNode(`pin:${role}:${rsec}:${rfl}:${pinHash}`),
    exp: now + SERVER_TOKEN_TTL_MS,
  };
  const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', signingKey32).update(payload, 'utf8').digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyServerToken(
  token: string,
  signingKey32: Buffer,
  expectedLivePinHash?: string,
  now: number = Date.now(),
): ServerSessionClaims | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payload || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', signingKey32).update(payload, 'utf8').digest('base64url');
  if (!constantTimeEqualStr(sig, expectedSig)) return null;

  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Partial<ServerSessionClaims>;
    if (
      (claims.role !== 'master' &&
        claims.role !== 'qm' &&
        claims.role !== 'mgr' &&
        claims.role !== 'c1' &&
        claims.role !== 'c2') ||
      typeof claims.rsec !== 'string' ||
      typeof claims.rfl !== 'number' ||
      typeof claims.pinSig !== 'string' ||
      typeof claims.exp !== 'number'
    ) {
      return null;
    }
    if (now >= claims.exp) return null;
    if (expectedLivePinHash !== undefined) {
      if (!expectedLivePinHash) return null;
      const expectedPinSig = sha256HexNode(`pin:${claims.role}:${claims.rsec}:${claims.rfl}:${expectedLivePinHash}`);
      if (!constantTimeEqualStr(claims.pinSig, expectedPinSig)) return null;
    }
    return claims as ServerSessionClaims;
  } catch {
    return null;
  }
}

export class OtpStore {
  private challenges = new Map<string, OtpChallengeRecord>();
  private sendRates = new Map<string, OtpSendRateRecord>();
  private otpHmacKey: Buffer;

  constructor(otpHmacKey: Buffer) {
    this.otpHmacKey = otpHmacKey;
  }

  private hashOtp(scopeKey: string, salt: string, otp: string): string {
    return crypto
      .createHmac('sha256', this.otpHmacKey)
      .update(`${scopeKey}:${salt}:${otp}`, 'utf8')
      .digest('hex');
  }

  public checkSendQuota(scopeKey: string, now: number = Date.now()): { ok: boolean; waitSec: number } {
    const rate = this.sendRates.get(scopeKey);
    if (!rate) return { ok: true, waitSec: 0 };
    if (now - rate.lastSentAt < OTP_COOLDOWN_MS) {
      return { ok: false, waitSec: Math.ceil((OTP_COOLDOWN_MS - (now - rate.lastSentAt)) / 1000) };
    }
    if (now - rate.windowStart < OTP_REQUEST_WINDOW_MS && rate.count >= OTP_MAX_REQUESTS_PER_WINDOW) {
      return { ok: false, waitSec: Math.ceil((OTP_REQUEST_WINDOW_MS - (now - rate.windowStart)) / 1000) };
    }
    return { ok: true, waitSec: 0 };
  }

  private prune(now: number): void {
    for (const [k, rec] of this.challenges) {
      if (now >= rec.exp || rec.attemptsLeft <= 0) this.challenges.delete(k);
    }
    for (const [k, rate] of this.sendRates) {
      if (now - rate.windowStart >= OTP_REQUEST_WINDOW_MS) this.sendRates.delete(k);
    }
  }

  public createChallenge(scopeKey: string, now: number = Date.now()): { otp: string; exp: number } {
    if (this.challenges.size > 200 || this.sendRates.size > 200) {
      this.prune(now);
    }
    const otp = String(crypto.randomInt(100_000, 1_000_000));
    const salt = crypto.randomBytes(12).toString('hex');
    const exp = now + OTP_TTL_MS;
    this.challenges.set(scopeKey, {
      scopeKey,
      salt,
      otpHash: this.hashOtp(scopeKey, salt, otp),
      exp,
      attemptsLeft: OTP_MAX_ATTEMPTS,
    });

    const prev = this.sendRates.get(scopeKey);
    if (!prev || now - prev.windowStart >= OTP_REQUEST_WINDOW_MS) {
      this.sendRates.set(scopeKey, { lastSentAt: now, windowStart: now, count: 1 });
    } else {
      this.sendRates.set(scopeKey, {
        lastSentAt: now,
        windowStart: prev.windowStart,
        count: prev.count + 1,
      });
    }
    return { otp, exp };
  }

  public clearChallenge(scopeKey: string): void {
    this.challenges.delete(scopeKey);
  }

  public verifyChallenge(
    scopeKey: string,
    otpInput: string,
    now: number = Date.now(),
  ): { ok: boolean; reason?: 'missing' | 'expired' | 'attempts' | 'invalid' } {
    const rec = this.challenges.get(scopeKey);
    if (!rec) return { ok: false, reason: 'missing' };
    if (now >= rec.exp) {
      this.challenges.delete(scopeKey);
      return { ok: false, reason: 'expired' };
    }
    if (rec.attemptsLeft <= 0) {
      this.challenges.delete(scopeKey);
      return { ok: false, reason: 'attempts' };
    }
    const cleanOtp = otpInput.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      rec.attemptsLeft -= 1;
      if (rec.attemptsLeft <= 0) this.challenges.delete(scopeKey);
      return { ok: false, reason: 'invalid' };
    }
    const candidateHash = this.hashOtp(scopeKey, rec.salt, cleanOtp);
    if (!constantTimeEqualStr(candidateHash, rec.otpHash)) {
      rec.attemptsLeft -= 1;
      if (rec.attemptsLeft <= 0) this.challenges.delete(scopeKey);
      return { ok: false, reason: 'invalid' };
    }
    this.challenges.delete(scopeKey);
    return { ok: true };
  }
}

export function getRolePinAndEncEmailFromData(
  data: QualityHubData,
  role: Exclude<Role, ''>,
  rsec: string,
  rfl: number,
): { pinHash: string; encEmail: string; label: string } {
  if (role === 'master') {
    return { pinHash: data.master?.pin || '', encEmail: data.master?.encEmail || '', label: 'Admin' };
  }
  if (role === 'qm') {
    return {
      pinHash: data.qm?.pin || '',
      encEmail: data.qm?.encEmail || '',
      label: data.qm?.n || 'Quality Manager',
    };
  }
  if (role === 'mgr') {
    const fl = data.floors?.find((f) => f.n === rfl);
    return {
      pinHash: fl?.mgr?.pin || '',
      encEmail: fl?.mgr?.encEmail || '',
      label: fl?.mgr?.n || `Floor ${rfl} Manager`,
    };
  }
  const sec = data.sections?.find((s) => s.id === rsec);
  const ctrl = sec?.teams?.[role as TeamKey]?.ctrl;
  return {
    pinHash: ctrl?.pin || '',
    encEmail: ctrl?.encEmail || '',
    label: ctrl?.n || `Controller (${role.toUpperCase()})`,
  };
}

export function resolveListenOptions(
  argv: string[] = process.argv.slice(2),
  env: Record<string, string | undefined> = process.env,
): { port: number; host: string } {
  let cliPort: number | undefined;
  let cliHost: string | undefined;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if ((arg === '--port' || arg === '-p') && argv[i + 1]) {
      const parsed = Number(argv[i + 1]);
      if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) cliPort = parsed;
      i += 1;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) cliPort = parsed;
    } else if (arg === '--host' && argv[i + 1]) {
      cliHost = argv[i + 1].trim();
      i += 1;
    } else if (arg.startsWith('--host=')) {
      cliHost = arg.slice('--host='.length).trim();
    }
  }
  const envPort = Number(env.PORT);
  const port =
    cliPort ??
    (Number.isInteger(envPort) && envPort > 0 && envPort <= 65535 ? envPort : 3000);
  const host = cliHost || env.HOST?.trim() || '0.0.0.0';
  return { port, host };
}

export class SessionRateLimiter {
  private static readonly STALE_MS = 15 * 60 * 1000;
  private attempts = new Map<string, { fails: number; lockedUntil: number; lastFailAt: number }>();

  private prune(now: number): void {
    for (const [k, rec] of this.attempts) {
      const lockExpired = !rec.lockedUntil || rec.lockedUntil <= now;
      if (lockExpired && now - rec.lastFailAt >= SessionRateLimiter.STALE_MS) {
        this.attempts.delete(k);
      }
    }
  }

  public checkLockout(key: string, now: number = Date.now()): number {
    const rec = this.attempts.get(key);
    if (!rec || !rec.lockedUntil) return 0;
    if (rec.lockedUntil <= now) {
      return 0;
    }
    return Math.ceil((rec.lockedUntil - now) / 1000);
  }

  public recordFailure(key: string, now: number = Date.now()): number {
    if (this.attempts.size > 200) {
      this.prune(now);
    }
    const cur = this.attempts.get(key) || { fails: 0, lockedUntil: 0, lastFailAt: now };
    const fails = cur.fails + 1;
    let lockMs = 0;
    if (fails >= 8) lockMs = 120_000;
    else if (fails >= 5) lockMs = 30_000;
    const lockedUntil = lockMs ? now + lockMs : 0;
    this.attempts.set(key, { fails, lockedUntil, lastFailAt: now });
    return lockMs ? Math.ceil(lockMs / 1000) : 0;
  }

  public clear(key: string): void {
    this.attempts.delete(key);
  }
}

