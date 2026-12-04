import { describe, expect, it } from 'vitest';
import {
  filterPivotMembers,
  inferPivotDataType,
  isPivotBlank,
  sortPivotMembers,
} from './members.js';

describe('sortPivotMembers', () => {
  it('sortir string dengan collator dan blank di akhir', () => {
    expect(
      sortPivotMembers(['Budi', '', 'ani', null, 'Cici', undefined]),
    ).toEqual(['ani', 'Budi', 'Cici', '', null, undefined]);
  });

  it('desc membalik nilai tetapi blank tetap di akhir', () => {
    expect(sortPivotMembers(['a', null, 'c', 'b'], { desc: true })).toEqual([
      'c',
      'b',
      'a',
      null,
    ]);
  });

  it('blankLast false menaruh blank sesuai arah', () => {
    expect(sortPivotMembers([null, 'b', 'a'], { blankLast: false })).toEqual([
      null,
      'a',
      'b',
    ]);
  });

  it('sortir angka numerik bukan leksikal', () => {
    expect(sortPivotMembers([10, 2, 33, 1], { dataType: 'number' })).toEqual([
      1, 2, 10, 33,
    ]);
  });

  it('sortir tanggal dan boolean', () => {
    const dates = [new Date('2026-03-01'), new Date('2026-01-01')];
    expect(
      sortPivotMembers(dates, { dataType: 'date' })[0]?.toISOString(),
    ).toBe('2026-01-01T00:00:00.000Z');
    expect(
      sortPivotMembers([true, false, true], { dataType: 'boolean' }),
    ).toEqual([false, true, true]);
  });

  it('tidak memutasi input', () => {
    const input = ['b', 'a'];
    sortPivotMembers(input);
    expect(input).toEqual(['b', 'a']);
  });

  it('string angka diurutkan numerik bila dataType number', () => {
    expect(sortPivotMembers(['9', '10'], { dataType: 'number' })).toEqual([
      '9',
      '10',
    ]);
  });
});

describe('filterPivotMembers', () => {
  it('tanpa filter mengembalikan input apa adanya', () => {
    const input = ['a', 'b'];
    expect(filterPivotMembers(input, undefined)).toBe(input);
  });

  it('menyaring dengan SameValueZero', () => {
    expect(filterPivotMembers(['a', 'b', 'c'], ['a', 'c'])).toEqual(['a', 'c']);
    expect(filterPivotMembers([Number.NaN, 1], [Number.NaN])).toEqual([
      Number.NaN,
    ]);
    expect(filterPivotMembers(['a'], [])).toEqual([]);
  });
});

describe('isPivotBlank & inferPivotDataType', () => {
  it('blank untuk null/undefined/string kosong', () => {
    expect(isPivotBlank(null)).toBe(true);
    expect(isPivotBlank('')).toBe(true);
    expect(isPivotBlank(0)).toBe(false);
    expect(isPivotBlank(false)).toBe(false);
  });

  it('menebak tipe dari sampel', () => {
    expect(inferPivotDataType([1, 2, null])).toBe('number');
    expect(inferPivotDataType(['1', '2'])).toBe('number');
    expect(inferPivotDataType([true, false])).toBe('boolean');
    expect(inferPivotDataType([new Date(), new Date()])).toBe('date');
    expect(inferPivotDataType(['a', 1])).toBe('string');
    expect(inferPivotDataType([])).toBe('string');
  });
});
