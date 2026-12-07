import { describe, expect, it } from 'vitest';
import type { PivotField } from '../api/types.js';
import { buildPivotCube } from '../data/cube.js';
import {
  buildPivotLayout,
  type PivotHeaderCell,
  type PivotHeaderGrid,
  type PivotLayout,
  type PivotLayoutAxis,
  type PivotLayoutNode,
} from './layout.js';
import {
  computePivotHeaderWindow,
  type PivotHeaderAxisWindow,
  type PivotHeaderWindow,
} from './header-window.js';
import { computePivotWindow, type PivotWindow } from './viewport.js';

interface Sale {
  readonly region?: string | null;
  readonly city?: string | null;
  readonly year?: string | null;
  readonly quarter?: string | null;
  readonly amount?: number;
}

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

const EMPTY_GRID: PivotHeaderGrid = { levelCount: 0, cells: [] };

interface AxisSpec {
  readonly axis: PivotLayoutAxis;
  readonly entryCount: number;
  readonly levelCount: number;
  /** Ukuran grup per level; 0 atau negatif berarti level tanpa anchor. */
  readonly groupSizes: readonly number[];
}

function headerCell(
  axis: PivotLayoutAxis,
  level: number,
  index: number,
  span: number,
): PivotHeaderCell {
  return {
    kind: 'member',
    fieldId: `${axis}-field-${level}`,
    memberKey: `${axis}-${level}-${index}`,
    path: [`${axis}-${level}-${index}`],
    depth: level + 1,
    rowSpan: axis === 'column' ? 1 : span,
    colSpan: axis === 'column' ? span : 1,
  };
}

/**
 * Grid sintetis berjenjang penuh: level `l` punya anchor di kelipatan
 * `groupSizes[l]`. Span pada sumbu entri sudah benar (kolom = `colSpan`,
 * baris = `rowSpan`), sehingga bisa dipakai sebagai oracle span.
 */
function hierarchyGrid(spec: AxisSpec): PivotHeaderGrid {
  const cells: (PivotHeaderCell | null)[][] = [];
  for (let level = 0; level < spec.levelCount; level += 1) {
    const row = new Array<PivotHeaderCell | null>(spec.entryCount).fill(null);
    const size = spec.groupSizes[level] ?? 1;
    if (size > 0) {
      for (let index = 0; index < spec.entryCount; index += size) {
        const span = Math.min(size, spec.entryCount - index);
        row[index] = headerCell(spec.axis, level, index, span);
      }
    }
    cells.push(row);
  }
  return { levelCount: spec.levelCount, cells };
}

function axisNodes(
  axis: PivotLayoutAxis,
  count: number,
): readonly PivotLayoutNode[] {
  return Array.from({ length: count }, (_value, index) => ({
    axis,
    kind: 'member',
    fieldId: `${axis}-field`,
    memberKey: `${axis}-${index}`,
    path: [`${axis}-${index}`],
    depth: 1,
    children: [],
  }));
}

function syntheticLayout(
  rowSpec: AxisSpec | undefined,
  columnSpec: AxisSpec | undefined,
): PivotLayout {
  return {
    rowFieldCount: rowSpec?.levelCount ?? 0,
    columnFieldCount: columnSpec?.levelCount ?? 0,
    rowTree: [],
    columnTree: [],
    rows: axisNodes('row', rowSpec?.entryCount ?? 0),
    columns: axisNodes('column', columnSpec?.entryCount ?? 0),
    rowHeaders: rowSpec ? hierarchyGrid(rowSpec) : EMPTY_GRID,
    columnHeaders: columnSpec ? hierarchyGrid(columnSpec) : EMPTY_GRID,
    showGrandTotals: { row: false, column: false },
    grandTotalsPosition: 'end',
    showSubtotals: false,
  };
}

function columnsOnly(
  entryCount: number,
  groupSizes: readonly number[],
): PivotLayout {
  return syntheticLayout(undefined, {
    axis: 'column',
    entryCount,
    levelCount: groupSizes.length,
    groupSizes,
  });
}

function rowsOnly(
  entryCount: number,
  groupSizes: readonly number[],
): PivotLayout {
  return syntheticLayout(
    {
      axis: 'row',
      entryCount,
      levelCount: groupSizes.length,
      groupSizes,
    },
    undefined,
  );
}

