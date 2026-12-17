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

Rilis `1.2.1`: patch PivotGrid yang mencakup PV-012 (penanda visual subtotal/grand total di renderer), PV-013 (field chooser keyboard + drag pointer, dialog modal a11y, integrasi renderer), dan PV-016 (format state versi 1 dengan fields + persistensi fields di renderer). Seluruh perubahan masih bersifat internal/implementasi renderer PivotGrid: tidak ada simbol publik baru yang diekspor, sehingga rilis ini `patch`. Seluruh 11 paket pada fixed group naik bersama ke `1.2.1`. Changeset ini juga menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta `VERSION`). Publish dilakukan terpisah lewat tag `v1.2.1`, bukan oleh PR ini.
