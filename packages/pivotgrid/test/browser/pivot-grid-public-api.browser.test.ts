import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Urutan penting: token tema dulu, lalu stylesheet renderer.
import '../../../theme/src/tokens.css';
import '../../src/styles/pivot-grid.css';

import type {
  PivotCellClickEvent,
  PivotDisposingEvent,
  PivotExpandEvent,
  PivotField,
  PivotGridApi,
  PivotGridOptions,
  PivotStateChangedEvent,
  PivotStateStoringOptions,
} from '../../src/api/types.js';
import { buildPivotCube } from '../../src/data/cube.js';
import { createPivotGrid } from '../../src/index.js';
import { buildPivotLayout } from '../../src/model/layout.js';

/**
 * Test browser factory publik PivotGrid (langkah 3). Fokus: `createPivotGrid`
 * memetakan opsi publik ke renderer, mengembalikan `PivotGridApi` bertipe,
 * menolak `dataSource` non-array, meneruskan event/state, dan method yang belum
 * diimplementasikan melempar error eksplisit.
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

const mounted: {
  readonly container: HTMLElement;
  readonly api: PivotGridApi<Order>;
}[] = [];

let keySeq = 0;

function uniqueKey(prefix = 'sui-pivot-public-test'): string {
  keySeq += 1;
  return `${prefix}-${keySeq}`;
}

function storing(
  storageKey: string,
  savingTimeout = 1,
): PivotStateStoringOptions {
  return {
    enabled: true,
    type: 'localStorage',
    storageKey,
    savingTimeout,
  };
}

function makeContainer(): HTMLElement {
  const container = document.createElement('div');
  document.body.append(container);
  return container;
}

function mount(
  options: Partial<PivotGridOptions<Order>> = {},
  container: HTMLElement = makeContainer(),
): { container: HTMLElement; api: PivotGridApi<Order> } {
  const api = createPivotGrid<Order>(
    {
      dataSource: ORDER_ROWS,
      fields: BASE_FIELDS,
      ...options,
    },
    container,
  );
  mounted.push({ container, api });
  return { container, api };
}

function queryAll(root: ParentNode, selector: string): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(selector)];
}

function bodyRowHeaderTexts(api: PivotGridApi<Order>): string[] {
  return queryAll(api.element, '.sui-pivot__body [role="rowheader"]').map(
    (element) => element.textContent ?? '',
  );
}

function expandableHeader(
  api: PivotGridApi<Order>,
  axis: 'row' | 'column',
  path: readonly string[],
): HTMLElement | null {
  const key = JSON.stringify(path);
  return (
    queryAll(api.element, '[data-pivot-expandable="true"]').find(
      (element) =>
        element.dataset['pivotAxis'] === axis &&
        element.dataset['pivotPath'] === key,
    ) ?? null
  );
}

function trigger(container: ParentNode): HTMLButtonElement | null {
  return container.querySelector<HTMLButtonElement>(
    'button[aria-haspopup="dialog"]',
  );
}

function click(target: HTMLElement): void {
  target.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true }),
  );
}

function storedJson(key: string): Record<string, unknown> {
  const raw = window.localStorage.getItem(key);
  expect(raw).not.toBeNull();
  return JSON.parse(raw as string) as Record<string, unknown>;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
  for (const { container, api } of mounted.splice(0)) {
    try {
      api.dispose();
    } catch {
      // API uji yang sudah di-dispose manual tetap dibersihkan.
    }
    container.remove();
  }
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('createPivotGrid — factory publik', () => {
  it('merender grid dari dataSource array dan element dapat di-append ke container', async () => {
    const api = createPivotGrid<Order>({
      dataSource: ORDER_ROWS,
      fields: BASE_FIELDS,
    });
    const container = makeContainer();
    mounted.push({ container, api });

    expect(api.element.tagName).toBe('DIV');
    expect(api.element.classList.contains('sui-pivot__grid')).toBe(true);
    expect(api.element.getAttribute('role')).toBe('grid');
    expect(api.element.isConnected).toBe(false);
    expect(api.isDisposed).toBe(false);
    expect(api.getDataSource()).toBe(ORDER_ROWS);
    expect(api.option('dataSource')).toBe(ORDER_ROWS);
    expect(api.option('fields')).toEqual(BASE_FIELDS);
    expect(api.getFieldArea('region')).toBe('row');
    expect(api.getFieldArea('tidak-ada')).toBeUndefined();
    await expect(api.getFieldValues('region')).resolves.toEqual(['A', 'B']);

    container.append(api.element);
    expect(api.element.isConnected).toBe(true);
    expect(container.querySelector('[role="grid"]')).toBe(api.element);
    expect(
      queryAll(api.element, '.sui-pivot__body [role="row"]').length,
    ).toBeGreaterThan(0);
    expect(bodyRowHeaderTexts(api)).toContain('A');
  });

  it('memetakan opsi publik yang didukung ke renderer dan meneruskan option getter/setter', async () => {
    const storageKey = uniqueKey('public-options');
    const { container, api } = mount({
      showGrandTotals: 'none',
      showSubtotals: false,
      expandAll: false,
      fieldChooser: { enabled: true },
      stateStoring: storing(storageKey),
    });

    expect(api.option('showGrandTotals')).toBe('none');
    expect(api.option('showSubtotals')).toBe(false);
    expect(api.option('expandAll')).toBe(false);
    expect(api.option('fieldChooser')).toEqual({ enabled: true });
    expect(api.option('stateStoring')).toEqual(storing(storageKey));
    expect(trigger(container)).not.toBeNull();
    expect(api.getState().expandedRows).toEqual([]);
    expect(api.getState().expandedColumns).toEqual([]);
    expect(
      queryAll(api.element, '[data-pivot-kind="grand-total"]'),
    ).toHaveLength(0);
    expect(queryAll(api.element, '[data-row-kind="subtotal"]')).toHaveLength(0);

    api.option('showGrandTotals', 'both');
    api.option('showSubtotals', true);
    api.option('expandAll', true);
    expect(api.option('showGrandTotals')).toBe('both');
    expect(api.option('showSubtotals')).toBe(true);
    expect(
      queryAll(api.element, '[data-pivot-kind="grand-total"]').length,
    ).toBeGreaterThan(0);
    expect(
      queryAll(api.element, '[data-row-kind="subtotal"]').length,
    ).toBeGreaterThan(0);
    expect(api.getState().expandedRows).toEqual([['A'], ['B']]);
    expect(api.getState().expandedColumns).toEqual([['2024'], ['2025']]);

    api.option('rowHeaderWidth', 210);
    api.option('columnHeaderHeight', 64);
    expect(api.option('rowHeaderWidth')).toBe(210);
    expect(api.option('columnHeaderHeight')).toBe(64);
    expect(
      api.element.style.getPropertyValue('--sui-pivot-row-header-width'),
    ).toBe('210px');
    expect(
      api.element.style.getPropertyValue('--sui-pivot-column-header-height'),
    ).toBe('64px');

    api.option('fieldChooser', { enabled: false });
    expect(trigger(container)).toBeNull();
    api.option('fieldChooser', { enabled: true });
    expect(trigger(container)).not.toBeNull();

    api.collapseRow(['A']);
    await wait(30);
    expect(storedJson(storageKey)).toMatchObject({
      version: 1,
      expandedRows: [['B']],
    });
  });

  it('melempar error jelas saat dataSource bukan array (DataStore/PivotStore)', () => {
    const store = {
      load: () => Promise.resolve({ cells: [] }),
    };
    const dataStore = {
      load: () => Promise.resolve({ data: [], totalCount: 0 }),
    };
    for (const dataSource of [store, dataStore, null, undefined]) {
      expect(() =>
        createPivotGrid<Order>({
          dataSource:
            dataSource as unknown as PivotGridOptions<Order>['dataSource'],
          fields: BASE_FIELDS,
        }),
      ).toThrow(
        /createPivotGrid: dataSource harus berupa array data; DataStore\/PivotStore remote belum didukung\./,
      );
    }

    const { api } = mount();
    expect(() =>
      api.option(
        'dataSource',
        store as unknown as PivotGridOptions<Order>['dataSource'],
      ),
    ).toThrow(
      /createPivotGrid: dataSource harus berupa array data; DataStore\/PivotStore remote belum didukung\./,
    );
    expect(api.option('dataSource')).toBe(ORDER_ROWS);
    expect(api.getDataSource()).toBe(ORDER_ROWS);
  });

  it('method state/ekspansi bekerja lewat API publik dan event memakai tanda tangan publik', () => {
    const stateEvents: PivotStateChangedEvent[] = [];
    const expandEvents: PivotExpandEvent[] = [];
    const collapseEvents: PivotExpandEvent[] = [];
    const { api } = mount({
      expandAll: false,
      onStateChanged: (event) => stateEvents.push(event),
      onFieldValueExpanded: (event) => expandEvents.push(event),
      onFieldValueCollapsed: (event) => collapseEvents.push(event),
    });
    expect(stateEvents).toEqual([]);
    expect(api.getState().expandedRows).toEqual([]);
    expect(api.getState().expandedColumns).toEqual([]);

    api.expandAll();
    expect(api.getState().expandedRows).toEqual([['A'], ['B']]);
    expect(api.getState().expandedColumns).toEqual([['2024'], ['2025']]);
    api.collapseAll();
    expect(api.getState().expandedRows).toEqual([]);
    api.expandRow(['A']);
    expect(api.getState().expandedRows).toEqual([['A']]);
    api.collapseRow(['A']);
    expect(api.getState().expandedRows).toEqual([]);
    api.expandColumn(['2024']);
    expect(api.getState().expandedColumns).toEqual([['2024']]);
    api.collapseColumn(['2024']);
    expect(api.getState().expandedColumns).toEqual([]);
    // Aksi ekspansi imperatif memancarkan onStateChanged tetapi bukan event
    // ekspansi UI (onFieldValueExpanded/Collapsed).
    expect(stateEvents).toHaveLength(6);
    expect(expandEvents).toEqual([]);
    expect(collapseEvents).toEqual([]);
    stateEvents.length = 0;

    api.state({
      version: 1,
      fields: BASE_STORED_FIELDS,
      expandedRows: [['A']],
      expandedColumns: [],
    });
    expect(api.getState().expandedRows).toEqual([['A']]);
    expect(stateEvents).toHaveLength(1);
    expect(stateEvents[0]?.state).toEqual(api.getState());
    api.resetState();
    expect(api.getState().expandedRows).toEqual([]);
    expect(stateEvents).toHaveLength(2);
    expect(stateEvents[1]?.state).toEqual(api.getState());

    const header = expandableHeader(api, 'row', ['A']);
    if (!header) throw new Error('Header expandable tidak ditemukan.');
    click(header);
    expect(expandEvents).toHaveLength(1);
    expect(expandEvents[0]?.axis).toBe('row');
    expect(expandEvents[0]?.path).toEqual(['A']);
    expect(expandEvents[0]?.expanded).toBe(true);
    expect(typeof expandEvents[0]?.cancel).toBe('function');
    expect(api.getState().expandedRows).toEqual([['A']]);

    const collapsedHeader = expandableHeader(api, 'row', ['A']);
    if (!collapsedHeader) throw new Error('Header expandable tidak ditemukan.');
    click(collapsedHeader);
    expect(collapseEvents).toHaveLength(1);
    expect(collapseEvents[0]?.expanded).toBe(false);
    expect(api.getState().expandedRows).toEqual([]);
  });

  it('onCellClick dan onCellPrepared menerima payload publik', () => {
    const clicks: PivotCellClickEvent<Order>[] = [];
    const prepared = vi.fn();
    const { api } = mount({
      onCellClick: (event) => clicks.push(event),
      onCellPrepared: prepared,
    });
    const cube = buildPivotCube(ORDER_ROWS, BASE_FIELDS);
    const layout = buildPivotLayout(cube);
    const row = layout.rows[0];
    const column = layout.columns[0];
    if (!row || !column) throw new Error('Layout tidak memiliki baris/kolom.');
    const stateBefore = api.getState();
    const htmlBefore = api.element.innerHTML;
    const firstCell = queryAll(
      api.element,
      '.sui-pivot__body [role="gridcell"]',
    )[0];
    if (!firstCell) throw new Error('Sel data pertama tidak ditemukan.');

    expect(prepared.mock.calls.length).toBe(
      queryAll(api.element, '[role="gridcell"]').length,
    );
    const preparedEvent = prepared.mock.calls[0]?.[0] as
      | {
          readonly rowPath: readonly string[];
          readonly columnPath: readonly string[];
          readonly value: number | null;
          readonly element: HTMLElement;
        }
      | undefined;
    expect(preparedEvent?.element.getAttribute('role')).toBe('gridcell');
    expect(Array.isArray(preparedEvent?.rowPath)).toBe(true);
    expect(Array.isArray(preparedEvent?.columnPath)).toBe(true);

    click(firstCell);
    expect(clicks).toHaveLength(1);
    const event = clicks[0];
    if (!event) throw new Error('Event klik tidak terkirim.');
    expect(event.rowPath).toEqual(row.path);
    expect(event.columnPath).toEqual(column.path);
    expect(event.value).toBe(
      cube.getCell(row.path, column.path)?.values['amount'] ?? null,
    );
    expect(event.rowData).toEqual(expectedRowData(row.path));
    expect(typeof event.cancel).toBe('function');
    event.cancel();
    expect(api.getState()).toEqual(stateBefore);
    expect(api.element.innerHTML).toBe(htmlBefore);
  });

  it('dispose idempoten, onDisposing dipanggil sekali, dan method pasca-dispose aman', async () => {
    const disposing: PivotDisposingEvent[] = [];
    const { container, api } = mount({
      rowHeaderWidth: 160,
      onDisposing: (event) => disposing.push(event),
    });
    const state = api.getState();
    const source = api.getDataSource();
    expect(api.isDisposed).toBe(false);

    api.dispose();
    expect(api.isDisposed).toBe(true);
    expect(disposing).toHaveLength(1);
    expect(disposing[0]?.element).toBe(api.element);
    expect(api.element.isConnected).toBe(false);
    expect(container.querySelector('.sui-pivot__grid')).toBeNull();

    expect(() => {
      api.dispose();
      api.beginUpdate();
      api.endUpdate();
      api.refresh();
      api.repaint();
      api.expandAll();
      api.collapseAll();
      api.expandRow(['A']);
      api.collapseRow(['A']);
      api.expandColumn(['2024']);
      api.collapseColumn(['2024']);
      api.state(state);
      api.resetState();
      api.option('rowHeaderWidth', 999);
      api.option('locale', 'id-ID');
    }).not.toThrow();
    expect(disposing).toHaveLength(1);
    expect(api.option('rowHeaderWidth')).toBe(160);
    expect(api.getState()).toEqual(state);
    expect(api.getDataSource()).toBe(source);
    expect(api.getFieldArea('region')).toBe('row');
    await expect(api.getFieldValues('region')).resolves.toEqual(['A', 'B']);
  });

  it('drillDown/exportToCsv/exportToExcel melempar error jelas dan onExported tidak terpanggil', async () => {
    const onExported = vi.fn();
    const { api } = mount({ onExported });

    expect(() => api.drillDown(['A'], ['2024'])).toThrow(
      'drillDown belum diimplementasikan (PV-014)',
    );
    expect(() => api.drillDown([], [])).toThrow(
      'drillDown belum diimplementasikan (PV-014)',
    );
    await expect(api.exportToCsv()).rejects.toThrow(
      'exportToCsv belum diimplementasikan (PV-019)',
    );
    await expect(api.exportToExcel()).rejects.toThrow(
      'exportToExcel belum diimplementasikan (PV-020)',
    );
    expect(onExported).not.toHaveBeenCalled();
  });

  it('opsi belum berefek tersimpan tanpa mengubah DOM; locale dan cellTemplate kini berefek', () => {
    const onExported = vi.fn();
    const exported = {
      enabled: true,
      formats: ['csv', 'xlsx'] as const,
    };
    const { api } = mount({
      fields: FORMATTED_FIELDS,
      locale: 'id-ID',
      rtlEnabled: true,
      export: exported,
      onExported,
    });
    expect(api.option('locale')).toBe('id-ID');
    expect(api.option('rtlEnabled')).toBe(true);
    expect(api.option('export')).toEqual(exported);
    expect(api.option('onExported')).toBe(onExported);
    expect(api.element.getAttribute('dir')).toBeNull();
    expect(api.element.getAttribute('lang')).toBe('id-ID');
    expect(onExported).not.toHaveBeenCalled();

    const initialHtml = api.element.innerHTML;
    const initialCell = queryAll(api.element, '[role="gridcell"]')[0];
    const initialText = initialCell?.textContent ?? '';
    expect(initialText).toContain(',');

    // rtlEnabled/export/onExported tetap inert.
    api.option('rtlEnabled', false);
    api.option('export', { enabled: false, formats: ['csv'] });
    api.option('onExported', onExported);
    expect(api.option('rtlEnabled')).toBe(false);
    expect(api.option('export')).toEqual({ enabled: false, formats: ['csv'] });
    expect(api.option('onExported')).toBe(onExported);
    expect(api.element.getAttribute('dir')).toBeNull();
    expect(api.element.getAttribute('lang')).toBe('id-ID');
    expect(onExported).not.toHaveBeenCalled();
    expect(api.element.innerHTML).toBe(initialHtml);
    expect(queryAll(api.element, '[role="gridcell"]')[0]).toBe(initialCell);

    // locale kini berefek: format + `lang` berubah dan sel dirender ulang.
    api.option('locale', 'en-US');
    expect(api.option('locale')).toBe('en-US');
    expect(api.element.getAttribute('lang')).toBe('en-US');
    const usCell = queryAll(api.element, '[role="gridcell"]')[0];
    expect(usCell).not.toBe(initialCell);
    expect(usCell?.textContent).not.toBe(initialText);
    expect(usCell?.textContent).toMatch(/^\$/);

    // Opsi publik `cellTemplate` kini berefek: renderer dipanggil per sel.
    const template = vi.fn((container: HTMLElement) => {
      container.textContent = 'publik';
      return { update: () => undefined, dispose: () => undefined };
    });
    const nextTemplate = vi.fn((container: HTMLElement) => {
      container.textContent = 'publik-baru';
      return { update: () => undefined, dispose: () => undefined };
    });
    api.option('cellTemplate', template);
    const cells = queryAll(api.element, '[role="gridcell"]');
    expect(api.option('cellTemplate')).toBe(template);
    expect(template).toHaveBeenCalledTimes(cells.length);
    expect(cells.every((cell) => cell.textContent === 'publik')).toBe(true);
    api.option('cellTemplate', nextTemplate);
    expect(api.option('cellTemplate')).toBe(nextTemplate);
    expect(
      queryAll(api.element, '[role="gridcell"]').every(
        (cell) => cell.textContent === 'publik-baru',
      ),
    ).toBe(true);
  });

  it('tidak ada pelanggaran axe critical/serious melalui API publik', async () => {
    const { container, api } = mount({
      fieldChooser: { enabled: true },
      onCellClick: () => undefined,
      onCellPrepared: () => undefined,
      onStateChanged: () => undefined,
      onDisposing: () => undefined,
    });
    api.option('rowHeaderWidth', 180);
    api.option('showGrandTotals', 'both');
    const header = expandableHeader(api, 'row', ['A']);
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
