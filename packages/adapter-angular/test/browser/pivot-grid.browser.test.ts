import '@angular/compiler';
import axe from 'axe-core';
import { createLeakTracker } from '@simpleuijs/testing';
import {
  ApplicationRef,
  Component,
  createComponent,
  provideZonelessChangeDetection,
  type ComponentRef,
} from '@angular/core';
import {
  bootstrapApplication,
  createApplication,
} from '@angular/platform-browser';
import { renderApplication } from '@angular/platform-server';
import {
  type PivotCellClickEvent,
  type PivotDisposingEvent,
  type PivotExpandEvent,
  type PivotField,
  type PivotStateChangedEvent,
} from '@simpleuijs/pivotgrid';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../../theme/src/tokens.css';
import '../../../pivotgrid/src/styles/pivot-grid.css';
import { PivotGridComponent, isBrowserEnvironment } from '../../src/index.js';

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

class PivotSsrFixture {
  readonly dataSource = SALES;
  readonly fields = FIELDS;
}
Component({
  selector: 'sui-pivot-ssr-fixture',
  standalone: true,
  imports: [PivotGridComponent],
  template:
    '<sui-pivot-grid [dataSource]="dataSource" [fields]="fields"></sui-pivot-grid>',
})(PivotSsrFixture);

interface Inputs {
  dataSource?: unknown;
  fields?: unknown;
  showGrandTotals?: unknown;
  grandTotalsPosition?: unknown;
  showSubtotals?: unknown;
  expandAll?: unknown;
  rowHeaderWidth?: unknown;
  columnHeaderHeight?: unknown;
  fieldChooser?: unknown;
  stateStoring?: unknown;
  rtlEnabled?: unknown;
  locale?: unknown;
  cellTemplate?: unknown;
  export?: unknown;
  onCellClick?: unknown;
  onCellPrepared?: unknown;
  onFieldValueExpanded?: unknown;
  onFieldValueCollapsed?: unknown;
  onExported?: unknown;
  onStateChanged?: unknown;
  onDisposing?: unknown;
}

interface Harness {
  readonly host: HTMLElement;
  readonly ref: ComponentRef<PivotGridComponent>;
  setInputs(next: Inputs): void;
  destroy(): void;
}

const harnesses: Harness[] = [];

async function mount(initial: Inputs): Promise<Harness> {
  const host = document.createElement('div');
  host.style.width = '800px';
  host.style.height = '400px';
  document.body.append(host);
  const app = await createApplication({
    providers: [provideZonelessChangeDetection()],
  });
  const appRef = app.injector.get(ApplicationRef);
  const ref: ComponentRef<PivotGridComponent> = createComponent(
    PivotGridComponent,
    { environmentInjector: app.injector, hostElement: host },
  );
  appRef.attachView(ref.hostView);

  const setInputs = (next: Inputs): void => {
    for (const [key, value] of Object.entries(next)) {
      ref.setInput(key, value);
    }
    ref.changeDetectorRef.detectChanges();
  };
  setInputs(initial);

  let destroyed = false;
  const harness: Harness = {
    host,
    ref,
    setInputs,
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      ref.destroy();
      appRef.detachView(ref.hostView);
      app.destroy();
      host.remove();
    },
  };
  harnesses.push(harness);
  return harness;
}

function gridOf(container: HTMLElement): HTMLElement {
  const grid = container.querySelector<HTMLElement>('[role="grid"]');
  if (!grid) throw new Error('Grid tidak ditemukan.');
  return grid;
}

function rowHeaderTexts(container: HTMLElement): string[] {
  return [
    ...container.querySelectorAll<HTMLElement>(
      '.sui-pivot__body [role="rowheader"]',
    ),
  ].map((element) => element.textContent ?? '');
}

