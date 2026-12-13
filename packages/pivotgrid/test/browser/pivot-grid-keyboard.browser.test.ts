import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';

// Urutan penting: token tema dulu, lalu stylesheet renderer (PV-010 3a/3b).
import '../../../theme/src/tokens.css';
import '../../src/styles/pivot-grid.css';

import type { PivotField } from '../../src/api/types.js';
import { buildPivotCube, type PivotCube } from '../../src/data/cube.js';
import {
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

/**
 * Test browser navigasi keyboard + a11y dasar renderer PivotGrid
 * (PV-010 bagian 3b). Fokus diuji pada root: model fokus yang dipilih adalah
 * satu tab stop + `aria-activedescendant`, bukan roving `tabindex` per sel.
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

interface ContainerSetup {
  readonly height?: number;
  readonly width?: number;
  readonly overflow?: string;
}

const mounted: {
  readonly container: HTMLElement;
  readonly view: PivotGridView;
}[] = [];

function mount(
  cube: PivotCube,
  options: Partial<Omit<PivotGridViewOptions, 'container' | 'cube'>> = {},
  setup: ContainerSetup = {},
): { container: HTMLElement; view: PivotGridView } {
  const container = document.createElement('div');
  if (setup.overflow !== undefined) container.style.overflow = setup.overflow;
  if (setup.height !== undefined) container.style.height = `${setup.height}px`;
  if (setup.width !== undefined) container.style.width = `${setup.width}px`;
  document.body.append(container);
  const view = createPivotGridView({ container, cube, ...options });
  mounted.push({ container, view });
  return { container, view };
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
 * Layout satu level header baris + satu level header kolom dengan cube kosong,
 * supaya jumlah baris/kolom dapat besar tanpa membangun sel cube.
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

function press(
  target: HTMLElement,
  key: string,
  init: KeyboardEventInit = {},
): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function activeCellElement(view: PivotGridView): HTMLElement | null {
  const id = view.element.getAttribute('aria-activedescendant');
  return id === null ? null : document.getElementById(id);
}

/** Posisi sel aktif dalam indeks ARIA absolut (dibaca dari DOM). */
function ariaCell(view: PivotGridView): { row: number; column: number } | null {
  const cell = activeCellElement(view);
  if (cell === null) return null;
  const row = cell.closest('[role="row"]')?.getAttribute('aria-rowindex');
  const column = cell.getAttribute('aria-colindex');
  if (row === undefined || row === null || column === null) return null;
  return { row: Number(row), column: Number(column) };
}

function liveRegion(container: HTMLElement): HTMLElement | null {
  return container.querySelector<HTMLElement>('.sui-pivot__live');
}

function styleRule(selector: string): CSSStyleRule | null {
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSStyleRule && rule.selectorText === selector) {
        return rule;
      }
    }
  }
  return null;
}

/**
 * Sel aktif harus terlihat penuh di dalam area scrollport, di kanan band header
 * baris dan di bawah band header kolom (keduanya sticky menutupi tepi).
 */
function expectCellInside(
  scrollport: HTMLElement,
  view: PivotGridView,
  tolerance = 2,
): void {
  const cell = activeCellElement(view);
  expect(cell).not.toBeNull();
  if (cell === null) return;
  const box = scrollport.getBoundingClientRect();
  const rect = cell.getBoundingClientRect();
  // Lebar band header baris (1 level x 120 px) + tinggi band header kolom
  // (1 level x 24 px) adalah ukuran default layout sintetis di berkas ini.
  const left = box.left + scrollport.clientLeft + 120;
  const top = box.top + scrollport.clientTop + 24;
  const right = box.left + scrollport.clientLeft + scrollport.clientWidth;
  const bottom = box.top + scrollport.clientTop + scrollport.clientHeight;
  expect(rect.left).toBeGreaterThanOrEqual(left - tolerance);
  expect(rect.top).toBeGreaterThanOrEqual(top - tolerance);
  expect(rect.right).toBeLessThanOrEqual(right + tolerance);
  expect(rect.bottom).toBeLessThanOrEqual(bottom + tolerance);
}

afterEach(() => {
  for (const { container, view } of mounted) {
    view.destroy();
    container.remove();
  }
  mounted.length = 0;
});

