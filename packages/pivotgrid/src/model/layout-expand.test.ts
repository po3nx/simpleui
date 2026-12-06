import { describe, expect, it } from 'vitest';
import type { PivotField } from '../api/types.js';
import { buildPivotCube } from '../data/cube.js';
import {
  buildPivotLayout,
  type PivotHeaderCell,
  type PivotHeaderGrid,
  type PivotLayout,
  type PivotLayoutNode,
  type PivotLayoutOptions,
} from './layout.js';

interface Order {
  readonly region?: string | null;
  readonly city?: string | null;
  readonly store?: string | null;
  readonly year?: string | null;
  readonly quarter?: string | null;
  readonly amount?: number;
}

/** Tiga level baris (region/city/store) + dua level kolom (year/quarter). */
const ORDER_FIELDS: readonly PivotField<Order>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
  { id: 'store', dataField: 'store', caption: 'Toko', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'quarter', dataField: 'quarter', caption: 'Kuartal', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];

const ORDER_ROWS: readonly Order[] = [
  {
    region: 'A',
    city: 'X',
    store: 'S1',
    year: '2024',
    quarter: 'Q1',
    amount: 1,
  },
  {
    region: 'A',
    city: 'X',
    store: 'S2',
    year: '2024',
    quarter: 'Q2',
    amount: 2,
  },
  {
    region: 'A',
    city: 'Y',
    store: 'S1',
    year: '2025',
    quarter: 'Q1',
    amount: 3,
  },
  {
    region: 'B',
    city: 'Z',
    store: 'S1',
    year: '2024',
    quarter: 'Q1',
    amount: 4,
  },
];

/** Semua grup baris/kolom pada fixture di atas. */
const ALL_ROW_GROUPS: readonly (readonly string[])[] = [
  ['A'],
  ['A', 'X'],
  ['A', 'Y'],
  ['B'],
  ['B', 'Z'],
];
const ALL_COLUMN_GROUPS: readonly (readonly string[])[] = [['2024'], ['2025']];

function layoutOf(options: PivotLayoutOptions = {}): PivotLayout {
  return buildPivotLayout(buildPivotCube(ORDER_ROWS, ORDER_FIELDS), options);
}

function label(node: PivotLayoutNode): string {
  if (node.path.length === 0) return '<gt>';
  return node.path
    .map((segment) => (segment === '' ? '<blank>' : segment))
    .join('/');
}

function labels(nodes: readonly PivotLayoutNode[]): string[] {
  return nodes.map((node) => label(node));
}

function headerAt(
  grid: PivotHeaderGrid,
  level: number,
  index: number,
): PivotHeaderCell | null {
  return grid.cells[level]?.[index] ?? null;
}

function maxPathLength(nodes: readonly PivotLayoutNode[]): number {
  let max = 0;
  for (const node of nodes) {
    max = Math.max(max, node.path.length, maxPathLength(node.children));
  }
  return max;
}

