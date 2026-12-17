---
'@simpleuijs/react': minor
---

Komponen publik `PivotGrid` (adapter React, PV-022 bagian 1) kini diekspor
beserta tipe `PivotGridProps`. Komponen membungkus `createPivotGrid` dari
`@simpleuijs/pivotgrid`, menyediakan host `div` nyata untuk grid, toolbar
field chooser, dan live region, serta menerapkan perubahan props lewat
`PivotGridApi.option()` tanpa re-mount. Callback event selalu memakai props
terkini (termasuk `cancel()` yang sinkron), cleanup idempoten sehingga aman
untuk StrictMode, dan render SSR hanya menghasilkan placeholder kosong tanpa
menyentuh DOM. Adapter tidak mengekspor CSS; konsumen tetap mengimpor
`@simpleuijs/pivotgrid/styles.css`.
