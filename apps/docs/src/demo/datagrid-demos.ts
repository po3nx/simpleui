import { ArrayStore } from '@simpleuijs/core';
import {
  createDataGrid,
  type VanillaDataGrid,
  type VanillaDataGridOptions,
} from '@simpleuijs/vanilla';
import '@simpleuijs/datagrid/styles.css';

/**
 * Katalog 40 demo DataGrid (DG-086). Setiap entri adalah konfigurasi nyata yang
 * dirender dengan adapter vanilla di halaman dokumentasi.
 */

type Row = Record<string, unknown>;
type Column = VanillaDataGridOptions['columns'][number];

export interface DatagridDemo {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly rows: readonly Row[];
  readonly columns: readonly Column[];
  readonly options?: Omit<VanillaDataGridOptions, 'columns' | 'rows'>;
}

const CITIES = ['Jakarta', 'Bandung', 'Surabaya', 'Medan'];
const ROWS: readonly Row[] = Array.from({ length: 24 }, (_, index) => ({
  id: index + 1,
  name: `Karyawan ${String(index + 1).padStart(2, '0')}`,
  city: CITIES[index % CITIES.length],
  total: (index + 1) * 37,
  active: index % 2 === 0,
  joined: `2026-0${(index % 9) + 1}-${String((index % 27) + 1).padStart(2, '0')}`,
}));

const COLUMNS: readonly Column[] = [
  { dataField: 'name', caption: 'Nama', width: 160 },
  { dataField: 'city', caption: 'Kota', width: 120 },
  { dataField: 'total', caption: 'Total', width: 110, dataType: 'number' },
  { dataField: 'active', caption: 'Aktif', width: 90, dataType: 'boolean' },
  { dataField: 'joined', caption: 'Bergabung', width: 130, dataType: 'date' },
];

const LOOKUP_STORE = new ArrayStore<Record<string, unknown>>(
  CITIES.map((name, index) => ({ id: index + 1, name })),
  { key: 'id' },
);
const LOOKUP_COLUMNS: readonly Column[] = [
  { dataField: 'name', caption: 'Nama', width: 160 },
  {
    dataField: 'cityId',
    caption: 'Kota (lookup)',
    width: 160,
    lookup: { store: LOOKUP_STORE, valueExpr: 'id', textExpr: 'name' },
  },
  { dataField: 'total', caption: 'Total', width: 110, dataType: 'number' },
];
const LOOKUP_ROWS: readonly Row[] = ROWS.map((row, index) => ({
  ...row,
  cityId: (index % CITIES.length) + 1,
}));

const BAND_COLUMNS: readonly Column[] = [
  {
    caption: 'Karyawan',
    columns: [
      { dataField: 'name', caption: 'Nama', width: 160 },
      { dataField: 'city', caption: 'Kota', width: 120 },
    ],
  },
  {
    caption: 'Metrik',
    columns: [
      { dataField: 'total', caption: 'Total', width: 110, dataType: 'number' },
      { dataField: 'active', caption: 'Aktif', width: 90, dataType: 'boolean' },
    ],
  },
];

function demo(
  id: string,
  title: string,
  description: string,
  overrides: Partial<DatagridDemo> = {},
): DatagridDemo {
  return {
    id,
    title,
    description,
    rows: ROWS,
    columns: COLUMNS,
    ...overrides,
  };
}

