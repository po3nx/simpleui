---
'@simpleuijs/testing': minor
'@simpleuijs/pivotgrid': patch
---

Tambah harness parity PivotGrid generik (`@simpleuijs/testing/pivot-grid-parity`)
dengan 40 skenario publik dan fixture deterministik untuk adapter React/Vue, serta
perbaikan windowing PivotGrid: scrollport managed berukuran auto tidak lagi
memakai tinggi konten render sebelumnya saat update/ekspansi, sehingga baris baru
tidak terpotong.
