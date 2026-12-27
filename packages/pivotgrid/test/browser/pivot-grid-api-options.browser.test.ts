import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Urutan penting: token tema dulu, lalu stylesheet renderer.
import '../../../theme/src/tokens.css';
import '../../src/styles/pivot-grid.css';

import type {
  PivotCellClickEvent,
  PivotField,
  PivotGridOptions,
  PivotState,
  PivotStateStoringOptions,
} from '../../src/api/types.js';
import { buildPivotCube, type PivotCube } from '../../src/data/cube.js';
import { buildPivotLayout } from '../../src/model/layout.js';
import {
  createPivotGridView,
  type PivotGridView,
  type PivotGridViewOptions,
} from '../../src/view/pivot-grid-view.js';

/**
 * Test browser API opsi/lifecycle + event publik-persiapan renderer PivotGrid
 * (langkah 2). Fokus: getter/setter `option`, opsi yang didukung vs belum,
 * `refresh`/`repaint`, `beginUpdate`/`endUpdate`, `isDisposed`/`dispose`,
 * `getDataSource`/`getFieldArea`/`getFieldValues`, event `onCellClick`,
 * `onCellPrepared`, `onStateChanged`, `onDisposing`, no-op tanpa event, dan
 * axe.
 */

interface Order {
  readonly region: string;
  readonly city: string;
  readonly store: string;
  readonly year: string;
  readonly quarter: string;
  readonly amount: number;
}

const BASE_FIELDS: readonly PivotField<Order>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'quarter', dataField: 'quarter', caption: 'Kuartal', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
  { id: 'store', dataField: 'store', caption: 'Toko', area: 'hidden' },
];

const FORMATTED_FIELDS: readonly PivotField<Order>[] = BASE_FIELDS.map(
  (field): PivotField<Order> =>
    field.id === 'amount'
      ? { ...field, format: { type: 'currency', precision: 2 } }
      : field,
);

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

const BIG_FIELDS: readonly PivotField<Order>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];

const BIG_ROWS: readonly Order[] = Array.from({ length: 120 }, (_, index) => ({
  region: `R${String(index).padStart(3, '0')}`,
  city: 'C',
  store: 'S',
  year: '2024',
  quarter: 'Q1',
  amount: index + 1,
}));

const mounted: {
  readonly container: HTMLElement;
  readonly view: PivotGridView;
}[] = [];

let keySeq = 0;

function uniqueKey(prefix = 'sui-pivot-options-test'): string {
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

function makeContainer(): HTMLElement {
  const container = document.createElement('div');
  document.body.append(container);
  return container;
}

function mountData(
  options: Partial<Omit<PivotGridViewOptions<Order>, 'container'>> = {},
): { container: HTMLElement; view: PivotGridView<Order> } {
  const container = makeContainer();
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
  const container = makeContainer();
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

async function settle(): Promise<void> {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });
  await wait(20);
}

function readRowValue(row: Order, field: PivotField<Order>): unknown {
  return (row as unknown as Record<string, unknown>)[
    field.dataField ?? field.id
  ];
}

