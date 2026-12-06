# @simpleuijs/theme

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
