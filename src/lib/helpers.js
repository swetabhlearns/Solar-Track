export const STORAGE_KEY = 'suryagrid.pwa.v2';
export const DEFAULT_LOCALE = 'en';
export const SUPPORTED_LOCALES = ['en', 'hi'];
export const DEFAULT_RATE = 20;
export const DEFAULT_VILLAGE_ID = import.meta.env.VITE_VILLAGE_ID || 'default-village';

export function pad(value) {
  return String(value).padStart(2, '0');
}

export function uid(prefix) {
  const random = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${random}`;
}

export function localDateInput(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function localDateTimeInput(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatHours(ms) {
  if (!ms || Number.isNaN(ms)) return '0h';
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (!hours) return `${minutes}m`;
  if (!minutes) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export function currentMonthKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

export function monthFromValue(value) {
  return String(value || '').slice(0, 7);
}

export function parseNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function intlLocaleFor(locale = DEFAULT_LOCALE) {
  return locale === 'hi' ? 'hi-IN' : 'en-IN';
}

export function createFormatters(locale = DEFAULT_LOCALE) {
  const intlLocale = intlLocaleFor(locale);
  return {
    currency: new Intl.NumberFormat(intlLocale, {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }),
    compactNumber: new Intl.NumberFormat(intlLocale, {
      maximumFractionDigits: 1,
    }),
  };
}

export function formatDateTime(value, locale = DEFAULT_LOCALE) {
  if (!value) return '-';
  return new Intl.DateTimeFormat(intlLocaleFor(locale), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function formatDate(value, locale = DEFAULT_LOCALE) {
  if (!value) return '-';
  return new Intl.DateTimeFormat(intlLocaleFor(locale), { dateStyle: 'medium' }).format(new Date(value));
}

export const currency = createFormatters(DEFAULT_LOCALE).currency;
export const compactNumber = createFormatters(DEFAULT_LOCALE).compactNumber;
