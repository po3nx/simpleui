# @simpleuijs/theme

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

No changes in this release.

## 1.1.0

### Minor Changes

- 17bb43c: - Band header ikut menyesuaikan lebar saat kolom daun di-resize (drag maupun
  keyboard), bukan hanya saat header dirender ulang.
  - Popup column chooser tidak lagi tertutup header sticky: token baru
    `--sui-z-popover` (1200) berada di atas `--sui-z-sticky` (1100).

### Patch Changes

- f29c791: Ganti scope npm dari `@simpleui/*` ke `@simpleuijs/*` karena organisasi
  `simpleui` sudah dipakai; semua impor, dokumentasi, contoh, dan paket
  diselaraskan.
- 56a58ee: Test token menormalkan CRLF agar lolos di Windows; nightly benchmark membangun
  `@simpleuijs/testing` sebelum menjalankan harness.

## 1.0.0

### Major Changes

- f5066ec: SimpleUI 1.0.0-rc.0: API publik pertama untuk core, theme, DataGrid, dan empat
  adapter (React 19, Vue 3.5, Angular 22, vanilla). Menyertakan model/data,
  virtualisasi, editing/validasi, grouping, master-detail, export CSV/XLSX,
  print, RTL, aksesibilitas, keamanan, dokumentasi 40 demo, dan API report.

### Minor Changes

- 6140faa: Design token lengkap untuk 11 kategori (color, space, font, line, radius,
  shadow, border, focus, z, motion, density), tema gelap dan kontras tinggi,
  density comfortable/compact/spacious, serta build Lightning CSS dengan source
  map. Kontras teks dijaga test WCAG AA (tema default dan gelap) dan AAA
  (kontras tinggi).

### Patch Changes

- c8e1864: Perbaiki kontras `--sui-color-accent-default` pada tema terang: 4,43:1 menjadi
  5,07:1 di atas `--sui-color-accent-subtle`, memenuhi WCAG AA. Contract test baru
  memeriksa pasangan accent/subtle di ketiga tema.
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

- 6140faa: Design token lengkap untuk 11 kategori (color, space, font, line, radius,
  shadow, border, focus, z, motion, density), tema gelap dan kontras tinggi,
  density comfortable/compact/spacious, serta build Lightning CSS dengan source
  map. Kontras teks dijaga test WCAG AA (tema default dan gelap) dan AAA
  (kontras tinggi).

### Patch Changes

- c8e1864: Perbaiki kontras `--sui-color-accent-default` pada tema terang: 4,43:1 menjadi
  5,07:1 di atas `--sui-color-accent-subtle`, memenuhi WCAG AA. Contract test baru
  memeriksa pasangan accent/subtle di ketiga tema.
- 4bfc8ac: Perbaikan artefak rilis: `LICENSE` dan `NOTICE` kini ikut terkemas di tarball,
  dan `@simpleuijs/theme` mendapat `publishConfig.access: public` agar scoped
  package tidak terpublish sebagai restricted.
