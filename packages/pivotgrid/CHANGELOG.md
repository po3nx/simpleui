# @simpleuijs/pivotgrid

## 1.5.0

### Minor Changes

- 37dde7e: Integrasikan formatter nilai ke renderer PivotGrid (PV-015 bagian 2): field area `data` dengan `format` kini menampilkan teks terformat (number/decimal/currency/percent/date) pada sel data, subtotal, dan grand total. Template sel tetap menerima nilai mentah; fallback error template memakai teks terformat. Opsi `locale` kini berefek pada format teks sel dan dipasang sebagai atribut `lang` root grid (tanpa opsi `locale`, teks default deterministik `en` dan tanpa `lang`). Tanpa `format`, perilaku teks lama dipertahankan.

### Patch Changes

- 325b334: Tambah harness parity PivotGrid generik (`@simpleuijs/testing/pivot-grid-parity`)
  dengan 41 skenario publik dan fixture deterministik untuk adapter React, Vue,
  Angular, dan vanilla, serta perbaikan windowing PivotGrid: scrollport managed
  berukuran auto tidak lagi memakai tinggi konten render sebelumnya saat
  update/ekspansi, sehingga baris baru tidak terpotong.
- facd625: Tambahkan formatter nilai murni internal untuk angka/tanggal (PV-015 bagian 1): `formatPivotValue` menangani `number`/`decimal`/`currency`/`percent`/`date` dengan default locale `en`, currency `USD`, tanggal UTC, fallback teks aman, dan cache formatter per locale/format. Formatter belum diintegrasikan ke renderer; opsi `locale` dan `field.format` belum berefek pada tampilan grid.
- 2822981: Tingkatkan aksesibilitas PivotGrid: live region mengumumkan hasil toggle ekspansi UI
  (klik/keyboard) dengan label hierarki tanpa mengumumkan inisialisasi, restore, scroll,
  atau method API; header memakai `aria-label` berhierarki (bukan `aria-level`/treegrid)
  sehingga member bernama sama di level berbeda dapat dibedakan; `aria-sort` tidak
  dipasang karena tidak ada sorting kolom interaktif; dan label field chooser/status
  diperjelas.
- 15d323e: Tingkatkan dukungan kontras paksa PivotGrid (`forced-colors: active`): permukaan, border, header, corner sticky, total, sel aktif, dialog, tombol, dan drop target memakai system colors (`Canvas`, `CanvasText`, `Highlight`, `HighlightText`, `ButtonText`, `GrayText`) sehingga tetap terbaca dan terbedakan; teks di atas latar `Highlight` memakai `HighlightText`; cincin fokus `:focus-visible` tetap terlihat untuk root grid, sel aktif, dialog, dan tombol. Uji browser mengemulasikan forced-colors lewat CDP dan memeriksa computed style serta axe 0 critical/serious.
- 966f3c4: Rilis `1.4.0`: rilis minor karena permukaan publik PivotGrid bertambah — adapter React, Vue, Angular, dan vanilla (termasuk plugin jQuery `simpleuiPivotGrid`) mengekspor komponen/factory PivotGrid beserta tipe propsnya, `@simpleuijs/pivotgrid` mengekspor opsi `cellTemplate` dan tipe `PivotCellTemplateContext`, serta adapter Vue menambah slot scoped `#cell`. Seluruh 11 paket pada fixed group naik bersama ke `1.4.0`. Changeset ini juga menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta `VERSION`). Publish dilakukan terpisah lewat tag `v1.4.0`, bukan oleh PR ini.
- Updated dependencies [966f3c4]
  - @simpleuijs/core@1.5.0

## 1.4.0

### Minor Changes

