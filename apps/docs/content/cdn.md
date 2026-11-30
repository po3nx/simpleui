# CDN & Script Tag

Paket SimpleUI diterbitkan sebagai ESM dan adapter vanilla menyertakan bundel
UMD. CDN (unpkg/jsDelivr) tersedia otomatis setelah paket dipublikasikan ke npm;
selalu **pin versi** agar build tidak berubah diam-diam.

## Vanilla / UMD

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/@simpleuijs/theme@1.0.0/dist/index.css"
/>
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/@simpleuijs/datagrid@1.0.0/dist/styles.min.css"
/>
<script src="https://cdn.jsdelivr.net/npm/@simpleuijs/vanilla@1.0.0/dist/simpleui-vanilla.umd.js"></script>
<script>
  const grid = SimpleUI.createDataGrid(document.querySelector('#grid'), {
    columns: [
      { dataField: 'name', caption: 'Nama' },
      { dataField: 'total', caption: 'Total', dataType: 'number' },
    ],
    rows: [
      { id: 1, name: 'Ani', total: 10 },
      { id: 2, name: 'Budi', total: 20 },
    ],
    keyExpr: 'id',
  });
</script>
```

unpkg juga tersedia:

```text
https://unpkg.com/@simpleuijs/vanilla@1.0.0/dist/simpleui-vanilla.umd.js
```

## ESM

```html
<script type="module">
  import { ArrayStore } from 'https://cdn.jsdelivr.net/npm/@simpleuijs/core@1.0.0/+esm';
  import { createDataGrid } from 'https://cdn.jsdelivr.net/npm/@simpleuijs/vanilla@1.0.0/+esm';
</script>
```

Untuk React/Vue, gunakan import map atau bundler; adapter membutuhkan peer
framework yang sesuai:

```html
<script type="importmap">
  {
    "imports": {
      "react": "https://cdn.jsdelivr.net/npm/react@19/+esm",
      "react-dom": "https://cdn.jsdelivr.net/npm/react-dom@19/+esm",
      "@simpleuijs/react": "https://cdn.jsdelivr.net/npm/@simpleuijs/react@1.0.0/+esm"
    }
  }
</script>
```

Angular membutuhkan compiler/runtime Angular; gunakan bundler (bukan script tag).

## Checklist produksi

- Pin versi **persis** (`@1.0.0`), bukan `latest`.
- Muat CSS tema sebelum CSS grid.
- Aktifkan CSP `script-src` yang mengizinkan domain CDN; hindari inline script.
- Untuk aplikasi produksi, bundler + lockfile lebih disarankan daripada CDN.
- Verifikasi integritas aset CDN di pipeline Anda (SRI/hash) bila diperlukan.
