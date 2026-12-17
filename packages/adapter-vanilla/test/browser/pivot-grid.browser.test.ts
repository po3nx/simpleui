import axe from 'axe-core';
import { createLeakTracker } from '@simpleuijs/testing';
import {
  type PivotCellClickEvent,
  type PivotExpandEvent,
  type PivotField,
  type PivotStateChangedEvent,
} from '@simpleuijs/pivotgrid';
import { afterEach, describe, expect, it, vi } from 'vitest';
// Urutan penting: token tema dulu, lalu stylesheet renderer.
import '../../../theme/src/tokens.css';
import '../../../pivotgrid/src/styles/pivot-grid.css';
import {
  createVanillaPivotGrid,
  getPivotGridInstance,
  registerJQueryPlugin,
  type VanillaPivotGridOptions,
} from '../../src/index.js';

interface Sale {
  readonly region: string;
  readonly city: string;
  readonly year: string;
  readonly quarter: string;
  readonly amount: number;
}

const SALES: readonly Sale[] = [
  { region: 'A', city: 'X', year: '2024', quarter: 'Q1', amount: 1 },
  { region: 'A', city: 'X', year: '2024', quarter: 'Q2', amount: 2 },
  { region: 'A', city: 'Y', year: '2025', quarter: 'Q1', amount: 3 },
  { region: 'B', city: 'Z', year: '2024', quarter: 'Q1', amount: 4 },
];

const FIELDS: readonly PivotField<Sale>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'quarter', dataField: 'quarter', caption: 'Kuartal', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];

const FIELDS_TANPA_KOTA: readonly PivotField<Sale>[] = FIELDS.map((field) =>
  field.id === 'city' ? { ...field, area: 'hidden' as const } : field,
);

const SALES_LAIN: readonly Sale[] = [
  { region: 'C', city: 'W', year: '2026', quarter: 'Q1', amount: 9 },
];

const hosts: HTMLElement[] = [];
const grids: { destroy(): void }[] = [];

function makeHost(): HTMLElement {
  const host = document.createElement('div');
  host.style.width = '800px';
  host.style.height = '400px';
  document.body.append(host);
  return host;
}

function mount(
  options: VanillaPivotGridOptions<Sale>,
  host: HTMLElement = makeHost(),
): {
  host: HTMLElement;
  grid: ReturnType<typeof createVanillaPivotGrid<Sale>>;
} {
  const grid = createVanillaPivotGrid<Sale>(host, options);
  hosts.push(host);
  grids.push(grid);
  return { host, grid };
}

function gridElement(host: HTMLElement): HTMLElement {
  const grid = host.querySelector<HTMLElement>('[role="grid"]');
  if (!grid) throw new Error('Grid tidak ditemukan.');
  return grid;
}

function rowHeaderTexts(host: HTMLElement): string[] {
  return [
    ...host.querySelectorAll<HTMLElement>(
      '.sui-pivot__body [role="rowheader"]',
    ),
  ].map((element) => element.textContent ?? '');
}

function expandableHeader(
  host: HTMLElement,
  axis: 'row' | 'column',
  path: readonly string[],
): HTMLElement | null {
  const key = JSON.stringify(path);
  return (
    [
      ...host.querySelectorAll<HTMLElement>('[data-pivot-expandable="true"]'),
    ].find(
      (element) =>
        element.dataset['pivotAxis'] === axis &&
        element.dataset['pivotPath'] === key,
    ) ?? null
  );
}

function headerOrThrow(
  host: HTMLElement,
  axis: 'row' | 'column',
  path: readonly string[],
): HTMLElement {
  const header = expandableHeader(host, axis, path);
  if (!header) {
    throw new Error(
      `Header expandable ${axis} ${JSON.stringify(path)} hilang.`,
    );
  }
  return header;
}

function click(target: HTMLElement): void {
  target.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true }),
  );
}

function grandTotalCount(host: HTMLElement): number {
  return host.querySelectorAll('[data-pivot-kind="grand-total"]').length;
}

