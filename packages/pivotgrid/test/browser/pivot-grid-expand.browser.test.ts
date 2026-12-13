import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';

// Urutan penting: token tema dulu, lalu stylesheet renderer.
import '../../../theme/src/tokens.css';
import '../../src/styles/pivot-grid.css';

import type { PivotField, PivotExpandEvent } from '../../src/api/types.js';
import { buildPivotCube, type PivotCube } from '../../src/data/cube.js';
import {
  createPivotGridView,
  type PivotGridView,
  type PivotGridViewOptions,
} from '../../src/view/pivot-grid-view.js';

/**
 * Test browser ekspansi runtime renderer PivotGrid (PV-011 bagian 1).
 *
 * Fokus berkas ini adalah perilaku yang terlihat pengguna: jumlah baris/kolom
 * berubah saat toggle, `aria-expanded` konsisten, event beserta pembatalannya,
 * dan sel aktif tetap wajar setelah layout menyusut. Detail murni state
 * (himpunan path) diuji lewat perilaku ini, bukan lewat ekspor internal.
 */

interface Order {
  readonly region?: string | null;
  readonly city?: string | null;
  readonly store?: string | null;
  readonly year?: string | null;
  readonly quarter?: string | null;
  readonly amount?: number | null;
}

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

/** Layout penuh: 10 baris (3 level + subtotal + grand total), 6 kolom. */
const FULL_ROW_COUNT = 10;
const FULL_COLUMN_COUNT = 6;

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
  // Ukuran besar: window menampilkan seluruh layout sehingga tes bisa fokus
  // pada ekspansi, bukan pada virtualisasi (yang sudah diuji PV-010).
  const view = createPivotGridView({
    container,
    cube,
    height: 800,
    width: 1600,
    rowHeight: 32,
    columnWidth: 120,
    ...options,
  });
  mounted.push({ container, view });
  return { container, view };
}

function orderCube(): PivotCube {
  return buildPivotCube(ORDER_ROWS, ORDER_FIELDS);
}

function queryAll(root: ParentNode, selector: string): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(selector)];
}

function bodyRows(view: PivotGridView): HTMLElement[] {
  return queryAll(view.element, '.sui-pivot__body [role="row"]');
}

function rowCount(view: PivotGridView): number {
  return bodyRows(view).length;
}

/** Jumlah sel data baris pertama = jumlah kolom layout yang dirender. */
function columnCount(view: PivotGridView): number {
  const first = bodyRows(view)[0];
  if (first === undefined) return 0;
  return queryAll(first, '[role="gridcell"]').length;
}

/** Header expandable dengan poros + path tertentu (path dibaca dari dataset). */
function expandableHeader(
  view: PivotGridView,
  axis: 'row' | 'column',
  path: readonly string[],
): HTMLElement | null {
  const key = JSON.stringify(path);
  return (
    queryAll(view.element, '[data-pivot-expandable="true"]').find(
      (element) =>
        element.dataset['pivotAxis'] === axis &&
        element.dataset['pivotPath'] === key,
    ) ?? null
  );
}