function expectedRowData(rowPath: readonly string[]): readonly Order[] {
  const rowFields = BASE_FIELDS.filter((field) => field.area === 'row');
  return ORDER_ROWS.filter((row) =>
    rowPath.every((segment, index) => {
      const field = rowFields[index];
      return (
        field !== undefined && String(readRowValue(row, field)) === segment
      );
    }),
  );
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

describe('PivotGridView — option getter/setter (langkah 2)', () => {
  it('getter mengembalikan nilai awal dan default efektif', () => {
    const onCellClick = vi.fn();
    const { view } = mountData({
      rowHeaderWidth: 160,
      columnHeaderHeight: 80,
      showGrandTotals: 'rows',
      grandTotalsPosition: 'start',
      showSubtotals: false,
      expandAll: false,
      fieldChooser: { enabled: true },
      onCellClick,
    });

    expect(view.option('rowHeaderWidth')).toBe(160);
    expect(view.option('columnHeaderHeight')).toBe(80);
    expect(view.option('showGrandTotals')).toBe('rows');
    expect(view.option('grandTotalsPosition')).toBe('start');
    expect(view.option('showSubtotals')).toBe(false);
    expect(view.option('expandAll')).toBe(false);
    expect(view.option('fieldChooser')).toEqual({ enabled: true });
    expect(view.option('onCellClick')).toBe(onCellClick);
    expect(view.option('dataSource')).toBe(ORDER_ROWS);
    expect(view.option('fields')).toEqual(BASE_FIELDS);

    const defaults = mountData();
    expect(defaults.view.option('showGrandTotals')).toBe('both');
    expect(defaults.view.option('grandTotalsPosition')).toBe('end');
    expect(defaults.view.option('showSubtotals')).toBe(true);
    expect(defaults.view.option('expandAll')).toBe(true);
    expect(defaults.view.option('rowHeaderWidth')).toBe(240);
    expect(defaults.view.option('columnHeaderHeight')).toBe(48);
  });

  it('setter opsi tampilan mengubah DOM dan getter', () => {
    const { view } = mountData({
      rowHeaderWidth: 160,
      columnHeaderHeight: 80,
    });
    const style = view.element.style;
    expect(style.getPropertyValue('--sui-pivot-row-header-width')).toBe(
      '160px',
    );
    expect(style.getPropertyValue('--sui-pivot-column-header-height')).toBe(
      '80px',
    );

    view.option('rowHeaderWidth', 210);
    view.option('columnHeaderHeight', 64);
    expect(view.option('rowHeaderWidth')).toBe(210);
    expect(view.option('columnHeaderHeight')).toBe(64);
    expect(style.getPropertyValue('--sui-pivot-row-header-width')).toBe(
      '210px',
    );
    expect(style.getPropertyValue('--sui-pivot-column-header-height')).toBe(
      '64px',
    );

    expect(
      queryAll(view.element, '[data-pivot-kind="grand-total"]').length,
    ).toBeGreaterThan(0);
    view.option('showGrandTotals', 'none');
    expect(view.option('showGrandTotals')).toBe('none');
    expect(
      queryAll(view.element, '[data-pivot-kind="grand-total"]'),
    ).toHaveLength(0);
    view.option('showGrandTotals', 'both');
    expect(view.option('showGrandTotals')).toBe('both');
    expect(
      queryAll(view.element, '[data-pivot-kind="grand-total"]').length,
    ).toBeGreaterThan(0);

    expect(
      queryAll(view.element, '[data-row-kind="subtotal"]').length,
    ).toBeGreaterThan(0);
    view.option('showSubtotals', false);
    expect(view.option('showSubtotals')).toBe(false);
    expect(queryAll(view.element, '[data-row-kind="subtotal"]')).toHaveLength(
      0,
    );
  });

  it('setter fields membangun ulang layout dan mempertahankan ekspansi valid', () => {
    const { view } = mountData();
    view.collapseRow(['A']);
    expect(view.getState().expandedRows).toEqual([['B']]);

    const nextFields = BASE_FIELDS.filter((field) => field.id !== 'quarter');
    view.option('fields', nextFields);
    expect(view.option('fields')).toEqual(nextFields);
    expect(view.getFieldArea('quarter')).toBeUndefined();
    expect(view.getFieldArea('region')).toBe('row');
    expect(view.getState().expandedRows).toEqual([['B']]);
    expect(view.getState().fields.some((field) => field.id === 'quarter')).toBe(
      false,
    );
    expect(view.getState().fields).toEqual(
      BASE_STORED_FIELDS.filter((field) => field.id !== 'quarter'),
    );
    // A tetap kolaps, B tetap terbuka; quarter hilang dari header kolom.
    expect(bodyRowHeaderTexts(view)).not.toContain('X');
    expect(bodyRowHeaderTexts(view)).toContain('Z');
    expect(headerColumnHeaderTexts(view)).not.toContain('Q1');
  });

  it('setter dataSource array membangun ulang cube dan data', () => {
    const { view } = mountData();
    const nextRows: readonly Order[] = [
      {
        region: 'C',
        city: 'W',
        store: 'S9',
        year: '2026',
        quarter: 'Q1',
        amount: 9,
      },
    ];
    view.option('dataSource', nextRows);
    expect(view.option('dataSource')).toBe(nextRows);
    expect(view.getDataSource()).toBe(nextRows);
    expect(bodyRowHeaderTexts(view)).not.toContain('A');
    expect(bodyRowHeaderTexts(view)).toContain('C');
    expect(headerColumnHeaderTexts(view)).toContain('2026');
    expect(headerColumnHeaderTexts(view)).not.toContain('2024');
  });

  it('setter expandAll false/true menutup dan membuka seluruh grup', () => {
    const { view } = mountData();
    expect(view.getState().expandedRows).toEqual([['A'], ['B']]);
    expect(view.getState().expandedColumns).toEqual([['2024'], ['2025']]);

    view.option('expandAll', false);
    expect(view.option('expandAll')).toBe(false);
    expect(view.getState().expandedRows).toEqual([]);
    expect(view.getState().expandedColumns).toEqual([]);
    expect(bodyRowHeaderTexts(view)).toEqual(['A', 'B', 'Grand total']);
    expect(expandableHeader(view, 'row', ['A', 'X'])).toBeNull();

    view.option('expandAll', true);
    expect(view.option('expandAll')).toBe(true);
    expect(view.getState().expandedRows).toEqual([['A'], ['B']]);
    expect(view.getState().expandedColumns).toEqual([['2024'], ['2025']]);
    expect(bodyRowHeaderTexts(view)).toContain('X');
  });

  it('setter fieldChooser menyinkronkan tombol tanpa render penuh', () => {
    const { container, view } = mountData({
      fieldChooser: { enabled: false },
    });
    expect(trigger(container)).toBeNull();
    view.option('fieldChooser', { enabled: true });
    expect(trigger(container)).not.toBeNull();
    view.option('fieldChooser', { enabled: false });
    expect(trigger(container)).toBeNull();
  });

  it('setter stateStoring mengganti backend persistensi', async () => {
    const storageKey = uniqueKey('opt-storing');
    const { view } = mountData();
    const next = storing('localStorage', storageKey, 1);
    view.option('stateStoring', next);
    expect(view.option('stateStoring')).toEqual(next);

    view.collapseRow(['A']);
    await wait(30);
    expect(storedJson(storageKey)).toMatchObject({
      version: 1,
      expandedRows: [['B']],
    });
  });

  it('opsi belum didukung tersimpan tanpa mengubah DOM; locale dan cellTemplate kini berefek', () => {
    const { view } = mountData({ fields: FORMATTED_FIELDS });
    const initialHtml = view.element.innerHTML;
    const initialCell = queryAll(view.element, '[role="gridcell"]')[0];
    const initialText = initialCell?.textContent ?? '';
    expect(initialText).toMatch(/^\$/);
    expect(view.element.getAttribute('lang')).toBeNull();
    const exported = {
      enabled: true,
      formats: ['csv', 'xlsx'] as const,
    };
    const onExported = vi.fn();

    // rtlEnabled/export/onExported tetap inert: tidak ada render/DOM berubah.
    view.option('rtlEnabled', true);
    view.option('export', exported);
    view.option('onExported', onExported);

    expect(view.option('rtlEnabled')).toBe(true);
    expect(view.option('export')).toEqual(exported);
    expect(view.option('onExported')).toBe(onExported);
    expect(onExported).not.toHaveBeenCalled();
    expect(view.element.getAttribute('dir')).toBeNull();
    expect(view.element.getAttribute('lang')).toBeNull();
    expect(view.element.innerHTML).toBe(initialHtml);
    expect(queryAll(view.element, '[role="gridcell"]')[0]).toBe(initialCell);

    // locale kini berefek: teks terformat + `lang` berubah dan sel dirender
    // ulang. Kontrak getter/setter tetap.
    view.option('locale', 'id-ID');
    expect(view.option('locale')).toBe('id-ID');
    expect(view.element.getAttribute('lang')).toBe('id-ID');
    const localizedCell = queryAll(view.element, '[role="gridcell"]')[0];
    expect(localizedCell).not.toBe(initialCell);
    expect(localizedCell?.textContent).not.toBe(initialText);
    expect(localizedCell?.textContent).toContain(',');

    view.option('locale', 'en-US');
    expect(view.option('locale')).toBe('en-US');
    expect(view.element.getAttribute('lang')).toBe('en-US');
    expect(queryAll(view.element, '[role="gridcell"]')[0]?.textContent).toBe(
      initialText,
    );

    // cellTemplate sudah didukung: opsi ini merender isi sel lewat renderer.
    const cellTemplate = vi.fn((container: HTMLElement) => {
      container.textContent = 'tpl';
      return { update: () => undefined, dispose: () => undefined };
    });
    view.option('cellTemplate', cellTemplate);
    const cells = queryAll(view.element, '[role="gridcell"]');
    expect(view.option('cellTemplate')).toBe(cellTemplate);
    expect(cellTemplate).toHaveBeenCalledTimes(cells.length);
    expect(cells.every((cell) => cell.textContent === 'tpl')).toBe(true);
  });

  it('dataSource non-array disimpan tanpa diterapkan (remote belum didukung)', () => {
    const { view } = mountData();
    const initialHtml = view.element.innerHTML;
    const store = {
      load: () =>
        Promise.resolve({
          cells: [],
        }),
    };
    view.option('dataSource', store);
    expect(view.option('dataSource')).toBe(store);
    expect(view.getDataSource()).toBe(store);
    expect(view.element.innerHTML).toBe(initialHtml);
  });
});

describe('PivotGridView — lifecycle (langkah 2)', () => {
  it('refresh dan repaint merender ulang dari cube/opsi saat ini', () => {
    const prepared = vi.fn();
    const { view } = mountData({ onCellPrepared: prepared });
    const firstCell = queryAll(view.element, '[role="gridcell"]')[0];
    if (!firstCell) throw new Error('Sel data pertama tidak ditemukan.');
    const originalText = firstCell.textContent;
    firstCell.textContent = 'rusak';
    const callsBefore = prepared.mock.calls.length;

    view.refresh();
    const afterRefresh = queryAll(view.element, '[role="gridcell"]')[0];
    expect(afterRefresh).not.toBe(firstCell);
    expect(afterRefresh?.textContent).toBe(originalText);
    expect(prepared.mock.calls.length).toBeGreaterThan(callsBefore);

    if (!afterRefresh) throw new Error('Sel data hasil refresh tidak ada.');
    afterRefresh.textContent = 'rusak lagi';
    const callsBeforeRepaint = prepared.mock.calls.length;
    view.repaint();
    const afterRepaint = queryAll(view.element, '[role="gridcell"]')[0];
    expect(afterRepaint).not.toBe(afterRefresh);
    expect(afterRepaint?.textContent).toBe(originalText);
    expect(prepared.mock.calls.length).toBeGreaterThan(callsBeforeRepaint);
  });

  it('beginUpdate/endUpdate menunda render, mendukung nested, dan menggabungkan', () => {
    const prepared = vi.fn();
    const { view } = mountData({
      onCellPrepared: prepared,
      rowHeaderWidth: 160,
    });
    const base = prepared.mock.calls.length;
    view.repaint();
    const oneRender = prepared.mock.calls.length - base;
    expect(oneRender).toBeGreaterThan(0);
    prepared.mockClear();

    const initialHtml = view.element.innerHTML;
    view.beginUpdate();
    view.option('rowHeaderWidth', 200);
    view.refresh();
    view.beginUpdate();
    view.option('columnHeaderHeight', 60);
    view.option('rowHeaderWidth', 240);
    view.endUpdate();

    expect(ViewGuard.noCalls(prepared)).toBe(true);
    expect(view.element.innerHTML).toBe(initialHtml);
    expect(
      view.element.style.getPropertyValue('--sui-pivot-row-header-width'),
    ).toBe('160px');

    view.endUpdate();
    expect(prepared.mock.calls.length).toBe(oneRender);
    expect(view.option('rowHeaderWidth')).toBe(240);
    expect(_columnHeaderHeight(view)).toBe(60);
    expect(
      view.element.style.getPropertyValue('--sui-pivot-row-header-width'),
    ).toBe('240px');
    expect(
      view.element.style.getPropertyValue('--sui-pivot-column-header-height'),
    ).toBe('60px');
  });

  it('endUpdate tanpa beginUpdate aman no-op', () => {
    const prepared = vi.fn();
    const { view } = mountData({ onCellPrepared: prepared });
    const before = prepared.mock.calls.length;
    const html = view.element.innerHTML;
    expect(() => {
      view.endUpdate();
    }).not.toThrow();
    expect(prepared.mock.calls.length).toBe(before);
    expect(view.element.innerHTML).toBe(html);
  });

  it('isDisposed, dispose idempoten, onDisposing sekali, dan method pasca-destroy aman', async () => {
    const disposeEvents: {
      readonly element: HTMLElement;
      readonly connected: boolean;
      readonly keys: string[];
    }[] = [];
    const { container, view } = mountData({
      rowHeaderWidth: 160,
      onDisposing: (event) => {
        disposeEvents.push({
          element: event.element,
          connected: event.element.isConnected,
          keys: Object.keys(event),
        });
      },
    });
    expect(view.isDisposed).toBe(false);

    view.dispose();
    expect(view.isDisposed).toBe(true);
    expect(disposeEvents).toEqual([
      {
        element: view.element,
        connected: true,
        keys: ['element'],
      },
    ]);
    expect(container.querySelector('.sui-pivot__grid')).toBeNull();

    expect(() => {
      view.dispose();
      view.destroy();
    }).not.toThrow();
    expect(disposeEvents).toHaveLength(1);

    const state = view.getState();
    const source = view.getDataSource();
    expect(() => {
      view.option('rowHeaderWidth', 999);
      view.option('rtlEnabled', true);
      view.beginUpdate();
      view.endUpdate();
      view.refresh();
      view.repaint();
      view.update({ rowHeaderWidth: 1 });
      view.expandAll();
      view.collapseAll();
    }).not.toThrow();
    expect(view.option('rowHeaderWidth')).toBe(160);
    expect(view.getDataSource()).toBe(source);
    expect(view.getFieldArea('region')).toBe('row');
    await expect(view.getFieldValues('region')).resolves.toEqual(['A', 'B']);
    expect(view.getState()).toEqual(state);
    expect(view.element.isConnected).toBe(false);
  });

  it('getDataSource, getFieldArea, dan getFieldValues mode array', async () => {
    const { view } = mountData();
    expect(view.getDataSource()).toBe(ORDER_ROWS);
    expect(view.getFieldArea('region')).toBe('row');
    expect(view.getFieldArea('year')).toBe('column');
    expect(view.getFieldArea('amount')).toBe('data');
    expect(view.getFieldArea('store')).toBe('hidden');
    expect(view.getFieldArea('tidak-ada')).toBeUndefined();
    await expect(view.getFieldValues('region')).resolves.toEqual(['A', 'B']);
    await expect(view.getFieldValues('year')).resolves.toEqual([
      '2024',
      '2025',
    ]);
    await expect(view.getFieldValues('amount')).resolves.toEqual([1, 2, 3, 4]);
    await expect(view.getFieldValues('tidak-ada')).resolves.toEqual([]);
  });

  it('getFieldArea/getFieldValues mode cube memakai definisi dan member cube', async () => {
    const cube = buildPivotCube(ORDER_ROWS, BASE_FIELDS);
    const { view } = mountCube(cube, { fields: BASE_FIELDS });
    expect(view.getDataSource()).toBeUndefined();
    expect(view.getFieldArea('region')).toBe('row');
    expect(view.getFieldArea('year')).toBe('column');
    expect(view.getFieldArea('amount')).toBe('data');
    expect(view.getFieldArea('store')).toBe('hidden');
    await expect(view.getFieldValues('region')).resolves.toEqual(['A', 'B']);
    await expect(view.getFieldValues('year')).resolves.toEqual([
      '2024',
      '2025',
    ]);
    // Field hidden tidak punya peta member di cube.
    await expect(view.getFieldValues('store')).resolves.toEqual([]);
  });

  it('getFieldArea/getFieldValues mengikuti state dan stateStoring fields aktif', async () => {
    const { view } = mountData();
    view.state({
      version: 1,
      fields: [
        { id: 'year', area: 'row', sortOrder: 'desc' },
        { id: 'region', area: 'column', filterValues: ['A'] },
        { id: 'quarter', area: 'column' },
        { id: 'amount', area: 'data' },
      ],
      expandedRows: [],
      expandedColumns: [],
    });
    expect(view.getFieldArea('year')).toBe('row');
    expect(view.getFieldArea('region')).toBe('column');
    await expect(view.getFieldValues('year')).resolves.toEqual([
      '2025',
      '2024',
    ]);
    await expect(view.getFieldValues('region')).resolves.toEqual(['A']);
  });
});

describe('PivotGridView — event publik (langkah 2)', () => {
  it('onCellClick menerima payload sel yang benar dan cancel tidak memicu aksi lanjut', () => {
    const cube = buildPivotCube(ORDER_ROWS, BASE_FIELDS);
    const layout = buildPivotLayout(cube);
    const events: PivotCellClickEvent<Order>[] = [];
    const { view } = mountData({
      fields: BASE_FIELDS,
      onCellClick: (event) => events.push(event),
    });
    const firstCell = queryAll(
      view.element,
      '.sui-pivot__body [role="gridcell"]',
    )[0];
    if (!firstCell) throw new Error('Sel data pertama tidak ditemukan.');
    const row = layout.rows[0];
    const column = layout.columns[0];
    if (!row || !column) throw new Error('Layout tidak memiliki baris/kolom.');
    const stateBefore = view.getState();
    const htmlBefore = view.element.innerHTML;

    click(firstCell);
    expect(events).toHaveLength(1);
    const event = events[0];
    if (!event) throw new Error('Event klik tidak terkirim.');
    expect(event.rowPath).toEqual(row.path);
    expect(event.columnPath).toEqual(column.path);
    expect(event.value).toBe(
      cube.getCell(row.path, column.path)?.values['amount'] ?? null,
    );
    expect(event.rowData).toEqual(expectedRowData(row.path));
    expect(typeof event.cancel).toBe('function');
    event.cancel();
    expect(view.getState()).toEqual(stateBefore);
    expect(view.element.innerHTML).toBe(htmlBefore);

    // Klik header expandable bukan klik sel data.
    const header = expandableHeader(view, 'row', ['A']);
    if (!header) throw new Error('Header expandable tidak ditemukan.');
    click(header);
    expect(events).toHaveLength(1);
  });

  it('onCellPrepared dipanggil untuk setiap sel data yang dirender dengan payload benar', () => {
    const prepared = vi.fn();
    const { view } = mountData({ onCellPrepared: prepared });
    const cells = queryAll(view.element, '[role="gridcell"]');
    expect(prepared.mock.calls.length).toBe(cells.length);
    expect(cells.length).toBeGreaterThan(0);

    const first = prepared.mock.calls[0]?.[0] as
      | {
          readonly rowPath: readonly string[];
          readonly columnPath: readonly string[];
          readonly value: number | null;
          readonly element: HTMLElement;
        }
      | undefined;
    if (!first) throw new Error('onCellPrepared tidak dipanggil.');
    expect(Array.isArray(first.rowPath)).toBe(true);
    expect(Array.isArray(first.columnPath)).toBe(true);
    expect(first.element.getAttribute('role')).toBe('gridcell');
    expect(first.element.textContent).toBe(
      first.value === null ? '' : String(first.value),
    );

    view.option('rowHeaderWidth', 180);
    expect(prepared.mock.calls.length).toBe(
      queryAll(view.element, '[role="gridcell"]').length + cells.length,
    );

    // Mengganti callback lewat option langsung menyiapkan sel yang sudah ada.
    const late = vi.fn();
    view.option('onCellPrepared', late);
    expect(late.mock.calls.length).toBe(
      queryAll(view.element, '[role="gridcell"]').length,
    );
  });

  it('onCellPrepared mengikuti window dan tidak berlebihan saat scroll', async () => {
    const prepared = vi.fn();
    const { view } = mountData({
      data: BIG_ROWS,
      fields: BIG_FIELDS,
      height: 160,
      width: 360,
      rowHeight: 32,
      columnWidth: 100,
      onCellPrepared: prepared,
    });
    const initialCells = queryAll(view.element, '[role="gridcell"]').length;
    const initialCalls = prepared.mock.calls.length;
    const totalPossible = (BIG_ROWS.length + 1) * 2;
    expect(initialCells).toBeGreaterThan(0);
    expect(initialCells).toBeLessThan(totalPossible);
    expect(initialCalls).toBe(initialCells);

    view.element.scrollTop = 640;
    view.element.dispatchEvent(new Event('scroll'));
    await settle();
    const afterCells = queryAll(view.element, '[role="gridcell"]').length;
    const afterCalls = prepared.mock.calls.length;
    expect(afterCalls).toBeGreaterThan(initialCalls);
    expect(afterCells).toBeLessThan(totalPossible);
    expect(afterCalls).toBeLessThan(totalPossible);
  });

  it('onStateChanged tidak dipanggil saat inisialisasi/restore dan dipanggil saat toggle', () => {
    const storageKey = uniqueKey('state-event-restore');
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        version: 1,
        fields: BASE_STORED_FIELDS,
        expandedRows: [],
        expandedColumns: [],
      }),
    );
    const events: { readonly state: PivotState }[] = [];
    const { view } = mountData({
      stateStoring: storing('localStorage', storageKey, 10000),
      onStateChanged: (event) => events.push(event),
    });
    expect(events).toEqual([]);
    expect(view.getState().expandedRows).toEqual([]);

    const header = expandableHeader(view, 'row', ['A']);
    if (!header) throw new Error('Header expandable tidak ditemukan.');
    click(header);
    expect(events).toHaveLength(1);
    expect(events[0]?.state).toEqual(view.getState());
    expect(events[0]?.state.expandedRows).toEqual([['A']]);
  });

  it('onStateChanged dipanggil untuk chooser, state(), resetState(), dan tidak untuk no-op', () => {
    const storageKey = uniqueKey('state-event-chooser');
    const events: { readonly state: PivotState }[] = [];
    const { container, view } = mountData({
      fieldChooser: { enabled: true },
      stateStoring: storing('localStorage', storageKey, 10000),
      onStateChanged: (event) => events.push(event),
    });
    expect(events).toEqual([]);

    moveField(container, 'city', 'ArrowRight');
    expect(events).toHaveLength(1);
    expect(events[0]?.state).toEqual(view.getState());
    expect(
      view.getState().fields.find((field) => field.id === 'city')?.area,
    ).toBe('column');

    events.length = 0;
    view.state({
      version: 1,
      fields: BASE_STORED_FIELDS,
      expandedRows: [['A']],
      expandedColumns: [['2024']],
    });
    expect(events).toHaveLength(1);
    expect(events[0]?.state).toEqual(view.getState());
    expect(events[0]?.state.expandedRows).toEqual([['A']]);

    events.length = 0;
    view.resetState();
    expect(events).toHaveLength(1);
    expect(events[0]?.state).toEqual(view.getState());

    events.length = 0;
    view.collapseRow(['Tidak Ada']);
    view.collapseRow([]);
    view.expandRow(['A', 'X']);
    view.expandColumn(['Tidak Ada']);
    expect(events).toEqual([]);

    expect(() => {
      view.state({} as PivotState);
    }).toThrow(/PivotState tidak valid/);
    expect(events).toEqual([]);
  });

  it('tidak ada event untuk aksi no-op jalur ekspansi', () => {
    const stateEvents = vi.fn();
    const expandEvents = vi.fn();
    const { view } = mountData({
      onStateChanged: stateEvents,
      onFieldValueExpanded: expandEvents,
      onFieldValueCollapsed: expandEvents,
    });
    const before = view.getState();
    view.collapseRow(['Tidak Ada']);
    view.collapseRow(['A', 'X']);
    view.collapseRow([]);
    view.expandColumn(['2024', 'Q1']);
    view.collapseColumn([]);
    // Sudah sesuai state yang diminta juga no-op.
    view.collapseRow(['A']); // A awalnya terbuka → ini perubahan sah
    stateEvents.mockClear();
    view.collapseRow(['A']);
    expandEvents.mockClear();
    view.collapseRow(['A']);
    expect(stateEvents).not.toHaveBeenCalled();
    expect(expandEvents).not.toHaveBeenCalled();
    expect(view.getState()).not.toEqual(before);
  });

  it('onFieldValueExpanded/onFieldValueCollapsed tetap satu-satunya jalur cancel toggle UI', () => {
    const stateEvents = vi.fn();
    const expandEvents: string[] = [];
    const { view } = mountData({
      layoutOptions: { expandedRows: [], expandedColumns: [] },
      onStateChanged: stateEvents,
      onFieldValueExpanded: (event) => {
        expandEvents.push('expanded');
        event.cancel();
      },
      onFieldValueCollapsed: () => {
        expandEvents.push('collapsed');
      },
    });
    const header = expandableHeader(view, 'row', ['A']);
    if (!header) throw new Error('Header expandable tidak ditemukan.');
    click(header);
    expect(expandEvents).toEqual(['expanded']);
    expect(view.getState().expandedRows).toEqual([]);
    expect(stateEvents).not.toHaveBeenCalled();
  });

  it('tidak ada pelanggaran axe critical/serious setelah opsi + event', async () => {
    const { container, view } = mountData({
      fieldChooser: { enabled: true },
      onCellClick: () => undefined,
      onCellPrepared: () => undefined,
      onStateChanged: () => undefined,
      onDisposing: () => undefined,
    });
    view.option('rowHeaderWidth', 180);
    view.option('showGrandTotals', 'both');
    const header = expandableHeader(view, 'row', ['A']);
    if (!header) throw new Error('Header expandable tidak ditemukan.');
    click(header);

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

const ViewGuard = {
  noCalls: (spy: ReturnType<typeof vi.fn>): boolean =>
    spy.mock.calls.length === 0,
};

function _columnHeaderHeight(view: PivotGridView<Order>): number | undefined {
  const value = view.option('columnHeaderHeight');
  return typeof value === 'number' ? value : undefined;
}

// Referensi tipe agar opsi publik yang belum didukung tetap terperiksa.
const _typeCheckOptions: Partial<PivotGridOptions<Order>> = {
  export: { enabled: false, formats: ['csv'] },
  rtlEnabled: false,
  locale: 'id-ID',
};
void _typeCheckOptions;