function expandableHeader(
  container: HTMLElement,
  axis: 'row' | 'column',
  path: readonly string[],
): HTMLElement | null {
  const key = JSON.stringify(path);
  return (
    [
      ...container.querySelectorAll<HTMLElement>(
        '[data-pivot-expandable="true"]',
      ),
    ].find(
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

function grandTotalCount(container: HTMLElement): number {
  return container.querySelectorAll('[data-pivot-kind="grand-total"]').length;
}

function snapshotGlobals(): Map<PropertyKey, PropertyDescriptor> {
  const descriptors = new Map<PropertyKey, PropertyDescriptor>();
  for (const key of Reflect.ownKeys(globalThis)) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    if (descriptor) descriptors.set(key, descriptor);
  }
  return descriptors;
}

function sameDescriptor(
  current: PropertyDescriptor | undefined,
  original: PropertyDescriptor,
): boolean {
  if (!current) return false;
  return (
    current.value === original.value &&
    current.get === original.get &&
    current.set === original.set &&
    current.writable === original.writable &&
    current.configurable === original.configurable &&
    current.enumerable === original.enumerable
  );
}

/**
 * Platform server Domino memasang tipe DOM global (Event, Node, ...).
 * Pulihkan global browser sesudah render agar test axe berikutnya tetap
 * memakai DOM asli.
 */
function restoreGlobals(original: Map<PropertyKey, PropertyDescriptor>): void {
  for (const key of Reflect.ownKeys(globalThis)) {
    if (!original.has(key)) {
      Reflect.deleteProperty(globalThis, key);
    }
  }
  for (const [key, descriptor] of original) {
    const current = Object.getOwnPropertyDescriptor(globalThis, key);
    if (sameDescriptor(current, descriptor)) continue;
    try {
      Object.defineProperty(globalThis, key, descriptor);
    } catch {
      // Properti non-konfigurasi tidak dapat dipulihkan; abaikan.
    }
  }
}

function headerOf(
  container: HTMLElement,
  path: readonly string[],
): HTMLElement {
  const header = expandableHeader(container, 'row', path);
  if (!header)
    throw new Error(`Header expandable ${path.join('/')} tidak ada.`);
  return header;
}

afterEach(() => {
  for (const harness of harnesses.splice(0)) {
    harness.destroy();
  }
  document.body.replaceChildren();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('Angular PivotGrid — render dan update input', () => {
  it('merender grid di host Angular nyata', async () => {
    const ui = await mount({ dataSource: SALES, fields: FIELDS });

    const grid = gridOf(ui.host);
    const childHost = ui.host.querySelector('.simpleui-angular-pivotgrid');
    expect(childHost).not.toBeNull();
    expect(childHost?.contains(grid)).toBe(true);
    expect(grid.classList.contains('sui-pivot__grid')).toBe(true);
    expect(ui.host.querySelectorAll('[role="grid"]')).toHaveLength(1);
    expect(rowHeaderTexts(ui.host)).toEqual(expect.arrayContaining(['A', 'B']));
  });

  it('update rowHeaderWidth/showGrandTotals memakai grid yang sama dan mempertahankan ekspansi', async () => {
    const ui = await mount({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: false,
      showGrandTotals: 'none',
      rowHeaderWidth: 160,
    });

    const grid = gridOf(ui.host);
    expect(grid.style.getPropertyValue('--sui-pivot-row-header-width')).toBe(
      '160px',
    );
    expect(grandTotalCount(ui.host)).toBe(0);

    click(headerOf(ui.host, ['A']));
    expect(rowHeaderTexts(ui.host)).toEqual(expect.arrayContaining(['X', 'Y']));

    ui.setInputs({ rowHeaderWidth: 210 });
    expect(gridOf(ui.host)).toBe(grid);
    expect(grid.style.getPropertyValue('--sui-pivot-row-header-width')).toBe(
      '210px',
    );
    expect(rowHeaderTexts(ui.host)).toEqual(expect.arrayContaining(['X', 'Y']));

    ui.setInputs({ showGrandTotals: 'both' });
    expect(gridOf(ui.host)).toBe(grid);
    expect(grandTotalCount(ui.host)).toBeGreaterThan(0);

    // Input opsi dihapus: grid kembali ke default renderer tanpa remount.
    ui.setInputs({ rowHeaderWidth: undefined });
    expect(gridOf(ui.host)).toBe(grid);
    expect(
      grid.style.getPropertyValue('--sui-pivot-row-header-width'),
    ).not.toBe('210px');

    // fields/dataSource wajib: undefined diabaikan, grid tetap utuh.
    ui.setInputs({ fields: undefined, dataSource: undefined });
    expect(gridOf(ui.host)).toBe(grid);
    expect(rowHeaderTexts(ui.host)).toEqual(expect.arrayContaining(['X', 'Y']));
  });

  it('perubahan fields dan dataSource membangun ulang isi tanpa mengganti elemen grid', async () => {
    const ui = await mount({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: true,
    });
    const grid = gridOf(ui.host);
    expect(rowHeaderTexts(ui.host)).toEqual(
      expect.arrayContaining(['X', 'Y', 'Z']),
    );

    ui.setInputs({ fields: FIELDS_TANPA_KOTA });
    const afterFields = rowHeaderTexts(ui.host);
    expect(afterFields).not.toContain('X');
    expect(afterFields).not.toContain('Y');
    expect(afterFields).toEqual(expect.arrayContaining(['A', 'B']));
    expect(gridOf(ui.host)).toBe(grid);

    ui.setInputs({ dataSource: SALES_LAIN, fields: FIELDS });
    expect(rowHeaderTexts(ui.host)).toEqual(expect.arrayContaining(['C']));
    expect(rowHeaderTexts(ui.host)).not.toContain('A');
    expect(gridOf(ui.host)).toBe(grid);
  });
});

describe('Angular PivotGrid — event dan callback terkini', () => {
  it('onFieldValueExpanded memakai input terbaru dan cancel() membatalkan ekspansi', async () => {
    const expandedAwal = vi.fn();
    const expandedBaru = vi.fn((event: PivotExpandEvent) => {
      event.cancel();
    });
    const ui = await mount({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: false,
      onFieldValueExpanded: expandedAwal,
    });
    const header = headerOf(ui.host, ['A']);

    ui.setInputs({ onFieldValueExpanded: expandedBaru });
    click(header);

    expect(expandedBaru).toHaveBeenCalledTimes(1);
    expect(expandedAwal).not.toHaveBeenCalled();
    expect(expandedBaru.mock.calls[0]?.[0]).toMatchObject({
      axis: 'row',
      path: ['A'],
      expanded: true,
    });
    expect(rowHeaderTexts(ui.host)).not.toContain('X');
    expect(expandableHeader(ui.host, 'row', ['A'])).toBe(header);
  });

  it('onFieldValueCollapsed memakai input terbaru', async () => {
    const collapsedAwal = vi.fn();
    const collapsedBaru = vi.fn();
    const ui = await mount({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: true,
      onFieldValueCollapsed: collapsedAwal,
    });
    const header = headerOf(ui.host, ['A']);

    ui.setInputs({ onFieldValueCollapsed: collapsedBaru });
    click(header);

    expect(collapsedBaru).toHaveBeenCalledTimes(1);
    expect(collapsedAwal).not.toHaveBeenCalled();
    expect(collapsedBaru.mock.calls[0]?.[0]).toMatchObject({
      axis: 'row',
      path: ['A'],
      expanded: false,
    });
    expect(rowHeaderTexts(ui.host)).not.toContain('X');
  });

  it('onCellClick memakai input terbaru dan cancel() dapat dipanggil', async () => {
    const klikAwal = vi.fn();
    const klikBaru = vi.fn((event: PivotCellClickEvent<Sale>) => {
      expect(() => {
        event.cancel();
      }).not.toThrow();
    });
    const ui = await mount({
      dataSource: SALES,
      fields: FIELDS,
      onCellClick: klikAwal,
    });
    const cell = ui.host.querySelector<HTMLElement>(
      '.sui-pivot__body [role="gridcell"]',
    );
    if (!cell) throw new Error('Sel data tidak ditemukan.');

    ui.setInputs({ onCellClick: klikBaru });
    click(cell);

    expect(klikBaru).toHaveBeenCalledTimes(1);
    expect(klikAwal).not.toHaveBeenCalled();
    const event = klikBaru.mock.calls[0]?.[0];
    expect(Array.isArray(event?.rowPath)).toBe(true);
    expect(Array.isArray(event?.columnPath)).toBe(true);
    expect(typeof event?.cancel).toBe('function');
  });

  it('onStateChanged dan onDisposing memakai callback terbaru', async () => {
    const stateAwal = vi.fn();
    const stateBaru = vi.fn();
    const disposingAwal = vi.fn();
    const disposingBaru = vi.fn();
    const ui = await mount({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: false,
      onStateChanged: stateAwal,
      onDisposing: disposingAwal,
    });

    click(headerOf(ui.host, ['A']));
    expect(stateAwal).toHaveBeenCalledTimes(1);
    const stateEvent = stateAwal.mock.calls[0]?.[0] as
      PivotStateChangedEvent | undefined;
    expect(stateEvent?.state.expandedRows).toEqual([['A']]);
    expect(disposingAwal).not.toHaveBeenCalled();

    ui.setInputs({
      onStateChanged: stateBaru,
      onDisposing: disposingBaru,
    });
    const grid = gridOf(ui.host);
    ui.destroy();

    expect(disposingBaru).toHaveBeenCalledTimes(1);
    expect(disposingAwal).not.toHaveBeenCalled();
    const disposeEvent = disposingBaru.mock.calls[0]?.[0] as
      PivotDisposingEvent | undefined;
    expect(disposeEvent?.element).toBe(grid);
    expect(ui.host.querySelector('[role="grid"]')).toBeNull();
  });
});

describe('Angular PivotGrid — field chooser', () => {
  it('fieldChooser { enabled: true } merender tombol dan dialog di host', async () => {
    const ui = await mount({
      dataSource: SALES,
      fields: FIELDS,
      fieldChooser: { enabled: true },
    });

    const trigger = ui.host.querySelector<HTMLButtonElement>(
      'button[aria-haspopup="dialog"]',
    );
    if (!trigger) throw new Error('Tombol field chooser tidak ditemukan.');
    const childHost = ui.host.querySelector('.simpleui-angular-pivotgrid');
    expect(childHost?.contains(trigger)).toBe(true);

    trigger.click();
    const dialog = ui.host.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(childHost?.contains(dialog)).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    ui.setInputs({ fieldChooser: { enabled: false } });
    expect(ui.host.querySelector('[role="dialog"]')).toBeNull();
    expect(ui.host.querySelector('button[aria-haspopup="dialog"]')).toBeNull();
  });
});

describe('Angular PivotGrid — dispose, cleanup, dan persistensi', () => {
  it('mount/unmount berulang tidak menyisakan listener global atau timer', async () => {
    const app = await createApplication({
      providers: [provideZonelessChangeDetection()],
    });
    const appRef = app.injector.get(ApplicationRef);
    const cycle = (): void => {
      const host = document.createElement('div');
      host.style.width = '800px';
      host.style.height = '400px';
      document.body.append(host);
      const ref: ComponentRef<PivotGridComponent> = createComponent(
        PivotGridComponent,
        { environmentInjector: app.injector, hostElement: host },
      );
      appRef.attachView(ref.hostView);
      ref.setInput('dataSource', SALES);
      ref.setInput('fields', FIELDS);
      ref.setInput('expandAll', false);
      ref.changeDetectorRef.detectChanges();
      expect(host.querySelectorAll('[role="grid"]')).toHaveLength(1);
      expect(host.querySelectorAll('.simpleui-angular-pivotgrid')).toHaveLength(
        1,
      );
      ref.destroy();
      appRef.detachView(ref.hostView);
      expect(host.querySelector('[role="grid"]')).toBeNull();
      host.remove();
    };

    cycle();
    const tracker = createLeakTracker();
    const baseline = tracker.snapshot();
    try {
      for (let index = 0; index < 10; index += 1) cycle();
      const after = tracker.snapshot();
      expect(after.documentListeners).toBe(baseline.documentListeners);
      expect(after.windowListeners).toBe(baseline.windowListeners);
      expect(after.timers).toBe(baseline.timers);
    } finally {
      tracker.dispose();
      app.destroy();
    }
  });

  it('stateStoring hanya menulis state sekali saat destroy', async () => {
    const storageKey = `sui-angular-pivot-${Date.now()}-${Math.random()}`;
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const app = await createApplication({
      providers: [provideZonelessChangeDetection()],
    });
    const appRef = app.injector.get(ApplicationRef);
    const host = document.createElement('div');
    document.body.append(host);
    const ref: ComponentRef<PivotGridComponent> = createComponent(
      PivotGridComponent,
      { environmentInjector: app.injector, hostElement: host },
    );
    appRef.attachView(ref.hostView);
    ref.setInput('dataSource', SALES);
    ref.setInput('fields', FIELDS);
    ref.setInput('expandAll', false);
    ref.setInput('stateStoring', {
      enabled: true,
      type: 'localStorage',
      storageKey,
      savingTimeout: 20,
    });
    ref.changeDetectorRef.detectChanges();

    click(headerOf(host, ['A']));
    const before = setItem.mock.calls.filter(([key]) => key === storageKey);
    expect(before).toHaveLength(0);

    ref.destroy();
    appRef.detachView(ref.hostView);
    const writes = setItem.mock.calls.filter(([key]) => key === storageKey);
    expect(writes).toHaveLength(1);
    const raw = window.localStorage.getItem(storageKey);
    expect(raw).not.toBeNull();
    const stored = JSON.parse(raw as string) as {
      expandedRows: readonly string[][];
    };
    expect(stored.expandedRows).toEqual([['A']]);
    host.remove();
    app.destroy();
  });

  it('destroy idempoten dan guard browser terdeteksi', async () => {
    const ui = await mount({ dataSource: SALES, fields: FIELDS });
    expect(isBrowserEnvironment()).toBe(true);

    ui.destroy();
    expect(() => {
      ui.destroy();
    }).not.toThrow();
  });
});

describe('Angular PivotGrid — SSR dan aksesibilitas', () => {
  it('render server hanya menghasilkan placeholder tanpa memanggil factory', async () => {
    const original = snapshotGlobals();
    try {
      const html = await renderApplication(
        (context) =>
          bootstrapApplication(
            PivotSsrFixture,
            { providers: [provideZonelessChangeDetection()] },
            context,
          ),
        {
          document:
            '<html><body><sui-pivot-ssr-fixture></sui-pivot-ssr-fixture></body></html>',
        },
      );

      expect(html).toContain('simpleui-angular-pivotgrid');
      expect(html).not.toContain('role="grid"');
      expect(html).not.toContain('sui-pivot__grid');
      expect(html).not.toContain('sui-pivot__toolbar');
    } finally {
      restoreGlobals(original);
    }
  });

  it('tidak ada pelanggaran axe critical/serious', async () => {
    const ui = await mount({
      dataSource: SALES,
      fields: FIELDS,
      fieldChooser: { enabled: true },
      showGrandTotals: 'both',
    });

    const results = await axe.run(ui.host, {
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
