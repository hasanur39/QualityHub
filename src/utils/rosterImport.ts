import type { Person, QualityHubData, Section, Team, TeamKey } from '../types';
import { TEAM_KEYS } from '../data/initialData';
import {
  CONTROLLER_LINE,
  CONTROLLER_POST,
  expandDesignation,
  isControllerPerson,
  makeFloor,
  makeId,
} from './qualityLogic';

export interface StaffImportEntry {
  name: string;
  id_no?: string | number;
  designation?: string;
  line?: string | number;
  mobile?: string;
}

export interface UpsertRosterResult {
  data: QualityHubData;
  added: number;
  updated: number;
  changed: boolean;
}

export const FINISHING_ROSTER_SYNC_KEY = 'qlt-fin-roster-v1';

export const FINISHING_QUALITY_ROSTER: ReadonlyArray<StaffImportEntry> = [
  { name: 'Md:Shahinur Islam', id_no: 137880, designation: 'Quality Controller - Finishing', line: '401 & 402' },
  { name: 'Md. Manik Chad', id_no: 190619, designation: 'Senior Quality Inspector - Finishing', line: '401' },
  { name: 'Ms. Razia Sultana', id_no: 96529, designation: 'Senior Quality Inspector - Finishing', line: '401' },
  { name: 'Md. Abdul Malek', id_no: 270807, designation: 'Quality Inspector - Finishing', line: '401' },
  { name: 'Md. Hasanur Rahman', id_no: 270806, designation: 'Quality Inspector - Finishing', line: '401' },
  { name: 'Ripon Ali', id_no: 274926, designation: 'Quality Inspector - Finishing', line: '401' },
  { name: 'Sabbir', id_no: 288766, designation: 'Quality Inspector - Finishing', line: '401' },
  { name: 'Mrs. Rehena Khatun', id_no: 270885, designation: 'Quality Inspector - Finishing', line: '401' },
  { name: 'Md. Anowarul Islam', id_no: 95465, designation: 'Senior Quality Inspector - Finishing', line: '402' },
  { name: 'Md. Rafiquel Islam', id_no: 190621, designation: 'Senior Quality Inspector - Finishing', line: '402' },
  { name: 'Md.Ashik', id_no: 288636, designation: 'Quality Inspector - Finishing', line: '402' },
  { name: 'Md. Hafizul Islam', id_no: 261232, designation: 'Quality Inspector - Finishing', line: '402' },
  { name: 'Md.Nazmul', id_no: 274929, designation: 'Senior Quality Inspector - Finishing', line: '402' },
  { name: 'Md. Abdul Malek', id_no: 279816, designation: 'Quality Inspector - Finishing', line: '402' },
  { name: 'Md.Lilon', id_no: 274276, designation: 'Quality Inspector - Finishing', line: '402' },
  { name: 'Selim Hossen Munna', id_no: 295722, designation: 'Quality Inspector - Finishing', line: '402' },
  { name: 'Sharmin Akter Asha', id_no: 273947, designation: 'Quality Inspector - Finishing', line: '402' },
  { name: 'Md. Lutfor Rahman', id_no: 151822, designation: 'Quality Controller- Finishing', line: '403 & 404' },
  { name: 'Md. Al-Amin', id_no: 248490, designation: 'Quality Inspector - Finishing', line: '403' },
  { name: 'Md. Aminur Rahman', id_no: 234002, designation: 'Quality Inspector - Finishing', line: '403' },
  { name: 'Md. Shah-Alom', id_no: 265614, designation: 'Quality Inspector - Finishing', line: '403' },
  { name: 'Md. Joynal Abdin', id_no: 151757, designation: 'Senior Quality Inspector - Finishing', line: '403' },
  { name: 'Md. Robiul Islam', id_no: 219542, designation: 'Quality Inspector - Finishing', line: '403' },
  { name: 'Md. Ziaur Rahaman', id_no: 234001, designation: 'Quality Inspector - Finishing', line: '403' },
  { name: 'Md. Kamal Mia', id_no: 270874, designation: 'Quality Inspector - Finishing', line: '403' },
  { name: 'Md. Manik Rana', id_no: 265555, designation: 'Quality Inspector - Finishing', line: '403' },
  { name: 'S.M Tauhid Amin', id_no: 282135, designation: 'Quality Inspector - Finishing', line: '403' },
  { name: 'Md.Jewel', id_no: 235410, designation: 'Senior Quality Inspector - Finishing', line: '404' },
  { name: 'Md.Manjarul', id_no: 95413, designation: 'Senior Quality Inspector - Finishing', line: '404' },
  { name: 'Md.Yeasin Arafat', id_no: 95474, designation: 'Senior Quality Inspector - Finishing', line: '404' },
  { name: 'Md.Ruhul Amin', id_no: 270886, designation: 'Quality Inspector - Finishing', line: '404' },
  { name: 'Ms.Nargis', id_no: 270809, designation: 'Quality Inspector - Finishing', line: '404' },
  { name: 'Shahin Rana', id_no: 285423, designation: 'Quality Inspector - Finishing', line: '404' },
  { name: 'Sre. Biplob Kumar Sen', id_no: 95467, designation: 'Quality Inspector - Finishing', line: '404' },
  { name: 'Md. Shahin Alam', id_no: 172517, designation: 'Senior Quality Inspector - Finishing', line: '404' },
  { name: 'Md. Asaduzzaman', id_no: 135910, designation: 'Senior Quality Inspector - Finishing', line: '404' },
  { name: 'Ms. Suma Khatun', id_no: 273958, designation: 'Quality Inspector - Finishing', line: '404' },
  { name: 'Md. Saiful Islam', id_no: 142381, designation: 'Floor Manager', line: 'Finishing' },
];