afterEach(() => {
  for (const grid of grids.splice(0)) grid.destroy();
  for (const host of hosts.splice(0)) host.remove();
  document.body.replaceChildren();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('vanilla PivotGrid — render dan update', () => {
  it('merender grid di container dan element menunjuk root grid', () => {
    const { host, grid } = mount({ dataSource: SALES, fields: FIELDS });

    const root = gridElement(host);
    expect(host.querySelectorAll('[role="grid"]')).toHaveLength(1);
    expect(grid.element).toBe(root);
    expect(grid.element.classList.contains('sui-pivot__grid')).toBe(true);
    expect(grid.api.element).toBe(grid.element);
    expect(grid.api.isDisposed).toBe(false);
    expect(grid.element.parentElement).toBe(host);
    expect(rowHeaderTexts(host)).toEqual(expect.arrayContaining(['A', 'B']));
  });

  it('meneruskan seluruh opsi awal yang terdefinisi ke renderer', () => {
    const cellTemplate = vi.fn();
    const { grid } = mount({
      dataSource: SALES,
      fields: FIELDS,
      showGrandTotals: 'both',
      grandTotalsPosition: 'start',
      showSubtotals: false,
      expandAll: false,
      rowHeaderWidth: 180,
      columnHeaderHeight: 40,
      fieldChooser: { enabled: true },
      stateStoring: { enabled: false, type: 'memory' },
      rtlEnabled: true,
      locale: 'id',
      cellTemplate,
      export: { enabled: true, formats: ['csv'] },
    });

    expect(grid.api.option('showGrandTotals')).toBe('both');
    expect(grid.api.option('grandTotalsPosition')).toBe('start');
    expect(grid.api.option('showSubtotals')).toBe(false);
    expect(grid.api.option('expandAll')).toBe(false);
    expect(grid.api.option('rowHeaderWidth')).toBe(180);
    expect(grid.api.option('columnHeaderHeight')).toBe(40);
    expect(grid.api.option('fieldChooser')).toEqual({ enabled: true });
    expect(grid.api.option('stateStoring')).toEqual({
      enabled: false,
      type: 'memory',
    });
    expect(grid.api.option('rtlEnabled')).toBe(true);
    expect(grid.api.option('locale')).toBe('id');
    expect(grid.api.option('cellTemplate')).toBe(cellTemplate);
    expect(grid.api.option('export')).toEqual({
      enabled: true,
      formats: ['csv'],
    });
  });

  it('update parsial mempertahankan callback, ekspansi, dan elemen grid', () => {
    const expanded = vi.fn();
    const { host, grid } = mount({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: false,
      showGrandTotals: 'none',
      rowHeaderWidth: 160,
      onFieldValueExpanded: expanded,
    });
    const root = gridElement(host);
    expect(root.style.getPropertyValue('--sui-pivot-row-header-width')).toBe(
      '160px',
    );
    expect(grandTotalCount(host)).toBe(0);

    click(headerOrThrow(host, 'row', ['A']));
    expect(rowHeaderTexts(host)).toEqual(expect.arrayContaining(['X', 'Y']));
    expect(expanded).toHaveBeenCalledTimes(1);

    grid.update({ rowHeaderWidth: 210 });
    expect(grid.element).toBe(root);
    expect(gridElement(host)).toBe(root);
    expect(root.style.getPropertyValue('--sui-pivot-row-header-width')).toBe(
      '210px',
    );
    expect(rowHeaderTexts(host)).toEqual(expect.arrayContaining(['X', 'Y']));

    // Callback yang tidak disebut pada update parsial tetap aktif.
    click(headerOrThrow(host, 'row', ['B']));
    expect(expanded).toHaveBeenCalledTimes(2);
    expect(rowHeaderTexts(host)).toEqual(expect.arrayContaining(['Z']));

    grid.update({ showGrandTotals: 'both' });
    expect(grid.element).toBe(root);
    expect(grandTotalCount(host)).toBeGreaterThan(0);

    grid.update({ rowHeaderWidth: undefined });
    expect(grid.element).toBe(root);
    expect(
      root.style.getPropertyValue('--sui-pivot-row-header-width'),
    ).not.toBe('210px');

    grid.update({});
    expect(grid.element).toBe(root);
  });

  it('perubahan fields dan dataSource membangun ulang isi tanpa mengganti elemen grid', () => {
    const { host, grid } = mount({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: true,
    });
    const root = gridElement(host);
    expect(rowHeaderTexts(host)).toEqual(
      expect.arrayContaining(['X', 'Y', 'Z']),
    );

    grid.update({ fields: FIELDS_TANPA_KOTA });
    expect(rowHeaderTexts(host)).not.toContain('X');
    expect(rowHeaderTexts(host)).not.toContain('Y');
    expect(rowHeaderTexts(host)).toEqual(expect.arrayContaining(['A', 'B']));
    expect(gridElement(host)).toBe(root);
    expect(grid.element).toBe(root);

    grid.update({ dataSource: SALES_LAIN, fields: FIELDS });
    expect(rowHeaderTexts(host)).toEqual(expect.arrayContaining(['C']));
    expect(rowHeaderTexts(host)).not.toContain('A');
    expect(gridElement(host)).toBe(root);
    expect(grid.element).toBe(root);
  });
});

describe('vanilla PivotGrid — event dan callback terkini', () => {
  it('onFieldValueExpanded memakai callback terbaru dan cancel() membatalkan ekspansi', () => {
    const expandedAwal = vi.fn();
    const expandedBaru = vi.fn((event: PivotExpandEvent) => {
      event.cancel();
    });
    const { host, grid } = mount({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: false,
      onFieldValueExpanded: expandedAwal,
    });
    const header = headerOrThrow(host, 'row', ['A']);

    grid.update({ onFieldValueExpanded: expandedBaru });

    click(header);
    expect(expandedBaru).toHaveBeenCalledTimes(1);
    expect(expandedAwal).not.toHaveBeenCalled();
    expect(expandedBaru.mock.calls[0]?.[0]).toMatchObject({
      axis: 'row',
      path: ['A'],
      expanded: true,
    });
    // cancel() membatalkan ekspansi: kota belum muncul dan header tetap sama.
    expect(rowHeaderTexts(host)).not.toContain('X');
    expect(expandableHeader(host, 'row', ['A'])).toBe(header);
  });

  it('onFieldValueCollapsed memakai callback terbaru setelah update', () => {
    const collapsedAwal = vi.fn();
    const collapsedBaru = vi.fn();
    const { host, grid } = mount({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: true,
      onFieldValueCollapsed: collapsedAwal,
    });
    const header = headerOrThrow(host, 'row', ['A']);

    grid.update({ onFieldValueCollapsed: collapsedBaru });
    click(header);

    expect(collapsedBaru).toHaveBeenCalledTimes(1);
    expect(collapsedAwal).not.toHaveBeenCalled();
    expect(collapsedBaru.mock.calls[0]?.[0]).toMatchObject({
      axis: 'row',
      path: ['A'],
      expanded: false,
    });
    expect(rowHeaderTexts(host)).not.toContain('X');
  });

  it('onCellClick memakai callback terbaru dan cancel() dapat dipanggil', () => {
    const klikAwal = vi.fn();
    const klikBaru = vi.fn((event: PivotCellClickEvent<Sale>) => {
      expect(() => {
        event.cancel();
      }).not.toThrow();
    });
    const { host, grid } = mount({
      dataSource: SALES,
      fields: FIELDS,
      onCellClick: klikAwal,
    });
    const cell = host.querySelector<HTMLElement>(
      '.sui-pivot__body [role="gridcell"]',
    );
    if (!cell) throw new Error('Sel data tidak ditemukan.');

    grid.update({ onCellClick: klikBaru });
    click(cell);

    expect(klikBaru).toHaveBeenCalledTimes(1);
    expect(klikAwal).not.toHaveBeenCalled();
    const event = klikBaru.mock.calls[0]?.[0];
    expect(Array.isArray(event?.rowPath)).toBe(true);
    expect(Array.isArray(event?.columnPath)).toBe(true);
    expect(typeof event?.cancel).toBe('function');
  });

  it('update mengganti callback yang disebut dan mempertahankan yang tidak disebut', () => {
    const awal = {
      onCellClick: vi.fn(),
      onCellPrepared: vi.fn(),
      onFieldValueExpanded: vi.fn(),
      onFieldValueCollapsed: vi.fn(),
      onExported: vi.fn(),
      onStateChanged: vi.fn(),
      onDisposing: vi.fn(),
    };
    const baru = {
      onCellClick: vi.fn(),
      onCellPrepared: vi.fn(),
      onFieldValueExpanded: vi.fn(),
      onFieldValueCollapsed: vi.fn(),
      onExported: vi.fn(),
      onStateChanged: vi.fn(),
      onDisposing: vi.fn(),
    };
    const { host, grid } = mount({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: false,
      ...awal,
    });
    expect(awal.onCellPrepared).toHaveBeenCalled();
    const preparedAwalCalls = awal.onCellPrepared.mock.calls.length;

    grid.update({ ...baru, showGrandTotals: 'both' });
    expect(baru.onCellPrepared).toHaveBeenCalled();
    expect(awal.onCellPrepared).toHaveBeenCalledTimes(preparedAwalCalls);

    // Callback tidak disebut: handler `baru` tetap dipakai.
    grid.update({ rowHeaderWidth: 200 });
    click(headerOrThrow(host, 'row', ['A']));

    expect(baru.onFieldValueExpanded).toHaveBeenCalledTimes(1);
    expect(awal.onFieldValueExpanded).not.toHaveBeenCalled();
    expect(baru.onStateChanged).toHaveBeenCalledTimes(1);
    const stateEvent = baru.onStateChanged.mock.calls[0]?.[0] as
      PivotStateChangedEvent | undefined;
    expect(stateEvent?.state.expandedRows).toEqual([['A']]);
    expect(awal.onStateChanged).not.toHaveBeenCalled();

    grid.destroy();
    expect(baru.onDisposing).toHaveBeenCalledTimes(1);
    expect(awal.onDisposing).not.toHaveBeenCalled();
  });
});

describe('vanilla PivotGrid — field chooser', () => {
  it('fieldChooser { enabled: true } merender tombol dan dialog di host', () => {
    const { host, grid } = mount({
      dataSource: SALES,
      fields: FIELDS,
      fieldChooser: { enabled: true },
    });

    const trigger = host.querySelector<HTMLButtonElement>(
      'button[aria-haspopup="dialog"]',
    );
    if (!trigger) throw new Error('Tombol field chooser tidak ditemukan.');
    expect(host.contains(trigger)).toBe(true);

    trigger.click();
    const dialog = host.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(host.contains(dialog)).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    const root = grid.element;
    grid.update({ fieldChooser: { enabled: false } });
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(host.querySelector('button[aria-haspopup="dialog"]')).toBeNull();
    expect(grid.element).toBe(root);
  });
});

describe('vanilla PivotGrid — cleanup dan persistensi', () => {
  it('destroy idempoten dan tidak menyisakan listener global atau timer', () => {
    const tracker = createLeakTracker();
    const baseline = tracker.snapshot();
    try {
      for (let index = 0; index < 10; index += 1) {
        const host = makeHost();
        const grid = createVanillaPivotGrid<Sale>(host, {
          dataSource: SALES,
          fields: FIELDS,
          expandAll: false,
          fieldChooser: { enabled: true },
        });
        const trigger = host.querySelector<HTMLElement>(
          'button[aria-haspopup="dialog"]',
        );
        trigger?.click();
        click(headerOrThrow(host, 'row', ['A']));

        grid.destroy();
        grid.destroy();

        expect(host.querySelectorAll('[role="grid"]')).toHaveLength(0);
        expect(host.querySelector('[role="dialog"]')).toBeNull();
        expect(host.querySelector('button[aria-haspopup="dialog"]')).toBeNull();
        expect(grid.api.isDisposed).toBe(true);

        // update setelah destroy aman (no-op).
        grid.update({ rowHeaderWidth: 300 });
        expect(host.querySelectorAll('[role="grid"]')).toHaveLength(0);

        host.remove();
      }
      const after = tracker.snapshot();
      expect(after.documentListeners).toBe(baseline.documentListeners);
      expect(after.windowListeners).toBe(baseline.windowListeners);
      expect(after.timers).toBe(baseline.timers);
    } finally {
      tracker.dispose();
    }
  });

  it('stateStoring hanya menulis state sekali saat destroy', () => {
    const storageKey = `sui-vanilla-pivot-${Date.now()}-${Math.random()}`;
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const tracker = createLeakTracker();
    const baseline = tracker.snapshot();
    try {
      const host = makeHost();
      const grid = createVanillaPivotGrid<Sale>(host, {
        dataSource: SALES,
        fields: FIELDS,
        expandAll: false,
        stateStoring: {
          enabled: true,
          type: 'localStorage',
          storageKey,
          savingTimeout: 20,
        },
      });
      click(headerOrThrow(host, 'row', ['A']));

      // Debounce belum lewat: belum ada penulisan.
      const before = setItem.mock.calls.filter(([key]) => key === storageKey);
      expect(before).toHaveLength(0);

      grid.destroy();
      grid.destroy();
      grid.update({ expandAll: true });

      const writes = setItem.mock.calls.filter(([key]) => key === storageKey);
      expect(writes).toHaveLength(1);
      const raw = window.localStorage.getItem(storageKey);
      expect(raw).not.toBeNull();
      const stored = JSON.parse(raw as string) as {
        expandedRows: readonly string[][];
      };
      expect(stored.expandedRows).toEqual([['A']]);

      const after = tracker.snapshot();
      expect(after.timers).toBe(baseline.timers);
      expect(after.documentListeners).toBe(baseline.documentListeners);
      expect(after.windowListeners).toBe(baseline.windowListeners);
      host.remove();
    } finally {
      tracker.dispose();
    }
  });
});

describe('vanilla PivotGrid — jQuery bridge opsional', () => {
  type PivotPlugin = (
    this: { 0?: HTMLElement; length?: number },
    options?: Partial<VanillaPivotGridOptions<Sale>>,
  ) => unknown;

  function register(): {
    jquery: { fn: Record<string, unknown> };
    plugin: PivotPlugin;
  } {
    const jquery = { fn: {} as Record<string, unknown> };
    expect(registerJQueryPlugin(jquery)).toBe(true);
    return {
      jquery,
      plugin: jquery.fn['simpleuiPivotGrid'] as PivotPlugin,
    };
  }

  it('membuat grid, update opsi, callback terbaru + cancel, dan destroy', () => {
    const { plugin } = register();
    const host = makeHost();
    hosts.push(host);
    const receiver = { 0: host, length: 1 };
    const expandedAwal = vi.fn();

    expect(
      plugin.call(receiver, {
        dataSource: SALES,
        fields: FIELDS,
        expandAll: false,
        onFieldValueExpanded: expandedAwal,
      }),
    ).toBe(receiver);
    const root = gridElement(host);
    const instance = getPivotGridInstance(host);
    expect(instance).toBeDefined();
    if (instance) grids.push(instance);

    const expandedBaru = vi.fn((event: PivotExpandEvent) => {
      event.cancel();
    });
    plugin.call(receiver, { onFieldValueExpanded: expandedBaru });
    expect(gridElement(host)).toBe(root);

    click(headerOrThrow(host, 'row', ['A']));
    expect(expandedBaru).toHaveBeenCalledTimes(1);
    expect(expandedAwal).not.toHaveBeenCalled();
    expect(rowHeaderTexts(host)).not.toContain('X');

    plugin.call(receiver);
    expect(gridElement(host)).toBe(root);

    instance?.destroy();
    instance?.destroy();
    expect(host.querySelector('[role="grid"]')).toBeNull();
  });

  it('aman tanpa jQuery, untuk fn tidak valid, dan receiver kosong', () => {
    expect(registerJQueryPlugin()).toBe(false);
    expect(
      registerJQueryPlugin({
        fn: 'bukan-objek' as unknown as Record<string, unknown>,
      }),
    ).toBe(false);

    const { plugin } = register();
    const kosong = { 0: undefined };
    expect(plugin.call(kosong, { dataSource: SALES, fields: FIELDS })).toBe(
      kosong,
    );

    const host = makeHost();
    hosts.push(host);
    expect(getPivotGridInstance(host)).toBeUndefined();
  });

  it('mendaftarkan plugin lewat globalThis.jQuery bila tersedia', () => {
    const jquery = { fn: {} as Record<string, unknown> };
    vi.stubGlobal('jQuery', jquery);
    expect(registerJQueryPlugin()).toBe(true);
    expect(typeof jquery.fn['simpleuiDataGrid']).toBe('function');
    expect(typeof jquery.fn['simpleuiPivotGrid']).toBe('function');
  });
});

describe('vanilla PivotGrid — SSR/Node', () => {
  it('modul dapat diimpor di worker tanpa document (tidak menyentuh DOM saat evaluasi)', async () => {
    // Worker adalah ranah browser tanpa `document`; impor modul di sana
    // membuktikan evaluasi modul tidak menyentuh DOM (setara Node/SSR).
    const url = new URL('../../src/index.ts', import.meta.url).href;
    const source = `import(${JSON.stringify(url)}).then(
      (modul) => postMessage({
        factory: typeof modul.createVanillaPivotGrid,
        register: modul.registerJQueryPlugin(),
        document: typeof document,
      }),
      (error) => postMessage({ error: String(error) }),
    );`;
    const blobUrl = URL.createObjectURL(
      new Blob([source], { type: 'text/javascript' }),
    );
    try {
      const result = await new Promise<unknown>((resolve, reject) => {
        const worker = new Worker(blobUrl, { type: 'module' });
        const timer = setTimeout(() => {
          worker.terminate();
          reject(new Error('Impor modul di worker melebihi batas waktu.'));
        }, 5000);
        const settle = (done: () => void): void => {
          clearTimeout(timer);
          worker.terminate();
          done();
        };
        worker.onmessage = (event) => {
          settle(() => resolve(event.data));
        };
        worker.onerror = (event) => {
          settle(() => reject(new Error(event.message)));
        };
      });
      expect(result).toEqual({
        factory: 'function',
        register: false,
        document: 'undefined',
      });
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  });
});

describe('vanilla PivotGrid — aksesibilitas', () => {
  it('tidak ada pelanggaran axe critical/serious', async () => {
    const { host } = mount({
      dataSource: SALES,
      fields: FIELDS,
      fieldChooser: { enabled: true },
      showGrandTotals: 'both',
    });

    const results = await axe.run(host, {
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
