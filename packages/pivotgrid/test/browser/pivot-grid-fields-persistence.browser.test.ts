import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Urutan penting: token tema dulu, lalu stylesheet renderer.
import '../../../theme/src/tokens.css';
import '../../src/styles/pivot-grid.css';

import type {
  PivotField,
  PivotStateStoringOptions,
} from '../../src/api/types.js';
import { buildPivotCube, type PivotCube } from '../../src/data/cube.js';
import {
  createPivotGridView,
  type PivotGridView,
  type PivotGridViewOptions,
} from '../../src/view/pivot-grid-view.js';

/**
 * Test browser integrasi persistensi fields + ekspansi renderer PivotGrid
 * (PV-016 bagian 2).
 *
 * Fokus kontrak terlihat dari luar: overlay fields tersimpan diterapkan
 * SEBELUM cube/layout mode data dibangun, chooser menyimpan fields aktif,
 * payload lama tanpa fields tetap terbaca, id asing dibuang, path ekspansi
 * tidak valid dipangkas, update() menyimpan fields terbaru, debounce/flush,
 * fallback storage rusak, mode cube tanpa data, dan axe.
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

/** Snapshot state mutable BASE_FIELDS untuk ekspektasi payload tersimpan. */
const BASE_STORED_FIELDS = [
  { id: 'region', area: 'row' },
  { id: 'city', area: 'row' },
  { id: 'year', area: 'column' },
  { id: 'quarter', area: 'column' },
  { id: 'amount', area: 'data' },
  { id: 'store', area: 'hidden' },
];

const mounted: {
  readonly container: HTMLElement;
  readonly view: PivotGridView<Order>;
}[] = [];

let keySeq = 0;

function uniqueKey(prefix = 'sui-pivot-fields-test'): string {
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
  const group = view.element.querySelector<HTMLElement>(
    '.sui-pivot__body[role="rowgroup"]',
  );
  return group === null ? [] : queryAll(group, '[role="row"]');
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

function texts(elements: readonly HTMLElement[]): string[] {
  return elements.map((element) => element.textContent ?? '');
}

function bodyRowHeaderTexts(view: PivotGridView): string[] {
  const group = view.element.querySelector<HTMLElement>(
    '.sui-pivot__body[role="rowgroup"]',
  );
  return group === null ? [] : texts(queryAll(group, '[role="rowheader"]'));
}

function headerColumnHeaderTexts(view: PivotGridView): string[] {
  const group = view.element.querySelector<HTMLElement>(
    '.sui-pivot__header[role="rowgroup"]',
  );
  return group === null ? [] : texts(queryAll(group, '[role="columnheader"]'));
}

function expandableHeaders(view: PivotGridView): HTMLElement[] {
  return queryAll(view.element, '[data-pivot-expandable="true"]');
}

function expandableHeader(
  view: PivotGridView,
  axis: 'row' | 'column',
  path: readonly string[],
): HTMLElement | null {
  const key = JSON.stringify(path);
  return (
    expandableHeaders(view).find(
      (element) =>
        element.dataset['pivotAxis'] === axis &&
        element.dataset['pivotPath'] === key,
    ) ?? null
  );
}

function click(target: HTMLElement): void {
  target.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true }),
  );
}

function toggleRow(view: PivotGridView, path: readonly string[]): void {
  click(expandableHeader(view, 'row', path) as HTMLElement);
}

function trigger(container: ParentNode): HTMLButtonElement | null {
  return container.querySelector<HTMLButtonElement>(
    'button[aria-haspopup="dialog"]',
  );
}

function openViaClick(container: HTMLElement): HTMLButtonElement {
  const button = trigger(container);
  if (!button) throw new Error('Tombol field chooser tidak ditemukan.');
  button.click();
  return button;
}

