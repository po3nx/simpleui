import axe from 'axe-core';
import { act, createElement, type ComponentType } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { TemplateContext, TemplateRenderer } from '@simpleuijs/core';
import {
  type PivotCellClickEvent,
  type PivotCellTemplateContext,
  type PivotField,
} from '@simpleuijs/pivotgrid';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Urutan penting: token tema dulu, lalu stylesheet renderer.
import '../../../theme/src/tokens.css';
import '../../../pivotgrid/src/styles/pivot-grid.css';
import { PivotGrid, type PivotGridProps } from '../../src/index.js';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Test browser passthrough `cellTemplate` (fungsi `TemplateRenderer`) lewat
 * props React PivotGrid: render, update konteks tanpa mount ulang, ganti
 * template (dispose lama), unmount, `cancel()`, dan aksesibilitas.
 */

interface Sale {
  readonly region: string;
  readonly year: string;
  readonly amount: number;
}

const SALES: readonly Sale[] = [
  { region: 'A', year: '2024', amount: 10 },
  { region: 'A', year: '2024', amount: 5 },
  { region: 'A', year: '2025', amount: 20 },
  { region: 'B', year: '2024', amount: 30 },
];

const SALES_UPDATED: readonly Sale[] = SALES.map((row) =>
  row.region === 'A' && row.year === '2024' ? { ...row, amount: 100 } : row,
);

const FIELDS: readonly PivotField<Sale>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];

function baseProps(
  overrides: Partial<PivotGridProps<Sale>> = {},
): PivotGridProps<Sale> {
  return {
    dataSource: SALES,
    fields: FIELDS,
    showGrandTotals: 'none',
    showSubtotals: false,
    ...overrides,
  };
}

const PivotGridComponent = PivotGrid as ComponentType<PivotGridProps<Sale>>;

interface Harness {
  readonly container: HTMLElement;
  renderWith(next: PivotGridProps<Sale>): Promise<void>;
  mount(): Promise<void>;
  unmount(): Promise<void>;
}

const harnesses: Harness[] = [];

