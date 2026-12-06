---
'@simpleuijs/pivotgrid': patch
---

Tambah integrasi ekspansi/kolaps pada layout engine internal PV-008 bagian 2:
opsi `expandedRows`/`expandedColumns` menentukan grup yang terbuka, subtree
grup kolaps tidak muncul di `rows`/`columns`, subtotal tidak berganda, dan
span header dihitung ulang dengan `levelCount` mengikuti kedalaman yang tampil.
Bila opsi ekspansi tidak diberikan, perilakunya identik dengan bagian 1; belum
ada ekspor API publik baru.
