---
'@simpleuijs/vanilla': patch
'@simpleuijs/react': patch
'@simpleuijs/vue': patch
'@simpleuijs/angular': patch
---

Kolom yang disembunyikan lewat column chooser kini ikut dicabut dari sel baris,
bukan hanya dari header. Sebelumnya header menyusut tetapi baris tetap memuat
kolom tersembunyi sehingga isi grid tidak lagi sejajar dengan judulnya.
Keempat adapter menyambungkan `onVisibilityChange` dan menyaring kolom sebelum
diberikan ke renderer.
