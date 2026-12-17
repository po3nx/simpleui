---
'@simpleuijs/pivotgrid': patch
---

Renderer internal PivotGrid mendapat langkah 2 ekspor renderer + API publik: `option(name, value?)`, `isDisposed`, `dispose()`, `refresh()`, `repaint()`, `beginUpdate()`/`endUpdate()`, `getDataSource()`, `getFieldArea()`, `getFieldValues()`, serta callback publik `onCellClick`, `onCellPrepared`, `onStateChanged`, dan `onDisposing`. Renderer masih internal (belum diekspor dari `src/index.ts`) dan belum ada perubahan simbol publik.
