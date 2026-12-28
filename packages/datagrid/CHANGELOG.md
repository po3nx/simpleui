# @simpleuijs/datagrid

## 1.5.0

### Patch Changes

- 966f3c4: Rilis `1.4.0`: rilis minor karena permukaan publik PivotGrid bertambah — adapter React, Vue, Angular, dan vanilla (termasuk plugin jQuery `simpleuiPivotGrid`) mengekspor komponen/factory PivotGrid beserta tipe propsnya, `@simpleuijs/pivotgrid` mengekspor opsi `cellTemplate` dan tipe `PivotCellTemplateContext`, serta adapter Vue menambah slot scoped `#cell`. Seluruh 11 paket pada fixed group naik bersama ke `1.4.0`. Changeset ini juga menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta `VERSION`). Publish dilakukan terpisah lewat tag `v1.4.0`, bukan oleh PR ini.
- Updated dependencies [966f3c4]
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

- c10c4ef: Catat rilis minor `1.1.0`: seluruh 11 paket pada fixed group naik bersama dari
  `1.0.0`. Konstanta export `VERSION`/`*_VERSION` pada core, datagrid, icons,
  pivotgrid, dan charts disinkronkan dengan `package.json`, lalu
  `reports/api-report.md` diregenerasi sehingga tabel versi dan judul laporan
  menunjuk `1.1.0` tanpa perubahan jumlah simbol publik.

  Publish ke npm tidak dilakukan oleh PR rilis ini. Rilis dipicu oleh push tag
  `v1.1.0` melalui `.github/workflows/release.yml`, dan tag tersebut dibuat
  setelah PR merge dengan izin terpisah.

- Updated dependencies [c10c4ef]
  - @simpleuijs/core@1.1.1

## 1.1.0

### Patch Changes

- 17bb43c: - Band header ikut menyesuaikan lebar saat kolom daun di-resize (drag maupun
  keyboard), bukan hanya saat header dirender ulang.
  - Popup column chooser tidak lagi tertutup header sticky: token baru
    `--sui-z-popover` (1200) berada di atas `--sui-z-sticky` (1100).
- fbc54a0: Band header tidak lagi hilang saat kolom seleksi aktif (atau saat ada kolom
  non-band di level atas): sel penyeimbang dibuat untuk kolom tanpa children
  sehingga band tetap sejajar dengan kolom di bawahnya. Layout campuran
  band + kolom biasa kini juga merender band, bukan membatalkan seluruh baris.
- 9325b90: Derivasi kolom view kini terpusat di satu fungsi murni
  (`model/column-view.ts`): kolom seleksi selalu paling depan dan kolom
  tersembunyi dikecualikan, dipakai bersama oleh grid view dan column chooser.
  Header tidak lagi jatuh ke daftar kolom mentah saat belum pernah dirender; ia
  memakai snapshot render atau provider kolom dari view, sehingga sorting setelah
  `setColumns` memakai kolom terkini, termasuk kolom yang baru ditambahkan.
- f9b9468: Sorting/filter/clear pada header tidak lagi memunculkan kembali kolom yang
  disembunyikan lewat column chooser. Render internal header kini memakai daftar
  kolom terakhir yang dirender (sudah tersaring) alih-alih daftar kolom saat
  controller dibuat, sehingga judul kolom tetap sejajar dengan sel baris.
- 0478e9a: Perbaikan filter null dan isolasi abort cache di core; header saat scroll
  horizontal, key editor mengikuti `keyExpr`, dan latar opak kolom fixed di
  DataGrid; `viewOptions.hiddenColumns` kini dihormati keempat adapter sejak
  render pertama; cube builder sparse dengan subtotal dan grand total (PV-005).
- f5066ec: Sinkronkan konstanta `VERSION`/`*_VERSION` dengan rilis stabil `1.0.0` dan
  perbarui API report.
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

- a6852a4: Tipe publik DataGrid sebagai kontrak DG-002: `DataGridOptions`, `ColumnOptions`,
  payload event, `DataGridApi`, `DataSourceInput`,.
  Nama mengikuti `camelCase` sesuai dokumen API. Implementasi kelas menyusul DG-010.
- 4db20b3: Pola ARIA grid: `aria-label` (opsi `label`), `aria-multiselectable`, status
  `aria-selected` per baris (subscribe ke perubahan seleksi), `aria-busy` saat
  loading, serta pengumuman live region untuk seleksi dan posisi fokus keyboard.
  Adapter meneruskan `isSelected`/`selectionChanges`/`liveElement`.
- ffe5e9f: Batch edit & dirty tracking: `stage/revert/revertAll/getChanges/getDirtyKeys/
getDirtyCells/subscribe` pada editing model, serta toolbar `createBatchActions`
  dengan jumlah perubahan, simpan semua, batalkan semua, dan status live.
- 77a3ee7: Cell renderer: `formatCellValue`/`formatRowCell` (number, decimal, percent,
  currency, date, boolean, locale; placeholder `—` untuk null), `cellValueFor`,
  `setCellText` teks-murni, dan opsi `locale`/`emptyText` pada row renderer.
- abbfa68: Column chooser: `createColumnChooser` (panel visibilitas + tampilkan semua),
  opsi `columnChooser`/`hiddenColumns`/`onVisibilityChange`, `GridView.setHiddenColumns`,
  dan integrasi ke kolom header/filter/search.
