# @simpleuijs/core

## 1.5.0

### Patch Changes

- 966f3c4: Rilis `1.4.0`: rilis minor karena permukaan publik PivotGrid bertambah — adapter React, Vue, Angular, dan vanilla (termasuk plugin jQuery `simpleuiPivotGrid`) mengekspor komponen/factory PivotGrid beserta tipe propsnya, `@simpleuijs/pivotgrid` mengekspor opsi `cellTemplate` dan tipe `PivotCellTemplateContext`, serta adapter Vue menambah slot scoped `#cell`. Seluruh 11 paket pada fixed group naik bersama ke `1.4.0`. Changeset ini juga menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta `VERSION`). Publish dilakukan terpisah lewat tag `v1.4.0`, bukan oleh PR ini.

## 1.4.0

### Patch Changes

- 7c57bf5: Rilis `1.3.0`: rilis minor PivotGrid karena `@simpleuijs/pivotgrid` mengekspor factory publik baru `createPivotGrid<T>(options, container?)` beserta tipe `PivotGridApi` dan tipe event terkait, di atas API state/ekspansi, opsi/lifecycle, dan event renderer yang menjadi fondasinya. Renderer internal dan modul view tetap tidak diekspor. Seluruh 11 paket pada fixed group naik bersama ke `1.3.0`. Changeset ini juga menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta `VERSION`). Publish dilakukan terpisah lewat tag `v1.3.0`, bukan oleh PR ini.

## 1.3.0

### Patch Changes

- 7ee1de5: Rilis `1.2.1`: patch PivotGrid yang mencakup PV-012 (penanda visual subtotal/grand total di renderer), PV-013 (field chooser keyboard + drag pointer, dialog modal a11y, integrasi renderer), dan PV-016 (format state versi 1 dengan fields + persistensi fields di renderer). Seluruh perubahan masih bersifat internal/implementasi renderer PivotGrid: tidak ada simbol publik baru yang diekspor, sehingga rilis ini `patch`. Seluruh 11 paket pada fixed group naik bersama ke `1.2.1`. Changeset ini juga menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta `VERSION`). Publish dilakukan terpisah lewat tag `v1.2.1`, bukan oleh PR ini.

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

## 1.2.0

### Patch Changes

- eba9281: Rilis `1.1.2`: modul internal PivotGrid untuk layout tree/ekspansi (PV-008) dan
  windowing viewport/header (PV-009), tanpa perubahan API publik. Tidak ada ekspor
  baru dari entry point, sehingga tingkat rilisnya `patch` (bukan `minor`).
  Seluruh 11 paket pada fixed group naik bersama ke `1.1.2`. Changeset ini juga
  menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta
  `VERSION`). Publish dilakukan terpisah lewat tag `v1.1.2`, bukan oleh PR ini.

## 1.1.2

### Patch Changes

- aaca493: Perbaiki rilis `1.1.0`: `@simpleuijs/vanilla@1.1.0` tidak dapat diinstal karena
  tarball-nya tidak tersedia di registry
  (`https://registry.npmjs.org/@simpleuijs/vanilla/-/vanilla-1.1.0.tgz`
  mengembalikan HTTP 404 `{"error":"Not found"}`). Versi `1.1.0` tidak dapat
  diterbitkan ulang, sehingga seluruh 11 paket pada fixed group naik ke `1.1.1`
  dan menerbitkan ulang konten yang sama. Publish dilakukan terpisah lewat tag
  `v1.1.1`, bukan oleh PR ini.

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

## 1.1.0

### Patch Changes

- 0478e9a: Perbaikan filter null dan isolasi abort cache di core; header saat scroll
  horizontal, key editor mengikuti `keyExpr`, dan latar opak kolom fixed di
  DataGrid; `viewOptions.hiddenColumns` kini dihormati keempat adapter sejak
  render pertama; cube builder sparse dengan subtotal dan grand total (PV-005).
- f5066ec: Sinkronkan konstanta `VERSION`/`*_VERSION` dengan rilis stabil `1.0.0` dan
  perbarui API report.
- a4d5687: Catat rilis stabil 1.0.0: API report final, workflow Release/CDN, dan smoke
  test empat adapter.
- f29c791: Ganti scope npm dari `@simpleui/*` ke `@simpleuijs/*` karena organisasi
  `simpleui` sudah dipakai; semua impor, dokumentasi, contoh, dan paket
  diselaraskan.

## 1.0.0

### Major Changes

