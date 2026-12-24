import { useEffect, useState } from 'react';
import type { Lang, ProfileBase } from '../../types';
import { tr } from '../../i18n/translations';
import { DmyDateInput } from '../DmyDateInput';

export const PROFILE_FIELDS_BEFORE_MOBILE: ReadonlyArray<[keyof Omit<ProfileBase, 'pin' | 'j' | 'encEmail'>, 'name' | 'card']> = [
  ['n', 'name'],
  ['c', 'card'],
];

export const PROFILE_FIELDS_AFTER_MOBILE: ReadonlyArray<[keyof Omit<ProfileBase, 'pin' | 'j' | 'encEmail'>, 'desig' | 'dept' | 'loc']> = [
  ['ds', 'desig'],
  ['dp', 'dept'],
  ['l', 'loc'],
];

interface ProfileFormFieldsProps {
  idPrefix: string;
  value: ProfileBase;
  lang: Lang;
  designationSuggestions?: string[];
  onChange: (next: ProfileBase) => void;
}

export function ProfileFormFields({
  idPrefix,
  value,
  lang,
  designationSuggestions = [],
  onChange,
}: ProfileFormFieldsProps) {
  const [showM2, setShowM2] = useState(Boolean(value.m2));

  useEffect(() => {
    if (value.m2) {
      setShowM2(true);
    } else if (!value.n && !value.c && !value.m) {
      setShowM2(false);
    }
  }, [value.m2, value.n, value.c, value.m]);

  const dsListId = `${idPrefix}ds-list`;

  return (
    <>
      {PROFILE_FIELDS_BEFORE_MOBILE.map(([key, labelKey]) => (
        <input
          key={key}
          id={`${idPrefix}${key}`}
          aria-label={tr(lang, labelKey)}
          placeholder={tr(lang, labelKey)}
          value={value[key] || ''}
          onChange={(e) => onChange({ ...value, [key]: e.target.value })}
        />
      ))}

      <div className="mob-row">
        <input
          id={`${idPrefix}m`}
          aria-label={tr(lang, 'mobile')}
          placeholder={tr(lang, 'mobile')}
          value={value.m || ''}
          onChange={(e) => onChange({ ...value, m: e.target.value })}
        />
        {!showM2 ? (
          <button
            type="button"
            className="sm mob-plus"
            aria-label={tr(lang, 'addMobile2')}
            title={tr(lang, 'addMobile2')}
            onClick={() => setShowM2(true)}
          >
            +
          </button>
        ) : null}
      </div>

      {showM2 ? (
        <div className="mob-row">
          <input
            id={`${idPrefix}m2`}
            aria-label={tr(lang, 'mobile2')}
            placeholder={tr(lang, 'mobile2')}
            value={value.m2 || ''}
            onChange={(e) => onChange({ ...value, m2: e.target.value })}
          />
          <button
            type="button"
            className="sm d mob-plus"
            aria-label={tr(lang, 'removeMobile2')}
            title={tr(lang, 'removeMobile2')}
            onClick={() => {
              onChange({ ...value, m2: '' });
              setShowM2(false);
            }}
          >
            ×
          </button>
        </div>
      ) : null}

      {PROFILE_FIELDS_AFTER_MOBILE.map(([key, labelKey]) => (
        <input
          key={key}
          id={`${idPrefix}${key}`}
          list={key === 'ds' && designationSuggestions.length ? dsListId : undefined}
          aria-label={tr(lang, labelKey)}
          placeholder={tr(lang, labelKey)}
          value={value[key] || ''}
          onChange={(e) => onChange({ ...value, [key]: e.target.value })}
        />
      ))}
      {designationSuggestions.length ? (
        <datalist id={dsListId}>
          {designationSuggestions.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
      ) : null}

      <label className="m" htmlFor={`${idPrefix}j`}>
        {tr(lang, 'joined')}
      </label>
      <DmyDateInput
        id={`${idPrefix}j`}
        lang={lang}
        ariaLabel={tr(lang, 'joined')}
        value={value.j || ''}
        onChange={(val) => onChange({ ...value, j: val })}
      />
    </>
  );
}
