import { useRef, type CSSProperties } from 'react';
import { Calendar } from 'lucide-react';
import type { Lang } from '../types';
import { formatFullDate } from '../utils/date';

interface DmyDateInputProps {
  id?: string;
  value: string;
  min?: string;
  max?: string;
  lang: Lang;
  required?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  style?: CSSProperties;
  onChange: (isoDate: string) => void;
}

/**
 * Date picker that stores/emits ISO YYYY-MM-DD internally while always
 * displaying day-month-year (DD-MM-YYYY) regardless of device/browser locale.
 */
export function DmyDateInput({
  id,
  value,
  min,
  max,
  lang,
  required,
  disabled,
  ariaLabel,
  style,
  onChange,
}: DmyDateInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const display = value ? formatFullDate(value, lang) : '';
  const placeholder = lang === 'bn' ? 'দিন-মাস-বছর' : 'DD-MM-YYYY';

  const openPicker = () => {
    const el = inputRef.current as (HTMLInputElement & { showPicker?: () => void }) | null;
    if (!el || disabled) return;
    try {
      el.showPicker?.();
    } catch {
      // Ignore browsers/WebViews that restrict programmatic showPicker()
    }
  };

  return (
    <div
      className={`dmy-wrap${disabled ? ' is-disabled' : ''}`}
      style={style}
      onClick={openPicker}
    >
      <div className="dmy-face" aria-hidden="true">
        <span className={display ? 'dmy-val' : 'dmy-ph'}>{display || placeholder}</span>
        <Calendar size={14} strokeWidth={2.1} className="dmy-ico" />
      </div>
      <input
        ref={inputRef}
        id={id}
        type="date"
        className="dmy-native"
        lang={lang === 'bn' ? 'bn-BD' : 'en-GB'}
        value={value}
        min={min}
        max={max}
        required={required}
        disabled={disabled}
        aria-label={ariaLabel}
        data-date-format="DD-MM-YYYY"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
