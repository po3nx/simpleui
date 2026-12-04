---
'@simpleuijs/datagrid': patch
'@simpleuijs/theme': minor
---

- Band header ikut menyesuaikan lebar saat kolom daun di-resize (drag maupun
  keyboard), bukan hanya saat header dirender ulang.
- Popup column chooser tidak lagi tertutup header sticky: token baru
  `--sui-z-popover` (1200) berada di atas `--sui-z-sticky` (1100).
