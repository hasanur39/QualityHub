import type {
  Floor,
  Lang,
  LeaveLog,
  LeaveType,
  ManagerProfile,
  NightLogRecord,
  Person,
  ProfileBase,
  QualityHubData,
  QuizQuestion,
  Section,
  Team,
  TeamKey,
} from '../types';
import { POST_OPTIONS, TEAM_KEYS } from '../data/initialData';
import { fmtNum, tr } from '../i18n/translations';
import { addDays, getDayOfWeek, weekDiff, weekStart } from './date';

export const CONTROLLER_LINE = -1;
export const CONTROLLER_POST = 'ctrl';

const DESIGNATION_MAP: Record<string, string> = {
  qif: 'Quality Inspector - Finishing',
  sqif: 'Senior Quality Inspector - Finishing',
  qi: 'Quality Inspector - Finishing',
  sqi: 'Senior Quality Inspector - Finishing',
  aqm: 'Assistant Quality Manager',
  cqc: 'Chief Quality Controller',
  qm: 'Quality Manager',
  'chief quality controller': 'Chief Quality Controller',
  'quality inspector': 'Quality Inspector - Finishing',
  'senior quality inspector': 'Senior Quality Inspector - Finishing',
  'quality inspector - finishing': 'Quality Inspector - Finishing',
  'senior quality inspector - finishing': 'Senior Quality Inspector - Finishing',
  'assistant quality manager': 'Assistant Quality Manager',
  'quality manager': 'Quality Manager',
};

export function expandDesignation(raw?: string): string {
  const clean = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  return DESIGNATION_MAP[clean.toLowerCase()] || clean;
}

export function isControllerPerson(p: Pick<Person, 'line' | 'post'>): boolean {
  return p.post === CONTROLLER_POST || p.line === CONTROLLER_LINE;
}

export function isNightEligiblePerson(p: Pick<Person, 'line' | 'post'>): boolean {
  return p.post !== 'lot' && !isControllerPerson(p);
}

export function formatPersonAssignment(
  p: Pick<Person, 'line' | 'post'>,
  team: Team | undefined,
  lang: Lang,
): string {
  if (isControllerPerson(p)) {
    const linesStr = team ? team.lines.map((l) => fmtNum(l, lang)).join('/') : '';
    return linesStr
      ? `${tr(lang, 'controller')} · ${tr(lang, 'line')} ${linesStr}`
      : tr(lang, 'controller');
  }
  if (p.line > 0 && p.post) {
    return `${tr(lang, 'line')} ${fmtNum(p.line, lang)} · ${postName(p.post, lang)}`;
  }
  if (p.line > 0) {
    return `${tr(lang, 'line')} ${fmtNum(p.line, lang)}`;
  }
  return '';
}

export const AVG_GRADIENTS = [
  'linear-gradient(135deg,#3b6fd8,#5b9dff)',
  'linear-gradient(135deg,#7c6cf0,#a78bfa)',
  'linear-gradient(135deg,#1fa598,#46d3c0)',
  'linear-gradient(135deg,#d9822b,#f4b860)',
  'linear-gradient(135deg,#3b82c4,#38bdf8)',
];

export function avatarGradient(name: string): string {
  const sum = [...String(name || '')].reduce((a, c) => a + c.charCodeAt(0), 0);
  return AVG_GRADIENTS[sum % AVG_GRADIENTS.length];
}

export function getInitial(name: string): string {
  return (
    String(name || '?')
      .replace(/^(md|ms|mst|mr|mrs)\.?\s+/i, '')
      .trim()[0] || '?'
  ).toUpperCase();
}

export function shortName(name: string): string {
  const a = String(name || '')
    .replace(/^(md|ms|mst|mr|mrs)\.?\s+/i, '')
    .trim()
    .split(/\s+/);
  if (!a[0]) return '';
  return a[0] + (a[1] ? ' ' + a[1][0] + '.' : '');
}

export function postName(key: string, lang: Lang): string {
  const found = POST_OPTIONS.find((o) => o[0] === key);
  return found ? found[lang === 'bn' ? 2 : 1] : '';
}

export function totalLeaveTaken(p: Pick<Person, 'cl' | 'ml'>): number {
  return p.cl + p.ml;
}

export function teamDisplayName(section: Section, k: TeamKey, lang: Lang): string {
  const c = section.teams[k].ctrl;
  const linesStr = section.teams[k].lines.map((l) => fmtNum(l, lang)).join('/');
  const label = c.n
    ? shortName(c.n)
    : (lang === 'bn' ? 'কন্ট্রোলার ' : 'Controller ') + fmtNum(k === 'c1' ? 1 : 2, lang);
  return label + (section.layout ? ' · ' + linesStr : '');
}

export function floorTitle(floorNum: number, lang: Lang): string {
  return lang === 'bn' ? fmtNum(floorNum, lang) + ' তলা' : tr(lang, 'floor') + ' ' + floorNum;
}

