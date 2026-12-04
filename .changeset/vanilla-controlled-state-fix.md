---
'@simpleuijs/vanilla': patch
---

Perbaiki state controlled pada adapter vanilla: callback `onSortChange`,
`onSelectionChange`, `onPageChange`, dan `onSearchChange` kini memakai opsi
terkini, bukan nilai yang ditangkap saat grid dibuat. Sebelumnya konsumen yang
memanggil `update()` di dalam handler langsung ditimpa kembali dengan nilai
lama, sehingga indikator sorting kembali "none" dan seleksi batal.
