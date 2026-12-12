---
'@simpleuijs/pivotgrid': patch
---

Navigasi keyboard dan a11y dasar renderer PivotGrid (PV-010 bagian 3b).
Renderer kini memakai satu tab stop di root grid (`tabindex="0"`) dengan
`aria-activedescendant` ke sel data ber-id stabil, mendukung panah, Home/End,
Ctrl/Cmd+Home/End, dan PageUp/PageDown dengan penjepitan di tepi grid (tanpa
membungkus), lalu menggulir sel aktif ke viewport pada mode scroll `managed`
maupun `container`. Sel aktif ditandai `data-pivot-active` dan cincin fokus
memakai token tema `--sui-focus-ring-*`; instruksi keyboard dipasang lewat
`aria-describedby` dan live region `role="status"` hanya diumumkan saat
navigasi keyboard (scroll biasa tidak mengumumkan apa pun). Ukuran konten
scroll juga diperbaiki agar menyertakan band header sticky, sehingga baris dan
kolom terakhir dapat digulir penuh ke dalam viewport. Enter/Space dan
`aria-expanded` sengaja belum ada (milik PV-011). Renderer masih internal.