- b7f6fe6: Column model: `normalizeColumnModel` dengan id stabil, band bertingkat,
  visibility, resolusi lebar min/max, alignment per dataType, serta helper
  `flattenColumns`, `getVisibleColumns`, `findColumnById`, `countHeaderRows`.
  Id duplikat ditolak dengan `SUI-DG-002`.
- 0683643: Column virtualizer: `computeColumnLayout` (prefix sum + binary search, overscan,
  kolom fixed kiri/kanan dengan offset sticky, shadow tepi) dan integrasi ke
  header/row renderer serta `@simpleuijs/datagrid/styles.css`.
- fc00bff: Context menu: `attachContextMenu` (klik kanan / Shift+F10 / ContextMenu), aksi
  salin sel dan baris dengan `guardClipboardText`/`tsvCell`, fallback clipboard,
  Escape/klik luar, dan opsi `contextMenu` pada GridView.
- 1c7428c: DataController: `createDataController` mengintegrasikan state grid dengan
  `ArrayStore`/`DataStore` — load sesuai sort/filter/page, abort permintaan lama,
  pemetaan error ke `SUI-DG-004`, event data, dan `getRowByKey`/`getKey`.
- d570848: Model editing `createEditingModel`: draft per baris, transaksi batch, event
  cancelable (`onEditingStart`/`onRowUpdating`), strategi optimistic/pessimistic,
  rollback lokal saat gagal, serta add/remove dengan flag izin.
- d48e7c6: Editor sel/baris (`createCellEditor`): dblclick/F2, Enter commit, Escape cancel,
  Tab antar-sel row mode, commitOnBlur, input sesuai tipe data, dan event
  `onStart`/`onCommit`/`onCancel`. Adapter menerima prop `editing`.
- 1401c23: Normalisasi error dan retry: `classifyError`, `toGridError`,
  `describeGridError`, `isRetryable`, `isAbortError`, pesan aman per kode, serta
  `getError`/`canRetry`/`retry` pada DataController (abort bukan error).
- d6c74cc: Excel export OOXML minimal (`exportExcel`/`downloadExcel`) tanpa dependensi:
  ZIP store writer, inline string (tidak ada formula sehingga aman dari formula
  injection), tipe angka/boolean, escape XML, sanitasi nama sheet/file, dan
  pembuangan karakter kontrol.
- 9ce367f: CSV export: `exportCsv` (header caption, kolom terlihat, CRLF, delimiter,
  `calculateCellValue`, Date ISO), guard formula dari core, `sanitizeFilename`
  untuk nama file aman, dan `downloadCsv` dengan BOM UTF-8.
- b02799a: Filter pipeline DataGrid: `operatorsForType`, `defaultOperatorForType`,
  `buildFilterCondition`, `buildFilterRow`, `buildSearchFilter`,
  `validateGridFilter`, dan `applyGridFilter` — AST tertutup, batas
  kedalaman/node/`in`, serta validasi operand per tipe kolom (`SUI-DG-001`).
- be49c03: Filter row: input dan operator per `dataType`, penggabungan kondisi `and`,
  `onFilterChange`, `GridView.setFilterValue`, dukungan controlled, dan test
  browser untuk commit Enter/change serta konversi nilai.
- 50d44ca: Fixed columns/bands: baris header band dengan `aria-colspan`, shadow header
  konsisten (`header-cell--shadow` + `cell--shadow`), dan shadow sel baris
  diperbarui saat scroll horizontal. Fixed column RTL tetap sejajar.
- cd5b8d9: Focus model DataGrid: `createFocusModel` — sel aktif, navigasi panah dengan
  clamp, Home/End per baris/grid, roving tabindex, DOM id aman, dan pemulihan
  fokus setelah reload.
- 04e8170: Popup/form editor: `createFormEditor` dengan dialog modal, field dari kolom,
  validasi sync, pesan error `aria-invalid`/`aria-describedby`, focus trap,
  Escape/cancel, pengembalian fokus, dan mode `form` lewat `onFormRequest`.
- 570e275: Kerangka DOM GridView: `createGridView` (role grid, header sticky, viewport +
  spacer, footer, live region, RTL, update setRowCount/setColumns) serta
  `@simpleuijs/datagrid/styles.css` hasil build Lightning CSS.
- 43636d1: Group summary: baris grup menampilkan `groupSummaryItems` (sum/avg/min/max/
  count) dan `customizeText`, termasuk locale dan fallback `—` saat formatter
  gagal. Adapter menerima prop `groupSummaryItems`.
- 42d2a58: Grouping DataGrid: `groupRows` (hierarkis multi-field, key stabil, batas
  `maxGroupCount` per level), `groupKey`, dan `flattenGroups` untuk header grup

  - baris sesuai state ekspansi.

- 8888f97: Grouping UI: baris grup dengan `aria-expanded`, toggle expand/collapse
  (klik/tombol), `setGrouping`, `toggleGroup`, dan label jumlah baris. Adapter
  menerima `groupBy`/`expandedGroups`/`onGroupToggle`.
- bda59e2: Header renderer: `aria-sort` (ascending/descending/none), indikator arah dan
  urutan multi-sort, penanda filter aktif, klik/shift-klik memakai `toggleSort`,
  serta `setSorting`/`setFilteredColumns` pada GridView.
