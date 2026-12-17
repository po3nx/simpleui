---
'@simpleuijs/pivotgrid': minor
---

Factory publik `createPivotGrid<T>(options, container?)` kini diekspor dari
`@simpleuijs/pivotgrid` dan mengembalikan `PivotGridApi<T>` bertipe. Factory
memetakan `PivotGridOptions` (dataSource array, fields, total, ekspansi,
field chooser, stateStoring, dan callback `on*`) ke renderer, menolak
`dataSource` non-array (`DataStore`/`PivotStore` remote belum didukung) dengan
error jelas, dan menyediakan method state/ekspansi/lifecycle. Method
`drillDown`, `exportToCsv`, dan `exportToExcel` masih melempar error eksplisit
(PV-014/PV-019/PV-020); opsi `rtlEnabled`, `locale`, `cellTemplate`, `export`,
dan `onExported` disimpan tanpa efek DOM. Tidak ada perubahan pada
`src/api/types.ts`.
