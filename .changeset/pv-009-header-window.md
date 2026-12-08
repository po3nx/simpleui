---
'@simpleuijs/pivotgrid': patch
---

Tambah windowing header internal PV-009 bagian 2:
`computePivotHeaderWindow(layout, window, options?)` memotong span header
(`rowSpan`/`colSpan`) ke window baris/kolom, memancarkan sel ber-anchor dengan
indeks absolut dan span terklip tanpa posisi `null` menggantung, membuang sel
yang seluruhnya di luar window, dan menghitung metadata sticky (`stickyTop`,
`stickyLeft`, corner). Modul ini belum diekspor dari entry point; belum ada API
publik baru.