describe('PivotGridView — model fokus dan tombol navigasi (PV-010 3b)', () => {
  it('root adalah satu tab stop yang dapat difokus dan menerima keydown', () => {
    const { layout, cube } = syntheticGrid(100, 50);
    const { container, view } = mount(cube, {
      layout,
      height: 240,
      width: 400,
      rowHeight: 32,
      columnWidth: 120,
    });
    const root = view.element;

    expect(root.getAttribute('role')).toBe('grid');
    expect(root.tabIndex).toBe(0);
    // Instruksi ringkas terhubung lewat aria-describedby.
    const describedBy = root.getAttribute('aria-describedby');
    expect(describedBy).not.toBeNull();
    expect(
      document.getElementById(describedBy as string)?.textContent,
    ).toContain('tombol panah');

    // Keydown sebelum ada event fokus: tombol pertama hanya mengaktifkan sel
    // terlihat pertama (tanpa pengumuman live region).
    const tanpaFokus = press(root, 'ArrowDown');
    expect(tanpaFokus.defaultPrevented).toBe(true);
    expect(ariaCell(view)).toEqual({ row: 2, column: 2 });
    expect(liveRegion(container)?.textContent).toBe('');

    root.focus();
    expect(document.activeElement).toBe(root);

    const first = activeCellElement(view);
    expect(first).not.toBeNull();
    expect(first?.getAttribute('role')).toBe('gridcell');
    expect(first?.id).toMatch(/^sui-pivot-\d+-cell-r2-c2$/);
    expect(root.getAttribute('aria-activedescendant')).toBe(first?.id);
    expect(ariaCell(view)).toEqual({ row: 2, column: 2 });

    const event = press(root, 'ArrowRight');
    expect(event.defaultPrevented).toBe(true);
    expect(ariaCell(view)).toEqual({ row: 2, column: 3 });
    expect(root.getAttribute('aria-activedescendant')).toBe(
      activeCellElement(view)?.id,
    );
    expect(root.querySelectorAll('[data-pivot-active="true"]')).toHaveLength(1);

    // Fokus ulang tidak menggeser sel aktif dan tidak mengumumkan ulang.
    root.blur();
    root.focus();
    expect(ariaCell(view)).toEqual({ row: 2, column: 3 });
  });

  it('panah memindahkan sel aktif satu langkah sesuai arah', () => {
    const { layout, cube } = syntheticGrid(100, 50);
    const { view } = mount(cube, {
      layout,
      height: 240,
      width: 400,
      rowHeight: 32,
      columnWidth: 120,
    });
    const root = view.element;
    root.focus();

    const sequence: readonly [string, { row: number; column: number }][] = [
      ['ArrowDown', { row: 3, column: 2 }],
      ['ArrowRight', { row: 3, column: 3 }],
      ['ArrowDown', { row: 4, column: 3 }],
      ['ArrowLeft', { row: 4, column: 2 }],
      ['ArrowUp', { row: 3, column: 2 }],
    ];
    for (const [key, expected] of sequence) {
      press(root, key);
      expect(ariaCell(view)).toEqual(expected);
      const cell = activeCellElement(view);
      expect(cell?.getAttribute('data-pivot-active')).toBe('true');
      expect(cell?.id).toBe(root.getAttribute('aria-activedescendant'));
    }
  });

  it('menjepit di tepi grid tanpa membungkus dan fokus tetap di root', () => {
    const { layout, cube } = syntheticGrid(100, 50);
    const { view } = mount(cube, {
      layout,
      height: 240,
      width: 400,
      rowHeight: 32,
      columnWidth: 120,
    });
    const root = view.element;
    root.focus();

    press(root, 'ArrowUp');
    press(root, 'ArrowLeft');
    expect(ariaCell(view)).toEqual({ row: 2, column: 2 });
    press(root, 'ArrowUp');
    press(root, 'ArrowLeft');
    expect(ariaCell(view)).toEqual({ row: 2, column: 2 });

    press(root, 'End', { ctrlKey: true });
    expect(ariaCell(view)).toEqual({ row: 101, column: 51 });
    press(root, 'ArrowDown');
    press(root, 'ArrowRight');
    expect(ariaCell(view)).toEqual({ row: 101, column: 51 });
    expect(document.activeElement).toBe(root);
    expect(root.getAttribute('aria-activedescendant')).toBe(
      activeCellElement(view)?.id,
    );
  });

  it('Home/End per baris dan Ctrl/Cmd+Home/End seluruh grid', () => {
    const { layout, cube } = syntheticGrid(100, 50);
    const { container, view } = mount(
      cube,
      { layout, rowHeight: 32, columnWidth: 120 },
      { overflow: 'auto', height: 240, width: 400 },
    );
    const root = view.element;
    root.focus();

    press(root, 'ArrowDown');
    press(root, 'ArrowDown');
    press(root, 'ArrowRight');
    press(root, 'ArrowRight');
    expect(ariaCell(view)).toEqual({ row: 4, column: 4 });

    press(root, 'End');
    expect(ariaCell(view)).toEqual({ row: 4, column: 51 });
    press(root, 'Home');
    expect(ariaCell(view)).toEqual({ row: 4, column: 2 });

    press(root, 'End', { ctrlKey: true });
    expect(ariaCell(view)).toEqual({ row: 101, column: 51 });
    expect(container.scrollTop).toBeGreaterThan(0);
    press(root, 'Home', { ctrlKey: true });
    expect(ariaCell(view)).toEqual({ row: 2, column: 2 });
    expect(container.scrollTop).toBe(0);

    // macOS: Cmd juga diperlakukan sebagai modifier tepi grid.
    press(root, 'End', { metaKey: true });
    expect(ariaCell(view)).toEqual({ row: 101, column: 51 });
    press(root, 'Home', { metaKey: true });
    expect(ariaCell(view)).toEqual({ row: 2, column: 2 });
  });

  it('PageDown/PageUp memindahkan satu viewport baris', () => {
    const { layout, cube } = syntheticGrid(100, 50);
    const { container, view } = mount(
      cube,
      { layout, rowHeight: 32, columnWidth: 120 },
      { overflow: 'auto', height: 320, width: 400 },
    );
    const root = view.element;
    root.focus();

    // Body efektif = tinggi scrollport - band header kolom; satu halaman adalah
    // jumlah baris penuh di area itu.
    const page = Math.max(1, Math.floor((container.clientHeight - 24) / 32));
    expect(page).toBeGreaterThan(1);

    press(root, 'PageDown');
    expect(ariaCell(view)).toEqual({ row: 2 + page, column: 2 });
    press(root, 'PageDown');
    expect(ariaCell(view)).toEqual({ row: 2 + page * 2, column: 2 });
    press(root, 'PageUp');
    expect(ariaCell(view)).toEqual({ row: 2 + page, column: 2 });
    press(root, 'PageUp');
    expect(ariaCell(view)).toEqual({ row: 2, column: 2 });
    press(root, 'PageDown');
    press(root, 'PageDown');
    press(root, 'End', { ctrlKey: true });
    press(root, 'PageDown');
    expect(ariaCell(view)).toEqual({ row: 101, column: 51 });
  });
});

