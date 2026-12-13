---
'@simpleuijs/core': patch
'@simpleuijs/theme': patch
'@simpleuijs/icons': patch
'@simpleuijs/datagrid': patch
'@simpleuijs/pivotgrid': patch
'@simpleuijs/charts': patch
'@simpleuijs/testing': patch
'@simpleuijs/react': patch
'@simpleuijs/vue': patch
'@simpleuijs/angular': patch
'@simpleuijs/vanilla': patch
---

Rilis `1.2.0`: renderer PivotGrid (PV-010 skeleton, windowing, sticky header +
sinkronisasi scroll, styling token tema + scrollport, navigasi keyboard) dan
state ekspansi (PV-011 runtime + persistensi). Rilis ini `minor` karena
`@simpleuijs/pivotgrid` mengekspor modul publik baru (`buildPivotLayout`,
`computePivotWindow`, `computePivotHeaderWindow`, beserta tipe pendukungnya).
Seluruh 11 paket pada fixed group naik bersama ke `1.2.0`. Changeset ini juga
menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta
`VERSION`). Publish dilakukan terpisah lewat tag `v1.2.0`, bukan oleh PR ini.
