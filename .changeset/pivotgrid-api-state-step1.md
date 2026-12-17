---
'@simpleuijs/pivotgrid': patch
---

Renderer internal PivotGrid mendapat API state (`getState`, `state`, `resetState`) dan ekspansi imperatif (`expandAll`, `collapseAll`, `expandRow`, `collapseRow`, `expandColumn`, `collapseColumn`) sebagai langkah 1 ekspor renderer + API publik; renderer belum diekspor dari `src/index.ts` dan belum ada perubahan simbol publik.
