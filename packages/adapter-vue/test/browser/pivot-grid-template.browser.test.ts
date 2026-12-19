import axe from 'axe-core';
import {
  createApp,
  defineComponent,
  h,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  shallowRef,
  type App,
  type VNode,
} from 'vue';
import type { TemplateContext, TemplateRenderer } from '@simpleuijs/core';
import {
  type PivotCellTemplateContext,
  type PivotField,
} from '@simpleuijs/pivotgrid';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Urutan penting: token tema dulu, lalu stylesheet renderer.
import '../../../theme/src/tokens.css';
import '../../../pivotgrid/src/styles/pivot-grid.css';
import { PivotGrid, type VuePivotGridProps } from '../../src/index.js';

/**
 * Test browser slot `#cell` PivotGrid adapter Vue (template bridge bagian 2):
 * konteks slot, precedence prop `cellTemplate`, reaktivitas slot, lifecycle
 * VNode (dispose/unmount), keamanan teks, integrasi header + windowing, dan
 * aksesibilitas.
 */

interface Sale {
  readonly region: string;
  readonly year: string;
  readonly amount: number;
}

type Props = VuePivotGridProps<Sale>;
type CellSlot = (context: PivotCellTemplateContext<readonly Sale[]>) => VNode;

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

const BIG_ROWS: readonly Sale[] = Array.from({ length: 120 }, (_, index) => ({
  region: `R${String(index).padStart(3, '0')}`,
  year: '2024',
  amount: index + 1,
}));

function baseProps(overrides: Partial<Props> = {}): Props {
  return {
    dataSource: SALES,
    fields: FIELDS,
    showGrandTotals: 'none',
    showSubtotals: false,
    ...overrides,
  };
}

interface Mounted {
  readonly container: HTMLElement;
  next(): Promise<void>;
  unmount(): Promise<void>;
}

const mounted: Mounted[] = [];

function mount(
  build: () => VNode,
  size: { width?: string; height?: string; constrain?: boolean } = {},
): Mounted {
  const container = document.createElement('div');
  const width = size.width ?? '800px';
  const height = size.height ?? '400px';
  container.style.width = width;
  container.style.height = height;
  if (size.constrain) {
    container.style.setProperty('--sui-pivot-height', height);
    container.style.setProperty('--sui-pivot-width', width);
  }
  document.body.append(container);
  const app: App = createApp(
    defineComponent({
      setup() {
        return build;
      },
    }),
  );
  app.mount(container);
  let active = true;
  const harness: Mounted = {
    container,
    async next() {
      await nextTick();
    },
    async unmount() {
      if (!active) return;
      active = false;
      app.unmount();
      container.remove();
    },
  };
  mounted.push(harness);
  return harness;
}

afterEach(async () => {
  for (const harness of mounted.splice(0)) await harness.unmount();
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

function probeFactory(): {
  component: ReturnType<typeof defineComponent>;
  mounted: string[];
  unmounted: string[];
} {
  const mountedLabels: string[] = [];
  const unmountedLabels: string[] = [];
  const component = defineComponent({
    props: { label: { type: String, required: true } },
    setup(props) {
      onMounted(() => {
        mountedLabels.push(props.label);
      });
      onUnmounted(() => {
        unmountedLabels.push(props.label);
      });
      return () => h('span', { class: 'slot-probe' }, props.label);
    },
  });
  return { component, mounted: mountedLabels, unmounted: unmountedLabels };
}

function settle(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        resolve();
      });
    });
  });
}

