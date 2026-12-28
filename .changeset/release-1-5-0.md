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

Rilis `1.5.0`: rilis minor karena permukaan publik PivotGrid dan `@simpleuijs/testing` bertambah — harness parity PivotGrid dengan 41 skenario publik untuk adapter React, Vue, Angular, dan vanilla; formatter angka/tanggal PV-015 beserta opsi `locale` yang berefek; serta peningkatan aksesibilitas PV-021 termasuk dukungan `forced-colors`. Seluruh 11 paket pada fixed group naik bersama ke `1.5.0`. Changeset ini juga menjaga job Changeset tetap hijau karena PR rilis menyentuh `src` (konstanta `VERSION`). Publish dilakukan terpisah lewat tag `v1.5.0`, bukan oleh PR ini.
