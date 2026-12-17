import axe from 'axe-core';
import { act, createElement, StrictMode, type ComponentType } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { createLeakTracker } from '@simpleuijs/testing';
import {
  type PivotCellClickEvent,
  type PivotDisposingEvent,
  type PivotExpandEvent,
  type PivotField,
  type PivotStateChangedEvent,
} from '@simpleuijs/pivotgrid';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Urutan penting: token tema dulu, lalu stylesheet renderer.
import '../../../theme/src/tokens.css';
import '../../../pivotgrid/src/styles/pivot-grid.css';
import { PivotGrid, type PivotGridProps } from '../../src/index.js';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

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

const PivotGridComponent = PivotGrid as ComponentType<PivotGridProps<Sale>>;

interface Harness {
  readonly container: HTMLElement;
  renderWith(next: PivotGridProps<Sale>): Promise<void>;
  mount(): Promise<void>;
  unmount(): Promise<void>;
}

const harnesses: Harness[] = [];

function render(props: PivotGridProps<Sale>, strict = true): Harness {
  const container = document.createElement('div');
  container.style.width = '800px';
  container.style.height = '400px';
  document.body.append(container);
  let active: Root | undefined = createRoot(container);

  const renderWith = async (next: PivotGridProps<Sale>): Promise<void> => {
    const child = createElement(PivotGridComponent, next);
    await act(async () => {
      active?.render(strict ? createElement(StrictMode, null, child) : child);
    });
  };

  const harness: Harness = {
    container,
    renderWith,
    async mount() {
      await renderWith(props);
    },
    async unmount() {
      const current = active;
      active = undefined;
      if (!current) return;
      await act(async () => {
        current.unmount();
      });
      container.remove();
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

afterEach(async () => {
  for (const harness of harnesses.splice(0)) {
    await harness.unmount();
  }
  document.body.replaceChildren();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('React PivotGrid — render dan update props', () => {
  it('merender grid di host React dan meneruskan className/style ke host', async () => {
    const ui = render({
      dataSource: SALES,
      fields: FIELDS,
      className: 'pivot-uji',
      style: { height: '300px' },
    });
    await ui.mount();

    const grid = gridOf(ui.container);
    const host = grid.parentElement;
    expect(host?.classList.contains('simpleui-react-pivotgrid')).toBe(true);
    expect(host?.classList.contains('pivot-uji')).toBe(true);
    expect(host?.style.height).toBe('300px');
    expect(grid.classList.contains('sui-pivot__grid')).toBe(true);
    expect(ui.container.querySelectorAll('[role="grid"]')).toHaveLength(1);
    expect(rowHeaderTexts(ui.container)).toEqual(
      expect.arrayContaining(['A', 'B']),
    );

    await ui.unmount();
  });

  it('update rowHeaderWidth/showGrandTotals memakai grid yang sama dan mempertahankan ekspansi', async () => {
    const base: PivotGridProps<Sale> = {
      dataSource: SALES,
      fields: FIELDS,
      expandAll: false,
      showGrandTotals: 'none',
      rowHeaderWidth: 160,
    };
    const ui = render(base);
    await ui.mount();

    const grid = gridOf(ui.container);
    expect(grid.style.getPropertyValue('--sui-pivot-row-header-width')).toBe(
      '160px',
    );
    expect(grandTotalCount(ui.container)).toBe(0);

    const header = expandableHeader(ui.container, 'row', ['A']);
    if (!header) throw new Error('Header expandable A tidak ditemukan.');
    await act(async () => {
      click(header);
    });
    expect(rowHeaderTexts(ui.container)).toEqual(
      expect.arrayContaining(['X', 'Y']),
    );

    await ui.renderWith({ ...base, rowHeaderWidth: 210 });
    expect(gridOf(ui.container)).toBe(grid);
    expect(grid.style.getPropertyValue('--sui-pivot-row-header-width')).toBe(
      '210px',
    );
    expect(rowHeaderTexts(ui.container)).toEqual(
      expect.arrayContaining(['X', 'Y']),
    );

    await ui.renderWith({
      ...base,
      rowHeaderWidth: 210,
      showGrandTotals: 'both',
    });
    expect(gridOf(ui.container)).toBe(grid);
    expect(grandTotalCount(ui.container)).toBeGreaterThan(0);

    // Props opsi dihapus: grid kembali ke default renderer tanpa remount.
    await ui.renderWith({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: false,
      showGrandTotals: 'none',
    });
    expect(gridOf(ui.container)).toBe(grid);
    // Tanpa rowHeaderWidth eksplisit, renderer memakai lebar default (bukan
    // nilai props sebelumnya).
    expect(
      grid.style.getPropertyValue('--sui-pivot-row-header-width'),
    ).not.toBe('210px');

    await ui.unmount();
  });

  it('perubahan fields dan dataSource membangun ulang isi tanpa mengganti elemen grid', async () => {
    const ui = render({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: true,
    });
    await ui.mount();
    const grid = gridOf(ui.container);
    expect(rowHeaderTexts(ui.container)).toEqual(
      expect.arrayContaining(['X', 'Y', 'Z']),
    );

    await ui.renderWith({
      dataSource: SALES,
      fields: FIELDS_TANPA_KOTA,
      expandAll: true,
    });
    const afterFields = rowHeaderTexts(ui.container);
    expect(afterFields).not.toContain('X');
    expect(afterFields).not.toContain('Y');
    expect(afterFields).toEqual(expect.arrayContaining(['A', 'B']));
    expect(gridOf(ui.container)).toBe(grid);

    await ui.renderWith({
      dataSource: SALES_LAIN,
      fields: FIELDS,
      expandAll: true,
    });
    expect(rowHeaderTexts(ui.container)).toEqual(expect.arrayContaining(['C']));
    expect(rowHeaderTexts(ui.container)).not.toContain('A');
    expect(gridOf(ui.container)).toBe(grid);

    await ui.unmount();
  });
});

describe('React PivotGrid — event dan callback terkini', () => {
  it('onFieldValueExpanded memakai props terbaru setelah rerender dan cancel() membatalkan ekspansi', async () => {
    const expandedAwal = vi.fn();
    const expandedBaru = vi.fn((event: PivotExpandEvent) => {
      event.cancel();
    });
    const ui = render({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: false,
      onFieldValueExpanded: expandedAwal,
    });
    await ui.mount();

    const header = expandableHeader(ui.container, 'row', ['A']);
    if (!header) throw new Error('Header expandable A tidak ditemukan.');

    await ui.renderWith({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: false,
      onFieldValueExpanded: expandedBaru,
    });

    await act(async () => {
      click(header);
    });

    expect(expandedBaru).toHaveBeenCalledTimes(1);
    expect(expandedAwal).not.toHaveBeenCalled();
    expect(expandedBaru.mock.calls[0]?.[0]).toMatchObject({
      axis: 'row',
      path: ['A'],
      expanded: true,
    });
    // cancel() membatalkan ekspansi: kota belum muncul dan header tetap sama.
    expect(rowHeaderTexts(ui.container)).not.toContain('X');
    expect(expandableHeader(ui.container, 'row', ['A'])).toBe(header);

    await ui.unmount();
  });

  it('onFieldValueCollapsed memakai props terbaru setelah rerender', async () => {
    const collapsedAwal = vi.fn();
    const collapsedBaru = vi.fn();
    const ui = render({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: true,
      onFieldValueCollapsed: collapsedAwal,
    });
    await ui.mount();

    const header = expandableHeader(ui.container, 'row', ['A']);
    if (!header) throw new Error('Header expandable A tidak ditemukan.');

    await ui.renderWith({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: true,
      onFieldValueCollapsed: collapsedBaru,
    });
    await act(async () => {
      click(header);
    });

    expect(collapsedBaru).toHaveBeenCalledTimes(1);
    expect(collapsedAwal).not.toHaveBeenCalled();
    expect(collapsedBaru.mock.calls[0]?.[0]).toMatchObject({
      axis: 'row',
      path: ['A'],
      expanded: false,
    });
    expect(rowHeaderTexts(ui.container)).not.toContain('X');

    await ui.unmount();
  });

  it('onCellClick memakai callback terbaru setelah rerender dan cancel() dapat dipanggil', async () => {
    const klikAwal = vi.fn();
    const klikBaru = vi.fn((event: PivotCellClickEvent<Sale>) => {
      expect(() => {
        event.cancel();
      }).not.toThrow();
    });
    const ui = render({
      dataSource: SALES,
      fields: FIELDS,
      onCellClick: klikAwal,
    });
    await ui.mount();

    const cell = ui.container.querySelector<HTMLElement>(
      '.sui-pivot__body [role="gridcell"]',
    );
    if (!cell) throw new Error('Sel data tidak ditemukan.');

    await ui.renderWith({
      dataSource: SALES,
      fields: FIELDS,
      onCellClick: klikBaru,
    });
    await act(async () => {
      click(cell);
    });

    expect(klikBaru).toHaveBeenCalledTimes(1);
    expect(klikAwal).not.toHaveBeenCalled();
    const event = klikBaru.mock.calls[0]?.[0];
    expect(Array.isArray(event?.rowPath)).toBe(true);
    expect(Array.isArray(event?.columnPath)).toBe(true);
    expect(typeof event?.cancel).toBe('function');

    await ui.unmount();
  });

  it('onStateChanged dan onDisposing terpanggil dengan callback terbaru', async () => {
    const stateAwal = vi.fn();
    const stateBaru = vi.fn();
    const disposingAwal = vi.fn();
    const disposingBaru = vi.fn();
    const ui = render(
      {
        dataSource: SALES,
        fields: FIELDS,
        expandAll: false,
        onStateChanged: stateAwal,
        onDisposing: disposingAwal,
      },
      false,
    );
    await ui.mount();

    const header = expandableHeader(ui.container, 'row', ['A']);
    if (!header) throw new Error('Header expandable A tidak ditemukan.');
    await act(async () => {
      click(header);
    });
    expect(stateAwal).toHaveBeenCalledTimes(1);
    const stateEvent = stateAwal.mock.calls[0]?.[0] as
      PivotStateChangedEvent | undefined;
    expect(stateEvent?.state.expandedRows).toEqual([['A']]);
    expect(disposingAwal).not.toHaveBeenCalled();

    await ui.renderWith({
      dataSource: SALES,
      fields: FIELDS,
      expandAll: false,
      onStateChanged: stateBaru,
      onDisposing: disposingBaru,
    });
    const grid = gridOf(ui.container);
    await ui.unmount();

    expect(disposingBaru).toHaveBeenCalledTimes(1);
    expect(disposingAwal).not.toHaveBeenCalled();
    const disposeEvent = disposingBaru.mock.calls[0]?.[0] as
      PivotDisposingEvent | undefined;
    expect(disposeEvent?.element).toBe(grid);
    expect(ui.container.childElementCount).toBe(0);
  });
});

describe('React PivotGrid — field chooser', () => {
  it('fieldChooser { enabled: true } merender tombol dan dialog di host nyata', async () => {
    const ui = render({
      dataSource: SALES,
      fields: FIELDS,
      fieldChooser: { enabled: true },
    });
    await ui.mount();

    const trigger = ui.container.querySelector<HTMLButtonElement>(
      'button[aria-haspopup="dialog"]',
    );
    if (!trigger) throw new Error('Tombol field chooser tidak ditemukan.');
    const host = ui.container.querySelector('.simpleui-react-pivotgrid');
    expect(host?.contains(trigger)).toBe(true);

    await act(async () => {
      trigger.click();
    });
    const dialog = ui.container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(host?.contains(dialog)).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    // Menonaktifkan lewat props menutup dialog dan melepas tombol via API.
    await ui.renderWith({
      dataSource: SALES,
      fields: FIELDS,
      fieldChooser: { enabled: false },
    });
    expect(ui.container.querySelector('[role="dialog"]')).toBeNull();
    expect(
      ui.container.querySelector('button[aria-haspopup="dialog"]'),
    ).toBeNull();

    await ui.unmount();
  });
});

describe('React PivotGrid — StrictMode, dispose, dan persistensi', () => {
  it('StrictMode mount/unmount ganda tidak menggandakan grid, listener, atau timer', async () => {
    const tracker = createLeakTracker();
    const baseline = tracker.snapshot();
    try {
      for (let index = 0; index < 10; index += 1) {
        const ui = render({
          dataSource: SALES,
          fields: FIELDS,
          expandAll: false,
        });
        await ui.mount();
        expect(ui.container.querySelectorAll('[role="grid"]')).toHaveLength(1);
        expect(
          ui.container.querySelectorAll('.simpleui-react-pivotgrid'),
        ).toHaveLength(1);
        await ui.unmount();
        expect(ui.container.childElementCount).toBe(0);
      }
      const after = tracker.snapshot();
      expect(after.documentListeners).toBe(baseline.documentListeners);
      expect(after.windowListeners).toBe(baseline.windowListeners);
      expect(after.timers).toBe(baseline.timers);
    } finally {
      tracker.dispose();
    }
  });

  it('StrictMode dengan stateStoring hanya menulis state sekali saat unmount', async () => {
    const storageKey = `sui-react-pivot-${Date.now()}-${Math.random()}`;
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const tracker = createLeakTracker();
    const baseline = tracker.snapshot();
    try {
      const ui = render({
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
      await ui.mount();
      expect(ui.container.querySelectorAll('[role="grid"]')).toHaveLength(1);

      const header = expandableHeader(ui.container, 'row', ['A']);
      if (!header) throw new Error('Header expandable A tidak ditemukan.');
      await act(async () => {
        click(header);
      });

      // Debounce belum lewat: belum ada penulisan.
      const before = setItem.mock.calls.filter(([key]) => key === storageKey);
      expect(before).toHaveLength(0);

      await ui.unmount();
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
    } finally {
      tracker.dispose();
    }
  });
});

describe('React PivotGrid — SSR', () => {
  it('renderToString menghasilkan placeholder kosong tanpa memanggil factory', () => {
    const html = renderToString(
      createElement(PivotGridComponent, {
        dataSource: SALES,
        fields: FIELDS,
      }),
    );

    expect(html).toContain('simpleui-react-pivotgrid');
    expect(html).not.toContain('role="grid"');
    expect(html).not.toContain('sui-pivot__grid');
    expect(html).not.toContain('sui-pivot__toolbar');
  });
});

describe('React PivotGrid — aksesibilitas', () => {
  it('tidak ada pelanggaran axe critical/serious', async () => {
    const ui = render({
      dataSource: SALES,
      fields: FIELDS,
      fieldChooser: { enabled: true },
      showGrandTotals: 'both',
    });
    await ui.mount();

    const results = await axe.run(ui.container, {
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

    await ui.unmount();
  });
});
