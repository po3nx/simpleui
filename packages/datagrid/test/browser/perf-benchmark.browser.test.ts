import { describe, expect, it } from 'vitest';

declare const __RUN_PERF__: boolean;
declare const __CI__: boolean;
import '../../src/styles/grid.css';
import { normalizeColumnModel } from '../../src/model/columns.js';
import { createGridView } from '../../src/view/grid-view.js';
import { createRowRenderer } from '../../src/view/row-renderer.js';
import { applyGridFilter } from '../../src/data/filter.js';
import { applyGridSort } from '../../src/data/sort.js';
import { groupRows } from '../../src/data/grouping.js';

interface Row {
  id: number;
  name: string;
  city: string;
  total: number;
}

const CITIES = ['Jakarta', 'Bandung', 'Surabaya', 'Medan', 'Makassar'];
const ROW_COUNT = 100_000;
const SCALE = __CI__ ? 6 : 1;

const ROWS: Row[] = Array.from({ length: ROW_COUNT }, (_, index) => ({
  id: index + 1,
  name: `Nama ${String(index % 1000).padStart(4, '0')}`,
  city: CITIES[index % CITIES.length] as string,
  total: (index * 37) % 10_000,
}));

const COLUMNS = normalizeColumnModel<Row>([
  { dataField: 'name', caption: 'Nama', width: 140 },
  { dataField: 'city', caption: 'Kota', width: 120 },
  { dataField: 'total', caption: 'Total', width: 100, dataType: 'number' },
]);

function measure(fn: () => void): number {
  const started = performance.now();
  fn();
  return performance.now() - started;
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function mountGrid(rows: readonly Row[]): {
  grid: ReturnType<typeof createGridView<Row>>;
  renderer: ReturnType<typeof createRowRenderer<Row>>;
  container: HTMLElement;
} {
  const container = document.createElement('div');
  container.style.width = '720px';
  container.style.height = '400px';
  document.body.append(container);
  const grid = createGridView<Row>({
    container,
    columns: COLUMNS,
    rowCount: rows.length,
    rowHeight: 40,
  });
  const renderer = createRowRenderer<Row>({
    gridElement: grid.element,
    viewportElement: grid.viewportElement,
    spacerElement: grid.spacerElement,
    rowsElement: grid.rowsElement,
    columns: COLUMNS,
    rows,
    keyOf: (row) => row.id,
    groupBy: ['city'],
  });
  return { grid, renderer, container };
}

describe.skipIf(!__RUN_PERF__)('benchmark DataGrid 100k', () => {
  it('mengukur mount, scroll, sort, filter, group, dan memori', () => {
    const mountStarted = performance.now();
    const mounted = mountGrid(ROWS);
    const mountMs = performance.now() - mountStarted;

    const filterMs = measure(() => {
      applyGridFilter(ROWS, ['name', 'contains', 'Nama 01']);
    });
    const sortMs = measure(() => {
      applyGridSort(ROWS, [
        { selector: 'city', desc: false },
        { selector: 'total', desc: true },
      ]);
    });
    const groupMs = measure(() => {
      groupRows(ROWS, ['city', 'total'], { maxGroupCount: 10_000 });
    });

    const toggleMs = measure(() => {
      mounted.renderer.setGrouping(['city'], []);
      mounted.renderer.toggleGroup('s:Jakarta');
      mounted.renderer.setGrouping(['city'], []);
    });

    const frames: number[] = [];
    mounted.renderer.setGrouping([], []);
    for (let index = 0; index < 60; index += 1) {
      frames.push(
        measure(() => {
          mounted.grid.viewportElement.scrollTop = index * 800;
          mounted.grid.viewportElement.dispatchEvent(new Event('scroll'));
        }),
      );
    }

    const memory = (
      performance as Performance & {
        memory?: { usedJSHeapSize: number };
      }
    ).memory;
    console.log(
      JSON.stringify({
        mountMs: Number(mountMs.toFixed(1)),
        filterMs: Number(filterMs.toFixed(1)),
        sortMs: Number(sortMs.toFixed(1)),
        groupMs: Number(groupMs.toFixed(1)),
        toggleMs: Number(toggleMs.toFixed(1)),
        scrollMedianMs: Number(median(frames).toFixed(2)),
        heapMB: memory
          ? Number((memory.usedJSHeapSize / 1024 / 1024).toFixed(1))
          : null,
        rows: ROW_COUNT,
      }),
    );

    expect(mountMs).toBeLessThan(300 * SCALE);
    expect(filterMs).toBeLessThan(100 * SCALE);
    expect(sortMs).toBeLessThan(150 * SCALE);
    expect(groupMs).toBeLessThan(500 * SCALE);
    expect(toggleMs).toBeLessThan(80 * SCALE);
    expect(median(frames)).toBeLessThan(16.7 * SCALE);
    if (memory) {
      expect(memory.usedJSHeapSize).toBeLessThan(150 * 1024 * 1024);
    }

    mounted.renderer.dispose();
    mounted.grid.dispose();
    mounted.container.remove();
  });
});