describe('Vue PivotGrid — slot #cell', () => {
  it('merender konten kustom dengan konteks PivotGrid yang benar', async () => {
    const recorded: PivotCellTemplateContext<readonly Sale[]>[] = [];
    const slot: CellSlot = (context) => {
      recorded.push(context);
      return h(
        'span',
        { class: 'slot-cell' },
        `S:${String(context.value)}|${context.rowPath.join('/')}|${context.columnPath.join('/')}|${context.measure ?? ''}|${String(context.index)}|${String(context.data.length)}`,
      );
    };
    const ui = mount(() => h(PivotGrid, baseProps(), { cell: slot }));
    await ui.next();

    const sample = recorded.find(
      (context) =>
        context.rowPath.join('/') === 'A' &&
        context.columnPath.join('/') === '2024',
    );
    expect(sample).toBeDefined();
    expect(sample?.value).toBe(15);
    expect(sample?.data).toEqual(SALES.filter((row) => row.region === 'A'));
    expect(sample?.row).toBe(sample?.data);
    expect(sample?.measure).toBe('amount');
    expect(sample?.column).toEqual({ field: 'amount', caption: 'Nilai' });
    expect(sample?.index).toBe(0);

    expect(cellTexts(ui.container)).toEqual(
      expect.arrayContaining(['S:15|A|2024|amount|0|3']),
    );
    const cell = dataCells(ui.container).find((element) =>
      element.textContent?.includes('S:15|A|2024|amount|0|3'),
    );
    expect(cell?.querySelector('.slot-cell')?.textContent).toBe(
      'S:15|A|2024|amount|0|3',
    );
    // Header tetap dirender oleh grid, bukan oleh slot.
    expect(rowHeaderTexts(ui.container)).toEqual(
      expect.arrayContaining(['A', 'B']),
    );
    const columnHeaders = [
      ...ui.container.querySelectorAll<HTMLElement>('[role="columnheader"]'),
    ].map((element) => element.textContent ?? '');
    expect(columnHeaders.some((text) => text.includes('2024'))).toBe(true);

    await ui.unmount();
  });

  it('prop cellTemplate eksplisit menang atas slot dan slot dipakai lagi saat prop dilepas', async () => {
    const explicit = recordingTemplate('explicit');
    const slot = vi.fn<CellSlot>((context) =>
      h('span', { class: 'slot-cell' }, `slot:${String(context.value)}`),
    );
    const current = shallowRef<Props>(
      baseProps({ cellTemplate: explicit.template }),
    );
    const ui = mount(() => h(PivotGrid, current.value, { cell: slot }));
    await ui.next();

    expect(slot).not.toHaveBeenCalled();
    expect(explicit.mounts).toHaveLength(4);
    expect(cellTexts(ui.container)).toEqual(
      expect.arrayContaining(['explicit:15', 'explicit:20', 'explicit:30']),
    );
    expect(
      ui.container.querySelectorAll('.sui-pivot__body .slot-cell'),
    ).toHaveLength(0);

    // Prop dilepas: slot mengambil alih, handle template eksplisit di-dispose.
    current.value = baseProps();
    await ui.next();
    expect(explicit.disposes).toHaveLength(4);
    expect(slot).toHaveBeenCalled();
    expect(dataCells(ui.container)).toHaveLength(4);
    expect(
      dataCells(ui.container).every(
        (cell) => cell.querySelector('.slot-cell') !== null,
      ),
    ).toBe(true);
    expect(cellTexts(ui.container)).toEqual(
      expect.arrayContaining(['slot:15', 'slot:20', 'slot:30', 'slot:null']),
    );
    expect(
      ui.container.querySelectorAll('.sui-pivot__body .slot-cell'),
    ).toHaveLength(4);

    // Prop eksplisit kembali: menang lagi dan mount baru.
    current.value = baseProps({ cellTemplate: explicit.template });
    await ui.next();
    expect(explicit.mounts).toHaveLength(8);
    expect(
      dataCells(ui.container).every(
        (cell) => cell.querySelector('.slot-cell') === null,
      ),
    ).toBe(true);
    expect(cellTexts(ui.container)).toEqual(
      expect.arrayContaining(['explicit:15', 'explicit:20', 'explicit:30']),
    );

    await ui.unmount();
  });

  it('perubahan fungsi slot meng-update konten tanpa re-mount grid', async () => {
    const variant = ref<'a' | 'b'>('a');
    const slotA: CellSlot = (context) =>
      h('span', { class: 'slot-a' }, `A:${String(context.value)}`);
    const slotB: CellSlot = (context) =>
      h('span', { class: 'slot-b' }, `B:${String(context.value)}`);
    const ui = mount(() =>
      h(PivotGrid, baseProps(), {
        cell: variant.value === 'a' ? slotA : slotB,
      }),
    );
    await ui.next();

    const grid = gridOf(ui.container);
    const cellsBefore = dataCells(ui.container);
    expect(cellsBefore).toHaveLength(4);
    expect(
      cellsBefore.every((cell) => cell.querySelector('.slot-a') !== null),
    ).toBe(true);

    variant.value = 'b';
    await ui.next();

    expect(gridOf(ui.container)).toBe(grid);
    const cellsAfter = dataCells(ui.container);
    expect(cellsAfter).toEqual(cellsBefore);
    expect(
      cellsAfter.every((cell) => cell.querySelector('.slot-b') !== null),
    ).toBe(true);
    expect(
      cellsAfter.every((cell) => cell.querySelector('.slot-a') === null),
    ).toBe(true);
    expect(cellTexts(ui.container)).toEqual(
      expect.arrayContaining(['B:15', 'B:20', 'B:30', 'B:null']),
    );

    await ui.unmount();
  });

  it('state reaktif yang dibaca slot meng-update konten tanpa render ulang grid', async () => {
    const prefix = ref('satu');
    const slot: CellSlot = (context) =>
      h(
        'span',
        { class: 'slot-reactive' },
        `${prefix.value}:${String(context.value)}`,
      );
    const ui = mount(() => h(PivotGrid, baseProps(), { cell: slot }));
    await ui.next();

    const grid = gridOf(ui.container);
    const cellsBefore = dataCells(ui.container);
    expect(cellTexts(ui.container)).toEqual(
      expect.arrayContaining(['satu:15', 'satu:20', 'satu:30', 'satu:null']),
    );

    prefix.value = 'dua';
    await ui.next();

    expect(gridOf(ui.container)).toBe(grid);
    expect(dataCells(ui.container)).toEqual(cellsBefore);
    expect(cellTexts(ui.container)).toEqual(
      expect.arrayContaining(['dua:15', 'dua:20', 'dua:30', 'dua:null']),
    );

    await ui.unmount();
  });

  it('update dataSource memakai handle.update (bukan mount ulang) dan unmount membersihkan VNode', async () => {
    const probe = probeFactory();
    const slot: CellSlot = (context) =>
      h(probe.component, { label: `P:${String(context.value)}` });
    const current = shallowRef<Props>(baseProps());
    const ui = mount(() => h(PivotGrid, current.value, { cell: slot }));
    await ui.next();

    expect(probe.mounted).toHaveLength(4);
    expect(probe.unmounted).toHaveLength(0);
    const grid = gridOf(ui.container);
    const cellsBefore = dataCells(ui.container);
    expect(cellTexts(ui.container)).toEqual(
      expect.arrayContaining(['P:15', 'P:20', 'P:30', 'P:null']),
    );

    current.value = baseProps({ dataSource: SALES_UPDATED });
    await ui.next();

    expect(gridOf(ui.container)).toBe(grid);
    // Template yang sama + kunci sel sama memakai update, jadi komponen slot
    // tidak di-mount ulang.
    expect(probe.mounted).toHaveLength(4);
    expect(probe.unmounted).toHaveLength(0);
    expect(dataCells(ui.container)).toEqual(cellsBefore);
    expect(cellTexts(ui.container)).toEqual(
      expect.arrayContaining(['P:200', 'P:20', 'P:30', 'P:null']),
    );

    await ui.unmount();
    expect(probe.unmounted).toHaveLength(4);
  });

  it('melepas slot membersihkan VNode dan mengembalikan sel ke teks default', async () => {
    const probe = probeFactory();
    const useSlot = ref(true);
    const slot: CellSlot = (context) =>
      h(probe.component, { label: `P:${String(context.value)}` });
    const ui = mount(() =>
      h(PivotGrid, baseProps(), useSlot.value ? { cell: slot } : undefined),
    );
    await ui.next();

    expect(probe.mounted).toHaveLength(4);
    expect(dataCells(ui.container)).toHaveLength(4);
    const grid = gridOf(ui.container);

    useSlot.value = false;
    await ui.next();

    expect(gridOf(ui.container)).toBe(grid);
    expect(probe.unmounted).toHaveLength(4);
    expect(
      ui.container.querySelectorAll('.sui-pivot__body .slot-probe'),
    ).toHaveLength(0);
    expect(cellTexts(ui.container)).toEqual(['15', '20', '30', '']);

    await ui.unmount();
  });

  it('data bermarkup tetap teks aman di dalam slot', async () => {
    const region = '<b>jahat</b><img src=x onerror="window.__xss=1">';
    const rows: readonly Sale[] = [{ region, year: '2024', amount: 7 }];
    const slot: CellSlot = (context) =>
      h(
        'span',
        { class: 'slot-cell' },
        `${context.rowPath.join('/')}:${String(context.value)}`,
      );
    const ui = mount(() =>
      h(PivotGrid, baseProps({ dataSource: rows, expandAll: true }), {
        cell: slot,
      }),
    );
    await ui.next();

    expect(cellTexts(ui.container)).toEqual([`${region}:7`]);
    expect(ui.container.querySelector('b')).toBeNull();
    expect(ui.container.querySelector('img')).toBeNull();
    expect(
      (window as unknown as { readonly __xss?: unknown }).__xss,
    ).toBeUndefined();

    await ui.unmount();
  });

  it('slot tetap terintegrasi dengan header dan windowing grid', async () => {
    const probe = probeFactory();
    const slot: CellSlot = (context) =>
      h(probe.component, {
        label: `${context.rowPath.join('/')}|${context.columnPath.join('/')}`,
      });
    const ui = mount(
      () =>
        h(
          PivotGrid,
          baseProps({
            dataSource: BIG_ROWS,
            expandAll: true,
          }),
          { cell: slot },
        ),
      { width: '360px', height: '160px', constrain: true },
    );
    await ui.next();
    await settle();

    const grid = gridOf(ui.container);
    const initialCells = dataCells(ui.container);
    expect(initialCells.length).toBeGreaterThan(0);
    expect(initialCells.length).toBeLessThan(BIG_ROWS.length);
    const initialByLabel = new Map(
      initialCells.map((cell) => [cell.textContent ?? '', cell]),
    );
    const initialLabels = new Set(initialByLabel.keys());
    expect(probe.mounted.length).toBe(initialCells.length);
    // Header kolom tetap dirender.
    const columnHeaders = [
      ...ui.container.querySelectorAll<HTMLElement>('[role="columnheader"]'),
    ].map((element) => element.textContent ?? '');
    expect(columnHeaders.some((text) => text.includes('2024'))).toBe(true);

    probe.mounted.length = 0;
    probe.unmounted.length = 0;
    grid.scrollTop = 160;
    grid.dispatchEvent(new Event('scroll'));
    await settle();
    await ui.next();

    const afterCells = dataCells(ui.container);
    expect(afterCells.length).toBeGreaterThan(0);
    expect(probe.unmounted.length).toBeGreaterThan(0);
    expect(probe.mounted.length).toBeGreaterThan(0);
    const afterLabels = new Set(
      afterCells.map((cell) => cell.textContent ?? ''),
    );
    for (const label of probe.unmounted) {
      expect(afterLabels.has(label)).toBe(false);
    }
    for (const label of probe.mounted) {
      expect(initialLabels.has(label)).toBe(false);
    }
    const overlapping = [...initialLabels].filter((label) =>
      afterLabels.has(label),
    );
    expect(overlapping.length).toBeGreaterThan(0);
    for (const label of overlapping) {
      expect(afterCells.find((cell) => cell.textContent === label)).toBe(
        initialByLabel.get(label),
      );
    }
    // Header kolom tetap ada setelah scroll.
    expect(
      [
        ...ui.container.querySelectorAll<HTMLElement>('[role="columnheader"]'),
      ].some((element) => (element.textContent ?? '').includes('2024')),
    ).toBe(true);
    // Jumlah handle aktif = sel yang dirender sekarang (tidak ada bocor).
    expect(
      initialLabels.size + probe.mounted.length - probe.unmounted.length,
    ).toBe(afterCells.length);

    await ui.unmount();
  });

  it('tidak ada pelanggaran axe critical/serious', async () => {
    const slot: CellSlot = (context) =>
      h('span', { class: 'slot-cell' }, String(context.value));
    const ui = mount(() =>
      h(
        PivotGrid,
        baseProps({
          showGrandTotals: 'both',
          fieldChooser: { enabled: true },
        }),
        { cell: slot },
      ),
    );
    await ui.next();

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
