import { describe, expect, it } from 'vitest';
import {
  type PivotHeaderCell,
  type PivotHeaderGrid,
  type PivotLayout,
  type PivotLayoutAxis,
  type PivotLayoutNode,
} from './layout.js';
import { computePivotHeaderWindow } from './header-window.js';
import { computePivotWindow } from './viewport.js';

/**
 * Perf test opt-in PV-009 bagian 2 (pola sama dengan `cube-perf.test.ts`):
 * hanya berjalan dengan `RUN_PERF=1`, selain itu `describe.skip`.
 *
 * Layout sintetis dibangun tanpa cube dan tanpa data sumber: 100.000 baris x
 * 1.000 kolom dengan 5 level header di kedua poros. Yang diukur adalah biaya
 * satu kali `computePivotWindow` + `computePivotHeaderWindow`, yaitu biaya per
 * langkah scroll; pembangunan layout di luar pengukuran.
 */

const ROW_COUNT = 100_000;
const COLUMN_COUNT = 1_000;
const LEVELS = 5;
const ROW_HEIGHT = 24;
const COLUMN_WIDTH = 100;
/** Budget longgar: satu langkah scroll harus jauh di bawah frame 60 fps. */
const BUDGET_MS = 100;

const ROW_GROUPS: readonly number[] = [20_000, 2_000, 300, 30, 1];
const COLUMN_GROUPS: readonly number[] = [100, 50, 10, 2, 1];

function perfCell(
  axis: PivotLayoutAxis,
  level: number,
  index: number,
  span: number,
): PivotHeaderCell {
  return {
    kind: 'member',
    fieldId: `${axis}-${level}`,
    memberKey: `${axis}-${level}-${index}`,
    path: [`${axis}-${level}-${index}`],
    depth: level + 1,
    rowSpan: axis === 'row' ? span : 1,
    colSpan: axis === 'column' ? span : 1,
  };
}

/** Grid header berjenjang: anchor hanya di awal grup, posisi lain `null`. */
function perfGrid(
  axis: PivotLayoutAxis,
  entryCount: number,
  groupSizes: readonly number[],
): PivotHeaderGrid {
  const cells: (PivotHeaderCell | null)[][] = [];
  for (let level = 0; level < LEVELS; level += 1) {
    const row = new Array<PivotHeaderCell | null>(entryCount).fill(null);
    const size = groupSizes[level] ?? 1;
    for (let index = 0; index < entryCount; index += size) {
      const span = Math.min(size, entryCount - index);
      row[index] = perfCell(axis, level, index, span);
    }
    cells.push(row);
  }
  return { levelCount: LEVELS, cells };
}

function perfNodes(
  axis: PivotLayoutAxis,
  count: number,
): readonly PivotLayoutNode[] {
  const nodes: PivotLayoutNode[] = new Array(count);
  for (let index = 0; index < count; index += 1) {
    nodes[index] = {
      axis,
      kind: 'member',
      fieldId: `${axis}-0`,
      memberKey: `${axis}-${index}`,
      path: [`${axis}-${index}`],
      depth: 1,
      children: [],
    };
  }
  return nodes;
}

function perfLayout(): PivotLayout {
  return {
    rowFieldCount: LEVELS,
    columnFieldCount: LEVELS,
    rowTree: [],
    columnTree: [],
    rows: perfNodes('row', ROW_COUNT),
    columns: perfNodes('column', COLUMN_COUNT),
    rowHeaders: perfGrid('row', ROW_COUNT, ROW_GROUPS),
    columnHeaders: perfGrid('column', COLUMN_COUNT, COLUMN_GROUPS),
    showGrandTotals: { row: false, column: false },
    grandTotalsPosition: 'end',
    showSubtotals: false,
  };
}

describe.skipIf(process.env['RUN_PERF'] !== '1')(
  'window header 100k x 1k',
  () => {
    it('menghitung window + header ter-window di bawah budget', () => {
      const layout = perfLayout();
      const options = {
        scrollTop: 1_000_000,
        scrollLeft: 50_000,
        viewportHeight: 600,
        viewportWidth: 1_200,
        rowHeight: ROW_HEIGHT,
        columnWidth: COLUMN_WIDTH,
        overscanRows: 2,
        overscanColumns: 2,
      } as const;

      // Pemanasan: JIT dan alokasi prefix sum pertama tidak masuk pengukuran.
      computePivotHeaderWindow(layout, computePivotWindow(layout, options));

      const windowStart = performance.now();
      const window = computePivotWindow(layout, options);
      const windowEnd = performance.now();
      const header = computePivotHeaderWindow(layout, window);
      const headerEnd = performance.now();

      const windowMs = windowEnd - windowStart;
      const headerMs = headerEnd - windowEnd;
      const totalMs = headerEnd - windowStart;
      console.info(
        `[perf] window=${windowMs.toFixed(2)} ms header=${headerMs.toFixed(2)} ms total=${totalMs.toFixed(2)} ms`,
      );

      expect(window.rowEnd - window.rowStart).toBeGreaterThan(0);
      expect(window.columnEnd - window.columnStart).toBeGreaterThan(0);
      expect(header.rowHeaders.levels).toHaveLength(LEVELS);
      expect(header.columnHeaders.levels).toHaveLength(LEVELS);
      expect(
        header.rowHeaders.levels[LEVELS - 1]?.cells.length,
      ).toBeGreaterThan(0);
      expect(
        header.columnHeaders.levels[LEVELS - 1]?.cells.length,
      ).toBeGreaterThan(0);
      expect(totalMs).toBeLessThan(BUDGET_MS);
    });
  },
);
