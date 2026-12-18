import type { Role, TabId } from '../types';

export interface UpdateCheckState {
  t: number;
  s: '' | 'ok' | 'fail' | 'offline';
}

export type VersionAction =
  | { kind: 'none' }
  | { kind: 'auto-reload'; version: string; reloadToken: string }
  | { kind: 'prompt-reload'; version: string };

/** Semver greater-than comparison matching original `vgt(a, b)` */
export function compareVersions(a: string, b: string): boolean {
  const x = String(a || '').split('.').map(Number);
  const y = String(b || '').split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const xi = Number.isFinite(x[i]) ? x[i] : 0;
    const yi = Number.isFinite(y[i]) ? y[i] : 0;
    if (xi !== yi) return xi > yi;
  }
  return false;
}

export function isWithinReloadCooldown(
  lastGuardValue: string | null,
  version: string,
  nowMs: number,
): boolean {
  const [prevVer, prevTs] = (lastGuardValue || '').split('@');
  return prevVer === version && nowMs - (Number(prevTs) || 0) < 90000;
}

export function decideVersionUpdate(params: {
  remoteVersion: string | undefined;
  currentVersion: string;
  tab: TabId;
  role: Role;
  lastGuardValue: string | null;
  nowMs: number;
}): VersionAction {
  const { remoteVersion, currentVersion, tab, role, lastGuardValue, nowMs } = params;
  if (!remoteVersion || !compareVersions(remoteVersion, currentVersion)) {
    return { kind: 'none' };
  }
  const safe = !(tab === 'ctrl' && !!role);
  const again = isWithinReloadCooldown(lastGuardValue, remoteVersion, nowMs);
  if (safe && !again) {
    return {
      kind: 'auto-reload',
      version: remoteVersion,
      reloadToken: `${remoteVersion}@${nowMs}`,
    };
  }
  return {
    kind: 'prompt-reload',
    version: remoteVersion,
  };
}