function render(props: PivotGridProps<Sale>): Harness {
  const container = document.createElement('div');
  container.style.width = '800px';
  container.style.height = '400px';
  document.body.append(container);
  let active: Root | undefined = createRoot(container);

  const renderWith = async (next: PivotGridProps<Sale>): Promise<void> => {
    await act(async () => {
      active?.render(createElement(PivotGridComponent, next));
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

afterEach(async () => {
  for (const harness of harnesses.splice(0)) await harness.unmount();
  document.body.replaceChildren();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

function gridOf(container: HTMLElement): HTMLElement {
  const grid = container.querySelector<HTMLElement>('[role="grid"]');
  if (!grid) throw new Error('Grid tidak ditemukan.');
  return grid;
}

function dataCells(container: HTMLElement): HTMLElement[] {
  return [
    ...container.querySelectorAll<HTMLElement>(
      '.sui-pivot__body [role="gridcell"]',
    ),
  ];
}

function cellTexts(container: HTMLElement): string[] {
  return dataCells(container).map((cell) => cell.textContent ?? '');
}

function rowHeaderTexts(container: HTMLElement): string[] {
  return [
    ...container.querySelectorAll<HTMLElement>(
      '.sui-pivot__body [role="rowheader"]',
    ),
  ].map((element) => element.textContent ?? '');
}

function click(target: HTMLElement): void {
  target.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true }),
  );
}

interface RecordedTemplate {
  readonly template: TemplateRenderer;
  readonly mounts: {
    container: HTMLElement;
    context: TemplateContext<unknown>;
  }[];
  readonly updates: {
    container: HTMLElement;
    context: TemplateContext<unknown>;
  }[];
  readonly disposes: HTMLElement[];
}

function recordingTemplate(prefix: string): RecordedTemplate {
  const mounts: RecordedTemplate['mounts'] = [];
  const updates: RecordedTemplate['updates'] = [];
  const disposes: HTMLElement[] = [];
  const template: TemplateRenderer = (container, context) => {
    mounts.push({ container, context });
    container.textContent = `${prefix}:${String(context.value)}`;
    return {
      update(next) {
        updates.push({ container, context: next });
        container.textContent = `${prefix}:${String(next.value)}`;
      },
      dispose() {
        disposes.push(container);
        container.replaceChildren();
      },
    };
  };
  return { template, mounts, updates, disposes };
}

describe('React PivotGrid — passthrough cellTemplate', () => {
  it('meneruskan fungsi cellTemplate lewat props, merender, dan memberi konteks lengkap', async () => {
    const recorded: PivotCellTemplateContext<readonly Sale[]>[] = [];
    const template: TemplateRenderer = (container, context) => {
      const cellContext = context as PivotCellTemplateContext<readonly Sale[]>;
      recorded.push(cellContext);
      container.textContent = `react:${String(cellContext.value)}`;
      return {
        update: () => undefined,
        dispose: () => undefined,
      };
    };
    const ui = render(baseProps({ cellTemplate: template }));
    await ui.mount();

    expect(recorded).toHaveLength(4);
    const sample = recorded.find(
      (context) =>
        context.rowPath.join('/') === 'A' &&
        context.columnPath.join('/') === '2024',
    );
    expect(sample).toBeDefined();
    expect(sample?.value).toBe(15);
    expect(sample?.measure).toBe('amount');
    expect(sample?.column).toEqual({ field: 'amount', caption: 'Nilai' });
    expect(sample?.row).toBe(sample?.data);
    expect(sample?.index).toBe(0);
    expect(cellTexts(ui.container)).toEqual(
      expect.arrayContaining([
        'react:15',
        'react:20',
        'react:30',
        'react:null',
      ]),
    );
    expect(rowHeaderTexts(ui.container)).toEqual(
      expect.arrayContaining(['A', 'B']),
    );

    await ui.unmount();
  });

  it('update props dataSource memanggil handle.update tanpa mount ulang template', async () => {
    const recorded = recordingTemplate('tpl');
    const ui = render(baseProps({ cellTemplate: recorded.template }));
    await ui.mount();

    const grid = gridOf(ui.container);
    const cellsBefore = dataCells(ui.container);
    expect(recorded.mounts).toHaveLength(4);
    expect(recorded.updates).toHaveLength(0);
    expect(recorded.disposes).toHaveLength(0);

    await ui.renderWith(
      baseProps({ dataSource: SALES_UPDATED, cellTemplate: recorded.template }),
    );

    expect(gridOf(ui.container)).toBe(grid);
    expect(dataCells(ui.container)).toEqual(cellsBefore);
    expect(recorded.mounts).toHaveLength(4);
    expect(recorded.updates.length).toBeGreaterThan(0);
    expect(recorded.disposes).toHaveLength(0);
    expect(cellTexts(ui.container)).toEqual(
      expect.arrayContaining(['tpl:200', 'tpl:20', 'tpl:30', 'tpl:null']),
    );

    await ui.unmount();
    expect(recorded.disposes).toHaveLength(4);
  });

  it('mengganti cellTemplate meng-dispose renderer lama lalu melepas kembali ke teks default', async () => {
    const first = recordingTemplate('first');
    const second = recordingTemplate('second');
    const ui = render(baseProps({ cellTemplate: first.template }));
    await ui.mount();
    expect(first.mounts).toHaveLength(4);
    expect(cellTexts(ui.container)).toEqual(
      expect.arrayContaining([
        'first:15',
        'first:20',
        'first:30',
        'first:null',
      ]),
    );

    await ui.renderWith(baseProps({ cellTemplate: second.template }));
    expect(first.disposes).toHaveLength(4);
    expect(second.mounts).toHaveLength(4);
    expect(cellTexts(ui.container)).toEqual(
      expect.arrayContaining([
        'second:15',
        'second:20',
        'second:30',
        'second:null',
      ]),
    );

    await ui.renderWith(baseProps());
    expect(second.disposes).toHaveLength(4);
    expect(cellTexts(ui.container)).toEqual(['15', '20', '30', '']);
    expect(
      dataCells(ui.container).every((cell) => cell.children.length === 0),
    ).toBe(true);

    await ui.unmount();
  });

  it('unmount memanggil dispose setiap handle template yang masih hidup', async () => {
    const recorded = recordingTemplate('tpl');
    const ui = render(baseProps({ cellTemplate: recorded.template }));
    await ui.mount();
    expect(recorded.mounts).toHaveLength(4);
    expect(recorded.disposes).toHaveLength(0);

    await ui.unmount();
    expect(recorded.disposes).toHaveLength(4);
    expect(
      recorded.disposes.every((container) => container.childElementCount === 0),
    ).toBe(true);
    expect(ui.container.childElementCount).toBe(0);
  });

  it('onCellClick dan cancel() tetap berfungsi saat sel dirender template', async () => {
    const recorded = recordingTemplate('tpl');
    const clicked = vi.fn((event: PivotCellClickEvent<Sale>) => {
      expect(() => {
        event.cancel();
      }).not.toThrow();
    });
    const ui = render(
      baseProps({
        cellTemplate: recorded.template,
        onCellClick: clicked,
      }),
    );
    await ui.mount();

    const cell = dataCells(ui.container).find(
      (element) => element.textContent === 'tpl:15',
    );
    if (!cell) throw new Error('Sel template tidak ditemukan.');
    click(cell);

    expect(clicked).toHaveBeenCalledTimes(1);
    expect(clicked.mock.calls[0]?.[0]).toMatchObject({
      rowPath: ['A'],
      columnPath: ['2024'],
      value: 15,
    });
    expect(
      ui.container.querySelector('.sui-pivot__body .slot-cell'),
    ).toBeNull();

    await ui.unmount();
  });

  it('tidak ada pelanggaran axe critical/serious dengan cellTemplate', async () => {
    const recorded = recordingTemplate('tpl');
    const ui = render(
      baseProps({
        cellTemplate: recorded.template,
        showGrandTotals: 'both',
        fieldChooser: { enabled: true },
      }),
    );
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
