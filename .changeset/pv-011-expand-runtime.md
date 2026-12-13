---
'@simpleuijs/pivotgrid': patch
---

State ekspansi runtime interaktif pada renderer PivotGrid (PV-011 bagian 1).
Renderer kini memelihara himpunan path grup terbuka per poros (immutable),
membangun layout dengan `expandedRows`/`expandedColumns` efektif pada setiap
render termasuk `update()`, dan menyediakan toggle lewat klik header member
maupun keyboard: Enter/Space untuk grup baris dan Ctrl/Cmd+Enter untuk grup
kolom. Hanya node `member` yang benar-benar grup expandable yang dapat
di-toggle; leaf, subtotal, dan grand total no-op tanpa `preventDefault` palsu.
Header grup tersebut mendapat `aria-expanded` yang selalu konsisten dengan
state, sedangkan header lain dan corner tidak. Event
`onFieldValueExpanded`/`onFieldValueCollapsed` menerima `PivotExpandEvent`
(`axis`, `path`, `expanded`, `cancel`); state diterapkan sebelum event dan
`cancel()` mengembalikan state serta melewati render. Setelah toggle, sel aktif
dipertahankan lewat path dan dipindah ke prefix terdekat yang masih tampil bila
subtrees-nya kolaps. State awal mengikuti `layoutOptions` eksplisit, atau
semua grup terbuka (termasuk `expandAll: true`) demi kompatibilitas PV-010.
Persistensi, live region ekspansi, dan rendering subtotal khusus tetap di luar
PR ini; renderer masih internal.
