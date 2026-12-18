import type { Lang, Section, TeamKey } from '../types';
import { fmtNum, tr } from '../i18n/translations';
import { addDays, formatFullDate, formatShortDate, todayStr, weekStart } from '../utils/date';
import {
  generateNightSequence,
  getOwedMakeupList,
  planNightDuty,
  shortName,
  teamDisplayName,
  teamForDate,
} from '../utils/qualityLogic';
import { NightPairBoxes } from './CommonBlocks';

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
  const wsToday = weekStart(today, section.rot.wd);
  const weekTeam = teamForDate(section, today);

  const upcomingSeq = generateNightSequence(section, today, 18).filter((e) =>
    teamList.includes(e.k),
  );

  // Recent recorded night log dates across visible teams
  const recordedEntries: Array<{ d: string; k: TeamKey; pl: ReturnType<typeof planNightDuty> }> = [];
  const seenKeys = new Set<string>();
  teamList.forEach((k) => {
    const T = section.teams[k];
    const uniqueDates = [...new Set(T.nd.log.map((r) => r.d))].sort().reverse().slice(0, 14);
    uniqueDates.forEach((d) => {
      const key = `${k}:${d}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      recordedEntries.push({
        d,
        k,
        pl: planNightDuty(T, T.nd.log, d),
      });
    });
  });
  recordedEntries.sort((a, b) => b.d.localeCompare(a.d));

  return (
    <>
      <div className="c">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <b>{tr(lang, 'night')}</b>
          <button
            type="button"
            className="sm"
            onClick={() => onManageInControl(teamList[0] || weekTeam)}
          >
            🔒 {tr(lang, 'manageNightCtrl')}
          </button>
        </div>

        <div className="m" style={{ marginTop: 6 }}>
          {tr(lang, 'thisWeekTeam')}:{' '}
          <b style={{ color: 'var(--tx)' }}>{teamDisplayName(section, weekTeam, lang)}</b> (
          {formatShortDate(wsToday, lang)} – {formatShortDate(addDays(wsToday, 6), lang)})
        </div>

        <div style={{ marginTop: 8 }}>
          <div className="m">{tr(lang, 'nextWeeks')}</div>
          {[0, 1, 2, 3].map((i) => {
            const s = addDays(wsToday, 7 * i);
            return (
              <div key={i} className="m">
                {formatShortDate(s, lang)} – {formatShortDate(addDays(s, 6), lang)} ·{' '}
                <b style={{ color: 'var(--tx)' }}>
                  {teamDisplayName(section, teamForDate(section, s), lang)}
                </b>
              </div>
            );
          })}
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
            const team = section.teams[e.k];
            const allCancelled =
              team.lines.length > 0 && team.lines.every((ln) => e.pl[ln]?.rec && !e.pl[ln]?.p);
            const allRecorded =
              team.lines.length > 0 && team.lines.every((ln) => Boolean(e.pl[ln]?.rec));
            return (
              <div key={`${e.k}_${e.d}`} className="ndb">
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="m">
                    <b style={{ color: 'var(--tx)' }}>{formatFullDate(e.d, lang)}</b> ·{' '}
                    {teamDisplayName(section, e.k, lang)}
                  </span>
                  {allCancelled ? (
                    <span className="sc dn">✔ {tr(lang, 'noNightOpt')}</span>
                  ) : allRecorded ? (
                    <span className="sc dn">✔ {tr(lang, 'recorded')}</span>
                  ) : (
                    <span className="sc">{tr(lang, 'planned')}</span>
                  )}
                </div>
                {!allCancelled ? (
                  <NightPairBoxes team={team} plan={e.pl} lang={lang} floor={section.floor} />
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
              {!team.nd.order.length ? (
                <div className="m">{tr(lang, 'serEmpty')}</div>
              ) : (
                team.nd.order.map((pid, idx) => {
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
            {recordedEntries.slice(0, 14).map((e) => {
            const team = section.teams[e.k];
            const allCancelled =
              team.lines.length > 0 && team.lines.every((ln) => e.pl[ln]?.rec && !e.pl[ln]?.p);
            return (
              <div key={`hist_${e.k}_${e.d}`} className="ndb">
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="m">
                    <b style={{ color: 'var(--tx)' }}>{formatFullDate(e.d, lang)}</b> ·{' '}
                    {teamDisplayName(section, e.k, lang)}
                  </span>
                  {allCancelled ? (
                    <span className="sc dn">✔ {tr(lang, 'noNightOpt')}</span>
                  ) : (
                    <span className="sc dn">✔ {tr(lang, 'recorded')}</span>
                  )}
                </div>
                {!allCancelled ? (
                  <NightPairBoxes team={team} plan={e.pl} lang={lang} floor={section.floor} />
                ) : null}
              </div>
            );
          })}
          </div>
        )}
      </div>
    </>
  );
}
