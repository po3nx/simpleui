# @simpleuijs/docs

Situs dokumentasi publik dan contoh SimpleUI. Dibangun dengan Vite dari
Markdown di `content/` plus demo interaktif.

```bash
pnpm --filter @simpleuijs/docs dev      # server lokal
pnpm --filter @simpleuijs/docs build    # output statis di dist/
pnpm --filter @simpleuijs/docs test     # test router/manifest
```

## Isi

- `content/*.md` — sumber halaman; dirender oleh `src/markdown.ts` dan
  **disanitasi** dengan allowlist `@simpleuijs/core` sebelum masuk DOM.
- `src/nav.ts` — manifest navigasi (satu sumber untuk sidebar dan router).
- `src/router.ts` — resolusi `#/<slug>` dengan fallback halaman pertama.
- `src/demo/virtual-list.ts` — demo 10.000 baris memakai `Virtualizer`
  (hanya baris di viewport yang masuk DOM).
- Pengalih tema (`light`/`dark`/`high-contrast`) dan density dari token.

## Deploy

Dokumentasi publik: **https://po3nx.github.io/simpleui/**

`.github/workflows/docs-pages.yml` membangun paket, membangun docs dengan
`DOCS_BASE=./` (base relatif supaya tidak bergantung kapitalisasi path repo),
lalu men-deploy ke GitHub Pages setiap `main` berubah pada `apps/docs/**`,
`packages/**`, atau lockfile. Deploy hanya dari `main`, tidak dari PR.

## Catatan

Situs ini belum memuat API reference hasil generate otomatis; itu menyusul
bersama FND-029 (API Extractor, menunggu TypeScript 7.1).
