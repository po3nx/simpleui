# DataGrid

DataGrid SimpleUI **1.0.0** adalah grid enterprise tanpa framework: virtualisasi
baris dan kolom, sorting, filtering, grouping, summary, editing, master-detail,
RTL, export, dan aksesibilitas keyboard/screen reader.

## 40 demo interaktif

Pilih skenario di bawah untuk melihat konfigurasi nyata yang dirender dengan
adapter vanilla. Semua demo memakai API publik yang sama dengan adapter React,
Vue, dan Angular.

## Mulai cepat

Empat adapter memakai nama opsi yang identik; yang berbeda hanya cara
memasangnya. Data contoh:

```ts
const columns = [
  { dataField: 'name', caption: 'Nama' },
  { dataField: 'total', caption: 'Total', dataType: 'number' as const },
];

const rows = [
  { id: 1, name: 'Ani', total: 10 },
  { id: 2, name: 'Budi', total: 20 },
];
```

### Vanilla

```ts
import { createDataGrid } from '@simpleuijs/vanilla';
import '@simpleuijs/theme/styles.css';
import '@simpleuijs/datagrid/styles.css';

const grid = createDataGrid(document.querySelector('#grid')!, {
  columns,
  rows,
  keyExpr: 'id',
  pageSize: 10,
});

// Ganti data tanpa membangun ulang grid.
grid.update({ columns, rows: rowsBaru });

// Lepas listener dan elemen saat komponen induk dibuang.
grid.destroy();
```

### React

```tsx
import { DataGrid } from '@simpleuijs/react';
import '@simpleuijs/theme/styles.css';
import '@simpleuijs/datagrid/styles.css';

export function App() {
  return (
    <DataGrid
      columns={columns}
      rows={rows}
      keyExpr="id"
      pageSize={10}
      selectionMode="multiple"
      onSelectionChange={(keys) => console.log(keys)}
    />
  );
}
```

### Vue

```vue
<script setup lang="ts">
import { DataGrid } from '@simpleuijs/vue';
import '@simpleuijs/theme/styles.css';
import '@simpleuijs/datagrid/styles.css';

const columns = [
  { dataField: 'name', caption: 'Nama' },
  { dataField: 'total', caption: 'Total', dataType: 'number' as const },
];

const rows = [
  { id: 1, name: 'Ani', total: 10 },
  { id: 2, name: 'Budi', total: 20 },
];
</script>

<template>
  <DataGrid :columns="columns" :rows="rows" key-expr="id" :page-size="10" />
</template>
```

### Angular

```ts
import { Component } from '@angular/core';
import { DataGridComponent } from '@simpleuijs/angular';
import '@simpleuijs/theme/styles.css';
import '@simpleuijs/datagrid/styles.css';

@Component({
  standalone: true,
  imports: [DataGridComponent],
  template: `
    <sui-data-grid
      [columns]="columns"
      [rows]="rows"
      keyExpr="id"
      [pageSize]="10"
    />
  `,
})
export class LaporanComponent {
  readonly columns = [
    { dataField: 'name', caption: 'Nama' },
    { dataField: 'total', caption: 'Total', dataType: 'number' as const },
  ];

  readonly rows = [
    { id: 1, name: 'Ani', total: 10 },
    { id: 2, name: 'Budi', total: 20 },
  ];
}
```

## Opsi umum adapter

| Opsi            | Tipe                               | Default       | Fungsi                                     |
| --------------- | ---------------------------------- | ------------- | ------------------------------------------ |
| `columns`       | `ColumnOptions[]`                  | wajib         | definisi kolom, termasuk kolom bertingkat  |
| `rows`          | `object[]`                         | wajib         | data lokal yang ditampilkan                |
| `keyExpr`       | `string \| (row) => Key`           | `id`          | kunci stabil antar render                  |
| `rowHeight`     | `number`                           | `32`          | tinggi baris untuk virtualisasi            |
| `pageIndex`     | `number`                           | `0`           | halaman aktif (controlled)                 |
| `pageSize`      | `number`                           | `20`          | jumlah baris per halaman                   |
| `totalCount`    | `number`                           | `rows.length` | total untuk paging server                  |
| `sortBy`        | `SortDescriptor[]`                 | `[]`          | sorting terkontrol                         |
| `selectionMode` | `'none' \| 'single' \| 'multiple'` | `'none'`      | mode seleksi                               |
| `selectedKeys`  | `Key[]`                            | `[]`          | seleksi terkontrol                         |
| `groupBy`       | `string[]`                         | `[]`          | grouping berdasarkan field                 |
| `editing`       | `EditingUiOptions`                 | —             | editing sel/baris/form                     |
| `masterDetail`  | `MasterDetailOptions`              | —             | panel detail per baris                     |
| `rowTemplate`   | `(el, ctx) => void`                | —             | render baris kustom (teks/DOM, bukan HTML) |
| `viewOptions`   | `Record<string, unknown>`          | —             | opsi tingkat view (mis. `filterRow`)       |
| `rtl`           | `boolean`                          | `false`       | layout kanan-ke-kiri                       |
| `locale`        | `string`                           | —             | format angka/tanggal                       |

## Fitur utama

| Fitur         | Opsi                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------ |
| Virtualisasi  | otomatis; `rowHeight` menentukan tinggi baris                                                    |
| Sorting       | `sortBy`, klik header, multi-sort, `onSortChange`                                                |
| Filter        | `viewOptions.filterRow`, `viewOptions.headerFilter`, `viewOptions.searchPanel`, `onSearchChange` |
| Grouping      | `groupBy`, `expandedGroups`, `groupSummaryItems`                                                 |
| Editing       | `editing.mode`: `cell`, `row`, `batch`, `form`; `allowEditing` per kolom                         |
| Master-detail | `masterDetail.enabled/load/template`                                                             |
| Fixed & band  | `columns.fixed: start \| end`, `columns.children`                                                |
| Export        | `exportCsv`, `exportExcel`, `printGrid`, `downloadCsv`, `downloadExcel`                          |
| Tema          | `@simpleuijs/theme` light/dark/high-contrast                                                     |

Pada `DataGridOptions` (tanpa adapter) opsi filter bernama
`filtering.filterRow`, `filtering.headerFilter`, dan `filtering.searchPanel`;
adapter meneruskannya lewat `viewOptions` dengan nama pendek.

## Export dan cetak

Fungsi export bekerja pada data, bukan pada elemen grid, sehingga bisa dipakai
tanpa DataGrid sekalipun. Kolom dinormalisasi lebih dulu lewat
`normalizeColumnModel`.

```ts
import {
  downloadCsv,
  downloadExcel,
  exportCsv,
  exportExcel,
  normalizeColumnModel,
  printGrid,
} from '@simpleuijs/datagrid';

const exportColumns = normalizeColumnModel([
  { dataField: 'name', caption: 'Nama' },
  { dataField: 'total', caption: 'Total', dataType: 'number' },
]);

const csv = exportCsv({ columns: exportColumns, rows });
downloadCsv(csv);

const xlsx = exportExcel({ columns: exportColumns, rows, filename: 'laporan' });
downloadExcel(xlsx);

printGrid({ columns: exportColumns, rows, title: 'Laporan Penjualan' });
```

Nilai teks yang diawali `=`, `+`, `-`, atau `@` diberi prefix `'` agar tidak
dijalankan sebagai formula saat dibuka di spreadsheet.

Lihat [API Reference](#/datagrid-api), [Aksesibilitas](#/datagrid-a11y), dan
[Contoh](#/contoh).
