import { describe, expect, it } from 'vitest';
import type { PivotField } from '../api/types.js';
import { buildPivotCube } from '../data/cube.js';
import {
  buildPivotLayout,
  type PivotHeaderCell,
  type PivotHeaderGrid,
  type PivotLayoutNode,
} from './layout.js';

interface Sale {
  readonly region?: string | null;
  readonly city?: string | null;
  readonly year?: string | null;
  readonly quarter?: string | null;
  readonly amount?: number;
}

/** Dua level baris + dua level kolom; region/city terakhir blank. */
const SALE_ROWS: readonly Sale[] = [
  { region: 'A', city: 'X', year: '2024', quarter: 'Q1', amount: 10 },
  { region: 'A', city: 'X', year: '2024', quarter: 'Q2', amount: 20 },
  { region: 'A', city: 'Y', year: '2025', quarter: 'Q1', amount: 5 },
  { region: 'B', city: 'Z', year: '2024', quarter: 'Q1', amount: 40 },
  { region: null, city: null, year: '2025', quarter: 'Q2', amount: 1 },
];

const SALE_FIELDS: readonly PivotField<Sale>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'quarter', dataField: 'quarter', caption: 'Kuartal', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];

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

function samePath(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) return false;
  return left.every((segment, index) => segment === right[index]);
}

function hasPath(
  nodes: readonly PivotLayoutNode[],
  target: readonly string[],
): boolean {
  for (const node of nodes) {
    if (samePath(node.path, target)) return true;
    if (hasPath(node.children, target)) return true;
  }
  return false;
}

describe('buildPivotLayout — tree baris/kolom', () => {
  it('membangun tree dua level sesuai member cube', () => {
    const layout = buildPivotLayout(buildPivotCube(SALE_ROWS, SALE_FIELDS));

    expect(layout.rowTree.map((node) => node.memberKey)).toEqual([
      'A',
      'B',
      '',
    ]);
    const regionA = layout.rowTree[0] as PivotLayoutNode;
    expect(regionA.fieldId).toBe('region');
    expect(regionA.path).toEqual(['A']);
    expect(regionA.depth).toBe(1);
    expect(regionA.children.map((node) => node.memberKey)).toEqual(['X', 'Y']);
    expect(regionA.subtotal).toMatchObject({
      kind: 'subtotal',
      fieldId: 'region',
      memberKey: 'A',
      path: ['A'],
      depth: 1,
      children: [],
    });

    // Member tanpa sel (A/Z) tidak dibuat.
    expect(regionA.children.map((node) => node.path)).toEqual([
      ['A', 'X'],
      ['A', 'Y'],
    ]);
    expect(hasPath(layout.rowTree, ['A', 'Z'])).toBe(false);

    const blankRegion = layout.rowTree[2] as PivotLayoutNode;
    expect(blankRegion.path).toEqual(['']);
    expect(blankRegion.children[0]?.path).toEqual(['', '']);
    expect(blankRegion.subtotal?.path).toEqual(['']);

    const regionB = layout.rowTree[1] as PivotLayoutNode;
    expect(regionB.children[0]?.path).toEqual(['B', 'Z']);
  });

  it('tree kolom mengikuti urutan columnMembers dan punya subtotal per grup', () => {
    const layout = buildPivotLayout(buildPivotCube(SALE_ROWS, SALE_FIELDS));

    expect(layout.columnTree.map((node) => node.memberKey)).toEqual([
      '2024',
      '2025',
    ]);
    expect(
      layout.columnTree.map((node) => node.children.map((c) => c.memberKey)),
    ).toEqual([
      ['Q1', 'Q2'],
      ['Q1', 'Q2'],
    ]);
    expect(layout.columnTree[0]?.subtotal?.kind).toBe('subtotal');
    expect(layout.columnTree[1]?.subtotal?.path).toEqual(['2025']);
  });

  it('tidak menyalin nilai agregasi: node hanya membawa path', () => {
    const layout = buildPivotLayout(buildPivotCube(SALE_ROWS, SALE_FIELDS));
    const leaf = layout.rows[0] as PivotLayoutNode;
    const subtotal = layout.rows[2] as PivotLayoutNode;
    const group = layout.rowTree[0] as PivotLayoutNode;

    expect(Object.keys(leaf).sort()).toEqual([
      'axis',
      'children',
      'depth',
      'fieldId',
      'kind',
      'memberKey',
      'path',
    ]);
    expect(Object.keys(subtotal).sort()).toEqual([
      'axis',
      'children',
      'depth',
      'fieldId',
      'kind',
      'memberKey',
      'path',
    ]);
    expect(Object.keys(group).sort()).toContain('subtotal');
    expect(layout.rows.every((node) => !('values' in node))).toBe(true);
    expect(layout.columns.every((node) => !('values' in node))).toBe(true);
  });
});

