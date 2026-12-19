# @simpleuijs/react

Adapter React untuk SimpleUI. **Tahap spike (FND-028)**: bridge lifecycle
`mount`/`update`/`unmount` dengan render sinkron (`flushSync`) agar perilakunya
dapat diuji melalui kontrak adapter.

```ts
import { createReactBridge } from '@simpleuijs/react';

const bridge = createReactBridge();
bridge.mount(container, { items: ['a', 'b'], label: 'daftar' });
bridge.update({ items: ['c'], label: 'daftar' });
bridge.unmount();
```

- Peer: `react` dan `react-dom` >= 19.
- Komponen SimpleUI sesungguhnya (DataGrid) belum ada; bridge ini menjadi bukti
  integrasi lifecycle dan akan menjadi dasar adapter komponen.

## DataGrid (DG-050)

```tsx
import { DataGrid } from '@simpleuijs/react';
import '@simpleuijs/datagrid/styles.css';

<DataGrid
  columns={[{ dataField: 'name', caption: 'Nama' }]}
  rows={rows}
  keyExpr="id"
  sortBy={sortBy}
  selectedKeys={selected}
  onSortChange={setSortBy}
  onSelectionChange={setSelected}
/>;
```

- `StrictMode` aman: mount/unmount ganda tidak menyisakan DOM/listener.
- Controlled: `sortBy`, `pageIndex`/`pageSize`, `selectedKeys`; UI kembali ke
  props bila parent tidak memperbarui.
- Update `rows`/`columns` tanpa re-mount.

## PivotGrid (PV-022)

```tsx
import { PivotGrid } from '@simpleuijs/react';
import '@simpleuijs/pivotgrid/styles.css';

<PivotGrid
  dataSource={rows}
  fields={fields}
  showGrandTotals="both"
  fieldChooser={{ enabled: true }}
  onCellClick={(event) => event.cancel()}
/>;
```

Template sel memakai fungsi `TemplateRenderer` lewat prop `cellTemplate`
(kontrak yang sama dengan `@simpleuijs/pivotgrid`):

```tsx
import type { TemplateRenderer } from '@simpleuijs/core';

const cellTemplate: TemplateRenderer = (container, context) => {
  const render = (value: unknown): void => {
    container.textContent = `Nilai: ${value === null ? '—' : String(value)}`;
  };
  render(context.value);
  return {
    update: (next) => render(next.value),
    dispose: () => container.replaceChildren(),
  };
};

<PivotGrid dataSource={rows} fields={fields} cellTemplate={cellTemplate} />;
```

- `cellTemplate` adalah fungsi `(container, context) => { update, dispose }`;
  `context` berisi `data`/`row`, `value`, `rowPath`, `columnPath`, `measure`,
  `column` (`{ field, caption? }`), dan `index`. Isi sel dengan DOM teks
  (`textContent`/node aman), jangan `innerHTML` dari data.
- Meneruskan seluruh opsi publik `PivotGridOptions` (tanpa `container`; host
  disediakan adapter) ditambah `className`/`style` untuk host.
- Perubahan props diterapkan lewat `PivotGridApi.option()` di grid yang sama
  (tanpa re-mount); `dataSource`/`fields` membangun ulang cube/layout.
- Callback event selalu memakai props terkini; `cancel()` pada event berlaku
  sinkron.
- `StrictMode` aman: cleanup idempoten dan tidak menggandakan listener/timer;
  render SSR hanya menghasilkan placeholder kosong tanpa memanggil factory.
- Adapter tidak mengekspor CSS; impor `@simpleuijs/pivotgrid/styles.css` dan
  token tema dari konsumen.