- b616591: Opsi publik `cellTemplate` kini berefek di renderer PivotGrid (template bridge
  bagian 1). Renderer memanggil template per sel data dengan container elemen sel
  dan konteks yang diperluas: `data`/`row` berisi baris sumber yang cocok dengan
  path baris (`[]` di mode cube), `value`, `rowPath`, `columnPath`, `measure`,
  `column` (field measure + caption), serta `index` indeks baris absolut. Handle
  template di-update saat sel yang sama dirender ulang, di-dispose saat sel keluar
  window, template diganti/dilepas lewat `option('cellTemplate', ...)`/`update`,
  atau grid di-destroy; error mount/update/dispose diisolasi ke teks default.
  Tanpa template, sel tetap memakai teks `textContent` seperti semula. Orkestrasi
  slot/template khusus adapter framework menyusul di PR berikutnya.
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

### Patch Changes

- 7c57bf5: Rilis `1.3.0`: rilis minor PivotGrid karena `@simpleuijs/pivotgrid` mengekspor factory publik baru `createPivotGrid<T>(options, container?)` beserta tipe `PivotGridApi` dan tipe event terkait, di atas API state/ekspansi, opsi/lifecycle, dan event renderer yang menjadi fondasinya. Renderer internal dan modul view tetap tidak diekspor. Seluruh 11 paket pada fixed group naik bersama ke `1.3.0`. Changeset ini juga menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta `VERSION`). Publish dilakukan terpisah lewat tag `v1.3.0`, bukan oleh PR ini.
- Updated dependencies [7c57bf5]
  - @simpleuijs/core@1.4.0

## 1.3.0

### Minor Changes

- 4500c07: Factory publik `createPivotGrid<T>(options, container?)` kini diekspor dari
  `@simpleuijs/pivotgrid` dan mengembalikan `PivotGridApi<T>` bertipe. Factory
  memetakan `PivotGridOptions` (dataSource array, fields, total, ekspansi,
  field chooser, stateStoring, dan callback `on*`) ke renderer, menolak
  `dataSource` non-array (`DataStore`/`PivotStore` remote belum didukung) dengan
  error jelas, dan menyediakan method state/ekspansi/lifecycle. Method
  `drillDown`, `exportToCsv`, dan `exportToExcel` masih melempar error eksplisit
  (PV-014/PV-019/PV-020); opsi `rtlEnabled`, `locale`, `cellTemplate`, `export`,
  dan `onExported` disimpan tanpa efek DOM. Tidak ada perubahan pada
  `src/api/types.ts`.

### Patch Changes

- 0f6bf35: Renderer internal PivotGrid mendapat langkah 2 ekspor renderer + API publik: `option(name, value?)`, `isDisposed`, `dispose()`, `refresh()`, `repaint()`, `beginUpdate()`/`endUpdate()`, `getDataSource()`, `getFieldArea()`, `getFieldValues()`, serta callback publik `onCellClick`, `onCellPrepared`, `onStateChanged`, dan `onDisposing`. Renderer masih internal (belum diekspor dari `src/index.ts`) dan belum ada perubahan simbol publik.
- 85bcc15: Renderer internal PivotGrid mendapat API state (`getState`, `state`, `resetState`) dan ekspansi imperatif (`expandAll`, `collapseAll`, `expandRow`, `collapseRow`, `expandColumn`, `collapseColumn`) sebagai langkah 1 ekspor renderer + API publik; renderer belum diekspor dari `src/index.ts` dan belum ada perubahan simbol publik.
- 7ee1de5: Rilis `1.2.1`: patch PivotGrid yang mencakup PV-012 (penanda visual subtotal/grand total di renderer), PV-013 (field chooser keyboard + drag pointer, dialog modal a11y, integrasi renderer), dan PV-016 (format state versi 1 dengan fields + persistensi fields di renderer). Seluruh perubahan masih bersifat internal/implementasi renderer PivotGrid: tidak ada simbol publik baru yang diekspor, sehingga rilis ini `patch`. Seluruh 11 paket pada fixed group naik bersama ke `1.2.1`. Changeset ini juga menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta `VERSION`). Publish dilakukan terpisah lewat tag `v1.2.1`, bukan oleh PR ini.
- Updated dependencies [7ee1de5]
  - @simpleuijs/core@1.3.0