/** `PivotWindow` sintetis dengan rentang persis; cukup untuk modul header. */
function fakeWindow(
  layout: PivotLayout,
  rowStart: number,
  rowEnd: number,
  columnStart: number,
  columnEnd: number,
): PivotWindow {
  return {
    rowStart,
    rowEnd,
    columnStart,
    columnEnd,
    rows: layout.rows.slice(rowStart, rowEnd),
    columns: layout.columns.slice(columnStart, columnEnd),
    rowOffset: rowStart * 20,
    columnOffset: columnStart * 100,
    totalHeight: layout.rows.length * 20,
    totalWidth: layout.columns.length * 100,
    rowCount: layout.rows.length,
    columnCount: layout.columns.length,
    scrollTop: rowStart * 20,
    scrollLeft: columnStart * 100,
    hasMoreRowsBefore: rowStart > 0,
    hasMoreRowsAfter: rowEnd < layout.rows.length,
    hasMoreColumnsBefore: columnStart > 0,
    hasMoreColumnsAfter: columnEnd < layout.columns.length,
  };
}

function spanOf(axis: PivotLayoutAxis, cell: PivotHeaderCell): number {
  return axis === 'column' ? cell.colSpan : cell.rowSpan;
}

interface ExpectedCell {
  readonly cell: PivotHeaderCell;
  readonly start: number;
  readonly span: number;
  readonly clippedBefore: boolean;
  readonly clippedAfter: boolean;
  readonly originalStart: number;
  readonly originalSpan: number;
}

/**
 * Oracle independen: pindai SELURUH grid penuh lalu klip setiap anchor yang
 * beririsan dengan `[start, end)`. Modul produksi hanya memindai window, jadi
 * kecocokan keduanya membuktikan hasil window benar.
 */
function expectedLevel(
  axis: PivotLayoutAxis,
  cells: readonly (PivotHeaderCell | null)[],
  start: number,
  end: number,
): ExpectedCell[] {
  const output: ExpectedCell[] = [];
  for (let index = 0; index < cells.length; index += 1) {
    const cell = cells[index];
    if (cell === undefined || cell === null) continue;
    const span = spanOf(axis, cell);
    const originalEnd = index + span;
    if (originalEnd <= start || index >= end) continue;
    const visibleStart = Math.max(index, start);
    const visibleEnd = Math.min(originalEnd, end);
    output.push({
      cell,
      start: visibleStart,
      span: visibleEnd - visibleStart,
      clippedBefore: index < start,
      clippedAfter: originalEnd > end,
      originalStart: index,
      originalSpan: span,
    });
  }
  return output;
}

function expectMatchesFullHeader(
  axisWindow: PivotHeaderAxisWindow,
  grid: PivotHeaderGrid,
  axis: PivotLayoutAxis,
): void {
  expect(axisWindow.levels).toHaveLength(grid.levelCount);
  for (let level = 0; level < grid.levelCount; level += 1) {
    const levelWindow = axisWindow.levels[level];
    expect(levelWindow?.level).toBe(level);
    expect(levelWindow?.cells).toEqual(
      expectedLevel(
        axis,
        grid.cells[level] ?? [],
        axisWindow.start,
        axisWindow.end,
      ),
    );
  }
}

/**
 * Pastikan setiap posisi window tercover tepat sekali saat `rowSpan`/`colSpan`
 * (sumbu level header) diterapkan, sehingga renderer tidak butuh placeholder
 * `null`. Melempar lewat `expect` bila ada lubang atau tumpang tindih.
 */
function expectRenderable(
  axisWindow: PivotHeaderAxisWindow,
  axis: PivotLayoutAxis,
): void {
  const levels = axisWindow.levels;
  const covered = levels.map(() => new Map<number, number>());
  for (const levelWindow of levels) {
    for (const item of levelWindow.cells) {
      expect(item).not.toBeNull();
      const levelSpan =
        axis === 'column' ? item.cell.rowSpan : item.cell.colSpan;
      const lastLevel = Math.min(levels.length, levelWindow.level + levelSpan);
      for (let level = levelWindow.level; level < lastLevel; level += 1) {
        const map = covered[level] as Map<number, number>;
        for (
          let index = item.start;
          index < item.start + item.span;
          index += 1
        ) {
          map.set(index, (map.get(index) ?? 0) + 1);
        }
      }
    }
  }
  for (let level = 0; level < levels.length; level += 1) {
    const map = covered[level] as Map<number, number>;
    for (let index = axisWindow.start; index < axisWindow.end; index += 1) {
      expect(map.get(index)).toBe(1);
    }
  }
}

