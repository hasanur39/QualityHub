import { useEffect, useState, type CSSProperties } from 'react';
import { Plus } from 'lucide-react';
import type { Lang, LeaveLog, Person, Section } from '../types';
import { CL_LIMIT, ML_LIMIT } from '../data/initialData';
import { CALENDAR_WEEKDAYS, fmtNum, tr } from '../i18n/translations';
import { dateToStr, formatShortDate, getLocale, todayStr } from '../utils/date';
import {
  formatPersonAssignment,
  teamDisplayName,
} from '../utils/qualityLogic';
import { AbsentBar, ButtonAvatar, DetailRows, LEAVE_COLORS, LeaveBar } from './CommonBlocks';

interface ProfileTabProps {
  section: Section;
  people: Person[];
  logs: LeaveLog[];
  lang: Lang;
  searchQuery: string;
  index: number;
  calYear: number;
  calMonth: number;
  canEdit: boolean;
  expanded: Record<string, boolean>;
  onSearchChange: (q: string) => void;
  onStepIndex: (delta: number, filteredLen: number) => void;
  onStepMonth: (delta: number) => void;
  onJumpToday: () => void;
  onToggleExpand: (id: string) => void;
  onAddLeaveShortcut: (person: Person) => void;
}

export function ProfileTab({
  section,
  people,
  logs,
  lang,
  searchQuery,
  index,
  calYear,
  calMonth,
  canEdit,
  expanded,
  onSearchChange,
  onStepIndex,
  onStepMonth,
  onJumpToday,
  onToggleExpand,
  onAddLeaveShortcut,
}: ProfileTabProps) {
  const [selectedDayKey, setSelectedDayKey] = useState<string>('');
  const s = searchQuery.trim().toLowerCase();
  const filtered = people.filter(
    (p) => !s || `${p.n} ${p.c} ${p.m} ${p.m2 || ''}`.toLowerCase().includes(s),
  );
  const safeIdx = filtered.length ? Math.max(0, Math.min(index, filtered.length - 1)) : 0;
  const activePersonId = filtered[safeIdx]?.id || '';

  useEffect(() => {
    setSelectedDayKey('');
  }, [activePersonId, calYear, calMonth]);

  const renderBody = () => {
    if (!people.length) return <div className="c m">{tr(lang, 'empty')}</div>;
    if (!filtered.length) return <div className="c m">{tr(lang, 'none')}</div>;

    const p = filtered[safeIdx];
    const personLogs = logs.filter((r) => r.pid === p.id);
    const assignLabel = formatPersonAssignment(p, p.tm ? section.teams[p.tm] : undefined, lang);
    const extra: Array<[string, string]> = [
      [tr(lang, 'team'), p.tm ? teamDisplayName(section, p.tm, lang) : ''],
      [tr(lang, 'post'), assignLabel],
    ];

    // Calendar map storing the leave log record per date so days match bar colors and support tap-to-inspect
    const dayLogMap: Record<string, LeaveLog> = {};
    personLogs.forEach((r) => {
      for (
        let d = new Date(r.f + 'T00:00:00'), e = new Date(r.to + 'T00:00:00');
        d <= e && !Number.isNaN(d.getTime()) && !Number.isNaN(e.getTime());
        d.setDate(d.getDate() + 1)
      ) {
        dayLogMap[dateToStr(d)] = r;
      }
    });
    const selectedLog = selectedDayKey ? dayLogMap[selectedDayKey] : undefined;

    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const firstWeekday = new Date(calYear, calMonth, 1).getDay();
    const wdHeaders = CALENDAR_WEEKDAYS[lang];
    const nowDate = new Date();
    const isCurrentMonth = calYear === nowDate.getFullYear() && calMonth === nowDate.getMonth();
    const today = todayStr();

    return (
      <>
        <div className="pn">
          <button type="button" onClick={() => onStepIndex(-1, filtered.length)}>
            ◀ {tr(lang, 'prev')}
          </button>
          <span className="m">
            {fmtNum(safeIdx + 1, lang)} / {fmtNum(filtered.length, lang)}
          </span>
          <button type="button" onClick={() => onStepIndex(1, filtered.length)}>
            {tr(lang, 'next')} ▶
          </button>
        </div>

        <div className="c pr pr-layout">
          <div className="pr-main-col">
          <div className="row" style={{ flexWrap: 'nowrap', gap: 12 }}>
            <ButtonAvatar name={p.n} size="lg" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <h2>{p.n}</h2>
              <div className="m">
                {tr(lang, 'card')}: <b style={{ color: 'var(--tx)' }}>{p.c || '—'}</b>
              </div>
            </div>
            <button
              type="button"
              className="sm"
              aria-expanded={Boolean(expanded[p.id])}
              onClick={() => onToggleExpand(p.id)}
            >
              {expanded[p.id] ? `${tr(lang, 'less')} ▴` : `${tr(lang, 'more')} ▾`}
            </button>
          </div>

          {expanded[p.id] ? <DetailRows profile={{ ...p, pin: '' }} lang={lang} extra={extra} /> : null}

          {canEdit ? (
            <div style={{ marginTop: 10 }}>
              <button
                type="button"
                className="sm p"
                onClick={() => onAddLeaveShortcut(p)}
              >
                <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                <span>{tr(lang, 'addL')}</span>
              </button>
            </div>
          ) : null}

          <LeaveBar label={tr(lang, 'cl')} used={p.cl} max={CL_LIMIT} type="cl" lang={lang} />
          <LeaveBar label={tr(lang, 'ml')} used={p.ml} max={ML_LIMIT} type="ml" lang={lang} />
          <AbsentBar label={tr(lang, 'ab')} count={p.ab} lang={lang} />
          </div>

          <div className="pr-cal-col">
          <div className="pn" style={{ margin: '14px 0 0' }}>
            <button type="button" className="sm" aria-label={tr(lang, 'prevMonthAria')} onClick={() => onStepMonth(-1)}>
              ◀
            </button>
            <div className="row" style={{ gap: 6, alignItems: 'center' }}>
              <b>
                {new Date(calYear, calMonth, 1).toLocaleDateString(getLocale(lang), {
                  month: 'long',
                  year: 'numeric',
                })}
              </b>
              {!isCurrentMonth ? (
                <button type="button" className="sm" id="calTodayBtn" onClick={onJumpToday}>
                  {tr(lang, 'todayBtn')}
                </button>
              ) : null}
            </div>
            <button type="button" className="sm" aria-label={tr(lang, 'nextMonthAria')} onClick={() => onStepMonth(1)}>
              ▶
            </button>
          </div>

          <div className="cal">
            {wdHeaders.map((w) => (
              <span key={w} className="h">
                {w}
              </span>
            ))}
            {Array.from({ length: firstWeekday }, (_, i) => (
              <span key={`e-${i}`} className="e" />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const d = i + 1;
              const key = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
              const rec = dayLogMap[key];
              const isToday = key === today;
              const isSel = Boolean(rec && selectedDayKey === key);
              if (rec) {
                return (
                  <button
                    key={key}
                    type="button"
                    className={`cal-btn l${isToday ? ' t' : ''}${isSel ? ' sel' : ''}`}
                    style={{ '--k': LEAVE_COLORS[rec.t] } as CSSProperties}
                    aria-pressed={isSel}
                    aria-label={`${formatShortDate(key, lang)} · ${tr(lang, rec.t)}`}
                    onClick={() => setSelectedDayKey((cur) => (cur === key ? '' : key))}
                  >
                    {fmtNum(d, lang)}
                  </button>
                );
              }
              return (
                <span key={key} className={isToday ? 't' : ''}>
                  {fmtNum(d, lang)}
                </span>
              );
            })}
          </div>

          <div className="cal-legend" aria-label={tr(lang, 'leaves')}>
            {(['cl', 'ml', 'ab'] as const).map((k) => (
              <span key={k} className="cal-legend-item">
                <i
                  className="cal-swatch"
                  style={{ '--k': LEAVE_COLORS[k] } as CSSProperties}
                  aria-hidden="true"
                />
                <span>{tr(lang, k)}</span>
              </span>
            ))}
          </div>

          {selectedLog ? (
            <div
              className="cal-detail"
              role="status"
              style={{ '--k': LEAVE_COLORS[selectedLog.t] } as CSSProperties}
            >
              <b>{tr(lang, selectedLog.t)}</b> · {formatShortDate(selectedLog.f, lang)}
              {selectedLog.to !== selectedLog.f ? ` – ${formatShortDate(selectedLog.to, lang)}` : ''} ·{' '}
              {fmtNum(selectedLog.d, lang)}{' '}
              {lang === 'bn' ? tr(lang, 'days') : selectedLog.d === 1 ? 'day' : tr(lang, 'days')}
            </div>
          ) : null}

          </div>
        </div>
      </>
    );
  };

  return (
    <>
      <input
        id="q"
        aria-label={tr(lang, 'search')}
        placeholder={`🔍 ${tr(lang, 'search')}`}
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
      />
      <div id="pf">{renderBody()}</div>
    </>
  );
}
