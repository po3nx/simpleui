# @simpleuijs/vanilla

## 1.5.0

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
  - @simpleuijs/datagrid@1.5.0

## 1.4.0

### Minor Changes

- 705b4e8: Factory `createVanillaPivotGrid` dan plugin jQuery `simpleuiPivotGrid`
  (PV-023 bagian 2) kini diekspor. Factory membungkus `createPivotGrid` dari
  `@simpleuijs/pivotgrid` dengan container host nyata, update opsi parsial lewat
  `PivotGridApi.option()` dalam batch tanpa membuat ulang grid, callback yang
  selalu membaca opsi terkini (termasuk `cancel()` sinkron), serta cleanup
  idempoten. Plugin jQuery mengikuti pola `simpleuiDataGrid`: panggilan pertama
  membuat instance, panggilan berikutnya meng-update, dan instance dibersihkan
  lewat `getPivotGridInstance(el).destroy()`. Adapter tidak mengekspor CSS;
  konsumen mengimpor `@simpleuijs/pivotgrid/styles.css` dan token tema.

### Patch Changes

- 9ccbb8c: Template bridge PivotGrid bagian 2. `@simpleuijs/pivotgrid` mengekspor tipe
  `PivotCellTemplateContext` (tipe saja) agar adapter dapat mengetik konteks
  template sel. Adapter Vue menambahkan slot scoped `#cell` pada komponen
  `PivotGrid` yang menerima konteks tersebut: slot dirender ke container sel
  lewat VNode, di-update saat konteks/state reaktif berubah, di-dispose saat
  sel keluar window/template diganti/unmount, dan kalah oleh prop `cellTemplate`
  eksplisit. Adapter React, Angular, dan vanilla membuktikan passthrough fungsi
  `cellTemplate` (`TemplateRenderer`) lewat props/input/opsi, termasuk update
  konteks, penggantian template (dispose handle lama), cleanup saat
  unmount/destroy, `cancel()`, dan tes aksesibilitas. README tiap adapter kini
  memuat contoh `cellTemplate`/slot `#cell` beserta panduan keamanan teks/DOM.
- 7c57bf5: Rilis `1.3.0`: rilis minor PivotGrid karena `@simpleuijs/pivotgrid` mengekspor factory publik baru `createPivotGrid<T>(options, container?)` beserta tipe `PivotGridApi` dan tipe event terkait, di atas API state/ekspansi, opsi/lifecycle, dan event renderer yang menjadi fondasinya. Renderer internal dan modul view tetap tidak diekspor. Seluruh 11 paket pada fixed group naik bersama ke `1.3.0`. Changeset ini juga menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta `VERSION`). Publish dilakukan terpisah lewat tag `v1.3.0`, bukan oleh PR ini.
- Updated dependencies [b616591]
- Updated dependencies [9ccbb8c]
- Updated dependencies [7c57bf5]
  - @simpleuijs/pivotgrid@1.4.0
  - @simpleuijs/core@1.4.0
  - @simpleuijs/datagrid@1.4.0

## 1.3.0

### Patch Changes

- 7ee1de5: Rilis `1.2.1`: patch PivotGrid yang mencakup PV-012 (penanda visual subtotal/grand total di renderer), PV-013 (field chooser keyboard + drag pointer, dialog modal a11y, integrasi renderer), dan PV-016 (format state versi 1 dengan fields + persistensi fields di renderer). Seluruh perubahan masih bersifat internal/implementasi renderer PivotGrid: tidak ada simbol publik baru yang diekspor, sehingga rilis ini `patch`. Seluruh 11 paket pada fixed group naik bersama ke `1.2.1`. Changeset ini juga menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta `VERSION`). Publish dilakukan terpisah lewat tag `v1.2.1`, bukan oleh PR ini.
- Updated dependencies [7ee1de5]
  - @simpleuijs/core@1.3.0
  - @simpleuijs/datagrid@1.3.0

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
  - @simpleuijs/datagrid@1.2.1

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
  - @simpleuijs/datagrid@1.2.0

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
  - @simpleuijs/datagrid@1.1.2

## 1.1.1

### Patch Changes

- Updated dependencies [c10c4ef]
  - @simpleuijs/core@1.1.1
  - @simpleuijs/datagrid@1.1.1

## 1.1.0

### Patch Changes

