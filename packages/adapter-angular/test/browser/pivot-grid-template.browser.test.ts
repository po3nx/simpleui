import '@angular/compiler';
import axe from 'axe-core';
import {
  ApplicationRef,
  createComponent,
  provideZonelessChangeDetection,
  type ComponentRef,
} from '@angular/core';
import { createApplication } from '@angular/platform-browser';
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
import { PivotGridComponent } from '../../src/index.js';

/**
 * Test browser passthrough `cellTemplate` (fungsi `TemplateRenderer`) lewat
 * input Angular PivotGridComponent: render, update konteks tanpa mount ulang,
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

interface Inputs {
  dataSource?: unknown;
  fields?: unknown;
  showGrandTotals?: unknown;
  showSubtotals?: unknown;
  fieldChooser?: unknown;
  cellTemplate?: unknown;
  onCellClick?: unknown;
}

function baseInputs(overrides: Inputs = {}): Inputs {
  return {
    dataSource: SALES,
    fields: FIELDS,
    showGrandTotals: 'none',
    showSubtotals: false,
    ...overrides,
  };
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

afterEach(() => {
  for (const harness of harnesses.splice(0)) harness.destroy();
  document.body.replaceChildren();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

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

describe('Angular PivotGrid — passthrough cellTemplate', () => {
  it('meneruskan fungsi cellTemplate lewat input, merender, dan memberi konteks lengkap', async () => {
    const recorded: PivotCellTemplateContext<readonly Sale[]>[] = [];
    const template: TemplateRenderer = (container, context) => {
      const cellContext = context as PivotCellTemplateContext<readonly Sale[]>;
      recorded.push(cellContext);
      container.textContent = `angular:${String(cellContext.value)}`;
      return {
        update: () => undefined,
        dispose: () => undefined,
      };
    };
    const ui = await mount(baseInputs({ cellTemplate: template }));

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
    expect(cellTexts(ui.host)).toEqual(
      expect.arrayContaining([
        'angular:15',
        'angular:20',
        'angular:30',
        'angular:null',
      ]),
    );
    expect(rowHeaderTexts(ui.host)).toEqual(expect.arrayContaining(['A', 'B']));

    ui.destroy();
  });

  it('update input dataSource memanggil handle.update tanpa mount ulang template', async () => {
    const recorded = recordingTemplate('tpl');
    const ui = await mount(baseInputs({ cellTemplate: recorded.template }));

    const grid = gridOf(ui.host);
    const cellsBefore = dataCells(ui.host);
    expect(recorded.mounts).toHaveLength(4);
    expect(recorded.updates).toHaveLength(0);
    expect(recorded.disposes).toHaveLength(0);

    ui.setInputs({ dataSource: SALES_UPDATED });

    expect(gridOf(ui.host)).toBe(grid);
    expect(dataCells(ui.host)).toEqual(cellsBefore);
    expect(recorded.mounts).toHaveLength(4);
    expect(recorded.updates.length).toBeGreaterThan(0);
    expect(recorded.disposes).toHaveLength(0);
    expect(cellTexts(ui.host)).toEqual(
      expect.arrayContaining(['tpl:200', 'tpl:20', 'tpl:30', 'tpl:null']),
    );

    ui.destroy();
    expect(recorded.disposes).toHaveLength(4);
  });

  it('mengganti input cellTemplate meng-dispose renderer lama lalu melepas kembali ke teks default', async () => {
    const first = recordingTemplate('first');
    const second = recordingTemplate('second');
    const ui = await mount(baseInputs({ cellTemplate: first.template }));
    expect(first.mounts).toHaveLength(4);
    expect(cellTexts(ui.host)).toEqual(
      expect.arrayContaining([
        'first:15',
        'first:20',
        'first:30',
        'first:null',
      ]),
    );

    ui.setInputs({ cellTemplate: second.template });
    expect(first.disposes).toHaveLength(4);
    expect(second.mounts).toHaveLength(4);
    expect(cellTexts(ui.host)).toEqual(
      expect.arrayContaining([
        'second:15',
        'second:20',
        'second:30',
        'second:null',
      ]),
    );

    ui.setInputs({ cellTemplate: undefined });
    expect(second.disposes).toHaveLength(4);
    expect(cellTexts(ui.host)).toEqual(['15', '20', '30', '']);
    expect(dataCells(ui.host).every((cell) => cell.children.length === 0)).toBe(
      true,
    );

    ui.destroy();
  });

  it('destroy memanggil dispose setiap handle template yang masih hidup', async () => {
    const recorded = recordingTemplate('tpl');
    const ui = await mount(baseInputs({ cellTemplate: recorded.template }));
    expect(recorded.mounts).toHaveLength(4);
    expect(recorded.disposes).toHaveLength(0);

    ui.destroy();
    expect(recorded.disposes).toHaveLength(4);
    expect(
      recorded.disposes.every((container) => container.childElementCount === 0),
    ).toBe(true);
  });

  it('onCellClick dan cancel() tetap berfungsi saat sel dirender template', async () => {
    const recorded = recordingTemplate('tpl');
    const clicked = vi.fn((event: PivotCellClickEvent<Sale>) => {
      expect(() => {
        event.cancel();
      }).not.toThrow();
    });
    const ui = await mount(
      baseInputs({
        cellTemplate: recorded.template,
        onCellClick: clicked,
      }),
    );

    const cell = dataCells(ui.host).find(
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

    ui.destroy();
  });

  it('tidak ada pelanggaran axe critical/serious dengan cellTemplate', async () => {
    const recorded = recordingTemplate('tpl');
    const ui = await mount(
      baseInputs({
        cellTemplate: recorded.template,
        showGrandTotals: 'both',
        fieldChooser: { enabled: true },
      }),
    );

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

    ui.destroy();
  });
});
