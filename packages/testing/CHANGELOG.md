# @simpleuijs/testing

## 1.5.0

### Minor Changes

- 325b334: Tambah harness parity PivotGrid generik (`@simpleuijs/testing/pivot-grid-parity`)
  dengan 41 skenario publik dan fixture deterministik untuk adapter React, Vue,
  Angular, dan vanilla, serta perbaikan windowing PivotGrid: scrollport managed
  berukuran auto tidak lagi memakai tinggi konten render sebelumnya saat
  update/ekspansi, sehingga baris baru tidak terpotong.

### Patch Changes

- 966f3c4: Rilis `1.4.0`: rilis minor karena permukaan publik PivotGrid bertambah — adapter React, Vue, Angular, dan vanilla (termasuk plugin jQuery `simpleuiPivotGrid`) mengekspor komponen/factory PivotGrid beserta tipe propsnya, `@simpleuijs/pivotgrid` mengekspor opsi `cellTemplate` dan tipe `PivotCellTemplateContext`, serta adapter Vue menambah slot scoped `#cell`. Seluruh 11 paket pada fixed group naik bersama ke `1.4.0`. Changeset ini juga menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta `VERSION`). Publish dilakukan terpisah lewat tag `v1.4.0`, bukan oleh PR ini.
- Updated dependencies [325b334]
- Updated dependencies [facd625]
- Updated dependencies [37dde7e]
- Updated dependencies [2822981]
- Updated dependencies [15d323e]
- Updated dependencies [966f3c4]
  - @simpleuijs/pivotgrid@1.5.0
  - @simpleuijs/core@1.5.0

## 1.4.0

### Patch Changes

- 7c57bf5: Rilis `1.3.0`: rilis minor PivotGrid karena `@simpleuijs/pivotgrid` mengekspor factory publik baru `createPivotGrid<T>(options, container?)` beserta tipe `PivotGridApi` dan tipe event terkait, di atas API state/ekspansi, opsi/lifecycle, dan event renderer yang menjadi fondasinya. Renderer internal dan modul view tetap tidak diekspor. Seluruh 11 paket pada fixed group naik bersama ke `1.3.0`. Changeset ini juga menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta `VERSION`). Publish dilakukan terpisah lewat tag `v1.3.0`, bukan oleh PR ini.
- Updated dependencies [7c57bf5]
  - @simpleuijs/core@1.4.0

## 1.3.0

### Patch Changes

- 7ee1de5: Rilis `1.2.1`: patch PivotGrid yang mencakup PV-012 (penanda visual subtotal/grand total di renderer), PV-013 (field chooser keyboard + drag pointer, dialog modal a11y, integrasi renderer), dan PV-016 (format state versi 1 dengan fields + persistensi fields di renderer). Seluruh perubahan masih bersifat internal/implementasi renderer PivotGrid: tidak ada simbol publik baru yang diekspor, sehingga rilis ini `patch`. Seluruh 11 paket pada fixed group naik bersama ke `1.2.1`. Changeset ini juga menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta `VERSION`). Publish dilakukan terpisah lewat tag `v1.2.1`, bukan oleh PR ini.
- Updated dependencies [7ee1de5]
  - @simpleuijs/core@1.3.0

## 1.2.1

### Patch Changes

- 1bc88e4: Rilis `1.2.0`: renderer PivotGrid (PV-010 skeleton, windowing, sticky header +
  sinkronisasi scroll, styling token tema + scrollport, navigasi keyboard) dan
  state ekspansi (PV-011 runtime + persistensi). Rilis ini `minor` karena
  `@simpleuijs/pivotgrid` mengekspor modul publik baru (`buildPivotLayout`,
  `computePivotWindow`, `computePivotHeaderWindow`, beserta tipe pendukungnya).
  Seluruh 11 paket pada fixed group naik bersama ke `1.2.0`. Changeset ini juga
  menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta
  `VERSION`). Publish dilakukan terpisah lewat tag `v1.2.0`, bukan oleh PR ini.
- Updated dependencies [1bc88e4]
  - @simpleuijs/core@1.2.1

## 1.2.0