describe('buildPivotLayout — ekspansi: kompatibilitas & kolaps', () => {
  it('tanpa opsi ekspansi identik dengan seluruh grup dibuka eksplisit', () => {
    const withoutOption = layoutOf();
    const explicitlyOpen = layoutOf({
      expandedRows: ALL_ROW_GROUPS,
      expandedColumns: ALL_COLUMN_GROUPS,
    });

    expect(explicitlyOpen).toEqual(withoutOption);
    expect(labels(withoutOption.rows)).toEqual([
      'A/X/S1',
      'A/X/S2',
      'A/X',
      'A/Y/S1',
      'A/Y',
      'A',
      'B/Z/S1',
      'B/Z',
      'B',
      '<gt>',
    ]);
    expect(labels(withoutOption.columns)).toEqual([
      '2024/Q1',
      '2024/Q2',
      '2024',
      '2025/Q1',
      '2025',
      '<gt>',
    ]);
  });

  it('daftar ekspansi kosong membuat seluruh grup kolaps', () => {
    const layout = layoutOf({ expandedRows: [], expandedColumns: [] });

    expect(labels(layout.rows)).toEqual(['A', 'B', '<gt>']);
    expect(labels(layout.columns)).toEqual(['2024', '2025', '<gt>']);
    expect(layout.rows.some((node) => node.kind === 'subtotal')).toBe(false);
    expect(layout.rowHeaders.levelCount).toBe(1);
    expect(layout.columnHeaders.levelCount).toBe(1);
    expect(headerAt(layout.rowHeaders, 0, 0)).toMatchObject({
      kind: 'member',
      memberKey: 'A',
      path: ['A'],
      rowSpan: 1,
      colSpan: 1,
    });
    expect(headerAt(layout.rowHeaders, 0, 2)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 1,
      colSpan: 1,
    });
    expect(headerAt(layout.columnHeaders, 0, 0)).toMatchObject({
      memberKey: '2024',
      rowSpan: 1,
      colSpan: 1,
    });
    // Tree tetap memuat struktur penuh; hanya entri visible yang berubah.
    expect(layout.rowTree[0]?.children).toHaveLength(2);
    expect(layout.rowTree[1]?.children).toHaveLength(1);
  });

  it('kolaps level 1 menyembunyikan seluruh subtree dan grandchild', () => {
    const layout = layoutOf({
      expandedRows: [['B'], ['B', 'Z']],
    });

    expect(labels(layout.rows)).toEqual(['A', 'B/Z/S1', 'B/Z', 'B', '<gt>']);
    expect(labels(layout.rows).some((value) => value.startsWith('A/'))).toBe(
      false,
    );
    expect(labels(layout.rows)).not.toContain('B/Z/S1/S1');
    const regionA = layout.rows[0] as PivotLayoutNode;
    expect(regionA.children).toEqual([]);
    expect(regionA.subtotal).toBeUndefined();
    expect(layout.rowTree[0]?.children).toHaveLength(2);
    expect(layout.rowHeaders.levelCount).toBe(3);
    expect(headerAt(layout.rowHeaders, 0, 0)).toMatchObject({
      memberKey: 'A',
      rowSpan: 1,
      colSpan: 3,
    });
    expect(headerAt(layout.rowHeaders, 1, 0)).toBeNull();
  });

  it('kolaps level tengah hanya menyembunyikan child grup itu', () => {
    const layout = layoutOf({
      expandedRows: [['A'], ['A', 'Y'], ['B'], ['B', 'Z']],
    });

    expect(labels(layout.rows)).toEqual([
      'A/X',
      'A/Y/S1',
      'A/Y',
      'A',
      'B/Z/S1',
      'B/Z',
      'B',
      '<gt>',
    ]);
    const cityX = layout.rows[0] as PivotLayoutNode;
    expect(cityX.path).toEqual(['A', 'X']);
    expect(cityX.depth).toBe(2);
    expect(cityX.children).toEqual([]);
    expect(cityX.subtotal).toBeUndefined();
    expect(
      labels(layout.rows).filter((value) => value.startsWith('A/X/')),
    ).toEqual([]);
    // Subtotal A/Y dan A tetap ada, subtotal X tidak.
    expect(
      labels(layout.rows.filter((node) => node.kind === 'subtotal')),
    ).toEqual(['A/Y', 'A', 'B/Z', 'B']);
  });

  it('campuran grup terbuka dan tertutup per poros', () => {
    const layout = layoutOf({
      expandedRows: [['A']],
      expandedColumns: [['2024']],
    });

    expect(labels(layout.rows)).toEqual(['A/X', 'A/Y', 'A', 'B', '<gt>']);
    expect(labels(layout.columns)).toEqual([
      '2024/Q1',
      '2024/Q2',
      '2024',
      '2025',
      '<gt>',
    ]);
    expect(layout.rowHeaders.levelCount).toBe(2);
    expect(layout.columnHeaders.levelCount).toBe(2);
    expect(headerAt(layout.rowHeaders, 0, 0)).toMatchObject({
      memberKey: 'A',
      rowSpan: 3,
      colSpan: 1,
    });
    expect(headerAt(layout.rowHeaders, 0, 3)).toMatchObject({
      memberKey: 'B',
      rowSpan: 1,
      colSpan: 2,
    });
    expect(headerAt(layout.columnHeaders, 0, 0)).toMatchObject({
      memberKey: '2024',
      rowSpan: 1,
      colSpan: 3,
    });
    expect(headerAt(layout.columnHeaders, 0, 3)).toMatchObject({
      memberKey: '2025',
      rowSpan: 2,
      colSpan: 1,
    });
  });

  it('path expanded pada induk yang kolaps diabaikan', () => {
    const layout = layoutOf({
      expandedRows: [
        ['A', 'X'],
        ['A', 'X', 'S1'],
        ['A', 'X', 'S2'],
      ],
    });

    expect(labels(layout.rows)).toEqual(['A', 'B', '<gt>']);
    expect(layout.rowHeaders.levelCount).toBe(1);
    const regionA = layout.rows[0] as PivotLayoutNode;
    expect(regionA.children).toEqual([]);
    expect(regionA.subtotal).toBeUndefined();
    // Structure tree tidak berubah walau grandchild disebut di daftar.
    const cityX = layout.rowTree[0]?.children[0] as PivotLayoutNode;
    expect(cityX.path).toEqual(['A', 'X']);
    expect(cityX.children.map((node) => node.path)).toEqual([
      ['A', 'X', 'S1'],
      ['A', 'X', 'S2'],
    ]);
  });
});

