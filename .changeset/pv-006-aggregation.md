---
'@simpleuijs/pivotgrid': patch
---

Mesin agregasi measure mandiri (PV-006): logika sum/count/min/max/avg/custom
dipindah dari `CubeBuilder` ke modul internal `src/data/aggregation.ts`, tanpa
perubahan perilaku maupun permukaan API publik.
