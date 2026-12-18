import type { QualityHubData, TeamKey } from '../types';
import { TEAM_KEYS } from '../data/initialData';
import { expandDesignation } from './qualityLogic';
import { ssGet, ssSet } from './storage';

export const GATE_STORAGE_KEY = 'qlt-gate';
export const GATE_ACTIVITY_KEY = 'qlt-gate-act';
export const GATE_INACTIVITY_LOCK_MS = 5 * 60 * 1000; // 5 minutes

export const FULL_DESIGNATION_SUGGESTIONS = [
  'Quality Inspector - Finishing',
  'Senior Quality Inspector - Finishing',
  'Chief Quality Controller',
  'Assistant Quality Manager',
  'Quality Manager',
];

export type GateScope = 'section' | 'floor' | 'all';

export interface QualityGateGrant {
  card: string;
  desig: string;
  floor: number;
  sectionId: string;
  teamKey?: TeamKey;
  scope: GateScope;
  name: string;
  isAdminBypass?: boolean;
}

function norm(v: string): string {
  return String(v || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function normDesig(v?: string): string {
  return norm(expandDesignation(v));
}

export function collectDesignations(data: QualityHubData): string[] {
  const byNorm = new Map<string, string>();
  const push = (d?: string) => {
    const expanded = expandDesignation(d);
    if (!expanded) return;
    const k = norm(expanded);
    if (!byNorm.has(k)) byNorm.set(k, expanded);
  };

  // Auto-collect directly from current QualityHub inputs first so new future designations show up automatically
  data.sections.forEach((s) => {
    TEAM_KEYS.forEach((tk) => {
      s.teams[tk]?.people.forEach((p) => push(p.ds));
      push(s.teams[tk]?.ctrl?.ds);
    });
  });
  data.floors.forEach((f) => push(f.mgr?.ds));
  if (data.qm?.ds) push(data.qm.ds);

  // Include canonical full-form titles only if not yet present (never raw short codes)
  FULL_DESIGNATION_SUGGESTIONS.forEach(push);

  return [...byNorm.values()];
}

export function verifyQualityStaffAccess(
  data: QualityHubData,
  cardInput: string,
  desigInput: string,
  floorNo: number,
): { ok: true; grant: QualityGateGrant } | { ok: false; error: 'Invalid insert' } {
  const cardNorm = norm(cardInput);
  const desigNorm = normDesig(desigInput);

  if (!cardNorm || !desigNorm) {
    return { ok: false, error: 'Invalid insert' };
  }

  // 1. Quality Manager (cross-floor authority when card + designation match)
  const qmCard = norm(data.qm?.c || '');
  const qmDesigClean = expandDesignation(data.qm?.ds || 'Quality Manager');
  if (qmCard && qmCard === cardNorm && norm(qmDesigClean) === desigNorm) {
    const firstSec = data.sections.find((s) => s.floor === floorNo) || data.sections[0];
    return {
      ok: true,
      grant: {
        card: data.qm.c.trim(),
        desig: qmDesigClean,
        floor: firstSec ? firstSec.floor : floorNo,
        sectionId: firstSec ? firstSec.id : '',
        scope: 'all',
        name: data.qm.n || 'Quality Manager',
      },
    };
  }

  // 2. Floor Manager for the chosen floor
  const flObj = data.floors.find((f) => f.n === floorNo);
  if (flObj) {
    const mgrCard = norm(flObj.mgr?.c || '');
    const mgrDesigClean = expandDesignation(flObj.mgr?.ds || '');
    if (mgrCard && mgrCard === cardNorm && norm(mgrDesigClean) === desigNorm) {
      const secOnFloor = data.sections.find((s) => s.floor === floorNo) || data.sections[0];
      return {
        ok: true,
        grant: {
          card: flObj.mgr.c.trim(),
          desig: mgrDesigClean,
          floor: floorNo,
          sectionId: secOnFloor ? secOnFloor.id : '',
          scope: 'floor',
          name: flObj.mgr.n || 'Floor Manager',
        },
      };
    }
  }

  // 3. Controllers and Quality personnel assigned to a section on that exact floor
  for (const sec of data.sections) {
    if (sec.floor !== floorNo) continue;
    for (const tk of TEAM_KEYS) {
      const ctrl = sec.teams[tk].ctrl;
      const ctrlDesigClean = expandDesignation(ctrl.ds);
      if (norm(ctrl.c) === cardNorm && norm(ctrlDesigClean) === desigNorm) {
        return {
          ok: true,
          grant: {
            card: ctrl.c.trim(),
            desig: ctrlDesigClean,
            floor: sec.floor,
            sectionId: sec.id,
            teamKey: tk,
            scope: 'section',
            name: ctrl.n || 'Controller',
          },
        };
      }
      const person = sec.teams[tk].people.find(
        (p) => norm(p.c) === cardNorm && normDesig(p.ds) === desigNorm,
      );
      if (person) {
        return {
          ok: true,
          grant: {
            card: person.c.trim(),
            desig: expandDesignation(person.ds),
            floor: sec.floor,
            sectionId: sec.id,
            teamKey: tk,
            scope: 'section',
            name: person.n,
          },
        };
      }
    }
  }

  return { ok: false, error: 'Invalid insert' };
}

export function saveGateSession(grant: QualityGateGrant | null): void {
  if (!grant) {
    ssSet(GATE_STORAGE_KEY, null);
    ssSet(GATE_ACTIVITY_KEY, null);
    return;
  }
  ssSet(GATE_STORAGE_KEY, JSON.stringify(grant));
  ssSet(GATE_ACTIVITY_KEY, String(Date.now()));
}

export function touchGateActivity(now: number = Date.now()): void {
  ssSet(GATE_ACTIVITY_KEY, String(now));
}

export function isGateIdleExpired(
  now: number = Date.now(),
  timeoutMs: number = GATE_INACTIVITY_LOCK_MS,
): boolean {
  const raw = ssGet(GATE_ACTIVITY_KEY);
  const last = raw ? Number(raw) : 0;
  if (!last || !Number.isFinite(last)) return false;
  return now - last >= timeoutMs;
}

export function loadRawGateSession(): QualityGateGrant | null {
  if (isGateIdleExpired()) {
    saveGateSession(null);
    return null;
  }
  const raw = ssGet(GATE_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<QualityGateGrant>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.isAdminBypass && parsed.scope === 'all') {
      return parsed as QualityGateGrant;
    }
    if (
      typeof parsed.card === 'string' &&
      typeof parsed.desig === 'string' &&
      typeof parsed.floor === 'number'
    ) {
      return parsed as QualityGateGrant;
    }
    return null;
  } catch {
    return null;
  }
}

export function revalidateGateSession(
  rawGrant: QualityGateGrant | null,
  data: QualityHubData,
): QualityGateGrant | null {
  if (!rawGrant) return null;
  if (rawGrant.isAdminBypass) return rawGrant;
  const check = verifyQualityStaffAccess(data, rawGrant.card, rawGrant.desig, rawGrant.floor);
  return check.ok ? check.grant : null;
}

export function gateUserKey(grant: QualityGateGrant | null): string {
  if (!grant) return 'guest';
  if (grant.isAdminBypass) return 'admin';
  return `${norm(grant.card)}|${grant.floor}`;
}
