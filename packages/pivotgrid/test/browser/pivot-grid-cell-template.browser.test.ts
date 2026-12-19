import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TemplateContext, TemplateRenderer } from '@simpleuijs/core';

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
 * Test browser `cellTemplate` renderer PivotGrid (template bridge bagian 1).
 * Fokus: kontrak konteks, keamanan DOM, keyed reuse + dispose saat window
 * bergeser/template diganti/destroy, isolasi error, urutan template sebelum
 * `onCellPrepared`, mode data/cube + nilai null, dan aksesibilitas.
 */

interface Sale {
  readonly region: string;
  readonly year: string;
  readonly amount: number;
}

const FIELDS: readonly PivotField<Sale>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];

const ROWS: readonly Sale[] = [
  { region: 'A', year: '2024', amount: 10 },
  { region: 'A', year: '2024', amount: 5 },
  { region: 'A', year: '2025', amount: 20 },
  { region: 'B', year: '2024', amount: 30 },
];

const BIG_FIELDS: readonly PivotField<Sale>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];

const BIG_ROWS: readonly Sale[] = Array.from({ length: 120 }, (_, index) => ({
  region: `R${String(index).padStart(3, '0')}`,
  year: '2024',
  amount: index + 1,
}));

const mounted: {
  readonly container: HTMLElement;
  readonly view: PivotGridView<Sale>;
}[] = [];

function makeContainer(): HTMLElement {
  const container = document.createElement('div');
  document.body.append(container);
  return container;
}

