---
'@simpleuijs/pivotgrid': patch
---

Tingkatkan dukungan kontras paksa PivotGrid (`forced-colors: active`): permukaan, border, header, corner sticky, total, sel aktif, dialog, tombol, dan drop target memakai system colors (`Canvas`, `CanvasText`, `Highlight`, `HighlightText`, `ButtonText`, `GrayText`) sehingga tetap terbaca dan terbedakan; teks di atas latar `Highlight` memakai `HighlightText`; cincin fokus `:focus-visible` tetap terlihat untuk root grid, sel aktif, dialog, dan tombol. Uji browser mengemulasikan forced-colors lewat CDP dan memeriksa computed style serta axe 0 critical/serious.
