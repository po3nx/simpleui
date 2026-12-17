---
'@simpleuijs/pivotgrid': patch
---

Bagian kedua (terakhir) PV-016: renderer PivotGrid kini mempersistenkan state
fields bersama ekspansi dalam satu payload. Saat konstruksi, bila
`stateStoring.enabled` true dan payload tersimpan membawa `fields`, overlay
`applyStoredFields` diterapkan ke definisi opsi `fields` SEBELUM cube/layout
dibangun, sehingga mode data langsung merender baris/kolom sesuai
area/urutan/`sortOrder`/`filterValues`/`visible` tersimpan; metadata definisi
tetap dari opsi. Presedensi: opsi `fields` adalah definisi + state awal, storage
menimpa state mutable untuk id yang dikenal, id tak dikenal dibuang tanpa error,
dan definisi baru muncul di akhir. Tidak ada opt-out per field — pemanggil
menonaktifkan lewat `stateStoring.enabled: false`. Semua penulisan (toggle
ekspansi, perubahan field chooser, serta `update({ fields })`/`update({ data })`
yang mereset layout) memakai debounce/flush yang sudah ada dan selalu
menyertakan fields aktif, bukan `[]`; payload lama tanpa `fields` tetap dibaca
dengan definisi opsi. Setelah layout terbentuk, path ekspansi yang bukan grup
valid dipangkas lewat `pruneExpandedPaths` sehingga state tersimpan bersih.
Mode cube tanpa `data` tetap meng-overlay model fields untuk payload, tetapi
cube pemanggil tidak dibangun ulang sampai pemanggil memberi cube baru.
`expandAll: false` + storage tetap mempertahankan presedensi restore yang ada.
Renderer masih internal dan belum diekspor; `PivotGridApi.getState()/state()`
publik belum diimplementasikan.
