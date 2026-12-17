import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Urutan penting: token tema dulu, lalu stylesheet renderer.
import '../../../theme/src/tokens.css';
import '../../src/styles/pivot-grid.css';

import type {
  PivotField,
  PivotState,
  PivotStateStoringOptions,
} from '../../src/api/types.js';
import { buildPivotCube, type PivotCube } from '../../src/data/cube.js';
import {
  createPivotGridView,
  type PivotGridView,
  type PivotGridViewOptions,
} from '../../src/view/pivot-grid-view.js';

/**
 * Test browser API state + ekspansi imperatif renderer PivotGrid (langkah 1).
 *
 * Fokus kontrak internal yang terlihat lewat renderer: `getState()`,
 * `state(next)` (valid/invalid), `resetState()`, `expandAll()`/`collapseAll()`,
 * `expandRow`/`collapseRow`/`expandColumn`/`collapseColumn`, konsistensi
 * dengan persistensi, mode cube tanpa data, no-op pasca-destroy/grid kosong,
 * dan axe.
 */

interface Order {
  readonly region?: string | null;
  readonly city?: string | null;
  readonly store?: string | null;
  readonly year?: string | null;
  readonly quarter?: string | null;
  readonly amount?: number | null;
}

const BASE_FIELDS: readonly PivotField<Order>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'quarter', dataField: 'quarter', caption: 'Kuartal', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
  { id: 'store', dataField: 'store', caption: 'Toko', area: 'hidden' },
];