### Patch Changes

- eba9281: Rilis `1.1.2`: modul internal PivotGrid untuk layout tree/ekspansi (PV-008) dan
  windowing viewport/header (PV-009), tanpa perubahan API publik. Tidak ada ekspor
  baru dari entry point, sehingga tingkat rilisnya `patch` (bukan `minor`).
  Seluruh 11 paket pada fixed group naik bersama ke `1.1.2`. Changeset ini juga
  menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta
  `VERSION`). Publish dilakukan terpisah lewat tag `v1.1.2`, bukan oleh PR ini.
- Updated dependencies [eba9281]
  - @simpleuijs/core@1.2.0

## 1.1.2

### Patch Changes

- aaca493: Perbaiki rilis `1.1.0`: `@simpleuijs/vanilla@1.1.0` tidak dapat diinstal karena
  tarball-nya tidak tersedia di registry
  (`https://registry.npmjs.org/@simpleuijs/vanilla/-/vanilla-1.1.0.tgz`
  mengembalikan HTTP 404 `{"error":"Not found"}`). Versi `1.1.0` tidak dapat
  diterbitkan ulang, sehingga seluruh 11 paket pada fixed group naik ke `1.1.1`
  dan menerbitkan ulang konten yang sama. Publish dilakukan terpisah lewat tag
  `v1.1.1`, bukan oleh PR ini.
- Updated dependencies [aaca493]
  - @simpleuijs/core@1.1.2

## 1.1.1

### Patch Changes

- Updated dependencies [c10c4ef]
  - @simpleuijs/core@1.1.1

## 1.1.0

### Patch Changes

- f29c791: Ganti scope npm dari `@simpleui/*` ke `@simpleuijs/*` karena organisasi
  `simpleui` sudah dipakai; semua impor, dokumentasi, contoh, dan paket
  diselaraskan.
- Updated dependencies [0478e9a]
- Updated dependencies [f5066ec]
- Updated dependencies [a4d5687]
- Updated dependencies [f29c791]
  - @simpleuijs/core@1.1.0

## 1.0.0

### Major Changes

- f5066ec: SimpleUI 1.0.0-rc.0: API publik pertama untuk core, theme, DataGrid, dan empat
  adapter (React 19, Vue 3.5, Angular 22, vanilla). Menyertakan model/data,
  virtualisasi, editing/validasi, grouping, master-detail, export CSV/XLSX,
  print, RTL, aksesibilitas, keamanan, dokumentasi 40 demo, dan API report.

### Minor Changes

- 96f3244: Parity suite DG-054 mencapai 40 skenario × 4 adapter = 160 test. Adapter
  menambah props `status`/`statusMessage`/`locale`; row renderer menambah
  `setLocale`; skenario mencakup loading/error, locale, theme, reorder, reload
  selection, duplicate key, prototype pollution, dan focus restoration.
- 97aa10b: `captureAriaSnapshot` untuk snapshot regresi struktur ARIA (role, nama, dan
  atribut penting) — dipakai uji DataGrid dan panduan screen reader DG-057.
- 92a5bd2: Harness test: seeded random (`createSeededRandom`, `hashSeed`), factory fixture
  deterministik (`createRows`, `createRowFactory`, `createColumns`,
  `SECURITY_PAYLOADS`), serta kontrak adapter
  (`describeAdapterContract`/`runAdapterContract`) untuk parity lintas framework.
- fd8dc89: Parity harness adapter: `@simpleuijs/testing/grid-parity` dengan 10 skenario inti
  (mount/empty/update rows/columns, controlled sort/selection, page, destroy)
  yang dijalankan untuk setiap adapter. 30 skenario lanjutan masih menunggu
  fitur adapter diekspos.
- 9621691: `createLeakTracker` untuk mendeteksi listener global dan timer yang tertinggal
  setelah dispose; dipakai test 100× mount/unmount seluruh adapter (DG-085).

### Patch Changes

- 4bfc8ac: Perbaikan artefak rilis: `LICENSE` dan `NOTICE` kini ikut terkemas di tarball,
  dan `@simpleuijs/theme` mendapat `publishConfig.access: public` agar scoped
  package tidak terpublish sebagai restricted.
