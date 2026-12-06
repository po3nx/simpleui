---
'@simpleuijs/pivotgrid': minor
---

Member cube PivotGrid mengikuti `sortOrder`/`filterValues` (PV-007). Daftar
`rowMembers`/`columnMembers` disaring dan disortir dari nilai mentah lalu
dipetakan ke key, sehingga filter bertipe angka/Date/boolean bekerja pada tipe
aslinya. Tanpa konfigurasi tersebut urutan tetap urutan kemunculan pertama dan
sel, subtotal, serta grand total tidak berubah.
