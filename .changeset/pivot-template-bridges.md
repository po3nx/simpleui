---
'@simpleuijs/pivotgrid': minor
'@simpleuijs/vue': minor
'@simpleuijs/react': patch
'@simpleuijs/angular': patch
'@simpleuijs/vanilla': patch
---

Template bridge PivotGrid bagian 2. `@simpleuijs/pivotgrid` mengekspor tipe
`PivotCellTemplateContext` (tipe saja) agar adapter dapat mengetik konteks
template sel. Adapter Vue menambahkan slot scoped `#cell` pada komponen
`PivotGrid` yang menerima konteks tersebut: slot dirender ke container sel
lewat VNode, di-update saat konteks/state reaktif berubah, di-dispose saat
sel keluar window/template diganti/unmount, dan kalah oleh prop `cellTemplate`
eksplisit. Adapter React, Angular, dan vanilla membuktikan passthrough fungsi
`cellTemplate` (`TemplateRenderer`) lewat props/input/opsi, termasuk update
konteks, penggantian template (dispose handle lama), cleanup saat
unmount/destroy, `cancel()`, dan tes aksesibilitas. README tiap adapter kini
memuat contoh `cellTemplate`/slot `#cell` beserta panduan keamanan teks/DOM.
