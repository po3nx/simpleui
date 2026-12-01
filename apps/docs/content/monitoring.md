# Monitoring & Triage Pasca-Rilis

Panduan operasional 30 hari pertama setelah rilis stabil.

## 1. Hari 0 — verifikasi rilis

- [ ] Semua paket `npm view <pkg> version` sesuai tag
- [ ] `pnpm release:cdn` lulus (unpkg + jsDelivr)
- [ ] Instalasi bersih di direktori baru berhasil
- [ ] Empat adapter dimuat: React, Vue, Angular, vanilla
- [ ] Docs production dapat dibuka
- [ ] Tag, changelog, dan GitHub Release sesuai

## 2. Irama monitoring

| Waktu                  | Fokus                                                          |
| ---------------------- | -------------------------------------------------------------- |
| Hari 1–7 (harian)      | Issue baru, error CI/nightly, download, CDN, security advisory |
| Minggu 2–4 (2×/minggu) | Tren issue, feedback API, performa, dokumentasi                |
| Hari 30                | Retrospektif, tutup monitoring, rencana patch/minor            |

Perintah cepat:

```bash
pnpm release:health
gh issue list --state open --label bug
gh run list --workflow nightly.yml --limit 5
pnpm audit --audit-level high
pnpm release:cdn
curl -s https://api.npmjs.org/downloads/point/last-week/@simpleuijs/core
```

## 3. Sinyal yang dipantau

| Sinyal            | Sumber                 | Ambang waspada         |
| ----------------- | ---------------------- | ---------------------- |
| Download mingguan | npm downloads API      | turun drastis / 0      |
| Install gagal     | issue + CI konsumen    | 1 laporan = selidiki   |
| Error runtime     | issue, sentry konsumen | lonjakan setelah rilis |
| Regresi visual    | nightly visual         | baseline berubah       |
| Aksesibilitas     | issue axe/NVDA         | serious/critical       |
| Keamanan          | `pnpm audit`, advisory | high/critical          |
| CDN               | CDN Smoke              | 404 > 15 menit         |

## 4. Prioritas dan SLA

| Prioritas | Contoh                               | Target                        |
| --------- | ------------------------------------ | ----------------------------- |
| **P0**    | Data loss, XSS, crash semua pengguna | Respons < 2 jam, hotfix patch |
| **P1**    | Fitur inti rusak tanpa workaround    | Respons < 1 hari, patch       |
| **P2**    | Bug dengan workaround                | Patch/minor berikutnya        |
| **P3**    | Kosmetik/dokumentasi                 | Backlog                       |

Label yang dipakai: `bug`, `regression`, `security`, `p0`–`p3`,
`needs-repro`, `docs`.

## 5. Alur triage

1. **Reproduksi** di versi terbaru + Chromium/Firefox/WebKit bila relevan.
2. **Klasifikasi** prioritas dan area (`datagrid`, `adapter-react`, `docs`, …).
3. **Cari duplikat** sebelum membuat issue baru.
4. **Buat test gagal** sebelum perbaikan (regression test).
5. Perbaiki di branch, jalankan gate, PR, changeset.
6. Rilis patch; verifikasi npm + CDN.
7. Tutup issue dengan tautan rilis.

## 6. Insiden

Untuk P0/keamanan:

1. Hentikan promosi/rilis berikutnya.
2. `npm deprecate` versi bermasalah.
3. Arahkan `latest` ke versi aman bila ada.
4. Terbitkan patch sesegera mungkin.
5. Tulis ringkasan insiden (dampak, akar masalah, tindakan).
6. Tambah regression test dan perbarui runbook.

## 7. Metrik 30 hari

Kumpulkan pada hari ke-30:

- jumlah issue dibuka/ditutup;
- waktu rata-rata respons dan perbaikan;
- jumlah patch yang dirilis;
- download dan adopsi adapter;
- insiden keamanan/P0;
- umpan balik dokumentasi.

Simpan hasilnya di tracking privat dan tentukan apakah monitoring harian
dilanjutkan atau cukup mingguan.