function fieldButton(container: ParentNode, id: string): HTMLButtonElement {
  const button = container.querySelector<HTMLButtonElement>(
    `.sui-pivot__chooser-field[data-field-id="${id}"]`,
  );
  if (!button) throw new Error(`Tombol field "${id}" tidak ditemukan.`);
  return button;
}

function press(
  target: EventTarget,
  key: string,
  init: KeyboardEventInit = {},
): void {
  target.dispatchEvent(
    new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
      ...init,
    }),
  );
}

function moveField(
  container: HTMLElement,
  id: string,
  key: 'ArrowRight' | 'ArrowLeft',
): void {
  openViaClick(container);
  const button = fieldButton(container, id);
  button.focus();
  press(button, key, { altKey: true });
}

function storedJson(key: string): Record<string, unknown> {
  const raw = window.localStorage.getItem(key);
  expect(raw).not.toBeNull();
  return JSON.parse(raw as string) as Record<string, unknown>;
}

function storedFields(key: string): unknown {
  return storedJson(key)['fields'];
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

describe('PivotGridView — restore fields sebelum cube/layout (PV-016 bagian 2)', () => {
  it('fields tersimpan (area/urutan/sort/filter/visible) menentukan grid dan cube', () => {
    const storageKey = uniqueKey('overlay');
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        version: 1,
        fields: [
          {
            id: 'year',
            area: 'row',
            sortOrder: 'desc',
            visible: true,
          },
          {
            id: 'region',
            area: 'column',
            filterValues: ['A'],
          },
          { id: 'quarter', area: 'column' },
          { id: 'amount', area: 'data' },
          { id: 'city', area: 'hidden', visible: false },
        ],
        expandedRows: [],
        expandedColumns: [],
      }),
    );

    const baseline = mountData();
    const baselineCounts = counts(baseline.view);
    const { view } = mountData({
      stateStoring: storing('localStorage', storageKey),
    });

    // Definisi awal menaruh region+city di baris dan year+quarter di kolom;
    // overlay memindahkan year ke baris (desc), region ke kolom (filter A),
    // menyembunyikan city, dan mengurutkan member baris menurun.
    expect(counts(view)).not.toEqual(baselineCounts);
    expect(rowCount(view)).toBe(3);
    expect(columnCount(view)).toBe(2);
    expect(bodyRowHeaderTexts(view)).toEqual(['2025', '2024', 'Grand total']);
    const columnHeaders = headerColumnHeaderTexts(view);
    expect(columnHeaders).toContain('A');
    expect(columnHeaders).not.toContain('B');
    expect(columnHeaders).not.toContain('Q1');
    expect(columnHeaders).not.toContain('2024');
    // Field hidden tidak dirender sebagai baris/kolom.
    expect(view.element.textContent).not.toContain('S1');
  });

  it('stateStoring.enabled false: fields tersimpan tidak di-overlay dan tidak ditulis', () => {
    const storageKey = uniqueKey('disabled-fields');
    const raw = JSON.stringify({
      version: 1,
      fields: [{ id: 'year', area: 'row' }],
      expandedRows: [],
      expandedColumns: [],
    });
    window.localStorage.setItem(storageKey, raw);

    const baseline = mountData();
    const baselineCounts = counts(baseline.view);
    const { view } = mountData({
      stateStoring: {
        enabled: false,
        type: 'localStorage',
        storageKey,
      },
    });
    expect(counts(view)).toEqual(baselineCounts);
    expect(bodyRowHeaderTexts(view)).toContain('A');

    toggleRow(view, ['A']);
    view.destroy();
    // Tidak ada penulisan: payload lama tetap utuh.
    expect(window.localStorage.getItem(storageKey)).toBe(raw);
  });

  it('chooser mengubah area field lalu instance baru memulihkan state yang sama', () => {
    const storageKey = uniqueKey('chooser');
    const { container, view } = mountData({
      fieldChooser: { enabled: true },
      stateStoring: storing('localStorage', storageKey, 10000),
    });
    const before = counts(view);

    // city: row → column.
    moveField(container, 'city', 'ArrowRight');
    const afterChange = counts(view);
    expect(afterChange).not.toEqual(before);
    // Debounce belum menulis apa pun.
    expect(window.localStorage.getItem(storageKey)).toBeNull();
    view.destroy();

    const stored = storedJson(storageKey);
    expect(stored['version']).toBe(1);
    const fields = stored['fields'] as { id: string; area: string }[];
    expect(fields.find((field) => field.id === 'city')?.area).toBe('column');
    expect(fields).not.toEqual([]);

    const restored = mountData({
      fieldChooser: { enabled: true },
      stateStoring: storing('localStorage', storageKey),
    });
    // Cube dibangun dari fields hasil overlay: bentuk baris/kolom sama dengan
    // grid setelah chooser, bukan definisi awal.
    expect(counts(restored.view)).toEqual(afterChange);
    expect(counts(restored.view)).not.toEqual(before);
  });
});

