import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Moon,
  Target,
} from 'lucide-react';
import type {
  Lang,
  LeaveLog,
  LeaveType,
  ManagerProfile,
  Notice,
  Person,
  QualityHubData,
  Section,
  TeamKey,
} from '../types';
import { WEEKDAYS_SHORT, fmtNum, tr } from '../i18n/translations';
import {
  addDays,
  daysUntilText,
  formatFullDate,
  formatShortDate,
  getLocale,
  todayStr,
  weekStart,
} from '../utils/date';
import {
  computeMonthlyLeaveStats,
  floorTitle,
  getThreeDayNightStatuses,
  isNightDay,
  shortName,
  teamDisplayName,
  totalLeaveTaken,
} from '../utils/qualityLogic';
import { ButtonAvatar, LEAVE_COLORS, NightCombinedBoxes, NightPairBoxes, PaletteVars } from './CommonBlocks';
import { OrgCard } from './OrgCard';
import { QualitySelect } from './QualitySelect';

interface DashboardTabProps {
  data: QualityHubData;
  section: Section;
  mgr: ManagerProfile;
  teamList: TeamKey[];
  people: Person[];
  allPeople: Person[];
  logs: LeaveLog[];
  lang: Lang;
  palette: PaletteVars;
  expandedOrg: Record<string, boolean>;
  quizCompleted?: boolean;
  quizVanished?: boolean;
  onOpenQuiz?: () => void;
  onToggleOrg: (id: string) => void;
  onOpenPerson: (id: string) => void;
  onOpenNightTab?: () => void;
}

type InsightTab = 'trends' | 'top' | 'org';

