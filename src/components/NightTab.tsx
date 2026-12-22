import type { Lang, Section, TeamKey } from '../types';
import { TEAM_KEYS } from '../data/initialData';
import { fmtNum, tr, WEEKDAYS_SHORT } from '../i18n/translations';
import { formatFullDate, formatShortDate, todayStr } from '../utils/date';
import {
  CombinedNightPlan,
  detectLegacySingleTeamNight,
  generateCombinedNightSequence,
  getOwedMakeupList,
  isNightEligiblePerson,
  planCombinedNightDuty,
  planNightDuty,
  shortName,
  teamDisplayName,
} from '../utils/qualityLogic';
import { NightCombinedBoxes, NightPairBoxes } from './CommonBlocks';

interface NightTabProps {
  section: Section;
  teamList: TeamKey[];
  lang: Lang;
  onOpenPerson: (id: string) => void;
  onManageInControl: (teamKey: TeamKey) => void;
}

export function NightTab({
  section,
  teamList,
  lang,
  onOpenPerson,
  onManageInControl,
}: NightTabProps) {
  const today = todayStr();
  const wl = WEEKDAYS_SHORT[lang];
  const upcomingSeq = generateCombinedNightSequence(section, today, 18);

  // Merge recorded night log dates across both controller teams
  const allDates = [
    ...new Set([
      ...section.teams.c1.nd.log.map((r) => r.d),
      ...section.teams.c2.nd.log.map((r) => r.d),
    ]),
  ]
    .sort()
    .reverse()
    .slice(0, 14);

  const recordsByTeam = {
    c1: section.teams.c1.nd.log,
    c2: section.teams.c2.nd.log,
  };

  const recordedEntries: Array<{
    d: string;
    legacyTeam: TeamKey | null;
    pl?: ReturnType<typeof planNightDuty>;
    slots: CombinedNightPlan;
    allCancelled: boolean;
  }> = allDates.map((d) => {
    const legacyTeam = detectLegacySingleTeamNight(recordsByTeam, d);
    const slots = planCombinedNightDuty(section, recordsByTeam, d);
    if (legacyTeam) {
      const T = section.teams[legacyTeam];
      const pl = planNightDuty(T, T.nd.log, d);
      const allCancelled =
        T.lines.length > 0 &&
        T.lines.every((ln) => Boolean(pl[ln]?.rec) && (!pl[ln]?.p || pl[ln]?.w === 'off'));
      return { d, legacyTeam, pl, slots, allCancelled };
    }
    const allCancelled = TEAM_KEYS.every(
      (k) => Boolean(slots[k].rec) && (!slots[k].p || slots[k].w === 'off'),
    );
    return { d, legacyTeam: null, slots, allCancelled };
  });

  const activeDays = wl.filter((_, i) => Boolean(section.rot.days[i]));

  return (
    <>
      <div className="c">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <b>{tr(lang, 'night')}</b>
          <button
            type="button"
            className="sm"
            onClick={() => onManageInControl(teamList[0] || 'c1')}
          >
            🔒 {tr(lang, 'manageNightCtrl')}
          </button>
        </div>

        <div className="m" style={{ marginTop: 8 }}>
          <b style={{ color: 'var(--tx)' }}>{tr(lang, 'nightRuleSummary')}</b>
        </div>

        <div className="pair" style={{ marginTop: 8 }}>
          {TEAM_KEYS.map((k) => {
            const team = section.teams[k];
            const linesStr = team.lines.map((l) => fmtNum(l, lang)).join('/');
            return (
              <div key={k} className="pbx">
                <small>
                  {tr(lang, 'linesPoolLabel')} {linesStr}
                </small>
                <b>{team.ctrl.n ? shortName(team.ctrl.n) : `${tr(lang, 'controller')} ${fmtNum(k === 'c1' ? 1 : 2, lang)}`}</b>
              </div>
            );
          })}
        </div>

        <div className="m" style={{ marginTop: 8 }}>
          {tr(lang, 'nightDays')}:{' '}
          <b style={{ color: 'var(--tx)' }}>
            {activeDays.length ? activeDays.join(' · ') : '—'}
          </b>
        </div>
      </div>

      <div className="c">
        <b>{tr(lang, 'planNext')}</b>
        {!upcomingSeq.length ? (
          <div className="m" style={{ marginTop: 8 }}>
            {tr(lang, 'noDuty')}
          </div>
        ) : (
          <div className="night-seq-grid">
            {upcomingSeq.map((e) => {
              const isLegacy = Boolean(e.legacyTeam && e.pl);
              return (
                <div key={e.d} className="ndb">
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="m">
                      <b style={{ color: 'var(--tx)' }}>{formatFullDate(e.d, lang)}</b> ·{' '}
                      {e.legacyTeam
                        ? teamDisplayName(section, e.legacyTeam, lang)
                        : tr(lang, 'bothControllers')}
                    </span>
                    {e.status === 'off' ? (
                      <span className="sc dn">✔ {tr(lang, 'noNightOpt')}</span>
                    ) : e.status === 'recorded' ? (
                      <span className="sc dn">✔ {tr(lang, 'recorded')}</span>
                    ) : (
                      <span className="sc">{tr(lang, 'planned')}</span>
                    )}
                  </div>
                  {e.status !== 'off' ? (
                    isLegacy && e.legacyTeam && e.pl ? (
                      <NightPairBoxes
                        team={section.teams[e.legacyTeam]}
                        plan={e.pl}
                        lang={lang}
                        floor={section.floor}
                      />
                    ) : (
                      <NightCombinedBoxes
                        section={section}
                        plan={e.slots}
                        lang={lang}
                        floor={section.floor}
                      />
                    )
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="night-serial-grid">
        {teamList.map((k) => {
          const team = section.teams[k];
          const owed = getOwedMakeupList(team);
          const serialIds = team.nd.order.filter((pid) => {
            const p = team.people.find((q) => q.id === pid);
            return Boolean(p && isNightEligiblePerson(p));
          });
          return (
            <div key={`serial_${k}`} className="c">
              <b>
                {tr(lang, 'serial')} — {teamDisplayName(section, k, lang)}
              </b>
              {owed.length ? (
                <div className="nt" style={{ marginTop: 8 }}>
                  <b>{tr(lang, 'makeup')}</b>
                  <div className="m" style={{ marginTop: 4 }}>
                    {owed.map((o, idx) => (
                      <span key={o.p.id}>
                        {idx > 0 ? ', ' : ''}
                        <b style={{ color: 'var(--tx)' }}>{shortName(o.p.n)}</b> ({tr(lang, 'missed')}{' '}
                        {o.miss.map((d) => formatShortDate(d, lang)).join(', ')})
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
              <div style={{ marginTop: 8 }}>
                {!serialIds.length ? (
                  <div className="m">{tr(lang, 'serEmpty')}</div>
                ) : (
                  serialIds.map((pid, idx) => {
                    const p = team.people.find((q) => q.id === pid);
                    if (!p) return null;
                    return (
                      <div
                        key={pid}
                        className="srow"
                        style={{ cursor: 'pointer' }}
                        onClick={() => onOpenPerson(p.id)}
                      >
                        <span className="m" style={{ width: 22 }}>
                          {fmtNum(idx + 1, lang)}
                        </span>
                        <div className="nm">
                          <b>{p.n}</b>
                          <div className="m">
                            {p.line > 0 ? `${tr(lang, 'line')} ${fmtNum(p.line, lang)}` : tr(lang, 'noLine')}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="c">
        <b>{tr(lang, 'nightHistoryTitle')}</b>
        {!recordedEntries.length ? (
          <div className="m" style={{ marginTop: 8 }}>
            {tr(lang, 'noDuty')}
          </div>
        ) : (
          <div className="night-seq-grid">
            {recordedEntries.map((e) => (
              <div key={`hist_${e.d}`} className="ndb">
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="m">
                    <b style={{ color: 'var(--tx)' }}>{formatFullDate(e.d, lang)}</b> ·{' '}
                    {e.legacyTeam
                      ? teamDisplayName(section, e.legacyTeam, lang)
                      : tr(lang, 'bothControllers')}
                  </span>
                  {e.allCancelled ? (
                    <span className="sc dn">✔ {tr(lang, 'noNightOpt')}</span>
                  ) : (
                    <span className="sc dn">✔ {tr(lang, 'recorded')}</span>
                  )}
                </div>
                {!e.allCancelled ? (
                  e.legacyTeam && e.pl ? (
                    <NightPairBoxes
                      team={section.teams[e.legacyTeam]}
                      plan={e.pl}
                      lang={lang}
                      floor={section.floor}
                    />
                  ) : (
                    <NightCombinedBoxes
                      section={section}
                      plan={e.slots}
                      lang={lang}
                      floor={section.floor}
                    />
                  )
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
