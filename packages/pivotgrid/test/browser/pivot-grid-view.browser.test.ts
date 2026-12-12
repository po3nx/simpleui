import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { PivotField } from '../../src/api/types.js';
import { buildPivotCube, type PivotCube } from '../../src/data/cube.js';
import {
  buildPivotLayout,
  type PivotHeaderCell,
  type PivotLayout,
  type PivotLayoutAxis,
  type PivotLayoutNode,
} from '../../src/model/layout.js';
import {
  createPivotGridView,
  type PivotGridView,
  type PivotGridViewOptions,
} from '../../src/view/pivot-grid-view.js';

interface Sale {
  readonly region?: string | null;
  readonly city?: string | null;
  readonly year?: string | null;
  readonly quarter?: string | null;
  readonly amount?: number | null;
  readonly qty?: number | null;
}

const SALE_FIELDS: readonly PivotField<Sale>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'quarter', dataField: 'quarter', caption: 'Kuartal', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];

const SALE_ROWS: readonly Sale[] = [
  { region: 'A', city: 'X', year: '2024', quarter: 'Q1', amount: 10 },
  { region: 'A', city: 'X', year: '2024', quarter: 'Q2', amount: 20 },
  { region: 'A', city: 'Y', year: '2025', quarter: 'Q1', amount: 5 },
  { region: 'B', city: 'Z', year: '2024', quarter: 'Q1', amount: 40 },
  { region: null, city: null, year: '2025', quarter: 'Q2', amount: 1 },
];

const SIMPLE_FIELDS: readonly PivotField<Sale>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];

const SIMPLE_ROWS: readonly Sale[] = [
  { region: 'A', year: '2024', amount: 10 },
  { region: 'A', year: '2025', amount: 20 },
  { region: 'B', year: '2024', amount: 30 },
  { region: 'B', year: '2025', amount: 40 },
];

const mounted: {
  readonly container: HTMLElement;
  readonly view: PivotGridView;
}[] = [];

function mount(
  cube: PivotCube,
  options: Partial<Omit<PivotGridViewOptions, 'container' | 'cube'>> = {},
): { container: HTMLElement; view: PivotGridView } {
  const container = document.createElement('div');
  document.body.append(container);
  const view = createPivotGridView({ container, cube, ...options });
  mounted.push({ container, view });
  return { container, view };
}

function queryAll(root: ParentNode, selector: string): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(selector)];
}

/**
 * Container yang benar-benar dapat digulir: diberi ukuran + `overflow: auto`
 * sebelum root dipasang, sehingga scrollbar native ikut diuji.
 */