export const DEMO_SCENARIOS: readonly DatagridDemo[] = [
  demo(
    'dasar',
    'Dasar',
    'Grid dengan kolom teks, angka, boolean, dan tanggal.',
  ),
  demo('pager-5', 'Pager 5 baris', 'Halaman kecil dengan total 24 baris.', {
    rows: ROWS.slice(0, 5),
    options: { pageSize: 5, totalCount: ROWS.length },
  }),
  demo('pager-10', 'Pager 10 baris', 'Ukuran halaman default 10.', {
    rows: ROWS.slice(0, 10),
    options: { pageSize: 10, totalCount: ROWS.length },
  }),
  demo(
    'sort-total',
    'Sort total desc',
    'Urutan awal berdasarkan total menurun.',
    {
      options: { sortBy: [{ selector: 'total', desc: true }] },
    },
  ),
  demo('sort-kota', 'Sort kota asc', 'Urutan awal berdasarkan kota menaik.', {
    options: { sortBy: [{ selector: 'city', desc: false }] },
  }),
  demo(
    'selection-single',
    'Seleksi tunggal',
    'Hanya satu baris dapat dipilih.',
    {
      options: { selectionMode: 'single' },
    },
  ),
  demo(
    'selection-multiple',
    'Seleksi banyak',
    'Checkbox per baris dan select-all.',
    {
      options: { selectionMode: 'multiple' },
    },
  ),
  demo('selected-preset', 'Seleksi awal', 'Tiga baris sudah terpilih.', {
    options: { selectionMode: 'multiple', selectedKeys: [1, 3, 5] },
  }),
  demo('filter-row', 'Filter row', 'Filter per kolom di bawah header.', {
    options: { viewOptions: { filterRow: true } },
  }),
  demo('search-panel', 'Search panel', 'Pencarian teks di atas grid.', {
    options: { viewOptions: { searchPanel: true, searchDebounceMs: 0 } },
  }),
  demo('header-filter', 'Header filter', 'Filter nilai unik dari header.', {
    options: {
      viewOptions: {
        headerFilter: true,
        getUniqueValues: (columnId: string) =>
          [...new Set(ROWS.map((row) => row[columnId]))] as unknown[],
      },
    },
  }),
  demo('column-chooser', 'Column chooser', 'Pemilih kolom yang terlihat.', {
    options: { viewOptions: { columnChooser: true } },
  }),
  demo('context-menu', 'Context menu', 'Menu klik kanan pada sel.', {
    options: { viewOptions: { contextMenu: true } },
  }),
  demo('summary', 'Summary footer', 'Jumlah dan rata-rata di footer.', {
    options: {
      viewOptions: {
        summaryItems: [
          { column: 'total', summaryType: 'sum' },
          { column: 'name', summaryType: 'count' },
        ],
        summaryRows: ROWS,
      },
    },
  }),
  demo('group-collapsed', 'Grouping collapsed', 'Kelompok kota tertutup.', {
    options: { groupBy: ['city'], expandedGroups: [] },
  }),
  demo('group-expanded', 'Grouping expanded', 'Kelompok Jakarta terbuka.', {
    options: { groupBy: ['city'], expandedGroups: ['s:Jakarta'] },
  }),
  demo('group-summary', 'Group summary', 'Jumlah total per kelompok.', {
    options: {
      groupBy: ['city'],
      groupSummaryItems: [{ column: 'total', summaryType: 'sum' }],
    },
  }),
  demo('master-detail', 'Master-detail', 'Baris detail dimuat saat dibuka.', {
    options: {
      masterDetail: {
        enabled: true,
        load: async (row) => `Detail untuk ${String(row['name'])}`,
        template: (element, context) => {
          element.textContent = String(context.data);
        },
      },
    },
  }),
  demo('editing-cell', 'Editing cell', 'Klik ganda sel untuk mengedit.', {
    options: { editing: { mode: 'cell', commitOnBlur: true } },
  }),
  demo('editing-row', 'Editing row', 'Mode edit satu baris.', {
    options: { editing: { mode: 'row' } },
  }),
  demo('row-template', 'Row template', 'Template baris penuh (teks).', {
    options: {
      rowTemplate: (element, context) => {
        element.textContent = `${String(context.row['name'])} — ${String(context.row['city'])}`;
      },
    },
  }),
  demo('group-template', 'Group template', 'Label grup kustom.', {
    options: {
      groupBy: ['city'],
      groupTemplate: (element, context) => {
        element.textContent = `Kota: ${String(context.node.value)}`;
      },
    },
  }),
  demo('lookup', 'Lookup column', 'Nilai id ditampilkan sebagai nama kota.', {
    rows: LOOKUP_ROWS,
    columns: LOOKUP_COLUMNS,
  }),
  demo('bands', 'Band header', 'Header dua tingkat dengan colspan.', {
    columns: BAND_COLUMNS,
  }),
  demo(
    'fixed-start',
    'Fixed start',
    'Kolom nama tetap saat scroll horizontal.',
    {
      columns: [
        { dataField: 'name', caption: 'Nama', width: 160, fixed: 'start' },
        ...COLUMNS.slice(1).map((column) => ({ ...column, width: 220 })),
      ],
    },
  ),
  demo('fixed-end', 'Fixed end', 'Kolom status tetap di kanan.', {
    columns: [
      ...COLUMNS.slice(0, 3).map((column) => ({ ...column, width: 220 })),
      { dataField: 'active', caption: 'Aktif', width: 100, fixed: 'end' },
    ],
  }),
  demo('rtl', 'RTL', 'Layout kanan-ke-kiri.', { options: { rtl: true } }),
  demo('locale-id', 'Locale id-ID', 'Format angka dan tanggal Indonesia.', {
    options: { locale: 'id-ID' },
  }),
  demo('status-loading', 'Status loading', 'Placeholder saat data dimuat.', {
    rows: [],
    options: { status: 'loading' },
  }),
  demo('status-empty', 'Status empty', 'Data kosong dengan pesan.', {
    rows: [],
    options: { status: 'empty', statusMessage: 'Belum ada karyawan.' },
  }),
  demo('status-error', 'Status error', 'Kegagalan memuat data.', {
    rows: [],
    options: { status: 'error', statusMessage: 'Gagal memuat data.' },
  }),
  demo(
    'kolom-sempit',
    'Kolom sempit',
    'Semua kolom 90 px, horizontal scroll.',
    {
      columns: COLUMNS.map((column) => ({ ...column, width: 90 })),
    },
  ),
  demo('baris-tinggi', 'Baris tinggi', 'Tinggi baris 56 px.', {
    options: { rowHeight: 56 },
  }),
  demo(
    'kolom-tersembunyi',
    'Kolom tersembunyi',
    'Kolom tanggal disembunyikan.',
    {
      columns: COLUMNS.map((column) =>
        column.dataField === 'joined' ? { ...column, visible: false } : column,
      ),
    },
  ),
  demo('format-boolean', 'Format boolean', 'Nilai boolean Ya/Tidak.', {
    columns: [
      { dataField: 'name', caption: 'Nama', width: 160 },
      {
        dataField: 'active',
        caption: 'Aktif',
        width: 100,
        dataType: 'boolean',
      },
    ],
  }),
  demo('format-currency', 'Format currency', 'Total sebagai mata uang.', {
    columns: [
      { dataField: 'name', caption: 'Nama', width: 160 },
      {
        dataField: 'total',
        caption: 'Total',
        width: 150,
        dataType: 'number',
        format: { type: 'currency', currency: 'IDR', precision: 0 },
      },
    ],
  }),
  demo('format-date', 'Format tanggal', 'Tanggal medium style.', {
    columns: [
      { dataField: 'name', caption: 'Nama', width: 160 },
      {
        dataField: 'joined',
        caption: 'Bergabung',
        width: 160,
        dataType: 'date',
        format: { dateStyle: 'long' },
      },
    ],
  }),
  demo('tanpa-seleksi', 'Tanpa seleksi', 'Grid ringkas tanpa checkbox.', {
    columns: COLUMNS.slice(0, 3),
    options: { selectionMode: 'none' },
  }),
  demo(
    'semua-fitur',
    'Semua fitur',
    'Sort, filter, summary, grouping, detail.',
    {
      options: {
        sortBy: [{ selector: 'total', desc: true }],
        selectionMode: 'multiple',
        groupBy: ['city'],
        groupSummaryItems: [{ column: 'total', summaryType: 'sum' }],
        viewOptions: {
          filterRow: true,
          searchPanel: true,
          headerFilter: true,
          summaryItems: [{ column: 'total', summaryType: 'sum' }],
          getUniqueValues: (columnId: string) =>
            [...new Set(ROWS.map((row) => row[columnId]))] as unknown[],
        },
      },
    },
  ),
  demo('kosong', 'Data kosong', 'Grid tanpa baris.', { rows: [] }),
];