- f5066ec: SimpleUI 1.0.0-rc.0: API publik pertama untuk core, theme, DataGrid, dan empat
  adapter (React 19, Vue 3.5, Angular 22, vanilla). Menyertakan model/data,
  virtualisasi, editing/validasi, grouping, master-detail, export CSV/XLSX,
  print, RTL, aksesibilitas, keamanan, dokumentasi 40 demo, dan API report.

### Minor Changes

- 597b067: Modul aksesibilitas: `RovingTabindex`, `FocusTrap` dan `getFocusable`,
  `Announcer` dengan throttle dan satu live region per instance, serta helper
  keyboard murni `nextIndex`, `isNavigationKey`, `isActivationKey`, `isEscapeKey`.
- 7107e68: Kernel komponen: `ComponentKernel` dengan lifecycle eksplisit
  (create → mount → render → dispose), opsi yang divalidasi, event bertipe lewat
  `Emitter`, dan pembersihan resource lewat `DisposableBag`. Menambahkan
  `SimpleUIError` dengan kode stabil `SUI-CORE-001..003`, `mergeOptions`, dan
  `isDevMode`.
- ce46aa3: Data layer: `ArrayStore`, `CustomStore`, `CachedStore` (LRU + TTL + dedupe +
  invalidasi), pipeline query lokal (filter AST tertutup, sort stabil, paging,
  agregasi), helper timeout/abort, serta `DataError` dengan kode
  `SUI-DATA-001…010`.
- 7e0aaac: Utilitas DOM: `createElement`, `setAttributes` (menolak handler `on*` dan URL
  `javascript:`), `classNames`, `toggleClass`, `setStyle`/`setStyles` lewat CSSOM,
  `getScrollParent`, dan `scrollIntoViewIfNeeded`.
- c41c117: Layanan locale (`createLocaleService`) dengan katalog pesan default, plural via
  `Intl.PluralRules`, format angka/tanggal/mata uang yang di-cache, deteksi arah
  RTL, dan pseudo-locale `en-XA`. Menambahkan `formatMessage`, `resolvePlural`,
  `isRtlLocale`, `getDirection`, dan kode error `SUI-I18N-001`.
- c0bba44: Layout service (`createLayoutService`, `measureElement`) berbasis ResizeObserver
  dengan observer yang dapat di-inject, pengiriman ukuran awal, dedupe perubahan,
  fallback tanpa ResizeObserver, dan pembersihan menyeluruh lewat `dispose()`.
- 73200c8: `sanitizeHtmlWithConfig` + tipe `SanitizerConfig` untuk konten first-party yang
  membutuhkan allowlist lebih luas (dipakai situs dokumentasi). `sanitizeHtml`
  publik tetap memakai allowlist tetap agar consumer tidak dapat melonggarkannya.
- 8feb290: Utilitas keamanan: `safeMerge` (anti prototype pollution, kedalaman terbatas),
  `safeUrl`/`safeImageUrl` (allowlist protokol, tolak userinfo & karakter
  kontrol), `sanitizeHtml`/`createSanitizer` (allowlist tetap, gagal tertutup
  tanpa DOM), `escapeCsvCell`/`toCsv` (anti formula injection), serta
  `SecurityError` dengan kode `SUI-SEC-001/002`.
- 01847a8: Reactive store (`createStore`) dengan `transaction` dan `subscribe`, selector
  memoized (`createSelector`), serta scheduler render/notifikasi
  (`createScheduler`, `yieldToMain`).
- 168d2d7: Template bridge: kontrak `TemplateContext`/`TemplateHandle`/`TemplateRenderer`,
  `createTemplateBridge` untuk template vanilla (callback) maupun handle adapter,
  dengan pelacakan handle, dispose idempoten, dan isolasi error template.
- 9a3aa36: Virtualizer (`Virtualizer`, `createVirtualizer`) untuk daftar besar: rentang
  render dengan overscan, `scrollToIndex` dengan perataan, `indexAt`/`offsetOf`,
  notifikasi perubahan rentang, plus benchmark 100.000 baris.

### Patch Changes

- f5066ec: Sinkronkan konstanta `VERSION`/`*_VERSION` dengan `1.0.0-rc.0`; tambahkan
  pemeriksaan CI `check:versions` dan API report final.
- 757c40d: Perbaikan performa filter teks: locale collator di-cache per instance, bukan
  dipanggil `resolvedOptions()` untuk setiap sel. Filter 100.000 baris turun dari
  ~248 ms menjadi ~12 ms.
- 4bfc8ac: Perbaikan artefak rilis: `LICENSE` dan `NOTICE` kini ikut terkemas di tarball,
  dan `@simpleuijs/theme` mendapat `publishConfig.access: public` agar scoped
  package tidak terpublish sebagai restricted.