function mountData(
  options: Partial<Omit<PivotGridViewOptions<Sale>, 'container'>> = {},
): { container: HTMLElement; view: PivotGridView<Sale> } {
  const container = makeContainer();
  const view = createPivotGridView<Sale>({
    container,
    data: ROWS,
    fields: FIELDS,
    showGrandTotals: 'none',
    showSubtotals: false,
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
  cube: PivotCube<Sale>,
  options: Partial<Omit<PivotGridViewOptions<Sale>, 'container' | 'cube'>> = {},
): { container: HTMLElement; view: PivotGridView<Sale> } {
  const container = makeContainer();
  const view = createPivotGridView<Sale>({
    container,
    cube,
    showGrandTotals: 'none',
    showSubtotals: false,
    height: 800,
    width: 1600,
    rowHeight: 32,
    columnWidth: 120,
    ...options,
  });
  mounted.push({ container, view });
  return { container, view };
}

function queryCells(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('[role="gridcell"]')];
}

interface RecordedContext extends TemplateContext<unknown> {
  readonly rowPath: readonly string[];
  readonly columnPath: readonly string[];
  readonly measure: string | undefined;
}

function keyOf(context: TemplateContext<unknown>): string {
  const extended = context as RecordedContext;
  return `${extended.rowPath.join('/')}|${extended.columnPath.join('/')}`;
}

/** Renderer yang mencatat kontainer/konteks mount + handle-nya. */
function recordingTemplate(): {
  readonly template: TemplateRenderer;
  readonly mounts: { container: HTMLElement; context: RecordedContext }[];
  readonly updates: { context: RecordedContext }[];
  readonly disposes: { container: HTMLElement }[];
} {
  const mounts: { container: HTMLElement; context: RecordedContext }[] = [];
  const updates: { context: RecordedContext }[] = [];
  const disposes: { container: HTMLElement }[] = [];
  const template: TemplateRenderer = (container, context) => {
    const record = { container, context: context as RecordedContext };
    mounts.push(record);
    container.textContent = `tpl:${String(context.value)}`;
    return {
      update: (next) => {
        updates.push({ context: next as RecordedContext });
        container.textContent = `tpl:${String(next.value)}`;
      },
      dispose: () => {
        disposes.push({ container });
        container.replaceChildren();
      },
    };
  };
  return { template, mounts, updates, disposes };
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

async function settle(): Promise<void> {
  await nextFrame();
  await nextFrame();
}

afterEach(() => {
  for (const { container, view } of mounted.splice(0)) {
    view.destroy();
    container.remove();
  }
});

describe('PivotGrid cellTemplate — kontrak dasar', () => {
  it('tanpa cellTemplate sel data tetap teks default textContent', () => {
    const { view } = mountData();
    const cells = queryCells(view.element);
    expect(cells.map((cell) => cell.textContent)).toEqual([
      '15',
      '20',
      '30',
      '',
    ]);
    expect(cells.every((cell) => cell.children.length === 0)).toBe(true);
  });

  it('memanggil renderer per sel dengan konteks lengkap dan merender ke container sel', () => {
    const recorded = recordingTemplate();
    const { view } = mountData({ cellTemplate: recorded.template });
    const cells = queryCells(view.element);

    expect(recorded.mounts).toHaveLength(4);
    expect(cells).toHaveLength(4);
    for (const { container } of recorded.mounts) {
      expect(container.getAttribute('role')).toBe('gridcell');
      expect(cells).toContain(container);
    }

    const cellA = recorded.mounts.find(
      ({ context }) =>
        context.rowPath.join() === 'A' && context.columnPath.join() === '2024',
    );
    if (!cellA) throw new Error('Sel A/2024 tidak dipanggil template.');
    const context = cellA.context;
    expect(context.value).toBe(15);
    expect(context.data).toEqual(ROWS.filter((row) => row.region === 'A'));
    expect(context.row).toEqual(context.data);
    expect(context.row).toBe(context.data);
    expect(context.rowPath).toEqual(['A']);
    expect(context.columnPath).toEqual(['2024']);
    expect(context.measure).toBe('amount');
    expect(context.column).toEqual({ field: 'amount', caption: 'Nilai' });
    expect(context.index).toBe(
      Number(cellA.container.dataset['pivotRowIndex']),
    );
    expect(context.index).toBe(0);
    expect(cellA.container.textContent).toBe('tpl:15');
    expect(cellA.container.querySelector('.tpl-cell')).toBeNull();

    const emptyCell = recorded.mounts.find(
      ({ context }) =>
        context.rowPath.join() === 'B' && context.columnPath.join() === '2025',
    );
    if (!emptyCell) throw new Error('Sel B/2025 tidak dipanggil template.');
    expect(emptyCell.context.value).toBeNull();
    expect(emptyCell.context.data).toEqual(
      ROWS.filter((row) => row.region === 'B'),
    );
    expect(emptyCell.context.index).toBe(1);
    expect(emptyCell.container.textContent).toBe('tpl:null');
  });

  it('tidak memakai innerHTML: data bermarkup tetap teks aman', () => {
    const region = '<b>jahat</b><img src=x onerror="window.__xss=1">';
    const rows: readonly Sale[] = [{ region, year: '2024', amount: 7 }];
    const frames: {
      container: HTMLElement;
      context: TemplateContext<unknown>;
    }[] = [];
    const template: TemplateRenderer = (container, context) => {
      frames.push({ container, context });
      container.textContent = String(
        (context as unknown as { readonly rowPath: readonly string[] })
          .rowPath[0],
      );
      return { update: () => undefined, dispose: () => undefined };
    };
    const { view } = mountData({ data: rows, cellTemplate: template });
    const [frame] = frames;
    if (!frame) throw new Error('Template tidak dipanggil.');
    expect(frame.container.textContent).toBe(region);
    expect(frame.container.querySelector('b,img')).toBeNull();
    expect(
      (window as unknown as { readonly __xss?: unknown }).__xss,
    ).toBeUndefined();
    expect(queryCells(view.element)[0]?.textContent).toBe(region);
  });

  it('mode cube memakai rowData kosong dan tetap menerima nilai null', () => {
    const cube = buildPivotCube(ROWS, FIELDS);
    const recorded = recordingTemplate();
    const { view } = mountCube(cube, { cellTemplate: recorded.template });
    expect(recorded.mounts).toHaveLength(4);
    for (const { context } of recorded.mounts) {
      expect(context.data).toEqual([]);
      expect(context.row).toEqual([]);
      expect(context.measure).toBe('amount');
      expect(context.column).toEqual({ field: 'amount', caption: 'Nilai' });
    }
    const emptyCell = recorded.mounts.find(
      ({ context }) =>
        context.rowPath.join() === 'B' && context.columnPath.join() === '2025',
    );
    expect(emptyCell?.context.value).toBeNull();
    expect(emptyCell?.container.textContent).toBe('tpl:null');
    expect(queryCells(view.element)).toHaveLength(4);
  });
});

describe('PivotGrid cellTemplate — lifecycle dan windowing', () => {
  it('render ulang sel yang sama memanggil update, bukan mount ulang', () => {
    const recorded = recordingTemplate();
    const { view } = mountData({ cellTemplate: recorded.template });
    const beforeCells = queryCells(view.element);
    expect(recorded.mounts).toHaveLength(4);
    expect(recorded.updates).toHaveLength(0);
    expect(recorded.disposes).toHaveLength(0);

    view.option('rowHeaderWidth', 180);

    const afterCells = queryCells(view.element);
    expect(recorded.mounts).toHaveLength(4);
    expect(recorded.updates).toHaveLength(4);
    expect(recorded.disposes).toHaveLength(0);
    expect(afterCells).toHaveLength(beforeCells.length);
    afterCells.forEach((cell, index) => {
      expect(cell).toBe(beforeCells[index]);
    });
    expect(afterCells.map((cell) => cell.textContent)).toEqual([
      'tpl:15',
      'tpl:20',
      'tpl:30',
      'tpl:null',
    ]);
    expect(recorded.updates[0]?.context.rowPath).toEqual(['A']);

    view.refresh();
    expect(recorded.mounts).toHaveLength(4);
    expect(recorded.updates).toHaveLength(8);
    expect(recorded.disposes).toHaveLength(0);
  });

  it('scroll men-dispose sel yang keluar window, me-mount sel masuk, dan update sel yang bertahan', async () => {
    const mounts: string[] = [];
    const updates: string[] = [];
    const disposes: string[] = [];
    const template: TemplateRenderer = (container, context) => {
      let key = keyOf(context);
      mounts.push(key);
      container.textContent = key;
      return {
        update: (next) => {
          const nextKey = keyOf(next);
          updates.push(key);
          key = nextKey;
          container.textContent = key;
        },
        dispose: () => {
          disposes.push(key);
          container.replaceChildren();
        },
      };
    };
    const { view } = mountData({
      data: BIG_ROWS,
      fields: BIG_FIELDS,
      showGrandTotals: 'none',
      showSubtotals: false,
      height: 160,
      width: 360,
      rowHeight: 32,
      columnWidth: 100,
      cellTemplate: template,
    });

    const initialCells = queryCells(view.element);
    expect(initialCells.length).toBeGreaterThan(0);
    expect(initialCells.length).toBeLessThan(BIG_ROWS.length);
    const initialKeys = initialCells.map((cell) => cell.textContent ?? '');
    const initialKeySet = new Set(initialKeys);
    const initialCellByKey = new Map(
      initialCells.map((cell) => [cell.textContent ?? '', cell]),
    );
    mounts.length = 0;
    updates.length = 0;
    disposes.length = 0;

    view.element.scrollTop = 160;
    view.element.dispatchEvent(new Event('scroll'));
    await settle();

    const afterCells = queryCells(view.element);
    const afterKeys = afterCells.map((cell) => cell.textContent ?? '');
    const afterKeySet = new Set(afterKeys);
    expect(disposes.length).toBeGreaterThan(0);
    expect(mounts.length).toBeGreaterThan(0);
    expect(updates.length).toBeGreaterThan(0);
    // Sel yang keluar window di-dispose dan isinya dibersihkan.
    for (const key of disposes) expect(afterKeySet.has(key)).toBe(false);
    // Sel yang masuk window adalah kunci baru.
    for (const key of mounts) expect(initialKeySet.has(key)).toBe(false);
    // Sel yang bertahan di-update dan node DOM-nya dipakai ulang.
    const overlapping = [...initialKeySet].filter((key) =>
      afterKeySet.has(key),
    );
    expect(overlapping.length).toBeGreaterThan(0);
    for (const key of overlapping) {
      expect(updates).toContain(key);
      const afterCell = afterCells.find((cell) => cell.textContent === key);
      expect(afterCell).toBe(initialCellByKey.get(key));
    }
    // Tidak ada handle bocor: mount aktif = sel yang dirender sekarang.
    expect(initialKeys.length + mounts.length - disposes.length).toBe(
      afterCells.length,
    );
  });

  it('dispose saat template diganti, cellTemplate undefined, update, dan destroy', () => {
    const first = recordingTemplate();
    const second = recordingTemplate();
    const { view } = mountData({ cellTemplate: first.template });
    expect(first.mounts).toHaveLength(4);

    view.option('cellTemplate', second.template);
    expect(first.disposes).toHaveLength(4);
    expect(second.mounts).toHaveLength(4);
    expect(
      queryCells(view.element).every(
        (cell) =>
          cell.textContent === 'tpl:15' ||
          cell.textContent === 'tpl:20' ||
          cell.textContent === 'tpl:30' ||
          cell.textContent === 'tpl:null',
      ),
    ).toBe(true);

    view.option('cellTemplate', undefined);
    expect(second.disposes).toHaveLength(4);
    expect(queryCells(view.element).map((cell) => cell.textContent)).toEqual([
      '15',
      '20',
      '30',
      '',
    ]);
    expect(
      queryCells(view.element).every((cell) => cell.children.length === 0),
    ).toBe(true);

    view.update({ cellTemplate: first.template });
    expect(first.mounts).toHaveLength(8);
    expect(queryCells(view.element)[0]?.textContent).toBe('tpl:15');
    view.update({ cellTemplate: undefined });
    expect(first.disposes).toHaveLength(8);
    expect(queryCells(view.element).map((cell) => cell.textContent)).toEqual([
      '15',
      '20',
      '30',
      '',
    ]);

    view.option('cellTemplate', second.template);
    expect(second.mounts).toHaveLength(8);
    const secondContainer = second.mounts[7]?.container;
    view.destroy();
    view.destroy();
    expect(second.disposes).toHaveLength(8);
    expect(secondContainer?.textContent).toBe('');
  });
});

describe('PivotGrid cellTemplate — isolasi error, urutan, dan aksesibilitas', () => {
  it('error mount diisolasi: sel gagal jatuh ke teks default, sel lain tetap dirender', () => {
    const attempted: string[] = [];
    const prepared = vi.fn();
    const template: TemplateRenderer = (container, context) => {
      const key = keyOf(context);
      attempted.push(key);
      if (key === 'A|2024' || key === 'B|2025') {
        throw new Error('mount gagal');
      }
      container.textContent = `ok:${String(context.value)}`;
      return { update: () => undefined, dispose: () => undefined };
    };
    const { view } = mountData({
      cellTemplate: template,
      onCellPrepared: prepared,
    });
    const cells = queryCells(view.element);
    expect(() => queryCells(view.element)).not.toThrow();
    expect(cells).toHaveLength(4);
    expect(cells.map((cell) => cell.textContent)).toEqual([
      '15',
      'ok:20',
      'ok:30',
      '',
    ]);
    expect(attempted).toHaveLength(4);
    expect(prepared).toHaveBeenCalledTimes(4);
  });

  it('error update diisolasi: sel gagal kembali ke teks default dan render berikutnya pulih', () => {
    const disposed = vi.fn();
    let failUpdate = true;
    const template: TemplateRenderer = (container, context) => {
      container.textContent = `awal:${String(context.value)}`;
      return {
        update: (next) => {
          if (failUpdate && keyOf(next) === 'A|2025') {
            throw new Error('update gagal');
          }
          container.textContent = `update:${String(next.value)}`;
        },
        dispose: () => {
          disposed();
        },
      };
    };
    const { view } = mountData({ cellTemplate: template });
    expect(() => view.option('rowHeaderWidth', 180)).not.toThrow();
    expect(queryCells(view.element).map((cell) => cell.textContent)).toEqual([
      'update:15',
      '20',
      'update:30',
      'update:null',
    ]);
    expect(disposed).toHaveBeenCalledTimes(1);

    failUpdate = false;
    expect(() => view.refresh()).not.toThrow();
    expect(queryCells(view.element).map((cell) => cell.textContent)).toEqual([
      'update:15',
      'awal:20',
      'update:30',
      'update:null',
    ]);
  });

  it('error dispose diisolasi saat template diganti dan saat destroy', () => {
    const disposeOld = vi.fn(() => {
      throw new Error('dispose lama gagal');
    });
    const disposeNew = vi.fn(() => {
      throw new Error('dispose baru gagal');
    });
    const oldTemplate: TemplateRenderer = (container) => {
      container.textContent = 'lama';
      return { update: () => undefined, dispose: disposeOld };
    };
    const newTemplate: TemplateRenderer = (container) => {
      container.textContent = 'baru';
      return { update: () => undefined, dispose: disposeNew };
    };
    const { view } = mountData({ cellTemplate: oldTemplate });
    expect(() => view.option('cellTemplate', newTemplate)).not.toThrow();
    expect(disposeOld).toHaveBeenCalledTimes(4);
    expect(
      queryCells(view.element).every((cell) => cell.textContent === 'baru'),
    ).toBe(true);
    expect(() => view.destroy()).not.toThrow();
    expect(disposeNew).toHaveBeenCalledTimes(4);
  });

  it('template dipasang/di-update dulu, lalu onCellPrepared dengan DOM sel terisi', () => {
    const order: string[] = [];
    const preparedContents: string[] = [];
    let updateMode = false;
    const template: TemplateRenderer = (container, context) => {
      order.push('template');
      container.textContent = `konten:${String(context.value)}`;
      return {
        update: (next) => {
          order.push('update');
          container.textContent = `konten:${String(next.value)}`;
        },
        dispose: () => {
          order.push('dispose');
        },
      };
    };
    const { view } = mountData({
      cellTemplate: template,
      onCellPrepared: (event) => {
        order.push(updateMode ? 'prepared-update' : 'prepared');
        preparedContents.push(event.element.textContent ?? '');
        event.element.setAttribute('data-prepared', 'true');
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = 'p';
        event.element.append(badge);
      },
    });

    expect(order).toEqual([
      'template',
      'prepared',
      'template',
      'prepared',
      'template',
      'prepared',
      'template',
      'prepared',
    ]);
    expect(preparedContents).toEqual([
      'konten:15',
      'konten:20',
      'konten:30',
      'konten:null',
    ]);
    for (const cell of queryCells(view.element)) {
      expect(cell.getAttribute('data-prepared')).toBe('true');
      expect(cell.querySelector('.badge')?.textContent).toBe('p');
    }

    order.length = 0;
    preparedContents.length = 0;
    updateMode = true;
    view.option('rowHeaderWidth', 180);
    expect(order).toEqual([
      'update',
      'prepared-update',
      'update',
      'prepared-update',
      'update',
      'prepared-update',
      'update',
      'prepared-update',
    ]);
    expect(preparedContents).toEqual([
      'konten:15',
      'konten:20',
      'konten:30',
      'konten:null',
    ]);
  });

  it('tidak ada pelanggaran axe critical/serious dengan cellTemplate', async () => {
    const template: TemplateRenderer = (container, context) => {
      const span = document.createElement('span');
      span.textContent = `Nilai ${String(context.value ?? 'kosong')}`;
      container.append(span);
      return {
        update: (next) => {
          span.textContent = `Nilai ${String(next.value ?? 'kosong')}`;
        },
        dispose: () => {
          span.remove();
        },
      };
    };
    const { container, view } = mountData({
      cellTemplate: template,
      showGrandTotals: 'both',
    });
    expect(queryCells(view.element).length).toBeGreaterThan(4);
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