export function makeId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
}

export function blankProfile(): ProfileBase {
  return { n: '', c: '', m: '', m2: '', ds: '', dp: '', l: '', j: '', pin: '', encEmail: '' };
}

export function blankManager(): ManagerProfile {
  return { ...blankProfile(), notices: [] };
}

export function makeFloor(n: number): Floor {
  return { n, mgr: blankManager() };
}

export function fillSection(
  rawSection: Omit<Partial<Section>, 'teams'> & {
    id: string;
    name: string;
    teams?: Partial<Record<TeamKey, Partial<Team>>>;
  },
): Section {
  const teams = {} as Record<TeamKey, Team>;
  const rawTeams = rawSection.teams || {};

  const finiteNum = (v: unknown, fb = 0): number => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fb;
  };
  const nonNegNum = (v: unknown): number => Math.max(0, finiteNum(v, 0));
  const nonNegInt = (v: unknown, fb = 0): number => Math.max(0, Math.floor(finiteNum(v, fb)));

  TEAM_KEYS.forEach((k) => {
    const rawTeam = rawTeams[k] || {};
    const legacy = !(rawTeam.lines && rawTeam.lines.length === 2);
    const defaultLines: [number, number] = k === 'c1' ? [401, 402] : [403, 404];
    const lines: [number, number] = legacy
      ? defaultLines
      : [
          Math.max(1, Math.floor(finiteNum(rawTeam.lines![0], defaultLines[0]))),
          Math.max(1, Math.floor(finiteNum(rawTeam.lines![1], defaultLines[1]))),
        ];

    const people: Person[] = (rawTeam.people || []).map((rawP) => {
      const p: Person = {
        id: rawP.id || makeId(),
        n: rawP.n || '',
        c: rawP.c || '',
        m: rawP.m || '',
        m2: typeof rawP.m2 === 'string' ? rawP.m2 : '',
        ds: expandDesignation(rawP.ds),
        dp: rawP.dp || '',
        l: rawP.l || '',
        j: rawP.j || '',
        line: nonNegInt(rawP.line, 0),
        post: rawP.post === 'sp' ? '' : rawP.post || '',
        cl: nonNegNum(rawP.cl),
        ml: nonNegNum(rawP.ml),
        ab: nonNegNum(rawP.ab),
      };
      if (p.post === CONTROLLER_POST || p.line === CONTROLLER_LINE) {
        p.post = CONTROLLER_POST;
        p.line = CONTROLLER_LINE;
      } else if (legacy && p.line > 0 && p.line < 10) {
        p.line = lines[p.line - 1] || p.line;
      }
      return p;
    });

    const log: LeaveLog[] = (rawTeam.log || [])
      .filter((r) => Boolean(r && r.t))
      .map((r) => ({
        ...r,
        f: typeof r.f === 'string' ? r.f : '',
        to: typeof r.to === 'string' ? r.to : typeof r.f === 'string' ? r.f : '',
      }));
    const rawNd = rawTeam.nd || { order: [], hist: [], log: [] };
    const ndLog: NightLogRecord[] = Array.isArray(rawNd.log) ? [...rawNd.log] : [];
    if (Array.isArray(rawNd.hist) && rawNd.hist.length) {
      rawNd.hist.forEach((h) => {
        const q = people.find((z) => z.id === h.pid);
        ndLog.push({
          id: h.id || 'm' + ndLog.length,
          d: h.date,
          ln: (q && q.line) || lines[0],
          p: h.pid,
          o: '',
          w: '',
          n: '',
        });
      });
    }

    teams[k] = {
      ctrl: {
        ...blankProfile(),
        ...(rawTeam.ctrl || {}),
        ds: expandDesignation(rawTeam.ctrl?.ds),
      },
      people,
      log,
      notices: Array.isArray(rawTeam.notices) ? [...rawTeam.notices] : [],
      nd: {
        order: Array.isArray(rawNd.order) ? [...rawNd.order] : [],
        hist: [],
        log: ndLog,
      },
      lines,
    };
  });

  const rawRot = rawSection.rot;
  const days =
    rawRot && Array.isArray(rawRot.days) && rawRot.days.length === 7
      ? [...rawRot.days]
      : [1, 1, 1, 1, 1, 1, 1];

  return {
    id: rawSection.id,
    name: rawSection.name,
    layout: Boolean(rawSection.layout),
    floor:
      rawSection.floor === undefined || rawSection.floor === null || String(rawSection.floor) === ''
        ? rawSection.id === 'fin'
          ? 4
          : 1
        : nonNegInt(rawSection.floor, rawSection.id === 'fin' ? 4 : 1),
    factory: typeof rawSection.factory === 'string' ? rawSection.factory : '',
    teams,
    rot: {
      start: rawRot?.start || '2026-11-28',
      first: rawRot?.first === 'c2' ? 'c2' : 'c1',
      wd: typeof rawRot?.wd === 'number' ? rawRot.wd : 6,
      days,
    },
  };
}