function mountScrollable(
  cube: PivotCube,
  options: Partial<Omit<PivotGridViewOptions, 'container' | 'cube'>> = {},
  size: { height?: number; width?: number } = {},
): { container: HTMLElement; view: PivotGridView } {
  const container = document.createElement('div');
  container.style.overflow = 'auto';
  if (size.height !== undefined) container.style.height = `${size.height}px`;
  if (size.width !== undefined) container.style.width = `${size.width}px`;
  document.body.append(container);
  const view = createPivotGridView({ container, cube, ...options });
  mounted.push({ container, view });
  return { container, view };
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

/** Tunggu dua frame: satu untuk render rAF, satu untuk event scroll native. */
async function settle(): Promise<void> {
  await nextFrame();
  await nextFrame();
}

function texts(elements: readonly HTMLElement[]): string[] {
  return elements.map((element) => element.textContent ?? '');
}

function group(
  view: PivotGridView,
  part: 'header' | 'body',
): HTMLElement | null {
  return view.element.querySelector<HTMLElement>(
    `.sui-pivot__${part}[role="rowgroup"]`,
  );
}

function rows(view: PivotGridView, part: 'header' | 'body'): HTMLElement[] {
  const element = group(view, part);
  return element === null ? [] : queryAll(element, '[role="row"]');
}

function bodyRows(view: PivotGridView): HTMLElement[] {
  return rows(view, 'body');
}

function cells(
  view: PivotGridView,
  part: 'header' | 'body',
  role: 'columnheader' | 'rowheader' | 'gridcell',
): HTMLElement[] {
  const element = group(view, part);
  return element === null ? [] : queryAll(element, `[role="${role}"]`);
}

function rowSpanOf(element: HTMLElement): string | null {
  return element.getAttribute('aria-rowspan');
}

function colSpanOf(element: HTMLElement): string | null {
  return element.getAttribute('aria-colspan');
}

function syntheticNode(axis: PivotLayoutAxis, key: string): PivotLayoutNode {
  return {
    axis,
    kind: 'member',
    fieldId: axis === 'row' ? 'row' : 'column',
    memberKey: key,
    path: [key],
    depth: 1,
    children: [],
  };
}

function syntheticHeaderCell(
  axis: PivotLayoutAxis,
  key: string,
): PivotHeaderCell {
  return {
    kind: 'member',
    fieldId: axis === 'row' ? 'row' : 'column',
    memberKey: key,
    path: [key],
    depth: 1,
    rowSpan: 1,
    colSpan: 1,
  };
}

/**
 * Layout satu level + cube kosong untuk menguji geometri window tanpa
 * membangun ratusan ribu sel cube. `getCell` selalu `undefined`, jadi teks sel
 * data kosong; jumlah elemen DOM tetap dapat dihitung.
 */
function syntheticGrid(
  rowCount: number,
  columnCount: number,
): { layout: PivotLayout; cube: PivotCube } {
  const rows = Array.from({ length: rowCount }, (_, index) =>
    syntheticNode('row', `R${index}`),
  );
  const columns = Array.from({ length: columnCount }, (_, index) =>
    syntheticNode('column', `C${index}`),
  );
  const cube: PivotCube = {
    cells: new Map(),
    rowFields: [],
    columnFields: [],
    measures: [{ id: 'amount', caption: 'Nilai', area: 'data' }],
    rowMembers: new Map(),
    columnMembers: new Map(),
    grandTotal: { rowPath: [], columnPath: [], values: {}, count: 0 },
    getCell: () => undefined,
  };
  return {
    cube,
    layout: {
      rowFieldCount: 1,
      columnFieldCount: 1,
      rowTree: rows,
      columnTree: columns,
      rows,
      columns,
      rowHeaders: {
        levelCount: 1,
        cells: [
          rows.map((_, index) => syntheticHeaderCell('row', `R${index}`)),
        ],
      },
      columnHeaders: {
        levelCount: 1,
        cells: [
          columns.map((_, index) => syntheticHeaderCell('column', `C${index}`)),
        ],
      },
      showGrandTotals: { row: false, column: false },
      grandTotalsPosition: 'end',
      showSubtotals: false,
    },
  };
}

afterEach(() => {
  for (const { container, view } of mounted) {
    view.destroy();
    container.remove();
  }
  mounted.length = 0;
});

describe('PivotGridView — struktur DOM', () => {
  it('membentuk satu corner, header bertingkat, dan sel data rows x columns', () => {
    const cube = buildPivotCube(SIMPLE_ROWS, SIMPLE_FIELDS);
    const { view } = mount(cube, {
      layoutOptions: { showGrandTotals: false },
    });

    expect(view.element.getAttribute('role')).toBe('grid');
    expect(view.element.getAttribute('aria-label')).toBe('Pivot grid');
    expect(view.element.getAttribute('aria-rowcount')).toBe('3');
    expect(view.element.getAttribute('aria-colcount')).toBe('3');

    expect(
      view.element.querySelectorAll('[data-pivot-part="corner"]'),
    ).toHaveLength(1);
    expect(group(view, 'header')).not.toBeNull();
    expect(group(view, 'body')).not.toBeNull();

    expect(rows(view, 'header')).toHaveLength(1);
    expect(rows(view, 'body')).toHaveLength(2);
    expect(texts(cells(view, 'header', 'columnheader'))).toEqual([
      '2024',
      '2025',
    ]);
    expect(texts(cells(view, 'body', 'rowheader'))).toEqual(['A', 'B']);
    expect(texts(cells(view, 'body', 'gridcell'))).toEqual([
      '10',
      '20',
      '30',
      '40',
    ]);

    const firstDataRow = rows(view, 'body')[0] as HTMLElement;
    expect(firstDataRow.getAttribute('aria-rowindex')).toBe('2');
    const dataCells = queryAll(firstDataRow, '[role="gridcell"]');
    expect(dataCells.map((cell) => cell.getAttribute('aria-colindex'))).toEqual(
      ['2', '3'],
    );
    expect(
      cells(view, 'header', 'columnheader').map((cell) =>
        cell.getAttribute('aria-colindex'),
      ),
    ).toEqual(['2', '3']);
    expect(
      colSpanOf(cells(view, 'header', 'columnheader')[0] as HTMLElement),
    ).toBe('1');
    expect(
      rowSpanOf(cells(view, 'header', 'columnheader')[0] as HTMLElement),
    ).toBe('1');
  });

  it('menghitung aria-rowcount/aria-colcount termasuk header grand total', () => {
    const cube = buildPivotCube(SIMPLE_ROWS, SIMPLE_FIELDS);
    const { view } = mount(cube);

    // 1 baris header + A/B/grand total; 1 kolom header + 2024/2025/grand total.
    expect(view.element.getAttribute('aria-rowcount')).toBe('4');
    expect(view.element.getAttribute('aria-colcount')).toBe('4');
    expect(rows(view, 'body')).toHaveLength(3);
    expect(cells(view, 'body', 'gridcell')).toHaveLength(9);

    expect(texts(cells(view, 'body', 'rowheader'))).toEqual([
      'A',
      'B',
      'Grand total',
    ]);
    expect(texts(cells(view, 'header', 'columnheader'))).toEqual([
      '2024',
      '2025',
      'Grand total',
    ]);
    expect(
      view.element.querySelectorAll('[data-pivot-kind="grand-total"]'),
    ).toHaveLength(2);
  });

  it('memakai span header dua level dan melewati posisi null', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const layout = buildPivotLayout(cube);
    const { view } = mount(cube, { layout });

    expect(view.element.getAttribute('aria-rowcount')).toBe(
      String(layout.columnHeaders.levelCount + layout.rows.length),
    );
    expect(view.element.getAttribute('aria-colcount')).toBe(
      String(layout.rowHeaders.levelCount + layout.columns.length),
    );

    const headerRows = rows(view, 'header');
    expect(headerRows).toHaveLength(2);

    // Level 0 hanya 3 sel (2024, 2025, grand total) walau ada 7 kolom; posisi
    // yang tertutup colSpan tidak dirender sebagai sel kosong.
    const level0 = queryAll(
      headerRows[0] as HTMLElement,
      '[role="columnheader"]',
    );
    expect(texts(level0)).toEqual(['2024', '2025', 'Grand total']);
    expect(level0.map(colSpanOf)).toEqual(['3', '3', '1']);
    expect(level0.map(rowSpanOf)).toEqual(['1', '1', '2']);
    // Kolom absolut: entri 0, 3, dan 6 (dua kolom header baris di kiri).
    expect(level0.map((cell) => cell.getAttribute('aria-colindex'))).toEqual([
      '3',
      '6',
      '9',
    ]);

    const level1 = queryAll(
      headerRows[1] as HTMLElement,
      '[role="columnheader"]',
    );
    expect(texts(level1)).toEqual(['Q1', 'Q2', '2024', 'Q1', 'Q2', '2025']);

    // Baris data pertama: A (rowSpan 3) + X; baris kedua hanya Y karena
    // posisi level 0 untuk A ditutupi rowSpan.
    const dataRows = rows(view, 'body');
    const firstRowHeaders = queryAll(
      dataRows[0] as HTMLElement,
      '[role="rowheader"]',
    );
    expect(texts(firstRowHeaders)).toEqual(['A', 'X']);
    expect(rowSpanOf(firstRowHeaders[0] as HTMLElement)).toBe('3');
    expect(colSpanOf(firstRowHeaders[0] as HTMLElement)).toBe('1');
    expect(colSpanOf(firstRowHeaders[1] as HTMLElement)).toBe('1');
    expect(
      queryAll(dataRows[1] as HTMLElement, '[role="rowheader"]'),
    ).toHaveLength(1);
    expect(
      texts(queryAll(dataRows[1] as HTMLElement, '[role="rowheader"]')),
    ).toEqual(['Y']);

    const expectedColumnHeaders = layout.columnHeaders.cells.reduce(
      (total, level) => total + level.filter((cell) => cell !== null).length,
      0,
    );
    const expectedRowHeaders = layout.rowHeaders.cells.reduce(
      (total, level) => total + level.filter((cell) => cell !== null).length,
      0,
    );
    expect(cells(view, 'header', 'columnheader')).toHaveLength(
      expectedColumnHeaders,
    );
    expect(cells(view, 'body', 'rowheader')).toHaveLength(expectedRowHeaders);
    expect(cells(view, 'body', 'gridcell')).toHaveLength(
      layout.rows.length * layout.columns.length,
    );

    const corner = view.element.querySelector<HTMLElement>(
      '[data-pivot-part="corner"]',
    );
    expect(corner?.getAttribute('data-row-span')).toBe('2');
    expect(corner?.getAttribute('data-col-span')).toBe('2');
  });

  it('merender sel sparse sebagai teks kosong tanpa error', () => {
    const rows: readonly Sale[] = [
      { region: 'A', year: '2024', amount: 10 },
      { region: 'B', year: '2025', amount: 20 },
    ];
    const cube = buildPivotCube(rows, SIMPLE_FIELDS);
    const { view } = mount(cube, {
      layoutOptions: { showGrandTotals: false },
    });

    const dataRows = bodyRows(view);
    expect(
      texts(queryAll(dataRows[0] as HTMLElement, '[role="gridcell"]')),
    ).toEqual(['10', '']);
    expect(
      texts(queryAll(dataRows[1] as HTMLElement, '[role="gridcell"]')),
    ).toEqual(['', '20']);
  });

  it('merender nilai numerik apa adanya (tanpa formatter)', () => {
    const rows: readonly Sale[] = [
      { region: 'A', year: '2024', amount: 12.5 },
      { region: 'B', year: '2024', amount: -3 },
      { region: 'C', year: '2024', amount: 0 },
    ];
    const cube = buildPivotCube(rows, SIMPLE_FIELDS);
    const { view } = mount(cube, {
      layoutOptions: { showGrandTotals: false },
    });

    expect(texts(cells(view, 'body', 'gridcell'))).toEqual(['12.5', '-3', '0']);
  });
});

