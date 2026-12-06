import { createLeakTracker } from '@simpleuijs/testing';
import { describe, expect, it, vi } from 'vitest';
import '../../../datagrid/src/styles/grid.css';
import {
  createDataGrid,
  getDataGridInstance,
  registerJQueryPlugin,
  type VanillaDataGridOptions,
} from '../../src/index.js';

interface Row {
  id: number;
  name: string;
  total: number;
}

const ROWS: Row[] = [
  { id: 1, name: 'Ani', total: 10 },
  { id: 2, name: 'Budi', total: 20 },
];

const COLUMNS = [
  { dataField: 'name' as const, caption: 'Nama', width: 120 },
  { dataField: 'total' as const, caption: 'Total', width: 100 },
];

function createHost(): HTMLElement {
  const host = document.createElement('div');
  host.style.width = '600px';
  host.style.height = '300px';
  document.body.append(host);
  return host;
}

function cells(host: HTMLElement): string[][] {
  return [...host.querySelectorAll<HTMLElement>('[role="row"]')]
    .filter((row) => row.querySelector('[role="gridcell"]'))
    .slice(0, 2)
    .map((row) =>
      [...row.querySelectorAll<HTMLElement>('[role="gridcell"]')].map(
        (cell) => cell.textContent ?? '',
      ),
    );
}

function header(host: HTMLElement, caption: string): HTMLElement | undefined {
  return [...host.querySelectorAll<HTMLElement>('[role="columnheader"]')].find(
    (cell) => cell.textContent?.includes(caption),
  );
}

function baseOptions(
  extra: Partial<VanillaDataGridOptions> = {},
): VanillaDataGridOptions {
  return { columns: COLUMNS, rows: ROWS, keyExpr: 'id', ...extra };
}

describe('vanilla DataGrid', () => {
  it('merender grid, update rows, dan destroy', () => {
    const host = createHost();
    const grid = createDataGrid(host, baseOptions());

    expect(host.querySelectorAll('[role="grid"]')).toHaveLength(1);
    expect(cells(host)[0]).toEqual(['Ani', '10']);

    grid.update(baseOptions({ rows: [{ id: 3, name: 'Cici', total: 30 }] }));
    expect(cells(host)[0]).toEqual(['Cici', '30']);

    grid.destroy();
    expect(host.querySelector('[role="grid"]')).toBeNull();
    host.remove();
  });

  it('sort controlled kembali ke opsi bila callback tidak mengubah', () => {
    const host = createHost();
    const onSortChange = vi.fn();
    const grid = createDataGrid(
      host,
      baseOptions({ sortBy: [], onSortChange }),
    );

    header(host, 'Nama')?.querySelector('button')?.click();

    expect(onSortChange).toHaveBeenCalledWith([
      { selector: 'name', desc: false },
    ]);
    expect(header(host, 'Nama')?.getAttribute('aria-sort')).toBe('none');

    grid.destroy();
    host.remove();
  });

  it('selection controlled kembali ke opsi dan page menunggu opsi', () => {
    const host = createHost();
    const onSelectionChange = vi.fn();
    const onPageChange = vi.fn();
    const grid = createDataGrid(
      host,
      baseOptions({
        selectionMode: 'multiple',
        selectedKeys: [],
        onSelectionChange,
        pageIndex: 0,
        pageSize: 10,
        totalCount: 50,
        onPageChange,
      }),
    );

    const checkbox = host.querySelector(
      '[role="gridcell"] input[type="checkbox"]',
    ) as HTMLInputElement;
    checkbox.click();
    expect(onSelectionChange).toHaveBeenCalledWith([1]);
    expect(checkbox.checked).toBe(false);

    const next = host.querySelector(
      '[aria-label="Halaman berikutnya"]',
    ) as HTMLButtonElement;
    next.click();
    expect(onPageChange).toHaveBeenCalledWith({ pageIndex: 1, pageSize: 10 });
    expect(host.querySelector('.sui-grid__pager-status')?.textContent).toBe(
      'Halaman 1 dari 5 • 50 data',
    );

    grid.destroy();
    host.remove();
  });
});

describe('jQuery bridge opsional', () => {
  it('mendaftarkan plugin dan memakai instance per elemen', () => {
    const jquery = { fn: {} as Record<string, unknown> };
    expect(registerJQueryPlugin(jquery)).toBe(true);
    const plugin = jquery.fn['simpleuiDataGrid'] as (
      this: { 0: HTMLElement },
      options: VanillaDataGridOptions,
    ) => unknown;

    const host = createHost();
    const receiver = { 0: host, length: 1 };
    expect(plugin.call(receiver, baseOptions())).toBe(receiver);
    expect(cells(host)[0]).toEqual(['Ani', '10']);

    plugin.call(
      receiver,
      baseOptions({ rows: [{ id: 4, name: 'Dedi', total: 40 }] }),
    );
    expect(cells(host)[0]).toEqual(['Dedi', '40']);

    const instance = getDataGridInstance(host);
    expect(instance).toBeDefined();
    instance?.destroy();
    expect(host.querySelector('[role="grid"]')).toBeNull();

    host.remove();
  });

  it('mengembalikan false tanpa jQuery', () => {
    expect(registerJQueryPlugin()).toBe(false);
  });
});

