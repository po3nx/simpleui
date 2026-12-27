---
'@simpleuijs/pivotgrid': patch
---

Tambahkan formatter nilai murni internal untuk angka/tanggal (PV-015 bagian 1): `formatPivotValue` menangani `number`/`decimal`/`currency`/`percent`/`date` dengan default locale `en`, currency `USD`, tanggal UTC, fallback teks aman, dan cache formatter per locale/format. Formatter belum diintegrasikan ke renderer; opsi `locale` dan `field.format` belum berefek pada tampilan grid.
