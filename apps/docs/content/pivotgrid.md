# PivotGrid

PivotGrid merangkum data multidimensi ke dalam baris dan kolom berdasarkan
field. Sejak 1.3.0 tersedia renderer vanilla dengan API publik
`createPivotGrid`. Sejak 1.4.0, adapter tersedia untuk React, Vue, Angular,
vanilla, dan jQuery.

## Instalasi

```bash
npm install @simpleuijs/pivotgrid
```

Konsumen mengimpor CSS PivotGrid secara terpisah; adapter tidak mengekspor CSS:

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

## Adapter

Semua adapter memakai `createPivotGrid`. Perubahan props diterapkan melalui
`option()` tanpa remount; saat unmount, adapter membersihkan grid dan memanggil
`dispose()`. Pada SSR, adapter merender placeholder. Field chooser memerlukan
host container yang disediakan adapter.

### React

```tsx
import { PivotGrid } from '@simpleuijs/react';

<PivotGrid dataSource={dataSource} fields={fields} />;
```

`PivotGridProps<T>` memperluas `PivotGridOptions<T>` dengan `className` dan
`style` opsional.

### Vue

```vue
<PivotGrid :data-source="dataSource" :fields="fields">
  <template #cell="ctx">{{ ctx.value }}</template>
</PivotGrid>
```

Slot scoped `#cell` menyediakan template sel. Jika prop `cellTemplate` eksplisit
diberikan, prop tersebut menang atas slot.

### Angular

`PivotGridComponent` adalah komponen standalone dengan selector
`<sui-pivot-grid>`. `AngularPivotGridProps<T>` menyediakan input yang sama
dengan opsi grid, seperti `dataSource` dan `fields`; tidak ada `@Output`, event
ditangani melalui callback option.

```ts
import { PivotGridComponent } from '@simpleuijs/angular';

@Component({
  standalone: true,
  imports: [PivotGridComponent],
  template: '<sui-pivot-grid [dataSource]="dataSource" [fields]="fields" />',
})
export class ReportComponent {}
```

### Vanilla dan jQuery

```ts
import { createVanillaPivotGrid } from '@simpleuijs/vanilla';

const grid = createVanillaPivotGrid(document.querySelector('#pivot')!, {
  dataSource,
  fields,
});
```

`getPivotGridInstance` mengambil instance; tipe publiknya bernama
`VanillaPivotGrid*`. Untuk jQuery, gunakan plugin yang didaftarkan melalui
`registerJQueryPlugin()` yang sudah tersedia:

```ts
$(el).simpleuiPivotGrid({ dataSource, fields });
```

## Template sel

`cellTemplate` tersedia pada React, Angular, dan vanilla sebagai fungsi
`TemplateRenderer`. Renderer membuat isi sel dan dapat mengembalikan objek
siklus hidup dengan `update` dan `dispose`:

```ts
const cellTemplate = (container, ctx) => {
  const render = (value) => {
    container.textContent = String(value ?? '');
  };
  render(ctx.value);
  return {
    update(ctx) {
      render(ctx.value);
    },
    dispose() {
      container.textContent = '';
    },
  };
};
```

Konteks menyediakan `data`/`row` (data baris, kosong pada mode cube), `value`,
`rowPath`, `columnPath`, `measure`, `column` (`field`, `caption?`), dan `index`.
Di Vue gunakan slot scoped `#cell`; jika prop `cellTemplate` dan slot sama-sama
diberikan, prop eksplisit menang.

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

## Format sel

Tambahkan `format` pada definisi field data untuk memformat angka, mata uang,
atau tanggal. Opsi `locale` menentukan locale pemformatan dan atribut `lang` pada
elemen root grid:

```ts
const fields = [
  {
    id: 'sales',
    dataField: 'sales',
    area: 'data' as const,
    format: { type: 'number', precision: 0 },
  },
  {
    id: 'price',
    dataField: 'price',
    area: 'data' as const,
    format: { type: 'currency', currency: 'EUR', precision: 2 },
  },
  {
    id: 'date',
    dataField: 'date',
    area: 'row' as const,
    format: { type: 'date', dateStyle: 'long' },
  },
];

createPivotGrid({ dataSource, fields, locale: 'id-ID' }, container);
```

Tanpa `format`, nilai ditampilkan sebagai `String(value)`. Format number,
currency, dan percent memakai `Intl` (percent mengalikan nilai, misalnya `0.25`
menjadi `25%`); mata uang default `USD`. Tanggal menerima `Date` atau string ISO
berzona waktu dan memakai `dateStyle: 'medium'` secara default. Locale default
adalah `en`; locale tidak valid kembali ke `en`. Nilai null/kosong atau tidak
valid ditampilkan mentah/kosong tanpa error. Format berlaku pada total, subtotal,
dan grand total. `cellTemplate` dan `onCellPrepared` tetap menerima nilai mentah,
bukan teks hasil format.

## Batasan saat ini

- `dataSource` hanya mendukung array lokal. `DataStore`/`PivotStore` remote
  belum didukung; sumber non-array membuat error saat konstruksi.
- `drillDown` melempar error; `exportToCsv` dan `exportToExcel` menolak Promise.
- `onExported` tidak pernah dipanggil dan opsi `export` belum berefek.
- `rtlEnabled` dan conditional formatting belum didukung. `locale` kini didukung.
- Aksesibilitas mencakup pengumuman expand/collapse melalui live region dan
  `aria-label` header yang menunjukkan tingkat hierarki.

Testing parity adapter tersedia untuk kontributor melalui
`@simpleuijs/testing/pivot-grid-parity`.

API model `buildPivotLayout`, `computePivotWindow`, dan
`computePivotHeaderWindow` tetap tersedia untuk konsumen yang ingin mengolah
layout tanpa renderer.

Untuk definisi lengkap opsi dan callback yang aktif, lihat tipe publik
`PivotGridOptions` dan `PivotGridApi` dari paket.