- 48475b7: Header filter: panel nilai unik dengan pencarian, blanks, pilih semua/
  kosongkan, apply/clear, `in`/`eq null`, positioning dan focus management,
  serta integrasi `onFilterChange` dan `getUniqueValues`.
- 17e40f7: Header dan footer dipindah ke luar area scroll vertikal: hanya body yang
  di-scroll, scroll horizontal disinkronkan via `scrollLeft`, sehingga footer
  tidak menutupi baris terakhir dan header tetap sejajar tanpa scrollbar palsu.
  Area scroll kini `role="rowgroup"` dan fokusabel untuk keyboard.
- cd5cc36: Identitas key DataGrid: `createKeyResolver` (tunggal/composite/fungsi),
  `encodeKey`, `keyToDomId`, `buildKeyIndex`, dan `assertUniqueKeys` — key
  duplikat `SUI-DG-002`, key hilang `SUI-DG-003`.
- f4a7254: Keyboard navigation: `attachGridKeyboard` dengan panah, Home/End,
  Ctrl/Cmd+Home/End, PageUp/PageDown, roving tabindex, perpindahan header ↔
  baris, fokus ke sel virtual (auto-scroll), dan opsi `focus` pada row renderer.
- a8db4d1: Lookup column: opsi `lookup` (store/valueExpr/textExpr), cache label async di
  sel, dan editor combobox dengan remote search/debounce. `createLookupResolver`
  dapat dipakai langsung untuk lookup kustom.
- da9851f: Master-detail: baris detail full-width dengan load async, state loading/error,
  template kustom, toggle `aria-expanded`, dan `setDetailExpanded`/`toggleDetail`.
  Adapter menerima prop `masterDetail`.
- 18c158e: Normalisasi opsi DataGrid: `normalizeDataGridOptions` dengan default aman,
  validasi tipe/rentang, penolakan opsi tak dikenal (`SUI-DG-001`), serta
  `DataGridError`/`isDataGridError` untuk kode `SUI-DG-001…010`.
- c9ba450: Pager: `createPager` dengan prev/next, ukuran halaman, status total diketahui
  maupun mode next-page (`totalCount` null + `itemCount`), `GridView.pager`,
  `onPageChange`, dan `setPaging`.
- 3da47d1: Paging dan virtual scroll: `pageCountFor`, `createPageInfo`, `pageRange`,
  `clampPageIndex`, `pageForRowIndex`, `skipForPage`, `hasNextPage`, serta
  `createVirtualScroll` di atas `Virtualizer` core.
- a111618: Persistensi state DataGrid: `createStatePersistence` dengan snapshot versioned,
  migrasi v0 → v1, autosave debounce, batas ukuran, dan penolakan state
  korup/versi lebih baru (`SUI-DG-008`).
- 4a84354: State persistence UI: `createPersistenceControls` (simpan/reset + live status),
  storage adapter `createMemoryStorage`/`createLocalStorageAdapter`/
  `createSessionStorageAdapter` dengan fallback aman, dan snapshot v2 yang
  menyertakan `expandedGroups` (migrasi v1→v2 otomatis).
- 911397a: Print: stylesheet print (sembunyikan chrome, baris tidak terpotong, layout
  statis) dan `createPrintView`/`printGrid` untuk tabel statis semua baris dengan
  header berulang dan page break tiap N baris.
- 85c10d6: `DataController` mendukung `remoteOperations` (`'auto' | boolean | object`)
  untuk pushdown filter/sort/group/page sesuai capabilities store, dengan
  fallback lokal untuk operasi yang tidak didukung. Grouping lokal tersedia lewat
  `getGroups()`.
- 28d20e2: Column reorder: drag header dengan indikator drop, keyboard Alt+ArrowLeft/Right,
  pengumuman live region, `onColumnReorder`, serta helper `applyColumnOrder`,
  `moveColumn`, `moveColumnTo`, dan `visibleColumnIds`.
- a851727: Column resize: handle separator di header, interaksi pointer + keyboard dengan
  clamp min/max, preview lebar di header/baris, `onColumnResize`, serta helper
  `attachColumnResize`/`clampColumnWidth`.
- 475e2a3: Row template dan group template: `rowTemplate` mengganti seluruh sel baris
  (role gridcell span penuh), `groupTemplate` mengganti isi baris grup; detail
  template sudah tersedia dari DG-068. Adapter menerima kedua prop.
- 3e7f973: Row renderer: `createRowRenderer` dengan virtualisasi baris, daur ulang node,
  `aria-rowindex` absolut, sel via `calculateCellValue`, dan scroll anchoring saat
  data berubah.
- 9953130: RTL penuh: adapter menerima `rtl`; navigasi panah, resize kolom, dan reorder
  keyboard mengikuti arah visual; panel filter/chooser diposisikan dari sisi
  kanan anchor. Semua CSS memakai properti logis. Test RTL core + E2E + visual.
- 2bedbbb: Search panel: `createSearchPanel` dengan debounce, scope kolom, tombol
  bersihkan/Escape, `GridView.searchPanel`, opsi `searchDebounceMs`/
  `searchFields`/`onSearchChange`, dan placeholder via `messages`.
