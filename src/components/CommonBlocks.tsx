import type { CSSProperties } from 'react';
import type { Lang, LeaveLog, LeaveType, Person, ProfileBase, Section, Team } from '../types';
import { TEAM_KEYS } from '../data/initialData';
import { fmtNum, tr } from '../i18n/translations';
import { daysUntilText, formatFullDate, formatShortDate, tenureText, todayStr } from '../utils/date';
import {
  CombinedNightPlan,
  expandDesignation,
  floorTitle,
  getInitial,
  PlannedLineSlot,
  shortName,
} from '../utils/qualityLogic';

export const LEAVE_COLORS: Record<LeaveType, string> = {
  cl: 'var(--cl)',
  ml: 'var(--ml)',
  ab: 'var(--ab)',
};

export const LEAVE_GRADIENTS: Record<'cl' | 'ml' | 'ab', string> = {
  cl: 'var(--cl)',
  ml: 'var(--ml)',
  ab: 'var(--ab)',
};

export const TOP3_GRADIENTS = [
  'var(--ab)',
  'var(--cl)',
  'var(--ml)',
];

// 7 authentic garment thread spool colours for button avatars
export const THREAD_COLORS = [
  '#2E45C2', // Indigo spool
  '#D05F42', // Terracotta spool
  '#3A7D56', // Sage forest spool
  '#C98A12', // Marigold spool
  '#BD384A', // Crimson spool
  '#1C7C8C', // Teal spool
  '#6E4B94', // Plum spool
];

export function threadColorFor(name: string): string {
  const sum = [...String(name || '')].reduce((a, c) => a + c.charCodeAt(0), 0);
  return THREAD_COLORS[sum % THREAD_COLORS.length];
}

