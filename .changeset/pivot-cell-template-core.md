---
'@simpleuijs/pivotgrid': minor
---

Opsi publik `cellTemplate` kini berefek di renderer PivotGrid (template bridge
bagian 1). Renderer memanggil template per sel data dengan container elemen sel
dan konteks yang diperluas: `data`/`row` berisi baris sumber yang cocok dengan
path baris (`[]` di mode cube), `value`, `rowPath`, `columnPath`, `measure`,
`column` (field measure + caption), serta `index` indeks baris absolut. Handle
template di-update saat sel yang sama dirender ulang, di-dispose saat sel keluar
window, template diganti/dilepas lewat `option('cellTemplate', ...)`/`update`,
atau grid di-destroy; error mount/update/dispose diisolasi ke teks default.
Tanpa template, sel tetap memakai teks `textContent` seperti semula. Orkestrasi
slot/template khusus adapter framework menyusul di PR berikutnya.