- e984910: Selection model DataGrid: `createSelectionModel` — key-based, mode
  none/single/multiple, range, select-all halaman/semua (`SUI-DG-009` bila store
  tidak mendukung), rekonsiliasi setelah reload, dan event `selectionChanged`.
- 732b6c3: Selection view: kolom checkbox sintetis (`createSelectionColumn`), mode
  single/multiple, Shift+klik range, select-all halaman dengan indeterminate,
  `onSelectionChange`, dan `GridView.setSelection`/`selectionColumn`.
- 5db2c30: Struktur semantik grid: host visual dipisahkan dari elemen `role="grid"` yang
  kini hanya berisi rowgroup (chrome seperti search/pager/live region berada di
  host), sehingga scan axe tidak lagi menemukan `aria-required-children`.
  Menambah properti `GridView.host`; `element` tetap elemen grid semantik.
- 64a37d0: Sort model DataGrid: `toggleSort` (single/multi, siklus asc → desc → none),
  `nextSortDirection`, `sortIndexFor`, `sortDirectionFor`, `clearSort`, dan
  `applyGridSort` dengan collator serta null di akhir.
- 53d3888: Sorting UX: reset semua sort via Ctrl/Cmd+klik atau `GridView.clearSorting()`,
  multi-sort keyboard (Shift+Enter), pengumuman live region untuk sort tunggal/
  multi/reset, dan pembersihan descriptor saat kolom tidak lagi tersedia.
- 4abcdc1: State store DataGrid: `createGridStateStore` (immutable, transaksi batch,
  transisi status data, snapshot versioned), `createDefaultState`, dan selector
  `selectSelectedKeySet`, `selectHiddenColumns`, `selectIsFiltered`,
  `selectPageCount`.
- edd250d: State grid: `createStatusView` dan `GridView.setStatus` untuk loading, empty,
  no-data, dan error (role status/alert, spinner dengan reduced-motion, retry
  opsional) tanpa menghapus baris lama.
- bcdc028: Summary engine: `computeSummary`, `computeGroupSummary`, dan `formatSummary`
  (locale, `displayFormat`, `customizeText`) dengan isolasi error formatter.
  Nilai dikunci per kolom (satu summary per kolom).
- 3720d15: Summary footer: `createSummaryFooter` (total per kolom, locale, displayFormat,
  customizeText, isolasi error), opsi `summaryItems`/`summaryRows`/`summaryLocale`,
  dan `GridView.setSummaryRows` dengan footer sticky.
- e48ce8e: Integrasi template bridge: `cellTemplate` dan `headerCellTemplate` di sel/grid
  dengan lifecycle mount/update/dispose, daur ulang baris, isolasi error
  (`onTemplateError`), dan opsi terkait pada GridView/row renderer.
- c88d409: Validation engine sync/async (`createValidationEngine`, `required`, `minLength`,
  `pattern`, `email`, `numberRange`), integrasi ke editing model (blokir simpan +
  `onValidationFailed`/`getValidationErrors`) dan form editor (aria-busy,
  simpan dinonaktifkan saat validasi berjalan).

### Patch Changes

- f5066ec: Sinkronkan konstanta `VERSION`/`*_VERSION` dengan `1.0.0-rc.0`; tambahkan
  pemeriksaan CI `check:versions` dan API report final.
- 6d0a5fa: Rapikan validator string (hapus opsi `allowEmpty` yang tidak dipakai) dan
  tambah test untuk menutup validator per tipe, sehingga coverage model/data
  mencapai ≥ 90% baris (model 97,0%, data 95,6%).
- 49d3702: Perbaiki layout filter row: header/footer rowgroup kini bertumpuk vertikal
  (sebelumnya header row dan filter row berjajar horizontal), dan filter row
  memakai placeholder untuk kolom non-filter (termasuk kolom seleksi) agar input
  sejajar dengan header.
- c54d44b: Header filter panel mendapat CSS yang hilang (`position: fixed`, lebar, list,
  tombol) dan posisinya di-clamp agar tetap di dalam viewport; sebelumnya panel
  jatuh ke aliran dokumen di bawah halaman. Test menambahkan verifikasi posisi.
- f3ac577: Perf: cache hasil grouping per array baris sehingga expand/collapse tidak
  membangun ulang grup 100k; benchmark 100k (mount/scroll/sort/filter/group/
  toggle/heap) dan gate CI ditambahkan.
- 11f1742: Perbaiki baris pool yang masih tampil setelah dataset menyusut (CSS `[hidden]`
  kalah oleh `display:flex`), panel header filter yang tertutup footer
  (z-index), dan resize kolom yang tidak memperbarui lebar sel baris/spacer
  (event `simpleui:column-resize` + override lebar di row renderer).
- 8784943: Perbaiki layout scroll: header/footer tidak lagi sticky horizontal (sehingga
  sejajar dengan baris saat scroll horizontal), `scrollbar-gutter` mencegah
  scrollbar horizontal palsu, dan area footer tidak menutupi baris terakhir.
  Keyboard: Space/Enter pada sel seleksi mencentang checkbox; header filter
  mendukung Escape, focus trap Tab, dan mengembalikan fokus ke tombol.
- 3ec1e7a: Stabilkan budget perf 100k di CI: ambang lokal (100/175/750 ms) tetap, CI
  memakai margin 6× untuk variasi runner. Test coverage model/data ditambah
  (lookup resolver) agar gate DG-080 konsisten.