describe('PivotGridView — update dan destroy', () => {
  it('update() membangun ulang tanpa menggandakan DOM', () => {
    const first = buildPivotCube(SIMPLE_ROWS, SIMPLE_FIELDS);
    const next: readonly Sale[] = [
      { region: 'A', year: '2024', amount: 1 },
      { region: 'B', year: '2024', amount: 2 },
      { region: 'C', year: '2024', amount: 3 },
    ];
    const second = buildPivotCube(next, SIMPLE_FIELDS);
    const { container, view } = mount(first, {
      // Layout lama sengaja diberikan: update dengan cube baru harus
      // membuangnya, bukan memasangkannya dengan cube yang berbeda.
      layout: buildPivotLayout(first, { showGrandTotals: false }),
      layoutOptions: { showGrandTotals: false },
    });
    const element = view.element;

    view.update({ cube: second });

    expect(view.element).toBe(element);
    expect(container.querySelectorAll('[role="grid"]')).toHaveLength(1);
    expect(element.getAttribute('aria-rowcount')).toBe('4');
    expect(element.getAttribute('aria-colcount')).toBe('2');
    expect(texts(cells(view, 'body', 'rowheader'))).toEqual(['A', 'B', 'C']);
    expect(texts(cells(view, 'body', 'gridcell'))).toEqual(['1', '2', '3']);
    expect(group(view, 'header')?.textContent).not.toBe('A');

    // Tanpa argumen tetap idempoten dan memakai data terakhir.
    view.update();
    expect(container.querySelectorAll('[role="grid"]')).toHaveLength(1);
    expect(cells(view, 'body', 'gridcell')).toHaveLength(3);
  });

  it('update() menerima layout/opsi baru dan measure lain', () => {
    const fields: readonly PivotField<Sale>[] = [
      ...SIMPLE_FIELDS,
      { id: 'qty', dataField: 'qty', caption: 'Qty', area: 'data' },
    ];
    const rows: readonly Sale[] = [
      { region: 'A', year: '2024', amount: 10, qty: 2 },
      { region: 'B', year: '2024', amount: 30, qty: 4 },
    ];
    const cube = buildPivotCube(rows, fields);
    const { view } = mount(cube, {
      layoutOptions: { showGrandTotals: false },
    });

    expect(texts(cells(view, 'body', 'gridcell'))).toEqual(['10', '30']);
    view.update({ measure: 'qty' });
    expect(texts(cells(view, 'body', 'gridcell'))).toEqual(['2', '4']);
    view.update({ layoutOptions: { showGrandTotals: true } });
    expect(view.element.getAttribute('aria-rowcount')).toBe('4');
    expect(view.element.getAttribute('aria-colcount')).toBe('3');
  });

  it('destroy() membersihkan DOM dan aman dipanggil dua kali', () => {
    const cube = buildPivotCube(SIMPLE_ROWS, SIMPLE_FIELDS);
    const { container, view } = mount(cube);

    expect(container.contains(view.element)).toBe(true);
    view.destroy();
    expect(container.contains(view.element)).toBe(false);
    expect(container.querySelectorAll('[role="grid"]')).toHaveLength(0);
    expect(view.element.childElementCount).toBe(0);

    expect(() => view.destroy()).not.toThrow();
    expect(() => view.update({ cube })).not.toThrow();
    expect(container.querySelectorAll('[role="grid"]')).toHaveLength(0);
  });
});

