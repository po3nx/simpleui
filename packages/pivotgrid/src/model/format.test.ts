import { describe, expect, it, vi } from 'vitest';
import type { PivotFormat } from '../api/types.js';
import { formatPivotValue } from './format.js';

const EN = 'en-US';
const ID = 'id-ID';
const MARCH_15_UTC = new Date(Date.UTC(2024, 2, 15, 23, 30));

function intlNumber(
  locale: string,
  value: number,
  options: Intl.NumberFormatOptions = {},
): string {
  return new Intl.NumberFormat(locale, options).format(value);
}

function intlDate(
  locale: string,
  value: Date,
  dateStyle: 'short' | 'medium' | 'long',
): string {
  return new Intl.DateTimeFormat(locale, { dateStyle, timeZone: 'UTC' }).format(
    value,
  );
}

describe('formatPivotValue — teks lama, tanpa type, dan null', () => {
  it('mengembalikan String(value) tanpa format', () => {
    expect(formatPivotValue(12.5, undefined, EN)).toBe('12.5');
    expect(formatPivotValue(-3, undefined, EN)).toBe('-3');
    expect(formatPivotValue(0, undefined, EN)).toBe('0');
    expect(formatPivotValue('teks', undefined, ID)).toBe('teks');
    expect(formatPivotValue(true, undefined, EN)).toBe('true');
    expect(formatPivotValue({ a: 1 }, undefined, EN)).toBe('[object Object]');
    expect(formatPivotValue(undefined, undefined, EN)).toBe('undefined');
  });

  it('mengembalikan String(value) bila format tanpa type', () => {
    expect(formatPivotValue(1234.5, {}, EN)).toBe('1234.5');
    expect(formatPivotValue(1234.5, { precision: 2 }, ID)).toBe('1234.5');
    expect(formatPivotValue('2024-03-15', { currency: 'USD' }, EN)).toBe(
      '2024-03-15',
    );
  });

  it('null selalu string kosong untuk semua jenis format', () => {
    expect(formatPivotValue(null, undefined, EN)).toBe('');
    expect(formatPivotValue(null, { type: 'number' }, EN)).toBe('');
    expect(
      formatPivotValue(
        null,
        { type: 'currency', currency: 'IDR', precision: 2 },
        ID,
      ),
    ).toBe('');
    expect(
      formatPivotValue(null, { type: 'date', dateStyle: 'long' }, EN),
    ).toBe('');
    const unknownType = { type: 'bogus' } as unknown as PivotFormat;
    expect(formatPivotValue(null, unknownType, EN)).toBe('');
  });
});

describe('formatPivotValue — angka', () => {
  it('number memakai grouping Intl', () => {
    expect(formatPivotValue(1234567.891, { type: 'number' }, EN)).toBe(
      '1,234,567.891',
    );
    expect(formatPivotValue(-1234.5, { type: 'number' }, EN)).toBe('-1,234.5');
    expect(formatPivotValue(0, { type: 'number' }, EN)).toBe('0');
  });

  it('precision mengatur minimum dan maksimum digit pecahan', () => {
    expect(formatPivotValue(1234.5, { type: 'number', precision: 2 }, EN)).toBe(
      '1,234.50',
    );
    expect(
      formatPivotValue(1234.567, { type: 'number', precision: 0 }, EN),
    ).toBe('1,235');
    expect(
      formatPivotValue(1234.567, { type: 'number', precision: 1 }, EN),
    ).toBe('1,234.6');
  });

  it('decimal mengikuti aturan number', () => {
    expect(
      formatPivotValue(1234567.891, { type: 'decimal', precision: 2 }, EN),
    ).toBe('1,234,567.89');
    expect(formatPivotValue(0.5, { type: 'decimal' }, EN)).toBe('0.5');
  });

  it('currency default USD dan mendukung currency lain', () => {
    expect(formatPivotValue(1234.5, { type: 'currency' }, EN)).toBe(
      '$1,234.50',
    );
    expect(
      formatPivotValue(1234.5, { type: 'currency', currency: 'EUR' }, EN),
    ).toBe('€1,234.50');
    expect(
      formatPivotValue(1234.5, { type: 'currency', currency: 'EUR' }, ID),
    ).toBe(intlNumber(ID, 1234.5, { style: 'currency', currency: 'EUR' }));
  });

  it('currency menghormati precision', () => {
    expect(
      formatPivotValue(1234.5, { type: 'currency', precision: 0 }, EN),
    ).toBe('$1,235');
    expect(
      formatPivotValue(1234.5, { type: 'currency', precision: 1 }, EN),
    ).toBe('$1,234.5');
    expect(
      formatPivotValue(
        1234.5,
        { type: 'currency', currency: 'EUR', precision: 1 },
        EN,
      ),
    ).toBe('€1,234.5');
  });

  it('percent mengikuti semantik Intl: 0.25 → 25%, 25 → 2.500%', () => {
    expect(formatPivotValue(0.25, { type: 'percent' }, EN)).toBe('25%');
    expect(formatPivotValue(25, { type: 'percent' }, EN)).toBe('2,500%');
    expect(formatPivotValue(0.256, { type: 'percent', precision: 1 }, EN)).toBe(
      '25.6%',
    );
    expect(formatPivotValue(-0.25, { type: 'percent' }, EN)).toBe('-25%');
    expect(formatPivotValue(0.25, { type: 'percent' }, ID)).toBe('25%');
    expect(formatPivotValue(25, { type: 'percent' }, ID)).toBe(
      intlNumber(ID, 25, { style: 'percent' }),
    );
  });
});