- 757c40d: Test performa model 100.000 baris sebagai bukti gate G-DG1 (load, filter,
  sort multi-kolom, grouping) dengan budget docs/00 §8.2.
- c78bae4: Lebar kolom hasil resize kini disimpan oleh header controller dan dipakai saat
  header dirender ulang (sorting/filter), sehingga lebar tidak kembali ke nilai
  awal. Test regresi resize → sort ditambahkan.
- 72d9d49: Perbaiki search panel yang tidak pernah ditempel ke DOM: panel kini di-`prepend`
  ke host grid saat `searchPanel: true` (ditemukan oleh parity suite).
- 97aa10b: Search panel mendapat `aria-label="Pencarian data"` agar landmark pencarian
  memiliki nama bermakna (temuan saat menyusun accessibility snapshot).
- 1e90fb1: Hardening keamanan: korpus XSS/fuzz deterministik untuk sel/caption/summary,
  uji CSV/XLSX formula guard, state korup/oversize, filter injection, static
  hygiene (tanpa innerHTML/eval), dan E2E CSP `script-src 'self'` tanpa inline
  script.
- 88349dd: Test kontrak token visual DataGrid (DG-003): memastikan seluruh token yang
  dipakai spesifikasi visual tersedia di paket tema sebelum CSS grid dibuat.
- 96f3244: Parity suite DG-054 mencapai 40 skenario × 4 adapter = 160 test. Adapter
  menambah props `status`/`statusMessage`/`locale`; row renderer menambah
  `setLocale`; skenario mencakup loading/error, locale, theme, reorder, reload
  selection, duplicate key, prototype pollution, dan focus restoration.
- 4bfc8ac: Perbaikan artefak rilis: `LICENSE` dan `NOTICE` kini ikut terkemas di tarball,
  dan `@simpleuijs/theme` mendapat `publishConfig.access: public` agar scoped
  package tidak terpublish sebagai restricted.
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

- a6852a4: Tipe publik DataGrid sebagai kontrak DG-002: `DataGridOptions`, `ColumnOptions`,
  payload event, `DataGridApi`, `DataSourceInput`,.
  Nama mengikuti `camelCase` sesuai dokumen API. Implementasi kelas menyusul DG-010.
- 4db20b3: Pola ARIA grid: `aria-label` (opsi `label`), `aria-multiselectable`, status
  `aria-selected` per baris (subscribe ke perubahan seleksi), `aria-busy` saat
  loading, serta pengumuman live region untuk seleksi dan posisi fokus keyboard.
  Adapter meneruskan `isSelected`/`selectionChanges`/`liveElement`.
- ffe5e9f: Batch edit & dirty tracking: `stage/revert/revertAll/getChanges/getDirtyKeys/
getDirtyCells/subscribe` pada editing model, serta toolbar `createBatchActions`
  dengan jumlah perubahan, simpan semua, batalkan semua, dan status live.
- 77a3ee7: Cell renderer: `formatCellValue`/`formatRowCell` (number, decimal, percent,
  currency, date, boolean, locale; placeholder `—` untuk null), `cellValueFor`,
  `setCellText` teks-murni, dan opsi `locale`/`emptyText` pada row renderer.
- abbfa68: Column chooser: `createColumnChooser` (panel visibilitas + tampilkan semua),
  opsi `columnChooser`/`hiddenColumns`/`onVisibilityChange`, `GridView.setHiddenColumns`,
  dan integrasi ke kolom header/filter/search.
- b7f6fe6: Column model: `normalizeColumnModel` dengan id stabil, band bertingkat,
  visibility, resolusi lebar min/max, alignment per dataType, serta helper
  `flattenColumns`, `getVisibleColumns`, `findColumnById`, `countHeaderRows`.
  Id duplikat ditolak dengan `SUI-DG-002`.
- 0683643: Column virtualizer: `computeColumnLayout` (prefix sum + binary search, overscan,
  kolom fixed kiri/kanan dengan offset sticky, shadow tepi) dan integrasi ke
  header/row renderer serta `@simpleuijs/datagrid/styles.css`.
- fc00bff: Context menu: `attachContextMenu` (klik kanan / Shift+F10 / ContextMenu), aksi
  salin sel dan baris dengan `guardClipboardText`/`tsvCell`, fallback clipboard,
  Escape/klik luar, dan opsi `contextMenu` pada GridView.
- 1c7428c: DataController: `createDataController` mengintegrasikan state grid dengan
  `ArrayStore`/`DataStore` — load sesuai sort/filter/page, abort permintaan lama,
  pemetaan error ke `SUI-DG-004`, event data, dan `getRowByKey`/`getKey`.
- d570848: Model editing `createEditingModel`: draft per baris, transaksi batch, event
  cancelable (`onEditingStart`/`onRowUpdating`), strategi optimistic/pessimistic,
  rollback lokal saat gagal, serta add/remove dengan flag izin.
- d48e7c6: Editor sel/baris (`createCellEditor`): dblclick/F2, Enter commit, Escape cancel,
  Tab antar-sel row mode, commitOnBlur, input sesuai tipe data, dan event
  `onStart`/`onCommit`/`onCancel`. Adapter menerima prop `editing`.
