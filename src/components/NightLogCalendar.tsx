import { useEffect, useMemo, useRef, useState } from 'react';
import type { Lang, NightLogRecord, Section, TeamKey } from '../types';
import { TEAM_KEYS } from '../data/initialData';
import { CALENDAR_WEEKDAYS, fmtNum, tr, WEEKDAYS_SHORT } from '../i18n/translations';
import { formatFullDate, getDayOfWeek, getLocale, todayStr } from '../utils/date';
import {
  classifyNightLogDate,
  type NightCalendarDayInfo,
  planCombinedNightDuty,
  planNightDuty,
  simulateCombinedNightPlanRange,
  teamDisplayName,
} from '../utils/qualityLogic';
import { NightCombinedBoxes, NightPairBoxes } from './CommonBlocks';

type CalendarViewMode = 'month' | 'year';
type CalendarVariant = 'log' | 'plan';

interface NightLogCalendarProps {
  section: Section;
  lang: Lang;
  title: string;
  variant?: CalendarVariant;
  mode?: 'view' | 'manage';
  actionLabel?: string;
  onEditDate?: (dateStr: string) => void;
}

function makeDateKey(year: number, monthIdx: number, day: number): string {
  return `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function buildDateIndex(logs: NightLogRecord[]): Map<string, NightLogRecord[]> {
  const map = new Map<string, NightLogRecord[]>();
  for (const r of logs) {
    const arr = map.get(r.d);
    if (arr) {
      arr.push(r);
    } else {
      map.set(r.d, [r]);
    }
  }
  return map;
}

function pickDefaultDateForMonth(
  year: number,
  monthIdx: number,
  today: string,
  dayLookup: (d: string) => NightCalendarDayInfo,
  variant: CalendarVariant = 'log',
): string {
  const todayParts = today.split('-').map(Number);
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();

  if (variant === 'plan') {
    const startDay =
      todayParts[0] === year && todayParts[1] - 1 === monthIdx ? todayParts[2] : 1;
    if (todayParts[0] < year || (todayParts[0] === year && todayParts[1] - 1 <= monthIdx)) {
      for (let day = startDay; day <= daysInMonth; day++) {
        const key = makeDateKey(year, monthIdx, day);
        const info = dayLookup(key);
        if (info.state === 'planned' || info.state === 'duty') {
          return key;
        }
      }
    }
  }

  if (todayParts[0] === year && todayParts[1] - 1 === monthIdx) {
    return today;
  }

  let latestRecorded = '';
  for (let day = daysInMonth; day >= 1; day--) {
    const key = makeDateKey(year, monthIdx, day);
    const info = dayLookup(key);
    if (info.recordedCount > 0) {
      latestRecorded = key;
      break;
    }
  }
  return latestRecorded || makeDateKey(year, monthIdx, 1);
}

export function NightLogCalendar({
  section,
  lang,
  title,
  variant = 'log',
  mode = 'view',
  actionLabel,
  onEditDate,
}: NightLogCalendarProps) {
  const isPlan = variant === 'plan';
  const today = todayStr();
  const [nowY, nowM] = useMemo(() => {
    const parts = today.split('-').map(Number);
    return [parts[0], parts[1] - 1];
  }, [today]);

  // Build fast O(1) lookup indexes by date across both controller logs
  const indexedLogs = useMemo(
    () => ({
      c1: buildDateIndex(section.teams.c1.nd.log),
      c2: buildDateIndex(section.teams.c2.nd.log),
    }),
    [section.teams.c1.nd.log, section.teams.c2.nd.log],
  );

  const recordsByTeam = useMemo(
    () => ({
      c1: section.teams.c1.nd.log,
      c2: section.teams.c2.nd.log,
    }),
    [section.teams.c1.nd.log, section.teams.c2.nd.log],
  );

  const classifyDate = useMemo(
    () => (dateStr: string): NightCalendarDayInfo => {
      const info = classifyNightLogDate(
        section,
        {
          c1: indexedLogs.c1.get(dateStr) || [],
          c2: indexedLogs.c2.get(dateStr) || [],
        },
        dateStr,
        today,
      );
      if (isPlan && info.state === 'empty' && dateStr === today) {
        return { ...info, state: 'planned' };
      }
      return info;
    },
    [section, indexedLogs, today, isPlan],
  );

  const classifyDateRef = useRef(classifyDate);
  classifyDateRef.current = classifyDate;

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [viewYear, setViewYear] = useState(nowY);
  const [viewMonth, setViewMonth] = useState(nowM);
  const [selectedDate, setSelectedDate] = useState(() =>
    isPlan ? pickDefaultDateForMonth(nowY, nowM, today, classifyDate, 'plan') : today,
  );

  // Reset to current month/default date only when switching section or calendar variant
  useEffect(() => {
    setViewYear(nowY);
    setViewMonth(nowM);
    setSelectedDate(
      isPlan
        ? pickDefaultDateForMonth(nowY, nowM, today, classifyDateRef.current, 'plan')
        : today,
    );
  }, [section.id, isPlan, nowY, nowM, today]);

  const locale = getLocale(lang);
  const wdHeaders = CALENDAR_WEEKDAYS[lang];
  const wdShort = WEEKDAYS_SHORT[lang];
  const isCurrentPeriod =
    viewMode === 'year' ? viewYear === nowY : viewYear === nowY && viewMonth === nowM;

  const monthNamesShort = useMemo(
    () =>
      Array.from({ length: 12 }, (_, m) =>
        new Date(viewYear, m, 1).toLocaleDateString(locale, { month: 'short' }),
      ),
    [viewYear, locale],
  );

  const activeMonthName = useMemo(
    () => new Date(viewYear, viewMonth, 1).toLocaleDateString(locale, { month: 'long' }),
    [viewYear, viewMonth, locale],
  );

  // Active month cells & stats
  const monthData = useMemo(() => {
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    let dutyCount = 0;
    let offCount = 0;
    let plannedCount = 0;
    const days: Array<{ day: number; key: string; info: NightCalendarDayInfo }> = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const key = makeDateKey(viewYear, viewMonth, day);
      const info = classifyDate(key);
      if (info.state === 'duty') dutyCount++;
      else if (info.state === 'off') offCount++;
      else if (info.state === 'planned') plannedCount++;
      days.push({ day, key, info });
    }
    const monthEnd = makeDateKey(viewYear, viewMonth, daysInMonth);
    return { daysInMonth, firstWeekday, days, dutyCount, offCount, plannedCount, monthEnd };
  }, [viewYear, viewMonth, classifyDate]);

  // Real forward simulation across [today, monthEnd] so planned dates rotate fairly
  const simulatedPlanMap = useMemo(() => {
    if (!isPlan || viewMode !== 'month' || monthData.monthEnd < today) {
      return null;
    }
    return simulateCombinedNightPlanRange(section, today, monthData.monthEnd);
  }, [isPlan, viewMode, monthData.monthEnd, section, today]);

  // Yearly overview cards (only computed when in year mode)
  const yearData = useMemo(() => {
    if (viewMode !== 'year') return null;
    let totalDuty = 0;
    let totalOff = 0;
    let totalPlanned = 0;
    const months = Array.from({ length: 12 }, (_, m) => {
      const dim = new Date(viewYear, m + 1, 0).getDate();
      const fw = new Date(viewYear, m, 1).getDay();
      let duty = 0;
      let off = 0;
      let planned = 0;
      const cells: Array<{ key: string; state: NightCalendarDayInfo['state'] }> = [];
      for (let day = 1; day <= dim; day++) {
        const key = makeDateKey(viewYear, m, day);
        const info = classifyDate(key);
        if (info.state === 'duty') duty++;
        else if (info.state === 'off') off++;
        else if (info.state === 'planned') planned++;
        cells.push({ key, state: info.state });
      }
      totalDuty += duty;
      totalOff += off;
      totalPlanned += planned;
      return { monthIdx: m, firstWeekday: fw, duty, off, planned, cells };
    });
    return { months, totalDuty, totalOff, totalPlanned };
  }, [viewMode, viewYear, classifyDate]);

  const stepMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    const ny = next.getFullYear();
    const nm = next.getMonth();
    setViewYear(ny);
    setViewMonth(nm);
    setSelectedDate(pickDefaultDateForMonth(ny, nm, today, classifyDate, variant));
  };

  const stepYear = (delta: number) => {
    const ny = viewYear + delta;
    setViewYear(ny);
    if (viewMode === 'month') {
      setSelectedDate(pickDefaultDateForMonth(ny, viewMonth, today, classifyDate, variant));
    }
  };

  const jumpToday = () => {
    setViewYear(nowY);
    setViewMonth(nowM);
    setSelectedDate(
      isPlan ? pickDefaultDateForMonth(nowY, nowM, today, classifyDate, 'plan') : today,
    );
    setViewMode('month');
  };

  const openMonthFromYear = (monthIdx: number) => {
    setViewMonth(monthIdx);
    setSelectedDate(pickDefaultDateForMonth(viewYear, monthIdx, today, classifyDate, variant));
    setViewMode('month');
  };

  // Selected date detail data
  const selectedInfo = useMemo(() => classifyDate(selectedDate), [classifyDate, selectedDate]);
  const selectedDetail = useMemo(() => {
    const legacyTeam = selectedInfo.legacyTeam;
    if (selectedInfo.state === 'duty' || selectedInfo.state === 'planned') {
      if (legacyTeam) {
        return {
          legacyTeam,
          pl: planNightDuty(section.teams[legacyTeam], section.teams[legacyTeam].nd.log, selectedDate),
          slots: null,
          notes: [] as string[],
        };
      }
      const simEntry = isPlan ? simulatedPlanMap?.get(selectedDate) : undefined;
      return {
        legacyTeam: null as TeamKey | null,
        pl: null,
        slots: simEntry ? simEntry.slots : planCombinedNightDuty(section, recordsByTeam, selectedDate),
        notes: [] as string[],
      };
    }
    const notes: string[] = [];
    if (selectedInfo.explicitOff) {
      TEAM_KEYS.forEach((k) => {
        const recs = indexedLogs[k].get(selectedDate) || [];
        recs.forEach((r) => {
          const t = r.n.trim();
          if (t && !notes.includes(t)) notes.push(t);
        });
      });
    }
    return { legacyTeam: null as TeamKey | null, pl: null, slots: null, notes };
  }, [selectedInfo, section, recordsByTeam, selectedDate, indexedLogs, isPlan, simulatedPlanMap]);

  const activeDutyCount = viewMode === 'year' ? (yearData?.totalDuty ?? 0) : monthData.dutyCount;
  const activeOffCount = viewMode === 'year' ? (yearData?.totalOff ?? 0) : monthData.offCount;
  const activePlannedCount =
    viewMode === 'year' ? (yearData?.totalPlanned ?? 0) : monthData.plannedCount;

  const statusBadgeText =
    selectedInfo.state === 'duty'
      ? selectedInfo.partial
        ? tr(lang, 'calPartialDuty')
        : tr(lang, 'recorded')
      : selectedInfo.state === 'off'
        ? tr(lang, 'calNoDutyDay')
        : selectedInfo.state === 'planned'
          ? tr(lang, 'calPlannedDay')
          : tr(lang, 'calUnrecorded');

  const statusBadgeClass =
    selectedInfo.state === 'duty'
      ? 'ncal-badge is-duty'
      : selectedInfo.state === 'off'
        ? 'ncal-badge is-off'
        : selectedInfo.state === 'planned' && isPlan
          ? 'ncal-badge is-planned'
          : 'ncal-badge';

  return (
    <div className={`c ncal-card${isPlan ? ' is-plan' : ''}`}>
      {/* Header row: Title + Month/Year view switch */}
      <div className="ncal-head">
        <b>{title}</b>
        <div className="ncal-seg" role="tablist" aria-label={title}>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'month'}
            className={`ncal-seg-btn${viewMode === 'month' ? ' on' : ''}`}
            onClick={() => setViewMode('month')}
          >
            {tr(lang, 'calMonthView')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'year'}
            className={`ncal-seg-btn${viewMode === 'year' ? ' on' : ''}`}
            onClick={() => setViewMode('year')}
          >
            {tr(lang, 'calYearView')}
          </button>
        </div>
      </div>

      {/* Side-by-side Month and Year steppers */}
      <div className="ncal-nav">
        {viewMode === 'month' ? (
          <div className="ncal-stepper">
            <button
              type="button"
              className="sm ncal-arrow"
              aria-label={tr(lang, 'prevMonthAria')}
              onClick={() => stepMonth(-1)}
            >
              ◀
            </button>
            <span className="ncal-label">{activeMonthName}</span>
            <button
              type="button"
              className="sm ncal-arrow"
              aria-label={tr(lang, 'nextMonthAria')}
              onClick={() => stepMonth(1)}
            >
              ▶
            </button>
          </div>
        ) : null}

        <div className="ncal-stepper">
          <button
            type="button"
            className="sm ncal-arrow"
            aria-label={tr(lang, 'prevYearAria')}
            onClick={() => stepYear(-1)}
          >
            ◀
          </button>
          <span className="ncal-label">{fmtNum(viewYear, lang)}</span>
          <button
            type="button"
            className="sm ncal-arrow"
            aria-label={tr(lang, 'nextYearAria')}
            onClick={() => stepYear(1)}
          >
            ▶
          </button>
        </div>

        {!isCurrentPeriod ? (
          <button type="button" className="sm ncal-today-btn" onClick={jumpToday}>
            {tr(lang, 'todayBtn')}
          </button>
        ) : null}
      </div>

      {/* Summary counts + color legend */}
      <div className="ncal-legend">
        {isPlan ? (
          <>
            <span className="ncal-leg-item">
              <i className="ncal-dot is-planned-accent" aria-hidden="true" />
              <span>{tr(lang, 'calPlannedDay')}</span>
              <b className="ncal-cnt is-duty">{fmtNum(activePlannedCount, lang)}</b>
            </span>
            <span className="ncal-leg-item">
              <i className="ncal-dot is-duty" aria-hidden="true" />
              <span>{tr(lang, 'recorded')}</span>
              <b className="ncal-cnt is-duty">{fmtNum(activeDutyCount, lang)}</b>
            </span>
            <span className="ncal-leg-item">
              <i className="ncal-dot is-off" aria-hidden="true" />
              <span>{tr(lang, 'calNoDutyDay')}</span>
              <b className="ncal-cnt is-off">{fmtNum(activeOffCount, lang)}</b>
            </span>
          </>
        ) : (
          <>
            <span className="ncal-leg-item">
              <i className="ncal-dot is-duty" aria-hidden="true" />
              <span>{tr(lang, 'calDutyDay')}</span>
              <b className="ncal-cnt is-duty">{fmtNum(activeDutyCount, lang)}</b>
            </span>
            <span className="ncal-leg-item">
              <i className="ncal-dot is-off" aria-hidden="true" />
              <span>{tr(lang, 'calNoDutyDay')}</span>
              <b className="ncal-cnt is-off">{fmtNum(activeOffCount, lang)}</b>
            </span>
            <span className="ncal-leg-item muted">
              <i className="ncal-dot is-planned" aria-hidden="true" />
              <span>{tr(lang, 'calPlannedDay')}</span>
            </span>
          </>
        )}
      </div>

      {viewMode === 'month' ? (
        <>
          <div className="ncal-grid" role="grid" aria-label={`${activeMonthName} ${viewYear}`}>
            {wdHeaders.map((w) => (
              <span key={w} className="ncal-wd" aria-hidden="true">
                {w}
              </span>
            ))}
            {Array.from({ length: monthData.firstWeekday }, (_, i) => (
              <span key={`pad-${i}`} className="ncal-pad" aria-hidden="true" />
            ))}
            {monthData.days.map(({ day, key, info }) => {
              const isToday = key === today;
              const isSelected = key === selectedDate;
              const cls = [
                'ncal-day',
                `is-${info.state}`,
                info.partial ? 'is-partial' : '',
                isToday ? 'is-today' : '',
                isSelected ? 'is-selected' : '',
              ]
                .filter(Boolean)
                .join(' ');
              const stateLabel =
                info.state === 'duty'
                  ? info.partial
                    ? tr(lang, 'calPartialDuty')
                    : tr(lang, 'calDutyDay')
                  : info.state === 'off'
                    ? tr(lang, 'calNoDutyDay')
                    : info.state === 'planned'
                      ? tr(lang, 'calPlannedDay')
                      : tr(lang, 'calUnrecorded');
              return (
                <button
                  key={key}
                  type="button"
                  className={cls}
                  aria-pressed={isSelected}
                  aria-label={`${formatFullDate(key, lang)} — ${stateLabel}`}
                  onClick={() => setSelectedDate(key)}
                >
                  <span className="ncal-num">{fmtNum(day, lang)}</span>
                  <span className={`ncal-pip is-${info.state}`} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          {/* Selected date details panel */}
          <div className={`ncal-detail is-${selectedInfo.state}`} aria-live="polite">
            <div className="ncal-detail-head">
              <div className="ncal-detail-title">
                <b>{formatFullDate(selectedDate, lang)}</b>
                <span className="m">
                  {wdShort[getDayOfWeek(selectedDate)]}
                  {selectedInfo.legacyTeam
                    ? ` · ${teamDisplayName(section, selectedInfo.legacyTeam, lang)}`
                    : selectedInfo.state === 'duty' || selectedInfo.state === 'planned'
                      ? ` · ${tr(lang, 'bothControllers')}`
                      : ''}
                </span>
              </div>
              <div className="ncal-detail-actions">
                <span className={statusBadgeClass}>{statusBadgeText}</span>
                {mode === 'manage' && onEditDate ? (
                  <button
                    type="button"
                    className="sm"
                    data-edit-night={selectedDate}
                    onClick={() => onEditDate(selectedDate)}
                  >
                    {actionLabel ? actionLabel : `✏ ${tr(lang, 'editS')}`}
                  </button>
                ) : null}
              </div>
            </div>

            {selectedInfo.state === 'duty' || selectedInfo.state === 'planned' ? (
              selectedDetail.legacyTeam && selectedDetail.pl ? (
                <NightPairBoxes
                  team={section.teams[selectedDetail.legacyTeam]}
                  plan={selectedDetail.pl}
                  lang={lang}
                  floor={section.floor}
                />
              ) : selectedDetail.slots ? (
                <NightCombinedBoxes
                  section={section}
                  plan={selectedDetail.slots}
                  lang={lang}
                  floor={section.floor}
                />
              ) : null
            ) : selectedInfo.state === 'off' ? (
              <div className="ncal-off-note">
                <b>{tr(lang, 'calNoDutyDay')}</b>
                {selectedDetail.notes.length ? (
                  <span className="m">📝 {selectedDetail.notes.join(' · ')}</span>
                ) : null}
              </div>
            ) : (
              <div className="ncal-empty-note">{tr(lang, 'calUnrecorded')}</div>
            )}
          </div>
          <div className="ncal-hint">{tr(lang, 'calTapHint')}</div>
        </>
      ) : (
        <div className="ncal-year-grid">
          {yearData?.months.map((m) => {
            const isCurMonth = viewYear === nowY && m.monthIdx === nowM;
            const isActiveMonth = m.monthIdx === viewMonth;
            return (
              <button
                key={m.monthIdx}
                type="button"
                className={`ncal-ycard${isCurMonth ? ' is-current' : ''}${isActiveMonth ? ' is-active' : ''}`}
                aria-label={`${monthNamesShort[m.monthIdx]} ${viewYear}: ${m.duty} ${tr(lang, 'calNightsShort')}, ${m.off} ${tr(lang, 'calOffShort')}`}
                onClick={() => openMonthFromYear(m.monthIdx)}
              >
                <div className="ncal-yhead">
                  <b>{monthNamesShort[m.monthIdx]}</b>
                  <span className="ncal-ycounts">
                    <span className="is-duty">
                      {fmtNum(isPlan ? m.planned + m.duty : m.duty, lang)}
                    </span>
                    <span className="is-off">{fmtNum(m.off, lang)}</span>
                  </span>
                </div>
                <div className="ncal-ymini" aria-hidden="true">
                  {Array.from({ length: m.firstWeekday }, (_, i) => (
                    <span key={`mp-${i}`} className="ncal-ymdot is-pad" />
                  ))}
                  {m.cells.map((c) => (
                    <span
                      key={c.key}
                      className={`ncal-ymdot is-${c.state}${c.key === today ? ' is-today' : ''}`}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
