import type { QualityHubData, Role, Section, TeamKey } from '../types';
import { constantTimeEqual, sha256Hex } from './crypto';
import { lsGet, lsSet, ssGet, ssSet } from './storage';
import { CLOUD_SYNC_URL, isOfflineNetwork } from './cloudSync';

export const SESSION_STORAGE_KEY = 'qlt-session';
export const SESSION_SECRET_KEY = 'qlt-sk';
export const RATE_LIMIT_KEY = 'qlt-auth-rl';
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

export interface SignedSession {
  role: Exclude<Role, ''>;
  rsec: string;
  rfl: number;
  exp: number;
  nonce: string;
  pinSig: string;
  sig: string;
}

export interface AuthAttemptState {
  fails: number;
  lockedUntil: number;
}

export function getRolePinHash(
  data: QualityHubData,
  role: Role,
  rsec: string,
  rfl: number,
): string {
  if (!role) return '';
  if (role === 'master') return data.master.pin || '';
  if (role === 'qm') return data.qm.pin || '';
  if (role === 'mgr') {
    const fl = data.floors.find((f) => f.n === rfl);
    return fl?.mgr.pin || '';
  }
  const sec = data.sections.find((s) => s.id === rsec);
  return sec?.teams[role]?.ctrl.pin || '';
}

function getOrCreateSessionSecret(): string {
  const existing = ssGet(SESSION_SECRET_KEY);
  if (existing && /^[0-9a-f]{32,}$/i.test(existing)) return existing;
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const created = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  ssSet(SESSION_SECRET_KEY, created);
  return created;
}

