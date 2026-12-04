import type { FilterExpression, FilterOperator } from '@simpleuijs/core';

/**
 * Pipeline data lokal untuk galeri demo (mirror `tools/a11y-harness`).
 *
 * Adapter DataGrid bersifat controlled: view hanya mengirim kejadian
 * (urut/filter/cari/halaman) dan menampilkan baris yang diberikan. Pipeline ini
 * bagian consumer — demo memakainya supaya interaksi benar-benar mengubah data.
 */

export interface DemoSortDescriptor {
  readonly selector: string;
  readonly desc: boolean;
}

export interface DemoViewState {
  readonly query: string;
  readonly filter: FilterExpression | null;
  readonly sortBy: readonly DemoSortDescriptor[];
  readonly pageIndex: number;
  readonly pageSize: number;
}

export interface DemoViewResult<T> {
  /** Baris yang terlihat di halaman aktif. */
  readonly rows: readonly T[];
  /** Baris setelah search/filter/sort, sebelum dipotong paging. */
  readonly filteredRows: readonly T[];
  readonly totalCount: number;
  readonly pageIndex: number;
}

const text = (value: unknown): string => String(value ?? '').toLowerCase();
const num = (value: unknown): number => Number(value);

const OPERATORS: Readonly<
  Record<FilterOperator, (cell: unknown, value: unknown) => boolean>
> = {
  eq: (cell, value) => cell === value,
  neq: (cell, value) => cell !== value,
  lt: (cell, value) => num(cell) < num(value),
  lte: (cell, value) => num(cell) <= num(value),
  gt: (cell, value) => num(cell) > num(value),
  gte: (cell, value) => num(cell) >= num(value),
  contains: (cell, value) => text(cell).includes(text(value)),
  notContains: (cell, value) => !text(cell).includes(text(value)),
  startsWith: (cell, value) => text(cell).startsWith(text(value)),
  endsWith: (cell, value) => text(cell).endsWith(text(value)),
  in: (cell, value) =>
    Array.isArray(value) && value.some((entry) => entry === cell),
  notIn: (cell, value) =>
    Array.isArray(value) && !value.some((entry) => entry === cell),
  between: (cell, value) =>
    Array.isArray(value) &&
    num(cell) >= num(value[0]) &&
    num(cell) <= num(value[1]),
  isNull: (cell) => cell === null || cell === undefined,
  isNotNull: (cell) => cell !== null && cell !== undefined,
};

type Row = Record<string, unknown>;

/** Evaluasi `FilterExpression` core terhadap satu baris. */
export function matchesFilter(row: Row, expression: FilterExpression): boolean {
  const head = expression[0];
  if (head === 'and' || head === 'or') {
    const children = (expression as readonly FilterExpression[]).slice(1);
    const tests = children.map((child) => matchesFilter(row, child));
    return head === 'and' ? tests.every(Boolean) : tests.some(Boolean);
  }
  if (head === 'not') {
    return !matchesFilter(row, expression[1] as FilterExpression);
  }
  const [field, operator, value] = expression as readonly [
    string,
    FilterOperator,
    unknown,
  ];
  return OPERATORS[operator](row[field], value);
}

function applySearch<T extends Row>(
  rows: readonly T[],
  query: string,
  fields: readonly string[],
): readonly T[] {
  const needle = query.trim().toLowerCase();
  if (needle === '') {
    return rows;
  }
  return rows.filter((row) =>
    fields.some((field) => text(row[field]).includes(needle)),
  );
}

function compareValues(left: unknown, right: unknown): number {
  if (typeof left === 'number' && typeof right === 'number') {
    return left - right;
  }
  return text(left).localeCompare(text(right));
}

function applySort<T extends Row>(
  rows: readonly T[],
  sortBy: readonly DemoSortDescriptor[],
): readonly T[] {
  if (sortBy.length === 0) {
    return rows;
  }
  return [...rows].sort((left, right) => {
    for (const descriptor of sortBy) {
      const result = compareValues(
        left[descriptor.selector],
        right[descriptor.selector],
      );
      if (result !== 0) {
        return descriptor.desc ? -result : result;
      }
    }
    return 0;
  });
}

/** Hitung baris yang terlihat + jumlah total untuk pager. */
export function computeDemoView<T extends Row>(
  rows: readonly T[],
  state: DemoViewState,
  searchFields: readonly string[],
): DemoViewResult<T> {
  const searched = applySearch(rows, state.query, searchFields);
  const expression = state.filter;
  const filtered = expression
    ? searched.filter((row) => matchesFilter(row, expression))
    : searched;
  const sorted = applySort(filtered, state.sortBy);
  const totalCount = sorted.length;
  if (state.pageSize <= 0) {
    return { rows: [], filteredRows: sorted, totalCount, pageIndex: 0 };
  }
  const lastPage = Math.max(0, Math.ceil(totalCount / state.pageSize) - 1);
  const pageIndex = Math.min(Math.max(0, state.pageIndex), lastPage);
  const start = pageIndex * state.pageSize;
  return {
    rows: sorted.slice(start, start + state.pageSize),
    filteredRows: sorted,
    totalCount,
    pageIndex,
  };
}
