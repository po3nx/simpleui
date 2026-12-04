# Instalasi

SimpleUI terdiri dari paket inti, DataGrid, tema, dan empat adapter framework.
Semua paket **ESM-only** dan membutuhkan **Node.js 24+** serta **pnpm 12+**.

## Paket

| Paket                  | Isi                                              |
| ---------------------- | ------------------------------------------------ |
| `@simpleuijs/core`     | utilitas DOM, data store, sanitizer, virtualizer |
| `@simpleuijs/datagrid` | DataGrid framework-agnostic + stylesheet         |
| `@simpleuijs/theme`    | token & CSS tema (light, dark, high-contrast)    |
| `@simpleuijs/vanilla`  | adapter tanpa framework + plugin jQuery          |
| `@simpleuijs/react`    | adapter React 19                                 |
| `@simpleuijs/vue`      | adapter Vue 3.5                                  |
| `@simpleuijs/angular`  | adapter Angular 22 (standalone, zoneless)        |

## Pasang

Pilih satu adapter. Contoh React:

```bash
pnpm add @simpleuijs/react @simpleuijs/datagrid @simpleuijs/theme
```

Adapter lain:

```bash
pnpm add @simpleuijs/vanilla @simpleuijs/datagrid @simpleuijs/theme
pnpm add @simpleuijs/vue @simpleuijs/datagrid @simpleuijs/theme
pnpm add @simpleuijs/angular @simpleuijs/datagrid @simpleuijs/theme
```

## Tema

Impor sekali di entry aplikasi. Tanpa ini, grid tampil tanpa warna, jarak, dan
tema gelap.

```ts
import '@simpleuijs/theme/styles.css';
import '@simpleuijs/datagrid/styles.css';
```

Tema dipilih lewat atribut pada elemen pembungkus:

```html
<div class="sui-theme" data-theme="dark" data-density="compact"></div>
```

Nilai `data-theme`: `light`, `dark`, `high-contrast`. Nilai `data-density`:
`compact`, `default`, `spacious`.

## Verifikasi cepat

```ts
import { createDataGrid } from '@simpleuijs/vanilla';
import '@simpleuijs/theme/styles.css';
import '@simpleuijs/datagrid/styles.css';

const grid = createDataGrid(document.querySelector('#grid')!, {
  columns: [{ dataField: 'nama', caption: 'Nama' }],
  rows: [{ id: 1, nama: 'Ani' }],
  keyExpr: 'id',
});

// Bersihkan saat komponen induk dilepas.
grid.destroy();
```

Jika tabel muncul dengan header "Nama" dan satu baris "Ani", instalasi berhasil.

## Catatan ESM

Tidak ada build CommonJS. Untuk Jest lama atau bundler yang belum mendukung
`exports`, tambahkan transform ESM. Untuk SSR (Next.js, Nuxt, Angular SSR),
impor komponen di dalam boundary klien karena adapter memakai `document`.

## Langkah berikutnya

Lanjutkan ke [mulai cepat DataGrid](#/datagrid) untuk kolom, data, dan event
pertama, lalu lihat [API Reference](#/datagrid-api) untuk daftar opsi lengkap.
Panduan keyboard dan ARIA ada di [aksesibilitas DataGrid](#/datagrid-a11y).