## 1.2.1

### Patch Changes

- c443aef: Penanda visual + nama aksesibel subtotal/grand total pada renderer PivotGrid
  (PV-012). Baris body, sel header, dan sel data yang bersinggungan dengan total
  kini membawa kelas CSS yang diturunkan dari `kind` layout:
  `sui-pivot__row--subtotal`/`--grand-total`,
  `sui-pivot__header-cell--subtotal`/`--grand-total`, serta
  `sui-pivot__cell--row-total`/`--column-total`/`--total`/`--grand-total`.
  Stylesheet menandai batas total dengan bobot font lebih tebal dan border tebal
  di atas/kiri memakai token tema, sehingga pembeda tidak bergantung pada warna
  dan tetap terbedakan di tema kontras tinggi. Teks yang terlihat tidak berubah:
  subtotal tetap menampilkan `memberKey` dan grand total tetap label opsi
  `grandTotalLabel`. Subtotal mendapat `aria-label` berkonteks (mis.
  `"A (subtotal)"`), sedangkan grand total memakai label yang sama dengan teks
  terlihat; header total tidak pernah mendapat `aria-expanded`. Total tidak
  dipin/sticky — hanya header yang sticky. Posisi `grandTotalsPosition`
  `start`/`end` diverifikasi untuk poros baris dan kolom, termasuk saat window
  bergeser sampai ujung; tidak ditemukan bug urutan, jadi ditambahkan tes
  regresi. Renderer masih internal dan belum diekspor.
- b75cd58: Bagian kedua PV-013: dialog field chooser PivotGrid kini mendukung drag pointer
  antar-area dan reorder di dalam area dengan indikator drop-target serta validasi
  yang sama seperti keyboard (`movePivotField`/`reorderPivotField`). Dialog
  menjadi modal (`aria-modal="true"`) dengan focus trap Tab/Shift+Tab, fokus awal
  ke field pertama, klik di luar untuk menutup, `Escape` yang mengembalikan fokus
  ke pemicu, dan live region status yang mengumumkan hasil drop tanpa spam selama
  drag. Listerner global dilepas saat dialog ditutup atau `destroy()`. Belum
  termasuk integrasi renderer, tombol pembuka, rebuild cube, dan persistensi
  field (menyusul di 13c/16).
- 28cedc2: Bagian pertama PV-013: transformasi field dan dialog field chooser keyboard-only
  untuk PivotGrid. Modul model internal baru menyediakan `movePivotField`,
  `reorderPivotField`, `hidePivotField`, dan `showPivotField` sebagai fungsi murni
  yang mengembalikan `{ ok: true, fields }` atau `{ ok: false, error }`; hasil
  divalidasi ulang lewat aturan field model (minimal satu measure, maksimal 10
  level, maksimal 20 measure, area dikenal) tanpa menduplikasi batas. Komponen
  internal `createPivotFieldChooser` menampilkan field per area (row/column/data/
  filter/hidden) sesuai urutan array dan mendukung aksi keyboard: `Alt+Panah
Kiri/Kanan` memindah area, `Panah Atas/Bawah` menggeser urutan di dalam area,
  dan `Escape` menyembunyikan dialog. `onChange(nextFields)` hanya dipanggil untuk
  aksi sah; chooser tidak membangun ulang cube. Sembunyi memakai `area: 'hidden'`
  tanpa mengubah semantik `visible`. Belum termasuk drag, integrasi renderer,
  persistensi, dan focus trap (menyusul di 13b/16). Modul baru masih internal dan
  belum diekspor dari entry point paket.
