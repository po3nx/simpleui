import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';

import type { PivotField } from '../../src/api/types.js';
import { buildPivotCube, type PivotCube } from '../../src/data/cube.js';
import { buildPivotLayout } from '../../src/model/layout.js';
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