function anchors(result: PivotHeaderAxisWindow, level: number): number[] {
  return (result.levels[level]?.cells ?? []).map((item) => item.originalStart);
}

function tuples(axisWindow: PivotHeaderAxisWindow, level: number): number[][] {
  return (axisWindow.levels[level]?.cells ?? []).map((item) => [
    item.originalStart,
    item.start,
    item.span,
    item.clippedBefore ? 1 : 0,
    item.clippedAfter ? 1 : 0,
  ]);
}

describe('computePivotHeaderWindow — klip span pada poros kolom', () => {
  it('span yang mulai sebelum columnStart tetap muncul dengan span terklip dan start absolut', () => {
    const layout = columnsOnly(24, [12, 4, 1]);
    const result = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 0, 5, 19),
    );

    expect(result.columnHeaders.start).toBe(5);
    expect(result.columnHeaders.end).toBe(19);
    expect(tuples(result.columnHeaders, 0)).toEqual([
      [0, 5, 7, 1, 0],
      [12, 12, 7, 0, 1],
    ]);
    expect(tuples(result.columnHeaders, 1)).toEqual([
      [4, 5, 3, 1, 0],
      [8, 8, 4, 0, 0],
      [12, 12, 4, 0, 0],
      [16, 16, 3, 0, 1],
    ]);

    const first = result.columnHeaders.levels[0]?.cells[0];
    expect(first?.cell).toBe(layout.columnHeaders.cells[0]?.[0]);
    expect(first?.cell.colSpan).toBe(12);
    expect(first?.span).toBe(7);
  });

  it('span yang berakhir setelah columnEnd terklip ke tepi kanan window', () => {
    const layout = columnsOnly(24, [12, 4, 1]);
    const result = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 0, 0, 10),
    );

    expect(tuples(result.columnHeaders, 0)).toEqual([[0, 0, 10, 0, 1]]);
    const level1 = result.columnHeaders.levels[1]?.cells ?? [];
    expect(
      level1.map((item) => [item.originalStart, item.start, item.span]),
    ).toEqual([
      [0, 0, 4],
      [4, 4, 4],
      [8, 8, 2],
    ]);
    expect(level1[2]?.clippedBefore).toBe(false);
    expect(level1[2]?.clippedAfter).toBe(true);
  });

  it('span selebar penuh window tidak diberi tanda klip', () => {
    const layout = columnsOnly(24, [12, 4, 1]);
    const result = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 0, 0, 12),
    );

    const level0 = result.columnHeaders.levels[0]?.cells ?? [];
    expect(level0).toHaveLength(1);
    expect(level0[0]).toMatchObject({
      start: 0,
      span: 12,
      clippedBefore: false,
      clippedAfter: false,
      originalStart: 0,
      originalSpan: 12,
    });
  });

  it('span yang menyeberang kedua tepi window menjadi satu sel terklip', () => {
    const layout = columnsOnly(24, [12, 4, 1]);
    const result = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 0, 13, 17),
    );

    const level0 = result.columnHeaders.levels[0]?.cells ?? [];
    expect(level0).toHaveLength(1);
    expect(level0[0]).toMatchObject({
      start: 13,
      span: 4,
      clippedBefore: true,
      clippedAfter: true,
      originalStart: 12,
      originalSpan: 12,
    });
  });

  it('sel yang seluruhnya di luar window dibuang', () => {
    const layout = columnsOnly(24, [12, 4, 1]);
    const result = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 0, 12, 16),
    );

    expect(anchors(result.columnHeaders, 0)).toEqual([12]);
    // Anchor level 1 di 8 berakhir tepat di 12 (batas eksklusif) dan anchor
    // 16 mulai tepat di akhir window: keduanya di luar.
    expect(anchors(result.columnHeaders, 1)).toEqual([12]);
    expect(anchors(result.columnHeaders, 2)).toEqual([12, 13, 14, 15]);
  });

  it('window lebih besar dari seluruh konten mengembalikan semua sel tanpa klip', () => {
    const layout = columnsOnly(24, [12, 4, 1]);
    const result = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 0, -5, 50),
    );

    expect(result.columnHeaders.start).toBe(0);
    expect(result.columnHeaders.end).toBe(24);
    expect(anchors(result.columnHeaders, 0)).toEqual([0, 12]);
    expect(anchors(result.columnHeaders, 2)).toHaveLength(24);
    for (const level of result.columnHeaders.levels) {
      for (const item of level.cells) {
        expect(item.clippedBefore).toBe(false);
        expect(item.clippedAfter).toBe(false);
      }
    }
  });
});