- f7ec73e: Bagian ketiga PV-013: field chooser terintegrasi ke renderer PivotGrid. Renderer
  menerima opsi internal baru `data`, `fields`, `fieldChooser`, dan
  `onFieldsChange`; mode data membangun cube lewat `buildPivotCube` dan layout
  lewat `buildPivotLayout`, lalu membangun ulang keduanya saat field berubah.
  Tombol `Field chooser` dirender di toolbar saudara root grid (di luar
  `role="grid"`) hanya bila `fieldChooser.enabled` true serta `fields` dan `data`
  tersedia, dengan `aria-haspopup="dialog"`, `aria-expanded`, dan
  `aria-controls`. Dialog chooser dibuka lewat klik/keyboard, perubahan field
  memperbarui grid dan memanggil `onFieldsChange`, aksi invalid tidak mengubah
  grid, dan fokus kembali ke tombol pembuka saat dialog ditutup. Mode lama
  (`cube` saja) tidak berubah dan tidak menampilkan tombol.
- e70f374: Bagian kedua (terakhir) PV-016: renderer PivotGrid kini mempersistenkan state
  fields bersama ekspansi dalam satu payload. Saat konstruksi, bila
  `stateStoring.enabled` true dan payload tersimpan membawa `fields`, overlay
  `applyStoredFields` diterapkan ke definisi opsi `fields` SEBELUM cube/layout
  dibangun, sehingga mode data langsung merender baris/kolom sesuai
  area/urutan/`sortOrder`/`filterValues`/`visible` tersimpan; metadata definisi
  tetap dari opsi. Presedensi: opsi `fields` adalah definisi + state awal, storage
  menimpa state mutable untuk id yang dikenal, id tak dikenal dibuang tanpa error,
  dan definisi baru muncul di akhir. Tidak ada opt-out per field — pemanggil
  menonaktifkan lewat `stateStoring.enabled: false`. Semua penulisan (toggle
  ekspansi, perubahan field chooser, serta `update({ fields })`/`update({ data })`
  yang mereset layout) memakai debounce/flush yang sudah ada dan selalu
  menyertakan fields aktif, bukan `[]`; payload lama tanpa `fields` tetap dibaca
  dengan definisi opsi. Setelah layout terbentuk, path ekspansi yang bukan grup
  valid dipangkas lewat `pruneExpandedPaths` sehingga state tersimpan bersih.
  Mode cube tanpa `data` tetap meng-overlay model fields untuk payload, tetapi
  cube pemanggil tidak dibangun ulang sampai pemanggil memberi cube baru.
  `expandAll: false` + storage tetap mempertahankan presedensi restore yang ada.
  Renderer masih internal dan belum diekspor; `PivotGridApi.getState()/state()`
  publik belum diimplementasikan.
- 1cdcdf5: Bagian pertama PV-016: format state tersimpan PivotGrid versi 1 diperluas dan
  parser/serializer kompatibel mundur (modul internal `pivot-grid-state-format`).
  Payload baru berbentuk `{ version: 1, fields: [{ id, area, sortOrder?,
filterValues?, visible? }], expandedRows, expandedColumns }`; urutan `fields`
  adalah urutan field. Payload lama tanpa `fields` tetap diterima sebagai "state
  fields tidak tersimpan", `fields: []` sah, versi selain 1 ditolak, dan penulisan
  selalu memakai bentuk baru. Parser memvalidasi penuh dan menyaring payload
  malformed menjadi `null`: id unik non-kosong, area enum, `sortOrder` hanya
  `asc`/`desc`, `filterValues` array nilai JSON primitif, `visible` boolean,
  batas jumlah field (200), filter values per field (1000), panjang string, dan
  panjang JSON mentah; properti asing seperti metadata definisi diabaikan.
  `applyStoredFields` melakukan overlay state mutable by id, membuang id tak
  dikenal, menambahkan field definisi baru di akhir sesuai urutan definisi,
  mempertahankan metadata definisi, serta memvalidasi hasil lewat
  `validatePivotFields` dengan fallback ke definisi asli bila overlay membuat
  model tidak valid. `pruneExpandedPaths` membuang path ekspansi yang bukan grup
  valid. `pivot-grid-state.ts` memakai parser/serializer baru untuk membaca dan
  menulis state ekspansi; renderer belum menyimpan/memulihkan fields (itu
  PV-016 bagian 2).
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

