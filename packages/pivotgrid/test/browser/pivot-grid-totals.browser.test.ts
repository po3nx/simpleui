import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';

// Urutan penting: token tema dulu, lalu stylesheet renderer.
import '../../../theme/src/tokens.css';
import '../../src/styles/pivot-grid.css';

import type { PivotField } from '../../src/api/types.js';
import { buildPivotCube, type PivotCube } from '../../src/data/cube.js';
import { buildPivotLayout, type PivotLayout } from '../../src/model/layout.js';
import { SCROLLPORT_CLASS } from '../../src/view/pivot-grid-scroll.js';
import {
  createPivotGridView,
  type PivotGridView,
  type PivotGridViewOptions,
} from '../../src/view/pivot-grid-view.js';

/**
 * Test browser penanda visual + nama aksesibel + urutan/windowing subtotal dan
 * grand total (PV-012).
 *
 * Fokus:
 * - kelas CSS baru diturunkan dari `kind` layout (bukan `data-*`),
 * - pembeda tidak bergantung pada warna (bobot font + border tebal terbaca di
 *   tema kontras tinggi),
 * - `aria-label` subtotal berkonteks dan grand total memakai label opsi,
 * - grand total posisi `start`/`end` benar di kedua poros, termasuk saat window
 *   bergeser,
 * - grand total TIDAK dipin/sticky,
 * - tidak ada pelanggaran axe critical/serious.
 */

interface Sale {
  readonly region?: string | null;
  readonly city?: string | null;
  readonly year?: string | null;
  readonly quarter?: string | null;
  readonly amount?: number | null;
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
  { region: 'A', city: 'Y', year: '2024', quarter: 'Q2', amount: 20 },
  { region: 'B', city: 'Z', year: '2025', quarter: 'Q1', amount: 40 },
];

const mounted: {
  readonly container: HTMLElement;
  readonly view: PivotGridView;
}[] = [];

interface ContainerSetup {
  readonly height?: string;
  readonly width?: string;
  readonly overflow?: string;
}

function mount(
  cube: PivotCube,
  options: Partial<Omit<PivotGridViewOptions, 'container' | 'cube'>> = {},
  setup: ContainerSetup = {},
): { container: HTMLElement; view: PivotGridView } {
  const container = document.createElement('div');
  if (setup.overflow !== undefined) container.style.overflow = setup.overflow;
  if (setup.height !== undefined) container.style.height = setup.height;
  if (setup.width !== undefined) container.style.width = setup.width;
  document.body.append(container);
  const view = createPivotGridView({ container, cube, ...options });
  mounted.push({ container, view });
  return { container, view };
}

afterEach(() => {
  for (const { container, view } of mounted) {
    view.destroy();
    container.remove();
  }
  mounted.length = 0;
});

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

async function settle(): Promise<void> {
  await nextFrame();
  await nextFrame();
}

function queryAll(root: ParentNode, selector: string): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(selector)];
}

function group(
  view: PivotGridView,
  part: 'header' | 'body',
): HTMLElement | null {
  return view.element.querySelector<HTMLElement>(
    `.sui-pivot__${part}[role="rowgroup"]`,
  );
}

function bodyRows(view: PivotGridView): HTMLElement[] {
  const element = group(view, 'body');
  return element === null ? [] : queryAll(element, '[role="row"]');
}

function cells(
  view: PivotGridView,
  part: 'header' | 'body',
  role: 'columnheader' | 'rowheader' | 'gridcell',
): HTMLElement[] {
  const element = group(view, part);
  return element === null ? [] : queryAll(element, `[role="${role}"]`);
}

function styleOf(element: Element): CSSStyleDeclaration {
  return getComputedStyle(element);
}

function attribute(element: Element, name: string): string | null {
  return element.getAttribute(name);
}

function totalClasses(element: Element): string[] {
  return [...element.classList].filter((name) =>
    /--(subtotal|grand-total|total|row-total|column-total)$/.test(name),
  );
}