export function normalizeData(raw: Record<string, unknown> | QualityHubData): QualityHubData {
  const d = (raw ? structuredClone(raw) : {}) as Record<string, unknown>;
  const rawFloors = Array.isArray(d.floors) ? (d.floors as Array<Partial<Floor>>) : null;
  const legacyMgr = (d.mgr as Partial<ManagerProfile>) || {};

  const floors: Floor[] =
    rawFloors && rawFloors.length
      ? rawFloors.map((f) => {
          const parsedFloor = Number(f.n);
          return {
            n: Number.isFinite(parsedFloor) ? Math.max(0, Math.floor(parsedFloor)) : 4,
            mgr: {
              ...blankManager(),
              ...(f.mgr || {}),
              ds: expandDesignation(f.mgr?.ds),
              notices: f.mgr?.notices ? [...f.mgr.notices] : [],
            },
          };
        })
      : [
          {
            n: 4,
            mgr: {
              ...blankManager(),
              ...legacyMgr,
              ds: expandDesignation(legacyMgr.ds),
              notices: legacyMgr.notices ? [...legacyMgr.notices] : [],
            },
          },
        ];

  const rawQm = (d.qm as Partial<ManagerProfile>) || {};
  const qm: ManagerProfile = {
    ...blankManager(),
    ...rawQm,
    ds: expandDesignation(rawQm.ds),
    notices: Array.isArray(rawQm.notices) ? [...rawQm.notices] : [],
  };

  const rawMaster = (d.master as { pin?: string; encEmail?: string }) || {};
  const master = {
    pin: rawMaster.pin || '',
    encEmail: typeof rawMaster.encEmail === 'string' ? rawMaster.encEmail : '',
  };

  const rawBrand = (d.brand as Partial<QualityHubData['brand']>) || {};
  const rawFactories = Array.isArray(rawBrand.factories)
    ? rawBrand.factories.map((f) => String(f || '').trim()).filter(Boolean)
    : [];
  const factories = rawFactories.length ? [...new Set(rawFactories)] : ['Unit 1'];
  const activeFactory =
    typeof rawBrand.activeFactory === 'string' && factories.includes(rawBrand.activeFactory)
      ? rawBrand.activeFactory
      : factories[0];

  const rawLogo = typeof rawBrand.logo === 'string' ? rawBrand.logo.trim() : '';
  const safeLogo = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(rawLogo)
    ? rawLogo
    : '';

  const brand = {
    n1: rawBrand.n1 ?? 'STANDARD',
    n2: rawBrand.n2 ?? 'MH',
    n3: rawBrand.n3 ?? 'GROUP',
    tag: rawBrand.tag ?? 'exceptional experiences',
    logo: safeLogo,
    factories,
    activeFactory,
  };

  const rawSections = Array.isArray(d.sections) && d.sections.length
    ? (d.sections as Array<Partial<Section> & { id: string; name: string }>)
    : [{ id: 'fin', name: 'Finishing', layout: true, teams: (d.teams || {}) as Record<TeamKey, Team> }];

  const sections = rawSections.map((s) => {
    const filled = fillSection(s);
    if (!floors.some((f) => f.n === filled.floor)) {
      floors.push(makeFloor(filled.floor));
    }
    return filled;
  });

  const rawQuizCustom = Array.isArray(d.quizCustom)
    ? (d.quizCustom as QuizQuestion[]).filter(
        (q) =>
          q &&
          typeof q.id === 'string' &&
          typeof q.qEn === 'string' &&
          Array.isArray(q.optsEn) &&
          q.optsEn.length === 4 &&
          typeof q.ans === 'number',
      )
    : [];

  return {
    upd: typeof d.upd === 'string' ? d.upd : '',
    master,
    brand,
    sections,
    floors,
    qm,
    quizCustom: rawQuizCustom,
  };
}

export function serializeData(data: QualityHubData): string {
  return JSON.stringify(data, (k, v) => (k === 'tm' ? undefined : v));
}

export function parseAndValidateBackup(jsonText: string): QualityHubData {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || (!parsed.sections && !parsed.teams)) {
    throw new Error('Invalid QualityHub backup');
  }
  return normalizeData(parsed as Record<string, unknown>);
}

export function getSection(data: QualityHubData, secId: string): Section {
  return data.sections.find((s) => s.id === secId) || data.sections[0];
}

export function getFloorManager(data: QualityHubData, floorNum: number): ManagerProfile {
  const f = data.floors.find((x) => x.n === floorNum);
  return f ? f.mgr : blankManager();
}

export function teamForDate(sc: Section, dateStr: string): TeamKey {
  const r = sc.rot;
  const w = weekDiff(weekStart(r.start, r.wd), weekStart(dateStr, r.wd));
  return ((w % 2) + 2) % 2 ? (r.first === 'c1' ? 'c2' : 'c1') : r.first;
}