describe('vanilla adapter — search callback', () => {
  it('meneruskan onSearchChange dari search panel', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const calls: string[] = [];
    const grid = createDataGrid(host, {
      columns: [{ dataField: 'name', caption: 'Nama' }],
      rows: [
        { id: 1, name: 'Ani' },
        { id: 2, name: 'Budi' },
      ],
      keyExpr: 'id',
      onSearchChange: (query) => calls.push(query),
      viewOptions: { searchPanel: true, searchDebounceMs: 0 },
    });

    const input = host.querySelector<HTMLInputElement>(
      '.sui-grid__search-input',
    );
    if (!input) throw new Error('input pencarian tidak ditemukan');
    input.value = 'ani';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(calls.at(-1)).toBe('ani');
    grid.destroy();
    host.remove();
  });
});

describe('vanilla adapter — dispose 100x', () => {
  it('tidak menyisakan DOM, listener global, atau timer', () => {
    const tracker = createLeakTracker();
    const baseline = tracker.snapshot();
    for (let index = 0; index < 100; index += 1) {
      const host = document.createElement('div');
      host.style.width = '700px';
      host.style.height = '320px';
      document.body.append(host);
      const grid = createDataGrid(host, {
        columns: [{ dataField: 'name', caption: 'Nama' }],
        rows: [{ id: 1, name: 'Ani' }],
        keyExpr: 'id',
        viewOptions: {
          filterRow: true,
          searchPanel: true,
          headerFilter: true,
          getUniqueValues: () => ['Ani'],
          contextMenu: true,
          columnChooser: true,
        },
      });
      const input = host.querySelector<HTMLInputElement>(
        '.sui-grid__search-input',
      );
      if (input) {
        input.value = 'Ani';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      grid.destroy();
      expect(host.querySelector('.sui-grid')).toBeNull();
      host.remove();
    }
    const after = tracker.snapshot();
    expect(after.documentListeners).toBe(baseline.documentListeners);
    expect(after.windowListeners).toBe(baseline.windowListeners);
    expect(after.timers).toBe(baseline.timers);
    tracker.dispose();
  });
});

describe('vanilla adapter — editing', () => {
  it('meneruskan editing dan commit sel', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const onCommit = vi.fn();
    const grid = createDataGrid(host, {
      columns: [{ dataField: 'name', caption: 'Nama' }],
      rows: [{ id: 1, name: 'Ani' }],
      keyExpr: 'id',
      editing: { mode: 'cell', onCommit },
    });
    const cell = host.querySelector<HTMLElement>(
      '.sui-grid__rows [data-column-id="name"]',
    );
    cell?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    const input = host.querySelector<HTMLInputElement>('.sui-grid__editor');
    if (!input) throw new Error('editor tidak muncul');
    input.value = 'Budi';
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );
    expect(onCommit).toHaveBeenCalledWith(
      1,
      { name: 'Budi' },
      expect.objectContaining({ id: 1 }),
    );
    grid.destroy();
    host.remove();
  });
});

describe('vanilla adapter — grouping', () => {
  it('meneruskan groupBy dan toggle grup', () => {
    const host = document.createElement('div');
    host.style.width = '600px';
    host.style.height = '300px';
    document.body.append(host);
    const onGroupToggle = vi.fn();
    const grid = createDataGrid(host, {
      columns: [
        { dataField: 'city', caption: 'Kota' },
        { dataField: 'name', caption: 'Nama' },
      ],
      rows: [
        { id: 1, city: 'Jakarta', name: 'Ani' },
        { id: 2, city: 'Jakarta', name: 'Budi' },
      ],
      keyExpr: 'id',
      groupBy: ['city'],
      expandedGroups: [],
      onGroupToggle,
    });
    const group = host.querySelector<HTMLElement>('.sui-grid__row--group');
    expect(group).not.toBeNull();
    group?.querySelector<HTMLButtonElement>('.sui-grid__group-toggle')?.click();
    expect(onGroupToggle).toHaveBeenCalled();
    const dataRows = [
      ...host.querySelectorAll<HTMLElement>(
        '.sui-grid__rows .sui-grid__row[data-row-key]:not([hidden])',
      ),
    ];
    expect(dataRows).toHaveLength(2);
    expect(dataRows.map((row) => row.textContent)).toEqual([
      'JakartaAni',
      'JakartaBudi',
    ]);
    grid.destroy();
    host.remove();
  });
});