- 0752669: Kolom yang disembunyikan lewat column chooser kini ikut dicabut dari sel baris,
  bukan hanya dari header. Sebelumnya header menyusut tetapi baris tetap memuat
  kolom tersembunyi sehingga isi grid tidak lagi sejajar dengan judulnya.
  Keempat adapter menyambungkan `onVisibilityChange` dan menyaring kolom sebelum
  diberikan ke renderer.
- 0478e9a: Perbaikan filter null dan isolasi abort cache di core; header saat scroll
  horizontal, key editor mengikuti `keyExpr`, dan latar opak kolom fixed di
  DataGrid; `viewOptions.hiddenColumns` kini dihormati keempat adapter sejak
  render pertama; cube builder sparse dengan subtotal dan grand total (PV-005).
- f29c791: Ganti scope npm dari `@simpleui/*` ke `@simpleuijs/*` karena organisasi
  `simpleui` sudah dipakai; semua impor, dokumentasi, contoh, dan paket
  diselaraskan.
- a05fd76: Perbaiki state controlled pada adapter vanilla: callback `onSortChange`,
  `onSelectionChange`, `onPageChange`, dan `onSearchChange` kini memakai opsi
  terkini, bukan nilai yang ditangkap saat grid dibuat. Sebelumnya konsumen yang
  memanggil `update()` di dalam handler langsung ditimpa kembali dengan nilai
  lama, sehingga indikator sorting kembali "none" dan seleksi batal.
- Updated dependencies [17bb43c]
- Updated dependencies [fbc54a0]
- Updated dependencies [9325b90]
- Updated dependencies [f9b9468]
- Updated dependencies [0478e9a]
- Updated dependencies [f5066ec]
- Updated dependencies [a4d5687]
- Updated dependencies [f29c791]
  - @simpleuijs/datagrid@1.1.0
  - @simpleuijs/core@1.1.0

## 1.0.0

### Major Changes

- f5066ec: SimpleUI 1.0.0-rc.0: API publik pertama untuk core, theme, DataGrid, dan empat
  adapter (React 19, Vue 3.5, Angular 22, vanilla). Menyertakan model/data,
  virtualisasi, editing/validasi, grouping, master-detail, export CSV/XLSX,
  print, RTL, aksesibilitas, keamanan, dokumentasi 40 demo, dan API report.

### Minor Changes

- 7e62e1d: Bridge adapter tahap spike: `createReactBridge`, `createVueBridge`, dan
  `createVanillaBridge` menyediakan lifecycle `mount`/`update`/`unmount` yang
  dikunci oleh kontrak adapter. Adapter Angular belum disertakan.
- 9885b84: Adapter vanilla DataGrid: `createDataGrid(container, options)` dengan update/
  destroy dan controlled sort/page/selection, bundel UMD (`SimpleUI` global),
  serta plugin jQuery opsional `$(el).simpleuiDataGrid(options)`.
- 31ce192: Perbaiki penerusan prop adapter ke row renderer: `masterDetail`,
  `rowTemplate`, `groupTemplate`, dan `groupSummaryItems` sebelumnya hanya
  dideklarasikan tetapi tidak diteruskan, sehingga fitur tidak aktif di adapter.
- 11f1742: Adapter meneruskan `onSearchChange` dari search panel (opsional; tetap
  kompatibel dengan `viewOptions.onSearchChange`).
- 72d9d49: Adapter DataGrid menerima `viewOptions` (escape hatch opsi GridView) untuk
  filter row, search, context menu, RTL, dan opsi view lainnya; host adapter
  diberi tinggi 100% agar virtualisasi bekerja konsisten.
- 4db20b3: Pola ARIA grid: `aria-label` (opsi `label`), `aria-multiselectable`, status
  `aria-selected` per baris (subscribe ke perubahan seleksi), `aria-busy` saat
  loading, serta pengumuman live region untuk seleksi dan posisi fokus keyboard.
  Adapter meneruskan `isSelected`/`selectionChanges`/`liveElement`.
- d48e7c6: Editor sel/baris (`createCellEditor`): dblclick/F2, Enter commit, Escape cancel,
  Tab antar-sel row mode, commitOnBlur, input sesuai tipe data, dan event
  `onStart`/`onCommit`/`onCancel`. Adapter menerima prop `editing`.