export function isNightDay(sc: Section, dateStr: string): boolean {
  return Boolean(sc.rot.days[getDayOfWeek(dateStr)]);
}

export function lineQueue(team: Team, lineNo: number): string[] {
  const ids = new Set(
    team.people
      .filter((p) => p.line === lineNo && p.line > 0 && isNightEligiblePerson(p))
      .map((p) => p.id),
  );
  return team.nd.order.filter((i) => ids.has(i));
}

export function teamNightQueue(team: Team): string[] {
  const eligibleIds = new Set(
    team.people.filter((p) => isNightEligiblePerson(p)).map((p) => p.id),
  );
  return team.nd.order.filter((id) => eligibleIds.has(id));
}

export function isOnLeave(team: Team, pid: string, dateStr: string): boolean {
  return team.log.some((r) => r.pid === pid && r.f <= dateStr && dateStr <= r.to);
}

export function lastNightDuty(records: NightLogRecord[], pid: string, beforeDate: string): string {
  let max = '';
  for (const r of records) {
    if (r.p === pid && r.d < beforeDate && r.d > max) max = r.d;
  }
  return max;
}

export function workedNightOn(records: NightLogRecord[], pid: string, dateStr: string): boolean {
  return records.some((r) => r.p === pid && r.d === dateStr);
}

export function getOwedDatesForPerson(
  records: NightLogRecord[],
  pid: string,
  beforeDate: string = '9999-99-99',
): string[] {
  const queue: string[] = [];
  const relevant = records
    .filter((r) => r.d < beforeDate && (r.o === pid || r.p === pid))
    .sort((a, b) => a.d.localeCompare(b.d));
  for (const r of relevant) {
    if (r.o === pid) {
      queue.push(r.d);
    } else if (r.p === pid && queue.length > 0) {
      queue.shift();
    }
  }
  return [...new Set(queue)].sort();
}

export function effectiveLastTurn(
  records: NightLogRecord[],
  pid: string,
  beforeDate: string,
): string {
  let max = '';
  for (const r of records) {
    if ((r.p === pid || r.o === pid) && r.d < beforeDate && r.d > max) {
      max = r.d;
    }
  }
  return max;
}

function pickBestFromQueue(
  queue: string[],
  team: Team,
  records: NightLogRecord[],
  dateStr: string,
  taken: Set<string>,
  skipLeave: boolean,
): string {
  let best: { pid: string; owed: number; k: string; i: number } | null = null;
  const prevDay = addDays(dateStr, -1);
  const nextDay = addDays(dateStr, 1);

  queue.forEach((pid, i) => {
    if (
      taken.has(pid) ||
      workedNightOn(records, pid, prevDay) ||
      workedNightOn(records, pid, dateStr) ||
      workedNightOn(records, pid, nextDay)
    ) {
      return;
    }
    if (skipLeave && isOnLeave(team, pid, dateStr)) return;

    const owed = skipLeave ? getOwedDatesForPerson(records, pid, dateStr).length : 0;
    const k = skipLeave
      ? lastNightDuty(records, pid, dateStr)
      : effectiveLastTurn(records, pid, dateStr);

    if (
      !best ||
      owed > best.owed ||
      (owed === best.owed && (k < best.k || (k === best.k && i < best.i)))
    ) {
      best = { pid, owed, k, i };
    }
  });
  return best ? (best as { pid: string }).pid : '';
}

export function pickNextNightPerson(
  team: Team,
  records: NightLogRecord[],
  lineNo: number,
  dateStr: string,
  taken: Set<string>,
  skipLeave: boolean,
): string {
  return pickBestFromQueue(lineQueue(team, lineNo), team, records, dateStr, taken, skipLeave);
}

export function pickNextNightPersonFromTeam(
  team: Team,
  records: NightLogRecord[],
  dateStr: string,
  taken: Set<string>,
  skipLeave: boolean,
): string {
  return pickBestFromQueue(teamNightQueue(team), team, records, dateStr, taken, skipLeave);
}

export interface PlannedLineSlot {
  rec: string;
  p: string;
  o: string;
  w: string;
  n: string;
  nom?: string;
}

export interface CombinedNightSlot extends PlannedLineSlot {
  teamKey: TeamKey;
  ln: number;
}

export type CombinedNightPlan = Record<TeamKey, CombinedNightSlot>;

export function planNightDuty(
  team: Team,
  records: NightLogRecord[],
  dateStr: string,
): Record<number, PlannedLineSlot> {
  const taken = new Set<string>();
  const out: Record<number, PlannedLineSlot> = {};
  team.lines.forEach((L) => {
    const rc = records.find((r) => r.d === dateStr && r.ln === L);
    if (rc) {
      out[L] = { rec: rc.id, p: rc.p, o: rc.o, w: rc.w, n: rc.n };
      if (rc.p) taken.add(rc.p);
      return;
    }
    const nom = pickNextNightPerson(team, records, L, dateStr, taken, false);
    const act = pickNextNightPerson(team, records, L, dateStr, taken, true);
    const nomOnLeave = Boolean(nom && nom !== act && isOnLeave(team, nom, dateStr));
    out[L] = {
      rec: '',
      p: act,
      o: nomOnLeave ? nom : '',
      w: nomOnLeave ? 'leave' : '',
      n: '',
      nom,
    };
    if (act) taken.add(act);
  });
  return out;
}