export async function buildSignedSession(
  role: Exclude<Role, ''>,
  rsec: string,
  rfl: number,
  pinHash: string,
  sessionSecret: string = getOrCreateSessionSecret(),
  now: number = Date.now(),
): Promise<SignedSession> {
  const exp = now + SESSION_TTL_MS;
  const nonceBytes = new Uint8Array(12);
  crypto.getRandomValues(nonceBytes);
  const nonce = [...nonceBytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  const pinSig = await sha256Hex(`pin:${role}:${rsec}:${rfl}:${pinHash}`);
  const sig = await sha256Hex(
    `ses:${sessionSecret}:${role}:${rsec}:${rfl}:${exp}:${nonce}:${pinSig}`,
  );
  return { role, rsec, rfl, exp, nonce, pinSig, sig };
}

export async function verifySignedSession(
  rawSession: unknown,
  data: QualityHubData,
  sessionSecret: string | null = ssGet(SESSION_SECRET_KEY),
  now: number = Date.now(),
): Promise<SignedSession | null> {
  if (!rawSession || typeof rawSession !== 'object' || !sessionSecret) return null;
  const s = rawSession as Partial<SignedSession>;
  if (
    (s.role !== 'master' &&
      s.role !== 'qm' &&
      s.role !== 'mgr' &&
      s.role !== 'c1' &&
      s.role !== 'c2') ||
    typeof s.rsec !== 'string' ||
    typeof s.rfl !== 'number' ||
    typeof s.exp !== 'number' ||
    typeof s.nonce !== 'string' ||
    typeof s.pinSig !== 'string' ||
    typeof s.sig !== 'string'
  ) {
    return null;
  }
  if (now >= s.exp) return null;

  const livePinHash = getRolePinHash(data, s.role, s.rsec, s.rfl);
  if (!livePinHash) return null;

  const expectedPinSig = await sha256Hex(`pin:${s.role}:${s.rsec}:${s.rfl}:${livePinHash}`);
  if (!constantTimeEqual(s.pinSig, expectedPinSig)) return null;

  const expectedSig = await sha256Hex(
    `ses:${sessionSecret}:${s.role}:${s.rsec}:${s.rfl}:${s.exp}:${s.nonce}:${s.pinSig}`,
  );
  if (!constantTimeEqual(s.sig, expectedSig)) return null;

  return s as SignedSession;
}

export function saveSignedSession(session: SignedSession | null): void {
  if (!session) {
    ssSet(SESSION_STORAGE_KEY, null);
    ssSet('qlt-role', null);
    ssSet('qlt-rsec', null);
    ssSet('qlt-rfl', null);
    return;
  }
  ssSet(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export function loadRawSignedSession(): unknown {
  const raw = ssGet(SESSION_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// --- Brute-force PIN lockout ---

export function authScopeKey(role: Exclude<Role, ''>, secId: string, floorNo: number): string {
  if (role === 'master' || role === 'qm') return role;
  if (role === 'mgr') return `mgr:${floorNo}`;
  return `${role}:${secId}`;
}

function readRateLimitMap(): Record<string, AuthAttemptState> {
  const raw = lsGet(RATE_LIMIT_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeRateLimitMap(map: Record<string, AuthAttemptState>): void {
  lsSet(RATE_LIMIT_KEY, JSON.stringify(map));
}

export function checkAuthLockout(
  scopeKey: string,
  now: number = Date.now(),
  map: Record<string, AuthAttemptState> = readRateLimitMap(),
): number {
  const entry = map[scopeKey];
  if (!entry || !entry.lockedUntil) return 0;
  return entry.lockedUntil > now ? Math.ceil((entry.lockedUntil - now) / 1000) : 0;
}

export function recordAuthFailureInMap(
  map: Record<string, AuthAttemptState>,
  scopeKey: string,
  now: number = Date.now(),
): { nextMap: Record<string, AuthAttemptState>; lockSeconds: number } {
  const cur = map[scopeKey] || { fails: 0, lockedUntil: 0 };
  const fails = cur.fails + 1;
  let lockMs = 0;
  if (fails >= 8) lockMs = 120_000;
  else if (fails >= 5) lockMs = 30_000;
  const lockedUntil = lockMs ? now + lockMs : 0;
  const nextMap = { ...map, [scopeKey]: { fails, lockedUntil } };
  return { nextMap, lockSeconds: Math.ceil(lockMs / 1000) };
}

export function recordAuthFailure(scopeKey: string, now: number = Date.now()): number {
  const map = readRateLimitMap();
  const { nextMap, lockSeconds } = recordAuthFailureInMap(map, scopeKey, now);
  writeRateLimitMap(nextMap);
  return lockSeconds;
}

export function clearAuthFailures(scopeKey: string): void {
  const map = readRateLimitMap();
  if (map[scopeKey]) {
    const next = { ...map };
    delete next[scopeKey];
    writeRateLimitMap(next);
  }
}

// --- Explicit Role-Hierarchy Permission Checks ---

export function isAdminRole(role: Role): boolean {
  return role === 'master';
}

export function isTopManagerRole(role: Role): boolean {
  return role === 'master' || role === 'qm';
}

export function canManageFloor(role: Role, rfl: number, floorNo: number): boolean {
  if (!role) return false;
  if (isTopManagerRole(role)) return true;
  return role === 'mgr' && rfl === floorNo;
}

export function canEditTeamData(
  role: Role,
  rsec: string,
  rfl: number,
  section: Section,
  teamKey: TeamKey,
): boolean {
  if (!role) return false;
  if (isTopManagerRole(role)) return true;
  if (role === 'mgr') return rfl === section.floor;
  return (role === 'c1' || role === 'c2') && role === teamKey && rsec === section.id;
}

export function canManageAccountTarget(
  actorRole: Role,
  targetKey: 'master' | 'qm' | 'mgr' | 'c1' | 'c2',
  actorRfl: number,
  targetFloor: number,
): boolean {
  if (!actorRole) return false;
  if (actorRole === 'master') return true;
  if (targetKey === 'master' || targetKey === 'qm') return false;
  if (targetKey === 'mgr') return actorRole === 'qm';
  return canManageFloor(actorRole, actorRfl, targetFloor);
}

/**
 * Only Admin ('master') may reset or set another user's PIN directly.
 * All other roles may only change their own PIN or recover it via Email OTP.
 */
export function canResetOtherUserPin(
  actorRole: Role,
  targetRole: 'master' | 'qm' | 'mgr' | 'c1' | 'c2',
): boolean {
  if (!actorRole) return false;
  return actorRole === 'master' || actorRole === targetRole;
}

function isLocalFileOrigin(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.location?.protocol === 'file:' || window.location?.protocol === 'content:')
  );
}

export interface ParsedApiResponse<T> {
  isHtml: boolean;
  htmlTitle?: string;
  data: T | null;
}

export async function parseJsonApiResponse<T>(
  res: Response,
): Promise<ParsedApiResponse<T>> {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  const text = await res.text().catch(() => '');
  const trimmed = text.trim();
  if (ct.includes('text/html') || trimmed.startsWith('<!') || trimmed.startsWith('<html')) {
    const titleMatch = trimmed.match(/<title[^>]*>([^<]{1,80})<\/title>/i);
    const htmlTitle = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : undefined;
    return { isHtml: true, htmlTitle, data: null };
  }
  if (!trimmed) return { isHtml: false, data: null };
  try {
    return { isHtml: false, data: JSON.parse(trimmed) as T };
  } catch {
    return { isHtml: false, data: null };
  }
}

export interface GasOtpStatus {
  gasOtpReady: boolean;
  hasAdminEmailFallback: boolean;
}

let cachedGasStatus: { checkedAt: number; status: GasOtpStatus } | null = null;

export function resetGasOtpStatusCache(): void {
  cachedGasStatus = null;
}

/**
 * Strictly read-only GET probe. Only a newly deployed Code.gs handling ?action=otpStatus
 * returns { ok: true, gasOtpReady: true }. Existing unmodified Code.gs returns normal app JSON,
 * ensuring we NEVER POST OTP actions to an unmodified Apps Script endpoint.
 */
export async function probeGasOtpStatus(
  syncUrl: string = CLOUD_SYNC_URL,
  force: boolean = false,
): Promise<GasOtpStatus> {
  if (isOfflineNetwork()) {
    return { gasOtpReady: false, hasAdminEmailFallback: false };
  }
  const now = Date.now();
  if (!force && cachedGasStatus && now - cachedGasStatus.checkedAt < 15_000) {
    return cachedGasStatus.status;
  }
  try {
    const sep = syncUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${syncUrl}${sep}action=otpStatus&_=${now}`, {
      method: 'GET',
      cache: 'no-store',
      redirect: 'follow',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      return { gasOtpReady: false, hasAdminEmailFallback: false };
    }
    const text = (await res.text()).trim();
    if (!text) return { gasOtpReady: false, hasAdminEmailFallback: false };
    const parsed = JSON.parse(text) as {
      ok?: boolean;
      gasOtpReady?: boolean;
      hasAdminEmailFallback?: boolean;
    };
    const status: GasOtpStatus = {
      gasOtpReady: Boolean(parsed?.ok === true && parsed?.gasOtpReady === true),
      hasAdminEmailFallback: Boolean(parsed?.hasAdminEmailFallback),
    };
    cachedGasStatus = { checkedAt: now, status };
    return status;
  } catch {
    return { gasOtpReady: false, hasAdminEmailFallback: false };
  }
}

async function postGasOtpAction<T>(
  payload: Record<string, unknown>,
  syncUrl: string = CLOUD_SYNC_URL,
): Promise<{ ok: boolean; data?: T; error?: string }> {
  if (isOfflineNetwork()) {
    return { ok: false, error: 'Offline network.' };
  }
  try {
    const res = await fetch(syncUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    });
    const text = (await res.text()).trim();
    if (!res.ok || !text) {
      return { ok: false, error: `Google Apps Script HTTP ${res.status}` };
    }
    const parsed = JSON.parse(text) as T & { ok?: boolean; error?: string };
    return { ok: Boolean(parsed.ok), data: parsed, error: parsed.error };
  } catch {
    return { ok: false, error: 'Network error contacting Google Apps Script.' };
  }
}

export async function requestServerSessionTokenDetailed(
  role: Exclude<Role, ''>,
  rsec: string,
  rfl: number,
  pin: string,
  fallbackPinHash: string,
  syncUrl: string = CLOUD_SYNC_URL,
): Promise<{
  token: string | null;
  viaGas?: boolean;
  offline?: boolean;
  apiUnavailable?: boolean;
  htmlTitle?: string;
  error?: string;
}> {
  let apiUnavailable = false;
  let htmlTitle: string | undefined;
  let expressError: string | undefined;

  if (isOfflineNetwork()) {
    return { token: null, offline: true, apiUnavailable: true };
  }
  if (isLocalFileOrigin()) {
    return { token: null, apiUnavailable: true };
  }

  try {
    const res = await fetch('api/auth/session', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role, rsec, rfl, pin, fallbackPinHash }),
      signal: AbortSignal.timeout(5000),
    });
    const parsed = await parseJsonApiResponse<{ token?: string; error?: string }>(res);
    if (parsed.isHtml) {
      apiUnavailable = true;
      htmlTitle = parsed.htmlTitle;
    } else if (!res.ok) {
      expressError = parsed.data?.error;
    } else {
      const tok = parsed.data?.token;
      if (typeof tok === 'string' && tok) return { token: tok };
    }
  } catch {
    apiUnavailable = true;
  }

  if (apiUnavailable && role === 'master') {
    const gas = await probeGasOtpStatus(syncUrl, true);
    if (gas.gasOtpReady) {
      const gasRes = await postGasOtpAction<{ ok?: boolean; token?: string; error?: string }>(
        { qhOtpAction: 'adminSession', adminPin: pin },
        syncUrl,
      );
      if (gasRes.ok && gasRes.data?.token) {
        return { token: `gas:${gasRes.data.token}`, viaGas: true };
      }
      return {
        token: null,
        error: gasRes.error || gasRes.data?.error || 'Wrong Admin PIN.',
      };
    }
  }

  return {
    token: null,
    apiUnavailable,
    htmlTitle,
    error: expressError || (apiUnavailable ? undefined : 'Network error contacting security server.'),
  };
}

export async function requestServerSessionToken(
  role: Exclude<Role, ''>,
  rsec: string,
  rfl: number,
  pin: string,
  fallbackPinHash: string,
): Promise<string | null> {
  const res = await requestServerSessionTokenDetailed(role, rsec, rfl, pin, fallbackPinHash);
  return res.token;
}

export async function encryptRecoveryEmailViaApi(
  serverToken: string,
  targetRole: Exclude<Role, ''>,
  rsec: string,
  rfl: number,
  email: string,
  syncUrl: string = CLOUD_SYNC_URL,
): Promise<{
  ok: boolean;
  encEmail?: string;
  viaGas?: boolean;
  offline?: boolean;
  apiUnavailable?: boolean;
  error?: string;
}> {
  if (isOfflineNetwork()) {
    return { ok: false, offline: true, apiUnavailable: true };
  }

  if (serverToken.startsWith('gas:')) {
    const scopeKey = authScopeKey(targetRole, rsec, rfl);
    const gas = await probeGasOtpStatus(syncUrl, true);
    if (!gas.gasOtpReady) {
      return { ok: false, apiUnavailable: true };
    }
    const gasRes = await postGasOtpAction<{ ok?: boolean; encEmail?: string; error?: string }>(
      {
        qhOtpAction: 'saveEmail',
        gasToken: serverToken.slice(4),
        scopeKey,
        email,
      },
      syncUrl,
    );
    if (!gasRes.ok || gasRes.data?.encEmail === undefined) {
      return { ok: false, viaGas: true, error: gasRes.error || gasRes.data?.error || 'Failed to save encrypted email.' };
    }
    return { ok: true, viaGas: true, encEmail: gasRes.data.encEmail };
  }

  if (isLocalFileOrigin()) {
    return { ok: false, apiUnavailable: true };
  }

  try {
    const res = await fetch('api/auth/encrypt-email', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${serverToken}`,
      },
      body: JSON.stringify({ targetRole, rsec, rfl, email }),
      signal: AbortSignal.timeout(8000),
    });
    const parsed = await parseJsonApiResponse<{
      ok?: boolean;
      encEmail?: string;
      error?: string;
    }>(res);
    if (parsed.isHtml) {
      return { ok: false, apiUnavailable: true };
    }
    const body = parsed.data || {};
    if (!res.ok || !body.ok) {
      return { ok: false, error: body.error || `Unable to encrypt recovery email (HTTP ${res.status}).` };
    }
    return { ok: true, encEmail: body.encEmail ?? '' };
  } catch {
    return { ok: false, error: 'Network error contacting security server.' };
  }
}

export async function clearRecoveryEmailViaApi(
  serverToken: string,
  targetRole: Exclude<Role, ''>,
  rsec: string,
  rfl: number,
  syncUrl: string = CLOUD_SYNC_URL,
): Promise<{ ok: boolean; offline?: boolean; error?: string }> {
  if (serverToken.startsWith('gas:')) {
    if (isOfflineNetwork()) {
      return { ok: false, offline: true, error: 'Offline network.' };
    }
    const scopeKey = authScopeKey(targetRole, rsec, rfl);
    const gasRes = await postGasOtpAction<{ ok?: boolean; error?: string }>(
      {
        qhOtpAction: 'clearEmail',
        gasToken: serverToken.slice(4),
        scopeKey,
      },
      syncUrl,
    );
    return gasRes.ok ? { ok: true } : { ok: false, error: gasRes.error };
  }
  return { ok: true };
}

export async function requestOtpViaApi(
  role: Exclude<Role, ''>,
  rsec: string,
  rfl: number,
  encEmail: string,
  syncUrl: string = CLOUD_SYNC_URL,
): Promise<{
  ok: boolean;
  cooldownSec?: number;
  viaGas?: boolean;
  offline?: boolean;
  needsMailSetup?: boolean;
  needsGasUpgrade?: boolean;
  noRecoveryEmail?: boolean;
  apiUnavailable?: boolean;
  htmlTitle?: string;
  error?: string;
}> {
  if (isOfflineNetwork()) {
    return { ok: false, offline: true, apiUnavailable: true };
  }
  const tryGasFallback = async (
    reason: {
      apiUnavailable?: boolean;
      htmlTitle?: string;
      needsMailSetup?: boolean;
      expressError?: string;
    },
  ) => {
    const gas = await probeGasOtpStatus(syncUrl, true);
    if (!gas.gasOtpReady) {
      return {
        ok: false,
        apiUnavailable: reason.apiUnavailable,
        htmlTitle: reason.htmlTitle,
        needsMailSetup: reason.needsMailSetup,
        needsGasUpgrade: true,
        error: reason.expressError,
      };
    }
    const gasRes = await postGasOtpAction<{
      ok?: boolean;
      cooldownSec?: number;
      noRecoveryEmail?: boolean;
      error?: string;
    }>({ qhOtpAction: 'requestOtp', role, rsec, rfl }, syncUrl);

    if (!gasRes.ok) {
      return {
        ok: false,
        viaGas: true,
        noRecoveryEmail: Boolean(gasRes.data?.noRecoveryEmail),
        error: gasRes.error || gasRes.data?.error || 'Apps Script failed to send OTP.',
      };
    }
    return {
      ok: true,
      viaGas: true,
      cooldownSec: gasRes.data?.cooldownSec ?? 60,
    };
  };

  // Recovery email saved inside GAS ScriptProperties must always route through GAS
  if (encEmail.startsWith('gasenc$')) {
    return tryGasFallback({ apiUnavailable: false });
  }

  let apiUnavailable = false;
  let htmlTitle: string | undefined;

  if (isLocalFileOrigin()) {
    apiUnavailable = true;
  } else {
    try {
      const res = await fetch('api/auth/otp/request', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, rsec, rfl, encEmail }),
        signal: AbortSignal.timeout(8000),
      });
      const parsed = await parseJsonApiResponse<{
        ok?: boolean;
        cooldownSec?: number;
        needsMailSetup?: boolean;
        noRecoveryEmail?: boolean;
        error?: string;
      }>(res);
      if (parsed.isHtml) {
        apiUnavailable = true;
        htmlTitle = parsed.htmlTitle;
      } else {
        const body = parsed.data || {};
        if (res.ok && body.ok) {
          return { ok: true, cooldownSec: body.cooldownSec ?? 60 };
        }
        if (body.noRecoveryEmail) {
          // Still allow GAS if Admin previously stored email in GAS ScriptProperties without marker or as Master fallback
          const gas = await probeGasOtpStatus(syncUrl);
          if (gas.gasOtpReady) {
            return tryGasFallback({ apiUnavailable: false });
          }
          return {
            ok: false,
            noRecoveryEmail: true,
            error: body.error,
          };
        }
        if (body.needsMailSetup || res.status >= 500) {
          return tryGasFallback({
            apiUnavailable: false,
            needsMailSetup: Boolean(body.needsMailSetup),
            expressError: body.error || `OTP server error (HTTP ${res.status}).`,
          });
        }
        return {
          ok: false,
          error: body.error || `OTP server error (HTTP ${res.status}).`,
        };
      }
    } catch {
      apiUnavailable = true;
    }
  }

  return tryGasFallback({ apiUnavailable, htmlTitle });
}