- 43636d1: Group summary: baris grup menampilkan `groupSummaryItems` (sum/avg/min/max/
  count) dan `customizeText`, termasuk locale dan fallback `—` saat formatter
  gagal. Adapter menerima prop `groupSummaryItems`.
- 8888f97: Grouping UI: baris grup dengan `aria-expanded`, toggle expand/collapse
  (klik/tombol), `setGrouping`, `toggleGroup`, dan label jumlah baris. Adapter
  menerima `groupBy`/`expandedGroups`/`onGroupToggle`.
- da9851f: Master-detail: baris detail full-width dengan load async, state loading/error,
  template kustom, toggle `aria-expanded`, dan `setDetailExpanded`/`toggleDetail`.
  Adapter menerima prop `masterDetail`.
- 475e2a3: Row template dan group template: `rowTemplate` mengganti seluruh sel baris
  (role gridcell span penuh), `groupTemplate` mengganti isi baris grup; detail
  template sudah tersedia dari DG-068. Adapter menerima kedua prop.
- 9953130: RTL penuh: adapter menerima `rtl`; navigasi panah, resize kolom, dan reorder
  keyboard mengikuti arah visual; panel filter/chooser diposisikan dari sisi
  kanan anchor. Semua CSS memakai properti logis. Test RTL core + E2E + visual.
- 96f3244: Parity suite DG-054 mencapai 40 skenario × 4 adapter = 160 test. Adapter
  menambah props `status`/`statusMessage`/`locale`; row renderer menambah
  `setLocale`; skenario mencakup loading/error, locale, theme, reorder, reload
  selection, duplicate key, prototype pollution, dan focus restoration.

### Patch Changes

- 4bfc8ac: Perbaikan artefak rilis: `LICENSE` dan `NOTICE` kini ikut terkemas di tarball,
  dan `@simpleuijs/theme` mendapat `publishConfig.access: public` agar scoped
  package tidak terpublish sebagai restricted.
- Updated dependencies [f5066ec]
- Updated dependencies [597b067]
- Updated dependencies [757c40d]
- Updated dependencies [7107e68]
- Updated dependencies [ce46aa3]
- Updated dependencies [a6852a4]
- Updated dependencies [4db20b3]
- Updated dependencies [ffe5e9f]
- Updated dependencies [77a3ee7]
- Updated dependencies [abbfa68]
- Updated dependencies [b7f6fe6]
- Updated dependencies [0683643]
- Updated dependencies [fc00bff]
- Updated dependencies [1c7428c]
- Updated dependencies [6d0a5fa]
- Updated dependencies [d570848]
- Updated dependencies [d48e7c6]
- Updated dependencies [1401c23]
- Updated dependencies [d6c74cc]
- Updated dependencies [9ce367f]
- Updated dependencies [b02799a]
- Updated dependencies [49d3702]
- Updated dependencies [c54d44b]
- Updated dependencies [be49c03]
- Updated dependencies [50d44ca]
- Updated dependencies [cd5b8d9]
- Updated dependencies [04e8170]
- Updated dependencies [570e275]
- Updated dependencies [f3ac577]
- Updated dependencies [43636d1]
- Updated dependencies [42d2a58]
- Updated dependencies [8888f97]
- Updated dependencies [bda59e2]
- Updated dependencies [48475b7]
- Updated dependencies [17e40f7]
- Updated dependencies [11f1742]
- Updated dependencies [cd5cc36]
- Updated dependencies [f4a7254]
- Updated dependencies [8784943]
- Updated dependencies [a8db4d1]
- Updated dependencies [da9851f]
- Updated dependencies [18c158e]
- Updated dependencies [c9ba450]
- Updated dependencies [3da47d1]
- Updated dependencies [3ec1e7a]
- Updated dependencies [757c40d]
- Updated dependencies [a111618]
- Updated dependencies [4a84354]
- Updated dependencies [911397a]
- Updated dependencies [85c10d6]
- Updated dependencies [28d20e2]
- Updated dependencies [a851727]
- Updated dependencies [c78bae4]
- Updated dependencies [475e2a3]
- Updated dependencies [3e7f973]
- Updated dependencies [9953130]
- Updated dependencies [72d9d49]
- Updated dependencies [2bedbbb]
- Updated dependencies [97aa10b]
- Updated dependencies [1e90fb1]
- Updated dependencies [e984910]
- Updated dependencies [732b6c3]
- Updated dependencies [5db2c30]
- Updated dependencies [64a37d0]
- Updated dependencies [53d3888]
- Updated dependencies [4abcdc1]
- Updated dependencies [edd250d]
- Updated dependencies [bcdc028]
- Updated dependencies [3720d15]
- Updated dependencies [e48ce8e]
- Updated dependencies [c88d409]
- Updated dependencies [88349dd]
- Updated dependencies [7e0aaac]
- Updated dependencies [c41c117]
- Updated dependencies [c0bba44]
- Updated dependencies [96f3244]
- Updated dependencies [f5066ec]
- Updated dependencies [4bfc8ac]
- Updated dependencies [73200c8]
- Updated dependencies [8feb290]
- Updated dependencies [01847a8]
- Updated dependencies [168d2d7]
- Updated dependencies [9a3aa36]
  - @simpleuijs/core@1.0.0
  - @simpleuijs/datagrid@1.0.0

