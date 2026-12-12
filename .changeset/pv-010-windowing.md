---
'@simpleuijs/pivotgrid': patch
---

Windowing baris/kolom pada renderer PivotGrid internal (PV-010 bagian 2a):
renderer hanya membangun DOM untuk window yang terlihat, memakai
`computePivotWindow`/`computePivotHeaderWindow`, mempertahankan ARIA absolut,
dan jatuh ke render penuh saat ukuran viewport belum tersedia. Renderer masih
internal dan belum diekspor.
