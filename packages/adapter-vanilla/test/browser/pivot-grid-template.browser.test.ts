import axe from 'axe-core';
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
import {
  createVanillaPivotGrid,
  type VanillaPivotGridOptions,
} from '../../src/index.js';

/**
 * Test browser passthrough `cellTemplate` (fungsi `TemplateRenderer`) lewat
 * opsi/factory vanilla PivotGrid: render, update konteks tanpa mount ulang,
 * ganti template (dispose lama), destroy, `cancel()`, dan aksesibilitas.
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

function baseOptions(
  overrides: Partial<VanillaPivotGridOptions<Sale>> = {},
): VanillaPivotGridOptions<Sale> {
  return {
    dataSource: SALES,
    fields: FIELDS,
    showGrandTotals: 'none',
    showSubtotals: false,
    ...overrides,
  };
}

const hosts: HTMLElement[] = [];
const grids: { destroy(): void }[] = [];

function mount(options: VanillaPivotGridOptions<Sale>): {
  host: HTMLElement;
  grid: ReturnType<typeof createVanillaPivotGrid<Sale>>;
} {
  const host = document.createElement('div');
  host.style.width = '800px';
  host.style.height = '400px';
  document.body.append(host);
  const grid = createVanillaPivotGrid<Sale>(host, options);
  hosts.push(host);
  grids.push(grid);
  return { host, grid };
}

afterEach(() => {
  for (const grid of grids.splice(0)) grid.destroy();
  for (const host of hosts.splice(0)) host.remove();
  document.body.replaceChildren();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

function dataCells(host: HTMLElement): HTMLElement[] {
  return [
    ...host.querySelectorAll<HTMLElement>('.sui-pivot__body [role="gridcell"]'),
  ];
}

function cellTexts(host: HTMLElement): string[] {
  return dataCells(host).map((cell) => cell.textContent ?? '');
}

function gridOf(host: HTMLElement): HTMLElement {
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

describe('vanilla PivotGrid — passthrough cellTemplate', () => {
  it('menerima fungsi cellTemplate lewat opsi, merender, dan memberi konteks lengkap', () => {
    const recorded: PivotCellTemplateContext<readonly Sale[]>[] = [];
    const template: TemplateRenderer = (container, context) => {
      const cellContext = context as PivotCellTemplateContext<readonly Sale[]>;
      recorded.push(cellContext);
      container.textContent = `vanilla:${String(cellContext.value)}`;
      return {
        update: () => undefined,
        dispose: () => undefined,
      };
    };
    const { host } = mount(baseOptions({ cellTemplate: template }));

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
    expect(cellTexts(host)).toEqual(
      expect.arrayContaining([
        'vanilla:15',
        'vanilla:20',
        'vanilla:30',
        'vanilla:null',
      ]),
    );
    expect(rowHeaderTexts(host)).toEqual(expect.arrayContaining(['A', 'B']));
  });

  it('update opsi dataSource memanggil handle.update tanpa mount ulang template', () => {
    const recorded = recordingTemplate('tpl');
    const { host, grid } = mount(
      baseOptions({ cellTemplate: recorded.template }),
    );

    const gridElement = gridOf(host);
    const cellsBefore = dataCells(host);
    expect(recorded.mounts).toHaveLength(4);
    expect(recorded.updates).toHaveLength(0);
    expect(recorded.disposes).toHaveLength(0);

    grid.update({ dataSource: SALES_UPDATED });

    expect(gridOf(host)).toBe(gridElement);
    expect(dataCells(host)).toEqual(cellsBefore);
    expect(recorded.mounts).toHaveLength(4);
    expect(recorded.updates.length).toBeGreaterThan(0);
    expect(recorded.disposes).toHaveLength(0);
    expect(cellTexts(host)).toEqual(
      expect.arrayContaining(['tpl:200', 'tpl:20', 'tpl:30', 'tpl:null']),
    );
  });

  it('update opsi cellTemplate meng-dispose renderer lama lalu undefined mengembalikan teks default', () => {
    const first = recordingTemplate('first');
    const second = recordingTemplate('second');
    const { host, grid } = mount(baseOptions({ cellTemplate: first.template }));
    expect(first.mounts).toHaveLength(4);
    expect(cellTexts(host)).toEqual(
      expect.arrayContaining([
        'first:15',
        'first:20',
        'first:30',
        'first:null',
      ]),
    );

    grid.update({ cellTemplate: second.template });
    expect(first.disposes).toHaveLength(4);
    expect(second.mounts).toHaveLength(4);
    expect(cellTexts(host)).toEqual(
      expect.arrayContaining([
        'second:15',
        'second:20',
        'second:30',
        'second:null',
      ]),
    );

    grid.update({ cellTemplate: undefined });
    expect(second.disposes).toHaveLength(4);
    expect(cellTexts(host)).toEqual(['15', '20', '30', '']);
    expect(dataCells(host).every((cell) => cell.children.length === 0)).toBe(
      true,
    );
  });

  it('destroy memanggil dispose setiap handle template yang masih hidup', () => {
    const recorded = recordingTemplate('tpl');
    const { grid } = mount(baseOptions({ cellTemplate: recorded.template }));
    expect(recorded.mounts).toHaveLength(4);
    expect(recorded.disposes).toHaveLength(0);

    grid.destroy();
    expect(recorded.disposes).toHaveLength(4);
    expect(
      recorded.disposes.every((container) => container.childElementCount === 0),
    ).toBe(true);
    expect(() => {
      grid.destroy();
    }).not.toThrow();
    expect(recorded.disposes).toHaveLength(4);
  });

  it('onCellClick dan cancel() tetap berfungsi saat sel dirender template', () => {
    const recorded = recordingTemplate('tpl');
    const clicked = vi.fn((event: PivotCellClickEvent<Sale>) => {
      expect(() => {
        event.cancel();
      }).not.toThrow();
    });
    const { host } = mount(
      baseOptions({
        cellTemplate: recorded.template,
        onCellClick: clicked,
      }),
    );

    const cell = dataCells(host).find(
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
  });

  it('tidak ada pelanggaran axe critical/serious dengan cellTemplate', async () => {
    const recorded = recordingTemplate('tpl');
    const { host } = mount(
      baseOptions({
        cellTemplate: recorded.template,
        showGrandTotals: 'both',
        fieldChooser: { enabled: true },
      }),
    );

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
