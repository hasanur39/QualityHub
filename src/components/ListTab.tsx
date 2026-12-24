import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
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
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return people;
    return people.filter((p) => {
      const name = (p.n || '').toLowerCase();
      const card = (p.c || '').toLowerCase();
      const mob = `${p.m || ''} ${p.m2 || ''}`.toLowerCase();
      const desig = (p.ds || '').toLowerCase();
      const line = p.line > 0 ? String(p.line) : '';
      return name.includes(q) || card.includes(q) || mob.includes(q) || desig.includes(q) || line === q;
    });
  }, [people, query]);

  if (!people.length) {
    return <div className="c m">{tr(lang, 'empty')}</div>;
  }

  return (
    <div className="c" style={{ overflowX: 'auto' }}>
      <div className="list-toolbar">
        <div className="list-search-wrap">
          <Search size={15} className="list-search-ico" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr(lang, 'search')}
            aria-label={tr(lang, 'search')}
          />
        </div>
        <span className="m" style={{ fontSize: 12 }}>
          {fmtNum(filtered.length, lang)} / {fmtNum(people.length, lang)} · {tr(lang, 'cl')} /{' '}
          {tr(lang, 'ml')} = {tr(lang, 'left')}
        </span>
      </div>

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
          {filtered.map((p) => {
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

      {!filtered.length ? (
        <div className="m" style={{ padding: '18px 0', textAlign: 'center' }}>
          {tr(lang, 'empty')}
        </div>
      ) : null}
    </div>
  );
}
