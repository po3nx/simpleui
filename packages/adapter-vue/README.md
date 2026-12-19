# @simpleuijs/vue

Adapter Vue 3 untuk SimpleUI. **Tahap spike (FND-028)**: bridge lifecycle
dengan state reaktif; `update` menunggu `nextTick` agar DOM sudah terbarui.

```ts
import { createVueBridge } from '@simpleuijs/vue';

const bridge = createVueBridge();
bridge.mount(container, { items: ['a', 'b'] });
await bridge.update({ items: ['c'] });
bridge.unmount();
```

- Peer: `vue` >= 3.5.
- Komponen SimpleUI sesungguhnya belum ada; bridge ini membuktikan
  mount/update/unmount tanpa sisa DOM.

## DataGrid (DG-051)

```vue
<script setup lang="ts">
import { DataGrid } from '@simpleuijs/vue';
import '@simpleuijs/datagrid/styles.css';
const sortBy = ref([]);
</script>

<template>
  <DataGrid
    :columns="[{ dataField: 'name', caption: 'Nama' }]"
    :rows="rows"
    key-expr="id"
    v-model:sort-by="sortBy"
  >
    <template #cell="{ value }"
      ><b>{{ value }}</b></template
    >
  </DataGrid>
</template>
```

- `v-model:sort-by`, `v-model:page-index`, `v-model:selected-keys`.
- Slot `cell` dan `header` dirender lewat template bridge.
- Unmount membersihkan grid; update `rows` tanpa re-mount.

## PivotGrid (PV-022)

```vue
<script setup lang="ts">
import { PivotGrid } from '@simpleuijs/vue';
import '@simpleuijs/pivotgrid/styles.css';

const fields = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];
</script>

<template>
  <PivotGrid
    :data-source="rows"
    :fields="fields"
    show-grand-totals="both"
    :field-chooser="{ enabled: true }"
    class="pivot-uji"
    :on-cell-click="(event) => event.cancel()"
  >
    <template #cell="{ value, rowPath, columnPath, measure }">
      <strong>{{ value ?? '—' }}</strong>
      <small>
        {{ rowPath.join('/') }} · {{ columnPath.join('/') }} · {{ measure }}
      </small>
    </template>
  </PivotGrid>
</template>
```

- Slot scoped `#cell` menerima konteks `PivotCellTemplateContext`:
  `data`/`row`, `value`, `rowPath`, `columnPath`, `measure`, `column`
  (`{ field, caption? }`), dan `index`. Slot dirender sebagai VNode ke sel
  (teks di-escape Vue); jangan menulis data pengguna lewat `v-html`.
- Precedence: prop `cellTemplate` (fungsi `TemplateRenderer`) yang diberikan
  eksplisit menang atas slot `#cell`; bila prop tidak diberikan, slot dipakai.
  Mengganti prop/slot meng-update sel tanpa re-mount grid dan me-dispose VNode
  atau handle lama.
- Meneruskan seluruh opsi publik `PivotGridOptions` (tanpa `container`; host
  disediakan adapter) ditambah `class`/`style` sebagai atribut fallthrough ke
  host `div`.
- Perubahan props diterapkan lewat `PivotGridApi.option()` di grid yang sama
  (tanpa re-mount); `dataSource`/`fields` membangun ulang cube/layout.
- Callback event selalu memakai props reaktif terkini; `cancel()` pada event
  berlaku sinkron. Handler diteruskan sebagai props `onCellClick`, dst. (bukan
  `emit`), sehingga event yang dapat dibatalkan tidak kehilangan `cancel()`.
- Unmount memanggil `dispose()` idempoten dan tidak menggandakan listener/timer;
  render SSR hanya menghasilkan placeholder kosong tanpa memanggil factory.
- Adapter tidak mengekspor CSS; impor `@simpleuijs/pivotgrid/styles.css` dan
  token tema dari konsumen.
