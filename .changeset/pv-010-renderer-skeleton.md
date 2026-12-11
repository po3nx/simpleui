---
'@simpleuijs/pivotgrid': minor
---

Ekspor publik modul model PivotGrid untuk dasar renderer:

- `buildPivotLayout` — tree baris/kolom, daftar entri visible, dan matriks
  header ber-span (`rowSpan`/`colSpan`).
- `computePivotWindow` — perhitungan jendela baris/kolom virtualisasi.
- `computePivotHeaderWindow` — pemotongan span header ke jendela + metadata
  sticky.

Seluruh tipe pendukungnya (`PivotLayout`, `PivotHeaderCell`,
`PivotHeaderGrid`, `PivotWindow`, `PivotHeaderWindow`, dan lain-lain) ikut
diekspor. Renderer skeleton PV-010 masih internal dan belum diekspor.
