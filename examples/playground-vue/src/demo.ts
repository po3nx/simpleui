import type { ColumnOptions } from '@simpleuijs/datagrid';

/**
 * Data demo playground: deterministik supaya E2E stabil. Tipe baris memakai
 * `Record<string, unknown>` agar cocok dengan kontrak keempat adapter.
 */
export type Row = Record<string, unknown>;

export const COLUMNS: readonly ColumnOptions<Row>[] = [
  { dataField: 'name', caption: 'Nama' },
  { dataField: 'region', caption: 'Wilayah' },
  { dataField: 'total', caption: 'Total', dataType: 'number' },
  { dataField: 'active', caption: 'Aktif', dataType: 'boolean' },
];

const NAMES = ['Ani', 'Budi', 'Cici', 'Dedi', 'Eka', 'Fajar'];
const REGIONS = ['Jakarta', 'Bandung', 'Surabaya'];

export function createRows(count: number, offset = 0): Row[] {
  return Array.from({ length: count }, (_, index) => {
    const n = offset + index;
    return {
      id: n + 1,
      name: `${NAMES[n % NAMES.length] ?? 'Ani'} ${String(n + 1)}`,
      region: REGIONS[n % REGIONS.length] ?? 'Jakarta',
      total: (n + 1) * 1250,
      active: n % 2 === 0,
    };
  });
}

/** Adapter tidak menyortir data (pola controlled); konsumen mengurutkan sendiri. */
export function sortByTotalDesc(rows: readonly Row[]): Row[] {
  return [...rows].sort(
    (left, right) => Number(right['total'] ?? 0) - Number(left['total'] ?? 0),
  );
}