/**
 * Plans one combined night duty slot for a single controller team (e.g. 401/402 combined pool).
 */
export function planNightTeamSlot(
  team: Team,
  teamKey: TeamKey,
  records: NightLogRecord[],
  dateStr: string,
  taken: Set<string> = new Set<string>(),
): CombinedNightSlot {
  const matching = records.filter((r) => r.d === dateStr);
  const rc = matching.find((r) => Boolean(r.p)) || matching[0];
  if (rc) {
    const person = rc.p ? team.people.find((q) => q.id === rc.p) : undefined;
    const ln = rc.ln > 0 ? rc.ln : person && person.line > 0 ? person.line : 0;
    if (rc.p) taken.add(rc.p);
    return {
      teamKey,
      ln,
      rec: rc.id,
      p: rc.p,
      o: rc.o,
      w: rc.w,
      n: rc.n,
    };
  }
  const nom = pickNextNightPersonFromTeam(team, records, dateStr, taken, false);
  const act = pickNextNightPersonFromTeam(team, records, dateStr, taken, true);
  const nomOnLeave = Boolean(nom && nom !== act && isOnLeave(team, nom, dateStr));
  const actPerson = act ? team.people.find((q) => q.id === act) : undefined;
  if (act) taken.add(act);
  return {
    teamKey,
    ln: actPerson && actPerson.line > 0 ? actPerson.line : 0,
    rec: '',
    p: act,
    o: nomOnLeave ? nom : '',
    w: nomOnLeave ? 'leave' : '',
    n: '',
    nom,
  };
}

/**
 * Detects historical records created under the old single-team rule (2 distinct lines
 * logged on one controller team with 0 records on the other controller team).
 */
export function detectLegacySingleTeamNight(
  recordsByTeam: Record<TeamKey, NightLogRecord[]>,
  dateStr: string,
): TeamKey | null {
  const c1Recs = recordsByTeam.c1.filter((r) => r.d === dateStr);
  const c2Recs = recordsByTeam.c2.filter((r) => r.d === dateStr);
  if (c1Recs.length > 1 && c2Recs.length === 0) return 'c1';
  if (c2Recs.length > 1 && c1Recs.length === 0) return 'c2';
  return null;
}

/**
 * Current Night Duty rule: selects 2 people per night —
 * 1 from controller 1's lines (e.g. 401/402) and 1 from controller 2's lines (e.g. 403/404).
 */
export function planCombinedNightDuty(
  sc: Section,
  recordsByTeam: Record<TeamKey, NightLogRecord[]>,
  dateStr: string,
): CombinedNightPlan {
  const taken = new Set<string>();
  return {
    c1: planNightTeamSlot(sc.teams.c1, 'c1', recordsByTeam.c1, dateStr, taken),
    c2: planNightTeamSlot(sc.teams.c2, 'c2', recordsByTeam.c2, dateStr, taken),
  };
}

export type NightCalendarDayState = 'duty' | 'off' | 'planned' | 'empty';

export interface NightCalendarDayInfo {
  state: NightCalendarDayState;
  recordedCount: number;
  legacyTeam: TeamKey | null;
  partial: boolean;
  explicitOff: boolean;
}

/**
 * Classifies a calendar date for the Night Log Calendar:
 * - 'duty': at least one active recorded night duty (combined or legacy).
 * - 'off': explicitly marked no-night-duty, or no records on a disabled weekday.
 * - 'planned': no records yet on a future scheduled night weekday.
 * - 'empty': no records yet on a past/today scheduled night weekday.
 */
export function classifyNightLogDate(
  sc: Section,
  recordsByTeam: Record<TeamKey, NightLogRecord[]>,
  dateStr: string,
  today: string,
): NightCalendarDayInfo {
  const c1Recs = recordsByTeam.c1.filter((r) => r.d === dateStr);
  const c2Recs = recordsByTeam.c2.filter((r) => r.d === dateStr);
  const allCount = c1Recs.length + c2Recs.length;

  if (allCount > 0) {
    const legacyTeam: TeamKey | null =
      c1Recs.length > 1 && c2Recs.length === 0
        ? 'c1'
        : c2Recs.length > 1 && c1Recs.length === 0
          ? 'c2'
          : null;
    const hasActive =
      c1Recs.some((r) => Boolean(r.p) && r.w !== 'off') ||
      c2Recs.some((r) => Boolean(r.p) && r.w !== 'off');
    if (!hasActive) {
      return {
        state: 'off',
        recordedCount: allCount,
        legacyTeam,
        partial: false,
        explicitOff: true,
      };
    }
    const partial = legacyTeam === null && (c1Recs.length === 0 || c2Recs.length === 0);
    return {
      state: 'duty',
      recordedCount: allCount,
      legacyTeam,
      partial,
      explicitOff: false,
    };
  }

  if (!isNightDay(sc, dateStr)) {
    return { state: 'off', recordedCount: 0, legacyTeam: null, partial: false, explicitOff: false };
  }

  return {
    state: dateStr > today ? 'planned' : 'empty',
    recordedCount: 0,
    legacyTeam: null,
    partial: false,
    explicitOff: false,
  };
}