## 1.0.0-rc.0

### Major Changes

- SimpleUI 1.0.0-rc.0: API publik pertama untuk core, theme, DataGrid, dan empat
  adapter (React 19, Vue 3.5, Angular 22, vanilla). Menyertakan model/data,
  virtualisasi, editing/validasi, grouping, master-detail, export CSV/XLSX,
  print, RTL, aksesibilitas, keamanan, dokumentasi 40 demo, dan API report.

### Minor Changes

- 597b067: Modul aksesibilitas: `RovingTabindex`, `FocusTrap` dan `getFocusable`,
  `Announcer` dengan throttle dan satu live region per instance, serta helper
  keyboard murni `nextIndex`, `isNavigationKey`, `isActivationKey`, `isEscapeKey`.
- 7107e68: Kernel komponen: `ComponentKernel` dengan lifecycle eksplisit
  (create → mount → render → dispose), opsi yang divalidasi, event bertipe lewat
  `Emitter`, dan pembersihan resource lewat `DisposableBag`. Menambahkan
  `SimpleUIError` dengan kode stabil `SUI-CORE-001..003`, `mergeOptions`, dan
  `isDevMode`.
- ce46aa3: Data layer: `ArrayStore`, `CustomStore`, `CachedStore` (LRU + TTL + dedupe +
  invalidasi), pipeline query lokal (filter AST tertutup, sort stabil, paging,
  agregasi), helper timeout/abort, serta `DataError` dengan kode
  `SUI-DATA-001…010`.
- 7e0aaac: Utilitas DOM: `createElement`, `setAttributes` (menolak handler `on*` dan URL
  `javascript:`), `classNames`, `toggleClass`, `setStyle`/`setStyles` lewat CSSOM,
  `getScrollParent`, dan `scrollIntoViewIfNeeded`.
- c41c117: Layanan locale (`createLocaleService`) dengan katalog pesan default, plural via
  `Intl.PluralRules`, format angka/tanggal/mata uang yang di-cache, deteksi arah
  RTL, dan pseudo-locale `en-XA`. Menambahkan `formatMessage`, `resolvePlural`,
  `isRtlLocale`, `getDirection`, dan kode error `SUI-I18N-001`.
- c0bba44: Layout service (`createLayoutService`, `measureElement`) berbasis ResizeObserver
  dengan observer yang dapat di-inject, pengiriman ukuran awal, dedupe perubahan,
  fallback tanpa ResizeObserver, dan pembersihan menyeluruh lewat `dispose()`.
- 73200c8: `sanitizeHtmlWithConfig` + tipe `SanitizerConfig` untuk konten first-party yang
  membutuhkan allowlist lebih luas (dipakai situs dokumentasi). `sanitizeHtml`
  publik tetap memakai allowlist tetap agar consumer tidak dapat melonggarkannya.
- 8feb290: Utilitas keamanan: `safeMerge` (anti prototype pollution, kedalaman terbatas),
  `safeUrl`/`safeImageUrl` (allowlist protokol, tolak userinfo & karakter
  kontrol), `sanitizeHtml`/`createSanitizer` (allowlist tetap, gagal tertutup
  tanpa DOM), `escapeCsvCell`/`toCsv` (anti formula injection), serta
  `SecurityError` dengan kode `SUI-SEC-001/002`.
- 01847a8: Reactive store (`createStore`) dengan `transaction` dan `subscribe`, selector
  memoized (`createSelector`), serta scheduler render/notifikasi
  (`createScheduler`, `yieldToMain`).
- 168d2d7: Template bridge: kontrak `TemplateContext`/`TemplateHandle`/`TemplateRenderer`,
  `createTemplateBridge` untuk template vanilla (callback) maupun handle adapter,
  dengan pelacakan handle, dispose idempoten, dan isolasi error template.
- 9a3aa36: Virtualizer (`Virtualizer`, `createVirtualizer`) untuk daftar besar: rentang
  render dengan overscan, `scrollToIndex` dengan perataan, `indexAt`/`offsetOf`,
  notifikasi perubahan rentang, plus benchmark 100.000 baris.

### Patch Changes

- 757c40d: Perbaikan performa filter teks: locale collator di-cache per instance, bukan
  dipanggil `resolvedOptions()` untuk setiap sel. Filter 100.000 baris turun dari
  ~248 ms menjadi ~12 ms.
- 4bfc8ac: Perbaikan artefak rilis: `LICENSE` dan `NOTICE` kini ikut terkemas di tarball,
  dan `@simpleuijs/theme` mendapat `publishConfig.access: public` agar scoped
  package tidak terpublish sebagai restricted.