describe('PivotGridView — kompatibilitas payload lama dan id asing (PV-016 bagian 2)', () => {
  it('payload lama tanpa fields memakai definisi opsi lalu menulis fields aktif', () => {
    const storageKey = uniqueKey('legacy-fields');
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        version: 1,
        expandedRows: [],
        expandedColumns: [],
      }),
    );

    const { view } = mountData({
      stateStoring: storing('localStorage', storageKey, 10000),
    });
    // Definisi awal yang dipakai: region+city baris, year+quarter kolom, semua
    // grup kolaps karena expandedRows/expandedColumns kosong.
    expect(rowCount(view)).toBe(3);
    expect(columnCount(view)).toBe(3);
    expect(bodyRowHeaderTexts(view)).toEqual(['A', 'B', 'Grand total']);
    expect(headerColumnHeaderTexts(view)).toEqual([
      '2024',
      '2025',
      'Grand total',
    ]);

    toggleRow(view, ['A']);
    view.destroy();

    const stored = storedJson(storageKey);
    expect(stored['version']).toBe(1);
    expect(stored['fields']).toEqual(BASE_STORED_FIELDS);
    expect((stored['expandedRows'] as string[][]).length).toBeGreaterThan(0);
    expect(stored['expandedColumns']).toEqual([]);
  });

  it('field tersimpan tak dikenal dibuang dan definisi baru muncul di akhir', () => {
    const storageKey = uniqueKey('dropped');
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        version: 1,
        fields: [
          { id: 'ghost-1', area: 'row' },
          { id: 'year', area: 'row' },
          { id: 'region', area: 'column' },
          { id: 'amount', area: 'data' },
          { id: 'ghost-2', area: 'column' },
        ],
        expandedRows: [],
        expandedColumns: [],
      }),
    );

    expect(() => {
      const { view } = mountData({
        stateStoring: storing('localStorage', storageKey, 10000),
      });
      // Grid tetap terbentuk dari fields hasil overlay (year+city baris,
      // region+quarter kolom), tanpa error karena ghost.
      expect(rowCount(view)).toBeGreaterThan(0);
      expect(columnCount(view)).toBeGreaterThan(0);
      click(expandableHeaders(view)[0] as HTMLElement);
      view.destroy();
    }).not.toThrow();

    // Overlay: id dikenal mengikuti urutan tersimpan, id tak dikenal dibuang,
    // lalu definisi yang belum tersentuh ditambahkan di akhir (city, quarter,
    // store). Persis urutan field aktif yang ditulis kembali.
    expect(storedFields(storageKey)).toEqual([
      { id: 'year', area: 'row' },
      { id: 'region', area: 'column' },
      { id: 'amount', area: 'data' },
      { id: 'city', area: 'row' },
      { id: 'quarter', area: 'column' },
      { id: 'store', area: 'hidden' },
    ]);
    const raw = window.localStorage.getItem(storageKey) as string;
    expect(raw).not.toContain('ghost-1');
    expect(raw).not.toContain('ghost-2');
    expect(raw).not.toContain('Tahun');
  });
});