export interface NightSeqEntry {
  d: string;
  k: TeamKey;
  pl: Record<number, PlannedLineSlot>;
}

export function generateNightSequence(
  sc: Section,
  fromDate: string,
  count: number,
): NightSeqEntry[] {
  const out: NightSeqEntry[] = [];
  const R: Record<TeamKey, NightLogRecord[]> = {
    c1: sc.teams.c1.nd.log.slice(),
    c2: sc.teams.c2.nd.log.slice(),
  };
  let d = fromDate;
  let guard = 0;
  while (out.length < count && guard++ < 150) {
    if (isNightDay(sc, d)) {
      const k = teamForDate(sc, d);
      const T = sc.teams[k];
      const pl = planNightDuty(T, R[k], d);
      out.push({ d, k, pl });
      T.lines.forEach((L) => {
        if (!pl[L].rec && pl[L].p) {
          R[k].push({
            id: 'v',
            d,
            ln: L,
            p: pl[L].p,
            o: pl[L].o,
            w: pl[L].w,
            n: '',
          });
        }
      });
    }
    d = addDays(d, 1);
  }
  return out;
}

export interface CombinedNightSeqEntry {
  d: string;
  slots: CombinedNightPlan;
  status: 'off' | 'recorded' | 'planned';
  legacyTeam?: TeamKey;
  pl?: Record<number, PlannedLineSlot>;
}

export function generateCombinedNightSequence(
  sc: Section,
  fromDate: string,
  count: number,
): CombinedNightSeqEntry[] {
  const out: CombinedNightSeqEntry[] = [];
  const R: Record<TeamKey, NightLogRecord[]> = {
    c1: sc.teams.c1.nd.log.slice(),
    c2: sc.teams.c2.nd.log.slice(),
  };
  let d = fromDate;
  let guard = 0;
  while (out.length < count && guard++ < 150) {
    const hasRec = TEAM_KEYS.some((k) => R[k].some((r) => r.d === d));
    if (hasRec || isNightDay(sc, d)) {
      const legacyTeam = detectLegacySingleTeamNight(R, d);
      const slots = planCombinedNightDuty(sc, R, d);
      if (legacyTeam) {
        const T = sc.teams[legacyTeam];
        const pl = planNightDuty(T, R[legacyTeam], d);
        const allCancelled =
          T.lines.length > 0 && T.lines.every((L) => Boolean(pl[L]?.rec) && (!pl[L]?.p || pl[L]?.w === 'off'));
        out.push({
          d,
          slots,
          status: allCancelled ? 'off' : 'recorded',
          legacyTeam,
          pl,
        });
      } else {
        const allCancelled = TEAM_KEYS.every(
          (k) => Boolean(slots[k].rec) && (!slots[k].p || slots[k].w === 'off'),
        );
        const allRecorded = TEAM_KEYS.every((k) => Boolean(slots[k].rec));
        out.push({
          d,
          slots,
          status: allCancelled ? 'off' : allRecorded ? 'recorded' : 'planned',
        });
        if (!allCancelled) {
          TEAM_KEYS.forEach((k) => {
            if (!slots[k].rec && slots[k].p) {
              R[k].push({
                id: 'v',
                d,
                ln: slots[k].ln,
                p: slots[k].p,
                o: slots[k].o,
                w: slots[k].w,
                n: '',
              });
            }
          });
        }
      }
    }
    d = addDays(d, 1);
  }
  return out;
}

/**
 * Simulates sequential night duty assignments across [fromDate, toDate] (inclusive)
 * so every planned date in a calendar month displays its fair, non-repeating lineup.
 */
