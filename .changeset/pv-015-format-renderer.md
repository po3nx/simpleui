---
'@simpleuijs/pivotgrid': minor
---

Integrasikan formatter nilai ke renderer PivotGrid (PV-015 bagian 2): field area `data` dengan `format` kini menampilkan teks terformat (number/decimal/currency/percent/date) pada sel data, subtotal, dan grand total. Template sel tetap menerima nilai mentah; fallback error template memakai teks terformat. Opsi `locale` kini berefek pada format teks sel dan dipasang sebagai atribut `lang` root grid (tanpa opsi `locale`, teks default deterministik `en` dan tanpa `lang`). Tanpa `format`, perilaku teks lama dipertahankan.