describe('computePivotHeaderWindow — klip span pada poros baris', () => {
  it('header baris memakai rowSpan dan klip di kedua tepi', () => {
    const layout = rowsOnly(10, [5, 1]);
    const result = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 3, 8, 0, 0),
    );

    expect(result.rowHeaders.start).toBe(3);
    expect(result.rowHeaders.end).toBe(8);
    expect(tuples(result.rowHeaders, 0)).toEqual([
      [0, 3, 2, 1, 0],
      [5, 5, 3, 0, 1],
    ]);
    expect(anchors(result.rowHeaders, 1)).toEqual([3, 4, 5, 6, 7]);

    const first = result.rowHeaders.levels[0]?.cells[0];
    expect(first?.cell.rowSpan).toBe(5);
    expect(first?.span).toBe(2);
    expect(first?.cell.colSpan).toBe(1);
  });

  it('header baris dengan span penuh window tidak terklip', () => {
    const layout = rowsOnly(5, [5]);
    const result = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 5, 0, 0),
    );

    expect(tuples(result.rowHeaders, 0)).toEqual([[0, 0, 5, 0, 0]]);
    expectRenderable(result.rowHeaders, 'row');
  });
});

describe('computePivotHeaderWindow — window kosong', () => {
  function twoLevelLayout(): PivotLayout {
    return syntheticLayout(
      { axis: 'row', entryCount: 10, levelCount: 2, groupSizes: [2, 1] },
      { axis: 'column', entryCount: 10, levelCount: 2, groupSizes: [2, 1] },
    );
  }

  it('window baris kosong tidak error dan tidak menghasilkan sel', () => {
    const layout = twoLevelLayout();
    const result = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 4, 4, 2, 6),
      { headerRowHeight: 20, headerColumnWidth: 50 },
    );

    expect(result.rowHeaders.start).toBe(4);
    expect(result.rowHeaders.end).toBe(4);
    for (const level of result.rowHeaders.levels) {
      expect(level.cells).toEqual([]);
    }
    // Poros kolom tetap ter-window normal.
    expect((result.columnHeaders.levels[1]?.cells ?? []).length).toBe(4);
    // Sticky bersifat struktural, tidak ikut kosong.
    expect(result.sticky).toMatchObject({ stickyTop: 40, stickyLeft: 100 });
  });

  it('window kolom kosong tidak menghasilkan sel header kolom', () => {
    const layout = twoLevelLayout();
    const result = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 2, 6, 5, 5),
    );

    expect(result.columnHeaders.start).toBe(5);
    expect(result.columnHeaders.end).toBe(5);
    for (const level of result.columnHeaders.levels) {
      expect(level.cells).toEqual([]);
    }
    expect((result.rowHeaders.levels[1]?.cells ?? []).length).toBe(4);
  });

  it('window kosong pada kedua poros tidak error dan tidak punya sel', () => {
    const layout = twoLevelLayout();
    const result = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 2, 2, 2, 2),
    );

    expect(
      result.rowHeaders.levels.every((level) => level.cells.length === 0),
    ).toBe(true);
    expect(
      result.columnHeaders.levels.every((level) => level.cells.length === 0),
    ).toBe(true);
    expect(result.sticky.hasCorner).toBe(true);
  });

  it('layout tanpa field (hanya grand total) tidak punya header maupun sticky', () => {
    const cube = buildPivotCube(
      [{ amount: 5 }],
      [
        {
          id: 'amount',
          dataField: 'amount',
          caption: 'Nilai',
          area: 'data',
        },
      ],
    );
    const layout = buildPivotLayout(cube);
    const window = computePivotWindow(layout, {
      scrollTop: 0,
      scrollLeft: 0,
      viewportHeight: 100,
      viewportWidth: 100,
      rowHeight: 20,
      columnWidth: 100,
    });
    const result = computePivotHeaderWindow(layout, window);

    expect(layout.rows).toHaveLength(1);
    expect(layout.columns).toHaveLength(1);
    expect(result.rowHeaders.levelCount).toBe(0);
    expect(result.rowHeaders.levels).toEqual([]);
    expect(result.columnHeaders.levelCount).toBe(0);
    expect(result.columnHeaders.levels).toEqual([]);
    expect(result.sticky).toMatchObject({
      stickyTop: 0,
      stickyLeft: 0,
      stickyRowLevels: 0,
      stickyColumnLevels: 0,
      hasCorner: false,
    });
  });
});