export function simulateCombinedNightPlanRange(
  sc: Section,
  fromDate: string,
  toDate: string,
  maxDays = 400,
): Map<string, CombinedNightSeqEntry> {
  const map = new Map<string, CombinedNightSeqEntry>();
  if (!fromDate || !toDate || fromDate > toDate) return map;
  const R: Record<TeamKey, NightLogRecord[]> = {
    c1: sc.teams.c1.nd.log.slice(),
    c2: sc.teams.c2.nd.log.slice(),
  };
  let d = fromDate;
  let steps = 0;
  while (d <= toDate && steps++ < maxDays) {
    const hasRec = TEAM_KEYS.some((k) => R[k].some((r) => r.d === d));
    if (hasRec || isNightDay(sc, d)) {
      const legacyTeam = detectLegacySingleTeamNight(R, d);
      const slots = planCombinedNightDuty(sc, R, d);
      if (legacyTeam) {
        const T = sc.teams[legacyTeam];
        const pl = planNightDuty(T, R[legacyTeam], d);
        const allCancelled =
          T.lines.length > 0 &&
          T.lines.every((L) => Boolean(pl[L]?.rec) && (!pl[L]?.p || pl[L]?.w === 'off'));
        map.set(d, {
          d,
          slots,
          status: allCancelled ? 'off' : 'recorded',
          legacyTeam,
          pl,
        });
      } else {
        const allCancelled = TEAM_KEYS.every(
          (k) => Boolean(slots[k].rec) && (!slots[k].p || slots[k].w === 'off'),
        );
        const allRecorded = TEAM_KEYS.every((k) => Boolean(slots[k].rec));
        map.set(d, {
          d,
          slots,
          status: allCancelled ? 'off' : allRecorded ? 'recorded' : 'planned',
        });
        if (!allCancelled) {
          TEAM_KEYS.forEach((k) => {
            if (!slots[k].rec && slots[k].p) {
              R[k].push({
                id: 'v',
                d,
                ln: slots[k].ln,
                p: slots[k].p,
                o: slots[k].o,
                w: slots[k].w,
                n: '',
              });
            }
          });
        }
      }
    }
    d = addDays(d, 1);
  }
  return map;
}

export function findPreviousNight(sc: Section, beforeDate: string): NightSeqEntry | null {
  let best: { d: string; k: TeamKey } | null = null;
  TEAM_KEYS.forEach((k) => {
    sc.teams[k].nd.log.forEach((r) => {
      if (r.d < beforeDate && (!best || r.d > best.d)) {
        best = { d: r.d, k };
      }
    });
  });
  if (!best) return null;
  const found = best as { d: string; k: TeamKey };
  return {
    d: found.d,
    k: found.k,
    pl: planNightDuty(sc.teams[found.k], sc.teams[found.k].nd.log, found.d),
  };
}

export interface NightDayStatus {
  d: string;
  status: 'off' | 'recorded' | 'planned';
  k?: TeamKey;
  pl?: Record<number, PlannedLineSlot>;
  combined?: CombinedNightPlan;
  legacyTeam?: TeamKey;
}

/**
 * Computes Night Duty status strictly for Yesterday, Today, and Tomorrow
 * using the combined rule (1 from each controller's lines), while keeping
 * historical legacy single-team recorded dates intact and simulating forward.
 */
export function getThreeDayNightStatuses(
  sc: Section,
  today: string,
): [NightDayStatus, NightDayStatus, NightDayStatus] {
  const dates = [addDays(today, -1), today, addDays(today, 1)];
  const R: Record<TeamKey, NightLogRecord[]> = {
    c1: sc.teams.c1.nd.log.slice(),
    c2: sc.teams.c2.nd.log.slice(),
  };

  const results = dates.map((d): NightDayStatus => {
    const anyRec = TEAM_KEYS.some((k) => R[k].some((r) => r.d === d));
    const scheduled = isNightDay(sc, d);
    if (!anyRec && !scheduled) {
      return { d, status: 'off' };
    }

    const legacyTeam = detectLegacySingleTeamNight(R, d);
    if (legacyTeam) {
      const T = sc.teams[legacyTeam];
      const pl = planNightDuty(T, R[legacyTeam], d);
      const allCancelled =
        T.lines.length > 0 && T.lines.every((L) => Boolean(pl[L]?.rec) && (!pl[L]?.p || pl[L]?.w === 'off'));
      if (allCancelled) {
        return { d, status: 'off', k: legacyTeam, pl, legacyTeam };
      }
      const allRecorded = T.lines.length > 0 && T.lines.every((L) => Boolean(pl[L]?.rec));
      return { d, status: allRecorded ? 'recorded' : 'planned', k: legacyTeam, pl, legacyTeam };
    }

    const combined = planCombinedNightDuty(sc, R, d);
    const allCancelled = TEAM_KEYS.every(
      (k) => Boolean(combined[k].rec) && (!combined[k].p || combined[k].w === 'off'),
    );
    if (allCancelled) {
      return { d, status: 'off', combined };
    }
    const allRecorded = TEAM_KEYS.every((k) => Boolean(combined[k].rec));
    TEAM_KEYS.forEach((k) => {
      if (!combined[k].rec && combined[k].p) {
        R[k].push({
          id: 'v',
          d,
          ln: combined[k].ln,
          p: combined[k].p,
          o: combined[k].o,
          w: combined[k].w,
          n: '',
        });
      }
    });
    return { d, status: allRecorded ? 'recorded' : 'planned', combined };
  });

  return [results[0], results[1], results[2]];
}