/** Header berdasarkan teks + peran, untuk leaf/subtotal/grand total. */
function headerByText(
  view: PivotGridView,
  role: 'rowheader' | 'columnheader',
  text: string,
): HTMLElement | null {
  return (
    queryAll(view.element, `[role="${role}"]`).find(
      (element) => element.textContent === text,
    ) ?? null
  );
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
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

function click(target: HTMLElement): MouseEvent {
  const event = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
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

function ariaExpanded(
  view: PivotGridView,
  axis: 'row' | 'column',
  path: readonly string[],
): string | null {
  return (
    expandableHeader(view, axis, path)?.getAttribute('aria-expanded') ?? null
  );
}

afterEach(() => {
  for (const { container, view } of mounted) {
    view.destroy();
    container.remove();
  }
  mounted.length = 0;
});

describe('PivotGridView — toggle lewat klik (PV-011 bagian 1)', () => {
  it('klik header grup baris menutup dan membuka subtree beserta aria-expanded', () => {
    const { view } = mount(orderCube());
    const root = view.element;

    expect(rowCount(view)).toBe(FULL_ROW_COUNT);
    expect(columnCount(view)).toBe(FULL_COLUMN_COUNT);
    expect(ariaExpanded(view, 'row', ['A'])).toBe('true');
    expect(expandableHeader(view, 'row', ['A', 'X'])).not.toBeNull();
    expect(headerByText(view, 'rowheader', 'X')).not.toBeNull();

    click(expandableHeader(view, 'row', ['A']) as HTMLElement);
    // A/X/S1, A/X/S2, A/X, A/Y/S1, A/Y, A hilang; tinggal A, B/Z/S1, B/Z, B, GT.
    expect(rowCount(view)).toBe(5);
    expect(ariaExpanded(view, 'row', ['A'])).toBe('false');
    expect(expandableHeader(view, 'row', ['A', 'X'])).toBeNull();
    expect(headerByText(view, 'rowheader', 'X')).toBeNull();
    // S1 milik B/Z masih tampil; yang hilang adalah subtree A.
    expect(headerByText(view, 'rowheader', 'S1')).not.toBeNull();
    // aria-rowcount absolut ikut mengecil karena level header baris menyusut.
    expect(root.getAttribute('aria-rowcount')).toBe(`${2 + 5}`);

    click(expandableHeader(view, 'row', ['A']) as HTMLElement);
    expect(rowCount(view)).toBe(FULL_ROW_COUNT);
    expect(ariaExpanded(view, 'row', ['A'])).toBe('true');
    expect(expandableHeader(view, 'row', ['A', 'X'])).not.toBeNull();
    expect(headerByText(view, 'rowheader', 'X')).not.toBeNull();
  });

  it('klik header grup kolom menyembunyikan kolom anak dan mengubah aria-colcount', () => {
    const { view } = mount(orderCube());
    const root = view.element;

    expect(columnCount(view)).toBe(FULL_COLUMN_COUNT);
    expect(ariaExpanded(view, 'column', ['2024'])).toBe('true');
    expect(expandableHeader(view, 'column', ['2024', 'Q1'])).toBeNull();

    click(expandableHeader(view, 'column', ['2024']) as HTMLElement);
    // 2024/Q1, 2024/Q2, subtotal 2024 hilang; tinggal 2024, 2025/Q1, 2025, GT.
    expect(columnCount(view)).toBe(4);
    expect(ariaExpanded(view, 'column', ['2024'])).toBe('false');
    // Q2 hanya ada di bawah 2024, jadi ikut hilang; Q1 milik 2025 tetap ada.
    expect(headerByText(view, 'columnheader', 'Q2')).toBeNull();
    expect(headerByText(view, 'columnheader', 'Q1')).not.toBeNull();
    expect(root.getAttribute('aria-colcount')).toBe(`${3 + 4}`);

    click(expandableHeader(view, 'column', ['2024']) as HTMLElement);
    expect(columnCount(view)).toBe(FULL_COLUMN_COUNT);
    expect(ariaExpanded(view, 'column', ['2024'])).toBe('true');
  });

  it('hanya header member expandable yang memiliki data-pivot-expandable', () => {
    const { view } = mount(orderCube());
    const expandable = queryAll(view.element, '[data-pivot-expandable="true"]');
    expect(expandable.length).toBeGreaterThan(0);
    for (const element of expandable) {
      expect(element.getAttribute('data-pivot-kind')).toBe('member');
      expect(element.getAttribute('aria-expanded')).toMatch(/^(true|false)$/);
    }
    // Leaf toko, subtotal kolom, dan grand total tidak pernah interaktif.
    expect(
      headerByText(view, 'rowheader', 'S1')?.hasAttribute('aria-expanded'),
    ).toBe(false);
    expect(
      headerByText(view, 'rowheader', 'Grand total')?.hasAttribute(
        'aria-expanded',
      ),
    ).toBe(false);
    expect(
      headerByText(view, 'columnheader', 'Grand total')?.hasAttribute(
        'aria-expanded',
      ),
    ).toBe(false);
    const subtotal = queryAll(view.element, '[data-pivot-kind="subtotal"]');
    expect(subtotal.length).toBeGreaterThan(0);
    for (const element of subtotal) {
      expect(element.hasAttribute('aria-expanded')).toBe(false);
    }
  });
});

describe('PivotGridView — toggle lewat keyboard (PV-011 bagian 1)', () => {
  it('Enter/Space men-toggle grup baris dan Ctrl/Meta+Enter grup kolom', () => {
    // Mulai dari semua grup kolaps agar sel aktif berada tepat di baris/kolom
    // grup (semantik toggle: hanya node member expandable yang ditangani).
    const { view } = mount(orderCube(), {
      layoutOptions: { expandedRows: [], expandedColumns: [] },
    });
    const root = view.element;
    expect(rowCount(view)).toBe(3);
    expect(columnCount(view)).toBe(3);

    root.focus();
    expect(ariaCell(view)).toEqual({ row: 2, column: 2 });

    // Enter pada baris grup A membuka A. State awal eksplisit kosong berarti
    // cucu (A/X, A/Y) tetap kolaps sampai grupnya di-toggle sendiri.
    const enter = press(root, 'Enter');
    expect(enter.defaultPrevented).toBe(true);
    expect(rowCount(view)).toBe(5);
    expect(ariaExpanded(view, 'row', ['A'])).toBe('true');

    // Aktif pindah ke subtotal A; turun ke grup B lalu Space membuka B.
    press(root, 'ArrowDown');
    press(root, ' ');
    // B membuka B/Z (masih kolaps) dan subtotal B, bukan seluruh cucunya.
    expect(rowCount(view)).toBe(6);
    expect(ariaExpanded(view, 'row', ['B'])).toBe('true');

    // Ctrl+Enter pada kolom 2024 (kolom aktif masih 2024) membuka 2024.
    const ctrlEnter = press(root, 'Enter', { ctrlKey: true });
    expect(ctrlEnter.defaultPrevented).toBe(true);
    expect(columnCount(view)).toBe(5);
    expect(ariaExpanded(view, 'column', ['2024'])).toBe('true');

    // Meta+Enter (macOS) pada kolom 2025 membuka 2025.
    press(root, 'ArrowRight');
    press(root, 'Enter', { metaKey: true });
    expect(columnCount(view)).toBe(FULL_COLUMN_COUNT);
    expect(ariaExpanded(view, 'column', ['2025'])).toBe('true');
  });

  it('Enter pada leaf men-toggle grup terdekat dan grand total tetap no-op', () => {
    const { view } = mount(orderCube());
    const root = view.element;
    root.focus();
    expect(ariaCell(view)).toEqual({ row: 3, column: 4 });

    // Baris pertama adalah leaf A/X/S1. Keyboard memakai prefix grup terdekat
    // (A/X), jadi satu sel yang sama bisa menutup DAN membuka grup itu.
    const leafEnter = press(root, 'Enter');
    expect(leafEnter.defaultPrevented).toBe(true);
    expect(rowCount(view)).toBe(8);
    expect(ariaExpanded(view, 'row', ['A', 'X'])).toBe('false');
    // Leaf sendiri tidak pernah menjadi grup expandable.
    expect(ariaExpanded(view, 'row', ['A', 'X', 'S1'])).toBeNull();

    const leafSpace = press(root, ' ');
    expect(leafSpace.defaultPrevented).toBe(true);
    expect(rowCount(view)).toBe(FULL_ROW_COUNT);
    expect(ariaExpanded(view, 'row', ['A', 'X'])).toBe('true');

    // Grand total baris/kolom tidak punya prefix grup: no-op untuk Enter
    // maupun Ctrl+Enter, tanpa preventDefault.
    press(root, 'End', { ctrlKey: true });
    const totalEnter = press(root, 'Enter');
    const totalCtrlEnter = press(root, 'Enter', { ctrlKey: true });
    expect(totalEnter.defaultPrevented).toBe(false);
    expect(totalCtrlEnter.defaultPrevented).toBe(false);
    expect(rowCount(view)).toBe(FULL_ROW_COUNT);
    expect(columnCount(view)).toBe(FULL_COLUMN_COUNT);
  });

  it('Enter pada baris subtotal menutup grup yang sedang terbuka (dua arah)', () => {
    const { view } = mount(orderCube());
    const root = view.element;
    root.focus();
    expect(ariaCell(view)).toEqual({ row: 3, column: 4 });

    // Turun ke subtotal A/X (indeks data 2). Grup terbuka diwakili subtotal,
    // bukan entri `member`; dulu Enter di sini no-op sehingga grup tidak bisa
    // ditutup dari keyboard.
    press(root, 'ArrowDown');
    press(root, 'ArrowDown');
    expect(
      bodyRows(view)[2]?.querySelector('[data-row-kind="subtotal"]'),
    ).not.toBeNull();
    const closeEnter = press(root, 'Enter');
    expect(closeEnter.defaultPrevented).toBe(true);
    expect(rowCount(view)).toBe(8);
    expect(ariaExpanded(view, 'row', ['A', 'X'])).toBe('false');

    // Enter/Space berikutnya membuka grup yang sama kembali.
    expect(press(root, ' ').defaultPrevented).toBe(true);
    expect(rowCount(view)).toBe(FULL_ROW_COUNT);
    expect(ariaExpanded(view, 'row', ['A', 'X'])).toBe('true');

    // Subtotal A (indeks data 5) menutup seluruh subtree A, bukan hanya A/X.
    press(root, 'ArrowDown');
    press(root, 'ArrowDown');
    press(root, 'ArrowDown');
    expect(
      bodyRows(view)[5]?.querySelector('[data-row-kind="subtotal"]'),
    ).not.toBeNull();
    press(root, 'Enter');
    expect(rowCount(view)).toBe(5);
    expect(ariaExpanded(view, 'row', ['A'])).toBe('false');
    expect(headerByText(view, 'rowheader', 'X')).toBeNull();

    // Dan membukanya kembali memulihkan subtree yang tersimpan.
    press(root, 'Enter');
    expect(rowCount(view)).toBe(FULL_ROW_COUNT);
    expect(ariaExpanded(view, 'row', ['A'])).toBe('true');
  });
});

describe('PivotGridView — event ekspansi dan pembatalan (PV-011 bagian 1)', () => {
  interface Recorded {
    readonly axis: 'row' | 'column';
    readonly path: readonly string[];
    readonly expanded: boolean;
    readonly ariaDuringEvent: string | null;
  }

  it('payload event benar, dirender setelah handler, dan tidak ada event no-op', () => {
    const recorded: Recorded[] = [];
    const { view } = mount(orderCube(), {
      onFieldValueExpanded: (event: PivotExpandEvent) => {
        recorded.push({
          axis: event.axis,
          path: event.path,
          expanded: event.expanded,
          ariaDuringEvent: ariaExpanded(view, 'row', ['A']),
        });
      },
      onFieldValueCollapsed: (event: PivotExpandEvent) => {
        recorded.push({
          axis: event.axis,
          path: event.path,
          expanded: event.expanded,
          ariaDuringEvent: ariaExpanded(view, 'row', ['A']),
        });
      },
    });

    // Tutup A: state sementara diterapkan sebelum event, tetapi DOM masih lama
    // karena render berjalan setelah handler selesai.
    click(expandableHeader(view, 'row', ['A']) as HTMLElement);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toEqual({
      axis: 'row',
      path: ['A'],
      expanded: false,
      ariaDuringEvent: 'true',
    });
    expect(ariaExpanded(view, 'row', ['A'])).toBe('false');
    expect(rowCount(view)).toBe(5);

    // Buka lagi.
    click(expandableHeader(view, 'row', ['A']) as HTMLElement);
    expect(recorded).toHaveLength(2);
    expect(recorded[1]).toMatchObject({
      axis: 'row',
      path: ['A'],
      expanded: true,
    });
    expect(rowCount(view)).toBe(FULL_ROW_COUNT);

    // Klik header kolom: axis/path mengikuti poros kolom.
    click(expandableHeader(view, 'column', ['2025']) as HTMLElement);
    expect(recorded).toHaveLength(3);
    expect(recorded[2]).toMatchObject({
      axis: 'column',
      path: ['2025'],
      expanded: false,
    });

    // No-op tidak menembakkan event.
    click(headerByText(view, 'rowheader', 'S1') as HTMLElement);
    click(headerByText(view, 'rowheader', 'Grand total') as HTMLElement);
    expect(recorded).toHaveLength(3);
  });

  it('cancel() mengembalikan state dan melewati render', () => {
    const { view } = mount(orderCube(), {
      onFieldValueCollapsed: (event) => {
        event.cancel();
      },
      onFieldValueExpanded: (event) => {
        event.cancel();
      },
    });
    const root = view.element;
    const header = expandableHeader(view, 'row', ['A']) as HTMLElement;
    const cell = queryAll(root, '.sui-pivot__cell')[0] as HTMLElement;

    click(header);
    expect(rowCount(view)).toBe(FULL_ROW_COUNT);
    expect(ariaExpanded(view, 'row', ['A'])).toBe('true');
    // Render dilewati sepenuhnya: elemen DOM yang sama masih terpasang.
    expect(queryAll(root, '.sui-pivot__cell')[0]).toBe(cell);

    // Pembatalan juga berlaku untuk pembukaan grup dari state kolaps.
    const { view: collapsed } = mount(orderCube(), {
      layoutOptions: { expandedRows: [] },
      onFieldValueExpanded: (event) => {
        event.cancel();
      },
    });
    const collapsedCell = queryAll(
      collapsed.element,
      '.sui-pivot__cell',
    )[0] as HTMLElement;
    click(expandableHeader(collapsed, 'row', ['A']) as HTMLElement);
    expect(rowCount(collapsed)).toBe(3);
    expect(ariaExpanded(collapsed, 'row', ['A'])).toBe('false');
    expect(queryAll(collapsed.element, '.sui-pivot__cell')[0]).toBe(
      collapsedCell,
    );
  });
});

describe('PivotGridView — sel aktif setelah toggle (PV-011 bagian 1)', () => {
  it('mempertahankan sel aktif yang masih ada saat grup lain dikolaps', () => {
    const { view } = mount(orderCube());
    const root = view.element;
    root.focus();
    press(root, 'ArrowDown');
    expect(ariaCell(view)).toEqual({ row: 4, column: 4 });

    // B dikolaps: baris A/X/S2 tetap ada sehingga sel aktif tidak bergeser.
    click(expandableHeader(view, 'row', ['B']) as HTMLElement);
    expect(ariaCell(view)).toEqual({ row: 4, column: 4 });
    expect(activeCellElement(view)).not.toBeNull();
  });

  it('memindahkan sel aktif ke prefix terdekat saat subtree-nya dikolaps', () => {
    const { view } = mount(orderCube());
    const root = view.element;
    root.focus();
    // Baris 1 = A/X/S2 (leaf). Kolaps A menyembunyikan A/X/S2 dan A/X.
    press(root, 'ArrowDown');
    expect(ariaCell(view)).toEqual({ row: 4, column: 4 });

    click(expandableHeader(view, 'row', ['A']) as HTMLElement);
    // Baris member A kini indeks data 0, kolom tetap 0; level header baris
    // tetap 3 karena subtree B masih terbuka penuh.
    expect(ariaCell(view)).toEqual({ row: 2 + 0 + 1, column: 3 + 0 + 1 });
    expect(activeCellElement(view)).not.toBeNull();
    expect(root.getAttribute('aria-activedescendant')).toBe(
      activeCellElement(view)?.id,
    );
  });

  it('memindahkan kolom aktif ke grup kolom terdekat dan mempertahankan baris', () => {
    const { view } = mount(orderCube());
    const root = view.element;
    root.focus();
    // Kolom 1 = 2024/Q2.
    press(root, 'ArrowRight');
    expect(ariaCell(view)).toEqual({ row: 3, column: 5 });

    click(expandableHeader(view, 'column', ['2024']) as HTMLElement);
    // Baris tetap indeks data 0; kolom pindah ke 2024 (indeks data 0).
    expect(ariaCell(view)).toEqual({ row: 3, column: 4 });
    const cell = activeCellElement(view);
    expect(cell?.getAttribute('data-column-kind')).toBe('member');
  });
});

describe('PivotGridView — state ekspansi awal dan nested (PV-011 bagian 1)', () => {
  it('expandAll membuka semua grup sebagai state awal', () => {
    const { view } = mount(orderCube(), { expandAll: true });
    expect(rowCount(view)).toBe(FULL_ROW_COUNT);
    expect(columnCount(view)).toBe(FULL_COLUMN_COUNT);
    for (const path of [['A'], ['A', 'X'], ['A', 'Y'], ['B'], ['B', 'Z']]) {
      expect(ariaExpanded(view, 'row', path)).toBe('true');
    }
    for (const path of [['2024'], ['2025']]) {
      expect(ariaExpanded(view, 'column', path)).toBe('true');
    }
  });

  it('expandAll: false menutup semua grup sebagai state awal', () => {
    const { view } = mount(orderCube(), { expandAll: false });
    expect(rowCount(view)).toBe(3);
    expect(columnCount(view)).toBe(3);
    for (const path of [['A'], ['B']]) {
      expect(ariaExpanded(view, 'row', path)).toBe('false');
    }
    for (const path of [['2024'], ['2025']]) {
      expect(ariaExpanded(view, 'column', path)).toBe('false');
    }

    // State awal kosong tetap bisa dibuka satu per satu; toggle pertama tidak
    // ikut membuka grup lain (materialisasi hanya grup yang relevan).
    click(expandableHeader(view, 'row', ['A']) as HTMLElement);
    expect(rowCount(view)).toBe(5);
    expect(ariaExpanded(view, 'row', ['A'])).toBe('true');
    expect(ariaExpanded(view, 'row', ['B'])).toBe('false');
  });

  it('tanpa expandAll (undefined) semua grup tetap terbuka', () => {
    const { view } = mount(orderCube());
    expect(rowCount(view)).toBe(FULL_ROW_COUNT);
    expect(columnCount(view)).toBe(FULL_COLUMN_COUNT);
    expect(ariaExpanded(view, 'row', ['A'])).toBe('true');
    expect(ariaExpanded(view, 'column', ['2024'])).toBe('true');
  });

  it('layoutOptions eksplisit menang atas expandAll', () => {
    // expandedRows eksplisit + expandAll false: baris mengikuti daftar, kolom
    // tetap memakai fallback expandAll (kolaps).
    const { view } = mount(orderCube(), {
      expandAll: false,
      layoutOptions: { expandedRows: [['A'], ['A', 'X']] },
    });
    expect(rowCount(view)).toBe(7);
    expect(columnCount(view)).toBe(3);
    expect(ariaExpanded(view, 'row', ['A'])).toBe('true');
    expect(ariaExpanded(view, 'row', ['A', 'X'])).toBe('true');
    expect(ariaExpanded(view, 'row', ['A', 'Y'])).toBe('false');
    expect(ariaExpanded(view, 'column', ['2024'])).toBe('false');

    // expandedRows kosong eksplisit + expandAll true: eksplisit tetap menang
    // (baris kolaps), kolom memakai fallback expandAll (terbuka).
    const { view: rowsCollapsed } = mount(orderCube(), {
      expandAll: true,
      layoutOptions: { expandedRows: [] },
    });
    expect(rowCount(rowsCollapsed)).toBe(3);
    expect(columnCount(rowsCollapsed)).toBe(FULL_COLUMN_COUNT);
    expect(ariaExpanded(rowsCollapsed, 'row', ['A'])).toBe('false');
    expect(ariaExpanded(rowsCollapsed, 'column', ['2024'])).toBe('true');
  });

  it('layoutOptions.expandedRows/expandedColumns menjadi state awal per poros', () => {
    const { view } = mount(orderCube(), {
      layoutOptions: {
        expandedRows: [['A'], ['A', 'X']],
        expandedColumns: [['2024']],
      },
    });
    // A/X terbuka, A/Y & B kolaps; 2024 terbuka, 2025 kolaps.
    expect(rowCount(view)).toBe(7);
    expect(columnCount(view)).toBe(5);
    expect(ariaExpanded(view, 'row', ['A'])).toBe('true');
    expect(ariaExpanded(view, 'row', ['A', 'X'])).toBe('true');
    expect(ariaExpanded(view, 'row', ['A', 'Y'])).toBe('false');
    expect(ariaExpanded(view, 'row', ['B'])).toBe('false');
    expect(ariaExpanded(view, 'column', ['2024'])).toBe('true');
    expect(ariaExpanded(view, 'column', ['2025'])).toBe('false');
  });

  it('daftar ekspansi kosong membuat semua grup kolaps', () => {
    const { view } = mount(orderCube(), {
      layoutOptions: { expandedRows: [], expandedColumns: [] },
    });
    expect(rowCount(view)).toBe(3);
    expect(columnCount(view)).toBe(3);
    expect(ariaExpanded(view, 'row', ['A'])).toBe('false');
    expect(ariaExpanded(view, 'row', ['B'])).toBe('false');
    expect(ariaExpanded(view, 'column', ['2024'])).toBe('false');
    expect(ariaExpanded(view, 'column', ['2025'])).toBe('false');
  });

  it('menutup induk menyembunyikan cucu dan membukanya kembali memunculkannya', () => {
    const { view } = mount(orderCube());
    expect(headerByText(view, 'rowheader', 'S1')).not.toBeNull();

    click(expandableHeader(view, 'row', ['A']) as HTMLElement);
    click(expandableHeader(view, 'row', ['B']) as HTMLElement);
    expect(rowCount(view)).toBe(3);
    expect(headerByText(view, 'rowheader', 'S1')).toBeNull();
    expect(headerByText(view, 'rowheader', 'Z')).toBeNull();

    click(expandableHeader(view, 'row', ['A']) as HTMLElement);
    // Path turunan A/X, A/Y (dan B/Z) tetap tersimpan; A kembali terbuka penuh.
    expect(ariaExpanded(view, 'row', ['A'])).toBe('true');
    expect(ariaExpanded(view, 'row', ['A', 'X'])).toBe('true');
    expect(headerByText(view, 'rowheader', 'S1')).not.toBeNull();
    expect(rowCount(view)).toBe(8);
    expect(headerByText(view, 'rowheader', 'Z')).toBeNull();
  });

  it('update() membangun ulang layout memakai state ekspansi terbaru', () => {
    const { view } = mount(orderCube());
    click(expandableHeader(view, 'row', ['A']) as HTMLElement);
    expect(rowCount(view)).toBe(5);

    // Opsi layout baru mereset state awal: semua grup kolaps.
    view.update({ layoutOptions: { expandedRows: [] } });
    expect(rowCount(view)).toBe(3);
    expect(ariaExpanded(view, 'row', ['A'])).toBe('false');

    // Render berikutnya (mis. update tanpa opsi layout) tetap memakai state.
    view.update({ rowHeight: 40 });
    expect(rowCount(view)).toBe(3);
    expect(ariaExpanded(view, 'row', ['A'])).toBe('false');
  });
});

describe('PivotGridView — a11y setelah interaksi ekspansi (PV-011 bagian 1)', () => {
  it('tidak ada pelanggaran axe critical/serious setelah toggle klik dan keyboard', async () => {
    const { container, view } = mount(orderCube(), {
      layoutOptions: { expandedRows: [], expandedColumns: [] },
    });
    const root = view.element;
    root.focus();
    press(root, 'Enter');
    press(root, 'ArrowDown');
    press(root, ' ');
    press(root, 'Enter', { ctrlKey: true });
    click(expandableHeader(view, 'row', ['A']) as HTMLElement);
    click(expandableHeader(view, 'column', ['2025']) as HTMLElement);
    await nextFrame();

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
