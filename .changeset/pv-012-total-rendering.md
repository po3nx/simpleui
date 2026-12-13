---
'@simpleuijs/pivotgrid': patch
---

Penanda visual + nama aksesibel subtotal/grand total pada renderer PivotGrid
(PV-012). Baris body, sel header, dan sel data yang bersinggungan dengan total
kini membawa kelas CSS yang diturunkan dari `kind` layout:
`sui-pivot__row--subtotal`/`--grand-total`,
`sui-pivot__header-cell--subtotal`/`--grand-total`, serta
`sui-pivot__cell--row-total`/`--column-total`/`--total`/`--grand-total`.
Stylesheet menandai batas total dengan bobot font lebih tebal dan border tebal
di atas/kiri memakai token tema, sehingga pembeda tidak bergantung pada warna
dan tetap terbedakan di tema kontras tinggi. Teks yang terlihat tidak berubah:
subtotal tetap menampilkan `memberKey` dan grand total tetap label opsi
`grandTotalLabel`. Subtotal mendapat `aria-label` berkonteks (mis.
`"A (subtotal)"`), sedangkan grand total memakai label yang sama dengan teks
terlihat; header total tidak pernah mendapat `aria-expanded`. Total tidak
dipin/sticky — hanya header yang sticky. Posisi `grandTotalsPosition`
`start`/`end` diverifikasi untuk poros baris dan kolom, termasuk saat window
bergeser sampai ujung; tidak ditemukan bug urutan, jadi ditambahkan tes
regresi. Renderer masih internal dan belum diekspor.
