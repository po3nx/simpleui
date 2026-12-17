---
'@simpleuijs/vue': minor
---

Komponen publik `PivotGrid` (adapter Vue, PV-022 bagian 2) kini diekspor
beserta tipe `VuePivotGridProps`. Komponen membungkus `createPivotGrid` dari
`@simpleuijs/pivotgrid`, menyediakan host `div` nyata untuk grid, toolbar
field chooser, dan live region, serta menerapkan perubahan props lewat
`PivotGridApi.option()` tanpa re-mount. Callback event selalu memakai props
reaktif terkini (termasuk `cancel()` yang sinkron), cleanup idempoten, dan
render SSR hanya menghasilkan placeholder kosong tanpa menyentuh DOM. Adapter
tidak mengekspor CSS; konsumen tetap mengimpor `@simpleuijs/pivotgrid/styles.css`.