describe('PivotGridView — prune ekspansi dan update fields/data (PV-016 bagian 2)', () => {
  it('path ekspansi yang menjadi tidak valid setelah field berubah dipangkas', () => {
    const storageKey = uniqueKey('prune');
    const { container, view } = mountData({
      fieldChooser: { enabled: true },
      stateStoring: storing('localStorage', storageKey, 10000),
    });

    // Materialisasi state ekspansi baris: ciutkan region A sehingga himpunan
    // baris konkret memuat grup lain termasuk path turunan A/X, A/Y.
    toggleRow(view, ['A']);
    expect(
      expandableHeader(view, 'row', ['A'])?.getAttribute('aria-expanded'),
    ).toBe('false');

    // region: row → column. Baris kini hanya city (tanpa grup), sehingga
    // seluruh path grup lama di poros baris tidak valid.
    expect(() => {
      moveField(container, 'region', 'ArrowRight');
    }).not.toThrow();
    expect(
      view.element.querySelector(
        '[data-pivot-path="[\\"A\\",\\"X\\"]"][data-pivot-axis="row"]',
      ),
    ).toBeNull();
    view.destroy();

    const stored = storedJson(storageKey);
    expect(stored['fields']).toContainEqual({
      id: 'region',
      area: 'column',
    });
    expect(stored['expandedRows']).toEqual([]);
    expect(Array.isArray(stored['expandedColumns'])).toBe(true);
  });

  it('update({fields}) dan update({data}) menyimpan fields aktif terbaru', async () => {
    const storageKey = uniqueKey('update-fields');
    const nextFields: readonly PivotField<Order>[] = [
      { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
      { id: 'year', dataField: 'year', caption: 'Tahun', area: 'row' },
      { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
    ];
    const { view } = mountData({
      stateStoring: storing('localStorage', storageKey, 50),
    });

    view.update({ fields: nextFields });
    await wait(150);
    expect(storedFields(storageKey)).toEqual([
      { id: 'region', area: 'row' },
      { id: 'year', area: 'row' },
      { id: 'amount', area: 'data' },
    ]);

    // update({data}) membangun ulang layout tanpa mengganti fields; fields
    // aktif terbaru tetap tersimpan dan path ekspansi mengikuti data baru.
    view.update({
      data: [
        {
          region: 'C',
          city: 'C1',
          store: 'S9',
          year: '2027',
          quarter: 'Q4',
          amount: 99,
        },
      ],
    });
    expect(view.element.textContent).toContain('2027');
    await wait(150);

    const stored = storedJson(storageKey);
    expect(stored['fields']).toEqual([
      { id: 'region', area: 'row' },
      { id: 'year', area: 'row' },
      { id: 'amount', area: 'data' },
    ]);
    expect(stored['expandedRows']).toEqual([['C']]);
  });
});

describe('PivotGridView — debounce, flush, storage rusak, mode cube (PV-016 bagian 2)', () => {
  it('debounce menulis satu payload lengkap dengan fields aktif', async () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    const storageKey = uniqueKey('debounce-fields');
    const { view } = mountData({
      stateStoring: storing('localStorage', storageKey, 60),
    });

    // Dua toggle cepat: A kolaps lalu A buka kembali.
    toggleRow(view, ['A']);
    toggleRow(view, ['A']);
    expect(spy).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(storageKey)).toBeNull();

    await wait(160);
    expect(spy).toHaveBeenCalledTimes(1);
    const stored = storedJson(storageKey);
    expect(stored['fields']).toEqual(BASE_STORED_FIELDS);
    expect(view.element.isConnected).toBe(true);
  });

  it('destroy() mem-flush payload fields yang masih tertunda', () => {
    const storageKey = uniqueKey('flush-fields');
    const { view } = mountData({
      stateStoring: storing('localStorage', storageKey, 10000),
    });
    toggleRow(view, ['A']);
    expect(window.localStorage.getItem(storageKey)).toBeNull();

    view.destroy();
    const stored = storedJson(storageKey);
    expect(stored['fields']).toEqual(BASE_STORED_FIELDS);
    // Semua grup terbuka dimaterialisasi ([A],[B]) lalu A ditutup: tersisa B.
    expect(stored['expandedRows']).toEqual([['B']]);
  });

  it('payload dengan fields rusak diabaikan dan penulisan berikutnya valid', () => {
    const storageKey = uniqueKey('corrupt-fields');
    const invalid: readonly string[] = [
      JSON.stringify({
        version: 1,
        fields: [{ id: 'region', area: 'bogus' }],
        expandedRows: [],
        expandedColumns: [],
      }),
      JSON.stringify({
        version: 1,
        fields: 'bukan-array',
        expandedRows: [],
        expandedColumns: [],
      }),
      JSON.stringify({
        version: 1,
        fields: [
          { id: 'region', area: 'row' },
          { id: 'region', area: 'column' },
        ],
        expandedRows: [],
        expandedColumns: [],
      }),
    ];

    const baseline = mountData();
    const baselineCounts = counts(baseline.view);

    for (const raw of invalid) {
      window.localStorage.setItem(storageKey, raw);
      expect(() => {
        const { view } = mountData({
          stateStoring: storing('localStorage', storageKey, 10000),
        });
        // Payload ditolak utuh: definisi + state default (semua terbuka).
        expect(counts(view)).toEqual(baselineCounts);
        expect(() => toggleRow(view, ['A'])).not.toThrow();
        view.destroy();
      }).not.toThrow();
      const stored = storedJson(storageKey);
      expect(stored['version']).toBe(1);
      expect(stored['fields']).toEqual(BASE_STORED_FIELDS);
    }
  });

  it('mode cube tanpa data: fields di-overlay untuk payload, cube pemanggil tidak berubah', () => {
    const storageKey = uniqueKey('cube-mode');
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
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
      }),
    );

    const cube = buildPivotCube(ORDER_ROWS, BASE_FIELDS);
    const control = mountCube(cube, {
      layoutOptions: { expandedRows: [], expandedColumns: [] },
    });
    const controlCounts = counts(control.view);

    const { view } = mountCube(cube, {
      fields: BASE_FIELDS,
      fieldChooser: { enabled: true },
      stateStoring: storing('localStorage', storageKey, 10000),
    });
    // Cube pemanggil tetap dipakai apa adanya (city masih baris, kolom
    // year+quarter); overlay fields tidak membangun ulang cube tanpa data.
    expect(counts(view)).toEqual(controlCounts);
    expect(headerColumnHeaderTexts(view)).toEqual([
      '2024',
      '2025',
      'Grand total',
    ]);
    expect(trigger(view.element.parentElement as HTMLElement)).toBeNull();

    click(expandableHeaders(view)[0] as HTMLElement);
    view.destroy();
    // Fields hasil overlay tetap tersimpan meski cube tidak berubah.
    const fields = storedFields(storageKey) as { id: string; area: string }[];
    expect(fields.find((field) => field.id === 'city')?.area).toBe('column');
  });
});

describe('PivotGridView — axe fields hasil restore (PV-016 bagian 2)', () => {
  it('tidak ada pelanggaran critical/serious pada grid dengan fields tersimpan', async () => {
    const storageKey = uniqueKey('axe-fields');
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        version: 1,
        fields: [
          { id: 'year', area: 'row', sortOrder: 'desc' },
          { id: 'region', area: 'column', filterValues: ['A'] },
          { id: 'quarter', area: 'column' },
          { id: 'amount', area: 'data' },
        ],
        expandedRows: [],
        expandedColumns: [],
      }),
    );

    const { container, view } = mountData({
      stateStoring: storing('localStorage', storageKey),
    });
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