describe('formatPivotValue — tanggal', () => {
  it('dateStyle short/medium/long dari Date diformat dalam UTC', () => {
    expect(
      formatPivotValue(MARCH_15_UTC, { type: 'date', dateStyle: 'short' }, EN),
    ).toBe('3/15/24');
    expect(
      formatPivotValue(MARCH_15_UTC, { type: 'date', dateStyle: 'medium' }, EN),
    ).toBe('Mar 15, 2024');
    expect(
      formatPivotValue(MARCH_15_UTC, { type: 'date', dateStyle: 'long' }, EN),
    ).toBe('March 15, 2024');
  });

  it('dateStyle default medium', () => {
    expect(formatPivotValue(MARCH_15_UTC, { type: 'date' }, EN)).toBe(
      'Mar 15, 2024',
    );
  });

  it('menerima string ISO tanggal tanpa jam dan dengan jam', () => {
    expect(formatPivotValue('2024-03-15', { type: 'date' }, EN)).toBe(
      'Mar 15, 2024',
    );
    expect(
      formatPivotValue('2024-03-15', { type: 'date', dateStyle: 'short' }, EN),
    ).toBe('3/15/24');
    expect(
      formatPivotValue('2024-03-15', { type: 'date', dateStyle: 'long' }, EN),
    ).toBe('March 15, 2024');
    expect(formatPivotValue('2024-03-15T23:30:00', { type: 'date' }, EN)).toBe(
      'Mar 15, 2024',
    );
    expect(formatPivotValue('2024-03-15T23:30', { type: 'date' }, EN)).toBe(
      'Mar 15, 2024',
    );
    expect(formatPivotValue('2024-03-15T23:30:00Z', { type: 'date' }, EN)).toBe(
      'Mar 15, 2024',
    );
    expect(formatPivotValue('2024-03-15t23:30:00z', { type: 'date' }, EN)).toBe(
      'Mar 15, 2024',
    );
    expect(
      formatPivotValue('2024-03-15T23:30:00.5Z', { type: 'date' }, EN),
    ).toBe('Mar 15, 2024');
    expect(
      formatPivotValue('2024-03-15T23:30:00.123456Z', { type: 'date' }, EN),
    ).toBe('Mar 15, 2024');
    expect(
      formatPivotValue('2024-03-16T06:30:00+07:00', { type: 'date' }, EN),
    ).toBe('Mar 15, 2024');
    expect(
      formatPivotValue('2024-03-16T06:30:00+0700', { type: 'date' }, EN),
    ).toBe('Mar 15, 2024');
    expect(
      formatPivotValue('2024-03-15T18:30:00-05:00', { type: 'date' }, EN),
    ).toBe('Mar 15, 2024');
  });

  it('tidak bergantung timezone mesin', () => {
    const originalTz = process.env['TZ'];
    try {
      for (const timeZone of ['Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
        process.env['TZ'] = timeZone;
        expect(formatPivotValue(MARCH_15_UTC, { type: 'date' }, EN)).toBe(
          'Mar 15, 2024',
        );
        expect(formatPivotValue('2024-03-15', { type: 'date' }, EN)).toBe(
          'Mar 15, 2024',
        );
        expect(
          formatPivotValue('2024-03-15T01:30:00', { type: 'date' }, EN),
        ).toBe('Mar 15, 2024');
        expect(
          formatPivotValue('2024-03-15T01:30:00Z', { type: 'date' }, EN),
        ).toBe('Mar 15, 2024');
      }
    } finally {
      if (originalTz === undefined) {
        delete process.env['TZ'];
      } else {
        process.env['TZ'] = originalTz;
      }
    }
  });

  it('locale mengubah hasil tanggal sesuai Intl', () => {
    const value = '2024-03-15T23:30:00Z';
    const en = formatPivotValue(value, { type: 'date' }, EN);
    const id = formatPivotValue(value, { type: 'date' }, ID);
    expect(en).toBe('Mar 15, 2024');
    expect(id).toBe(intlDate(ID, new Date('2024-03-15T23:30:00Z'), 'medium'));
    expect(id).not.toBe(en);
  });

  it('tahun ISO di bawah 100 tidak bergeser ke 19xx', () => {
    const expectedDate = new Date(0);
    expectedDate.setUTCFullYear(99, 2, 15);
    const expected = intlDate(EN, expectedDate, 'medium');
    expect(formatPivotValue('0099-03-15', { type: 'date' }, EN)).toBe(expected);
    expect(expected).not.toContain('1999');
  });

  it('string non-ISO, angka, dan tanggal invalid → teks mentah', () => {
    const invalidIsos: readonly string[] = [
      'March 15, 2024',
      '2024-3-15',
      '15/03/2024',
      '2024-03-15 10:30:00',
      '2024-13-01',
      '2024-00-10',
      '2024-03-00',
      '2024-03-32',
      '2024-02-30',
      '2024-03-15T24:00:00Z',
      '2024-03-15T10:60:00Z',
      '2024-03-15T10:30:60Z',
      '2024-03-15T10:30:00+24:00',
      '2024-03-15T10:30:00+07:60',
      '2024-03-15T10:30:00.abcZ',
    ];
    for (const raw of invalidIsos) {
      expect(formatPivotValue(raw, { type: 'date' }, EN)).toBe(raw);
    }
    expect(formatPivotValue(1710545400000, { type: 'date' }, EN)).toBe(
      '1710545400000',
    );
    expect(formatPivotValue(new Date(Number.NaN), { type: 'date' }, EN)).toBe(
      'Invalid Date',
    );
  });
});

describe('formatPivotValue — locale', () => {
  it('en-US dan id-ID menghasilkan format berbeda sesuai Intl', () => {
    const en = formatPivotValue(1234.5, { type: 'number' }, EN);
    const id = formatPivotValue(1234.5, { type: 'number' }, ID);
    expect(en).toBe('1,234.5');
    expect(id).toBe(intlNumber(ID, 1234.5));
    expect(id).not.toBe(en);
  });

  it('locale tidak diberikan atau tidak valid → en', () => {
    expect(formatPivotValue(1234.5, { type: 'number' }, undefined)).toBe(
      '1,234.5',
    );
    expect(formatPivotValue(1234.5, { type: 'number' }, 'not a locale')).toBe(
      '1,234.5',
    );
    expect(formatPivotValue(1234.5, { type: 'number' }, 'en_US')).toBe(
      '1,234.5',
    );
    expect(
      formatPivotValue('2024-03-15', { type: 'date' }, 'not a locale'),
    ).toBe('Mar 15, 2024');
  });

  it('menerima locale canonical tanpa peka huruf besar/kecil', () => {
    expect(formatPivotValue(1234.5, { type: 'number' }, 'id-id')).toBe(
      intlNumber(ID, 1234.5),
    );
  });
});

describe('formatPivotValue — fallback nilai', () => {
  const numericFormats: readonly PivotFormat[] = [
    { type: 'number' },
    { type: 'decimal' },
    { type: 'currency' },
    { type: 'percent' },
  ];
  const cases: readonly (readonly [unknown, string])[] = [
    [Number.NaN, 'NaN'],
    [Number.POSITIVE_INFINITY, 'Infinity'],
    [Number.NEGATIVE_INFINITY, '-Infinity'],
    ['12.5', '12.5'],
    ['0.25', '0.25'],
    [true, 'true'],
    [10n, '10'],
    [{ value: 1 }, '[object Object]'],
    [undefined, 'undefined'],
  ];

  it('nilai nonfinite/non-number → teks mentah untuk semua format angka', () => {
    for (const [value, expected] of cases) {
      for (const format of numericFormats) {
        expect(formatPivotValue(value, format, EN)).toBe(expected);
      }
    }
  });

  it('nilai non-tanggal → teks mentah', () => {
    expect(formatPivotValue(true, { type: 'date' }, EN)).toBe('true');
    expect(formatPivotValue({ value: 1 }, { type: 'date' }, EN)).toBe(
      '[object Object]',
    );
    expect(formatPivotValue(undefined, { type: 'date' }, EN)).toBe('undefined');
  });
});

describe('formatPivotValue — cache formatter', () => {
  it('formatter angka tidak dibuat ulang untuk locale dan format yang sama', () => {
    const locale = 'sv-SE';
    const format: PivotFormat = { type: 'number', precision: 3 };
    formatPivotValue(1234.5678, format, locale);

    const spy = vi.spyOn(Intl, 'NumberFormat');
    try {
      formatPivotValue(9876.5432, format, locale);
      expect(spy).not.toHaveBeenCalled();

      formatPivotValue(9876.5432, { type: 'number', precision: 4 }, locale);
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });

  it('formatter tanggal tidak dibuat ulang untuk locale dan format yang sama', () => {
    const locale = 'it-IT';
    const format: PivotFormat = { type: 'date', dateStyle: 'short' };
    formatPivotValue('2024-03-15', format, locale);

    const spy = vi.spyOn(Intl, 'DateTimeFormat');
    try {
      formatPivotValue('2024-04-20', format, locale);
      expect(spy).not.toHaveBeenCalled();

      formatPivotValue(
        '2024-04-20',
        { type: 'date', dateStyle: 'long' },
        locale,
      );
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('formatPivotValue — opsi tidak valid dan immutability', () => {
  it('currency tidak valid → teks mentah', () => {
    expect(
      formatPivotValue(12.5, { type: 'currency', currency: 'US' }, EN),
    ).toBe('12.5');
    expect(formatPivotValue(12.5, { type: 'currency', currency: '' }, ID)).toBe(
      '12.5',
    );
  });

  it('precision tidak valid → teks mentah', () => {
    expect(formatPivotValue(12.5, { type: 'number', precision: -1 }, EN)).toBe(
      '12.5',
    );
    expect(formatPivotValue(12.5, { type: 'number', precision: 1.5 }, EN)).toBe(
      '12.5',
    );
  });

  it('dateStyle tidak valid → teks mentah', () => {
    const invalidFormat = {
      type: 'date',
      dateStyle: 'bogus',
    } as unknown as PivotFormat;
    expect(formatPivotValue('2024-03-15', invalidFormat, EN)).toBe(
      '2024-03-15',
    );
  });

  it('type di luar kontrak diperlakukan sebagai teks', () => {
    const unknownType = { type: 'bogus' } as unknown as PivotFormat;
    expect(formatPivotValue(1234.5, unknownType, EN)).toBe('1234.5');
  });

  it('tidak mengubah format maupun Date input', () => {
    const format: PivotFormat = Object.freeze({
      type: 'currency',
      currency: 'USD',
      precision: 2,
    });
    const dateFormat: PivotFormat = Object.freeze({
      type: 'date',
      dateStyle: 'long',
    });
    const date = new Date(Date.UTC(2024, 2, 15));
    const dateTime = date.getTime();

    expect(formatPivotValue(1234.5, format, EN)).toBe('$1,234.50');
    expect(formatPivotValue(date, dateFormat, EN)).toBe('March 15, 2024');
    expect(format).toEqual({
      type: 'currency',
      currency: 'USD',
      precision: 2,
    });
    expect(date.getTime()).toBe(dateTime);
  });
});