- 1401c23: Normalisasi error dan retry: `classifyError`, `toGridError`,
  `describeGridError`, `isRetryable`, `isAbortError`, pesan aman per kode, serta
  `getError`/`canRetry`/`retry` pada DataController (abort bukan error).
- d6c74cc: Excel export OOXML minimal (`exportExcel`/`downloadExcel`) tanpa dependensi:
  ZIP store writer, inline string (tidak ada formula sehingga aman dari formula
  injection), tipe angka/boolean, escape XML, sanitasi nama sheet/file, dan
  pembuangan karakter kontrol.
- 9ce367f: CSV export: `exportCsv` (header caption, kolom terlihat, CRLF, delimiter,
  `calculateCellValue`, Date ISO), guard formula dari core, `sanitizeFilename`
  untuk nama file aman, dan `downloadCsv` dengan BOM UTF-8.
- b02799a: Filter pipeline DataGrid: `operatorsForType`, `defaultOperatorForType`,
  `buildFilterCondition`, `buildFilterRow`, `buildSearchFilter`,
  `validateGridFilter`, dan `applyGridFilter` — AST tertutup, batas
  kedalaman/node/`in`, serta validasi operand per tipe kolom (`SUI-DG-001`).
- be49c03: Filter row: input dan operator per `dataType`, penggabungan kondisi `and`,
  `onFilterChange`, `GridView.setFilterValue`, dukungan controlled, dan test
  browser untuk commit Enter/change serta konversi nilai.
- 50d44ca: Fixed columns/bands: baris header band dengan `aria-colspan`, shadow header
  konsisten (`header-cell--shadow` + `cell--shadow`), dan shadow sel baris
  diperbarui saat scroll horizontal. Fixed column RTL tetap sejajar.
- cd5b8d9: Focus model DataGrid: `createFocusModel` — sel aktif, navigasi panah dengan
  clamp, Home/End per baris/grid, roving tabindex, DOM id aman, dan pemulihan
  fokus setelah reload.
- 04e8170: Popup/form editor: `createFormEditor` dengan dialog modal, field dari kolom,
  validasi sync, pesan error `aria-invalid`/`aria-describedby`, focus trap,
  Escape/cancel, pengembalian fokus, dan mode `form` lewat `onFormRequest`.
- 570e275: Kerangka DOM GridView: `createGridView` (role grid, header sticky, viewport +
  spacer, footer, live region, RTL, update setRowCount/setColumns) serta
  `@simpleuijs/datagrid/styles.css` hasil build Lightning CSS.
- 43636d1: Group summary: baris grup menampilkan `groupSummaryItems` (sum/avg/min/max/
  count) dan `customizeText`, termasuk locale dan fallback `—` saat formatter
  gagal. Adapter menerima prop `groupSummaryItems`.
- 42d2a58: Grouping DataGrid: `groupRows` (hierarkis multi-field, key stabil, batas
  `maxGroupCount` per level), `groupKey`, dan `flattenGroups` untuk header grup

  - baris sesuai state ekspansi.

- 8888f97: Grouping UI: baris grup dengan `aria-expanded`, toggle expand/collapse
  (klik/tombol), `setGrouping`, `toggleGroup`, dan label jumlah baris. Adapter
  menerima `groupBy`/`expandedGroups`/`onGroupToggle`.
- bda59e2: Header renderer: `aria-sort` (ascending/descending/none), indikator arah dan
  urutan multi-sort, penanda filter aktif, klik/shift-klik memakai `toggleSort`,
  serta `setSorting`/`setFilteredColumns` pada GridView.
- 48475b7: Header filter: panel nilai unik dengan pencarian, blanks, pilih semua/
  kosongkan, apply/clear, `in`/`eq null`, positioning dan focus management,
  serta integrasi `onFilterChange` dan `getUniqueValues`.
- 17e40f7: Header dan footer dipindah ke luar area scroll vertikal: hanya body yang
  di-scroll, scroll horizontal disinkronkan via `scrollLeft`, sehingga footer
  tidak menutupi baris terakhir dan header tetap sejajar tanpa scrollbar palsu.
  Area scroll kini `role="rowgroup"` dan fokusabel untuk keyboard.
- cd5cc36: Identitas key DataGrid: `createKeyResolver` (tunggal/composite/fungsi),
  `encodeKey`, `keyToDomId`, `buildKeyIndex`, dan `assertUniqueKeys` — key
  duplikat `SUI-DG-002`, key hilang `SUI-DG-003`.
- f4a7254: Keyboard navigation: `attachGridKeyboard` dengan panah, Home/End,
  Ctrl/Cmd+Home/End, PageUp/PageDown, roving tabindex, perpindahan header ↔
  baris, fokus ke sel virtual (auto-scroll), dan opsi `focus` pada row renderer.
- a8db4d1: Lookup column: opsi `lookup` (store/valueExpr/textExpr), cache label async di
  sel, dan editor combobox dengan remote search/debounce. `createLookupResolver`
  dapat dipakai langsung untuk lookup kustom.
- da9851f: Master-detail: baris detail full-width dengan load async, state loading/error,
  template kustom, toggle `aria-expanded`, dan `setDetailExpanded`/`toggleDetail`.
  Adapter menerima prop `masterDetail`.
