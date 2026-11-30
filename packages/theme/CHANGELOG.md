# @simpleuijs/theme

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
