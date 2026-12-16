---
'@simpleuijs/pivotgrid': patch
---

Bagian kedua PV-013: dialog field chooser PivotGrid kini mendukung drag pointer
antar-area dan reorder di dalam area dengan indikator drop-target serta validasi
yang sama seperti keyboard (`movePivotField`/`reorderPivotField`). Dialog
menjadi modal (`aria-modal="true"`) dengan focus trap Tab/Shift+Tab, fokus awal
ke field pertama, klik di luar untuk menutup, `Escape` yang mengembalikan fokus
ke pemicu, dan live region status yang mengumumkan hasil drop tanpa spam selama
drag. Listerner global dilepas saat dialog ditutup atau `destroy()`. Belum
termasuk integrasi renderer, tombol pembuka, rebuild cube, dan persistensi
field (menyusul di 13c/16).