export function cleanStaffName(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^(md|ms|mrs|mr|mst)\s*[:.]\s*/i, (_, prefix: string) => {
      const lower = prefix.toLowerCase();
      const cap = lower.charAt(0).toUpperCase() + lower.slice(1);
      return `${cap}. `;
    })
    .replace(/\s+/g, ' ');
}

function normBaseName(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/^(md|ms|mrs|mr|mst|sre)\s*[:.]?\s*/i, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const KNOWN_NAME_ALIASES: ReadonlyArray<ReadonlyArray<string>> = [
  ['salim hossain munna', 'selim hossen munna'],
  ['lutfar rahman', 'lutfor rahman'],
  ['rehana', 'rehena khatun'],
  ['ripon', 'ripon ali'],
  ['sabbir hossen', 'sabbir'],
];

function namesEquivalent(aRaw: string, bRaw: string): boolean {
  const a = normBaseName(aRaw);
  const b = normBaseName(bRaw);
  if (!a || !b) return false;
  if (a === b) return true;
  for (const group of KNOWN_NAME_ALIASES) {
    if (group.includes(a) && group.includes(b)) return true;
  }
  return false;
}

function normalizeImportDesig(raw: string | undefined, fallback: string): string {
  const clean = String(raw || '').trim().replace(/\s*-\s*/g, ' - ').replace(/\s+/g, ' ');
  if (!clean) return fallback;
  const low = clean.toLowerCase();
  if (low === 'quality controller - finishing' || low === 'quality controller') {
    return 'Chief Quality Controller';
  }
  if (low === 'floor manager') {
    return 'Assistant Quality Manager';
  }
  return expandDesignation(clean);
}

function parseLineNumbers(lineVal: string | number | undefined): number[] {
  if (typeof lineVal === 'number') {
    return Number.isFinite(lineVal) && lineVal > 0 ? [Math.trunc(lineVal)] : [];
  }
  const str = String(lineVal || '').trim();
  if (!str) return [];
  const matches = str.match(/\d+/g);
  if (!matches) return [];
  return matches.map((m) => Number(m)).filter((n) => Number.isFinite(n) && n > 0);
}

function findTeamKeyForLines(section: Section, lineNums: number[], fallback: TeamKey): TeamKey {
  for (const n of lineNums) {
    for (const tk of TEAM_KEYS) {
      if (section.teams[tk].lines.includes(n)) {
        return tk;
      }
    }
  }
  return fallback;
}

function findMatchingPerson(
  people: Person[],
  card: string,
  name: string,
  targetLine: number,
  preferController: boolean,
): Person | undefined {
  if (card) {
    const byCard = people.find((p) => p.c.trim() === card);
    if (byCard) return byCard;
  }
  const nameMatches = people.filter((p) => namesEquivalent(p.n, name));
  if (!nameMatches.length) return undefined;
  if (preferController) {
    const ctrlMatch = nameMatches.find((p) => isControllerPerson(p));
    if (ctrlMatch) return ctrlMatch;
  }
  if (targetLine > 0) {
    const exactLineEmptyCard = nameMatches.find((p) => p.line === targetLine && !p.c.trim());
    if (exactLineEmptyCard) return exactLineEmptyCard;
    const exactLine = nameMatches.find((p) => p.line === targetLine);
    if (exactLine) return exactLine;
  }
  const emptyCard = nameMatches.find((p) => !p.c.trim());
  if (emptyCard) return emptyCard;
  if (!card) return nameMatches[0];
  return undefined;
}

export function upsertStaffRoster(
  data: QualityHubData,
  entries: ReadonlyArray<StaffImportEntry>,
  options: { sectionId?: string; defaultTeamKey?: TeamKey } = {},
): UpsertRosterResult {
  const next = structuredClone(data);
  let sec =
    (options.sectionId ? next.sections.find((s) => s.id === options.sectionId) : undefined) ||
    next.sections.find((s) => s.id === 'fin' || s.name.toLowerCase() === 'finishing') ||
    next.sections[0];

  if (!sec) {
    return { data: next, added: 0, updated: 0, changed: false };
  }

  let fl = next.floors.find((f) => f.n === sec.floor);
  if (!fl) {
    fl = makeFloor(sec.floor);
    next.floors.push(fl);
  }

  const defaultTk: TeamKey = options.defaultTeamKey || 'c1';
  let added = 0;
  let updated = 0;

  entries.forEach((raw) => {
    const cleanName = cleanStaffName(raw.name);
    if (!cleanName) return;

    const card = raw.id_no !== undefined && raw.id_no !== null ? String(raw.id_no).trim() : '';
    const mobile = typeof raw.mobile === 'string' ? raw.mobile.trim() : '';
    const rawDesig = String(raw.designation || '').trim();
    const lowDesig = rawDesig.toLowerCase();
    const lineNums = parseLineNumbers(raw.line);

    // 1. Floor Manager entry
    if (
      lowDesig.includes('floor manager') ||
      lowDesig.includes('assistant quality manager') ||
      (String(raw.line || '').trim().toLowerCase() === 'finishing' && !lineNums.length)
    ) {
      const nextDs = fl!.mgr.ds || normalizeImportDesig(rawDesig, 'Assistant Quality Manager');
      const changed =
        fl!.mgr.n !== cleanName ||
        (card && fl!.mgr.c !== card) ||
        (mobile && fl!.mgr.m !== mobile) ||
        fl!.mgr.ds !== nextDs;
      if (changed) {
        fl!.mgr.n = cleanName;
        if (card) fl!.mgr.c = card;
        if (mobile) fl!.mgr.m = mobile;
        fl!.mgr.ds = nextDs;
        updated++;
      }
      return;
    }

    // 2. Controller entry
    const isCtrl = lowDesig.includes('controller') || lineNums.length > 1;
    if (isCtrl) {
      const tk = findTeamKeyForLines(sec!, lineNums, defaultTk);
      const team: Team = sec!.teams[tk];
      const nextDs = normalizeImportDesig(rawDesig, 'Chief Quality Controller');

      const ctrlChanged =
        team.ctrl.n !== cleanName ||
        (card && team.ctrl.c !== card) ||
        (mobile && team.ctrl.m !== mobile) ||
        !team.ctrl.ds;
      if (ctrlChanged) {
        team.ctrl.n = cleanName;
        if (card) team.ctrl.c = card;
        if (mobile) team.ctrl.m = mobile;
        if (!team.ctrl.ds) team.ctrl.ds = nextDs;
      }

      const existing = findMatchingPerson(team.people, card, cleanName, 0, true);
      if (existing) {
        const pChanged =
          existing.n !== cleanName ||
          (card && existing.c !== card) ||
          (mobile && existing.m !== mobile) ||
          existing.line !== CONTROLLER_LINE ||
          existing.post !== CONTROLLER_POST ||
          !existing.ds;
        existing.n = cleanName;
        if (card) existing.c = card;
        if (mobile) existing.m = mobile;
        if (!existing.ds) existing.ds = nextDs;
        existing.line = CONTROLLER_LINE;
        existing.post = CONTROLLER_POST;
        if (pChanged || ctrlChanged) updated++;
      } else {
        team.people.push({
          id: card ? `q${card}` : makeId(),
          n: cleanName,
          c: card,
          m: mobile,
          m2: '',
          ds: nextDs,
          dp: 'Finishing Quality',
          l: 'SSL, GENDA',
          j: '',
          line: CONTROLLER_LINE,
          post: CONTROLLER_POST,
          cl: 0,
          ml: 0,
          ab: 0,
        });
        added++;
      }
      return;
    }

    // 3. Regular Quality staff (assigned to a single line or 0 if omitted)
    const targetLine = lineNums[0] || 0;
    const targetTk = targetLine > 0 ? findTeamKeyForLines(sec!, [targetLine], defaultTk) : defaultTk;
    const nextDs = normalizeImportDesig(rawDesig, 'Quality Inspector - Finishing');

    let matchedTeamKey: TeamKey | null = null;
    let existing: Person | undefined;
    // Check target team first, then other team
    const searchOrder: TeamKey[] = [targetTk, ...TEAM_KEYS.filter((k) => k !== targetTk)];
    for (const tk of searchOrder) {
      const candidate = findMatchingPerson(
        sec!.teams[tk].people,
        card,
        cleanName,
        targetLine,
        false,
      );
      if (candidate) {
        matchedTeamKey = tk;
        existing = candidate;
        break;
      }
    }

    if (existing && matchedTeamKey) {
      const pChanged =
        existing.n !== cleanName ||
        (card && existing.c !== card) ||
        (mobile && existing.m !== mobile) ||
        (rawDesig && existing.ds !== nextDs) ||
        (targetLine > 0 && existing.line !== targetLine) ||
        matchedTeamKey !== targetTk;

      existing.n = cleanName;
      if (card) existing.c = card;
      if (mobile) existing.m = mobile;
      if (rawDesig) existing.ds = nextDs;
      if (targetLine > 0) existing.line = targetLine;

      if (matchedTeamKey !== targetTk) {
        sec!.teams[matchedTeamKey].people = sec!.teams[matchedTeamKey].people.filter(
          (p) => p.id !== existing!.id,
        );
        sec!.teams[targetTk].people.push(existing);
      }

      if (pChanged) updated++;
    } else {
      sec!.teams[targetTk].people.push({
        id: card ? `q${card}` : makeId(),
        n: cleanName,
        c: card,
        m: mobile,
        m2: '',
        ds: rawDesig ? nextDs : '',
        dp: 'Finishing Quality',
        l: 'SSL, GENDA',
        j: '',
        line: targetLine,
        post: '',
        cl: 0,
        ml: 0,
        ab: 0,
      });
      added++;
    }
  });

  return {
    data: next,
    added,
    updated,
    changed: added > 0 || updated > 0,
  };
}

export function parseRosterInputText(rawText: string, defaultLine: number = 0): StaffImportEntry[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  // JSON array or single JSON object
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      return arr
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          name: String(item.name ?? item.n ?? '').trim(),
          id_no: (item.id_no ?? item.card ?? item.c ?? '') as string | number,
          designation: String(item.designation ?? item.ds ?? '').trim(),
          line: (item.line ?? (defaultLine > 0 ? defaultLine : '')) as string | number,
          mobile: String(item.mobile ?? item.m ?? '').trim(),
        }))
        .filter((e) => Boolean(e.name));
    } catch {
      // Fall through to CSV parsing if invalid JSON
    }
  }

  // CSV lines: name, card no, mobile[, designation, line]
  const entries: StaffImportEntry[] = [];
  trimmed.split(/\r?\n/).forEach((row) => {
    const line = row.trim();
    if (!line) return;
    const parts = line.split(',').map((s) => s.trim());
    const [n = '', c = '', m = '', ds = '', ln = ''] = parts;
    if (!n) return;
    entries.push({
      name: n,
      id_no: c,
      mobile: m,
      designation: ds,
      line: ln || (defaultLine > 0 ? defaultLine : ''),
    });
  });
  return entries;
}