describe('vanilla adapter — props renderer lanjutan', () => {
  it('meneruskan masterDetail/template/groupSummary tanpa error', () => {
    const host = document.createElement('div');
    host.style.width = '600px';
    host.style.height = '300px';
    document.body.append(host);
    const grid = createDataGrid(host, {
      columns: [
        { dataField: 'city', caption: 'Kota' },
        { dataField: 'name', caption: 'Nama' },
      ],
      rows: [
        { id: 1, city: 'Jakarta', name: 'Ani' },
        { id: 2, city: 'Jakarta', name: 'Budi' },
      ],
      keyExpr: 'id',
      groupBy: ['city'],
      groupSummaryItems: [{ column: 'name', summaryType: 'count' }],
      masterDetail: {
        enabled: true,
        load: async () => 'detail',
        template: (element) => {
          element.textContent = 'detail';
        },
      },
      rowTemplate: (element, context) => {
        element.textContent = context.row.name;
      },
      groupTemplate: (element) => {
        element.textContent = 'grup';
      },
    });
    expect(host.querySelector('[role="grid"]')).not.toBeNull();
    grid.destroy();
    host.remove();
  });
});

describe('vanilla DataGrid — controlled state (regresi)', () => {
  it('sort yang di-update konsumen tidak ditimpa opsi lama', () => {
    const host = createHost();
    const seen: string[] = [];
    const options = (extra: Partial<VanillaDataGridOptions> = {}) =>
      baseOptions({ sortBy: [], ...extra });
    const grid = createDataGrid(
      host,
      options({
        onSortChange: (next) => {
          seen.push(
            next
              .map((entry) => `${entry.selector}:${String(entry.desc)}`)
              .join(','),
          );
          // Konsumen memperbarui state sendiri, lalu meneruskannya ke grid.
          grid.update(options({ sortBy: next }));
        },
      }),
    );

    header(host, 'Total')?.querySelector<HTMLButtonElement>('button')?.click();

    expect(seen).toEqual(['total:false']);
    // Sebelum perbaikan, adapter memulihkan `sortBy` hasil tangkapan saat grid
    // dibuat sehingga indikator kembali "none" walau data sudah diurutkan.
    expect(header(host, 'Total')?.getAttribute('aria-sort')).toBe('ascending');

    grid.destroy();
    host.remove();
  });

  it('seleksi yang di-update konsumen tidak dibatalkan opsi lama', () => {
    const host = createHost();
    const options = (extra: Partial<VanillaDataGridOptions> = {}) =>
      baseOptions({ selectionMode: 'multiple', selectedKeys: [], ...extra });
    const grid = createDataGrid(
      host,
      options({
        onSelectionChange: (keys) => {
          grid.update(options({ selectedKeys: keys }));
        },
      }),
    );

    host.querySelector<HTMLInputElement>('.sui-grid__select')?.click();

    // Sebelum perbaikan, adapter memulihkan `selectedKeys: []` (nilai saat grid
    // dibuat) sehingga seleksi langsung batal.
    expect(
      host.querySelectorAll('.sui-grid__row[aria-selected="true"]'),
    ).toHaveLength(2);

    grid.destroy();
    host.remove();
  });
});