describe('buildPivotLayout — urutan visible & total', () => {
  it('mengurutkan baris/kolom visible sesuai tree dan menaruh total di akhir', () => {
    const layout = buildPivotLayout(buildPivotCube(SALE_ROWS, SALE_FIELDS));

    expect(labels(layout.rows)).toEqual([
      'A/X',
      'A/Y',
      'A',
      'B/Z',
      'B',
      '<blank>/<blank>',
      '<blank>',
      '<gt>',
    ]);
    expect(labels(layout.columns)).toEqual([
      '2024/Q1',
      '2024/Q2',
      '2024',
      '2025/Q1',
      '2025/Q2',
      '2025',
      '<gt>',
    ]);
    expect(layout.grandTotalsPosition).toBe('end');
    expect(layout.rows.at(-1)?.kind).toBe('grand-total');
    expect(layout.columns.at(-1)?.kind).toBe('grand-total');
  });

  it('menaruh grand total di awal bila diminta', () => {
    const layout = buildPivotLayout(buildPivotCube(SALE_ROWS, SALE_FIELDS), {
      grandTotalsPosition: 'start',
    });

    expect(layout.rows[0]?.kind).toBe('grand-total');
    expect(layout.rows[0]?.path).toEqual([]);
    expect(layout.columns[0]?.kind).toBe('grand-total');
    expect(labels(layout.rows).at(-1)).toBe('<blank>');
    expect(headerAt(layout.columnHeaders, 0, 0)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 2,
      colSpan: 1,
      path: [],
    });
    expect(headerAt(layout.columnHeaders, 1, 0)).toBeNull();
  });

  it('menghormati semua mode showGrandTotals', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const cases: readonly {
      readonly option: Parameters<typeof buildPivotLayout>[1];
      readonly row: boolean;
      readonly column: boolean;
    }[] = [
      { option: {}, row: true, column: true },
      { option: { showGrandTotals: true }, row: true, column: true },
      { option: { showGrandTotals: 'both' }, row: true, column: true },
      { option: { showGrandTotals: 'rows' }, row: true, column: false },
      { option: { showGrandTotals: 'columns' }, row: false, column: true },
      { option: { showGrandTotals: 'none' }, row: false, column: false },
      { option: { showGrandTotals: false }, row: false, column: false },
    ];

    for (const { option, row, column } of cases) {
      const layout = buildPivotLayout(cube, option);
      const hasRowTotal = layout.rows.some(
        (node) => node.kind === 'grand-total',
      );
      const hasColumnTotal = layout.columns.some(
        (node) => node.kind === 'grand-total',
      );
      expect(layout.showGrandTotals).toEqual({ row, column });
      expect(hasRowTotal).toBe(row);
      expect(hasColumnTotal).toBe(column);
      // Pada posisi default grand total ada di akhir.
      expect(layout.rows.at(-1)?.kind === 'grand-total').toBe(row);
      expect(layout.columns.at(-1)?.kind === 'grand-total').toBe(column);
    }
  });

  it('menyembunyikan subtotal tanpa mengubah tree member', () => {
    const layout = buildPivotLayout(buildPivotCube(SALE_ROWS, SALE_FIELDS), {
      showSubtotals: false,
    });

    expect(layout.showSubtotals).toBe(false);
    expect(layout.rows.some((node) => node.kind === 'subtotal')).toBe(false);
    expect(layout.rowTree[0]?.subtotal).toBeUndefined();
    expect(layout.rowTree[0]?.children.map((node) => node.memberKey)).toEqual([
      'X',
      'Y',
    ]);
    expect(labels(layout.rows)).toEqual([
      'A/X',
      'A/Y',
      'B/Z',
      '<blank>/<blank>',
      '<gt>',
    ]);
  });
});