describe('computePivotHeaderWindow — level tersembunyi dan anchor tepi', () => {
  it('level yang seluruhnya kolaps tidak menghasilkan posisi null', () => {
    const entryCount = 24;
    const levelCount = 3;
    const firstLevel = new Array<PivotHeaderCell | null>(entryCount).fill(null);
    firstLevel[0] = {
      kind: 'grand-total',
      fieldId: '',
      memberKey: '',
      path: [],
      depth: 0,
      rowSpan: levelCount,
      colSpan: entryCount,
    };
    const cells: (PivotHeaderCell | null)[][] = [
      firstLevel,
      ...Array.from({ length: levelCount - 1 }, () =>
        new Array<PivotHeaderCell | null>(entryCount).fill(null),
      ),
    ];
    const layout: PivotLayout = {
      rowFieldCount: 0,
      columnFieldCount: 3,
      rowTree: [],
      columnTree: [],
      rows: [],
      columns: axisNodes('column', entryCount),
      rowHeaders: EMPTY_GRID,
      columnHeaders: { levelCount, cells },
      showGrandTotals: { row: false, column: true },
      grandTotalsPosition: 'end',
      showSubtotals: false,
    };
    const result = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 0, 5, 10),
    );

    expect(tuples(result.columnHeaders, 0)).toEqual([[0, 5, 5, 1, 1]]);
    expect(result.columnHeaders.levels[1]?.cells).toEqual([]);
    expect(result.columnHeaders.levels[2]?.cells).toEqual([]);
    expectRenderable(result.columnHeaders, 'column');
  });

  it('anchor yang berakhir sebelum window tidak ikut saat scan mundur', () => {
    const group = (index: number, span: number): PivotHeaderCell => ({
      kind: 'member',
      fieldId: 'kolom',
      memberKey: `g-${index}`,
      path: [`g-${index}`],
      depth: 1,
      rowSpan: 1,
      colSpan: span,
    });
    const own: PivotHeaderCell = {
      kind: 'member',
      fieldId: 'kolom',
      memberKey: 'own',
      path: ['own'],
      depth: 1,
      rowSpan: 2,
      colSpan: 4,
    };
    const cells: (PivotHeaderCell | null)[][] = [
      [group(0, 2), null, own, null, null, null],
      [group(0, 2), null, null, null, null, null],
    ];
    const layout: PivotLayout = {
      rowFieldCount: 0,
      columnFieldCount: 2,
      rowTree: [],
      columnTree: [],
      rows: [],
      columns: axisNodes('column', 6),
      rowHeaders: EMPTY_GRID,
      columnHeaders: { levelCount: 2, cells },
      showGrandTotals: { row: false, column: false },
      grandTotalsPosition: 'end',
      showSubtotals: false,
    };

    const middle = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 0, 4, 6),
    );
    expect(anchors(middle.columnHeaders, 0)).toEqual([2]);
    expect(middle.columnHeaders.levels[1]?.cells).toEqual([]);

    const overlapping = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 0, 1, 6),
    );
    expect(tuples(overlapping.columnHeaders, 1)).toEqual([[0, 1, 1, 1, 0]]);
  });

  it('rentang window di luar batas dijepit dan rentang terbalik aman', () => {
    const layout = rowsOnly(10, [2, 1]);
    const clamped = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, -10, 999, 0, 0),
    );

    expect(clamped.rowHeaders.start).toBe(0);
    expect(clamped.rowHeaders.end).toBe(10);
    expect(anchors(clamped.rowHeaders, 0)).toEqual([0, 2, 4, 6, 8]);

    const reversed = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 7, 3, 0, 0),
    );
    expect(reversed.rowHeaders.start).toBe(7);
    expect(reversed.rowHeaders.end).toBe(7);
    expect(
      reversed.rowHeaders.levels.every((level) => level.cells.length === 0),
    ).toBe(true);
  });
});