/** Cube besar: 120 baris member + grand total, 40 kolom + grand total. */
function bigCube(): PivotCube<Sale> {
  const rows = Array.from({ length: 120 }, (_, index) => ({
    region: `R${index}`,
    year: `Y${index % 40}`,
    amount: index,
  }));
  const fields: readonly PivotField<Sale>[] = [
    { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
    { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
    { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
  ];
  return buildPivotCube(rows, fields);
}

function bigLayout(position: 'start' | 'end'): PivotLayout {
  return buildPivotLayout(bigCube(), {
    grandTotalsPosition: position,
    showSubtotals: false,
  });
}

/** Grid 121 baris x 41 kolom yang di-window pada kedua poros. */
function mountBig(position: 'start' | 'end'): {
  view: PivotGridView;
  layout: PivotLayout;
} {
  const layout = bigLayout(position);
  const { view } = mount(bigCube(), {
    layout,
    layoutOptions: { grandTotalsPosition: position, showSubtotals: false },
    viewportHeight: 240,
    viewportWidth: 300,
    rowHeight: 32,
    columnWidth: 100,
    headerRowHeight: 24,
    overscanRows: 0,
    overscanColumns: 0,
    height: 240,
    width: 300,
  });
  return { view, layout };
}

describe('PivotGrid — penanda visual total (PV-012)', () => {
  function saleGrid(
    options: Partial<Omit<PivotGridViewOptions, 'container' | 'cube'>> = {},
  ): PivotGridView {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    return mount(cube, options).view;
  }

  it('memberi kelas penanda pada baris, header, dan sel yang bersinggungan total', () => {
    const view = saleGrid();

    // Baris body total: kelas baru diturunkan dari kind node.
    const rowSubtotals = queryAll(view.element, '.sui-pivot__row--subtotal');
    const rowGrandTotals = queryAll(
      view.element,
      '.sui-pivot__row--grand-total',
    );
    expect(rowSubtotals.length).toBeGreaterThan(0);
    expect(rowGrandTotals.length).toBe(1);
    expect(rowGrandTotals[0]?.querySelector('[data-row-kind="subtotal"]')).toBe(
      null,
    );

    // Header total: subtotal (baris & kolom) dan grand total.
    expect(
      queryAll(
        view.element,
        '.sui-pivot__header-cell--subtotal[data-pivot-kind="subtotal"]',
      ).length,
    ).toBeGreaterThan(0);
    expect(
      queryAll(
        view.element,
        '.sui-pivot__header-cell--grand-total[data-pivot-kind="grand-total"]',
      ).length,
    ).toBeGreaterThan(0);

    // Sel data yang bersinggungan total: baris total, kolom total, dan
    // perpotongan keduanya.
    expect(
      queryAll(view.element, '.sui-pivot__cell--row-total').length,
    ).toBeGreaterThan(0);
    expect(
      queryAll(view.element, '.sui-pivot__cell--column-total').length,
    ).toBeGreaterThan(0);
    expect(
      queryAll(view.element, '.sui-pivot__cell--total').length,
    ).toBeGreaterThan(0);

    const intersection = view.element.querySelector<HTMLElement>(
      '[data-row-kind="grand-total"][data-column-kind="grand-total"]',
    ) as HTMLElement;
    expect(intersection).not.toBeNull();
    expect(totalClasses(intersection)).toEqual(
      expect.arrayContaining([
        'sui-pivot__cell--row-total',
        'sui-pivot__cell--column-total',
        'sui-pivot__cell--total',
        'sui-pivot__cell--grand-total',
      ]),
    );

    // Sel data biasa tidak ikut mendapat penanda total.
    const regular = view.element.querySelector<HTMLElement>(
      '[data-row-kind="member"][data-column-kind="member"]',
    ) as HTMLElement;
    expect(regular).not.toBeNull();
    expect(totalClasses(regular)).toEqual([]);
  });

  it('computed style total berbeda lewat font-weight dan border, bukan warna saja', () => {
    const view = saleGrid();
    const regular = view.element.querySelector<HTMLElement>(
      '[data-row-kind="member"][data-column-kind="member"]',
    ) as HTMLElement;
    const subtotal = view.element.querySelector<HTMLElement>(
      '[data-row-kind="subtotal"][data-column-kind="member"]',
    ) as HTMLElement;
    const intersection = view.element.querySelector<HTMLElement>(
      '[data-row-kind="grand-total"][data-column-kind="grand-total"]',
    ) as HTMLElement;
    const regularHeader = view.element.querySelector<HTMLElement>(
      '.sui-pivot__header-cell[data-pivot-kind="member"]',
    ) as HTMLElement;
    const grandTotalHeader = view.element.querySelector<HTMLElement>(
      '.sui-pivot__header-cell--grand-total[role="columnheader"]',
    ) as HTMLElement;

    // Sel data: 400 -> 600 (subtotal) / 700 (grand total).
    expect(styleOf(regular).fontWeight).toBe('400');
    expect(styleOf(subtotal).fontWeight).toBe('600');
    expect(styleOf(intersection).fontWeight).toBe('700');

    // Border atas penanda baris total (data biasa tidak punya border atas).
    expect(styleOf(regular).borderBlockStartStyle).toBe('none');
    expect(styleOf(subtotal).borderBlockStartWidth).toBe('2px');
    expect(styleOf(subtotal).borderBlockStartStyle).toBe('solid');
    // Border kiri penanda kolom total.
    expect(styleOf(intersection).borderInlineStartWidth).toBe('2px');
    expect(styleOf(intersection).borderInlineStartStyle).toBe('solid');

    // Header total lebih tebal dari header member, plus border batas.
    expect(styleOf(regularHeader).fontWeight).toBe('600');
    expect(styleOf(grandTotalHeader).fontWeight).toBe('700');
    expect(styleOf(grandTotalHeader).borderInlineStartWidth).toBe('2px');
  });

  it('pembeda tetap tampak pada tema high-contrast meski latar disamakan', () => {
    const root = document.documentElement;
    root.dataset['theme'] = 'high-contrast';
    try {
      const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
      const { view } = mount(cube);
      const regular = view.element.querySelector<HTMLElement>(
        '[data-row-kind="member"][data-column-kind="member"]',
      ) as HTMLElement;
      const subtotal = view.element.querySelector<HTMLElement>(
        '[data-row-kind="subtotal"][data-column-kind="member"]',
      ) as HTMLElement;

      const regularStyle = styleOf(regular);
      const subtotalStyle = styleOf(subtotal);
      // Tema kontras tinggi menyamakan bg-subtle dengan bg-surface, jadi latar
      // TIDAK bisa menjadi satu-satunya pembeda.
      expect(subtotalStyle.backgroundColor).toBe(regularStyle.backgroundColor);
      expect(subtotalStyle.fontWeight).not.toBe(regularStyle.fontWeight);
      expect(subtotalStyle.borderBlockStartWidth).not.toBe(
        regularStyle.borderBlockStartWidth,
      );
      expect(subtotalStyle.borderBlockStartStyle).toBe('solid');
    } finally {
      delete root.dataset['theme'];
    }
  });
});

describe('PivotGrid — nama aksesibel total (PV-012)', () => {
  it('subtotal dan member memakai aria-label berhierarki tanpa mengubah teks terlihat', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const { view } = mount(cube);
    const subtotalHeaders = queryAll(
      view.element,
      '[data-pivot-kind="subtotal"]',
    );

    expect(subtotalHeaders.length).toBeGreaterThan(0);
    for (const header of subtotalHeaders) {
      const visible = header.textContent ?? '';
      const label = header.getAttribute('aria-label') ?? '';
      const depth = header.dataset['depth'] ?? '';
      // Teks terlihat tetap memberKey; konteks hierarki + subtotal hanya di
      // aria-label (PV-021 bagian 1).
      expect(visible.length).toBeGreaterThan(0);
      expect(visible).not.toContain('(subtotal)');
      expect(label).toContain(visible);
      expect(label).toContain(`(subtotal, tingkat ${depth})`);
    }
    const labels = subtotalHeaders.map((header) =>
      header.getAttribute('aria-label'),
    );
    expect(labels).toContain('Region: A (subtotal, tingkat 1)');
    expect(labels).toContain('Tahun: 2024 (subtotal, tingkat 1)');

    // Sejak PV-021 bagian 1, header member juga punya aria-label berisi path
    // field+member dan tingkat; sebelumnya label hanya berasal dari teks.
    const memberHeaders = queryAll(view.element, '[data-pivot-kind="member"]');
    expect(memberHeaders.length).toBeGreaterThan(0);
    for (const header of memberHeaders) {
      const label = header.getAttribute('aria-label') ?? '';
      const depth = header.dataset['depth'] ?? '';
      expect(label.length).toBeGreaterThan(0);
      expect(label).toContain(`(tingkat ${depth})`);
      expect(label).not.toContain('(subtotal');
    }
    const regionA = memberHeaders.find(
      (header) =>
        header.getAttribute('role') === 'rowheader' &&
        header.dataset['fieldId'] === 'region' &&
        header.textContent === 'A',
    );
    expect(regionA?.getAttribute('aria-label')).toBe('Region: A (tingkat 1)');
  });

  it('grand total memakai label opsi untuk teks terlihat dan aria-label', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const { view } = mount(cube, { grandTotalLabel: 'Total keseluruhan' });
    const grandTotalHeaders = queryAll(
      view.element,
      '[data-pivot-kind="grand-total"]',
    );

    expect(grandTotalHeaders.length).toBeGreaterThan(0);
    for (const header of grandTotalHeaders) {
      expect(header.textContent).toBe('Total keseluruhan');
      expect(header.getAttribute('aria-label')).toBe('Total keseluruhan');
      // Total tidak expandable: tidak ada aria-expanded di header total.
      expect(header.hasAttribute('aria-expanded')).toBe(false);
    }
  });

  it('tidak memasang aria-expanded pada header total', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const { view } = mount(cube, {
      layoutOptions: { expandedRows: [], expandedColumns: [] },
    });
    const totals = queryAll(
      view.element,
      '[data-pivot-kind="subtotal"], [data-pivot-kind="grand-total"]',
    );
    expect(totals.length).toBeGreaterThan(0);
    for (const header of totals) {
      expect(header.hasAttribute('aria-expanded')).toBe(false);
    }
  });
});