describe('buildPivotLayout — span header', () => {
  it('menghitung colSpan/rowSpan header kolom pada dua level', () => {
    const layout = buildPivotLayout(buildPivotCube(SALE_ROWS, SALE_FIELDS));
    const grid = layout.columnHeaders;

    expect(grid.levelCount).toBe(2);
    expect(grid.cells.map((row) => row.length)).toEqual([7, 7]);
    expect(headerAt(grid, 0, 0)).toMatchObject({
      kind: 'member',
      fieldId: 'year',
      memberKey: '2024',
      path: ['2024'],
      depth: 1,
      rowSpan: 1,
      colSpan: 3,
    });
    expect(headerAt(grid, 0, 1)).toBeNull();
    expect(headerAt(grid, 0, 2)).toBeNull();
    expect(headerAt(grid, 0, 3)).toMatchObject({
      memberKey: '2025',
      colSpan: 3,
    });
    expect(headerAt(grid, 0, 6)).toMatchObject({
      kind: 'grand-total',
      fieldId: '',
      path: [],
      depth: 0,
      rowSpan: 2,
      colSpan: 1,
    });

    expect(headerAt(grid, 1, 0)).toMatchObject({
      kind: 'member',
      fieldId: 'quarter',
      path: ['2024', 'Q1'],
      depth: 2,
      rowSpan: 1,
      colSpan: 1,
    });
    expect(headerAt(grid, 1, 2)).toMatchObject({
      kind: 'subtotal',
      fieldId: 'year',
      memberKey: '2024',
      path: ['2024'],
      depth: 1,
      rowSpan: 1,
      colSpan: 1,
    });
    expect(headerAt(grid, 1, 6)).toBeNull();
  });

  it('menghitung colSpan/rowSpan header baris pada dua level', () => {
    const layout = buildPivotLayout(buildPivotCube(SALE_ROWS, SALE_FIELDS));
    const grid = layout.rowHeaders;

    expect(grid.levelCount).toBe(2);
    expect(headerAt(grid, 0, 0)).toMatchObject({
      kind: 'member',
      fieldId: 'region',
      memberKey: 'A',
      path: ['A'],
      rowSpan: 3,
      colSpan: 1,
    });
    expect(headerAt(grid, 0, 1)).toBeNull();
    expect(headerAt(grid, 0, 3)).toMatchObject({ memberKey: 'B', rowSpan: 2 });
    expect(headerAt(grid, 0, 5)).toMatchObject({ rowSpan: 2 });
    expect(headerAt(grid, 0, 7)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 1,
      colSpan: 2,
    });

    expect(headerAt(grid, 1, 0)).toMatchObject({
      path: ['A', 'X'],
      fieldId: 'city',
      depth: 2,
      rowSpan: 1,
      colSpan: 1,
    });
    expect(headerAt(grid, 1, 2)).toMatchObject({
      kind: 'subtotal',
      path: ['A'],
      depth: 1,
    });
    expect(headerAt(grid, 1, 7)).toBeNull();
  });

  it('satu level: setiap header menjadi sel 1x1 tanpa subtotal', () => {
    const fields = SALE_FIELDS.filter(
      (field) => field.id !== 'city' && field.id !== 'quarter',
    );
    const layout = buildPivotLayout(buildPivotCube(SALE_ROWS, fields));

    expect(layout.rowFieldCount).toBe(1);
    expect(layout.columnFieldCount).toBe(1);
    expect(layout.rows.some((node) => node.kind === 'subtotal')).toBe(false);
    expect(layout.rowTree[0]?.subtotal).toBeUndefined();
    expect(labels(layout.rows)).toEqual(['A', 'B', '<blank>', '<gt>']);
    expect(labels(layout.columns)).toEqual(['2024', '2025', '<gt>']);
    expect(headerAt(layout.rowHeaders, 0, 0)).toMatchObject({
      path: ['A'],
      rowSpan: 1,
      colSpan: 1,
    });
    expect(headerAt(layout.rowHeaders, 0, 3)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 1,
      colSpan: 1,
    });
  });

  it('daftar member kosong menghasilkan header kosong', () => {
    const layout = buildPivotLayout(buildPivotCube([], SALE_FIELDS), {
      showGrandTotals: false,
    });

    expect(layout.rowHeaders.levelCount).toBe(2);
    expect(layout.rowHeaders.cells).toEqual([[], []]);
    expect(layout.columnHeaders.cells).toEqual([[], []]);
  });
});