describe('PivotGridView — sel aktif digulirkan ke viewport (PV-010 3b)', () => {
  it('menggulir ke sel aktif pada mode managed', () => {
    const { layout, cube } = syntheticGrid(100, 50);
    const { view } = mount(cube, {
      layout,
      height: 240,
      width: 400,
      rowHeight: 32,
      columnWidth: 120,
    });
    const root = view.element;
    root.focus();

    press(root, 'End', { ctrlKey: true });
    expect(ariaCell(view)).toEqual({ row: 101, column: 51 });
    expect(root.scrollTop).toBeGreaterThan(0);
    expect(root.scrollLeft).toBeGreaterThan(0);
    expectCellInside(root, view);

    // Mundur satu halaman: sel tetap terlihat dan scroll ikut mundur.
    const before = root.scrollTop;
    press(root, 'PageUp');
    const page = Math.max(1, Math.floor((root.clientHeight - 24) / 32));
    expect(ariaCell(view)).toEqual({ row: 101 - page, column: 51 });
    expect(root.scrollTop).toBeLessThan(before);
    expectCellInside(root, view);
  });

  it('menggulir ke sel aktif pada mode container', () => {
    const { layout, cube } = syntheticGrid(100, 50);
    const { container, view } = mount(
      cube,
      { layout, rowHeight: 32, columnWidth: 120 },
      { overflow: 'auto', height: 240, width: 400 },
    );
    const root = view.element;
    // Container pemanggil tetap menjadi satu-satunya scroller.
    expect(root.classList.contains('sui-pivot__grid--scrollport')).toBe(false);
    root.focus();

    press(root, 'End', { ctrlKey: true });
    expect(ariaCell(view)).toEqual({ row: 101, column: 51 });
    expect(container.scrollTop).toBeGreaterThan(0);
    expect(container.scrollLeft).toBeGreaterThan(0);
    expectCellInside(container, view);
  });

  it('menggulir horizontal dengan lebar kolom berbeda-beda', () => {
    const { layout, cube } = syntheticGrid(20, 6);
    const widths = [50, 70, 90, 110, 130, 150];
    const { container, view } = mount(
      cube,
      { layout, columnWidths: widths, rowHeight: 32 },
      { overflow: 'auto', height: 320, width: 400 },
    );
    const root = view.element;
    root.focus();

    // Area data terlihat mulai di kanan band header baris, jadi sel terlihat
    // pertama adalah kolom data 0 (aria-colindex 2) di baris data 0.
    expect(ariaCell(view)).toEqual({ row: 2, column: 2 });

    press(root, 'End');
    expect(ariaCell(view)).toEqual({ row: 2, column: 7 });
    expect(container.scrollLeft).toBeGreaterThan(0);
    expectCellInside(container, view);

    press(root, 'Home');
    expect(ariaCell(view)).toEqual({ row: 2, column: 2 });
    expect(container.scrollLeft).toBe(0);
  });

  it('container belum terukur: navigasi tetap jalan tanpa menggulir', () => {
    const { layout, cube } = syntheticGrid(20, 3);
    const { container, view } = mount(
      cube,
      { layout, rowHeight: 32 },
      { overflow: 'auto', height: 0, width: 0 },
    );
    const root = view.element;
    expect(container.clientHeight).toBe(0);
    root.focus();

    expect(ariaCell(view)).toEqual({ row: 2, column: 2 });
    press(root, 'ArrowDown');
    expect(ariaCell(view)).toEqual({ row: 3, column: 2 });
    // Viewport 0: satu halaman minimal satu baris.
    press(root, 'PageDown');
    expect(ariaCell(view)).toEqual({ row: 4, column: 2 });
    press(root, 'End', { ctrlKey: true });
    expect(ariaCell(view)).toEqual({ row: 21, column: 4 });
    expect(container.scrollTop).toBe(0);
    expect(container.scrollLeft).toBe(0);
  });
});

