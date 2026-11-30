# DataGrid

DataGrid SimpleUI **1.0.0** adalah grid enterprise tanpa framework: virtualisasi baris dan
kolom, sorting, filtering, grouping, summary, editing, master-detail, RTL,
export, dan aksesibilitas keyboard/screen reader.

## 40 demo interaktif

Pilih skenario di bawah untuk melihat konfigurasi nyata yang dirender dengan
adapter vanilla. Semua demo memakai API publik yang sama dengan adapter React,
Vue, dan Angular.

## Mulai cepat

```ts
import { createDataGrid } from '@simpleuijs/vanilla';
import '@simpleuijs/datagrid/styles.css';

createDataGrid(document.querySelector('#grid'), {
  columns: [
    { dataField: 'name', caption: 'Nama' },
    { dataField: 'total', caption: 'Total', dataType: 'number' },
  ],
  rows: [
    { id: 1, name: 'Ani', total: 10 },
    { id: 2, name: 'Budi', total: 20 },
  ],
  keyExpr: 'id',
  pageSize: 10,
});
```

## Fitur utama

| Fitur         | Opsi                                             |
| ------------- | ------------------------------------------------ |
| Virtualisasi  | otomatis; `rowHeight`, `overscan`, `columnWidth` |
| Sorting       | `sortBy`, klik header, multi-sort                |
| Filter        | `filterRow`, `headerFilter`, `searchPanel`       |
| Grouping      | `groupBy`, `expandedGroups`, `groupSummaryItems` |
| Editing       | `editing.mode: cell \| row \| form`, validasi    |
| Master-detail | `masterDetail.enabled/load/template`             |
| Fixed & band  | `fixed: start \| end`, `columns.children`        |
| Export        | `exportCsv`, `exportExcel`, `printGrid`          |
| Tema          | `@simpleuijs/theme` light/dark/high-contrast     |

Lihat [API Reference](#/datagrid-api) dan [Panduan aksesibilitas](#/datagrid-a11y).
