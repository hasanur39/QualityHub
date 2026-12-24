import type { Lang } from '../types';
import { fmtNum, tr } from '../i18n/translations';

export const getLocale = (lang: Lang): string => (lang === 'bn' ? 'bn-BD' : 'en-GB');

export function dateToStr(d: Date): string {
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayStr(): string {
  return dateToStr(new Date());
}

export function addDays(s: string, k: number): string {
  const d = new Date(s + 'T00:00:00');
  d.setDate(d.getDate() + k);
  return dateToStr(d);
}

export function getDayOfWeek(s: string): number {
  return new Date(s + 'T00:00:00').getDay();
}

export function weekStart(s: string, wd: number): string {
  return addDays(s, -((getDayOfWeek(s) - wd + 7) % 7));
}

export function weekDiff(a: string, b: string): number {
  return Math.round(
    (new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime()) / 6048e5,
  );
}

export function formatDateDMY(dt: Date, lang: Lang): string {
  if (Number.isNaN(dt.getTime())) return '';
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = String(dt.getFullYear());
  return fmtNum(`${dd}-${mm}-${yyyy}`, lang);
}

export function formatShortDate(s: string, lang: Lang): string {
  if (!s) return '';
  const dt = new Date(s + 'T00:00:00');
  if (Number.isNaN(dt.getTime())) return '';
  return formatDateDMY(dt, lang);
}

export function formatFullDate(s: string, lang: Lang): string {
  if (!s) return '';
  const dt = new Date(s + 'T00:00:00');
  if (Number.isNaN(dt.getTime())) return '';
  return formatDateDMY(dt, lang);
}

export function formatDateTimeDMY(value: string | number | Date, lang: Lang): string {
  const dt = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(dt.getTime())) return '';
  const h24 = dt.getHours();
  const h12 = String(h24 % 12 || 12).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');
  const period = tr(lang, h24 < 12 ? 'amLabel' : 'pmLabel');
  return `${formatDateDMY(dt, lang)}, ${fmtNum(`${h12}:${min}`, lang)} ${period}`;
}

export function daysUntilText(d: string, lang: Lang, today = todayStr()): string {
  const target = new Date(d + 'T00:00:00').getTime();
  const base = new Date(today + 'T00:00:00').getTime();
  if (Number.isNaN(target) || Number.isNaN(base)) return '';
  const x = Math.round((target - base) / 864e5);
  return lang === 'bn' ? fmtNum(x, lang) + ' দিন পরে' : 'in ' + x + (x === 1 ? ' day' : ' days');
}

export function daysAgoText(d: string, lang: Lang, today = todayStr()): string {
  const target = new Date(d + 'T00:00:00').getTime();
  const base = new Date(today + 'T00:00:00').getTime();
  if (Number.isNaN(target) || Number.isNaN(base)) return '';
  const x = Math.round((base - target) / 864e5);
  if (x <= 0) return tr(lang, 'today');
  return lang === 'bn' ? fmtNum(x, lang) + ' দিন আগে' : x + (x === 1 ? ' day ago' : ' days ago');
}

export function tenureText(j: string, lang: Lang, now = new Date()): string {
  if (!j) return '';
  const a = new Date(j + 'T00:00:00');
  if (Number.isNaN(a.getTime()) || Number.isNaN(now.getTime())) return '';
  let m = (now.getFullYear() - a.getFullYear()) * 12 + now.getMonth() - a.getMonth();
  if (now.getDate() < a.getDate()) m--;
  if (m < 0) return '';
  const y = Math.floor(m / 12);
  const r = m % 12;
  const bn = lang === 'bn';
  return (
    (y ? fmtNum(y, lang) + (bn ? ' বছর ' : ' yr ') : '') +
    (r ? fmtNum(r, lang) + (bn ? ' মাস' : ' mo') : '') || '—'
  );
}