describe('PivotGridView — windowing baris/kolom (PV-010 2a)', () => {
  it('merender hanya ukuran window saat scroll di tengah', () => {
    const { layout, cube } = syntheticGrid(100, 50);
    const { view } = mount(cube, {
      layout,
      viewportHeight: 320,
      viewportWidth: 600,
      rowHeight: 32,
      columnWidth: 120,
      overscanRows: 2,
      overscanColumns: 2,
      scrollTop: 640,
      scrollLeft: 1250,
    });

    // Baris: [20-2, 30+2) = [18, 32) = 14 baris.
    // Kolom: [10-2, 16+2) = [8, 18) = 10 kolom.
    expect(bodyRows(view)).toHaveLength(14);
    expect(cells(view, 'header', 'columnheader')).toHaveLength(10);
    expect(cells(view, 'body', 'rowheader')).toHaveLength(14);
    expect(cells(view, 'body', 'gridcell')).toHaveLength(14 * 10);

    expect(view.element.getAttribute('data-pivot-row-start')).toBe('18');
    expect(view.element.getAttribute('data-pivot-row-end')).toBe('32');
    expect(view.element.getAttribute('data-pivot-column-start')).toBe('8');
    expect(view.element.getAttribute('data-pivot-column-end')).toBe('18');

    // Offset absolut - posisi scroll = pergeseran visual entri pertama.
    const body = group(view, 'body') as HTMLElement;
    expect(body.style.transform).toBe('translateY(-64px)');
    expect(cells(view, 'header', 'columnheader')[0]?.style.transform).toBe(
      'translateX(-290px)',
    );
    expect(cells(view, 'body', 'gridcell')[0]?.style.transform).toBe(
      'translateX(-290px)',
    );

    const style = view.element.style;
    expect(style.getPropertyValue('--sui-pivot-row-offset')).toBe('576px');
    expect(style.getPropertyValue('--sui-pivot-column-offset')).toBe('960px');
    expect(style.getPropertyValue('--sui-pivot-total-height')).toBe('3200px');
    expect(style.getPropertyValue('--sui-pivot-total-width')).toBe('6000px');
  });

  it('mempertahankan aria-rowcount/aria-colcount penuh saat window menyusut', () => {
    const { layout, cube } = syntheticGrid(100, 50);
    const { view } = mount(cube, {
      layout,
      viewportHeight: 320,
      viewportWidth: 600,
      rowHeight: 32,
      columnWidth: 120,
      scrollTop: 640,
      scrollLeft: 1250,
    });

    expect(view.element.getAttribute('aria-rowcount')).toBe('101');
    expect(view.element.getAttribute('aria-colcount')).toBe('51');
    // Angka ARIA tidak boleh ikut mengecil seperti DOM.
    expect(bodyRows(view).length).toBeLessThan(100);
    expect(cells(view, 'body', 'gridcell').length).toBeLessThan(100 * 50);
  });

  it('memakai aria-rowindex/aria-colindex absolut setelah window bergeser', () => {
    const { layout, cube } = syntheticGrid(100, 50);
    const { view } = mount(cube, {
      layout,
      viewportHeight: 320,
      viewportWidth: 600,
      columnWidth: 120,
      overscanRows: 2,
      overscanColumns: 2,
      scrollTop: 640,
      scrollLeft: 1250,
    });

    // Header kolom 1 level, jadi baris data pertama di grid = 1 + 18 + 1.
    expect(
      bodyRows(view).map((row) => row.getAttribute('aria-rowindex')),
    ).toEqual(Array.from({ length: 14 }, (_, index) => String(20 + index)));
    expect(rows(view, 'header')[0]?.getAttribute('aria-rowindex')).toBe('1');
    expect(
      cells(view, 'header', 'columnheader').map((cell) =>
        cell.getAttribute('aria-colindex'),
      ),
    ).toEqual(Array.from({ length: 10 }, (_, index) => String(10 + index)));
    expect(
      queryAll(bodyRows(view)[0] as HTMLElement, '[role="gridcell"]').map(
        (cell) => cell.getAttribute('aria-colindex'),
      ),
    ).toEqual(Array.from({ length: 10 }, (_, index) => String(10 + index)));
  });

  it('memotong span header kolom yang menyeberang awal window', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const layout = buildPivotLayout(cube);
    const { view } = mount(cube, {
      layout,
      rowHeight: 32,
      columnWidth: 100,
      viewportHeight: 10_000,
      viewportWidth: 200,
      overscanColumns: 0,
      scrollLeft: 200,
      headerRowHeight: 20,
      headerColumnWidth: 100,
    });

    // Window kolom [2, 4) dimulai di tengah span "2024" (kolom 0..2).
    const headerRows = rows(view, 'header');
    const level0 = queryAll(
      headerRows[0] as HTMLElement,
      '[role="columnheader"]',
    );
    expect(texts(level0)).toEqual(['2024', '2025']);
    expect(level0.map(colSpanOf)).toEqual(['1', '1']);
    // Header baris 2 level -> kolom grid 2 + 2 + 1 = 5.
    expect(level0.map((cell) => cell.getAttribute('aria-colindex'))).toEqual([
      '5',
      '6',
    ]);
    expect(level0[0]?.getAttribute('data-clipped-before')).toBe('true');
    expect(level0[1]?.getAttribute('data-clipped-after')).toBe('true');

    const level1 = queryAll(
      headerRows[1] as HTMLElement,
      '[role="columnheader"]',
    );
    expect(texts(level1)).toEqual(['2024', 'Q1']);
    expect(level1.map((cell) => cell.getAttribute('aria-colindex'))).toEqual([
      '5',
      '6',
    ]);

    // Sel data ikut absolut, bukan relatif window.
    expect(
      queryAll(bodyRows(view)[0] as HTMLElement, '[role="gridcell"]').map(
        (cell) => cell.getAttribute('aria-colindex'),
      ),
    ).toEqual(['5', '6']);

    expect(
      view.element.style.getPropertyValue('--sui-pivot-header-row-height'),
    ).toBe('20px');
    expect(
      view.element.style.getPropertyValue('--sui-pivot-header-column-width'),
    ).toBe('100px');
  });

  it('memotong span header baris yang menyeberang awal window', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const layout = buildPivotLayout(cube);
    const { view } = mount(cube, {
      layout,
      rowHeight: 32,
      viewportHeight: 32,
      overscanRows: 0,
      scrollTop: 32,
    });

    // Window baris [1, 2) berada di tengah span "A" (baris 0..2).
    const dataRows = bodyRows(view);
    expect(dataRows).toHaveLength(1);
    expect(dataRows[0]?.getAttribute('aria-rowindex')).toBe('4');
    const rowHeaders = queryAll(
      dataRows[0] as HTMLElement,
      '[role="rowheader"]',
    );
    expect(texts(rowHeaders)).toEqual(['A', 'Y']);
    expect(rowSpanOf(rowHeaders[0] as HTMLElement)).toBe('1');
    expect(rowHeaders[0]?.getAttribute('data-clipped-before')).toBe('true');
    expect(rowHeaders[0]?.getAttribute('data-clipped-after')).toBe('true');
    expect(
      queryAll(dataRows[0] as HTMLElement, '[role="gridcell"]'),
    ).toHaveLength(layout.columns.length);
  });

  it('merender semua baris/kolom saat container belum terukur (degradasi)', () => {
    const { layout, cube } = syntheticGrid(50, 20);
    // Tidak ditempel ke DOM: clientHeight/clientWidth = 0.
    const container = document.createElement('div');
    const view = createPivotGridView({
      container,
      cube,
      layout,
      columnWidth: 100,
    });
    mounted.push({ container, view });

    expect(bodyRows(view)).toHaveLength(50);
    expect(cells(view, 'header', 'columnheader')).toHaveLength(20);
    expect(cells(view, 'body', 'gridcell')).toHaveLength(50 * 20);
    expect(view.element.getAttribute('aria-rowcount')).toBe('51');
    expect(view.element.getAttribute('aria-colcount')).toBe('21');
    expect(view.element.getAttribute('data-pivot-row-start')).toBe('0');
    expect(view.element.getAttribute('data-pivot-row-end')).toBe('50');
    expect(view.element.getAttribute('data-pivot-column-start')).toBe('0');
    expect(view.element.getAttribute('data-pivot-column-end')).toBe('20');
    // Tanpa window tidak ada pergeseran visual.
    expect((group(view, 'body') as HTMLElement).style.transform).toBe('');
    expect(cells(view, 'header', 'columnheader')[0]?.style.transform).toBe('');
  });

  it('membatasi DOM grid sintetis besar 2000 x 200', () => {
    const { layout, cube } = syntheticGrid(2_000, 200);
    const { view } = mount(cube, {
      layout,
      viewportHeight: 400,
      viewportWidth: 300,
      rowHeight: 32,
      columnWidth: 120,
    });

    // Tinggi header kolom (1 level x 24 px) dikurangkan dari viewport 400:
    // 376 / 32 = 11,75 -> 12 baris terlihat + overscan 2 = 14 baris, bukan
    // 15 seperti saat tinggi header belum dikurangkan (utang PV-010 3a).
    expect(bodyRows(view)).toHaveLength(14);
    expect(cells(view, 'header', 'columnheader')).toHaveLength(5);
    expect(cells(view, 'body', 'gridcell')).toHaveLength(70);
    expect(view.element.getAttribute('aria-rowcount')).toBe('2001');
    expect(view.element.getAttribute('aria-colcount')).toBe('201');
    expect(
      view.element.style.getPropertyValue('--sui-pivot-total-height'),
    ).toBe('64000px');
    expect(view.element.style.getPropertyValue('--sui-pivot-total-width')).toBe(
      '24000px',
    );
    expect(view.element.style.getPropertyValue('--sui-pivot-row-height')).toBe(
      '32px',
    );
  });

  it('mendukung columnWidths dan tetap absolut saat scroll bergeser', () => {
    const { layout, cube } = syntheticGrid(10, 6);
    const widths = [50, 70, 90, 110, 130, 150];
    const { view } = mount(cube, {
      layout,
      columnWidths: widths,
      viewportHeight: 1_000,
      viewportWidth: 250,
      overscanColumns: 0,
    });

    // Prefix sum: 0,50,120,210,320,... -> kolom [0,4) selebar 210 <= 250.
    expect(cells(view, 'header', 'columnheader')).toHaveLength(4);
    expect(cells(view, 'body', 'gridcell')).toHaveLength(10 * 4);
    expect(view.element.style.getPropertyValue('--sui-pivot-total-width')).toBe(
      '600px',
    );
    expect(
      view.element.style.getPropertyValue('--sui-pivot-column-width'),
    ).toBe('');

    view.update({ columnWidths: [100, 100, 100, 100, 100, 100] });
    expect(cells(view, 'header', 'columnheader')).toHaveLength(3);

    // Ganti metrik lebar sebagai satu kelompok: widths lama tidak tertinggal.
    view.update({ columnWidth: 100 });
    expect(cells(view, 'header', 'columnheader')).toHaveLength(3);
    expect(
      view.element.style.getPropertyValue('--sui-pivot-column-width'),
    ).toBe('100px');
  });

  it('menjendelakan baris saja bila metrik lebar kolom tidak ada', () => {
    const { layout, cube } = syntheticGrid(100, 50);
    const { view } = mount(cube, {
      layout,
      viewportHeight: 320,
      scrollTop: 640,
    });

    expect(bodyRows(view)).toHaveLength(14);
    expect(cells(view, 'body', 'gridcell')).toHaveLength(14 * 50);
    expect(view.element.getAttribute('aria-colcount')).toBe('51');
    expect(view.element.style.getPropertyValue('--sui-pivot-total-width')).toBe(
      '',
    );
  });

  it('update() dengan offset berbeda membangun ulang tanpa duplikasi', () => {
    const { layout, cube } = syntheticGrid(100, 50);
    const { container, view } = mount(cube, {
      layout,
      viewportHeight: 320,
      viewportWidth: 600,
      columnWidth: 120,
    });
    const element = view.element;

    expect(bodyRows(view)).toHaveLength(12);
    expect(cells(view, 'body', 'gridcell')).toHaveLength(12 * 7);

    view.update({ scrollTop: 640, scrollLeft: 1250 });

    expect(view.element).toBe(element);
    expect(container.querySelectorAll('[role="grid"]')).toHaveLength(1);
    expect(bodyRows(view)).toHaveLength(14);
    expect(cells(view, 'body', 'gridcell')).toHaveLength(14 * 10);
    expect(bodyRows(view)[0]?.getAttribute('aria-rowindex')).toBe('20');

    view.update({
      scrollTop: 32,
      scrollLeft: 0,
      viewportHeight: 64,
      viewportWidth: 300,
    });
    expect(bodyRows(view)).toHaveLength(5);
    expect(cells(view, 'body', 'gridcell')).toHaveLength(5 * 5);

    // Tanpa argumen tetap idempoten pada offset terakhir.
    view.update();
    expect(bodyRows(view)).toHaveLength(5);
    expect(cells(view, 'body', 'gridcell')).toHaveLength(5 * 5);

    view.destroy();
    expect(() => view.destroy()).not.toThrow();
    expect(() => view.update({ scrollTop: 0 })).not.toThrow();
    expect(container.querySelectorAll('[role="grid"]')).toHaveLength(0);
  });
});