- 18c158e: Normalisasi opsi DataGrid: `normalizeDataGridOptions` dengan default aman,
  validasi tipe/rentang, penolakan opsi tak dikenal (`SUI-DG-001`), serta
  `DataGridError`/`isDataGridError` untuk kode `SUI-DG-001…010`.
- c9ba450: Pager: `createPager` dengan prev/next, ukuran halaman, status total diketahui
  maupun mode next-page (`totalCount` null + `itemCount`), `GridView.pager`,
  `onPageChange`, dan `setPaging`.
- 3da47d1: Paging dan virtual scroll: `pageCountFor`, `createPageInfo`, `pageRange`,
  `clampPageIndex`, `pageForRowIndex`, `skipForPage`, `hasNextPage`, serta
  `createVirtualScroll` di atas `Virtualizer` core.
- a111618: Persistensi state DataGrid: `createStatePersistence` dengan snapshot versioned,
  migrasi v0 → v1, autosave debounce, batas ukuran, dan penolakan state
  korup/versi lebih baru (`SUI-DG-008`).
- 4a84354: State persistence UI: `createPersistenceControls` (simpan/reset + live status),
  storage adapter `createMemoryStorage`/`createLocalStorageAdapter`/
  `createSessionStorageAdapter` dengan fallback aman, dan snapshot v2 yang
  menyertakan `expandedGroups` (migrasi v1→v2 otomatis).
- 911397a: Print: stylesheet print (sembunyikan chrome, baris tidak terpotong, layout
  statis) dan `createPrintView`/`printGrid` untuk tabel statis semua baris dengan
  header berulang dan page break tiap N baris.
- 85c10d6: `DataController` mendukung `remoteOperations` (`'auto' | boolean | object`)
  untuk pushdown filter/sort/group/page sesuai capabilities store, dengan
  fallback lokal untuk operasi yang tidak didukung. Grouping lokal tersedia lewat
  `getGroups()`.
- 28d20e2: Column reorder: drag header dengan indikator drop, keyboard Alt+ArrowLeft/Right,
  pengumuman live region, `onColumnReorder`, serta helper `applyColumnOrder`,
  `moveColumn`, `moveColumnTo`, dan `visibleColumnIds`.
- a851727: Column resize: handle separator di header, interaksi pointer + keyboard dengan
  clamp min/max, preview lebar di header/baris, `onColumnResize`, serta helper
  `attachColumnResize`/`clampColumnWidth`.
- 475e2a3: Row template dan group template: `rowTemplate` mengganti seluruh sel baris
  (role gridcell span penuh), `groupTemplate` mengganti isi baris grup; detail
  template sudah tersedia dari DG-068. Adapter menerima kedua prop.
- 3e7f973: Row renderer: `createRowRenderer` dengan virtualisasi baris, daur ulang node,
  `aria-rowindex` absolut, sel via `calculateCellValue`, dan scroll anchoring saat
  data berubah.
- 9953130: RTL penuh: adapter menerima `rtl`; navigasi panah, resize kolom, dan reorder
  keyboard mengikuti arah visual; panel filter/chooser diposisikan dari sisi
  kanan anchor. Semua CSS memakai properti logis. Test RTL core + E2E + visual.
- 2bedbbb: Search panel: `createSearchPanel` dengan debounce, scope kolom, tombol
  bersihkan/Escape, `GridView.searchPanel`, opsi `searchDebounceMs`/
  `searchFields`/`onSearchChange`, dan placeholder via `messages`.
- e984910: Selection model DataGrid: `createSelectionModel` — key-based, mode
  none/single/multiple, range, select-all halaman/semua (`SUI-DG-009` bila store
  tidak mendukung), rekonsiliasi setelah reload, dan event `selectionChanged`.
- 732b6c3: Selection view: kolom checkbox sintetis (`createSelectionColumn`), mode
  single/multiple, Shift+klik range, select-all halaman dengan indeterminate,
  `onSelectionChange`, dan `GridView.setSelection`/`selectionColumn`.
- 5db2c30: Struktur semantik grid: host visual dipisahkan dari elemen `role="grid"` yang
  kini hanya berisi rowgroup (chrome seperti search/pager/live region berada di
  host), sehingga scan axe tidak lagi menemukan `aria-required-children`.
  Menambah properti `GridView.host`; `element` tetap elemen grid semantik.
- 64a37d0: Sort model DataGrid: `toggleSort` (single/multi, siklus asc → desc → none),
  `nextSortDirection`, `sortIndexFor`, `sortDirectionFor`, `clearSort`, dan
  `applyGridSort` dengan collator serta null di akhir.
- 53d3888: Sorting UX: reset semua sort via Ctrl/Cmd+klik atau `GridView.clearSorting()`,
  multi-sort keyboard (Shift+Enter), pengumuman live region untuk sort tunggal/
  multi/reset, dan pembersihan descriptor saat kolom tidak lagi tersedia.
- 4abcdc1: State store DataGrid: `createGridStateStore` (immutable, transaksi batch,
  transisi status data, snapshot versioned), `createDefaultState`, dan selector
  `selectSelectedKeySet`, `selectHiddenColumns`, `selectIsFiltered`,
  `selectPageCount`.
- edd250d: State grid: `createStatusView` dan `GridView.setStatus` untuk loading, empty,
  no-data, dan error (role status/alert, spinner dengan reduced-motion, retry
  opsional) tanpa menghapus baris lama.
