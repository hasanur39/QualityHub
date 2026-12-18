import type { CSSProperties } from 'react';
import type { Lang, LeaveLog, LeaveType, Person, ProfileBase, Team } from '../types';
import { fmtNum, tr } from '../i18n/translations';
import { daysUntilText, formatFullDate, formatShortDate, tenureText, todayStr } from '../utils/date';
import { expandDesignation, floorTitle, PlannedLineSlot, shortName } from '../utils/qualityLogic';

export const LEAVE_COLORS: Record<LeaveType, string> = {
  cl: 'var(--cl)',
  ml: 'var(--ml)',
  ab: 'var(--ab)',
};

export const LEAVE_GRADIENTS: Record<'cl' | 'ml' | 'ab', string> = {
  cl: 'linear-gradient(90deg,#4f8cff,#8b7cf6)',
  ml: 'linear-gradient(90deg,#2fc4b2,#46c48a)',
  ab: 'linear-gradient(90deg,#f0a45a,#f4c56a)',
};

export const TOP3_GRADIENTS = [
  'linear-gradient(180deg,#9cc4ff,#4f8cff)',
  'linear-gradient(180deg,#5eead4,#2fc4b2)',
  'linear-gradient(180deg,#c4b5fd,#8b7cf6)',
];

export interface PaletteVars {
  mut: string;
  tx: string;
  o2: string;
  o3: string;
  acc: string;
}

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
    rows.push({ label: tr(lang, 'mobile'), value: fmtNum(profile.m, lang), href: `tel:${profile.m}` });
  }
  if (profile.m2) {
    rows.push({ label: tr(lang, 'mobile2'), value: fmtNum(profile.m2, lang), href: `tel:${profile.m2}` });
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
  const pct = Math.min(100, (used / max) * 100);
  const full = used >= max;
  return (
    <div className="lv">
      <div className="h">
        <span>{label}</span>
        <span>
          {tr(lang, 'used')} <b>{fmtNum(used, lang)}</b> · {tr(lang, 'left')}{' '}
          <b style={{ color: full ? 'var(--bad)' : 'var(--tx)' }}>
            {fmtNum(Math.max(0, max - used), lang)}
          </b>{' '}
          / {fmtNum(max, lang)}
        </span>
      </div>
      <div className="bar">
        <i
          style={{
            width: `${pct}%`,
            background: full ? 'var(--bad)' : LEAVE_GRADIENTS[type],
          }}
        />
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
  return (
    <div className="en" style={{ '--k': LEAVE_COLORS[log.t] } as CSSProperties}>
      <b>{tr(lang, log.t)}</b> · {personName ? `${personName} · ` : ''}
      {formatShortDate(log.f, lang)}
      {log.to !== log.f ? ` – ${formatShortDate(log.to, lang)}` : ''} · {fmtNum(log.d, lang)}{' '}
      {tr(lang, 'days')}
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
