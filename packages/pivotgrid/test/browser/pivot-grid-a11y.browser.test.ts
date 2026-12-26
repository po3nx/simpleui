import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';

// Urutan penting: token tema dulu, lalu stylesheet renderer.
import '../../../theme/src/tokens.css';
import '../../src/styles/pivot-grid.css';

import type { PivotField } from '../../src/api/types.js';
import { buildPivotCube, type PivotCube } from '../../src/data/cube.js';
import {
  createPivotGridView,
  type PivotGridView,
  type PivotGridViewOptions,
} from '../../src/view/pivot-grid-view.js';

/**
 * Test browser a11y lanjut PivotGrid (PV-021 bagian 1):
 * - live region mengumumkan hasil toggle ekspansi UI (klik/keyboard) dengan
 *   label hierarki, lalu navigasi panah mengembalikan pesan posisi;
 * - inisialisasi, restore, scroll, dan API imperatif tidak mengumumkan;
 * - header memakai aria-label berhierarki (bukan aria-level/treegrid) dan
 *   member bernama sama pada level berbeda dapat dibedakan;
 * - aria-sort tidak dipasang meskipun field punya sortOrder;
 * - axe tetap 0 critical/serious setelah toggle.
 */

interface Sale {
  readonly region?: string | null;
  readonly city?: string | null;
  readonly store?: string | null;
  readonly year?: string | null;
  readonly quarter?: string | null;
  readonly amount?: number | null;
}

const SALE_FIELDS: readonly PivotField<Sale>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
  { id: 'store', dataField: 'store', caption: 'Toko', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'quarter', dataField: 'quarter', caption: 'Kuartal', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];

const SALE_ROWS: readonly Sale[] = [
  {
    region: 'A',
    city: 'A',
    store: 'S1',
    year: '2024',
    quarter: 'Q1',
    amount: 1,
  },
  {
    region: 'A',
    city: 'A',
    store: 'S2',
    year: '2024',
    quarter: 'Q2',
    amount: 2,
  },
  {
    region: 'A',
    city: 'B',
    store: 'S1',
    year: '2024',
    quarter: 'Q1',
    amount: 3,
  },
  {
    region: 'B',
    city: 'A',
    store: 'S1',
    year: '2025',
    quarter: 'Q1',
    amount: 4,
  },
  {
    region: '',
    city: 'C',
    store: 'S1',
    year: '2025',
    quarter: 'Q2',
    amount: 5,
  },
];

const mounted: {
  readonly container: HTMLElement;
  readonly view: PivotGridView;
}[] = [];

let storageSeq = 0;

function storageKey(prefix: string): string {
  storageSeq += 1;
  return `${prefix}-${storageSeq}`;
}

function mount(
  cube: PivotCube<Sale>,
  options: Partial<Omit<PivotGridViewOptions<Sale>, 'container' | 'cube'>> = {},
): { container: HTMLElement; view: PivotGridView<Sale> } {
  const container = document.createElement('div');
  document.body.append(container);
  const view = createPivotGridView<Sale>({
    container,
    cube,
    height: 900,
    width: 1800,
    rowHeight: 32,
    columnWidth: 120,
    ...options,
  });
  mounted.push({ container, view });
  return { container, view };
}

function saleCube(
  fields: readonly PivotField<Sale>[] = SALE_FIELDS,
): PivotCube<Sale> {
  return buildPivotCube(SALE_ROWS, fields);
}

function queryAll(root: ParentNode, selector: string): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(selector)];
}

function liveRegion(container: HTMLElement): HTMLElement | null {
  return container.querySelector<HTMLElement>('.sui-pivot__live');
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

function ariaExpanded(
  view: PivotGridView,
  axis: 'row' | 'column',
  path: readonly string[],
): string | null {
  return (
    expandableHeader(view, axis, path)?.getAttribute('aria-expanded') ?? null
  );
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

function click(target: HTMLElement | null): void {
  target?.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true }),
  );
}

function activeCellElement(view: PivotGridView): HTMLElement | null {
  const id = view.element.getAttribute('aria-activedescendant');
  return id === null ? null : document.getElementById(id);
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

async function seriousViolations(container: HTMLElement): Promise<unknown[]> {
  const results = await axe.run(container, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
  });
  return results.violations
    .filter(
      (violation) =>
        violation.impact === 'critical' || violation.impact === 'serious',
    )
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => node.target),
    }));
}

afterEach(() => {
  for (const { container, view } of mounted.splice(0)) {
    view.destroy();
    container.remove();
  }
});

