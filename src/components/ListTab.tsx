import type { Lang, Person, Section } from '../types';
import { CL_LIMIT, ML_LIMIT } from '../data/initialData';
import { fmtNum, tr } from '../i18n/translations';
import { formatPersonAssignment } from '../utils/qualityLogic';

interface ListTabProps {
  section?: Section;
  people: Person[];
  lang: Lang;
  onOpenPerson: (id: string) => void;
}

export function ListTab({ section, people, lang, onOpenPerson }: ListTabProps) {
  if (!people.length) {
    return <div className="c m">{tr(lang, 'empty')}</div>;
  }

  return (
    <div className="c" style={{ overflowX: 'auto' }}>
      <table>
        <thead>
          <tr>
            <th>{tr(lang, 'name')}</th>
            <th>{tr(lang, 'card')}</th>
            <th>{tr(lang, 'cl')}</th>
            <th>{tr(lang, 'ml')}</th>
            <th>{tr(lang, 'ab')}</th>
          </tr>
        </thead>
        <tbody>
          {people.map((p) => {
            const assignText = formatPersonAssignment(
              p,
              section && p.tm ? section.teams[p.tm] : undefined,
              lang,
            );
            return (
              <tr
                key={p.id}
                data-open={p.id}
                tabIndex={0}
                onClick={() => onOpenPerson(p.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenPerson(p.id);
                  }
                }}
              >
                <td>
                  {p.n}
                  {assignText ? <div className="m">{assignText}</div> : null}
                </td>
                <td>{p.c}</td>
                <td>{fmtNum(Math.max(0, CL_LIMIT - p.cl), lang)}</td>
                <td>{fmtNum(Math.max(0, ML_LIMIT - p.ml), lang)}</td>
                <td>{fmtNum(p.ab, lang)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="m">
        {tr(lang, 'cl')} / {tr(lang, 'ml')} = {tr(lang, 'left')}
      </div>
    </div>
  );
}
