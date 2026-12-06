# @simpleuijs/pivotgrid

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
