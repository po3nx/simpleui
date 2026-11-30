# DataGrid API Reference

Berlaku untuk **1.0.0-rc.0**. Laporan permukaan API lengkap ada di
`reports/api-report.md`.

Semua opsi di bawah tersedia di `createDataGrid(container, options)` (vanilla)
dan prop adapter React/Vue/Angular dengan nama yang sama.

## Opsi utama

| Opsi                | Tipe                                   | Default       | Keterangan               |
| ------------------- | -------------------------------------- | ------------- | ------------------------ |
| `columns`           | `ColumnOptions[]`                      | wajib         | Definisi kolom/band      |
| `rows`              | `T[]`                                  | wajib         | Data baris               |
| `keyExpr`           | `string \| (row) => Key`               | `id`          | Kunci unik baris         |
| `rowHeight`         | `number`                               | `40`          | Tinggi baris px          |
| `pageIndex`         | `number`                               | `0`           | Halaman aktif (0-based)  |
| `pageSize`          | `number`                               | `20`          | Baris per halaman        |
| `totalCount`        | `number`                               | `rows.length` | Total untuk pager remote |
| `sortBy`            | `SortDescriptor[]`                     | `[]`          | Urutan awal              |
| `selectionMode`     | `none \| single \| multiple`           | `none`        | Mode seleksi             |
| `selectedKeys`      | `Key[]`                                | `[]`          | Seleksi awal             |
| `groupBy`           | `string[]`                             | `[]`          | Kolom grouping           |
| `expandedGroups`    | `string[]`                             | `[]`          | Grup terbuka             |
| `groupSummaryItems` | `SummaryItem[]`                        | `[]`          | Agregat per grup         |
| `masterDetail`      | `{ enabled, load, template }`          | —             | Baris detail             |
| `editing`           | `EditingUiOptions`                     | —             | Mode edit + commit       |
| `rowTemplate`       | `(el, ctx) => void`                    | —             | Ganti isi baris          |
| `groupTemplate`     | `(el, ctx) => void`                    | —             | Ganti label grup         |
| `rtl`               | `boolean`                              | `false`       | Layout kanan-ke-kiri     |
| `locale`            | `string`                               | `en`          | Format angka/tanggal     |
| `status`            | `loading \| empty \| no-data \| error` | —             | Status tampilan          |
| `viewOptions`       | `object`                               | —             | Opsi tampilan lanjutan   |

## Kolom

| Field                | Tipe                                  | Keterangan                                      |
| -------------------- | ------------------------------------- | ----------------------------------------------- |
| `dataField`          | `string`                              | Properti baris                                  |
| `caption`            | `string`                              | Judul kolom (teks aman)                         |
| `width`              | `number`                              | Lebar px                                        |
| `dataType`           | `string \| number \| date \| boolean` | Format sel                                      |
| `format`             | `ColumnFormat`                        | `currency`, `percent`, `precision`, `dateStyle` |
| `fixed`              | `start \| end`                        | Kolom sticky                                    |
| `visible`            | `boolean`                             | Tampil/sembunyi                                 |
| `lookup`             | `{ store, valueExpr, textExpr }`      | Tampilkan label relasi                          |
| `calculateCellValue` | `(row) => unknown`                    | Nilai turunan                                   |
| `children`           | `ColumnOptions[]`                     | Band header                                     |

## Event callback

| Callback            | Payload                   |
| ------------------- | ------------------------- |
| `onSortChange`      | `SortDescriptor[]`        |
| `onPageChange`      | `{ pageIndex, pageSize }` |
| `onSelectionChange` | `Key[]`                   |
| `onSearchChange`    | `string`                  |
| `onGroupToggle`     | `(groupKey, expanded)`    |

## API view/renderer

| Fungsi                          | Keterangan                              |
| ------------------------------- | --------------------------------------- |
| `createGridView`                | Grid view + header/footer/pager         |
| `createRowRenderer`             | Baris virtual, grouping, detail, editor |
| `createEditingModel`            | Draft/batch/optimistic/pessimistic      |
| `createValidationEngine`        | Validator sinkron/asinkron              |
| `exportCsv` / `downloadCsv`     | CSV + formula guard                     |
| `exportExcel` / `downloadExcel` | XLSX OOXML, inlineStr                   |
| `createPrintView` / `printGrid` | Tabel print + page break                |
| `createLeakTracker`             | Deteksi listener/timer bocor            |

## Contoh editing + validasi

```ts
createDataGrid(host, {
  columns,
  rows,
  editing: {
    mode: 'cell',
    validation: { name: { required: true, minLength: 2 } },
    onCommit: async (key, changes) => {
      await api.save(key, changes);
    },
  },
});
```

## Ekspor

```ts
const csv = exportCsv({ rows, columns });
const xlsx = exportExcel({ rows, columns, filename: 'karyawan' });
downloadExcel(xlsx);
```

## Batasan

- Band bersarang dan campuran band+leaf top-level belum multi-baris.
- `rowTemplate` mengganti sel; navigasi sel/editor tidak berlaku di baris itu.
- Print memakai tabel statis terpisah; detail/group tidak disertakan.