describe('vanilla DataGrid — seleksi sinkron header dan baris (regresi)', () => {
  const manyRows = Array.from({ length: 12 }, (_, index) => ({
    id: index + 1,
    name: `Baris ${String(index + 1)}`,
    total: (index + 1) * 10,
  }));

  const state = (host: HTMLElement) => {
    const header = host.querySelector<HTMLInputElement>(
      '.sui-grid__header .sui-grid__select',
    );
    const rows = [
      ...host.querySelectorAll<HTMLElement>('.sui-grid__row'),
    ].filter((row) => !row.hidden && row.querySelector('[role="gridcell"]'));
    return {
      header: header
        ? header.indeterminate
          ? 'indeterminate'
          : String(header.checked)
        : null,
      selected: rows.filter(
        (row) => row.getAttribute('aria-selected') === 'true',
      ).length,
      checked: rows.filter(
        (row) =>
          row.querySelector<HTMLInputElement>('.sui-grid__select')?.checked,
      ).length,
      rows: rows.length,
    };
  };

  it('header mengikuti baris, dan select-all memilih semua baris halaman', () => {
    const host = createHost();
    const grid = createDataGrid(
      host,
      baseOptions({
        rows: manyRows,
        pageSize: 12,
        selectionMode: 'multiple',
      }),
    );
    expect(state(host).header).toBe('false');

    host
      .querySelector<HTMLElement>(
        '.sui-grid__rows .sui-grid__row:not([hidden]) .sui-grid__select',
      )
      ?.click();
    expect(state(host).header).toBe('indeterminate');
    expect(state(host).selected).toBe(1);
    expect(state(host).checked).toBe(1);

    host
      .querySelector<HTMLElement>('.sui-grid__header .sui-grid__select')
      ?.click();
    const all = state(host);
    expect(all.header).toBe('true');
    expect(all.selected).toBe(all.rows);
    // Checkbox baris dan aria-selected tidak boleh berbeda.
    expect(all.checked).toBe(all.selected);

    grid.destroy();
    host.remove();
  });

  it('seleksi mengikuti key saat halaman berganti', () => {
    const host = createHost();
    const pageSize = 2;
    const all = manyRows.slice(0, 4);
    let pageIndex = 0;
    const options = (extra: Partial<VanillaDataGridOptions> = {}) =>
      baseOptions({
        rows: all.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize),
        pageIndex,
        pageSize,
        totalCount: all.length,
        selectionMode: 'multiple',
        ...extra,
      });
    // Paging bersifat controlled: konsumen memotong baris sendiri.
    const grid = createDataGrid(
      host,
      options({
        onPageChange: ({ pageIndex: next }) => {
          pageIndex = next;
          grid.update(options());
        },
      }),
    );

    const selectedOnPage = (): string[] =>
      [
        ...host.querySelectorAll<HTMLElement>(
          '.sui-grid__row[aria-selected="true"]',
        ),
      ]
        .filter((row) => !row.hidden)
        .map((row) => row.getAttribute('data-row-key') ?? '');

    host
      .querySelector<HTMLElement>(
        '.sui-grid__rows .sui-grid__row:not([hidden]) .sui-grid__select',
      )
      ?.click();
    expect(selectedOnPage()).toEqual(['1']);

    const next = (): void => {
      [...host.querySelectorAll<HTMLElement>('.sui-grid__pager-button')]
        .find((button) => button.textContent?.includes('›'))
        ?.click();
    };
    next();
    expect(pageIndex).toBe(1);
    // Baris halaman 2 tidak ikut terpilih walau posisinya sama.
    expect(selectedOnPage()).toEqual([]);

    grid.destroy();
    host.remove();
  });
});

describe('vanilla DataGrid — kolom tersembunyi awal (regresi)', () => {
  it('menyaring hiddenColumns dari header dan sel baris', () => {
    const host = createHost();
    const grid = createDataGrid(
      host,
      baseOptions({ viewOptions: { hiddenColumns: ['total'] } }),
    );
    const headerIds = [
      ...host.querySelectorAll<HTMLElement>(
        '.sui-grid__row--header .sui-grid__header-cell',
      ),
    ].map((cell) => cell.getAttribute('data-column-id'));
    const row = host.querySelector('.sui-grid__rows [role="row"]');
    const cellIds = [
      ...(row?.querySelectorAll<HTMLElement>('[role="gridcell"]') ?? []),
    ].map((cell) => cell.getAttribute('data-column-id'));

    expect(headerIds).toEqual(['name']);
    expect(cellIds).toEqual(['name']);
    grid.destroy();
    host.remove();
  });
});

describe('vanilla DataGrid — column chooser menyaring baris (regresi)', () => {
  it('kolom tersembunyi hilang dari header dan sel baris', () => {
    const host = createHost();
    const grid = createDataGrid(
      host,
      baseOptions({ viewOptions: { columnChooser: true } }),
    );

    const ids = (selector: string): (string | null)[] =>
      [...host.querySelectorAll<HTMLElement>(selector)].map((element) =>
        element.getAttribute('data-column-id'),
      );
    const headerIds = (): (string | null)[] =>
      ids('.sui-grid__row--header .sui-grid__header-cell');
    const cellIds = (): (string | null)[] => {
      const row = host.querySelector('.sui-grid__rows [role="row"]');
      return [
        ...(row?.querySelectorAll<HTMLElement>('[role="gridcell"]') ?? []),
      ].map((cell) => cell.getAttribute('data-column-id'));
    };

    expect(cellIds()).toEqual(headerIds());

    host.querySelector<HTMLElement>('.sui-grid__chooser-button')?.click();
    const option = host.ownerDocument.querySelector<HTMLElement>(
      '.sui-grid__chooser-panel .sui-grid__chooser-option input',
    );
    option?.click();

    // Sebelum perbaikan header menyusut tetapi sel baris tetap memuat kolom
    // yang disembunyikan.
    expect(headerIds()).toEqual(['total']);
    expect(cellIds()).toEqual(['total']);
    expect(
      host.querySelector('[role="grid"]')?.getAttribute('aria-colcount'),
    ).toBe('1');

    grid.destroy();
    host.remove();
  });
});
