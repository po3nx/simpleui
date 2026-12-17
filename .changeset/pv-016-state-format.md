---
'@simpleuijs/pivotgrid': patch
---

Bagian pertama PV-016: format state tersimpan PivotGrid versi 1 diperluas dan
parser/serializer kompatibel mundur (modul internal `pivot-grid-state-format`).
Payload baru berbentuk `{ version: 1, fields: [{ id, area, sortOrder?,
filterValues?, visible? }], expandedRows, expandedColumns }`; urutan `fields`
adalah urutan field. Payload lama tanpa `fields` tetap diterima sebagai "state
fields tidak tersimpan", `fields: []` sah, versi selain 1 ditolak, dan penulisan
selalu memakai bentuk baru. Parser memvalidasi penuh dan menyaring payload
malformed menjadi `null`: id unik non-kosong, area enum, `sortOrder` hanya
`asc`/`desc`, `filterValues` array nilai JSON primitif, `visible` boolean,
batas jumlah field (200), filter values per field (1000), panjang string, dan
panjang JSON mentah; properti asing seperti metadata definisi diabaikan.
`applyStoredFields` melakukan overlay state mutable by id, membuang id tak
dikenal, menambahkan field definisi baru di akhir sesuai urutan definisi,
mempertahankan metadata definisi, serta memvalidasi hasil lewat
`validatePivotFields` dengan fallback ke definisi asli bila overlay membuat
model tidak valid. `pruneExpandedPaths` membuang path ekspansi yang bukan grup
valid. `pivot-grid-state.ts` memakai parser/serializer baru untuk membaca dan
menulis state ekspansi; renderer belum menyimpan/memulihkan fields (itu
PV-016 bagian 2).
