---
'@simpleuijs/core': patch
'@simpleuijs/datagrid': patch
'@simpleuijs/icons': patch
'@simpleuijs/pivotgrid': patch
'@simpleuijs/charts': patch
---

Catat rilis minor `1.1.0`: seluruh 11 paket pada fixed group naik bersama dari
`1.0.0`. Konstanta export `VERSION`/`*_VERSION` pada core, datagrid, icons,
pivotgrid, dan charts disinkronkan dengan `package.json`, lalu
`reports/api-report.md` diregenerasi sehingga tabel versi dan judul laporan
menunjuk `1.1.0` tanpa perubahan jumlah simbol publik.

Publish ke npm tidak dilakukan oleh PR rilis ini. Rilis dipicu oleh push tag
`v1.1.0` melalui `.github/workflows/release.yml`, dan tag tersebut dibuat
setelah PR merge dengan izin terpisah.