export async function verifyOtpViaApi(
  role: Exclude<Role, ''>,
  rsec: string,
  rfl: number,
  otp: string,
  newPin: string,
  preferGas: boolean = false,
  syncUrl: string = CLOUD_SYNC_URL,
): Promise<{
  ok: boolean;
  newPinHash?: string;
  viaGas?: boolean;
  offline?: boolean;
  apiUnavailable?: boolean;
  error?: string;
}> {
  if (isOfflineNetwork()) {
    return { ok: false, offline: true, apiUnavailable: true };
  }

  const verifyViaGas = async () => {
    const gas = await probeGasOtpStatus(syncUrl);
    if (!gas.gasOtpReady) return { ok: false, apiUnavailable: true };
    const gasRes = await postGasOtpAction<{ ok?: boolean; newPinHash?: string; error?: string }>(
      { qhOtpAction: 'verifyOtp', role, rsec, rfl, otp, newPin },
      syncUrl,
    );
    if (!gasRes.ok || !gasRes.data?.newPinHash) {
      return { ok: false, viaGas: true, error: gasRes.error || gasRes.data?.error || 'OTP verification failed.' };
    }
    return { ok: true, viaGas: true, newPinHash: gasRes.data.newPinHash };
  };

  if (preferGas || isLocalFileOrigin()) {
    return verifyViaGas();
  }

  try {
    const res = await fetch('api/auth/otp/verify', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role, rsec, rfl, otp, newPin }),
      signal: AbortSignal.timeout(8000),
    });
    const parsed = await parseJsonApiResponse<{
      ok?: boolean;
      newPinHash?: string;
      error?: string;
    }>(res);
    if (parsed.isHtml) {
      return verifyViaGas();
    }
    const body = parsed.data || {};
    if (!res.ok || !body.ok || !body.newPinHash) {
      return { ok: false, error: body.error || `OTP verification failed (HTTP ${res.status}).` };
    }
    return { ok: true, newPinHash: body.newPinHash };
  } catch {
    return verifyViaGas();
  }
}

