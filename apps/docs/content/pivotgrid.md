# PivotGrid

PivotGrid merangkum data multidimensi ke dalam baris dan kolom berdasarkan
field. Sejak 1.3.0 tersedia renderer vanilla dengan API publik
`createPivotGrid`; adapter React, Vue, dan Angular belum tersedia.

## Instalasi

```bash
npm install @simpleuijs/pivotgrid
```

```ts
import '@simpleuijs/pivotgrid/styles.css';
```

## Mulai cepat

`dataSource` menerima array baris lokal. `fields` menentukan susunan; setidaknya
satu field harus berada di area `data`.

```ts
import { createPivotGrid } from '@simpleuijs/pivotgrid';
import '@simpleuijs/pivotgrid/styles.css';

const dataSource = [
  { region: 'Barat', year: 2025, sales: 120 },
  { region: 'Timur', year: 2025, sales: 90 },
];

const fields = [
  { id: 'region', dataField: 'region', area: 'row' as const },
  { id: 'year', dataField: 'year', area: 'column' as const },
  { id: 'sales', dataField: 'sales', area: 'data' as const },
];

const api = createPivotGrid(
  { dataSource, fields },
  document.querySelector('#pivot')!,
);
// Saat komponen tidak lagi digunakan:
api.dispose();
```

## API utama

| Method                                                    | Fungsi                                           |
| --------------------------------------------------------- | ------------------------------------------------ |
| `option(name[, value])`                                   | Baca atau perbarui opsi grid.                    |
| `getState()` / `state()` / `resetState()`                 | Baca, terapkan, atau pulihkan state grid.        |
| `expandAll()` / `collapseAll()`                           | Buka atau tutup seluruh hierarki.                |
| `expandRow()` / `collapseRow()`                           | Buka atau tutup nilai baris.                     |
| `expandColumn()` / `collapseColumn()`                     | Buka atau tutup nilai kolom.                     |
| `beginUpdate()` / `endUpdate()`                           | Kelompokkan perubahan opsi sebelum render ulang. |
| `refresh()` / `repaint()`                                 | Perbarui data atau gambar ulang grid.            |
| `getDataSource()` / `getFieldValues()` / `getFieldArea()` | Akses data dan informasi field.                  |
| `dispose()`                                               | Lepas grid; `isDisposed` menunjukkan statusnya.  |

API juga menyediakan `element` untuk elemen grid. `createPivotGrid<T>` menerima
`PivotGridOptions<T>` dan elemen container opsional, lalu mengembalikan
`PivotGridApi<T>`.

## Batasan saat ini

- `dataSource` hanya mendukung array lokal. `DataStore`/`PivotStore` remote
  belum didukung; sumber non-array membuat `createPivotGrid` melempar error.
- `drillDown`, `exportToCsv`, dan `exportToExcel` belum diimplementasikan;
  pemanggilan melempar error atau, untuk export, Promise ditolak.
- `rtlEnabled`, `locale`, dan `cellTemplate` saat ini diterima tetapi belum
  berefek.

Opsi `export` dan callback `onExported` juga belum berefek. API model
`buildPivotLayout`, `computePivotWindow`, dan `computePivotHeaderWindow` tetap
tersedia untuk konsumen yang ingin mengolah layout tanpa renderer.

Untuk definisi lengkap opsi dan callback yang aktif, lihat tipe publik
`PivotGridOptions` dan `PivotGridApi` dari paket.