### Minor Changes

- 1423980: Ekspor publik modul model PivotGrid untuk dasar renderer:

  - `buildPivotLayout` — tree baris/kolom, daftar entri visible, dan matriks
    header ber-span (`rowSpan`/`colSpan`).
  - `computePivotWindow` — perhitungan jendela baris/kolom virtualisasi.
  - `computePivotHeaderWindow` — pemotongan span header ke jendela + metadata
    sticky.

  Seluruh tipe pendukungnya (`PivotLayout`, `PivotHeaderCell`,
  `PivotHeaderGrid`, `PivotWindow`, `PivotHeaderWindow`, dan lain-lain) ikut
  diekspor. Renderer skeleton PV-010 masih internal dan belum diekspor.

### Patch Changes

- 19cba53: Navigasi keyboard dan a11y dasar renderer PivotGrid (PV-010 bagian 3b).
  Renderer kini memakai satu tab stop di root grid (`tabindex="0"`) dengan
  `aria-activedescendant` ke sel data ber-id stabil, mendukung panah, Home/End,
  Ctrl/Cmd+Home/End, dan PageUp/PageDown dengan penjepitan di tepi grid (tanpa
  membungkus), lalu menggulir sel aktif ke viewport pada mode scroll `managed`
  maupun `container`. Sel aktif ditandai `data-pivot-active` dan cincin fokus
  memakai token tema `--sui-focus-ring-*`; instruksi keyboard dipasang lewat
  `aria-describedby` dan live region `role="status"` hanya diumumkan saat
  navigasi keyboard (scroll biasa tidak mengumumkan apa pun). Ukuran konten
  scroll juga diperbaiki agar menyertakan band header sticky, sehingga baris dan
  kolom terakhir dapat digulir penuh ke dalam viewport. Enter/Space dan
  `aria-expanded` sengaja belum ada (milik PV-011). Renderer masih internal.
- 65bad8a: Sticky header dan sinkronisasi scroll pada renderer PivotGrid internal (PV-010
  bagian 2b): renderer mendengarkan `scroll` pada container, menggabungkan
  banyak event menjadi satu render per frame (`requestAnimationFrame`), mengisi
  spacer/layer sehingga scrollbar native mencerminkan `totalHeight`/`totalWidth`
  sebenarnya, serta memasang `position: sticky` + urutan z-index untuk band
  header kolom, header baris, dan corner. Listener dilepas dan frame tertunda
  dibatalkan saat `destroy()`; container yang belum terukur tetap dirender penuh
  tanpa listener. Renderer masih internal dan belum diekspor, jadi tidak ada
  perubahan perilaku publik.
- 300bf0b: Styling token tema dan scrollport renderer PivotGrid (PV-010 bagian 3a).
  Renderer kini mengirim stylesheet `@simpleuijs/pivotgrid/styles.css` (dibangun
  Lightning CSS seperti DataGrid) yang menata root, band header, corner, header
  baris/kolom, sel data, layer, dan spacer hanya lewat CSS variable token tema
  (`var(--sui-...)`), termasuk density dan mode gelap/kontras tinggi dari tema.
  Renderer juga dapat menjadi pengelola scrollport: root grid diberi `overflow:
auto` + ukuran dari opsi `height`/`width` (atau CSS variable
  `--sui-pivot-height`/`--sui-pivot-width`) sehingga pemanggil tidak wajib
  menyetel `overflow` sendiri. Bila container pemanggil sudah punya `overflow:
auto/scroll`, mode kompatibilitas 2b dipertahankan dan tidak ada scrollbar
  ganda (`managedScroll` dapat memaksa salah satu mode). Utang tinggi header
  diperbaiki: tinggi band header kolom (jumlah level x `headerRowHeight`, atau
  opsi `columnHeaderHeight`) dikurangkan dari viewport saat menghitung window
  baris, sehingga jumlah baris yang dirender sesuai area yang benar-benar
  terlihat. Renderer masih internal dan belum diekspor, jadi tidak ada perubahan
  perilaku publik selain stylesheet baru.