export function getOwedMakeupList(team: Team): Array<{ p: Person; miss: string[] }> {
  const out: Array<{ p: Person; miss: string[] }> = [];
  team.people
    .filter((p) => isNightEligiblePerson(p))
    .forEach((p) => {
      const miss = getOwedDatesForPerson(team.nd.log, p.id);
      if (miss.length) {
        out.push({ p, miss });
      }
    });
  return out;
}

export interface MonthlyStat {
  cl: number;
  ml: number;
  ab: number;
}

export function computeMonthlyLeaveStats(
  logs: LeaveLog[],
  year: number,
  filterPid: string,
): MonthlyStat[] {
  const arr: MonthlyStat[] = Array.from({ length: 12 }, () => ({ cl: 0, ml: 0, ab: 0 }));
  const MAX_DAYS_PER_ENTRY = 400;
  logs
    .filter((r) => (!filterPid || r.pid === filterPid) && r.f && r.to)
    .forEach((r) => {
      const d = new Date(r.f + 'T00:00:00');
      const e = new Date(r.to + 'T00:00:00');
      if (Number.isNaN(d.getTime()) || Number.isNaN(e.getTime()) || d > e) return;
      for (let steps = 0; d <= e && steps < MAX_DAYS_PER_ENTRY; d.setDate(d.getDate() + 1), steps++) {
        if (d.getFullYear() === year) {
          arr[d.getMonth()][r.t]++;
        }
      }
    });
  return arr;
}

export function autoAllocatePosts(team: Team): Team {
  const next = structuredClone(team);
  const free: Array<[number, string]> = [];
  next.lines.forEach((L) =>
    POST_OPTIONS.forEach((o) => {
      for (let i = 0; i < o[3]; i++) free.push([L, o[0]]);
    }),
  );
  next.people
    .filter((p) => p.line && p.post)
    .forEach((p) => {
      const idx = free.findIndex((f) => f[0] === p.line && f[1] === p.post);
      if (idx >= 0) free.splice(idx, 1);
    });
  // First fill open table posts on each person's already-assigned line
  next.people
    .filter((p) => p.line > 0 && !p.post && !isControllerPerson(p))
    .forEach((p) => {
      const idx = free.findIndex((f) => f[0] === p.line);
      if (idx >= 0) {
        const [slot] = free.splice(idx, 1);
        p.post = slot[1];
      }
    });
  // Then assign remaining open line+post slots to people with no assigned line yet
  next.people
    .filter((p) => !(p.line > 0) && !isControllerPerson(p))
    .forEach((p) => {
      const slot = free.shift();
      if (slot) {
        p.line = slot[0];
        p.post = slot[1];
      }
    });
  return next;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function calcInclusiveLeaveDays(fromDate: string, toDate: string): number | null {
  if (!ISO_DATE_RE.test(fromDate) || !ISO_DATE_RE.test(toDate)) return null;
  const fromDt = new Date(fromDate + 'T00:00:00');
  const toDt = new Date(toDate + 'T00:00:00');
  if (Number.isNaN(fromDt.getTime()) || Number.isNaN(toDt.getTime()) || toDt < fromDt) return null;
  return Math.round((toDt.getTime() - fromDt.getTime()) / 864e5) + 1;
}

export function applyLeaveEntry(
  team: Team,
  personId: string,
  type: LeaveType,
  fromDate: string,
  toDate: string,
): Team | null {
  if (!personId) return null;
  const d = calcInclusiveLeaveDays(fromDate, toDate);
  if (d === null) return null;
  const next = structuredClone(team);
  const person = next.people.find((p) => p.id === personId);
  if (!person) return null;
  next.log.unshift({ id: makeId(), pid: person.id, t: type, f: fromDate, to: toDate, d });
  next.log = next.log.slice(0, 800);
  person[type] += d;
  return next;
}

export function updateLeaveEntry(
  team: Team,
  logId: string,
  type: LeaveType,
  fromDate: string,
  toDate: string,
): Team | null {
  const d = calcInclusiveLeaveDays(fromDate, toDate);
  if (d === null) return null;
  const next = structuredClone(team);
  const rec = next.log.find((r) => r.id === logId);
  const person = rec && next.people.find((p) => p.id === rec.pid);
  if (!rec || !person) return null;
  person[rec.t] = Math.max(0, person[rec.t] - rec.d);
  rec.t = type;
  rec.f = fromDate;
  rec.to = toDate;
  rec.d = d;
  person[type] += d;
  return next;
}

export function removeLeaveEntry(team: Team, logId: string): Team {
  const next = structuredClone(team);
  const rec = next.log.find((r) => r.id === logId);
  const person = rec && next.people.find((p) => p.id === rec.pid);
  if (rec && person) {
    person[rec.t] = Math.max(0, person[rec.t] - rec.d);
  }
  next.log = next.log.filter((r) => r.id !== logId);
  return next;
}