describe('PivotGridView — scroll native dan sticky (PV-010 2b)', () => {
  function scrollView(
    options: {
      viewportHeight?: number;
      viewportWidth?: number;
    } = {},
  ): {
    container: HTMLElement;
    view: PivotGridView;
    layout: PivotLayout;
    cube: PivotCube;
  } {
    const { layout, cube } = syntheticGrid(100, 50);
    const { container, view } = mountScrollable(
      cube,
      {
        layout,
        viewportHeight: 320,
        viewportWidth: 600,
        rowHeight: 32,
        columnWidth: 120,
        ...options,
      },
      { height: 320, width: 600 },
    );
    return { container, view, layout, cube };
  }

  it('menggeser window baris saat container digulir ke bawah', async () => {
    const { container, view } = scrollView();

    expect(bodyRows(view)).toHaveLength(12);
    expect(view.element.getAttribute('data-pivot-row-start')).toBe('0');

    container.scrollTop = 640;
    container.dispatchEvent(new Event('scroll'));
    await settle();

    // Window [20-2, 30+2) = [18, 32) dengan baris header kolom 1 level.
    expect(view.element.getAttribute('data-pivot-row-start')).toBe('18');
    expect(view.element.getAttribute('data-pivot-row-end')).toBe('32');
    const rendered = bodyRows(view);
    expect(rendered).toHaveLength(14);
    expect(rendered.map((row) => row.getAttribute('aria-rowindex'))).toEqual(
      Array.from({ length: 14 }, (_, index) => String(20 + index)),
    );
    // ARIA tetap absolut: jumlah penuh tidak ikut mengecil.
    expect(view.element.getAttribute('aria-rowcount')).toBe('101');
  });

  it('menggeser window kolom saat container digulir ke kanan', async () => {
    const { layout, cube } = syntheticGrid(10, 6);
    const widths = [50, 70, 90, 110, 130, 150];
    const { container, view } = mountScrollable(
      cube,
      {
        layout,
        columnWidths: widths,
        viewportHeight: 320,
        viewportWidth: 250,
        overscanColumns: 0,
        overscanRows: 0,
      },
      { height: 320, width: 250 },
    );

    expect(view.element.getAttribute('data-pivot-column-start')).toBe('0');

    container.scrollLeft = 200;
    container.dispatchEvent(new Event('scroll'));
    await settle();

    // Prefix sum 0,50,120,210,... -> window [2, 5) selebar 330 >= 250.
    expect(view.element.getAttribute('data-pivot-column-start')).toBe('2');
    expect(view.element.getAttribute('data-pivot-column-end')).toBe('5');
    expect(
      cells(view, 'header', 'columnheader').map((cell) =>
        cell.getAttribute('aria-colindex'),
      ),
    ).toEqual(['4', '5', '6']);
    expect(view.element.getAttribute('aria-colcount')).toBe('7');
    // Kolom pertama window mulai di 120 px; scroll 200 -> geser -80 px.
    expect(cells(view, 'header', 'columnheader')[0]?.style.transform).toBe(
      'translateX(-80px)',
    );
  });

  it('membuat tinggi/lebar konten mencerminkan total sebenarnya', async () => {
    const { container, view } = scrollView();

    // Konten menyertakan band header sticky: tinggi data + tinggi header kolom
    // (1 level x 24 px) dan lebar data + lebar header baris (1 level x 120 px).
    expect(container.scrollHeight).toBe(3224);
    expect(container.scrollWidth).toBe(6120);

    // Scrollbar harus dapat mencapai ujung konten walau DOM hanya berisi
    // sebagian kecil sel.
    container.scrollTop = container.scrollHeight;
    container.dispatchEvent(new Event('scroll'));
    await settle();

    expect(view.element.getAttribute('data-pivot-row-end')).toBe('100');
    expect(bodyRows(view).at(-1)?.getAttribute('aria-rowindex')).toBe('101');
    expect(view.element.getAttribute('aria-rowcount')).toBe('101');
  });

  it('memakai sticky header, header baris, dan corner dengan z-index berurutan', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const { view } = mountScrollable(
      cube,
      {
        viewportHeight: 320,
        viewportWidth: 400,
        rowHeight: 32,
        columnWidth: 100,
      },
      { height: 320, width: 400 },
    );

    const header = group(view, 'header') as HTMLElement;
    const corner = view.element.querySelector<HTMLElement>(
      '[data-pivot-part="corner"]',
    ) as HTMLElement;
    const rowHeaders = cells(view, 'body', 'rowheader');
    const level0 = rowHeaders[0] as HTMLElement;
    // Layout SALE punya 2 level header baris: sel kedua memakai offset 120 px.
    const level1 = rowHeaders[1] as HTMLElement;

    const headerStyle = getComputedStyle(header);
    const cornerStyle = getComputedStyle(corner);
    const level0Style = getComputedStyle(level0);
    const level1Style = getComputedStyle(level1);

    expect(headerStyle.position).toBe('sticky');
    expect(headerStyle.top).toBe('0px');
    expect(cornerStyle.position).toBe('sticky');
    expect(cornerStyle.top).toBe('0px');
    expect(cornerStyle.left).toBe('0px');
    expect(level0Style.position).toBe('sticky');
    expect(level0Style.left).toBe('0px');
    expect(level1Style.position).toBe('sticky');
    expect(level1Style.left).toBe('120px');

    const headerZ = Number(headerStyle.zIndex);
    const rowHeaderZ = Number(level0Style.zIndex);
    const cornerZ = Number(cornerStyle.zIndex);
    expect(cornerZ).toBeGreaterThan(headerZ);
    expect(cornerZ).toBeGreaterThan(rowHeaderZ);
    expect(headerZ).toBeGreaterThan(0);
    expect(rowHeaderZ).toBeGreaterThan(0);
  });

  it('membatasi permukaan scroll ke poros yang di-window saja', async () => {
    // Lebar viewport + metrik kolom tersedia, tetapi tinggi container belum
    // terukur: hanya poros kolom yang di-window, baris dirender penuh.
    const { layout, cube } = syntheticGrid(10, 6);
    // `height: 0` mengunci tinggi scrollport tetap 0. Tanpa itu container yang
    // menempel di body ikut terukur setelah render pertama, sehingga sumbu
    // baris mulai memakai window dan tes tidak lagi menguji degradasi.
    const { container, view } = mountScrollable(
      cube,
      {
        layout,
        columnWidth: 100,
        viewportWidth: 250,
        overscanColumns: 0,
      },
      { width: 250, height: 0 },
    );

    expect(view.element.getAttribute('data-pivot-row-start')).toBe('0');
    expect(view.element.getAttribute('data-pivot-row-end')).toBe('10');
    expect(bodyRows(view)).toHaveLength(10);
    expect(view.element.getAttribute('data-pivot-column-end')).toBe('3');
    // Lebar konten = data (6 x 100) + band header baris sticky (120).
    expect(container.scrollWidth).toBe(720);

    const layer = view.element.querySelector<HTMLElement>(
      '.sui-pivot__viewport',
    ) as HTMLElement;
    const spacer = view.element.querySelector<HTMLElement>(
      '.sui-pivot__spacer',
    ) as HTMLElement;
    const layerStyle = getComputedStyle(layer);
    // Hanya sumbu horizontal yang dipin; tinggi layer mengikuti isi.
    expect(layerStyle.position).toBe('sticky');
    expect(layerStyle.left).toBe('0px');
    expect(layerStyle.top).toBe('auto');
    expect(layerStyle.overflowY).toBe('visible');
    // Spacer = sisa lebar konten setelah layer (720 - 250).
    expect(getComputedStyle(spacer).width).toBe('470px');

    container.scrollLeft = 200;
    container.dispatchEvent(new Event('scroll'));
    await settle();
    expect(view.element.getAttribute('data-pivot-column-start')).toBe('2');
    expect(view.element.getAttribute('data-pivot-row-end')).toBe('10');
  });

  it('melepas listener dan membatalkan frame tertunda setelah destroy()', async () => {
    const { container, view } = scrollView();
    const element = view.element;

    container.scrollTop = 640;
    container.dispatchEvent(new Event('scroll'));
    view.destroy();
    expect(element.childElementCount).toBe(0);
    const render = vi.spyOn(element, 'replaceChildren');
    render.mockClear();

    // Scroll setelah destroy tidak boleh mengubah DOM maupun melempar error.
    expect(() => container.dispatchEvent(new Event('scroll'))).not.toThrow();
    container.scrollTop = 1280;
    container.dispatchEvent(new Event('scroll'));
    await settle();

    expect(render).not.toHaveBeenCalled();
    expect(element.childElementCount).toBe(0);
    expect(container.querySelectorAll('[role="grid"]')).toHaveLength(0);
    expect(() => view.destroy()).not.toThrow();
  });

  it('degradasi container belum terukur tetap merender semua tanpa listener', async () => {
    const { layout, cube } = syntheticGrid(50, 20);
    // Tidak ditempel ke DOM: clientHeight/clientWidth tetap 0.
    const container = document.createElement('div');
    const view = createPivotGridView({
      container,
      cube,
      layout,
      columnWidth: 100,
    });
    mounted.push({ container, view });

    expect(bodyRows(view)).toHaveLength(50);
    expect(cells(view, 'body', 'gridcell')).toHaveLength(50 * 20);
    // Tidak ada permukaan scroll buatan: struktur tetap seperti 2a.
    expect(view.element.querySelector('.sui-pivot__viewport')).toBeNull();
    expect(view.element.querySelector('.sui-pivot__spacer')).toBeNull();

    const render = vi.spyOn(view.element, 'replaceChildren');
    container.dispatchEvent(new Event('scroll'));
    await settle();
    expect(render).not.toHaveBeenCalled();
    expect(bodyRows(view)).toHaveLength(50);
  });

  it('menggabungkan banyak event scroll menjadi satu render per frame', async () => {
    const { container, view } = scrollView();
    const render = vi.spyOn(view.element, 'replaceChildren');

    container.scrollTop = 640;
    for (let index = 0; index < 5; index += 1) {
      container.dispatchEvent(new Event('scroll'));
    }
    await nextFrame();
    expect(render).toHaveBeenCalledTimes(1);
    await settle();

    // Event native tambahan dengan posisi sama tidak menambah render.
    expect(render).toHaveBeenCalledTimes(1);
    expect(view.element.getAttribute('data-pivot-row-start')).toBe('18');
    expect(bodyRows(view)[0]?.getAttribute('aria-rowindex')).toBe('20');
    expect(view.element.getAttribute('aria-rowcount')).toBe('101');
  });

  it('update() tidak menggandakan listener scroll', () => {
    const { layout, cube } = syntheticGrid(20, 5);
    const container = document.createElement('div');
    container.style.overflow = 'auto';
    container.style.height = '160px';
    container.style.width = '300px';
    document.body.append(container);
    const addListener = vi.spyOn(container, 'addEventListener');
    const view = createPivotGridView({
      container,
      cube,
      layout,
      viewportHeight: 160,
      viewportWidth: 300,
      columnWidth: 80,
    });
    mounted.push({ container, view });

    const scrollRegistrations = (): number =>
      addListener.mock.calls.filter((call) => call[0] === 'scroll').length;
    expect(scrollRegistrations()).toBe(1);

    view.update({ viewportHeight: 160 });
    view.update();
    expect(scrollRegistrations()).toBe(1);
    expect(container.querySelectorAll('[role="grid"]')).toHaveLength(1);
  });
});

