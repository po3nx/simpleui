---
'@simpleuijs/vanilla': minor
---

Factory `createVanillaPivotGrid` dan plugin jQuery `simpleuiPivotGrid`
(PV-023 bagian 2) kini diekspor. Factory membungkus `createPivotGrid` dari
`@simpleuijs/pivotgrid` dengan container host nyata, update opsi parsial lewat
`PivotGridApi.option()` dalam batch tanpa membuat ulang grid, callback yang
selalu membaca opsi terkini (termasuk `cancel()` sinkron), serta cleanup
idempoten. Plugin jQuery mengikuti pola `simpleuiDataGrid`: panggilan pertama
membuat instance, panggilan berikutnya meng-update, dan instance dibersihkan
lewat `getPivotGridInstance(el).destroy()`. Adapter tidak mengekspor CSS;
konsumen mengimpor `@simpleuijs/pivotgrid/styles.css` dan token tema.