- 9288337: Windowing baris/kolom pada renderer PivotGrid internal (PV-010 bagian 2a):
  renderer hanya membangun DOM untuk window yang terlihat, memakai
  `computePivotWindow`/`computePivotHeaderWindow`, mempertahankan ARIA absolut,
  dan jatuh ke render penuh saat ukuran viewport belum tersedia. Renderer masih
  internal dan belum diekspor.
- 3e9750c: Persistensi state ekspansi + semantik `expandAll` yang benar (PV-011 bagian 2).
  Opsi renderer baru `stateStoring` (kontrak `PivotStateStoringOptions` yang sudah
  ada) menyimpan path grup terbuka ke `localStorage`, `sessionStorage`, atau peta
  `memory` in-process dengan format `{ version: 1, expandedRows, expandedColumns }`
  — path grup, bukan baris hasil flatten. State dipulihkan di konstruktor sebelum
  render pertama, hanya untuk poros yang tidak diberi
  `layoutOptions.expandedRows`/`expandedColumns` eksplisit; `expandAll` hanya
  menjadi fallback. Penulisan setelah toggle memakai debounce `savingTimeout`
  (default 150 ms) dan di-flush oleh `destroy()`. JSON rusak, versi berbeda, bentuk
  salah, serta storage yang tidak tersedia/melempar (kuota atau security error)
  diabaikan tanpa throw dan jatuh ke state default. Selain itu `expandAll: false`
  kini berarti semua grup kolaps (sebelumnya diperlakukan sama seperti
  `undefined`/semua terbuka), sedangkan `true`/`undefined` tetap semua terbuka dan
  daftar eksplisit tetap menang. Toggle keyboard kini memakai prefix grup
  expandable terdekat, sehingga grup yang sedang terbuka (diwakili entri
  `subtotal`) bisa ditutup kembali lewat Enter/Space, bukan hanya dibuka; semantik
  klik tidak berubah. Renderer masih internal.
- a577c80: State ekspansi runtime interaktif pada renderer PivotGrid (PV-011 bagian 1).
  Renderer kini memelihara himpunan path grup terbuka per poros (immutable),
  membangun layout dengan `expandedRows`/`expandedColumns` efektif pada setiap
  render termasuk `update()`, dan menyediakan toggle lewat klik header member
  maupun keyboard: Enter/Space untuk grup baris dan Ctrl/Cmd+Enter untuk grup
  kolom. Hanya node `member` yang benar-benar grup expandable yang dapat
  di-toggle; leaf, subtotal, dan grand total no-op tanpa `preventDefault` palsu.
  Header grup tersebut mendapat `aria-expanded` yang selalu konsisten dengan
  state, sedangkan header lain dan corner tidak. Event
  `onFieldValueExpanded`/`onFieldValueCollapsed` menerima `PivotExpandEvent`
  (`axis`, `path`, `expanded`, `cancel`); state diterapkan sebelum event dan
  `cancel()` mengembalikan state serta melewati render. Setelah toggle, sel aktif
  dipertahankan lewat path dan dipindah ke prefix terdekat yang masih tampil bila
  subtrees-nya kolaps. State awal mengikuti `layoutOptions` eksplisit, atau
  semua grup terbuka (termasuk `expandAll: true`) demi kompatibilitas PV-010.
  Persistensi, live region ekspansi, dan rendering subtotal khusus tetap di luar
  PR ini; renderer masih internal.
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

- 9b76a30: Tambah integrasi ekspansi/kolaps pada layout engine internal PV-008 bagian 2:
  opsi `expandedRows`/`expandedColumns` menentukan grup yang terbuka, subtree
  grup kolaps tidak muncul di `rows`/`columns`, subtotal tidak berganda, dan
  span header dihitung ulang dengan `levelCount` mengikuti kedalaman yang tampil.
  Bila opsi ekspansi tidak diberikan, perilakunya identik dengan bagian 1; belum
  ada ekspor API publik baru.
