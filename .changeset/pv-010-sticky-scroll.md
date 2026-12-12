---
'@simpleuijs/pivotgrid': patch
---

Sticky header dan sinkronisasi scroll pada renderer PivotGrid internal (PV-010
bagian 2b): renderer mendengarkan `scroll` pada container, menggabungkan
banyak event menjadi satu render per frame (`requestAnimationFrame`), mengisi
spacer/layer sehingga scrollbar native mencerminkan `totalHeight`/`totalWidth`
sebenarnya, serta memasang `position: sticky` + urutan z-index untuk band
header kolom, header baris, dan corner. Listener dilepas dan frame tertunda
dibatalkan saat `destroy()`; container yang belum terukur tetap dirender penuh
tanpa listener. Renderer masih internal dan belum diekspor, jadi tidak ada
perubahan perilaku publik.
