# @simpleuijs/testing

Fixture deterministik dan kontrak adapter untuk test SimpleUI.

## Fixture

```ts
import {
  createRows,
  createRowFactory,
  createSeededRandom,
} from '@simpleuijs/testing';

const rows = createRows({ seed: 'datagrid', count: 50 }); // selalu sama
const rowAt = createRowFactory({ seed: 'datagrid' });
const random = createSeededRandom('filter-test'); // int/pick/shuffle/chance
```

- Semua data memakai **seeded random**; data acak tanpa seed dilarang
  (docs/04 §4).
- `createRows` mengembalikan baris bertipe `PersonRow` (id, name, age, active,
  city) dengan rentang nilai tetap.
- `SECURITY_PAYLOADS` menyediakan payload XSS, URL, CSV, dan prototype untuk
  suite keamanan lintas adapter.

## Kontrak adapter

```ts
import { describeAdapterContract } from '@simpleuijs/testing/adapter';

describeAdapterContract('DataGrid (react)', {
  create: (container, options) => createReactHarness(container, options),
  options: { label: 'awal' },
});
```

Skenario bawaan (dijalankan untuk setiap adapter):

1. mount menempelkan tepat satu element;
2. update tidak melepas element;
3. unmount melepas element;
4. mount → unmount → mount ulang;
5. unmount idempoten.

`runAdapterContract()` tersedia bila ingin menjalankan kontrak tanpa Vitest
(mengembalikan daftar hasil, tidak melempar).

## Parity PivotGrid

```ts
import {
  describePivotGridParity,
  type PivotGridHarness,
} from '@simpleuijs/testing/pivot-grid-parity';

describePivotGridParity('React', (container): PivotGridHarness => ({
  container,
  get element() {
    return (
      container.querySelector<HTMLElement>('.sui-pivot__grid') ?? container
    );
  },
  get api() {
    return capturedApi; // Opsional; dipakai skenario state (21–23).
  },
  mount(options) {
    // pasang adapter dengan opsi publik PivotGridOptions
  },
  update(options) {
    // ganti opsi tanpa re-mount
  },
  destroy() {
    // lepas adapter dan DOM-nya
  },
}));
```

- 41 skenario publik: render/hierarki/span, total/subtotal, ekspansi klik dan
  keyboard, sort/filter/blank/field tersembunyi, state + persistensi, field
  chooser, `cellTemplate`, format field + locale, event + `cancel()`, ARIA/axe,
  dan windowing.
- Fixture: `PIVOT_PARITY_FIELDS`, `PIVOT_PARITY_ROWS`, `pivotParityOptions()`,
  `pivotParityFields()`, `PIVOT_PARITY_WINDOW_FIELDS`, dan
  `createPivotParityWindowRows()`.
- Skenario 39 memakai `axe-core` (peer opsional). Adapter tanpa `api` tetap
  dapat memakai harness untuk skenario non-state; adapter React/Vue saat ini
  belum mengekspos `PivotGridApi`, sehingga wrapper test menangkapnya lewat mock
  test-only pada `createPivotGrid`.

## Catatan

Subpath `@simpleuijs/testing/adapter` membutuhkan Vitest sebagai peer opsional.
Entry utama bebas runtime test.