const BASE_STORED_FIELDS = [
  { id: 'region', area: 'row' },
  { id: 'city', area: 'row' },
  { id: 'year', area: 'column' },
  { id: 'quarter', area: 'column' },
  { id: 'amount', area: 'data' },
  { id: 'store', area: 'hidden' },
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

const mounted: {
  readonly container: HTMLElement;
  readonly view: PivotGridView;
}[] = [];

let keySeq = 0;

function uniqueKey(prefix = 'sui-pivot-api-test'): string {
  keySeq += 1;
  return `${prefix}-${keySeq}`;
}

function storing(
  type: 'localStorage' | 'sessionStorage' | 'memory',
  storageKey: string,
  savingTimeout?: number,
): PivotStateStoringOptions {
  return savingTimeout === undefined
    ? { enabled: true, type, storageKey }
    : { enabled: true, type, storageKey, savingTimeout };
}

function mountData(
  options: Partial<Omit<PivotGridViewOptions<Order>, 'container'>> = {},
): { container: HTMLElement; view: PivotGridView<Order> } {
  const container = document.createElement('div');
  document.body.append(container);
  const view = createPivotGridView<Order>({
    container,
    data: ORDER_ROWS,
    fields: BASE_FIELDS,
    height: 800,
    width: 1600,
    rowHeight: 32,
    columnWidth: 120,
    ...options,
  });
  mounted.push({ container, view });
  return { container, view };
}

function mountCube(
  cube: PivotCube<Order>,
  options: Partial<
    Omit<PivotGridViewOptions<Order>, 'container' | 'cube'>
  > = {},
): { container: HTMLElement; view: PivotGridView<Order> } {
  const container = document.createElement('div');
  document.body.append(container);
  const view = createPivotGridView<Order>({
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

function queryAll(root: ParentNode, selector: string): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(selector)];
}

function bodyRows(view: PivotGridView): HTMLElement[] {
  return queryAll(view.element, '.sui-pivot__body [role="row"]');
}

function rowCount(view: PivotGridView): number {
  return bodyRows(view).length;
}

function columnCount(view: PivotGridView): number {
  const first = bodyRows(view)[0];
  if (first === undefined) return 0;
  return queryAll(first, '[role="gridcell"]').length;
}

function counts(view: PivotGridView): { rows: number; columns: number } {
  return { rows: rowCount(view), columns: columnCount(view) };
}

function bodyRowHeaderTexts(view: PivotGridView): string[] {
  return queryAll(view.element, '.sui-pivot__body [role="rowheader"]').map(
    (element) => element.textContent ?? '',
  );
}

function headerColumnHeaderTexts(view: PivotGridView): string[] {
  return queryAll(view.element, '.sui-pivot__header [role="columnheader"]').map(
    (element) => element.textContent ?? '',
  );
}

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

function click(target: HTMLElement): MouseEvent {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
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

function trigger(container: ParentNode): HTMLButtonElement | null {
  return container.querySelector<HTMLButtonElement>(
    'button[aria-haspopup="dialog"]',
  );
}

function fieldButton(container: ParentNode, id: string): HTMLButtonElement {
  const button = container.querySelector<HTMLButtonElement>(
    `.sui-pivot__chooser-field[data-field-id="${id}"]`,
  );
  if (!button) throw new Error(`Tombol field "${id}" tidak ditemukan.`);
  return button;
}

function moveField(
  container: HTMLElement,
  id: string,
  key: 'ArrowRight' | 'ArrowLeft',
): void {
  const button = trigger(container);
  if (!button) throw new Error('Tombol field chooser tidak ditemukan.');
  button.click();
  const field = fieldButton(container, id);
  field.focus();
  press(field, key, { altKey: true });
}

function storedJson(key: string): Record<string, unknown> {
  const raw = window.localStorage.getItem(key);
  expect(raw).not.toBeNull();
  return JSON.parse(raw as string) as Record<string, unknown>;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

afterEach(() => {
  for (const { container, view } of mounted.splice(0)) {
    try {
      view.destroy();
    } catch {
      // View uji yang sudah di-destroy manual tetap dibersihkan.
    }
    container.remove();
  }
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('PivotGridView — getState (langkah 1 API state)', () => {
  it('mengembalikan fields + path ekspansi yang benar pada kondisi awal', () => {
    const { view } = mountData();
    const state = view.getState();
    expect(state.version).toBe(1);
    expect(state.fields).toEqual(BASE_STORED_FIELDS);
    // Default semua grup expandable terbuka dan dimaterialisasi menjadi path.
    expect(state.expandedRows).toEqual([['A'], ['B']]);
    expect(state.expandedColumns).toEqual([['2024'], ['2025']]);
  });

  it('mencerminkan toggle klik dan keyboard', () => {
    const { view } = mountData({
      layoutOptions: { expandedRows: [], expandedColumns: [] },
    });
    expect(view.getState().expandedRows).toEqual([]);
    expect(view.getState().expandedColumns).toEqual([]);

    click(expandableHeader(view, 'row', ['A']) as HTMLElement);
    expect(view.getState().expandedRows).toEqual([['A']]);

    // Toggle keyboard: Enter pada sel aktif grup baris, Ctrl+Enter untuk kolom.
    const root = view.element;
    // Sebelum fokus belum ada sel aktif; arahkan ke baris A dengan Home dulu.
    root.focus();
    press(root, 'Enter');
    expect(view.getState().expandedRows).toEqual([]);
    press(root, 'Enter', { ctrlKey: true });
    expect(view.getState().expandedColumns).toEqual([['2024']]);
  });

  it('mengikuti fields setelah chooser mengubah area field', () => {
    const storageKey = uniqueKey('chooser-state');
    const { container, view } = mountData({
      fieldChooser: { enabled: true },
      stateStoring: storing('localStorage', storageKey, 10000),
    });
    const before = view.getState();

    moveField(container, 'city', 'ArrowRight');
    const after = view.getState();
    expect(after.fields).not.toEqual(before.fields);
    expect(
      (after.fields as readonly { id: string; area: string }[]).find(
        (field) => field.id === 'city',
      )?.area,
    ).toBe('column');
    expect(after.fields).toHaveLength(BASE_STORED_FIELDS.length);

    view.destroy();
    expect(storedJson(storageKey)['fields']).toEqual(after.fields);
  });
});

describe('PivotGridView — state(next) (langkah 1 API state)', () => {
  it('menerapkan fields (area/urutan/sort/filter) + ekspansi dan rebuild cube data', () => {
    const { view } = mountData();
    const baselineCounts = counts(view);
    const baselineRows = bodyRowHeaderTexts(view);

    const next: PivotState = {
      version: 1,
      fields: [
        { id: 'ghost', area: 'row' },
        { id: 'year', area: 'row', sortOrder: 'desc' },
        { id: 'region', area: 'column', filterValues: ['A'] },
        { id: 'quarter', area: 'column' },
        { id: 'amount', area: 'data' },
        { id: 'city', area: 'hidden', visible: false },
      ],
      expandedRows: [],
      expandedColumns: [['A']],
    };
    view.state(next);

    // Year jadi baris (desc), region+quarter kolom (filter A), city hidden.
    expect(rowCount(view)).toBe(3);
    expect(bodyRowHeaderTexts(view)).toEqual(['2025', '2024', 'Grand total']);
    expect(baselineRows).not.toEqual(bodyRowHeaderTexts(view));
    expect(columnCount(view)).not.toBe(3);
    const headers = headerColumnHeaderTexts(view);
    expect(headers).toContain('A');
    expect(headers).not.toContain('B');
    expect(headers).not.toContain('Tahun');
    // Kolom A terbuka memperlihatkan quarter child (Q1/Q2).
    expect(headers).toContain('Q1');
    expect(headers).toContain('Q2');
    expect(counts(view)).not.toEqual(baselineCounts);

    const state = view.getState();
    // Id asing dibuang; definisi yang belum disebut (store) ditambahkan di
    // akhir; state field menerapkan sort/filter/visible.
    expect(state.fields).toEqual([
      { id: 'year', area: 'row', sortOrder: 'desc' },
      { id: 'region', area: 'column', filterValues: ['A'] },
      { id: 'quarter', area: 'column' },
      { id: 'amount', area: 'data' },
      { id: 'city', area: 'hidden', visible: false },
      { id: 'store', area: 'hidden' },
    ]);
    expect(state.expandedRows).toEqual([]);
    expect(state.expandedColumns).toEqual([['A']]);
  });

  it('menerapkan state ekspansi dan memangkas path yang tidak valid', () => {
    const { view } = mountData();
    view.state({
      version: 1,
      fields: BASE_STORED_FIELDS,
      expandedRows: [['A'], ['Tidak Ada']],
      expandedColumns: [['2024'], ['A']],
    });
    // Hanya path grup valid yang tersisa di state; yang invalid dipangkas.
    expect(view.getState().expandedRows).toEqual([['A']]);
    expect(view.getState().expandedColumns).toEqual([['2024']]);
    // Baris A terbuka (anak X/Y terlihat) tetapi B kolaps (anak Z tidak ada).
    expect(bodyRowHeaderTexts(view)).toContain('X');
    expect(bodyRowHeaderTexts(view)).toContain('Y');
    expect(bodyRowHeaderTexts(view)).not.toContain('Z');
    expect(
      expandableHeader(view, 'row', ['A'])?.getAttribute('aria-expanded'),
    ).toBe('true');
    expect(
      expandableHeader(view, 'row', ['B'])?.getAttribute('aria-expanded'),
    ).toBe('false');
    expect(
      expandableHeader(view, 'column', ['2024'])?.getAttribute('aria-expanded'),
    ).toBe('true');
    expect(
      expandableHeader(view, 'column', ['2025'])?.getAttribute('aria-expanded'),
    ).toBe('false');
  });

  it('state invalid ditolak dengan Error tanpa mengubah state/DOM/persistensi', async () => {
    const storageKey = uniqueKey('invalid-state');
    const events: string[] = [];
    const { view } = mountData({
      stateStoring: storing('localStorage', storageKey, 10),
      onFieldValueExpanded: () => events.push('expanded'),
      onFieldValueCollapsed: () => events.push('collapsed'),
    });
    const before = view.getState();
    const cell = queryAll(view.element, '.sui-pivot__cell')[0] as HTMLElement;
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    const invalid: unknown[] = [
      null,
      'bukan-objek',
      {},
      { version: 2, fields: [], expandedRows: [], expandedColumns: [] },
      {
        version: 1,
        expandedRows: [],
        expandedColumns: [],
      },
      {
        version: 1,
        fields: [{ id: 'region', area: 'bogus' }],
        expandedRows: [],
        expandedColumns: [],
      },
      {
        version: 1,
        fields: [
          { id: 'region', area: 'row' },
          { id: 'region', area: 'column' },
        ],
        expandedRows: [],
        expandedColumns: [],
      },
      {
        version: 1,
        fields: [{ id: 'region', area: 'row' }],
        expandedRows: 'bukan-array',
        expandedColumns: [],
      },
      {
        version: 1,
        fields: [{ id: 'region', area: 'row', sortOrder: 'naik' }],
        expandedRows: [],
        expandedColumns: [],
      },
      {
        version: 1,
        fields: [{ id: 'region', area: 'row', visible: 'ya' }],
        expandedRows: [],
        expandedColumns: [],
      },
    ];

    for (const candidate of invalid) {
      expect(() => {
        view.state(candidate as PivotState);
      }).toThrow(/PivotState tidak valid/);
    }
    expect(view.getState()).toEqual(before);
    // Tidak ada render: elemen sel yang sama masih terpasang.
    expect(queryAll(view.element, '.sui-pivot__cell')[0]).toBe(cell);
    expect(events).toEqual([]);
    await wait(30);
    expect(spy).not.toHaveBeenCalled();
  });

  it('overlay fields yang melanggar validasi model jatuh aman ke definisi', () => {
    const { view } = mountData();
    view.state({
      version: 1,
      fields: [
        { id: 'region', area: 'row' },
        { id: 'city', area: 'row' },
        { id: 'year', area: 'column' },
        { id: 'quarter', area: 'column' },
        // amount dipindah ke hidden → tidak ada measure (model invalid).
        { id: 'amount', area: 'hidden' },
      ],
      expandedRows: [],
      expandedColumns: [],
    });
    // Fallback aman: definisi awal dipakai, tanpa throw.
    expect(view.getState().fields).toEqual(BASE_STORED_FIELDS);
    expect(view.getState().expandedRows).toEqual([]);
  });
});

describe('PivotGridView — resetState (langkah 1 API state)', () => {
  it('kembali ke definisi fields dan ekspansi awal (expandAll/layoutOptions)', () => {
    const { view } = mountData({
      expandAll: false,
      layoutOptions: { expandedRows: [['A']] },
    });
    const initial = view.getState();
    expect(initial.fields).toEqual(BASE_STORED_FIELDS);
    expect(initial.expandedRows).toEqual([['A']]);
    // Kolom memakai fallback expandAll false → semua kolaps.
    expect(initial.expandedColumns).toEqual([]);
    const initialCounts = counts(view);

    view.state({
      version: 1,
      fields: [
        { id: 'year', area: 'row', sortOrder: 'desc' },
        { id: 'region', area: 'column', filterValues: ['A'] },
        { id: 'quarter', area: 'column' },
        { id: 'amount', area: 'data' },
      ],
      expandedRows: [],
      expandedColumns: [['A']],
    });
    expect(counts(view)).not.toEqual(initialCounts);

    view.resetState();
    expect(view.getState()).toEqual(initial);
    expect(counts(view)).toEqual(initialCounts);
    expect(bodyRowHeaderTexts(view)).toContain('X');
    expect(bodyRowHeaderTexts(view)).toContain('Y');
    expect(bodyRowHeaderTexts(view)).not.toContain('Z');
  });

  it('resetState menulis payload state awal ke persistensi', () => {
    const storageKey = uniqueKey('reset-persist');
    const { view } = mountData({
      stateStoring: storing('localStorage', storageKey, 10000),
      layoutOptions: { expandedRows: [], expandedColumns: [] },
    });
    view.state({
      version: 1,
      fields: BASE_STORED_FIELDS,
      expandedRows: [['A']],
      expandedColumns: [['2024']],
    });
    view.resetState();
    view.destroy();
    expect(storedJson(storageKey)).toEqual({
      version: 1,
      fields: BASE_STORED_FIELDS,
      expandedRows: [],
      expandedColumns: [],
    });
  });
});

describe('PivotGridView — expandAll/collapseAll (langkah 1 API state)', () => {
  it('mempengaruhi kedua poros, memperbarui getState, dan tanpa event', () => {
    const events: string[] = [];
    const { view } = mountData({
      onFieldValueExpanded: () => events.push('expanded'),
      onFieldValueCollapsed: () => events.push('collapsed'),
    });

    view.collapseAll();
    expect(view.getState().expandedRows).toEqual([]);
    expect(view.getState().expandedColumns).toEqual([]);
    expect(bodyRowHeaderTexts(view)).toEqual(['A', 'B', 'Grand total']);
    expect(
      expandableHeader(view, 'row', ['A'])?.getAttribute('aria-expanded'),
    ).toBe('false');
    expect(
      expandableHeader(view, 'column', ['2024'])?.getAttribute('aria-expanded'),
    ).toBe('false');
    expect(expandableHeader(view, 'row', ['A', 'X'])).toBeNull();

    view.expandAll();
    expect(view.getState().expandedRows).toEqual([['A'], ['B']]);
    expect(view.getState().expandedColumns).toEqual([['2024'], ['2025']]);
    expect(bodyRowHeaderTexts(view)).toContain('X');
    expect(bodyRowHeaderTexts(view)).toContain('Z');
    expect(headerColumnHeaderTexts(view)).toContain('Q1');
    expect(
      expandableHeader(view, 'row', ['A'])?.getAttribute('aria-expanded'),
    ).toBe('true');
    expect(
      expandableHeader(view, 'column', ['2024'])?.getAttribute('aria-expanded'),
    ).toBe('true');
    expect(events).toEqual([]);
  });
});

describe('PivotGridView — expandRow/collapseRow/expandColumn/collapseColumn', () => {
  it('membuka/menutup path grup dan menambah anak yang sesuai', () => {
    const events: string[] = [];
    const { view } = mountData({
      expandAll: false,
      onFieldValueExpanded: () => events.push('expanded'),
      onFieldValueCollapsed: () => events.push('collapsed'),
    });
    expect(rowCount(view)).toBe(3);
    expect(view.getState().expandedRows).toEqual([]);
    expect(view.getState().expandedColumns).toEqual([]);

    view.expandRow(['A']);
    expect(rowCount(view)).toBe(5);
    expect(bodyRowHeaderTexts(view)).toContain('X');
    expect(bodyRowHeaderTexts(view)).toContain('Y');
    expect(view.getState().expandedRows).toEqual([['A']]);

    view.collapseRow(['A']);
    expect(rowCount(view)).toBe(3);
    expect(bodyRowHeaderTexts(view)).not.toContain('X');
    expect(view.getState().expandedRows).toEqual([]);

    view.expandColumn(['2024']);
    const expandedColumnCount = columnCount(view);
    expect(expandedColumnCount).toBeGreaterThan(3);
    expect(headerColumnHeaderTexts(view)).toContain('Q1');
    expect(headerColumnHeaderTexts(view)).toContain('Q2');
    expect(view.getState().expandedColumns).toEqual([['2024']]);

    view.collapseColumn(['2024']);
    expect(columnCount(view)).toBe(3);
    expect(headerColumnHeaderTexts(view)).not.toContain('Q2');
    expect(view.getState().expandedColumns).toEqual([]);
    // Method imperatif tidak menembakkan event ekspansi.
    expect(events).toEqual([]);
  });

  it('materialisasi state semua-terbuka saat menutup satu grup', () => {
    const { view } = mountData();
    // Default semua terbuka: menutup satu grup tidak mengubah grup lain.
    view.collapseRow(['A']);
    expect(view.getState().expandedRows).toEqual([['B']]);
    expect(expandableHeader(view, 'row', ['A'])).not.toBeNull();
    expect(bodyRowHeaderTexts(view)).not.toContain('X');
    expect(bodyRowHeaderTexts(view)).toContain('Z');

    view.expandRow(['A']);
    // Map mempertahankan urutan penyisipan: B sudah ada, A ditambahkan akhir.
    expect(view.getState().expandedRows).toEqual([['B'], ['A']]);

    view.collapseColumn(['2025']);
    expect(view.getState().expandedColumns).toEqual([['2024']]);
    view.expandColumn(['2025']);
    expect(view.getState().expandedColumns).toEqual([['2024'], ['2025']]);
  });

  it('path tak dikenal/leaf/grand total dan no-op lain tidak mengubah apa pun', async () => {
    const storageKey = uniqueKey('noop-paths');
    const events: string[] = [];
    const { view } = mountData({
      expandAll: false,
      stateStoring: storing('localStorage', storageKey, 10000),
      onFieldValueExpanded: () => events.push('expanded'),
      onFieldValueCollapsed: () => events.push('collapsed'),
    });
    view.expandRow(['A']);
    const before = view.getState();
    const cell = queryAll(view.element, '.sui-pivot__cell')[0] as HTMLElement;
    const spy = vi.spyOn(Storage.prototype, 'setItem');

    view.expandRow(['Tidak Ada']);
    view.collapseRow(['A', 'X']);
    view.collapseRow([]);
    view.expandRow(['2024']);
    view.expandColumn(['2024', 'Q1']);
    view.collapseColumn([]);
    view.expandColumn(['Tidak Ada']);
    // Sudah berada di state yang diminta → no-op tanpa render/persist.
    view.expandRow(['A']);
    view.collapseColumn(['2024']);

    expect(view.getState()).toEqual(before);
    expect(queryAll(view.element, '.sui-pivot__cell')[0]).toBe(cell);
    expect(events).toEqual([]);
    await wait(30);
    expect(spy).not.toHaveBeenCalled();
  });

  it('aman pada grid kosong (data kosong)', () => {
    const { view } = mountData({ data: [] });
    expect(() => {
      view.expandAll();
      view.collapseAll();
      view.expandRow(['A']);
      view.collapseRow(['A']);
      view.expandColumn(['2024']);
      view.collapseColumn(['2024']);
      const state = view.getState();
      expect(state.expandedRows).toEqual([]);
      expect(state.expandedColumns).toEqual([]);
      view.state({
        version: 1,
        fields: BASE_STORED_FIELDS,
        expandedRows: [],
        expandedColumns: [],
      });
      view.resetState();
    }).not.toThrow();
    expect(rowCount(view)).toBeGreaterThanOrEqual(0);
  });
});

describe('PivotGridView — persistensi API state (langkah 1)', () => {
  it('state(next) menulis storage (debounce) lalu instance baru memulihkan state sama', async () => {
    const storageKey = uniqueKey('state-restore');
    const { view } = mountData({
      stateStoring: storing('localStorage', storageKey, 20),
    });
    const next: PivotState = {
      version: 1,
      fields: [
        { id: 'region', area: 'row' },
        { id: 'city', area: 'row' },
        { id: 'year', area: 'column', filterValues: ['2024'] },
        { id: 'quarter', area: 'column' },
        { id: 'amount', area: 'data' },
      ],
      expandedRows: [['A']],
      expandedColumns: [['2024']],
    };
    view.state(next);
    const applied = view.getState();
    expect(applied.fields).toEqual([
      { id: 'region', area: 'row' },
      { id: 'city', area: 'row' },
      { id: 'year', area: 'column', filterValues: ['2024'] },
      { id: 'quarter', area: 'column' },
      { id: 'amount', area: 'data' },
      { id: 'store', area: 'hidden' },
    ]);
    expect(applied.expandedRows).toEqual([['A']]);
    expect(applied.expandedColumns).toEqual([['2024']]);
    expect(window.localStorage.getItem(storageKey)).toBeNull();

    await wait(60);
    expect(storedJson(storageKey)).toEqual({
      version: 1,
      fields: applied.fields,
      expandedRows: [['A']],
      expandedColumns: [['2024']],
    });

    const restored = mountData({
      stateStoring: storing('localStorage', storageKey),
    });
    expect(restored.view.getState()).toEqual(applied);
    expect(counts(restored.view)).toEqual(counts(view));
  });

  it('method ekspansi imperatif menyimpan payload konsisten dengan getState', () => {
    const storageKey = uniqueKey('expand-persist');
    const { view } = mountData({
      expandAll: false,
      stateStoring: storing('localStorage', storageKey, 10000),
    });
    view.expandRow(['A']);
    view.expandColumn(['2024']);
    const state = view.getState();
    view.destroy();
    expect(storedJson(storageKey)).toEqual({
      version: 1,
      fields: state.fields,
      expandedRows: [['A']],
      expandedColumns: [['2024']],
    });
    const restored = mountData({
      stateStoring: storing('localStorage', storageKey),
    });
    expect(restored.view.getState()).toEqual(state);
  });
});

describe('PivotGridView — mode cube tanpa data (langkah 1)', () => {
  it('fields diterapkan ke model tetapi cube pemanggil tidak berubah', () => {
    const cube = buildPivotCube(ORDER_ROWS, BASE_FIELDS);
    const control = mountCube(cube, {
      fields: BASE_FIELDS,
      layoutOptions: { expandedRows: [], expandedColumns: [] },
    });
    const controlCounts = counts(control.view);
    const controlHeaders = headerColumnHeaderTexts(control.view);

    const storageKey = uniqueKey('cube-fields');
    const { view } = mountCube(cube, {
      fields: BASE_FIELDS,
      stateStoring: storing('localStorage', storageKey, 10000),
    });
    view.state({
      version: 1,
      fields: [
        { id: 'city', area: 'column' },
        { id: 'region', area: 'row' },
        { id: 'year', area: 'column' },
        { id: 'quarter', area: 'column' },
        { id: 'amount', area: 'data' },
      ],
      expandedRows: [],
      expandedColumns: [],
    });
    // Cube tidak dibangun ulang tanpa data: bentuk grid tetap seperti kontrol.
    expect(counts(view)).toEqual(controlCounts);
    expect(headerColumnHeaderTexts(view)).toEqual(controlHeaders);
    expect(rowCount(view)).toBe(3);
    expect(
      (view.getState().fields as readonly { id: string; area: string }[]).find(
        (field) => field.id === 'city',
      )?.area,
    ).toBe('column');
    view.destroy();
    expect(storedJson(storageKey)['fields']).toEqual(view.getState().fields);
  });

  it('tanpa definisi fields, state fields diabaikan tetapi ekspansi tetap berlaku', () => {
    const cube = buildPivotCube(ORDER_ROWS, BASE_FIELDS);
    const storageKey = uniqueKey('cube-no-fields');
    const { view } = mountCube(cube, {
      stateStoring: storing('localStorage', storageKey, 10000),
    });
    view.state({
      version: 1,
      fields: [{ id: 'year', area: 'row' }],
      expandedRows: [['A']],
      expandedColumns: [],
    });
    expect(view.getState().fields).toEqual([]);
    expect(view.getState().expandedRows).toEqual([['A']]);
    expect(view.getState().expandedColumns).toEqual([]);
    expect(bodyRowHeaderTexts(view)).toContain('X');
    expect(bodyRowHeaderTexts(view)).not.toContain('Z');

    // resetState pada mode cube tanpa fields juga aman.
    expect(() => view.resetState()).not.toThrow();
    expect(view.getState().fields).toEqual([]);
    expect(view.getState().expandedRows).toEqual([['A'], ['B']]);
  });

  it('data tanpa fields tetap memakai cube pemanggil dan state fields diabaikan', () => {
    const cube = buildPivotCube(ORDER_ROWS, BASE_FIELDS);
    const control = mountCube(cube);
    const { view } = mountCube(cube, { data: ORDER_ROWS });
    const baseline = counts(view);
    expect(baseline).toEqual(counts(control.view));
    expect(baseline.rows).toBeGreaterThan(3);
    view.state({
      version: 1,
      fields: [{ id: 'year', area: 'row' }],
      expandedRows: [],
      expandedColumns: [],
    });
    expect(view.getState().fields).toEqual([]);
    // Ekspansi tetap diterapkan (semua grup kolaps), tetapi cube + fields
    // model tidak berubah karena tidak ada definisi fields.
    expect(counts(view).rows).toBe(3);
    expect(view.getState().expandedRows).toEqual([]);
  });
});

describe('PivotGridView — destroy dan axe (langkah 1)', () => {
  it('method state/ekspansi setelah destroy adalah no-op tanpa error', () => {
    const { container, view } = mountData();
    view.state({
      version: 1,
      fields: BASE_STORED_FIELDS,
      expandedRows: [['A']],
      expandedColumns: [],
    });
    const snapshot = view.getState();
    view.destroy();
    expect(view.element.isConnected).toBe(false);

    expect(() => {
      expect(() => {
        view.state({} as PivotState);
      }).not.toThrow();
      view.resetState();
      view.expandAll();
      view.collapseAll();
      view.expandRow(['A']);
      view.collapseRow(['A']);
      view.expandColumn(['2024']);
      view.collapseColumn(['2024']);
    }).not.toThrow();
    expect(view.getState()).toEqual(snapshot);
    expect(container.querySelector('.sui-pivot__grid')).toBeNull();
  });

  it('tidak ada pelanggaran axe critical/serious setelah state + ekspansi', async () => {
    const { container, view } = mountData({
      fieldChooser: { enabled: true },
      stateStoring: storing('memory', uniqueKey('axe-memory'), 10000),
    });
    view.state({
      version: 1,
      fields: [
        { id: 'year', area: 'row', sortOrder: 'desc' },
        { id: 'region', area: 'column', filterValues: ['A'] },
        { id: 'quarter', area: 'column' },
        { id: 'amount', area: 'data' },
      ],
      expandedRows: [],
      expandedColumns: [['A']],
    });
    view.collapseColumn(['A']);
    view.expandColumn(['A']);
    view.element.focus();
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve();
      });
    });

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
