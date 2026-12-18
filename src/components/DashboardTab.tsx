import { useState } from 'react';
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
import { CL_LIMIT, ML_LIMIT } from '../data/initialData';
import { fmtNum, tr } from '../i18n/translations';
import { addDays, formatFullDate, formatShortDate, getLocale, todayStr, weekStart } from '../utils/date';
import {
  computeMonthlyLeaveStats,
  getThreeDayNightStatuses,
  shortName,
  teamDisplayName,
  teamForDate,
  totalLeaveTaken,
} from '../utils/qualityLogic';
import { LEAVE_COLORS, LeaveBar, LeaveEntryCard, NightPairBoxes, PaletteVars, TOP3_GRADIENTS } from './CommonBlocks';
import { OrgCard } from './OrgCard';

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
  onToggleOrg: (id: string) => void;
  onOpenPerson: (id: string) => void;
  onOpenNightTab?: () => void;
}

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
  onToggleOrg,
  onOpenPerson,
  onOpenNightTab,
}: DashboardTabProps) {
  const [chartYear, setChartYear] = useState(() => new Date().getFullYear());
  const [chartMonth, setChartMonth] = useState(-1);
  const [chartPersonId, setChartPersonId] = useState('');
  const [hiddenTypes, setHiddenTypes] = useState<Partial<Record<LeaveType, boolean>>>({});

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
  const topNotices = notices.slice(0, 6);

  // Night duty summary (strictly Yesterday, Today, Tomorrow)
  const A = section.teams.c1.nd;
  const B = section.teams.c2.nd;
  const hasNightData = Boolean(A.order.length || B.order.length || A.log.length || B.log.length);
  const today = todayStr();
  const threeDayNight = hasNightData ? getThreeDayNightStatuses(section, today) : null;
  const ws = weekStart(today, section.rot.wd);
  const weekTeam = teamForDate(section, today);

  // Monthly chart calculations
  const monthlyStats = computeMonthlyLeaveStats(logs, chartYear, chartPersonId);
  const activeTypes = (['cl', 'ml', 'ab'] as const).filter((k) => !hiddenTypes[k]);
  const totalsPerMonth = monthlyStats.map((m) => activeTypes.reduce((s, k) => s + m[k], 0));
  const maxVal = Math.max(5, Math.ceil(Math.max(...totalsPerMonth) / 5) * 5);
  const W = 360;
  const Hh = 190;
  const L = 26;
  const B0 = 24;
  const T0 = 8;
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
  const sumField = (k: LeaveType) => people.reduce((a, p) => a + p[k], 0);
  const top3 = [...people]
    .filter((p) => totalLeaveTaken(p) > 0)
    .sort((a, b) => totalLeaveTaken(b) - totalLeaveTaken(a))
    .slice(0, 3);
  const onLeaveToday = logs.filter((r) => r.f <= today && today <= r.to);
  const upcomingLeaves = logs
    .filter((r) => r.f > today)
    .sort((a, b) => a.f.localeCompare(b.f))
    .slice(0, 8);
  const recentLeaves = [...logs].sort((a, b) => b.f.localeCompare(a.f)).slice(0, 4);

  return (
    <div className="dash-grid">
      <OrgCard
        data={data}
        section={section}
        mgr={mgr}
        teamList={teamList}
        lang={lang}
        expanded={expandedOrg}
        onToggleExpand={onToggleOrg}
      />

      <div className="c">
        <b>{tr(lang, 'notice')}</b>
        {topNotices.length ? (
          topNotices.map((o) => (
            <div key={o.x.id} className={`nt ${o.x.pin ? 'pin' : ''}`}>
              {o.x.pin ? '📌 ' : ''}
              <span style={{ whiteSpace: 'pre-line' }}>{o.x.t}</span>
              <div className="m">
                {o.by} · {formatFullDate(o.x.d, lang)}
              </div>
            </div>
          ))
        ) : (
          <div className="m" style={{ marginTop: 8 }}>
            {tr(lang, 'noNotice')}
          </div>
        )}
      </div>

      {hasNightData && threeDayNight ? (
        <div className="c">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <b>{tr(lang, 'night')}</b>
            {onOpenNightTab ? (
              <button type="button" className="sm" onClick={onOpenNightTab}>
                {tr(lang, 'viewNightTab')}
              </button>
            ) : null}
          </div>
          <div className="m" style={{ margin: '6px 0 2px' }}>
            {tr(lang, 'weekOf')} {formatShortDate(ws, lang)} – {formatShortDate(addDays(ws, 6), lang)}{' '}
            · <b style={{ color: 'var(--tx)' }}>{teamDisplayName(section, weekTeam, lang)}</b>
          </div>

          {(
            [
              ['yesterday', threeDayNight[0]],
              ['todayLabel', threeDayNight[1]],
              ['tomorrow', threeDayNight[2]],
            ] as const
          ).map(([lblKey, item]) => (
            <div key={item.d} className="ndb">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="m">
                  <b style={{ color: 'var(--tx)' }}>{tr(lang, lblKey)}</b> ·{' '}
                  {formatShortDate(item.d, lang)}
                  {item.k ? ` · ${teamDisplayName(section, item.k, lang)}` : ''}
                </span>
                {item.status === 'off' ? (
                  <span className="sc dn">✔ {tr(lang, 'noNightOpt')}</span>
                ) : item.status === 'recorded' ? (
                  <span className="sc dn">✔ {tr(lang, 'recorded')}</span>
                ) : (
                  <span className="sc">{tr(lang, 'planned')}</span>
                )}
              </div>
              {item.status !== 'off' && item.k && item.pl ? (
                <NightPairBoxes
                  team={section.teams[item.k]}
                  plan={item.pl}
                  lang={lang}
                  floor={section.floor}
                />
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {!N ? (
        <div className="c m dash-span-all">{tr(lang, 'empty')}</div>
      ) : (
        <>
          <div className="c" id="chart">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <b>{tr(lang, 'monthly')}</b>
              <div className="row">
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
                <b>{fmtNum(chartYear, lang)}</b>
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

            <select
              id="cf"
              aria-label={tr(lang, 'allQ')}
              style={{ marginTop: 8 }}
              value={chartPersonId}
              onChange={(e) => {
                setChartPersonId(e.target.value);
                setChartMonth(-1);
              }}
            >
              <option value="">{tr(lang, 'allQ')}</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.n}
                </option>
              ))}
            </select>

            <div className="chips">
              {(['cl', 'ml', 'ab'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`chip ${hiddenTypes[k] ? 'off' : ''}`}
                  onClick={() => setHiddenTypes((prev) => ({ ...prev, [k]: !prev[k] }))}
                >
                  <i style={{ background: LEAVE_COLORS[k] }} />
                  {tr(lang, k)}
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
            >
              {[0, 1, 2, 3, 4].map((i) => {
                const y = T0 + bh - (bh * i) / 4;
                return (
                  <g key={i}>
                    <line x1={L} x2={W - 4} y1={y} y2={y} stroke={palette.o2} />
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
                      y={T0}
                      width={pw}
                      height={bh}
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
                          rx="1.5"
                        />
                      );
                    })}
                    <text
                      x={L + i * pw + pw / 2}
                      y={Hh - 8}
                      fontSize="9"
                      fill={chartMonth === i ? palette.tx : palette.mut}
                      textAnchor="middle"
                    >
                      {monthShort}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="m" style={{ marginTop: 4 }}>
              <b style={{ color: 'var(--tx)' }}>{summaryLabel}</b> —{' '}
              {(['cl', 'ml', 'ab'] as const).map((k, idx) => (
                <span key={k}>
                  {idx > 0 ? ' · ' : ''}
                  {tr(lang, k)} <b style={{ color: LEAVE_COLORS[k] }}>{fmtNum(summaryStats[k], lang)}</b>
                </span>
              ))}{' '}
              · {tr(lang, 'total')}{' '}
              <b style={{ color: 'var(--tx)' }}>
                {fmtNum(summaryStats.cl + summaryStats.ml + summaryStats.ab, lang)}
              </b>
            </div>
          </div>

          <div className="c">
            <b>{tr(lang, 'top3')}</b>
            {top3.length ? (
              <>
                <div className="t3">
                  {top3.map((p, i) => (
                    <button
                      key={p.id}
                      type="button"
                      className="tb"
                      onClick={() => onOpenPerson(p.id)}
                      aria-label={p.n}
                    >
                      <b>{fmtNum(totalLeaveTaken(p), lang)}</b>
                      <i
                        style={{
                          height: `${Math.max(16, (totalLeaveTaken(p) / totalLeaveTaken(top3[0])) * 140)}px`,
                          background: TOP3_GRADIENTS[i],
                        }}
                      />
                    </button>
                  ))}
                </div>
                <div className="tl">
                  {top3.map((p, i) => (
                    <div key={p.id}>
                      <b>
                        {fmtNum(i + 1, lang)}. {p.n}
                      </b>
                      {tr(lang, 'cl')} {fmtNum(p.cl, lang)} · {tr(lang, 'ml')} {fmtNum(p.ml, lang)}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="m" style={{ marginTop: 8 }}>
                {tr(lang, 'noLeave')}
              </div>
            )}
          </div>

          <div className="c">
            <b>{tr(lang, 'util')}</b>
            <LeaveBar
              label={tr(lang, 'cl')}
              used={sumField('cl')}
              max={N * CL_LIMIT}
              type="cl"
              lang={lang}
            />
            <LeaveBar
              label={tr(lang, 'ml')}
              used={sumField('ml')}
              max={N * ML_LIMIT}
              type="ml"
              lang={lang}
            />
          </div>

          {onLeaveToday.length ? (
            <div className="c">
              <b>{tr(lang, 'kOn')}</b>
              {onLeaveToday.map((r) => (
                <LeaveEntryCard key={r.id} log={r} personName={nameOf(r.pid)} lang={lang} />
              ))}
            </div>
          ) : null}

          {upcomingLeaves.length ? (
            <div className="c">
              <b>{tr(lang, 'upcoming')}</b>
              {upcomingLeaves.map((r) => (
                <LeaveEntryCard key={r.id} log={r} personName={nameOf(r.pid)} lang={lang} />
              ))}
            </div>
          ) : null}

          {recentLeaves.length ? (
            <div className="c">
              <b>{tr(lang, 'recent')}</b>
              {recentLeaves.map((r) => (
                <LeaveEntryCard key={r.id} log={r} personName={nameOf(r.pid)} lang={lang} />
              ))}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
