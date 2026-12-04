---
'@simpleuijs/datagrid': patch
---

Band header tidak lagi hilang saat kolom seleksi aktif (atau saat ada kolom
non-band di level atas): sel penyeimbang dibuat untuk kolom tanpa children
sehingga band tetap sejajar dengan kolom di bawahnya. Layout campuran
band + kolom biasa kini juga merender band, bukan membatalkan seluruh baris.
