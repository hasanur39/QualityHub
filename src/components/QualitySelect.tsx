import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import type { Lang } from '../types';
import { tr } from '../i18n/translations';

export interface QualitySelectOption {
  value: string;
  label: string;
  /** Secondary hint displayed neatly to the right or below the name (e.g. card #, line, leave/rest flag). */
  sub?: string;
  /** Extra searchable text (e.g. card number, mobile number, line number). */
  searchText?: string;
}

interface QualitySelectProps {
  id?: string;
  ariaLabel: string;
  value: string;
  onChange: (value: string) => void;
  options: QualitySelectOption[];
  emptyLabel: string;
  lang: Lang;
  className?: string;
  style?: React.CSSProperties;
}

export function QualitySelect({
  id,
  ariaLabel,
  value,
  onChange,
  options,
  emptyLabel,
  lang,
  className,
  style,
}: QualitySelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => {
      const hay = `${o.label} ${o.sub || ''} ${o.searchText || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      searchRef.current?.focus();
    }, 10);

    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    setOpen((prev) => {
      if (prev) return false;
      setQuery('');
      return true;
    });
  };

  const handlePick = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    setQuery('');
  };

  const triggerText = selected
    ? `${selected.label}${selected.sub ? ` ${selected.sub}` : ''}`
    : emptyLabel;

  return (
    <div
      ref={rootRef}
      className={`qsel${open ? ' is-open' : ''}${className ? ` ${className}` : ''}`}
      style={style}
    >
      <button
        id={id}
        type="button"
        className="qsel-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={handleToggle}
      >
        <span className={`qsel-label${selected ? '' : ' is-empty'}`}>{triggerText}</span>
        <ChevronDown size={16} strokeWidth={2.2} className="qsel-chev" aria-hidden="true" />
      </button>

      {open ? (
        <div className="qsel-menu" role="listbox" aria-label={ariaLabel}>
          <div className="qsel-search-wrap">
            <Search size={14} strokeWidth={2.2} className="qsel-search-ico" aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              className="qsel-search"
              value={query}
              placeholder={tr(lang, 'search')}
              aria-label={tr(lang, 'search')}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (filtered.length > 0) {
                    handlePick(filtered[0].value);
                  } else if (!query.trim()) {
                    handlePick('');
                  }
                }
              }}
            />
            {query ? (
              <button
                type="button"
                className="qsel-clear"
                aria-label={tr(lang, 'cancel')}
                onClick={() => {
                  setQuery('');
                  searchRef.current?.focus();
                }}
              >
                <X size={13} strokeWidth={2.4} aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="qsel-list">
            {!query.trim() ? (
              <button
                type="button"
                role="option"
                aria-selected={!value}
                className={`qsel-opt qsel-opt-empty${!value ? ' on' : ''}`}
                onClick={() => handlePick('')}
              >
                <span className="qsel-opt-main">
                  <span className="qsel-opt-lbl">{emptyLabel}</span>
                </span>
                {!value ? <Check size={14} strokeWidth={2.6} aria-hidden="true" /> : null}
              </button>
            ) : null}

            {filtered.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`qsel-opt${isSelected ? ' on' : ''}`}
                  onClick={() => handlePick(opt.value)}
                >
                  <span className="qsel-opt-main">
                    <span className="qsel-opt-lbl">{opt.label}</span>
                    {opt.sub ? <span className="qsel-opt-sub">{opt.sub}</span> : null}
                  </span>
                  {isSelected ? <Check size={14} strokeWidth={2.6} aria-hidden="true" /> : null}
                </button>
              );
            })}

            {filtered.length === 0 ? (
              <div className="qsel-none">{tr(lang, 'none')}</div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