export async function fetchMailStatusViaApi(): Promise<{
  configured: boolean;
  mode: 'smtp' | 'gas' | 'unconfigured';
  hasAdminEnvEmail: boolean;
  offline?: boolean;
  apiUnavailable?: boolean;
} | null> {
  if (isOfflineNetwork()) {
    return {
      configured: false,
      mode: 'unconfigured',
      hasAdminEnvEmail: false,
      offline: true,
      apiUnavailable: true,
    };
  }
  if (!isLocalFileOrigin()) {
    try {
      const res = await fetch('api/auth/mail-status', {
        credentials: 'same-origin',
        signal: AbortSignal.timeout(5000),
      });
      const parsed = await parseJsonApiResponse<{
        configured: boolean;
        mode: 'smtp' | 'gas' | 'unconfigured';
        hasAdminEnvEmail: boolean;
      }>(res);
      if (!parsed.isHtml && res.ok && parsed.data) {
        return parsed.data;
      }
    } catch {
      // Fall through to GAS probe
    }
  }

  const gas = await probeGasOtpStatus(CLOUD_SYNC_URL);
  if (gas.gasOtpReady) {
    return {
      configured: true,
      mode: 'gas',
      hasAdminEnvEmail: gas.hasAdminEmailFallback,
    };
  }

  return {
    configured: false,
    mode: 'unconfigured',
    hasAdminEnvEmail: false,
    apiUnavailable: true,
  };
}