## 1.0.0-rc.0

### Major Changes

- SimpleUI 1.0.0-rc.0: API publik pertama untuk core, theme, DataGrid, dan empat
  adapter (React 19, Vue 3.5, Angular 22, vanilla). Menyertakan model/data,
  virtualisasi, editing/validasi, grouping, master-detail, export CSV/XLSX,
  print, RTL, aksesibilitas, keamanan, dokumentasi 40 demo, dan API report.

### Minor Changes

- 7e62e1d: Bridge adapter tahap spike: `createReactBridge`, `createVueBridge`, dan
  `createVanillaBridge` menyediakan lifecycle `mount`/`update`/`unmount` yang
  dikunci oleh kontrak adapter. Adapter Angular belum disertakan.
- 9885b84: Adapter vanilla DataGrid: `createDataGrid(container, options)` dengan update/
  destroy dan controlled sort/page/selection, bundel UMD (`SimpleUI` global),
  serta plugin jQuery opsional `$(el).simpleuiDataGrid(options)`.
- 31ce192: Perbaiki penerusan prop adapter ke row renderer: `masterDetail`,
  `rowTemplate`, `groupTemplate`, dan `groupSummaryItems` sebelumnya hanya
  dideklarasikan tetapi tidak diteruskan, sehingga fitur tidak aktif di adapter.
- 11f1742: Adapter meneruskan `onSearchChange` dari search panel (opsional; tetap
  kompatibel dengan `viewOptions.onSearchChange`).
- 72d9d49: Adapter DataGrid menerima `viewOptions` (escape hatch opsi GridView) untuk
  filter row, search, context menu, RTL, dan opsi view lainnya; host adapter
  diberi tinggi 100% agar virtualisasi bekerja konsisten.
- 4db20b3: Pola ARIA grid: `aria-label` (opsi `label`), `aria-multiselectable`, status
  `aria-selected` per baris (subscribe ke perubahan seleksi), `aria-busy` saat
  loading, serta pengumuman live region untuk seleksi dan posisi fokus keyboard.
  Adapter meneruskan `isSelected`/`selectionChanges`/`liveElement`.
- d48e7c6: Editor sel/baris (`createCellEditor`): dblclick/F2, Enter commit, Escape cancel,
  Tab antar-sel row mode, commitOnBlur, input sesuai tipe data, dan event
  `onStart`/`onCommit`/`onCancel`. Adapter menerima prop `editing`.
- 43636d1: Group summary: baris grup menampilkan `groupSummaryItems` (sum/avg/min/max/
  count) dan `customizeText`, termasuk locale dan fallback `—` saat formatter
  gagal. Adapter menerima prop `groupSummaryItems`.
- 8888f97: Grouping UI: baris grup dengan `aria-expanded`, toggle expand/collapse
  (klik/tombol), `setGrouping`, `toggleGroup`, dan label jumlah baris. Adapter
  menerima `groupBy`/`expandedGroups`/`onGroupToggle`.
- da9851f: Master-detail: baris detail full-width dengan load async, state loading/error,
  template kustom, toggle `aria-expanded`, dan `setDetailExpanded`/`toggleDetail`.
  Adapter menerima prop `masterDetail`.
- 475e2a3: Row template dan group template: `rowTemplate` mengganti seluruh sel baris
  (role gridcell span penuh), `groupTemplate` mengganti isi baris grup; detail
  template sudah tersedia dari DG-068. Adapter menerima kedua prop.