describe('buildPivotLayout — ekspansi: header & total', () => {
  it('span header baris menyesuaikan saat grup tengah kolaps', () => {
    const layout = layoutOf({
      expandedRows: [['A'], ['A', 'Y'], ['B'], ['B', 'Z']],
    });
    const grid = layout.rowHeaders;

    expect(grid.levelCount).toBe(3);
    expect(grid.cells.map((row) => row.length)).toEqual([8, 8, 8]);
    expect(headerAt(grid, 0, 0)).toMatchObject({
      kind: 'member',
      fieldId: 'region',
      memberKey: 'A',
      path: ['A'],
      depth: 1,
      rowSpan: 4,
      colSpan: 1,
    });
    expect(headerAt(grid, 0, 1)).toBeNull();
    expect(headerAt(grid, 0, 2)).toBeNull();
    expect(headerAt(grid, 0, 3)).toBeNull();
    // Grup A/X kolaps: selnya mulai di level 1 dan menutupi level 2.
    expect(headerAt(grid, 1, 0)).toMatchObject({
      kind: 'member',
      fieldId: 'city',
      memberKey: 'X',
      path: ['A', 'X'],
      depth: 2,
      rowSpan: 1,
      colSpan: 2,
    });
    expect(headerAt(grid, 2, 0)).toBeNull();
    expect(headerAt(grid, 1, 1)).toMatchObject({
      memberKey: 'Y',
      path: ['A', 'Y'],
      rowSpan: 2,
      colSpan: 1,
    });
    expect(headerAt(grid, 1, 3)).toMatchObject({
      kind: 'subtotal',
      fieldId: 'region',
      path: ['A'],
      depth: 1,
      rowSpan: 1,
      colSpan: 2,
    });
    expect(headerAt(grid, 2, 2)).toMatchObject({
      kind: 'subtotal',
      path: ['A', 'Y'],
      depth: 2,
      rowSpan: 1,
      colSpan: 1,
    });
    expect(headerAt(grid, 0, 4)).toMatchObject({
      memberKey: 'B',
      rowSpan: 3,
      colSpan: 1,
    });
    expect(headerAt(grid, 0, 7)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 1,
      colSpan: 3,
    });
  });

  it('span header kolom menyesuaikan saat grup kolom kolaps', () => {
    const layout = layoutOf({ expandedColumns: [['2025']] });
    const grid = layout.columnHeaders;

    expect(grid.levelCount).toBe(2);
    expect(headerAt(grid, 0, 0)).toMatchObject({
      kind: 'member',
      fieldId: 'year',
      memberKey: '2024',
      path: ['2024'],
      depth: 1,
      rowSpan: 2,
      colSpan: 1,
    });
    expect(headerAt(grid, 1, 0)).toBeNull();
    expect(headerAt(grid, 0, 1)).toMatchObject({
      memberKey: '2025',
      rowSpan: 1,
      colSpan: 2,
    });
    expect(headerAt(grid, 1, 1)).toMatchObject({ path: ['2025', 'Q1'] });
    expect(headerAt(grid, 1, 2)).toMatchObject({
      kind: 'subtotal',
      path: ['2025'],
      rowSpan: 1,
      colSpan: 1,
    });
    expect(headerAt(grid, 0, 3)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 2,
      colSpan: 1,
    });
  });

  it('grand total start dan end tetap benar saat sebagian kolaps', () => {
    const start = layoutOf({
      grandTotalsPosition: 'start',
      expandedRows: [['A']],
      expandedColumns: [],
    });
    expect(start.rows[0]?.kind).toBe('grand-total');
    expect(start.columns[0]?.kind).toBe('grand-total');
    expect(headerAt(start.rowHeaders, 0, 0)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 1,
      colSpan: 2,
    });
    expect(headerAt(start.columnHeaders, 0, 0)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 1,
      colSpan: 1,
    });
    expect(labels(start.rows)).toEqual(['<gt>', 'A/X', 'A/Y', 'A', 'B']);
    expect(labels(start.columns)).toEqual(['<gt>', '2024', '2025']);

    const end = layoutOf({
      expandedRows: [['A']],
      expandedColumns: [],
    });
    expect(end.rows.at(-1)?.kind).toBe('grand-total');
    expect(end.columns.at(-1)?.kind).toBe('grand-total');
    expect(headerAt(end.rowHeaders, 0, 4)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 1,
      colSpan: 2,
    });
    expect(headerAt(end.columnHeaders, 0, 2)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 1,
      colSpan: 1,
    });
    expect(labels(end.rows)).toEqual(['A/X', 'A/Y', 'A', 'B', '<gt>']);
    expect(labels(end.columns)).toEqual(['2024', '2025', '<gt>']);
  });

  it('subtotal tidak berganda saat sebagian child kolaps', () => {
    const layout = layoutOf({ expandedRows: [['A']] });

    expect(
      labels(layout.rows.filter((node) => node.kind === 'subtotal')),
    ).toEqual(['A']);
    expect(
      layout.rows.filter(
        (node) => node.kind === 'subtotal' && node.path.join('/') === 'A/X',
      ),
    ).toEqual([]);
    expect(labels(layout.rows)).toEqual(['A/X', 'A/Y', 'A', 'B', '<gt>']);
    // Kolom tidak diberi opsi ekspansi: tetap identik dengan bagian 1.
    expect(labels(layout.columns)).toEqual([
      '2024/Q1',
      '2024/Q2',
      '2024',
      '2025/Q1',
      '2025',
      '<gt>',
    ]);
  });

  it('path expanded yang tidak dikenal diabaikan tanpa error', () => {
    const collapsed = layoutOf({ expandedRows: [], expandedColumns: [] });
    const unknown = layoutOf({
      expandedRows: [
        ['ZZ'],
        ['A', 'QQ'],
        ['A', 'X', 'S9'],
        [],
        ['A', 'X', 'S1'],
      ],
      expandedColumns: [['1999'], ['2024', 'Q9']],
    });
    expect(unknown).toEqual(collapsed);

    const valid = layoutOf({ expandedRows: [['A']] });
    const withUnknown = layoutOf({
      expandedRows: [['A'], ['ZZ'], ['B', 'QQ']],
    });
    expect(withUnknown).toEqual(valid);
  });

  it('cube kosong dengan opsi ekspansi tetap memakai jumlah field', () => {
    const layout = buildPivotLayout(buildPivotCube([], ORDER_FIELDS), {
      expandedRows: [],
      expandedColumns: [],
    });

    expect(labels(layout.rows)).toEqual(['<gt>']);
    expect(layout.rowHeaders.levelCount).toBe(3);
    expect(layout.columnHeaders.levelCount).toBe(2);
    expect(headerAt(layout.rowHeaders, 0, 0)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 1,
      colSpan: 3,
    });
    expect(headerAt(layout.columnHeaders, 0, 0)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 2,
      colSpan: 1,
    });
  });

  it('mendukung kedalaman sepuluh level dengan campuran kolaps', () => {
    interface DeepRow {
      readonly [key: string]: string | number;
    }
    const fields: PivotField<DeepRow>[] = [];
    for (let index = 0; index < 5; index += 1) {
      fields.push({
        id: `r${index}`,
        dataField: `r${index}`,
        caption: `R${index}`,
        area: 'row',
      });
      fields.push({
        id: `c${index}`,
        dataField: `c${index}`,
        caption: `C${index}`,
        area: 'column',
      });
    }
    fields.push({
      id: 'amount',
      dataField: 'amount',
      caption: 'Nilai',
      area: 'data',
    });
    const rows: DeepRow[] = [];
    for (let mask = 0; mask < 1024; mask += 1) {
      const row: Record<string, string | number> = { amount: mask + 1 };
      for (let dimension = 0; dimension < 10; dimension += 1) {
        const key = dimension < 5 ? `r${dimension}` : `c${dimension - 5}`;
        row[key] = (mask & (1 << dimension)) === 0 ? 'a' : 'b';
      }
      rows.push(row);
    }
    const layout = buildPivotLayout(buildPivotCube(rows, fields), {
      expandedRows: [['a'], ['a', 'a']],
      expandedColumns: [],
    });

    expect(layout.rowFieldCount).toBe(5);
    expect(layout.columnFieldCount).toBe(5);
    expect(labels(layout.rows)).toEqual([
      'a/a/a',
      'a/a/b',
      'a/a',
      'a/b',
      'a',
      'b',
      '<gt>',
    ]);
    expect(labels(layout.columns)).toEqual(['a', 'b', '<gt>']);
    expect(layout.rowHeaders.levelCount).toBe(3);
    expect(layout.columnHeaders.levelCount).toBe(1);
    expect(maxPathLength(layout.rowTree)).toBe(5);
    expect(maxPathLength(layout.columnTree)).toBe(5);
    expect(layout.rows.every((node) => node.path.length <= 3)).toBe(true);
    expect(layout.columns.every((node) => node.path.length <= 1)).toBe(true);
    expect(headerAt(layout.rowHeaders, 0, 0)).toMatchObject({
      memberKey: 'a',
      rowSpan: 5,
      colSpan: 1,
    });
    expect(headerAt(layout.rowHeaders, 0, 5)).toMatchObject({
      memberKey: 'b',
      rowSpan: 1,
      colSpan: 3,
    });
    expect(headerAt(layout.rowHeaders, 0, 6)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 1,
      colSpan: 3,
    });
    expect(headerAt(layout.rowHeaders, 1, 0)).toMatchObject({
      memberKey: 'a',
      path: ['a', 'a'],
      rowSpan: 3,
    });
    expect(headerAt(layout.rowHeaders, 1, 3)).toMatchObject({
      path: ['a', 'b'],
      rowSpan: 1,
      colSpan: 2,
    });
    expect(headerAt(layout.rowHeaders, 2, 2)).toMatchObject({
      kind: 'subtotal',
      path: ['a', 'a'],
      colSpan: 1,
    });
    expect(headerAt(layout.columnHeaders, 0, 0)).toMatchObject({
      memberKey: 'a',
      rowSpan: 1,
      colSpan: 1,
    });
    expect(headerAt(layout.columnHeaders, 0, 2)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 1,
      colSpan: 1,
    });
  });
});
