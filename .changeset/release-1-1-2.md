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

Rilis `1.1.2`: modul internal PivotGrid untuk layout tree/ekspansi (PV-008) dan
windowing viewport/header (PV-009), tanpa perubahan API publik. Tidak ada ekspor
baru dari entry point, sehingga tingkat rilisnya `patch` (bukan `minor`).
Seluruh 11 paket pada fixed group naik bersama ke `1.1.2`. Changeset ini juga
menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta
`VERSION`). Publish dilakukan terpisah lewat tag `v1.1.2`, bukan oleh PR ini.