- 9953130: RTL penuh: adapter menerima `rtl`; navigasi panah, resize kolom, dan reorder
  keyboard mengikuti arah visual; panel filter/chooser diposisikan dari sisi
  kanan anchor. Semua CSS memakai properti logis. Test RTL core + E2E + visual.
- 96f3244: Parity suite DG-054 mencapai 40 skenario × 4 adapter = 160 test. Adapter
  menambah props `status`/`statusMessage`/`locale`; row renderer menambah
  `setLocale`; skenario mencakup loading/error, locale, theme, reorder, reload
  selection, duplicate key, prototype pollution, dan focus restoration.

### Patch Changes

- 4bfc8ac: Perbaikan artefak rilis: `LICENSE` dan `NOTICE` kini ikut terkemas di tarball,
  dan `@simpleuijs/theme` mendapat `publishConfig.access: public` agar scoped
  package tidak terpublish sebagai restricted.
- Updated dependencies [597b067]
- Updated dependencies [757c40d]
- Updated dependencies [7107e68]
- Updated dependencies [ce46aa3]
- Updated dependencies [a6852a4]
- Updated dependencies [4db20b3]
- Updated dependencies [ffe5e9f]
- Updated dependencies [77a3ee7]
- Updated dependencies [abbfa68]
- Updated dependencies [b7f6fe6]
- Updated dependencies [0683643]
- Updated dependencies [fc00bff]
- Updated dependencies [1c7428c]
- Updated dependencies [6d0a5fa]
- Updated dependencies [d570848]
- Updated dependencies [d48e7c6]
- Updated dependencies [1401c23]
- Updated dependencies [d6c74cc]
- Updated dependencies [9ce367f]
- Updated dependencies [b02799a]
- Updated dependencies [49d3702]
- Updated dependencies [c54d44b]
- Updated dependencies [be49c03]
- Updated dependencies [50d44ca]
- Updated dependencies [cd5b8d9]
- Updated dependencies [04e8170]
- Updated dependencies [570e275]
- Updated dependencies [f3ac577]
- Updated dependencies [43636d1]
- Updated dependencies [42d2a58]
- Updated dependencies [8888f97]
- Updated dependencies [bda59e2]
- Updated dependencies [48475b7]
- Updated dependencies [17e40f7]
- Updated dependencies [11f1742]
- Updated dependencies [cd5cc36]
- Updated dependencies [f4a7254]
- Updated dependencies [8784943]
- Updated dependencies [a8db4d1]
- Updated dependencies [da9851f]
- Updated dependencies [18c158e]
- Updated dependencies [c9ba450]
- Updated dependencies [3da47d1]
- Updated dependencies [3ec1e7a]
- Updated dependencies [757c40d]
- Updated dependencies [a111618]
- Updated dependencies [4a84354]
- Updated dependencies [911397a]
- Updated dependencies [85c10d6]
- Updated dependencies [28d20e2]
- Updated dependencies [a851727]
- Updated dependencies [c78bae4]
- Updated dependencies [475e2a3]
- Updated dependencies [3e7f973]
- Updated dependencies [9953130]
- Updated dependencies [72d9d49]
- Updated dependencies [2bedbbb]
- Updated dependencies [97aa10b]
- Updated dependencies [1e90fb1]
- Updated dependencies [e984910]
- Updated dependencies [732b6c3]
- Updated dependencies [5db2c30]
- Updated dependencies [64a37d0]
- Updated dependencies [53d3888]
- Updated dependencies [4abcdc1]
- Updated dependencies [edd250d]
- Updated dependencies [bcdc028]
- Updated dependencies [3720d15]
- Updated dependencies [e48ce8e]
- Updated dependencies [c88d409]
- Updated dependencies [88349dd]
- Updated dependencies [7e0aaac]
- Updated dependencies [c41c117]
- Updated dependencies [c0bba44]
- Updated dependencies [96f3244]
- Updated dependencies
- Updated dependencies [4bfc8ac]
- Updated dependencies [73200c8]
- Updated dependencies [8feb290]
- Updated dependencies [01847a8]
- Updated dependencies [168d2d7]
- Updated dependencies [9a3aa36]
  - @simpleuijs/core@1.0.0-rc.0
  - @simpleuijs/datagrid@1.0.0-rc.0
