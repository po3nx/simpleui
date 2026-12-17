---
'@simpleuijs/angular': minor
---

Komponen publik `PivotGridComponent` (adapter Angular, PV-023 bagian 1) kini
diekspor beserta tipe `AngularPivotGridProps`. Komponen standalone `OnPush`
membungkus `createPivotGrid` dari `@simpleuijs/pivotgrid`, menyediakan host
`div` nyata untuk grid, toolbar field chooser, dan live region, serta
menerapkan perubahan input lewat `PivotGridApi.option()` tanpa re-mount.
Callback event selalu memakai input terkini (termasuk `cancel()` yang
sinkron), controller dibuat di luar `NgZone`, cleanup idempoten, dan render
SSR hanya menghasilkan placeholder kosong tanpa memanggil factory. Adapter
tidak mengekspor CSS; konsumen tetap mengimpor
`@simpleuijs/pivotgrid/styles.css`.
