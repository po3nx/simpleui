---
'@simpleuijs/datagrid': patch
---

Sorting/filter/clear pada header tidak lagi memunculkan kembali kolom yang
disembunyikan lewat column chooser. Render internal header kini memakai daftar
kolom terakhir yang dirender (sudah tersaring) alih-alih daftar kolom saat
controller dibuat, sehingga judul kolom tetap sejajar dengan sel baris.