export function ButtonAvatar({
  name,
  size = 'md',
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const color = threadColorFor(name);
  const szClass = size === 'sm' ? 'btn-av sm' : size === 'lg' ? 'btn-av lg' : 'btn-av';
  return (
    <span
      className={szClass}
      style={{ '--btn-c': color } as CSSProperties}
      aria-hidden="true"
    >
      <span className="btn-av-holes" />
      <span className="btn-av-init">{getInitial(name)}</span>
    </span>
  );
}

export interface PaletteVars {
  mut: string;
  tx: string;
  o2: string;
  o3: string;
  acc: string;
}

const safeTelHref = (raw: string): string | undefined => {
  const cleaned = raw.replace(/[^0-9+\-()]/g, '');
  return cleaned ? `tel:${cleaned}` : undefined;
};

export function DetailRows({
  profile,
  lang,
  extra,
}: {
  profile: ProfileBase;
  lang: Lang;
  extra?: Array<[string, string]>;
}) {
  const rows: Array<{ label: string; value: string; href?: string }> = [];
  if (profile.m) {
    rows.push({ label: tr(lang, 'mobile'), value: fmtNum(profile.m, lang), href: safeTelHref(profile.m) });
  }
  if (profile.m2) {
    rows.push({ label: tr(lang, 'mobile2'), value: fmtNum(profile.m2, lang), href: safeTelHref(profile.m2) });
  }
  if (profile.ds) rows.push({ label: tr(lang, 'desig'), value: expandDesignation(profile.ds) });
  if (profile.dp) rows.push({ label: tr(lang, 'dept'), value: profile.dp });
  if (profile.l) rows.push({ label: tr(lang, 'loc'), value: profile.l });
  if (profile.j) rows.push({ label: tr(lang, 'joined'), value: formatFullDate(profile.j, lang) });
  const ten = tenureText(profile.j, lang);
  if (ten) rows.push({ label: tr(lang, 'service'), value: ten });
  if (extra) {
    extra.forEach(([label, value]) => {
      if (value) rows.push({ label, value });
    });
  }

  return (
    <div className="det">
      {rows.length ? (
        rows.map((r, i) => (
          <div key={i}>
            <span>{r.label}</span>
            <b>{r.href ? <a href={r.href}>{r.value}</a> : r.value}</b>
          </div>
        ))
      ) : (
        <div className="m">—</div>
      )}
    </div>
  );
}

/**
 * Stitched-block leave quota bar:
 * Casual (10) and Medical (14) rendered as discrete stitched blocks.
 * Each leave type always keeps its own theme colour so it is never confused with Absent red.
 */
export function LeaveBar({
  label,
  used,
  max,
  type,
  lang,
}: {
  label: string;
  used: number;
  max: number;
  type: 'cl' | 'ml';
  lang: Lang;
}) {
  const full = used >= max;
  const fillColor = LEAVE_COLORS[type];
  const filledCount = Math.max(0, Math.min(max, Math.round(used)));
  return (
    <div className="lv">
      <div className="h">
        <span>{label}</span>
        <span>
          {tr(lang, 'used')} <b style={{ color: full ? fillColor : 'var(--tx)' }}>{fmtNum(used, lang)}</b> ·{' '}
          {tr(lang, 'left')}{' '}
          <b style={{ color: full ? fillColor : 'var(--tx)' }}>
            {fmtNum(Math.max(0, max - used), lang)}
          </b>{' '}
          / {fmtNum(max, lang)}
        </span>
      </div>
      <div
        className="stitch-quota"
        style={{ gridTemplateColumns: `repeat(${max}, minmax(0, 1fr))` }}
        role="img"
        aria-label={`${label}: ${used} / ${max}`}
      >
        {Array.from({ length: max }, (_, idx) => {
          const isUsed = idx < filledCount;
          return (
            <span
              key={idx}
              className={`sq-blk${isUsed ? ' used' : ' left'}`}
              style={isUsed ? ({ background: fillColor, borderColor: fillColor } as CSSProperties) : undefined}
            />
          );
        })}
      </div>
    </div>
  );
}

/**
 * Single full-width red-outlined Absent bar matching LeaveBar rhythm.
 * Displays the absent day count inside because absent days have no fixed quota limit.
 */
export function AbsentBar({
  label,
  count,
  lang,
}: {
  label: string;
  count: number;
  lang: Lang;
}) {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
  const hasDays = safeCount > 0;
  const unit = lang === 'bn' ? tr(lang, 'days') : safeCount === 1 ? 'day' : tr(lang, 'days');
  const countText = `${fmtNum(safeCount, lang)} ${unit}`;
  return (
    <div className="lv">
      <div className="h">
        <span>{label}</span>
      </div>
      <div
        className={`absent-bar${hasDays ? ' has-days' : ''}`}
        role="img"
        aria-label={`${label}: ${countText}`}
      >
        <span>{countText}</span>
      </div>
    </div>
  );
}

export function LeaveEntryCard({
  log,
  personName,
  lang,
}: {
  log: LeaveLog;
  personName?: string;
  lang: Lang;
}) {
  const today = todayStr();
  const unit = lang === 'bn' ? tr(lang, 'days') : log.d === 1 ? 'day' : tr(lang, 'days');
  return (
    <div className="en" style={{ '--k': LEAVE_COLORS[log.t] } as CSSProperties}>
      <b>{tr(lang, log.t)}</b> · {personName ? `${personName} · ` : ''}
      {formatShortDate(log.f, lang)}
      {log.to !== log.f ? ` – ${formatShortDate(log.to, lang)}` : ''} · {fmtNum(log.d, lang)}{' '}
      {unit}
      {log.f > today ? (
        <span className="sc nx" style={{ margin: '0 0 0 6px' }}>
          {tr(lang, 'upc')} · {daysUntilText(log.f, lang, today)}
        </span>
      ) : null}
    </div>
  );
}

function reasonLabel(w: string, lang: Lang): string {
  if (w === 'leave') return tr(lang, 'rLeave');
  if (w === 'sick') return tr(lang, 'rSick');
  if (w === 'other') return tr(lang, 'rOther');
  if (w === 'off') return tr(lang, 'noNightOpt');
  return '';
}

export function NightPairBoxes({
  team,
  plan,
  lang,
  floor,
}: {
  team: Team;
  plan: Record<number, PlannedLineSlot>;
  lang: Lang;
  floor?: number;
}) {
  return (
    <div className="pair">
      {team.lines.map((L) => {
        const slot = plan[L] || { rec: '', p: '', o: '', w: '', n: '' };
        const p: Person | undefined = team.people.find((q) => q.id === slot.p);
        const o: Person | undefined = slot.o ? team.people.find((q) => q.id === slot.o) : undefined;
        const isCancelled = Boolean((slot.rec && !slot.p) || slot.w === 'off');
        const rText = reasonLabel(slot.w, lang);
        return (
          <div key={L} className={`pbx${!isCancelled && (slot.o || slot.w) ? ' alt' : ''}`}>
            <small>
              {floor !== undefined ? `${floorTitle(floor, lang)} · ` : ''}
              {tr(lang, 'line')} {fmtNum(L, lang)}
            </small>
            {isCancelled ? (
              <b style={{ color: 'var(--mut)', fontWeight: 600 }}>{tr(lang, 'noNightOpt')}</b>
            ) : (
              <b>{p ? shortName(p.n) : '—'}</b>
            )}
            {o ? (
              <span className="m">
                ⚠ {tr(lang, 'inplace')} {shortName(o.n)}
                {rText ? ` (${rText})` : ''}
              </span>
            ) : !isCancelled && rText ? (
              <span className="m">⚠ {rText}</span>
            ) : null}
            {slot.n ? (
              <span className="m" style={{ color: 'var(--mut)', marginTop: 2 }}>
                📝 {slot.n}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function NightCombinedBoxes({
  section,
  plan,
  lang,
  floor,
}: {
  section: Section;
  plan: CombinedNightPlan;
  lang: Lang;
  floor?: number;
}) {
  return (
    <div className="pair">
      {TEAM_KEYS.map((k) => {
        const team = section.teams[k];
        const slot = plan[k];
        const p: Person | undefined = team.people.find((q) => q.id === slot.p);
        const o: Person | undefined = slot.o ? team.people.find((q) => q.id === slot.o) : undefined;
        const isCancelled = Boolean((slot.rec && !slot.p) || slot.w === 'off');
        const rText = reasonLabel(slot.w, lang);
        const linesLabel = team.lines.map((l) => fmtNum(l, lang)).join('/');
        const personLine = slot.ln > 0 ? slot.ln : p && p.line > 0 ? p.line : 0;
        return (
          <div key={k} className={`pbx${!isCancelled && (slot.o || slot.w) ? ' alt' : ''}`}>
            <small>
              {floor !== undefined ? `${floorTitle(floor, lang)} · ` : ''}
              {tr(lang, 'linesPoolLabel')} {linesLabel}
            </small>
            {isCancelled ? (
              <b style={{ color: 'var(--mut)', fontWeight: 600 }}>{tr(lang, 'noNightOpt')}</b>
            ) : (
              <b>{p ? shortName(p.n) : '—'}</b>
            )}
            {!isCancelled && p && personLine > 0 ? (
              <span className="m" style={{ color: 'var(--mut)' }}>
                {tr(lang, 'line')} {fmtNum(personLine, lang)}
              </span>
            ) : !isCancelled && !p && !team.nd.order.length ? (
              <span className="m" style={{ color: 'var(--mut)' }}>
                {tr(lang, 'serEmpty')}
              </span>
            ) : null}
            {o ? (
              <span className="m">
                ⚠ {tr(lang, 'inplace')} {shortName(o.n)}
                {rText ? ` (${rText})` : ''}
              </span>
            ) : !isCancelled && rText ? (
              <span className="m">⚠ {rText}</span>
            ) : null}
            {slot.n ? (
              <span className="m" style={{ color: 'var(--mut)', marginTop: 2 }}>
                📝 {slot.n}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