describe('buildPivotLayout — kasus tepi', () => {
  it('cube kosong hanya menampilkan grand total', () => {
    const layout = buildPivotLayout(buildPivotCube([], SALE_FIELDS));

    expect(layout.rowTree).toEqual([]);
    expect(layout.columnTree).toEqual([]);
    expect(labels(layout.rows)).toEqual(['<gt>']);
    expect(labels(layout.columns)).toEqual(['<gt>']);
    expect(headerAt(layout.rowHeaders, 0, 0)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 1,
      colSpan: 2,
    });
    expect(headerAt(layout.rowHeaders, 1, 0)).toBeNull();
  });

  it('cube kosong dengan grand total disembunyikan menghasilkan poros kosong', () => {
    const layout = buildPivotLayout(buildPivotCube([], SALE_FIELDS), {
      showGrandTotals: false,
    });

    expect(layout.rows).toEqual([]);
    expect(layout.columns).toEqual([]);
    expect(layout.rowHeaders.cells).toEqual([[], []]);
  });

  it('poros tanpa field hanya berisi grand total', () => {
    const fields = SALE_FIELDS.filter(
      (field) => field.id === 'year' || field.id === 'amount',
    );
    const layout = buildPivotLayout(buildPivotCube(SALE_ROWS, fields));

    expect(layout.rowFieldCount).toBe(0);
    expect(labels(layout.rows)).toEqual(['<gt>']);
    expect(layout.rowHeaders).toEqual({ levelCount: 0, cells: [] });
  });

  it('member blank menjadi node tersendiri, bukan digabung atau dibuang', () => {
    const layout = buildPivotLayout(buildPivotCube(SALE_ROWS, SALE_FIELDS));
    const blankRegion = layout.rowTree[2];

    expect(blankRegion?.kind).toBe('member');
    expect(blankRegion?.memberKey).toBe('');
    expect(blankRegion?.path).toEqual(['']);
    expect(blankRegion?.children.map((node) => node.path)).toEqual([['', '']]);
    expect(
      layout.rows.some(
        (node) =>
          node.kind === 'subtotal' &&
          node.path.length === 1 &&
          node.path[0] === '',
      ),
    ).toBe(true);
  });

  it('sel sparse tidak menghasilkan node palsu', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const layout = buildPivotLayout(cube);

    expect(cube.getCell(['A', 'Z'], ['2024'])).toBeUndefined();
    expect(hasPath(layout.rowTree, ['A', 'Z'])).toBe(false);
    expect(hasPath(layout.columnTree, ['2025', 'Q3'])).toBe(false);
    // Setiap baris leaf pasti punya sel pada kolom kosong (prefix).
    for (const node of layout.rows) {
      if (node.kind === 'member' && node.depth === layout.rowFieldCount) {
        expect(cube.getCell(node.path, [])).toBeDefined();
      }
    }
  });

  it('member yang difilter tidak membawa subtree dan tidak menjadi subtotal', () => {
    const fields: readonly PivotField<Sale>[] = [
      { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
      {
        id: 'city',
        dataField: 'city',
        caption: 'Kota',
        area: 'row',
        filterValues: ['X'],
      },
      { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
    ];
    const rows: readonly Sale[] = [
      { region: 'A', city: 'X', amount: 1 },
      { region: 'A', city: 'Y', amount: 2 },
      { region: 'B', city: 'Z', amount: 3 },
    ];
    const layout = buildPivotLayout(buildPivotCube(rows, fields));

    expect(layout.rowTree.map((node) => node.memberKey)).toEqual(['A', 'B']);
    expect(layout.rowTree[0]?.children.map((node) => node.memberKey)).toEqual([
      'X',
    ]);
    // B tidak punya child yang lolos filter: tampil sebagai member biasa.
    expect(layout.rowTree[1]?.children).toEqual([]);
    expect(layout.rowTree[1]?.subtotal).toBeUndefined();
    expect(labels(layout.rows)).toEqual(['A/X', 'A', 'B', '<gt>']);
  });

  it('daftar member yang tidak tersedia tidak membuat node', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const stub = {
      ...cube,
      rowMembers: new Map(),
      columnMembers: new Map(),
    };
    const layout = buildPivotLayout(stub);

    expect(layout.rowTree).toEqual([]);
    expect(layout.columnTree).toEqual([]);
    expect(labels(layout.rows)).toEqual(['<gt>']);
  });

  it('mengikuti urutan sortOrder pada daftar member', () => {
    const fields: readonly PivotField<Sale>[] = [
      {
        id: 'region',
        dataField: 'region',
        caption: 'Region',
        area: 'row',
        sortOrder: 'asc',
      },
      { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
    ];
    const rows: readonly Sale[] = [
      { region: 'B', amount: 1 },
      { region: 'A', amount: 2 },
      { region: 'C', amount: 3 },
    ];
    const layout = buildPivotLayout(buildPivotCube(rows, fields));

    expect(layout.rows.map((node) => node.memberKey)).toEqual([
      'A',
      'B',
      'C',
      '',
    ]);
    expect(layout.columnFieldCount).toBe(0);
    expect(labels(layout.columns)).toEqual(['<gt>']);
  });

  it('tidak memutasi cube atau input', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const cellsBefore = [...cube.cells.keys()];
    const rowMembersBefore = [...cube.rowMembers.entries()].map(
      ([fieldId, members]) => [fieldId, [...members]] as const,
    );
    const columnMembersBefore = [...cube.columnMembers.entries()].map(
      ([fieldId, members]) => [fieldId, [...members]] as const,
    );
    const grandTotalBefore = cube.grandTotal;
    const rowsBefore = [...SALE_ROWS];

    buildPivotLayout(cube);

    expect([...cube.cells.keys()]).toEqual(cellsBefore);
    expect(
      [...cube.rowMembers.entries()].map(
        ([fieldId, members]) => [fieldId, [...members]] as const,
      ),
    ).toEqual(rowMembersBefore);
    expect(
      [...cube.columnMembers.entries()].map(
        ([fieldId, members]) => [fieldId, [...members]] as const,
      ),
    ).toEqual(columnMembersBefore);
    expect(cube.grandTotal).toBe(grandTotalBefore);
    expect(SALE_ROWS).toEqual(rowsBefore);
  });

  it('mendukung sepuluh level (5 baris + 5 kolom)', () => {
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
    const layout = buildPivotLayout(buildPivotCube(rows, fields));

    expect(layout.rowFieldCount).toBe(5);
    expect(layout.columnFieldCount).toBe(5);
    expect(layout.rowTree).toHaveLength(2);
    expect(layout.rows).toHaveLength(63);
    expect(layout.columns).toHaveLength(63);
    expect(layout.rows.filter((node) => node.kind === 'subtotal')).toHaveLength(
      30,
    );
    expect(
      layout.columns.filter((node) => node.kind === 'subtotal'),
    ).toHaveLength(30);
    expect(layout.rowHeaders.levelCount).toBe(5);
    expect(headerAt(layout.columnHeaders, 0, 0)).toMatchObject({
      path: ['a'],
      rowSpan: 1,
      colSpan: 31,
    });
    expect(headerAt(layout.columnHeaders, 4, 0)).toMatchObject({
      depth: 5,
      rowSpan: 1,
      colSpan: 1,
    });
    expect(headerAt(layout.columnHeaders, 0, 62)).toMatchObject({
      kind: 'grand-total',
      rowSpan: 5,
      colSpan: 1,
    });
  });
});