describe('PivotGrid — urutan grand total start/end (PV-012)', () => {
  function orderedColumnHeaders(view: PivotGridView): HTMLElement[] {
    return [...cells(view, 'header', 'columnheader')].sort(
      (left, right) =>
        Number(attribute(left, 'aria-colindex')) -
        Number(attribute(right, 'aria-colindex')),
    );
  }

  it('menempatkan grand total di awal pada kedua poros', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const { view } = mount(cube, {
      layoutOptions: {
        grandTotalsPosition: 'start',
        showSubtotals: false,
        showGrandTotals: true,
      },
    });

    // Poros baris: baris pertama body adalah grand total.
    const rows = bodyRows(view);
    expect(rows[0]?.classList.contains('sui-pivot__row--grand-total')).toBe(
      true,
    );
    expect(rows[0]?.querySelector('[data-row-kind="grand-total"]')).not.toBe(
      null,
    );
    expect(
      rows[rows.length - 1]?.classList.contains('sui-pivot__row--grand-total'),
    ).toBe(false);

    // Poros kolom: sel header kolom pertama adalah grand total.
    const headers = orderedColumnHeaders(view);
    expect(headers[0]?.getAttribute('data-pivot-kind')).toBe('grand-total');
    expect(
      headers[headers.length - 1]?.getAttribute('data-pivot-kind'),
    ).not.toBe('grand-total');
  });

  it('menempatkan grand total di akhir pada kedua poros', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const { view } = mount(cube, {
      layoutOptions: {
        grandTotalsPosition: 'end',
        showSubtotals: false,
        showGrandTotals: true,
      },
    });

    const rows = bodyRows(view);
    expect(
      rows[rows.length - 1]?.classList.contains('sui-pivot__row--grand-total'),
    ).toBe(true);
    expect(rows[0]?.classList.contains('sui-pivot__row--grand-total')).toBe(
      false,
    );

    const headers = orderedColumnHeaders(view);
    expect(headers[headers.length - 1]?.getAttribute('data-pivot-kind')).toBe(
      'grand-total',
    );
    expect(headers[0]?.getAttribute('data-pivot-kind')).not.toBe('grand-total');
  });
});

