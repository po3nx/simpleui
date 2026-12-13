---
'@simpleuijs/pivotgrid': patch
---

Persistensi state ekspansi + semantik `expandAll` yang benar (PV-011 bagian 2).
Opsi renderer baru `stateStoring` (kontrak `PivotStateStoringOptions` yang sudah
ada) menyimpan path grup terbuka ke `localStorage`, `sessionStorage`, atau peta
`memory` in-process dengan format `{ version: 1, expandedRows, expandedColumns }`
— path grup, bukan baris hasil flatten. State dipulihkan di konstruktor sebelum
render pertama, hanya untuk poros yang tidak diberi
`layoutOptions.expandedRows`/`expandedColumns` eksplisit; `expandAll` hanya
menjadi fallback. Penulisan setelah toggle memakai debounce `savingTimeout`
(default 150 ms) dan di-flush oleh `destroy()`. JSON rusak, versi berbeda, bentuk
salah, serta storage yang tidak tersedia/melempar (kuota atau security error)
diabaikan tanpa throw dan jatuh ke state default. Selain itu `expandAll: false`
kini berarti semua grup kolaps (sebelumnya diperlakukan sama seperti
`undefined`/semua terbuka), sedangkan `true`/`undefined` tetap semua terbuka dan
daftar eksplisit tetap menang. Toggle keyboard kini memakai prefix grup
expandable terdekat, sehingga grup yang sedang terbuka (diwakili entri
`subtotal`) bisa ditutup kembali lewat Enter/Space, bukan hanya dibuka; semantik
klik tidak berubah. Renderer masih internal.