export function DashboardTab({
  data,
  section,
  mgr,
  teamList,
  people,
  allPeople,
  logs,
  lang,
  palette,
  expandedOrg,
  quizCompleted = false,
  quizVanished = false,
  onOpenQuiz,
  onToggleOrg,
  onOpenPerson,
  onOpenNightTab,
}: DashboardTabProps) {
  const [chartYear, setChartYear] = useState(() => new Date().getFullYear());
  const [chartMonth, setChartMonth] = useState(-1);
  const [chartPersonId, setChartPersonId] = useState('');
  const [hiddenTypes, setHiddenTypes] = useState<Partial<Record<LeaveType, boolean>>>({});
  const [insightTab, setInsightTab] = useState<InsightTab>('trends');
  const [showAllNightDays, setShowAllNightDays] = useState(false);
  const [selectedTapeDate, setSelectedTapeDate] = useState<string | null>(null);

  const nameOf = (id: string) => allPeople.find((p) => p.id === id)?.n || '—';

  // Notices sorted by pinned then newest date
  const notices: Array<{ x: Notice; by: string }> = [
    ...data.qm.notices.map((x) => ({
      x,
      by: data.qm.n ? shortName(data.qm.n) : tr(lang, 'qm'),
    })),
    ...mgr.notices.map((x) => ({
      x,
      by: mgr.n ? shortName(mgr.n) : tr(lang, 'mgr'),
    })),
  ];
  teamList.forEach((k) => {
    section.teams[k].notices.forEach((x) =>
      notices.push({ x, by: teamDisplayName(section, k, lang) }),
    );
  });
  notices.sort((a, b) => (b.x.pin ? 1 : 0) - (a.x.pin ? 1 : 0) || b.x.d.localeCompare(a.x.d));
  const topNotices = notices.slice(0, 5);

  // Night duty summary (Yesterday, Today, Tomorrow)
  const A = section.teams.c1.nd;
  const B = section.teams.c2.nd;
  const hasNightData = Boolean(A.order.length || B.order.length || A.log.length || B.log.length);
  const today = todayStr();
  const threeDayNight = hasNightData ? getThreeDayNightStatuses(section, today) : null;
  const ws = weekStart(today, section.rot.wd);

  // Measuring Tape: 7 days starting at ws
  const weekTapeDays = Array.from({ length: 7 }, (_, i) => {
    const dStr = addDays(ws, i);
    const dt = new Date(dStr + 'T00:00:00');
    const dayLogs = logs.filter((r) => r.f <= dStr && dStr <= r.to);
    const leaveCount = new Set(dayLogs.map((r) => r.pid)).size;
    return {
      dStr,
      dayNum: dt.getDate(),
      wdLabel: WEEKDAYS_SHORT[lang][dt.getDay()],
      isToday: dStr === today,
      isPast: dStr < today,
      leaveCount,
      dayLogs,
      isNight: isNightDay(section, dStr),
    };
  });
  // Hide night-duty moons when EVERY day of the week is night duty
  const showWeekMoons = weekTapeDays.some((d) => !d.isNight);
  const selectedTapeDay = selectedTapeDate
    ? weekTapeDays.find((d) => d.dStr === selectedTapeDate) || null
    : null;

  // Monthly chart calculations
  const monthlyStats = computeMonthlyLeaveStats(logs, chartYear, chartPersonId);
  const activeTypes = (['cl', 'ml', 'ab'] as const).filter((k) => !hiddenTypes[k]);
  const totalsPerMonth = monthlyStats.map((m) => activeTypes.reduce((s, k) => s + m[k], 0));
  const maxVal = Math.max(5, Math.ceil(Math.max(...totalsPerMonth) / 5) * 5);
  const W = 360;
  const Hh = 198;
  const L = 24;
  const B0 = 24;
  const T0 = 18;
  const pw = (W - L - 4) / 12;
  const bh = Hh - B0 - T0;

  const summaryStats =
    chartMonth >= 0
      ? monthlyStats[chartMonth]
      : monthlyStats.reduce(
          (z, m) => ({ cl: z.cl + m.cl, ml: z.ml + m.ml, ab: z.ab + m.ab }),
          { cl: 0, ml: 0, ab: 0 },
        );
  const summaryLabel =
    chartMonth >= 0
      ? new Date(chartYear, chartMonth, 1).toLocaleDateString(getLocale(lang), {
          month: 'long',
          year: 'numeric',
        })
      : fmtNum(chartYear, lang);

  // Leave summaries
  const N = people.length;
  const topRank = [...people]
    .filter((p) => totalLeaveTaken(p) > 0)
    .sort((a, b) => totalLeaveTaken(b) - totalLeaveTaken(a))
    .slice(0, 6);
  const onLeaveToday = logs.filter((r) => r.f <= today && today <= r.to);
  const onLeaveTodayPeopleCount = new Set(onLeaveToday.map((r) => r.pid)).size;
  const availableToday = Math.max(0, N - onLeaveTodayPeopleCount);

  const upcomingLeaves = logs
    .filter((r) => r.f > today)
    .sort((a, b) => a.f.localeCompare(b.f))
    .slice(0, 6);

  const totalQualityLabel = lang === 'bn' ? 'মোট কোয়ালিটি' : 'Total Quality';
  const todayLeaveLabel = lang === 'bn' ? 'আজ ছুটিতে' : "Today's Leave";
  const availableTodayLabel = lang === 'bn' ? 'আজ উপস্থিত' : 'Available Today';

  const nightRows = threeDayNight
    ? (
        [
          ['yesterday', threeDayNight[0]],
          ['todayLabel', threeDayNight[1]],
          ['tomorrow', threeDayNight[2]],
        ] as const
      )
    : [];
  const visibleNightRows = showAllNightDays ? nightRows : nightRows.slice(1, 2);

  return (
    <div className="dash-grid">
      {/* Section Header + Gold Pill Daily Quiz CTA */}
      <div className="today-hero">
        <div style={{ minWidth: 0 }}>
          <h2 className="today-title">{section.name}</h2>
          <div className="today-sub">
            {floorTitle(section.floor, lang)} ·{' '}
            {teamList.length === 1
              ? teamDisplayName(section, teamList[0], lang)
              : tr(lang, 'teamAll')}
          </div>
        </div>

        {onOpenQuiz ? (
          <button
            type="button"
            className={`quiz-cta-btn ${quizCompleted ? 'done' : ''}`}
            onClick={onOpenQuiz}
          >
            {quizCompleted ? (
              <CheckCircle2 size={15} strokeWidth={2.4} aria-hidden="true" />
            ) : (
              <Target size={15} strokeWidth={2.4} aria-hidden="true" />
            )}
            <span>
              {quizVanished
                ? tr(lang, 'quizVanished')
                : quizCompleted
                  ? tr(lang, 'quizDone')
                  : tr(lang, 'quizBtnTitle')}
            </span>
          </button>
        ) : null}
      </div>

      {/* Measuring Tape Card: 7-Day Week Tape + Leave Indicators + Legend */}
      <section className="week-tape-card" aria-label={tr(lang, 'weekOf')}>
        <div className="week-tape">
          <div className="tape-days">
            {weekTapeDays.map((day) => {
              const isSelected = selectedTapeDate === day.dStr;
              return (
                <button
                  key={day.dStr}
                  type="button"
                  className={`tape-cell${day.isToday ? ' is-today' : ''}${day.isPast ? ' is-past' : ''}${isSelected ? ' is-selected' : ''}`}
                  aria-pressed={isSelected}
                  aria-label={`${day.wdLabel} ${day.dayNum}${day.leaveCount > 0 ? ` — ${day.leaveCount} ${tr(lang, 'rLeave')}` : ''}`}
                  onClick={() => {
                    setSelectedTapeDate((prev) => (prev === day.dStr ? null : day.dStr));
                  }}
                >
                  <span className="tape-cell-ticks" aria-hidden="true" />
                  <span className="tape-wd">{day.wdLabel}</span>
                  <span className="tape-num">
                    {fmtNum(String(day.dayNum).padStart(2, '0'), lang)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="tape-indicators">
          {weekTapeDays.map((day) => {
            const isSelected = selectedTapeDate === day.dStr;
            return (
              <button
                key={day.dStr}
                type="button"
                className={`tape-ind-cell${isSelected ? ' is-selected' : ''}`}
                aria-label={`${day.wdLabel} ${day.dayNum}: ${day.leaveCount} ${tr(lang, 'rLeave')}`}
                onClick={() => {
                  setSelectedTapeDate((prev) => (prev === day.dStr ? null : day.dStr));
                }}
              >
                {day.leaveCount > 0 ? (
                  <span
                    className="tape-leave-badge"
                    title={`${day.leaveCount} ${tr(lang, 'rLeave')}`}
                  >
                    {fmtNum(day.leaveCount, lang)}
                  </span>
                ) : (
                  <span className="tape-empty-dot" aria-hidden="true" />
                )}
                {showWeekMoons && day.isNight ? (
                  <Moon size={11} strokeWidth={2.2} className="tape-moon" aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>

        {selectedTapeDay ? (
          <div className="tape-detail">
            <div className="tape-detail-head">
              <b>{formatShortDate(selectedTapeDay.dStr, lang)}</b>
              <span>
                {selectedTapeDay.leaveCount > 0
                  ? `${fmtNum(selectedTapeDay.leaveCount, lang)} ${tr(lang, 'rLeave')}`
                  : `${fmtNum(0, lang)} ${tr(lang, 'rLeave')}`}
              </span>
            </div>
            {selectedTapeDay.dayLogs.length > 0 ? (
              <div className="tape-detail-list">
                {selectedTapeDay.dayLogs.map((r) => {
                  const pName = nameOf(r.pid);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      className="feed-row"
                      onClick={() => onOpenPerson(r.pid)}
                    >
                      <ButtonAvatar name={pName} size="sm" />
                      <div className="feed-main">
                        <span className="feed-title">{pName}</span>
                        <span className="feed-sub">
                          {formatShortDate(r.f, lang)}
                          {r.to !== r.f ? ` – ${formatShortDate(r.to, lang)}` : ''}
                        </span>
                      </div>
                      <span className="feed-right" style={{ color: LEAVE_COLORS[r.t] }}>
                        {tr(lang, r.t)}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="tape-legend">
          <span className="tape-legend-dot" aria-hidden="true" />
          <span>{tr(lang, 'rLeave')}</span>
        </div>
      </section>

      {/* Metrics Strip: 3 Numbers with Coloured Thread Tabs (blue total, red leave, green available) */}
      {N ? (
        <div className="metrics-strip">
          <div className="metric-item m-total">
            <span className="thread-tab" style={{ background: 'var(--cl)' }} aria-hidden="true" />
            <span className="metric-num">{fmtNum(N, lang)}</span>
            <span className="metric-lbl">{totalQualityLabel}</span>
          </div>
          <div className="metric-item m-leave">
            <span className="thread-tab" style={{ background: 'var(--ab)' }} aria-hidden="true" />
            <span
              className="metric-num"
              style={{ color: onLeaveTodayPeopleCount ? 'var(--ab)' : 'var(--tx)' }}
            >
              {fmtNum(onLeaveTodayPeopleCount, lang)}
            </span>
            <span className="metric-lbl">{todayLeaveLabel}</span>
          </div>
          <div className="metric-item m-avail">
            <span className="thread-tab" style={{ background: 'var(--ml)' }} aria-hidden="true" />
            <span className="metric-num" style={{ color: 'var(--ml)' }}>
              {fmtNum(availableToday, lang)}
            </span>
            <span className="metric-lbl">{availableTodayLabel}</span>
          </div>
        </div>
      ) : null}

      {/* Asymmetric 2-Column Workspace Split */}
      <div className="overview-split">
        {/* Left: Operational Today Feed */}
        <div className="ov-col">
          {hasNightData && threeDayNight ? (
            <section className="ov-section">
              <div className="sec-head nd-head">
                <h3>{tr(lang, 'night')}</h3>
                {onOpenNightTab ? (
                  <button type="button" className="sm nd-full-btn" onClick={onOpenNightTab}>
                    {tr(lang, 'viewNightTab')}
                  </button>
                ) : null}
              </div>
              <div className="nd-meta-row">
                <span className="m nd-week-range">
                  {tr(lang, 'weekOf')} {formatShortDate(ws, lang)} –{' '}
                  {formatShortDate(addDays(ws, 6), lang)}
                </span>
                <button
                  type="button"
                  className="sm nd-toggle-btn"
                  onClick={() => setShowAllNightDays((v) => !v)}
                >
                  <span>
                    {showAllNightDays
                      ? tr(lang, 'todayLabel')
                      : `${tr(lang, 'yesterday')} / ${tr(lang, 'tomorrow')}`}
                  </span>
                  {showAllNightDays ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>
              </div>

              {visibleNightRows.map(([lblKey, item]) => (
                <div key={item.d} className="ndb">
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="m" style={{ fontSize: 12.5 }}>
                      <b style={{ color: 'var(--tx)' }}>{tr(lang, lblKey)}</b> ·{' '}
                      {formatShortDate(item.d, lang)}
                      {item.legacyTeam && item.k
                        ? ` · ${teamDisplayName(section, item.k, lang)}`
                        : item.combined
                          ? ` · ${tr(lang, 'bothControllers')}`
                          : ''}
                    </span>
                    {item.status === 'off' ? (
                      <span className="sc dn">{tr(lang, 'noNightOpt')}</span>
                    ) : item.status === 'recorded' ? (
                      <span className="sc dn">{tr(lang, 'recorded')}</span>
                    ) : (
                      <span className="sc">{tr(lang, 'planned')}</span>
                    )}
                  </div>
                  {item.status !== 'off' && item.legacyTeam && item.k && item.pl ? (
                    <NightPairBoxes
                      team={section.teams[item.k]}
                      plan={item.pl}
                      lang={lang}
                      floor={section.floor}
                    />
                  ) : item.status !== 'off' && item.combined ? (
                    <NightCombinedBoxes
                      section={section}
                      plan={item.combined}
                      lang={lang}
                      floor={section.floor}
                    />
                  ) : null}
                </div>
              ))}
            </section>
          ) : null}

          {onLeaveToday.length ? (
            <section className="ov-section">
              <div className="sec-head">
                <h3>{tr(lang, 'kOn')}</h3>
                <span>{fmtNum(onLeaveToday.length, lang)}</span>
              </div>
              <div className="feed-list">
                {onLeaveToday.map((r) => {
                  const pName = nameOf(r.pid);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      className="feed-row"
                      onClick={() => onOpenPerson(r.pid)}
                    >
                      <ButtonAvatar name={pName} size="sm" />
                      <div className="feed-main">
                        <span className="feed-title">{pName}</span>
                        <span className="feed-sub">
                          {formatShortDate(r.f, lang)}
                          {r.to !== r.f ? ` – ${formatShortDate(r.to, lang)}` : ''} ·{' '}
                          {fmtNum(r.d, lang)} {tr(lang, 'days')}
                        </span>
                      </div>
                      <span className="feed-right" style={{ color: LEAVE_COLORS[r.t] }}>
                        {tr(lang, r.t)}
                      </span>
                      <ChevronRight size={14} style={{ color: 'var(--mut)', flex: 'none' }} />
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          {upcomingLeaves.length ? (
            <section className="ov-section">
              <div className="sec-head">
                <h3>{tr(lang, 'upcoming')}</h3>
                <span>{fmtNum(upcomingLeaves.length, lang)}</span>
              </div>
              <div className="feed-list">
                {upcomingLeaves.map((r) => {
                  const pName = nameOf(r.pid);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      className="feed-row"
                      onClick={() => onOpenPerson(r.pid)}
                    >
                      <ButtonAvatar name={pName} size="sm" />
                      <div className="feed-main">
                        <span className="feed-title">{pName}</span>
                        <span className="feed-sub">
                          {formatShortDate(r.f, lang)}
                          {r.to !== r.f ? ` – ${formatShortDate(r.to, lang)}` : ''} ·{' '}
                          {daysUntilText(r.f, lang, today)}
                        </span>
                      </div>
                      <span className="feed-right" style={{ color: LEAVE_COLORS[r.t] }}>
                        {tr(lang, r.t)} · {fmtNum(r.d, lang)}
                      </span>
                      <ChevronRight size={14} style={{ color: 'var(--mut)', flex: 'none' }} />
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          <section className="ov-section">
            <div className="sec-head">
              <h3>{tr(lang, 'notice')}</h3>
              <span>{fmtNum(topNotices.length, lang)}</span>
            </div>
            {topNotices.length ? (
              <div className="notice-stack">
                {topNotices.map((o) => (
                  <div key={o.x.id} className={`nt ${o.x.pin ? 'pin' : ''}`}>
                    <span style={{ whiteSpace: 'pre-line' }}>
                      {o.x.pin ? '📌 ' : ''}
                      {o.x.t}
                    </span>
                    <div className="m">
                      {o.by} · {formatFullDate(o.x.d, lang)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="m">{tr(lang, 'noNotice')}</div>
            )}
          </section>
        </div>

        {/* Right: Insight Switcher Panel */}
        <div className="ov-col">
          <section className="ov-section">
            <div className="ul-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={insightTab === 'trends'}
                className={insightTab === 'trends' ? 'on' : ''}
                onClick={() => setInsightTab('trends')}
              >
                {tr(lang, 'monthly')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={insightTab === 'top'}
                className={insightTab === 'top' ? 'on' : ''}
                onClick={() => setInsightTab('top')}
              >
                {tr(lang, 'top3')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={insightTab === 'org'}
                className={insightTab === 'org' ? 'on' : ''}
                onClick={() => setInsightTab('org')}
              >
                {tr(lang, 'team')}
              </button>
            </div>

            {insightTab === 'trends' ? (
              !N ? (
                <div className="m">{tr(lang, 'empty')}</div>
              ) : (
                <div id="chart">
                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                    <span className="m" style={{ fontSize: 12.5 }}>
                      <b style={{ color: 'var(--tx)' }}>{summaryLabel}</b> · {tr(lang, 'total')}{' '}
                      <b style={{ color: 'var(--tx)' }}>
                        {fmtNum(summaryStats.cl + summaryStats.ml + summaryStats.ab, lang)}
                      </b>
                    </span>
                    <div className="row" style={{ gap: 4 }}>
                      <button
                        type="button"
                        className="sm"
                        aria-label={tr(lang, 'prevYearAria')}
                        onClick={() => {
                          setChartYear((y) => y - 1);
                          setChartMonth(-1);
                        }}
                      >
                        ◀
                      </button>
                      <span
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontWeight: 800,
                          fontVariantNumeric: 'tabular-nums',
                          fontSize: 13,
                          padding: '0 6px',
                        }}
                      >
                        {fmtNum(chartYear, lang)}
                      </span>
                      <button
                        type="button"
                        className="sm"
                        aria-label={tr(lang, 'nextYearAria')}
                        onClick={() => {
                          setChartYear((y) => y + 1);
                          setChartMonth(-1);
                        }}
                      >
                        ▶
                      </button>
                    </div>
                  </div>

                  <QualitySelect
                    id="cf"
                    ariaLabel={tr(lang, 'allQ')}
                    style={{ marginBottom: 8 }}
                    value={chartPersonId}
                    emptyLabel={tr(lang, 'allQ')}
                    lang={lang}
                    onChange={(nextId) => {
                      setChartPersonId(nextId);
                      setChartMonth(-1);
                    }}
                    options={people.map((p) => ({
                      value: p.id,
                      label: p.n,
                      sub: p.c ? `(${p.c})` : undefined,
                      searchText: `${p.c || ''} ${p.m || ''} ${p.m2 || ''} ${p.line || ''}`,
                    }))}
                  />

                  <div className="chips">
                    {(['cl', 'ml', 'ab'] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        className={`chip ${hiddenTypes[k] ? 'off' : ''}`}
                        onClick={() => setHiddenTypes((prev) => ({ ...prev, [k]: !prev[k] }))}
                      >
                        <i style={{ background: LEAVE_COLORS[k] }} />
                        {tr(lang, k)} {fmtNum(summaryStats[k], lang)}
                      </button>
                    ))}
                  </div>

                  <svg
                    viewBox={`0 0 ${W} ${Hh}`}
                    width="100%"
                    shapeRendering="geometricPrecision"
                    textRendering="geometricPrecision"
                    role="img"
                    aria-label={tr(lang, 'monthly')}
                    style={{ marginTop: 8 }}
                  >
                    {[0, 1, 2, 3, 4].map((i) => {
                      const y = T0 + bh - (bh * i) / 4;
                      return (
                        <g key={i}>
                          <line
                            x1={L}
                            x2={W - 4}
                            y1={y}
                            y2={y}
                            stroke={palette.o2}
                            strokeDasharray={i === 0 ? undefined : '3 3'}
                          />
                          <text x={L - 5} y={y + 3} fontSize="9" fill={palette.mut} textAnchor="end">
                            {fmtNum(Math.round((maxVal * i) / 4), lang)}
                          </text>
                        </g>
                      );
                    })}

                    {monthlyStats.map((m, i) => {
                      let y = T0 + bh;
                      const x = L + i * pw + pw * 0.2;
                      const w = pw * 0.6;
                      const monthTotal = activeTypes.reduce((s, k) => s + m[k], 0);
                      const monthShort = new Date(2000, i, 1)
                        .toLocaleDateString(getLocale(lang), { month: 'short' })
                        .slice(0, lang === 'bn' ? 4 : 3);
                      return (
                        <g
                          key={i}
                          style={{ cursor: 'pointer' }}
                          onClick={() => setChartMonth((cur) => (cur === i ? -1 : i))}
                        >
                          <rect
                            x={L + i * pw}
                            y={T0 - 12}
                            width={pw}
                            height={bh + 14}
                            rx="5"
                            fill={chartMonth === i ? palette.o2 : 'transparent'}
                          />
                          {activeTypes.map((k) => {
                            const h = (m[k] / maxVal) * bh;
                            if (h <= 0) return null;
                            y -= h;
                            return (
                              <rect
                                key={k}
                                x={x}
                                y={y}
                                width={w}
                                height={h}
                                fill={LEAVE_COLORS[k]}
                                rx="3"
                              />
                            );
                          })}
                          {monthTotal > 0 ? (
                            <text
                              x={L + i * pw + pw / 2}
                              y={Math.max(11, y - 4)}
                              fontSize="8.5"
                              fontWeight="700"
                              fill={chartMonth === i ? palette.tx : palette.mut}
                              textAnchor="middle"
                            >
                              {fmtNum(monthTotal, lang)}
                            </text>
                          ) : null}
                          <text
                            x={L + i * pw + pw / 2}
                            y={Hh - 7}
                            fontSize="9"
                            fontWeight={chartMonth === i ? '700' : '500'}
                            fill={chartMonth === i ? palette.tx : palette.mut}
                            textAnchor="middle"
                          >
                            {monthShort}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )
            ) : null}

            {insightTab === 'top' ? (
              topRank.length ? (
                <div className="rank-list">
                  {topRank.map((p, idx) => {
                    const total = totalLeaveTaken(p);
                    const pct = Math.max(8, Math.round((total / totalLeaveTaken(topRank[0])) * 100));
                    const barColor =
                      idx === 0 ? 'var(--ab)' : idx === 1 ? 'var(--cl)' : 'var(--ml)';
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className="rank-row"
                        onClick={() => onOpenPerson(p.id)}
                      >
                        <div className="rank-top">
                          <span className="rank-name-wrap">
                            <ButtonAvatar name={p.n} size="sm" />
                            <span className="rank-name">{p.n}</span>
                          </span>
                          <span className="rank-num">
                            {fmtNum(total, lang)} {tr(lang, 'days')}
                          </span>
                        </div>
                        <div className="rank-track">
                          <span
                            className="rank-fill"
                            style={{
                              width: `${pct}%`,
                              background: barColor,
                            }}
                          />
                        </div>
                        <span className="m" style={{ fontSize: 11.5, paddingLeft: 42 }}>
                          {tr(lang, 'cl')} {fmtNum(p.cl, lang)} · {tr(lang, 'ml')} {fmtNum(p.ml, lang)}
                          {p.ab ? ` · ${tr(lang, 'ab')} ${fmtNum(p.ab, lang)}` : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="m">{tr(lang, 'noLeave')}</div>
              )
            ) : null}

            {insightTab === 'org' ? (
              <OrgCard
                data={data}
                section={section}
                mgr={mgr}
                teamList={teamList}
                lang={lang}
                expanded={expandedOrg}
                onToggleExpand={onToggleOrg}
              />
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
