# @simpleuijs/angular

Adapter Angular untuk SimpleUI. Komponen standalone, `OnPush`, dan ramah
zoneless.

## Bridge lifecycle (FND-028)

```ts
import { createAngularBridge } from '@simpleuijs/angular';

const bridge = createAngularBridge();
await bridge.mount(container, { items: ['a', 'b'], label: 'daftar' });
bridge.update({ items: ['c'], label: 'daftar' });
bridge.unmount();
```

- Peer: `@angular/common` >=17 <23, `@angular/core` ^22, dan
  `@angular/platform-browser` ^22.

## DataGrid (DG-052)

```ts
import { Component } from '@angular/core';
import { DataGridComponent } from '@simpleuijs/angular';
import type { Key, SortDescriptor } from '@simpleuijs/core';
import '@simpleuijs/theme/styles.css';
import '@simpleuijs/datagrid/styles.css';

@Component({
  selector: 'app-contoh',
  standalone: true,
  imports: [DataGridComponent],
  template: `
    <sui-data-grid
      [columns]="columns"
      [rows]="rows"
      keyExpr="id"
      (sortByChange)="sortBy = $event"
      (selectedKeysChange)="selected = $event"
    ></sui-data-grid>
  `,
})
export class ContohComponent {
  readonly columns = [{ dataField: 'name', caption: 'Nama' }];
  readonly rows = [{ id: 1, name: 'Ani' }];
  sortBy: readonly SortDescriptor[] = [];
  selected: readonly Key[] = [];
}
```

- Grid dibuat di luar zone; input diubah tanpa re-mount.
- Controlled: `sortByChange`, `pageChange`, dan `selectedKeysChange`.
- Guard SSR: lifecycle view dilewati bila `document` tidak tersedia.

## PivotGrid (PV-023 bagian 1)

```ts
import { Component } from '@angular/core';
import {
  PivotGridComponent,
  type AngularPivotGridProps,
} from '@simpleuijs/angular';
import type { PivotField } from '@simpleuijs/pivotgrid';
import '@simpleuijs/theme/styles.css';
import '@simpleuijs/pivotgrid/styles.css';

interface Sale {
  readonly region: string;
  readonly amount: number;
}

@Component({
  selector: 'app-pivot',
  standalone: true,
  imports: [PivotGridComponent],
  template: `
    <sui-pivot-grid
      [dataSource]="rows"
      [fields]="fields"
      [cellTemplate]="cellTemplate"
      showGrandTotals="both"
      [fieldChooser]="{ enabled: true }"
      [onCellClick]="onCellClick"
    ></sui-pivot-grid>
  `,
})
export class PivotComponent {
  readonly rows: readonly Sale[] = [{ region: 'A', amount: 10 }];
  readonly fields: readonly PivotField<Sale>[] = [
    { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
    { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
  ];
  readonly cellTemplate: AngularPivotGridProps<Sale>['cellTemplate'] = (
    container,
    context,
  ) => {
    const render = (value: unknown): void => {
      container.textContent = `Nilai: ${value === null ? '—' : String(value)}`;
    };
    render(context.value);
    return {
      update: (next) => render(next.value),
      dispose: () => container.replaceChildren(),
    };
  };
  readonly onCellClick: AngularPivotGridProps<Sale>['onCellClick'] = (event) =>
    event.cancel();
}
```

- `cellTemplate` adalah input fungsi `(container, context) => { update, dispose }`
  (`TemplateRenderer`); `context` berisi `data`/`row`, `value`, `rowPath`,
  `columnPath`, `measure`, `column` (`{ field, caption? }`), dan `index`. Isi
  sel dengan DOM teks (`textContent`/node aman), jangan `innerHTML` dari data.
- Input komponen memetakan seluruh opsi publik `PivotGridOptions` (tanpa
  `container`; host `div` disediakan adapter) dan meneruskan tipe publik
  `AngularPivotGridProps<T>`.
- Perubahan input diterapkan lewat `PivotGridApi.option()` di grid yang sama
  (tanpa re-mount); `dataSource`/`fields` membangun ulang cube/layout.
- Event memakai opsi callback (`onCellClick`, `onFieldValueExpanded`,
  `onFieldValueCollapsed`, `onCellPrepared`, `onStateChanged`, `onDisposing`,
  `onExported`), bukan `@Output`, sehingga handler selalu membaca input
  terkini dan `cancel()` berlaku sinkron.
- Komponen `OnPush`; controller dibuat di luar `NgZone` dan cleanup
  `dispose()` idempoten.
- Guard SSR: tanpa `document` atau pada platform server, factory tidak
  dipanggil dan template hanya merender placeholder kosong.
- Adapter tidak mengekspor CSS; konsumen tetap mengimpor
  `@simpleuijs/pivotgrid/styles.css` dan token tema
  `@simpleuijs/theme/styles.css`.
