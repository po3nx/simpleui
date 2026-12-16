---
'@simpleuijs/pivotgrid': patch
---

Bagian pertama PV-013: transformasi field dan dialog field chooser keyboard-only
untuk PivotGrid. Modul model internal baru menyediakan `movePivotField`,
`reorderPivotField`, `hidePivotField`, dan `showPivotField` sebagai fungsi murni
yang mengembalikan `{ ok: true, fields }` atau `{ ok: false, error }`; hasil
divalidasi ulang lewat aturan field model (minimal satu measure, maksimal 10
level, maksimal 20 measure, area dikenal) tanpa menduplikasi batas. Komponen
internal `createPivotFieldChooser` menampilkan field per area (row/column/data/
filter/hidden) sesuai urutan array dan mendukung aksi keyboard: `Alt+Panah
Kiri/Kanan` memindah area, `Panah Atas/Bawah` menggeser urutan di dalam area,
dan `Escape` menyembunyikan dialog. `onChange(nextFields)` hanya dipanggil untuk
aksi sah; chooser tidak membangun ulang cube. Sembunyi memakai `area: 'hidden'`
tanpa mengubah semantik `visible`. Belum termasuk drag, integrasi renderer,
persistensi, dan focus trap (menyusul di 13b/16). Modul baru masih internal dan
belum diekspor dari entry point paket.
