# Upgrade & Kompatibilitas

SimpleUI belum pernah merilis versi stabil. Seluruh paket masih `0.0.0` dan
rilis pertama adalah **1.0.0-rc.0**; karena itu tidak ada API 0.x stabil yang
harus dipertahankan. Halaman ini menjelaskan persiapan menuju RC dan perilaku
yang perlu diperiksa saat mengadopsi versi RC.

## Matriks kompatibilitas

| Runtime    | Didukung                                     | Catatan                         |
| ---------- | -------------------------------------------- | ------------------------------- |
| Node.js    | **24+** (disarankan 26 LTS)                  | build, SSR, tooling             |
| TypeScript | **5.9+**; 7.x diuji terpisah                 | `moduleResolution: bundler`     |
| Browser    | Chrome/Edge 111+, Firefox 111+, Safari 16.4+ | baseline fitur modern           |
| React      | **19+**                                      | `react-dom` 19+                 |
| Vue        | **3.5+**                                     | komposisi API                   |
| Angular    | **22** (standalone)                          | zoneless/OnPush                 |
| Vitest     | **5+**                                       | hanya paket `@simpleui/testing` |

## Langkah upgrade ke 1.0.0-rc.0

```bash
pnpm add @simpleui/core@1.0.0-rc.0 @simpleui/theme@1.0.0-rc.0
# tambah adapter sesuai framework
pnpm add @simpleui/datagrid@1.0.0-rc.0 @simpleui/react@1.0.0-rc.0
pnpm add -D @simpleui/testing@1.0.0-rc.0
```

1. Pastikan peer dependency framework memenuhi tabel di atas.
2. Impor CSS tema **sekali** di entry aplikasi:
   `import '@simpleui/theme/styles.css'`.
3. Impor CSS DataGrid bila memakai grid:
   `import '@simpleui/datagrid/styles.css'`.
4. Hapus polyfill/override lama yang menargetkan class `sui-grid__*` versi
   pra-rilis; gunakan token `--sui-*` dan API publik.
5. Jalankan test aplikasi, terutama alur keyboard, export, dan editing.

## Perubahan perilaku penting

| Area          | Perilaku RC                                                         | Tindakan                                          |
| ------------- | ------------------------------------------------------------------- | ------------------------------------------------- |
| Versi paket   | Semua paket diselaraskan `1.0.0-rc.0` (fixed group)                 | Update semua paket bersama                        |
| CSV export    | Sel berawalan `= + - @` diberi prefix `'`                           | Sesuaikan test yang membandingkan CSV mentah      |
| Excel export  | Semua string `inlineStr`; tidak ada formula                         | Formula harus dihitung di sisi data, bukan di sel |
| Seleksi       | Default `selectionMode: 'none'`                                     | Set `single`/`multiple` eksplisit                 |
| Paging        | `pageIndex` 0-based; adapter controlled                             | Kirim ulang `pageIndex`/`rows` dari state         |
| Grid DOM      | Header/footer di luar area scroll; viewport `rowgroup` `tabindex=0` | Update selector/visual test                       |
| Fixed/band    | Band top-level multi-baris; band bersarang belum                    | Ratakan struktur band                             |
| `rowTemplate` | Mengganti seluruh sel; keyboard sel tidak berlaku                   | Tangani interaksi di template                     |
| Print         | Tabel statis terpisah; detail/group tidak ikut                      | Gunakan export untuk data lengkap                 |
| CSP           | Didukung `script-src 'self'` tanpa inline script                    | Jangan menambah inline script ke halaman grid     |
| Angular       | Komponen standalone, `OnPush`, zoneless                             | Impor `DataGridComponent` di `imports`            |
| React         | React 19+; StrictMode-safe                                          | Hapus workaround double-mount lama                |
| Vue           | Vue 3.5+; `v-model` sort/page/selection                             | Gunakan `update:*` event                          |

## Token tema

Token `--sui-*` adalah API publik. Class internal `sui-grid__*` dapat berubah
antar minor pra-1.0 dan tidak dijamin. Jika perlu kustomisasi, override token:

```css
:root {
  --sui-color-accent-default: #0b5fff;
  --sui-radius-md: 8px;
}
```

## Rollback

RC belum memiliki jaminan kompatibilitas data. Sebelum upgrade:

- simpan `pnpm-lock.yaml`;
- ekspor state persistensi (snapshot v2) atau hapus key localStorage lama bila
  skema berubah;
- simpan build lama untuk rollback cepat.

## Kebijakan versi

- **SemVer** setelah 1.0.0; perubahan breaking hanya di major.
- Selama RC, perubahan breaking diizinkan pada `1.0.0-rc.N` dan dicatat di
  changelog.
- Semua paket library memakai **fixed version group**; jangan mencampur versi
  paket SimpleUI.
- API Extractor report menjadi acuan perubahan API publik (DG-088).