describe('PivotGrid — live region ekspansi (PV-021 bagian 1)', () => {
  it('klik header mengumumkan collapse/expand; navigasi kembali ke posisi sel', async () => {
    const { container, view } = mount(saleCube());
    const root = view.element;
    const live = liveRegion(container);
    expect(live?.textContent).toBe('');
    root.focus();
    expect(live?.textContent).toBe('');

    click(expandableHeader(view, 'row', ['A']));
    expect(live?.textContent).toBe('Region: A (tingkat 1) diciutkan');
    expect(ariaExpanded(view, 'row', ['A'])).toBe('false');
    // Sel aktif tetap valid setelah toggle.
    expect(activeCellElement(view)?.getAttribute('role')).toBe('gridcell');

    press(root, 'ArrowDown');
    expect(live?.textContent).toMatch(
      /^Baris \d+ dari \d+, kolom \d+ dari \d+\.$/,
    );

    click(expandableHeader(view, 'row', ['A']));
    expect(live?.textContent).toBe('Region: A (tingkat 1) diperluas');
    click(expandableHeader(view, 'row', ['A', 'A']));
    expect(live?.textContent).toBe('Region: A / Kota: A (tingkat 2) diciutkan');
    click(expandableHeader(view, 'column', ['2024']));
    expect(live?.textContent).toBe('Tahun: 2024 (tingkat 1) diciutkan');

    // Scroll setelah toggle tidak mengganti pesan toggle.
    const beforeScroll = live?.textContent;
    root.scrollTop = 64;
    root.dispatchEvent(new Event('scroll'));
    await nextFrame();
    expect(live?.textContent).toBe(beforeScroll);
  });

  it('Enter/Space/Ctrl+Enter mengumumkan toggle dan panah mengembalikan posisi', () => {
    const { container, view } = mount(saleCube(), {
      layoutOptions: { expandedRows: [], expandedColumns: [] },
    });
    const root = view.element;
    const live = liveRegion(container);
    root.focus();
    expect(live?.textContent).toBe('');

    press(root, 'Enter');
    expect(live?.textContent).toBe('Region: A (tingkat 1) diperluas');
    expect(ariaExpanded(view, 'row', ['A'])).toBe('true');
    expect(activeCellElement(view)?.getAttribute('role')).toBe('gridcell');

    press(root, ' ');
    expect(live?.textContent).toBe('Region: A (tingkat 1) diciutkan');
    expect(ariaExpanded(view, 'row', ['A'])).toBe('false');

    press(root, 'Enter', { ctrlKey: true });
    expect(live?.textContent).toBe('Tahun: 2024 (tingkat 1) diperluas');
    expect(ariaExpanded(view, 'column', ['2024'])).toBe('true');
    expect(activeCellElement(view)?.getAttribute('role')).toBe('gridcell');

    press(root, 'ArrowRight');
    expect(live?.textContent).toMatch(
      /^Baris \d+ dari \d+, kolom \d+ dari \d+\.$/,
    );
    expect(activeCellElement(view)?.getAttribute('role')).toBe('gridcell');
  });

  it('inisialisasi, restore, scroll, dan API ekspansi tidak mengumumkan', async () => {
    // Restore dari state tersimpan: seed men-toggle Region A, mount berikutnya
    // memulihkan state kolaps tanpa menyentuh live region.
    const key = storageKey('pv021-restore');
    const stateStoring = {
      enabled: true,
      type: 'memory' as const,
      storageKey: key,
    };
    const seed = mount(saleCube(), { stateStoring });
    click(expandableHeader(seed.view, 'row', ['A']));
    expect(liveRegion(seed.container)?.textContent).toBe(
      'Region: A (tingkat 1) diciutkan',
    );
    seed.view.destroy();
    seed.container.remove();

    const restored = mount(saleCube(), { stateStoring });
    expect(liveRegion(restored.container)?.textContent).toBe('');
    expect(ariaExpanded(restored.view, 'row', ['A'])).toBe('false');
    const restoredRoot = restored.view.element;
    restoredRoot.scrollTop = 64;
    restoredRoot.dispatchEvent(new Event('scroll'));
    await nextFrame();
    expect(liveRegion(restored.container)?.textContent).toBe('');

    const { container, view } = mount(saleCube(), {
      layoutOptions: { expandedRows: [], expandedColumns: [] },
    });
    const live = liveRegion(container);
    const checkSilent = (action: () => void): void => {
      action();
      expect(live?.textContent).toBe('');
    };
    checkSilent(() => {
      view.expandAll();
    });
    expect(ariaExpanded(view, 'row', ['A'])).toBe('true');
    checkSilent(() => {
      view.collapseAll();
    });
    expect(ariaExpanded(view, 'row', ['A'])).toBe('false');
    checkSilent(() => {
      view.expandRow(['A']);
    });
    expect(ariaExpanded(view, 'row', ['A'])).toBe('true');
    checkSilent(() => {
      view.collapseRow(['A']);
    });
    checkSilent(() => {
      view.expandColumn(['2024']);
    });
    checkSilent(() => {
      view.collapseColumn(['2024']);
    });
    checkSilent(() => {
      view.state({ ...view.getState(), expandedRows: [['A']] });
    });
    expect(ariaExpanded(view, 'row', ['A'])).toBe('true');
    checkSilent(() => {
      view.resetState();
    });
    checkSilent(() => {
      view.option('expandAll', false);
    });
    checkSilent(() => {
      view.option('expandAll', true);
    });
    expect(live?.textContent).toBe('');
  });

  it('toggle yang dibatalkan event tidak mengumumkan', () => {
    const { container, view } = mount(saleCube(), {
      layoutOptions: { expandedRows: [], expandedColumns: [] },
      onFieldValueExpanded: (event) => {
        event.cancel();
      },
    });
    const root = view.element;
    root.focus();
    press(root, 'Enter');
    expect(liveRegion(container)?.textContent).toBe('');
    expect(ariaExpanded(view, 'row', ['A'])).toBe('false');
  });
});