describe('PivotGrid — grand total saat window bergeser (PV-012)', () => {
  it('grand total di akhir tetap muncul setelah scroll ke window terakhir', async () => {
    const { view, layout } = mountBig('end');
    const root = view.element;
    expect(root.classList.contains(SCROLLPORT_CLASS)).toBe(true);

    // Baris: gulir ke ujung bawah.
    root.scrollTop = root.scrollHeight;
    root.dispatchEvent(new Event('scroll'));
    await settle();
    expect(Number(attribute(root, 'data-pivot-row-end'))).toBe(
      layout.rows.length,
    );
    const rows = bodyRows(view);
    const lastRow = rows[rows.length - 1] as HTMLElement;
    expect(lastRow.classList.contains('sui-pivot__row--grand-total')).toBe(
      true,
    );
    expect(lastRow.querySelector('[data-row-kind="grand-total"]')).not.toBe(
      null,
    );

    // Kolom: gulir ke ujung kanan.
    root.scrollLeft = root.scrollWidth;
    root.dispatchEvent(new Event('scroll'));
    await settle();
    expect(Number(attribute(root, 'data-pivot-column-end'))).toBe(
      layout.columns.length,
    );
    const columnHeaders = cells(view, 'header', 'columnheader');
    expect(
      columnHeaders.some(
        (header) => header.getAttribute('data-pivot-kind') === 'grand-total',
      ),
    ).toBe(true);
    // Render ulang setelah scroll membangun DOM baru: query ulang barisnya.
    const rowsAfterColumns = bodyRows(view);
    const firstRowCells = queryAll(
      rowsAfterColumns[0] as HTMLElement,
      '[role="gridcell"]',
    );
    expect(
      firstRowCells[firstRowCells.length - 1]?.getAttribute('data-column-kind'),
    ).toBe('grand-total');
  });

  it('grand total di awal muncul pada window pertama kedua poros', () => {
    const { view, layout } = mountBig('start');
    const root = view.element;

    expect(attribute(root, 'data-pivot-row-start')).toBe('0');
    expect(attribute(root, 'data-pivot-column-start')).toBe('0');
    expect(Number(attribute(root, 'data-pivot-row-end'))).toBeLessThan(
      layout.rows.length,
    );
    expect(Number(attribute(root, 'data-pivot-column-end'))).toBeLessThan(
      layout.columns.length,
    );

    const rows = bodyRows(view);
    expect(rows[0]?.classList.contains('sui-pivot__row--grand-total')).toBe(
      true,
    );
    const columnHeaders = cells(view, 'header', 'columnheader');
    expect(columnHeaders[0]?.getAttribute('data-pivot-kind')).toBe(
      'grand-total',
    );
  });
});

describe('PivotGrid — grand total tidak dipin (PV-012)', () => {
  it('baris dan sel grand total bukan sticky/fixed; hanya header yang sticky', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const { view } = mount(cube);
    const rows = bodyRows(view).filter((row) =>
      row.classList.contains('sui-pivot__row--grand-total'),
    );
    expect(rows).toHaveLength(1);
    const grandRow = rows[0] as HTMLElement;
    expect(['sticky', 'fixed']).not.toContain(styleOf(grandRow).position);

    for (const cell of queryAll(grandRow, '[role="gridcell"]')) {
      expect(['sticky', 'fixed']).not.toContain(styleOf(cell).position);
    }

    // Header tetap sticky: kontras yang membuktikan total tidak ikut dipin.
    const header = group(view, 'header') as HTMLElement;
    expect(styleOf(header).position).toBe('sticky');
    const rowHeader = cells(view, 'body', 'rowheader')[0] as HTMLElement;
    expect(styleOf(rowHeader).position).toBe('sticky');
  });
});

describe('PivotGrid — axe pada grid dengan total (PV-012)', () => {
  it('tidak ada pelanggaran axe critical/serious', async () => {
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
