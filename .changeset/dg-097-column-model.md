---
'@simpleuijs/datagrid': patch
---

Derivasi kolom view kini terpusat di satu fungsi murni
(`model/column-view.ts`): kolom seleksi selalu paling depan dan kolom
tersembunyi dikecualikan, dipakai bersama oleh grid view dan column chooser.
Header tidak lagi jatuh ke daftar kolom mentah saat belum pernah dirender; ia
memakai snapshot render atau provider kolom dari view, sehingga sorting setelah
`setColumns` memakai kolom terkini, termasuk kolom yang baru ditambahkan.