describe('PivotGrid — metadata hierarki header (PV-021 bagian 1)', () => {
  it('aria-label berhierarki membedakan member bernama sama di level berbeda', async () => {
    const { container, view } = mount(saleCube());
    const root = view.element;
    expect(root.getAttribute('role')).toBe('grid');
    expect(root.querySelector('[role="treegrid"]')).toBeNull();
    expect(
      queryAll(
        container,
        '[aria-level], [aria-posinset], [aria-setsize], [aria-sort]',
      ),
    ).toEqual([]);

    const allHeaders = queryAll(
      container,
      '[role="rowheader"], [role="columnheader"]',
    );
    expect(allHeaders.length).toBeGreaterThan(0);
    for (const header of allHeaders) {
      expect(
        (header.getAttribute('aria-label') ?? '').trim().length,
      ).toBeGreaterThan(0);
    }

    const regionA = queryAll(
      container,
      '[role="rowheader"][data-field-id="region"][data-pivot-kind="member"]',
    ).find((header) => header.textContent === 'A');
    expect(regionA?.textContent).toBe('A');
    expect(regionA?.getAttribute('aria-label')).toBe('Region: A (tingkat 1)');

    const cityA = queryAll(
      container,
      '[role="rowheader"][data-field-id="city"][data-pivot-kind="member"]',
    ).filter((header) => header.textContent === 'A');
    expect(
      cityA.map((header) => header.getAttribute('aria-label')).sort(),
    ).toEqual([
      'Region: A / Kota: A (tingkat 2)',
      'Region: B / Kota: A (tingkat 2)',
    ]);

    const cityASubtotals = queryAll(
      container,
      '[role="rowheader"][data-field-id="city"][data-pivot-kind="subtotal"]',
    )
      .filter((header) => header.textContent === 'A')
      .map((header) => header.getAttribute('aria-label'));
    expect(cityASubtotals.sort()).toEqual([
      'Region: A / Kota: A (subtotal, tingkat 2)',
      'Region: B / Kota: A (subtotal, tingkat 2)',
    ]);

    const cityC = queryAll(
      container,
      '[role="rowheader"][data-field-id="city"][data-pivot-kind="member"]',
    ).find((header) => header.textContent === 'C');
    expect(cityC?.getAttribute('aria-label')).toBe(
      'Region: (kosong) / Kota: C (tingkat 2)',
    );

    const column2024 = queryAll(
      container,
      '[role="columnheader"][data-field-id="year"][data-pivot-kind="member"]',
    ).find((header) => header.textContent === '2024');
    expect(column2024?.getAttribute('aria-label')).toBe(
      'Tahun: 2024 (tingkat 1)',
    );

    expect(await seriousViolations(container)).toEqual([]);

    root.focus();
    press(root, 'Enter');
    click(expandableHeader(view, 'row', ['A']));
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('tidak memasang aria-sort meskipun field memiliki sortOrder', () => {
    const fields: readonly PivotField<Sale>[] = SALE_FIELDS.map((field) => {
      if (field.id === 'region')
        return { ...field, sortOrder: 'desc' as const };
      if (field.id === 'year') return { ...field, sortOrder: 'asc' as const };
      return field;
    });
    const { container, view } = mount(saleCube(fields));
    // sortOrder mengurutkan member field di dalam poros (bukan sorting kolom
    // data interaktif), jadi aria-sort tidak dipasang sama sekali.
    expect(queryAll(container, '[aria-sort]').length).toBe(0);
    expect(view.element.getAttribute('aria-sort')).toBeNull();
    const regionHeaders = queryAll(
      container,
      '[role="rowheader"][data-field-id="region"][data-pivot-kind="member"]',
    );
    expect(regionHeaders[0]?.textContent).toBe('B');
    const yearHeaders = queryAll(
      container,
      '[role="columnheader"][data-field-id="year"][data-pivot-kind="member"]',
    );
    expect(yearHeaders[0]?.textContent).toBe('2024');
  });
});
