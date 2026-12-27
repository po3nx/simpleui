import {
  createLocaleService,
  DEFAULT_CURRENCY,
  resolveLocale,
  type LocaleService,
} from '@simpleuijs/core';
import type { PivotFormat } from '../api/types.js';

/**
 * Formatter nilai murni PivotGrid (PV-015 bagian 1).
 *
 * Aturan:
 * - Tanpa `format`/tanpa `type`: `value === null ? '' : String(value)` — sama
 *   dengan perilaku renderer sebelum formatter ada.
 * - Locale eksplisit: `undefined`/tidak valid → `en`. Tidak bergantung locale
 *   mesin.
 * - Tanggal selalu diformat dalam UTC agar tidak bergeser antar timezone.
 *   Number nonfinite/non-number dan tanggal non-ISO/invalid → teks mentah
 *   `String(value)`; tidak pernah melempar.
 * - Formatter Intl di-cache lewat `LocaleService` per locale (cache internal
 *   `LocaleService` per opsi format).
 */

const UTC_TIME_ZONE = 'UTC';

const ISO_DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(?:([Zz])|([+-])(\d{2}):?(\d{2}))?$/;

const localeServices = new Map<string, LocaleService>();

interface IsoDateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly millisecond: number;
  readonly offsetMinutes: number;
}

function localeServiceFor(locale: string): LocaleService {
  const cached = localeServices.get(locale);
  if (cached !== undefined) return cached;
  const service = createLocaleService({ locale, timeZone: UTC_TIME_ZONE });
  localeServices.set(locale, service);
  return service;
}

function fractionToMilliseconds(fraction: string | undefined): number {
  if (fraction === undefined) return 0;
  // ISO 8601 mengizinkan pecahan detik > 3 digit; Date hanya presisi milidetik.
  return Number(fraction.padEnd(3, '0').slice(0, 3));
}

function offsetToMinutes(
  zone: string | undefined,
  sign: string | undefined,
  hours: string | undefined,
  minutes: string | undefined,
): number | null {
  if (zone !== undefined) return 0;
  if (sign === undefined) return 0;

  const offsetHours = Number(hours);
  const offsetMinutes = Number(minutes);
  if (offsetHours > 23 || offsetMinutes > 59) return null;

  const total = offsetHours * 60 + offsetMinutes;
  return sign === '-' ? -total : total;
}

function inRange(value: number, min: number, max: number): boolean {
  return value >= min && value <= max;
}

function partsInRange(parts: IsoDateParts): boolean {
  return [
    inRange(parts.month, 1, 12),
    inRange(parts.day, 1, 31),
    inRange(parts.hour, 0, 23),
    inRange(parts.minute, 0, 59),
    inRange(parts.second, 0, 59),
  ].every(Boolean);
}

function dateMatchesParts(date: Date, parts: IsoDateParts): boolean {
  return [
    date.getUTCFullYear() === parts.year,
    date.getUTCMonth() === parts.month - 1,
    date.getUTCDate() === parts.day,
    date.getUTCHours() === parts.hour,
    date.getUTCMinutes() === parts.minute,
    date.getUTCSeconds() === parts.second,
  ].every(Boolean);
}

function buildUtcDate(parts: IsoDateParts): Date | null {
  if (!partsInRange(parts)) return null;

  // Hindari kuirk `Date.UTC` untuk tahun 0–99 yang dipetakan ke 1900–1999.
  const date = new Date(0);
  date.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  date.setUTCHours(parts.hour, parts.minute, parts.second, parts.millisecond);
  if (!dateMatchesParts(date, parts)) return null;

  if (parts.offsetMinutes !== 0) {
    date.setTime(date.getTime() - parts.offsetMinutes * 60_000);
  }
  return date;
}

function parseIsoDate(value: string): Date | null {
  const dateOnly = ISO_DATE_ONLY.exec(value);
  if (dateOnly !== null) {
    return buildUtcDate({
      year: Number(dateOnly[1]),
      month: Number(dateOnly[2]),
      day: Number(dateOnly[3]),
      hour: 0,
      minute: 0,
      second: 0,
      millisecond: 0,
      offsetMinutes: 0,
    });
  }

  const dateTime = ISO_DATE_TIME.exec(value);
  if (dateTime === null) return null;

  const offsetMinutes = offsetToMinutes(
    dateTime[8],
    dateTime[9],
    dateTime[10],
    dateTime[11],
  );
  if (offsetMinutes === null) return null;

  return buildUtcDate({
    year: Number(dateTime[1]),
    month: Number(dateTime[2]),
    day: Number(dateTime[3]),
    hour: Number(dateTime[4]),
    minute: Number(dateTime[5]),
    second: dateTime[6] === undefined ? 0 : Number(dateTime[6]),
    millisecond: fractionToMilliseconds(dateTime[7]),
    offsetMinutes,
  });
}

function formatNumberValue(
  value: unknown,
  format: PivotFormat,
  type: NonNullable<PivotFormat['type']>,
  service: LocaleService,
): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return String(value);
  }

  const precision =
    format.precision === undefined
      ? {}
      : {
          minimumFractionDigits: format.precision,
          maximumFractionDigits: format.precision,
        };

  if (type === 'currency') {
    return service.formatCurrency(value, {
      currency: format.currency ?? DEFAULT_CURRENCY,
      ...precision,
    });
  }
  if (type === 'percent') {
    return service.formatPercent(value, precision);
  }
  return service.formatNumber(value, precision);
}

function toDate(value: unknown): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'string') return parseIsoDate(value);
  return null;
}

function formatDateValue(
  value: unknown,
  format: PivotFormat,
  service: LocaleService,
): string {
  const date = toDate(value);
  if (date === null) return String(value);
  return service.formatDate(date, {
    dateStyle: format.dateStyle ?? 'medium',
  });
}

/**
 * Format nilai sel PivotGrid menjadi teks.
 *
 * - `null` selalu menjadi string kosong.
 * - Tanpa `format` atau tanpa `format.type`: `String(value)` (perilaku lama).
 * - `locale` kosong/tidak valid → `en`. Format tanggal memakai UTC.
 * - Nilai yang tidak dapat diformat dikembalikan sebagai `String(value)`.
 */
export function formatPivotValue(
  value: unknown,
  format: PivotFormat | undefined,
  locale: string | undefined,
): string {
  if (value === null) return '';
  if (format === undefined || format.type === undefined) {
    return String(value);
  }

  const spec = format;
  const type = spec.type;
  const resolvedLocale = resolveLocale([locale]);

  try {
    const service = localeServiceFor(resolvedLocale);
    switch (type) {
      case 'date':
        return formatDateValue(value, spec, service);
      case 'number':
      case 'decimal':
      case 'currency':
      case 'percent':
        return formatNumberValue(value, spec, type, service);
      default:
        // `type` di luar kontrak (mis. cast paksa): perlakukan sebagai teks.
        return String(value);
    }
  } catch {
    return String(value);
  }
}
