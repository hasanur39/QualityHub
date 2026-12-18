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

export function formatShortDate(s: string, lang: Lang): string {
  return new Date(s + 'T00:00:00').toLocaleDateString(getLocale(lang), {
    day: 'numeric',
    month: 'short',
  });
}

export function formatFullDate(s: string, lang: Lang): string {
  return s
    ? new Date(s + 'T00:00:00').toLocaleDateString(getLocale(lang), {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';
}

export function daysUntilText(d: string, lang: Lang, today = todayStr()): string {
  const x = Math.round(
    (new Date(d + 'T00:00:00').getTime() - new Date(today + 'T00:00:00').getTime()) / 864e5,
  );
  return lang === 'bn' ? fmtNum(x, lang) + ' দিন পরে' : 'in ' + x + (x === 1 ? ' day' : ' days');
}

export function daysAgoText(d: string, lang: Lang, today = todayStr()): string {
  const x = Math.round(
    (new Date(today + 'T00:00:00').getTime() - new Date(d + 'T00:00:00').getTime()) / 864e5,
  );
  if (x <= 0) return tr(lang, 'today');
  return lang === 'bn' ? fmtNum(x, lang) + ' দিন আগে' : x + (x === 1 ? ' day ago' : ' days ago');
}

export function tenureText(j: string, lang: Lang, now = new Date()): string {
  if (!j) return '';
  const a = new Date(j + 'T00:00:00');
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
