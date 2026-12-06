---
'@simpleuijs/core': patch
'@simpleuijs/theme': patch
'@simpleuijs/icons': patch
'@simpleuijs/datagrid': patch
'@simpleuijs/pivotgrid': patch
'@simpleuijs/charts': patch
'@simpleuijs/testing': patch
'@simpleuijs/react': patch
'@simpleuijs/vue': patch
'@simpleuijs/angular': patch
'@simpleuijs/vanilla': patch
---

Perbaiki rilis `1.1.0`: `@simpleuijs/vanilla@1.1.0` tidak dapat diinstal karena
tarball-nya tidak tersedia di registry
(`https://registry.npmjs.org/@simpleuijs/vanilla/-/vanilla-1.1.0.tgz`
mengembalikan HTTP 404 `{"error":"Not found"}`). Versi `1.1.0` tidak dapat
diterbitkan ulang, sehingga seluruh 11 paket pada fixed group naik ke `1.1.1`
dan menerbitkan ulang konten yang sama. Publish dilakukan terpisah lewat tag
`v1.1.1`, bukan oleh PR ini.