describe('computePivotHeaderWindow — metadata sticky', () => {
  function layoutFor(rowLevels: number, columnLevels: number): PivotLayout {
    return syntheticLayout(
      { axis: 'row', entryCount: 5, levelCount: rowLevels, groupSizes: [] },
      {
        axis: 'column',
        entryCount: 5,
        levelCount: columnLevels,
        groupSizes: [],
      },
    );
  }

  it('metadata sticky benar untuk header satu level', () => {
    const layout = layoutFor(1, 1);
    const result = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 5, 0, 5),
      { headerRowHeight: 30, headerColumnWidth: 88 },
    );

    expect(result.sticky).toEqual({
      stickyTop: 30,
      stickyLeft: 88,
      stickyRowLevels: 1,
      stickyColumnLevels: 1,
      hasCorner: true,
      cornerWidth: 88,
      cornerHeight: 30,
    });
  });

  it('metadata sticky multi-level menjumlah seluruh level per poros', () => {
    const layout = layoutFor(3, 5);
    const result = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 5, 0, 5),
      { headerRowHeight: 20, headerColumnWidth: 100 },
    );

    expect(result.sticky).toMatchObject({
      stickyTop: 100,
      stickyLeft: 300,
      stickyColumnLevels: 5,
      stickyRowLevels: 3,
      hasCorner: true,
      cornerWidth: 300,
      cornerHeight: 100,
    });
  });

  it('sticky parsial hanya menghitung level yang diminta', () => {
    const layout = layoutFor(4, 4);
    const result = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 5, 0, 5),
      {
        headerRowHeight: 10,
        headerColumnWidth: 50,
        stickyColumnLevels: 1,
        stickyRowLevels: 2,
      },
    );

    expect(result.sticky).toMatchObject({
      stickyTop: 10,
      stickyLeft: 100,
      stickyColumnLevels: 1,
      stickyRowLevels: 2,
      hasCorner: true,
      cornerWidth: 100,
      cornerHeight: 10,
    });
  });

  it('tanpa level atau ukuran nol tidak ada corner', () => {
    const layout = layoutFor(2, 2);
    const none = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 5, 0, 5),
      { stickyRowLevels: 0, stickyColumnLevels: 0 },
    );
    expect(none.sticky).toMatchObject({
      stickyTop: 0,
      stickyLeft: 0,
      hasCorner: false,
      cornerWidth: 0,
      cornerHeight: 0,
    });

    const zeroHeight = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 5, 0, 5),
      { headerRowHeight: 0 },
    );
    expect(zeroHeight.sticky).toMatchObject({
      stickyTop: 0,
      stickyLeft: 240,
      hasCorner: false,
    });
  });

  it('sticky memakai default internal dan menjepit level berlebih', () => {
    const layout = layoutFor(2, 3);
    const defaults = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 5, 0, 5),
    );
    expect(defaults.sticky).toMatchObject({
      stickyTop: 72,
      stickyLeft: 240,
      stickyRowLevels: 2,
      stickyColumnLevels: 3,
    });

    const clamped = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 5, 0, 5),
      {
        stickyRowLevels: 99,
        stickyColumnLevels: 1,
        headerRowHeight: Number.NaN,
        headerColumnWidth: -20,
      },
    );
    expect(clamped.sticky).toMatchObject({
      stickyTop: 24,
      stickyLeft: 0,
      stickyRowLevels: 2,
      stickyColumnLevels: 1,
      hasCorner: false,
    });

    const nonFiniteLevels = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 5, 0, 5),
      {
        stickyRowLevels: Number.NaN,
        stickyColumnLevels: Number.POSITIVE_INFINITY,
      },
    );
    expect(nonFiniteLevels.sticky).toMatchObject({
      stickyRowLevels: 2,
      stickyColumnLevels: 3,
    });

    const fractional = computePivotHeaderWindow(
      layout,
      fakeWindow(layout, 0, 5, 0, 5),
      { stickyRowLevels: 1.9, stickyColumnLevels: 2.2 },
    );
    expect(fractional.sticky).toMatchObject({
      stickyRowLevels: 1,
      stickyColumnLevels: 2,
      stickyLeft: 120,
      stickyTop: 48,
    });
  });
});

