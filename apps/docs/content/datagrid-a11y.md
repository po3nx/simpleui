# Panduan Aksesibilitas DataGrid

DataGrid mengikuti pola ARIA grid dan diuji dengan Chromium, axe, serta
NVDA/VoiceOver untuk alur utama.

## Struktur ARIA

| Elemen          | Peran                                             |
| --------------- | ------------------------------------------------- |
| Grid            | `role="grid"`, `aria-rowcount`, `aria-colcount`   |
| Header          | `rowgroup` + `columnheader`, `aria-sort`          |
| Baris           | `row`, `aria-rowindex`, `aria-selected`           |
| Sel             | `gridcell`; sel pertama baris `aria-colindex="1"` |
| Scroll viewport | `rowgroup` dengan `tabindex="0"`                  |
| Grup            | `row` + `aria-expanded` pada tombol toggle        |
| Detail          | baris `row` dengan `gridcell` span penuh          |

## Keyboard

| Tombol                   | Aksi                   |
| ------------------------ | ---------------------- |
| `Tab`                    | Masuk/keluar grid      |
| Panah                    | Pindah sel             |
| `Home` / `End`           | Awal/akhir baris       |
| `Ctrl+Home` / `Ctrl+End` | Awal/akhir grid        |
| `PageUp` / `PageDown`    | Lompat satu viewport   |
| `Space`                  | Pilih baris (multiple) |
| `Enter`                  | Mulai edit / commit    |
| `Escape`                 | Batal edit             |
| `Delete`                 | Hapus nilai sel        |

## Screen reader

- Header diumumkan saat sel difokuskan; caption dan `aria-sort` dibacakan.
- Perubahan halaman dan seleksi diumumkan melalui live region.
- Group toggle mengumumkan expanded/collapsed.
- Status loading/empty/error memakai `role="status"`/`aria-live`.
- Panduan VoiceOver/NVDA lengkap ada di halaman [Aksesibilitas](#/aksesibilitas).

## Fokus

- Roving tabindex: hanya satu sel fokusabel.
- Fokus tetap di sel setelah render ulang/edit commit.
- Dialog form menjebak fokus dan mengembalikannya ke pemicu.
- Grid dapat dioperasikan tanpa mouse.

## Tema & kontras

- Tema `high-contrast` memakai border tebal dan warna token kontras tinggi.
- Fokus terlihat (`:focus-visible`) di semua interaksi.
- Tidak ada informasi yang hanya disampaikan lewat warna.

## Uji aksesibilitas

```bash
pnpm test:browser   # axe + keyboard + live region
pnpm test:e2e       # NVDA/VoiceOver manual guide
```

CSP ketat `script-src 'self'` juga diuji E2E; grid berjalan tanpa inline script.
