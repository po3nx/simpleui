---
'@simpleuijs/pivotgrid': patch
---

Bagian ketiga PV-013: field chooser terintegrasi ke renderer PivotGrid. Renderer
menerima opsi internal baru `data`, `fields`, `fieldChooser`, dan
`onFieldsChange`; mode data membangun cube lewat `buildPivotCube` dan layout
lewat `buildPivotLayout`, lalu membangun ulang keduanya saat field berubah.
Tombol `Field chooser` dirender di toolbar saudara root grid (di luar
`role="grid"`) hanya bila `fieldChooser.enabled` true serta `fields` dan `data`
tersedia, dengan `aria-haspopup="dialog"`, `aria-expanded`, dan
`aria-controls`. Dialog chooser dibuka lewat klik/keyboard, perubahan field
memperbarui grid dan memanggil `onFieldsChange`, aksi invalid tidak mengubah
grid, dan fokus kembali ke tombol pembuka saat dialog ditutup. Mode lama
(`cube` saja) tidak berubah dan tidak menampilkan tombol.