- 165067a: Tambah layout engine internal PV-008 bagian 1: tree baris/kolom, daftar
  baris/kolom visible, span header (`rowSpan`/`colSpan`), serta grand total dan
  subtotal dengan posisi yang dapat diatur. Belum ada ekspor API publik baru dan
  integrasi expand/collapse menyusul pada bagian 2.
- 7f701a6: Tambah windowing header internal PV-009 bagian 2:
  `computePivotHeaderWindow(layout, window, options?)` memotong span header
  (`rowSpan`/`colSpan`) ke window baris/kolom, memancarkan sel ber-anchor dengan
  indeks absolut dan span terklip tanpa posisi `null` menggantung, membuang sel
  yang seluruhnya di luar window, dan menghitung metadata sticky (`stickyTop`,
  `stickyLeft`, corner). Modul ini belum diekspor dari entry point; belum ada API
  publik baru.
- 2dcaa47: Tambah matematika jendela virtual internal PV-009 bagian 1:
  `computePivotWindow(layout, options)` menghitung rentang baris/kolom
  `[start, end)` absolut beserta offset, total, jumlah logis, dan penanda
  `hasMore*` dari posisi scroll, viewport, tinggi baris konstan, serta lebar kolom
  konstan atau per kolom (prefix sum). Indeks tetap absolut meski ada overscan,
  scroll dan viewport dijepit dengan aman, dan input tidak dimutasi. Modul ini
  belum diekspor dari entry point; belum ada API publik baru.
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

### Minor Changes

- 5f243b7: PivotGrid public API (PV-002): `PivotField`, `PivotStore`/protocol remote,
  `PivotGridOptions`, event payload, `PivotGridApi`, state, dan error code.
  Implementasi cube/renderer menyusul.
- 7303f53: Keamanan PivotGrid (PV-003): `validatePivotPath`, `encodePivotPath`,
  `pivotCellKey`, error `SUI-PV-002`, serta korpus XSS/formula/path/control untuk
  test dan adapter parity.
- 4575612: Field model PivotGrid (PV-004): `createPivotFieldModel` (normalisasi + area +
  validasi `SUI-PV-001`/`SUI-PV-003`, batas 10 level & 20 measure),
  `validatePivotFields`, `sortPivotMembers`, `filterPivotMembers`,
  `inferPivotDataType`.
- 0478e9a: Perbaikan filter null dan isolasi abort cache di core; header saat scroll
  horizontal, key editor mengikuti `keyExpr`, dan latar opak kolom fixed di
  DataGrid; `viewOptions.hiddenColumns` kini dihormati keempat adapter sejak
  render pertama; cube builder sparse dengan subtotal dan grand total (PV-005).
- 2a6d2ab: Member cube PivotGrid mengikuti `sortOrder`/`filterValues` (PV-007). Daftar
  `rowMembers`/`columnMembers` disaring dan disortir dari nilai mentah lalu
  dipetakan ke key, sehingga filter bertipe angka/Date/boolean bekerja pada tipe
  aslinya. Tanpa konfigurasi tersebut urutan tetap urutan kemunculan pertama dan
  sel, subtotal, serta grand total tidak berubah.

### Patch Changes

- 4764d7c: Mesin agregasi measure mandiri (PV-006): logika sum/count/min/max/avg/custom
  dipindah dari `CubeBuilder` ke modul internal `src/data/aggregation.ts`, tanpa
  perubahan perilaku maupun permukaan API publik.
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

### Patch Changes

- f5066ec: Sinkronkan konstanta `VERSION`/`*_VERSION` dengan `1.0.0-rc.0`; tambahkan
  pemeriksaan CI `check:versions` dan API report final.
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

### Patch Changes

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
