---
'@simpleui/react': minor
'@simpleui/vue': minor
'@simpleui/angular': minor
'@simpleui/vanilla': minor
---

Perbaiki penerusan prop adapter ke row renderer: `masterDetail`,
`rowTemplate`, `groupTemplate`, dan `groupSummaryItems` sebelumnya hanya
dideklarasikan tetapi tidak diteruskan, sehingga fitur tidak aktif di adapter.
