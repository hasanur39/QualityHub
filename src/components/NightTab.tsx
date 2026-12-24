import type { Lang, Section, TeamKey } from '../types';
import { TEAM_KEYS } from '../data/initialData';
import { fmtNum, tr, WEEKDAYS_SHORT } from '../i18n/translations';
import { formatShortDate } from '../utils/date';
import {
  getOwedMakeupList,
  isNightEligiblePerson,
  shortName,
  teamDisplayName,
} from '../utils/qualityLogic';
import { NightLogCalendar } from './NightLogCalendar';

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
  const wl = WEEKDAYS_SHORT[lang];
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

      <NightLogCalendar
        section={section}
        lang={lang}
        title={tr(lang, 'planNext')}
        variant="plan"
        mode="view"
      />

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

      <NightLogCalendar
        section={section}
        lang={lang}
        title={tr(lang, 'nightHistoryTitle')}
        mode="view"
      />
    </>
  );
}
