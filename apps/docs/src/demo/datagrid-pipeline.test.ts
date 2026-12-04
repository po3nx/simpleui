import { describe, expect, it } from 'vitest';
import type { FilterExpression } from '@simpleuijs/core';
import { computeDemoView, matchesFilter } from './datagrid-pipeline.js';

const rows = [
  { id: 1, name: 'Ani', city: 'Jakarta', total: 30 },
  { id: 2, name: 'Budi', city: 'Bandung', total: 10 },
  { id: 3, name: 'Cici', city: 'Jakarta', total: 20 },
];

const base = {
  query: '',
  filter: null,
  sortBy: [],
  pageIndex: 0,
  pageSize: 10,
};

describe('matchesFilter', () => {
  const cases: readonly [string, FilterExpression, readonly number[]][] = [
    ['eq', ['city', 'eq', 'Jakarta'], [1, 3]],
    ['neq', ['city', 'neq', 'Jakarta'], [2]],
    ['contains', ['name', 'contains', 'ud'], [2]],
    ['notContains', ['name', 'notContains', 'ud'], [1, 3]],
    ['startsWith', ['name', 'startsWith', 'Bu'], [2]],
    ['endsWith', ['name', 'endsWith', 'ci'], [3]],
    ['gt', ['total', 'gt', 20], [1]],
    ['gte', ['total', 'gte', 20], [1, 3]],
    ['lt', ['total', 'lt', 20], [2]],
    ['lte', ['total', 'lte', 20], [2, 3]],
    ['in', ['city', 'in', ['Bandung']], [2]],
    ['notIn', ['city', 'notIn', ['Bandung']], [1, 3]],
    ['between', ['total', 'between', [10, 20]], [2, 3]],
    ['isNull', ['city', 'isNull'], []],
    ['isNotNull', ['city', 'isNotNull'], [1, 2, 3]],
  ];

  for (const [label, expression, expected] of cases) {
    it(`operator ${label}`, () => {
      const ids = rows
        .filter((row) => matchesFilter(row, expression))
        .map((row) => row['id']);
      expect(ids).toEqual(expected);
    });
  }

  it('kombinasi and/or/not', () => {
    const and: FilterExpression = [
      'and',
      ['city', 'eq', 'Jakarta'],
      ['total', 'gt', 25],
    ];
    expect(
      rows.filter((row) => matchesFilter(row, and)).map((r) => r['id']),
    ).toEqual([1]);
    const or: FilterExpression = [
      'or',
      ['city', 'eq', 'Bandung'],
      ['total', 'gte', 30],
    ];
    expect(
      rows.filter((row) => matchesFilter(row, or)).map((r) => r['id']),
    ).toEqual([1, 2]);
    const not: FilterExpression = ['not', ['city', 'eq', 'Jakarta']];
    expect(
      rows.filter((row) => matchesFilter(row, not)).map((r) => r['id']),
    ).toEqual([2]);
  });
});

describe('computeDemoView', () => {
  it('tanpa filter mengembalikan semua baris', () => {
    const view = computeDemoView(rows, base, ['name', 'city']);
    expect(view.totalCount).toBe(3);
    expect(view.rows).toHaveLength(3);
  });

  it('search mencocokkan beberapa field, case-insensitive', () => {
    expect(
      computeDemoView(rows, { ...base, query: 'bandung' }, ['name', 'city'])
        .rows,
    ).toEqual([rows[1]]);
    expect(
      computeDemoView(rows, { ...base, query: '  ani ' }, ['name', 'city'])
        .rows,
    ).toEqual([rows[0]]);
  });

  it('filter + search digabung', () => {
    const view = computeDemoView(
      rows,
      { ...base, query: 'a', filter: ['city', 'eq', 'Jakarta'] },
      ['name', 'city'],
    );
    expect(view.rows.map((row) => row['id'])).toEqual([1, 3]);
  });

  it('sort asc/desc multi kolom', () => {
    expect(
      computeDemoView(
        rows,
        { ...base, sortBy: [{ selector: 'total', desc: false }] },
        [],
      ).rows.map((row) => row['id']),
    ).toEqual([2, 3, 1]);
    expect(
      computeDemoView(
        rows,
        { ...base, sortBy: [{ selector: 'total', desc: true }] },
        [],
      ).rows.map((row) => row['id']),
    ).toEqual([1, 3, 2]);
    expect(
      computeDemoView(
        rows,
        {
          ...base,
          sortBy: [
            { selector: 'city', desc: false },
            { selector: 'total', desc: true },
          ],
        },
        [],
      ).rows.map((row) => row['id']),
    ).toEqual([2, 1, 3]);
  });

  it('paging memotong baris dan menjepit halaman terakhir', () => {
    const page = computeDemoView(
      rows,
      { ...base, pageSize: 2, pageIndex: 1 },
      [],
    );
    expect(page.rows.map((row) => row['id'])).toEqual([3]);
    expect(page.totalCount).toBe(3);
    const clamped = computeDemoView(
      rows,
      { ...base, pageSize: 2, pageIndex: 9 },
      [],
    );
    expect(clamped.pageIndex).toBe(1);
    expect(clamped.rows.map((row) => row['id'])).toEqual([3]);
  });

  it('pageSize 0 tidak membuat pembagian tak hingga', () => {
    const view = computeDemoView(rows, { ...base, pageSize: 0 }, []);
    expect(view.pageIndex).toBe(0);
    expect(view.rows).toEqual([]);
  });
});
