import { ChevronDown, ChevronUp } from 'lucide-react';
import type { Lang, ManagerProfile, ProfileBase, QualityHubData, Section, TeamKey } from '../types';
import { TEAM_KEYS } from '../data/initialData';
import { fmtNum, tr } from '../i18n/translations';
import { floorTitle } from '../utils/qualityLogic';
import { ButtonAvatar, DetailRows } from './CommonBlocks';

interface OrgCardProps {
  data: QualityHubData;
  section: Section;
  mgr: ManagerProfile;
  teamList: TeamKey[];
  lang: Lang;
  expanded: Record<string, boolean>;
  onToggleExpand: (id: string) => void;
}

export function OrgCard({
  data,
  section,
  mgr,
  teamList,
  lang,
  expanded,
  onToggleExpand,
}: OrgCardProps) {
  const fl = section.floor;
  const countSec = (s: Section) =>
    TEAM_KEYS.reduce((b, k) => b + s.teams[k].people.length, 0);
  const floorQualityCount = data.sections
    .filter((s) => s.floor === fl)
    .reduce((a, s) => a + countSec(s), 0);
  const allQualityCount = data.sections.reduce((a, s) => a + countSec(s), 0);

  const renderRow = (id: string, o: ProfileBase, sub: string, cnt: number) => (
    <button
      key={id}
      type="button"
      className="or"
      aria-expanded={Boolean(expanded[id])}
      onClick={() => onToggleExpand(id)}
    >
      <ButtonAvatar name={o.n} size="sm" />
      <span className="ot">
        <b>{o.n || '—'}</b>
        <small>{sub}</small>
      </span>
      <span className="bg">
        <b>{fmtNum(cnt, lang)}</b>
        <small>{tr(lang, 'under')}</small>
      </span>
      <span className="chev" aria-hidden="true">
        {expanded[id] ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </span>
    </button>
  );

  const controllers = teamList
    .filter((k) => section.teams[k].ctrl.n || section.teams[k].people.length)
    .map((k) => {
      const c = section.teams[k].ctrl;
      const sub =
        tr(lang, 'controller') +
        (section.layout
          ? ' · ' + tr(lang, 'line') + ' ' + section.teams[k].lines.map((l) => fmtNum(l, lang)).join(', ')
          : '');
      return (
        <div key={k}>
          {renderRow(k, c, sub, section.teams[k].people.length)}
          {expanded[k] ? (
            <DetailRows profile={c} lang={lang} extra={[[tr(lang, 'card'), c.c]]} />
          ) : null}
        </div>
      );
    });

  const hasContent = Boolean(data.qm.n || mgr.n || controllers.length);
  if (!hasContent) return null;

  return (
    <div className="c org">
      {data.qm.n ? (
        <>
          {renderRow('qm', data.qm, tr(lang, 'qm'), allQualityCount)}
          {expanded.qm ? (
            <DetailRows profile={data.qm} lang={lang} extra={[[tr(lang, 'card'), data.qm.c]]} />
          ) : null}
        </>
      ) : null}

      {mgr.n ? (
        <>
          {renderRow(
            'mgr',
            mgr,
            tr(lang, 'mgr') + ' · ' + floorTitle(fl, lang),
            floorQualityCount,
          )}
          {expanded.mgr ? (
            <>
              <DetailRows profile={mgr} lang={lang} extra={[[tr(lang, 'card'), mgr.c]]} />
              <div className="subo">{controllers}</div>
            </>
          ) : null}
        </>
      ) : (
        controllers
      )}
    </div>
  );
}