- bcdc028: Summary engine: `computeSummary`, `computeGroupSummary`, dan `formatSummary`
  (locale, `displayFormat`, `customizeText`) dengan isolasi error formatter.
  Nilai dikunci per kolom (satu summary per kolom).
- 3720d15: Summary footer: `createSummaryFooter` (total per kolom, locale, displayFormat,
  customizeText, isolasi error), opsi `summaryItems`/`summaryRows`/`summaryLocale`,
  dan `GridView.setSummaryRows` dengan footer sticky.
- e48ce8e: Integrasi template bridge: `cellTemplate` dan `headerCellTemplate` di sel/grid
  dengan lifecycle mount/update/dispose, daur ulang baris, isolasi error
  (`onTemplateError`), dan opsi terkait pada GridView/row renderer.
- c88d409: Validation engine sync/async (`createValidationEngine`, `required`, `minLength`,
  `pattern`, `email`, `numberRange`), integrasi ke editing model (blokir simpan +
  `onValidationFailed`/`getValidationErrors`) dan form editor (aria-busy,
  simpan dinonaktifkan saat validasi berjalan).

### Patch Changes

- 6d0a5fa: Rapikan validator string (hapus opsi `allowEmpty` yang tidak dipakai) dan
  tambah test untuk menutup validator per tipe, sehingga coverage model/data
  mencapai ≥ 90% baris (model 97,0%, data 95,6%).
- 49d3702: Perbaiki layout filter row: header/footer rowgroup kini bertumpuk vertikal
  (sebelumnya header row dan filter row berjajar horizontal), dan filter row
  memakai placeholder untuk kolom non-filter (termasuk kolom seleksi) agar input
  sejajar dengan header.
- c54d44b: Header filter panel mendapat CSS yang hilang (`position: fixed`, lebar, list,
  tombol) dan posisinya di-clamp agar tetap di dalam viewport; sebelumnya panel
  jatuh ke aliran dokumen di bawah halaman. Test menambahkan verifikasi posisi.
- f3ac577: Perf: cache hasil grouping per array baris sehingga expand/collapse tidak
  membangun ulang grup 100k; benchmark 100k (mount/scroll/sort/filter/group/
  toggle/heap) dan gate CI ditambahkan.
- 11f1742: Perbaiki baris pool yang masih tampil setelah dataset menyusut (CSS `[hidden]`
  kalah oleh `display:flex`), panel header filter yang tertutup footer
  (z-index), dan resize kolom yang tidak memperbarui lebar sel baris/spacer
  (event `simpleui:column-resize` + override lebar di row renderer).
- 8784943: Perbaiki layout scroll: header/footer tidak lagi sticky horizontal (sehingga
  sejajar dengan baris saat scroll horizontal), `scrollbar-gutter` mencegah
  scrollbar horizontal palsu, dan area footer tidak menutupi baris terakhir.
  Keyboard: Space/Enter pada sel seleksi mencentang checkbox; header filter
  mendukung Escape, focus trap Tab, dan mengembalikan fokus ke tombol.
- 3ec1e7a: Stabilkan budget perf 100k di CI: ambang lokal (100/175/750 ms) tetap, CI
  memakai margin 6× untuk variasi runner. Test coverage model/data ditambah
  (lookup resolver) agar gate DG-080 konsisten.
- 757c40d: Test performa model 100.000 baris sebagai bukti gate G-DG1 (load, filter,
  sort multi-kolom, grouping) dengan budget docs/00 §8.2.
- c78bae4: Lebar kolom hasil resize kini disimpan oleh header controller dan dipakai saat
  header dirender ulang (sorting/filter), sehingga lebar tidak kembali ke nilai
  awal. Test regresi resize → sort ditambahkan.
- 72d9d49: Perbaiki search panel yang tidak pernah ditempel ke DOM: panel kini di-`prepend`
  ke host grid saat `searchPanel: true` (ditemukan oleh parity suite).
- 97aa10b: Search panel mendapat `aria-label="Pencarian data"` agar landmark pencarian
  memiliki nama bermakna (temuan saat menyusun accessibility snapshot).
- 1e90fb1: Hardening keamanan: korpus XSS/fuzz deterministik untuk sel/caption/summary,
  uji CSV/XLSX formula guard, state korup/oversize, filter injection, static
  hygiene (tanpa innerHTML/eval), dan E2E CSP `script-src 'self'` tanpa inline
  script.
- 88349dd: Test kontrak token visual DataGrid (DG-003): memastikan seluruh token yang
  dipakai spesifikasi visual tersedia di paket tema sebelum CSS grid dibuat.
- 96f3244: Parity suite DG-054 mencapai 40 skenario × 4 adapter = 160 test. Adapter
  menambah props `status`/`statusMessage`/`locale`; row renderer menambah
  `setLocale`; skenario mencakup loading/error, locale, theme, reorder, reload
  selection, duplicate key, prototype pollution, dan focus restoration.
- 4bfc8ac: Perbaikan artefak rilis: `LICENSE` dan `NOTICE` kini ikut terkemas di tarball,
  dan `@simpleuijs/theme` mendapat `publishConfig.access: public` agar scoped
  package tidak terpublish sebagai restricted.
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