/** Pasang galeri demo; mengembalikan cleanup untuk router dokumentasi. */
export function mountDatagridDemos(root: HTMLElement): () => void {
  root.replaceChildren();
  const controls = document.createElement('div');
  controls.className = 'sui-docs-demo__controls';
  const label = document.createElement('label');
  label.textContent = 'Skenario';
  label.htmlFor = 'demo-scenario';
  const select = document.createElement('select');
  select.id = 'demo-scenario';
  for (const scenario of DEMO_SCENARIOS) {
    const option = document.createElement('option');
    option.value = scenario.id;
    option.textContent = `${String(DEMO_SCENARIOS.indexOf(scenario) + 1)}. ${scenario.title}`;
    select.append(option);
  }
  label.append(select);
  const description = document.createElement('p');
  description.className = 'sui-docs-demo__description';
  controls.append(label, description);
  const host = document.createElement('div');
  host.className = 'sui-docs-demo__grid';
  root.append(controls, host);

  let grid: VanillaDataGrid | null = null;
  const render = (id: string): void => {
    const scenario =
      DEMO_SCENARIOS.find((entry) => entry.id === id) ?? DEMO_SCENARIOS[0];
    if (!scenario) return;
    description.textContent = `${scenario.description} (${scenario.rows.length} baris)`;
    grid?.destroy();
    host.replaceChildren();
    grid = createDataGrid(host, {
      columns: scenario.columns,
      rows: scenario.rows,
      keyExpr: 'id',
      ...scenario.options,
    });
  };
  select.addEventListener('change', () => render(select.value));
  render(DEMO_SCENARIOS[0]?.id ?? 'dasar');
  return () => {
    grid?.destroy();
    root.replaceChildren();
  };
}
