import type { QualityHubData } from '../types';
import { normalizeData, serializeData } from './qualityLogic';

export const CLOUD_SYNC_URL =
  'https://script.google.com/macros/s/AKfycbzkYBj-FrJcJu2mMyH1YAhep1BgmGMbZqRIEdcejAvwzWdxup_-x0woyhEc-MAZqx6xXQ/exec';

export const CLOUD_PENDING_KEY = 'qlt-cloud-pending';
export const CLOUD_VIEWER_POLL_MS = 120_000;
export const CLOUD_EDITOR_POLL_MS = 30_000;

export function resolveCloudPollIntervalMs(
  isEditor: boolean,
  hasPending: boolean = false,
): number {
  return isEditor || hasPending ? CLOUD_EDITOR_POLL_MS : CLOUD_VIEWER_POLL_MS;
}

export function isOfflineNetwork(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function nextMonotonicTimestamp(prevUpd?: string, nowMs: number = Date.now()): string {
  const nowIso = new Date(nowMs).toISOString();
  if (!prevUpd) return nowIso;
  const prevMs = Date.parse(prevUpd);
  if (Number.isFinite(prevMs) && prevMs >= nowMs) {
    return new Date(prevMs + 1).toISOString();
  }
  return nowIso;
}

export function parseCloudPayload(raw: unknown, depth: number = 0): QualityHubData | null {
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
      return parseCloudPayload(record[wrapperKey], depth + 1);
    }
  }

  const hasSections = Array.isArray(record.sections) && record.sections.length > 0;
  const hasTeams = typeof record.teams === 'object' && record.teams !== null;
  if (!hasSections && !hasTeams) return null;

  return normalizeData(record);
}

export function shouldApplyRemoteData(
  remote: QualityHubData | null,
  current: QualityHubData,
): boolean {
  if (!remote || !remote.upd) return false;
  if (current.upd && remote.upd <= current.upd) return false;
  return serializeData(remote) !== serializeData(current);
}

export type CloudSyncPlan =
  | { action: 'apply-remote'; data: QualityHubData }
  | { action: 'push-local'; data: QualityHubData }
  | { action: 'clear-pending' }
  | { action: 'noop' };

/**
 * Reconciles local vs remote state without ever discarding unsynced offline edits
 * marked by CLOUD_PENDING_KEY.
 */
export function planCloudSyncReconciliation(
  localData: QualityHubData,
  remoteData: QualityHubData | null,
  pendingUpd: string | null | undefined,
  nowMs: number = Date.now(),
): CloudSyncPlan {
  const hasPending = Boolean((pendingUpd || '').trim());

  if (hasPending) {
    if (!remoteData || !remoteData.upd) {
      return { action: 'push-local', data: localData };
    }
    if (serializeData({ ...remoteData, upd: localData.upd }) === serializeData(localData)) {
      return { action: 'clear-pending' };
    }
    if (remoteData.upd >= localData.upd) {
      return {
        action: 'push-local',
        data: {
          ...localData,
          upd: nextMonotonicTimestamp(remoteData.upd, nowMs),
        },
      };
    }
    return { action: 'push-local', data: localData };
  }

  if (remoteData && shouldApplyRemoteData(remoteData, localData)) {
    return { action: 'apply-remote', data: remoteData };
  }

  return { action: 'noop' };
}

export interface CloudPullResult {
  ok: boolean;
  data: QualityHubData | null;
}

export async function fetchCloudData(): Promise<CloudPullResult> {
  if (isOfflineNetwork()) {
    throw new Error('Offline network');
  }
  const sep = CLOUD_SYNC_URL.includes('?') ? '&' : '?';
  const res = await fetch(`${CLOUD_SYNC_URL}${sep}_=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    redirect: 'follow',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const text = await textFromResponse(res);
  if (!text.trim()) {
    return { ok: true, data: null };
  }
  const json: unknown = JSON.parse(text);
  return { ok: true, data: parseCloudPayload(json) };
}

async function textFromResponse(res: Response): Promise<string> {
  return res.text();
}

export async function postCloudData(data: QualityHubData): Promise<void> {
  if (isOfflineNetwork()) {
    throw new Error('Offline network');
  }
  const payload = serializeData(data);
  const res = await fetch(CLOUD_SYNC_URL, {
    method: 'POST',
    // text/plain avoids a CORS OPTIONS preflight that Google Apps Script Web Apps do not handle
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: payload,
    redirect: 'follow',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
}