describe('computePivotHeaderWindow — integrasi viewport', () => {
  function expectWindowMatches(
    result: PivotHeaderWindow,
    layout: PivotLayout,
  ): void {
    expectMatchesFullHeader(result.rowHeaders, layout.rowHeaders, 'row');
    expectMatchesFullHeader(
      result.columnHeaders,
      layout.columnHeaders,
      'column',
    );
    expectRenderable(result.rowHeaders, 'row');
    expectRenderable(result.columnHeaders, 'column');
  }

  it('integrasi cube kecil: header window cocok dengan irisan header penuh', () => {
    const layout = buildPivotLayout(buildPivotCube(SALE_ROWS, SALE_FIELDS));
    const window = computePivotWindow(layout, {
      scrollTop: 40,
      scrollLeft: 130,
      viewportHeight: 80,
      viewportWidth: 210,
      rowHeight: 20,
      columnWidth: 100,
      overscanRows: 1,
      overscanColumns: 1,
    });
    const result = computePivotHeaderWindow(layout, window, {
      headerRowHeight: 22,
      headerColumnWidth: 110,
    });

    expect(result.rowHeaders.start).toBe(window.rowStart);
    expect(result.rowHeaders.end).toBe(window.rowEnd);
    expect(result.columnHeaders.start).toBe(window.columnStart);
    expect(result.columnHeaders.end).toBe(window.columnEnd);
    expectWindowMatches(result, layout);
    expect(result.sticky).toMatchObject({
      stickyTop: layout.columnHeaders.levelCount * 22,
      stickyLeft: layout.rowHeaders.levelCount * 110,
    });
  });

  it('indeks absolut konsisten untuk scroll di tengah dan dengan overscan', () => {
    const layout = columnsOnly(100, [10, 1]);
    const window = computePivotWindow(layout, {
      scrollTop: 0,
      scrollLeft: 250,
      viewportHeight: 100,
      viewportWidth: 100,
      rowHeight: 20,
      columnWidth: 10,
      overscanColumns: 2,
    });
    const result = computePivotHeaderWindow(layout, window);

    expect(window.columnStart).toBe(23);
    expect(window.columnEnd).toBe(37);
    expect(result.columnHeaders.start).toBe(23);
    expect(result.columnHeaders.end).toBe(37);
    expect(anchors(result.columnHeaders, 1)).toEqual(
      Array.from({ length: 14 }, (_value, index) => 23 + index),
    );
    for (const item of result.columnHeaders.levels[1]?.cells ?? []) {
      expect(item.start).toBe(item.originalStart);
      expect(item.start).toBeGreaterThanOrEqual(window.columnStart);
      expect(item.start).toBeLessThan(window.columnEnd);
      expect(item.cell.path).toEqual([`column-1-${item.originalStart}`]);
      expect(layout.columns[item.originalStart]).toBeDefined();
    }

    const farWindow = computePivotWindow(layout, {
      scrollTop: 0,
      scrollLeft: 750,
      viewportHeight: 100,
      viewportWidth: 100,
      rowHeight: 20,
      columnWidth: 10,
      overscanColumns: 2,
    });
    const far = computePivotHeaderWindow(layout, farWindow);
    expect(far.columnHeaders.start).toBe(73);
    expect(far.columnHeaders.end).toBe(87);
    expect(anchors(far.columnHeaders, 1)[0]).toBe(73);
  });

  it('window lebih besar dari viewport tetap menghasilkan header yang renderable', () => {
    const layout = buildPivotLayout(buildPivotCube(SALE_ROWS, SALE_FIELDS), {
      expandedColumns: [['2024']],
    });
    const window = computePivotWindow(layout, {
      scrollTop: 0,
      scrollLeft: 0,
      viewportHeight: 500,
      viewportWidth: 500,
      rowHeight: 20,
      columnWidth: 80,
    });
    const result = computePivotHeaderWindow(layout, window);

    expect(window.rowStart).toBe(0);
    expect(window.rowEnd).toBe(layout.rows.length);
    expect(result.rowHeaders.start).toBe(0);
    expect(result.rowHeaders.end).toBe(layout.rows.length);
    expectWindowMatches(result, layout);
  });
});