describe('PivotGridView — teks aman dan aksesibilitas', () => {
  it('merender teks berisi markup sebagai teks, bukan elemen', () => {
    const rows: readonly Sale[] = [
      {
        region: '<img src=x onerror="window.__pivotPwned=1">',
        year: '<b>2024</b>',
        amount: 1,
      },
    ];
    const cube = buildPivotCube(rows, SIMPLE_FIELDS);
    const { view } = mount(cube, {
      layoutOptions: { showGrandTotals: false },
    });

    const rowHeaders = cells(view, 'body', 'rowheader');
    const columnHeaders = cells(view, 'header', 'columnheader');
    expect(rowHeaders).toHaveLength(1);
    expect(columnHeaders).toHaveLength(1);
    expect(rowHeaders[0]?.textContent).toBe(
      '<img src=x onerror="window.__pivotPwned=1">',
    );
    expect(columnHeaders[0]?.textContent).toBe('<b>2024</b>');
    expect(view.element.querySelector('img')).toBeNull();
    expect(view.element.querySelector('b')).toBeNull();
    expect(
      (window as unknown as { __pivotPwned?: number }).__pivotPwned,
    ).toBeUndefined();
  });

  it('meneruskan label dan ukuran header sebagai CSS variable', () => {
    const cube = buildPivotCube(SIMPLE_ROWS, SIMPLE_FIELDS);
    const { view } = mount(cube, {
      label: 'Penjualan',
      rowHeaderWidth: 240,
      columnHeaderHeight: 72,
    });

    expect(view.element.getAttribute('aria-label')).toBe('Penjualan');
    expect(
      view.element.style.getPropertyValue('--sui-pivot-row-header-width'),
    ).toBe('240px');
    expect(
      view.element.style.getPropertyValue('--sui-pivot-column-header-height'),
    ).toBe('72px');
    view.update({ rowHeaderWidth: 320 });
    expect(
      view.element.style.getPropertyValue('--sui-pivot-row-header-width'),
    ).toBe('320px');
  });

  it('menutup poros tanpa field dan cube kosong tanpa error', () => {
    // Tanpa field baris: tidak ada corner dan tidak ada header baris.
    const columnOnly = buildPivotCube(SIMPLE_ROWS, [
      { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
      { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
    ]);
    const columnView = mount(columnOnly, {
      layoutOptions: { showGrandTotals: false },
    }).view;
    expect(
      columnView.element.querySelectorAll('[data-pivot-part="corner"]'),
    ).toHaveLength(0);
    expect(cells(columnView, 'body', 'rowheader')).toHaveLength(0);
    expect(columnView.element.getAttribute('aria-colcount')).toBe('2');

    // Cube kosong tanpa grand total: tidak ada band header/body sama sekali.
    const emptyCube = buildPivotCube([], SIMPLE_FIELDS);
    const emptyView = mount(emptyCube, {
      layoutOptions: { showGrandTotals: false },
    }).view;
    expect(emptyView.element.querySelector('[role="rowgroup"]')).toBeNull();
    expect(emptyView.element.getAttribute('aria-rowcount')).toBe('0');
    expect(emptyView.element.getAttribute('aria-colcount')).toBe('0');
    expect(emptyView.element.childElementCount).toBe(0);
  });

  it('tidak memiliki pelanggaran axe critical/serious', async () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const { container } = mount(cube);

    const results = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
    });
    const serious = results.violations.filter(
      (violation) =>
        violation.impact === 'critical' || violation.impact === 'serious',
    );
    expect(
      serious.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  });
});
