---
'@simpleuijs/pivotgrid': patch
---

Tambah matematika jendela virtual internal PV-009 bagian 1:
`computePivotWindow(layout, options)` menghitung rentang baris/kolom
`[start, end)` absolut beserta offset, total, jumlah logis, dan penanda
`hasMore*` dari posisi scroll, viewport, tinggi baris konstan, serta lebar kolom
konstan atau per kolom (prefix sum). Indeks tetap absolut meski ada overscan,
scroll dan viewport dijepit dengan aman, dan input tidak dimutasi. Modul ini
belum diekspor dari entry point; belum ada API publik baru.
