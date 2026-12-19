# @simpleuijs/vanilla

Adapter vanilla JavaScript/UMD untuk SimpleUI DataGrid dan PivotGrid.

## DataGrid

```js
import { createDataGrid } from '@simpleuijs/vanilla';
import '@simpleuijs/datagrid/styles.css';

const grid = createDataGrid(document.querySelector('#grid'), {
  columns: [{ dataField: 'name', caption: 'Nama' }],
  rows,
  keyExpr: 'id',
  sortBy,
  onSortChange: (next) => {
    sortBy = next;
  },
});

grid.update({ columns, rows: nextRows, sortBy });
grid.destroy();
```

## PivotGrid (PV-023)

```js
import { createVanillaPivotGrid } from '@simpleuijs/vanilla';
import '@simpleuijs/theme/styles.css';
import '@simpleuijs/pivotgrid/styles.css';

const pivot = createVanillaPivotGrid(document.querySelector('#pivot'), {
  dataSource: rows,
  fields,
  showGrandTotals: 'both',
  fieldChooser: { enabled: true },
  onFieldValueExpanded: (event) => {
    // event.cancel() membatalkan ekspansi secara sinkron.
  },
  cellTemplate: (container, context) => {
    const label = (value) => (value === null ? '—' : String(value));
    container.textContent = `Nilai: ${label(context.value)}`;
    return {
      update: (next) => {
        container.textContent = `Nilai: ${label(next.value)}`;
      },
      dispose: () => container.replaceChildren(),
    };
  },
});

// Patch parsial: grid yang sama, callback yang tidak disebut tetap aktif.
pivot.update({ rowHeaderWidth: 200 });

// Perubahan fields/dataSource membangun ulang cube/layout tanpa re-mount.
pivot.update({ dataSource: nextRows, fields: nextFields });

// Mengganti fungsi template me-dispose handle lama dan mount template baru;
// `cellTemplate: undefined` mengembalikan sel ke teks default.
pivot.update({ cellTemplate: nextCellTemplate });

pivot.destroy(); // idempoten, me-dispose seluruh handle template
```

- `cellTemplate` adalah fungsi `(container, context) => { update, dispose }`
  (`TemplateRenderer`); `context` berisi `data`/`row`, `value`, `rowPath`,
  `columnPath`, `measure`, `column` (`{ field, caption? }`), dan `index`. Isi
  sel dengan DOM teks (`textContent`/node aman), jangan `innerHTML` dari data.
- Nama factory `createVanillaPivotGrid` dipilih agar tidak bentrok dengan
  `createPivotGrid` dari `@simpleuijs/pivotgrid`, mengikuti pola
  `createDataGrid`.
- Factory mengembalikan `{ element, api, update, destroy, dispose }`. `element`
  adalah root grid (`api.element`, `.sui-pivot__grid`); toolbar field chooser
  dan live region berada di container host yang diberikan pemanggil.
- `update(patch)` menggabungkan opsi parsial lalu menerapkan opsi yang berubah
  lewat `PivotGridApi.option()` dalam satu batch `beginUpdate()`/`endUpdate()`.
  Grid tidak dibuat ulang; `dataSource`/`fields` membangun ulang cube/layout.
  Callback yang tidak disebut (atau bernilai `undefined`) dipertahankan;
  callback yang disebut selalu dibaca versi terbarunya saat event, sehingga
  `cancel()` berlaku sinkron. Opsi non-wajib lain dapat dikembalikan ke default
  renderer dengan `undefined` eksplisit.
- `destroy()`/`dispose()` idempoten, melepas listener/timer, dan mem-flush
  `stateStoring` yang tertunda tepat satu kali. `update()` setelah destroy
  adalah no-op.
- Adapter tidak mengekspor CSS; impor `@simpleuijs/pivotgrid/styles.css` dan
  token tema (`@simpleuijs/theme/styles.css`) dari konsumen.
- Modul aman diimpor di Node/SSR tanpa `document`; factory tetap membutuhkan
  container DOM nyata saat dipanggil, sama seperti `createDataGrid`.

## UMD

`dist/simpleui-vanilla.umd.js` (global `SimpleUI`) membundel core + datagrid +
pivotgrid:

```html
<script src="https://unpkg.com/@simpleuijs/vanilla/dist/simpleui-vanilla.umd.js"></script>
<script>
  SimpleUI.createDataGrid(el, { columns, rows });
  SimpleUI.createVanillaPivotGrid(el, { dataSource: rows, fields });
</script>
```

## jQuery opsional

```js
SimpleUI.registerJQueryPlugin(); // memakai window.jQuery
$('#grid').simpleuiDataGrid({ columns, rows });
$('#grid').simpleuiDataGrid({ columns, rows: next }); // update

$('#pivot').simpleuiPivotGrid({
  dataSource: rows,
  fields,
  onFieldValueExpanded: (event) => event.cancel(),
});
$('#pivot').simpleuiPivotGrid({ rowHeaderWidth: 220 }); // update parsial
```

- `registerJQueryPlugin()` mendaftarkan `simpleuiDataGrid` dan
  `simpleuiPivotGrid`; pemanggilan tanpa jQuery mengembalikan `false` dan tidak
  memecah modul.
- Plugin mengikuti pola DataGrid: panggilan pertama membuat instance pada
  elemen (butuh `dataSource` + `fields` untuk PivotGrid), panggilan berikutnya
  meneruskan opsi ke `update()`.
- Seperti DataGrid, plugin tidak memasang hook `.remove()` otomatis dan tidak
  membuat ulang instance setelah di-destroy. Ambil instance lewat
  `getPivotGridInstance(el)` (atau `getDataGridInstance(el)`) lalu panggil
  `destroy()`; setelah destroy, panggilan plugin berikutnya tidak membuat grid
  baru pada elemen yang sama.
