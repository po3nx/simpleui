---
'@simpleuijs/pivotgrid': patch
---

Styling token tema dan scrollport renderer PivotGrid (PV-010 bagian 3a).
Renderer kini mengirim stylesheet `@simpleuijs/pivotgrid/styles.css` (dibangun
Lightning CSS seperti DataGrid) yang menata root, band header, corner, header
baris/kolom, sel data, layer, dan spacer hanya lewat CSS variable token tema
(`var(--sui-...)`), termasuk density dan mode gelap/kontras tinggi dari tema.
Renderer juga dapat menjadi pengelola scrollport: root grid diberi `overflow:
auto` + ukuran dari opsi `height`/`width` (atau CSS variable
`--sui-pivot-height`/`--sui-pivot-width`) sehingga pemanggil tidak wajib
menyetel `overflow` sendiri. Bila container pemanggil sudah punya `overflow:
auto/scroll`, mode kompatibilitas 2b dipertahankan dan tidak ada scrollbar
ganda (`managedScroll` dapat memaksa salah satu mode). Utang tinggi header
diperbaiki: tinggi band header kolom (jumlah level x `headerRowHeight`, atau
opsi `columnHeaderHeight`) dikurangkan dari viewport saat menghitung window
baris, sehingga jumlah baris yang dirender sesuai area yang benar-benar
terlihat. Renderer masih internal dan belum diekspor, jadi tidak ada perubahan
perilaku publik selain stylesheet baru.