describe('PivotGridView — live region dan fokus visual (PV-010 3b)', () => {
  it('live region hanya diperbarui saat navigasi keyboard, tidak saat scroll', async () => {
    const { layout, cube } = syntheticGrid(100, 50);
    const { container, view } = mount(cube, {
      layout,
      height: 240,
      width: 400,
      rowHeight: 32,
      columnWidth: 120,
    });
    const root = view.element;
    const live = liveRegion(container);
    expect(live).not.toBeNull();
    expect(live?.getAttribute('role')).toBe('status');
    expect(live?.getAttribute('aria-live')).toBe('polite');
    expect(live?.getAttribute('aria-atomic')).toBe('true');

    root.focus();
    expect(live?.textContent).toBe('');

    // Scroll biasa tidak mengumumkan apa pun, juga tidak menggeser sel aktif.
    root.scrollTop = 640;
    root.dispatchEvent(new Event('scroll'));
    await settle();
    expect(live?.textContent).toBe('');
    expect(ariaCell(view)).toBeNull();
    expect(root.getAttribute('aria-activedescendant')).toBeNull();

    // Navigasi keyboard mengumumkan posisi absolut (baris/kolom + header).
    press(root, 'ArrowDown');
    expect(live?.textContent).toBe('Baris 3 dari 101, kolom 2 dari 51.');
    press(root, 'ArrowRight');
    expect(live?.textContent).toBe('Baris 3 dari 101, kolom 3 dari 51.');

    const before = live?.textContent;
    root.scrollTop = 1280;
    root.dispatchEvent(new Event('scroll'));
    await settle();
    expect(live?.textContent).toBe(before);
  });

  it('fokus visual memakai token tema tanpa warna hardcode', () => {
    const { layout, cube } = syntheticGrid(100, 50);
    const { view } = mount(cube, {
      layout,
      height: 240,
      width: 400,
      rowHeight: 32,
      columnWidth: 120,
    });
    const root = view.element;
    root.focus();
    press(root, 'ArrowDown');

    // Aturan :focus-visible root memakai CSS variable token tema.
    const rule = styleRule('.sui-pivot__grid:focus-visible');
    expect(rule).not.toBeNull();
    const outline = rule?.style.getPropertyValue('outline') ?? '';
    expect(outline).toContain('var(--sui-focus-ring-width)');
    expect(outline).toContain('var(--sui-focus-ring-color)');
    expect(outline).not.toMatch(/#[0-9a-f]{3,8}|rgb\(/i);

    // Computed style sel aktif sama dengan nilai token yang diresolusi browser.
    const cell = activeCellElement(view);
    expect(cell).not.toBeNull();
    if (cell === null) return;
    const probe = document.createElement('div');
    probe.style.outlineStyle = 'solid';
    probe.style.outlineColor = 'var(--sui-focus-ring-color)';
    probe.style.outlineWidth = 'var(--sui-focus-ring-width)';
    document.body.append(probe);
    const expected = getComputedStyle(probe);
    const actual = getComputedStyle(cell);
    expect(actual.outlineStyle).toBe('solid');
    expect(actual.outlineColor).toBe(expected.outlineColor);
    expect(actual.outlineWidth).toBe(expected.outlineWidth);
    probe.remove();

    // Root fokus juga memakai cincin token (bukan `outline: none`).
    expect(getComputedStyle(root).outlineStyle).not.toBe('none');
  });

  it('Enter/Space tanpa grup expandable tetap no-op dan header tidak dapat difokus', () => {
    const { layout, cube } = syntheticGrid(100, 50);
    const { view } = mount(cube, {
      layout,
      height: 240,
      width: 400,
      rowHeight: 32,
      columnWidth: 120,
    });
    const root = view.element;
    root.focus();
    const before = ariaCell(view);

    // Layout sintetis ini hanya punya leaf (tanpa children), jadi target
    // toggle ekspansi (PV-011) tidak ada: Enter/Space harus tetap no-op dan
    // tidak boleh mencegah default. Perilaku toggle pada grup nyata diuji di
    // `pivot-grid-expand.browser.test.ts`.
    const enter = press(root, 'Enter');
    const space = press(root, ' ');
    const altArrow = press(root, 'ArrowDown', { altKey: true });
    expect(enter.defaultPrevented).toBe(false);
    expect(space.defaultPrevented).toBe(false);
    expect(altArrow.defaultPrevented).toBe(false);
    expect(ariaCell(view)).toEqual(before);

    // Tidak ada grup expandable: tidak ada aria-expanded maupun atribut
    // interaktif lain yang menyesatkan.
    expect(root.querySelector('[aria-expanded]')).toBeNull();
    expect(root.querySelector('[data-pivot-expandable]')).toBeNull();
    // Hanya root yang menjadi tab stop; sel/header tidak fokusabel.
    expect(root.querySelectorAll('[tabindex]')).toHaveLength(0);
    expect(
      root.querySelector('[role="columnheader"]')?.getAttribute('tabindex'),
    ).toBeNull();
  });

  it('grid kosong tidak punya sel aktif dan tidak error saat keydown', () => {
    const emptyCube = buildPivotCube([], SIMPLE_FIELDS);
    const { view } = mount(emptyCube, {
      layoutOptions: { showGrandTotals: false },
    });
    const root = view.element;

    expect(root.tabIndex).toBe(0);
    root.focus();
    expect(root.getAttribute('aria-activedescendant')).toBeNull();
    expect(() => press(root, 'ArrowDown')).not.toThrow();
    expect(root.getAttribute('aria-activedescendant')).toBeNull();
    expect(activeCellElement(view)).toBeNull();
  });

  it('tidak ada pelanggaran axe critical/serious setelah interaksi keyboard', async () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const { container, view } = mount(cube, {
      height: 240,
      width: 400,
      rowHeight: 32,
      columnWidth: 120,
    });
    const root = view.element;
    root.focus();
    press(root, 'ArrowDown');
    press(root, 'ArrowRight');
    press(root, 'PageDown');
    press(root, 'End', { ctrlKey: true });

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
