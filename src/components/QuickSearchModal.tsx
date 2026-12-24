import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import type { Lang, Person, Section } from '../types';
import { CL_LIMIT, ML_LIMIT } from '../data/initialData';
import { fmtNum, tr } from '../i18n/translations';
import { formatPersonAssignment } from '../utils/qualityLogic';
import { ButtonAvatar } from './CommonBlocks';

interface QuickSearchModalProps {
  open: boolean;
  people: Person[];
  section?: Section;
  lang: Lang;
  onClose: () => void;
  onSelectPerson: (personId: string) => void;
}

export function QuickSearchModal({
  open,
  people,
  section,
  lang,
  onClose,
  onSelectPerson,
}: QuickSearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return people.slice(0, 8);
    return people
      .filter((p) => {
        const name = (p.n || '').toLowerCase();
        const card = (p.c || '').toLowerCase();
        const mob = `${p.m || ''} ${p.m2 || ''}`.toLowerCase();
        const desig = (p.ds || '').toLowerCase();
        const line = p.line > 0 ? String(p.line) : '';
        return name.includes(q) || card.includes(q) || mob.includes(q) || desig.includes(q) || line === q;
      })
      .slice(0, 14);
  }, [people, query]);

  if (!open) return null;

  return (
    <div
      className="spotlight-bk"
      role="dialog"
      aria-modal="true"
      aria-label={tr(lang, 'search')}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="spotlight-box">
        <div className="spotlight-input-row">
          <Search size={17} className="spotlight-ico" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            className="spotlight-input"
            placeholder={tr(lang, 'search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="button"
            className="icon-ghost"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div className="spotlight-list">
          {matches.length ? (
            matches.map((p) => {
              const assign = formatPersonAssignment(
                p,
                section && p.tm ? section.teams[p.tm] : undefined,
                lang,
              );
              const clLeft = Math.max(0, CL_LIMIT - p.cl);
              const mlLeft = Math.max(0, ML_LIMIT - p.ml);
              return (
                <button
                  key={p.id}
                  type="button"
                  className="spotlight-row"
                  onClick={() => {
                    onSelectPerson(p.id);
                    onClose();
                  }}
                >
                  <ButtonAvatar name={p.n} size="sm" />
                  <span className="spot-meta">
                    <span className="spot-name">{p.n}</span>
                    <span className="spot-sub">
                      {p.c ? `#${p.c}` : ''}
                      {p.c && assign ? ' · ' : ''}
                      {assign || p.ds || ''}
                    </span>
                  </span>
                  <span className="spot-nums">
                    {tr(lang, 'cl')} {fmtNum(clLeft, lang)} · {tr(lang, 'ml')} {fmtNum(mlLeft, lang)}
                  </span>
                  <ArrowUpRight size={14} className="spot-arrow" aria-hidden="true" />
                </button>
              );
            })
          ) : (
            <div className="spotlight-empty">{tr(lang, 'empty')}</div>
          )}
        </div>
      </div>
    </div>
  );
}
