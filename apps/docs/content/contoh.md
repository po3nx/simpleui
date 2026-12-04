# Contoh

Semua contoh memakai adapter vanilla agar langsung bisa dijalankan; adapter
React, Vue, dan Angular memakai nama opsi yang sama. Galeri 40 skenario
interaktif ada di [halaman DataGrid](#/datagrid).

## 1. Dasar: kolom, tipe data, dan format

```ts
import { createDataGrid } from '@simpleuijs/vanilla';

createDataGrid(document.querySelector('#grid')!, {
  keyExpr: 'id',
  pageSize: 20,
  columns: [
    { dataField: 'name', caption: 'Nama' },
    { dataField: 'total', caption: 'Total', dataType: 'number' },
    {
      dataField: 'closedAt',
      caption: 'Tanggal',
      dataType: 'date',
      format: { type: 'date', dateStyle: 'medium' },
    },
    { dataField: 'active', caption: 'Aktif', dataType: 'boolean' },
  ],
  rows,
});
```

Tipe data menentukan perataan, sorting, dan format. Tanpa `dataType`, kolom
diperlakukan sebagai teks.

## 2. Paging dan sorting terkontrol

```ts
const grid = createDataGrid(host, {
  keyExpr: 'id',
  columns,
  rows,
  pageIndex: 0,
  pageSize: 25,
  sortBy: [{ selector: 'total', desc: true }],
  onSortChange: (sortBy) => {
    grid.update({ columns, rows: rowsTerurut(sortBy), sortBy });
  },
  onPageChange: ({ pageIndex, pageSize }) => {
    grid.update({ columns, rows, pageIndex, pageSize });
  },
});
```

Pakai `totalCount` bila data diambil dari server agar pager menampilkan jumlah
halaman yang benar.

## 3. Grouping dan summary

```ts
createDataGrid(host, {
  keyExpr: 'id',
  columns,
  rows,
  groupBy: ['region'],
  groupSummaryItems: [{ column: 'total', summaryType: 'sum' }],
  expandedGroups: ['Jakarta'],
});
```

`groupBy` menerima beberapa field untuk hierarki bertingkat. Ringkasan dihitung
per grup, bukan per halaman.

## 4. Editing

```ts
createDataGrid(host, {
  keyExpr: 'id',
  columns: [
    { dataField: 'name', caption: 'Nama', allowEditing: true },
    {
      dataField: 'total',
      caption: 'Total',
      dataType: 'number',
      allowEditing: true,
    },
  ],
  rows,
  editing: {
    mode: 'row',
    commitOnBlur: true,
    onStart: (rowKey, columnId, row) => mulaiEdit(rowKey, columnId, row),
    onCommit: (rowKey, changes, row) => simpan(rowKey, changes, row),
    onCancel: (rowKey) => batalkan(rowKey),
    onFormRequest: (row, rowKey) => bukaForm(row, rowKey),
  },
});
```

`mode` menerima `none`, `cell`, `row`, `batch`, atau `form`. Kolom hanya bisa
diedit bila `allowEditing: true`. Perubahan dikirim lewat `onCommit` sebagai
`Partial<T>`; adapter tidak memutasi array `rows` milik Anda, jadi simpan
perubahan lalu panggil `update` dengan data baru.

## 5. Master-detail

```ts
createDataGrid(host, {
  keyExpr: 'id',
  columns,
  rows,
  masterDetail: {
    enabled: true,
    template: (container, { row }) => {
      const pre = document.createElement('pre');
      pre.textContent = JSON.stringify(row, null, 2);
      container.append(pre);
    },
  },
});
```

Template menerima elemen dan konteks; isi harus ditulis lewat `textContent`
atau pembuat elemen, bukan string HTML.

## 6. Export CSV, Excel, dan cetak

```ts
import {
  downloadCsv,
  downloadExcel,
  exportCsv,
  exportExcel,
  normalizeColumnModel,
  printGrid,
} from '@simpleuijs/datagrid';

const exportColumns = normalizeColumnModel(columns);

downloadCsv(exportCsv({ columns: exportColumns, rows }));
downloadExcel(
  exportExcel({ columns: exportColumns, rows, filename: 'laporan' }),
);
printGrid({ columns: exportColumns, rows, title: 'Laporan Penjualan' });
```

Teks yang diawali `=`, `+`, `-`, atau `@` diberi prefix `'` supaya tidak
dijalankan sebagai formula spreadsheet.

## 7. Tema dan density

```html
<div class="sui-theme" data-theme="dark" data-density="compact">
  <div id="grid"></div>
</div>
```

Ganti atribut `data-theme` untuk `light`, `dark`, `high-contrast`, dan
`data-density` untuk `compact`, `default`, `spacious`. Pada halaman ini tombol
tema di header memakai mekanisme yang sama.