- 72d9d49: Parity suite diperluas dari 10 menjadi 25 skenario inti (filter/search/context
  menu/RTL/header filter/keyboard/multi-sort/live region/dataset 1000/remount
  100×/XSS/invalid column/concurrent update/select-all/resize), dijalankan untuk
  4 adapter = 100 test.
- Updated dependencies [f5066ec]
- Updated dependencies [597b067]
- Updated dependencies [757c40d]
- Updated dependencies [7107e68]
- Updated dependencies [ce46aa3]
- Updated dependencies [7e0aaac]
- Updated dependencies [c41c117]
- Updated dependencies [c0bba44]
- Updated dependencies [f5066ec]
- Updated dependencies [4bfc8ac]
- Updated dependencies [73200c8]
- Updated dependencies [8feb290]
- Updated dependencies [01847a8]
- Updated dependencies [168d2d7]
- Updated dependencies [9a3aa36]
  - @simpleuijs/core@1.0.0

## 1.0.0-rc.0

### Major Changes

- SimpleUI 1.0.0-rc.0: API publik pertama untuk core, theme, DataGrid, dan empat
  adapter (React 19, Vue 3.5, Angular 22, vanilla). Menyertakan model/data,
  virtualisasi, editing/validasi, grouping, master-detail, export CSV/XLSX,
  print, RTL, aksesibilitas, keamanan, dokumentasi 40 demo, dan API report.

### Minor Changes

- 96f3244: Parity suite DG-054 mencapai 40 skenario × 4 adapter = 160 test. Adapter
  menambah props `status`/`statusMessage`/`locale`; row renderer menambah
  `setLocale`; skenario mencakup loading/error, locale, theme, reorder, reload
  selection, duplicate key, prototype pollution, dan focus restoration.
- 97aa10b: `captureAriaSnapshot` untuk snapshot regresi struktur ARIA (role, nama, dan
  atribut penting) — dipakai uji DataGrid dan panduan screen reader DG-057.
- 92a5bd2: Harness test: seeded random (`createSeededRandom`, `hashSeed`), factory fixture
  deterministik (`createRows`, `createRowFactory`, `createColumns`,
  `SECURITY_PAYLOADS`), serta kontrak adapter
  (`describeAdapterContract`/`runAdapterContract`) untuk parity lintas framework.
- fd8dc89: Parity harness adapter: `@simpleuijs/testing/grid-parity` dengan 10 skenario inti
  (mount/empty/update rows/columns, controlled sort/selection, page, destroy)
  yang dijalankan untuk setiap adapter. 30 skenario lanjutan masih menunggu
  fitur adapter diekspos.
- 9621691: `createLeakTracker` untuk mendeteksi listener global dan timer yang tertinggal
  setelah dispose; dipakai test 100× mount/unmount seluruh adapter (DG-085).

### Patch Changes

- 4bfc8ac: Perbaikan artefak rilis: `LICENSE` dan `NOTICE` kini ikut terkemas di tarball,
  dan `@simpleuijs/theme` mendapat `publishConfig.access: public` agar scoped
  package tidak terpublish sebagai restricted.
- 72d9d49: Parity suite diperluas dari 10 menjadi 25 skenario inti (filter/search/context
  menu/RTL/header filter/keyboard/multi-sort/live region/dataset 1000/remount
  100×/XSS/invalid column/concurrent update/select-all/resize), dijalankan untuk
  4 adapter = 100 test.
- Updated dependencies [597b067]
- Updated dependencies [757c40d]
- Updated dependencies [7107e68]
- Updated dependencies [ce46aa3]
- Updated dependencies [7e0aaac]
- Updated dependencies [c41c117]
- Updated dependencies [c0bba44]
- Updated dependencies
- Updated dependencies [4bfc8ac]
- Updated dependencies [73200c8]
- Updated dependencies [8feb290]
- Updated dependencies [01847a8]
- Updated dependencies [168d2d7]
- Updated dependencies [9a3aa36]
  - @simpleuijs/core@1.0.0-rc.0
