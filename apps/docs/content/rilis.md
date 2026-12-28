# Panduan Rilis & Publikasi npm

Panduan ini menjelaskan alur rilis SimpleUI dari persiapan sampai paket
tersedia di npm dan CDN. Ditulis berdasarkan rilis **1.5.0**.

## 1. Konsep yang perlu dipahami

| Istilah            | Arti                                                            |
| ------------------ | --------------------------------------------------------------- |
| **Scope**          | Awalan `@simpleuijs/` pada nama paket; dimiliki organisasi npm  |
| **Organisasi**     | Grup pemilik scope; akun Anda harus owner/admin                 |
| **Granular token** | Token npm dengan izin terbatas untuk publish                    |
| **Changesets**     | Catatan perubahan → menentukan versi dan changelog              |
| **Tag git**        | Penanda commit rilis (`v1.5.0`); memicu workflow Release        |
| **Provenance**     | Bukti kriptografis bahwa paket dibangun dari commit GitHub      |
| **CDN**            | unpkg/jsDelivr menyajikan file dari tarball npm secara otomatis |

Alur singkat:

```text
changeset → version → commit → tag vX.Y.Z → workflow Release
  → build/test → npm publish → CDN smoke
```

## 2. Prasyarat sekali saja

### 2.1 Organisasi npm

1. Login [npmjs.com](https://www.npmjs.com)
2. **Organizations → Create organization**
3. Buat `simpleuijs` (atau scope yang Anda miliki)
4. Pastikan akun Anda **owner**

Cek lewat terminal:

```zsh
npm whoami
npm org ls simpleuijs maspung
```

### 2.2 Granular access token

1. Avatar → **Access Tokens → Generate New Token → Granular Access Token**
2. Isi:

| Field               | Nilai                                    |
| ------------------- | ---------------------------------------- |
| Name                | `simpleui-github-release`                |
| Expiration          | 30–90 hari                               |
| Packages and scopes | `@simpleuijs`                            |
| Permission          | **Read and write**                       |
| Publish mode        | **Publish and stage** (bukan stage-only) |
| Organizations       | Kosong atau `simpleuijs` read-only       |
| Bypass 2FA          | Aktif untuk CI                           |
| IP allowlist        | Kosong                                   |

3. Generate dan copy token sekali saja.

### 2.3 GitHub Secret

```bash
gh secret set NPM_TOKEN --repo po3nx/simpleui
```

Atau GitHub → **Settings → Secrets and variables → Actions → New repository
secret**.

Workflow membaca `secrets.NPM_TOKEN` sebagai `NODE_AUTH_TOKEN`.

> **Keamanan:** jangan commit token, jangan kirim lewat chat. Gunakan expiry
> pendek dan rotasi berkala. Idealnya pasang environment `release` dengan
> required reviewer.

## 3. Menyiapkan versi

### 3.1 Tambah changeset

Setiap PR yang mengubah `packages/*/src` wajib menambahkan changeset:

```bash
pnpm changeset
```

Pilih paket dan jenis bump (`patch`, `minor`, `major`), lalu tulis ringkasan
perubahan. Commit file `.changeset/*.md`.

### 3.2 Tentukan versi

```bash
# rilis stabil
pnpm changeset version

# atau kandidat rilis
pnpm changeset pre enter rc
pnpm changeset version
```

Perintah ini memperbarui `package.json`, changelog, dan menghapus changeset
yang dikonsumsi. Untuk rilis stabil dari RC:

```bash
pnpm changeset pre exit
pnpm changeset version
```

### 3.3 Sinkronkan konstanta versi

```bash
pnpm check:versions
```

Jika gagal, samakan `VERSION`/`*_VERSION` di source dengan `package.json`.

## 4. Pemeriksaan sebelum tag

Jalankan seluruh gate dari `main` yang bersih:

```bash
pnpm install --frozen-lockfile
pnpm format:check
pnpm lint
pnpm typecheck
pnpm build
pnpm api:report:check
pnpm check:versions
pnpm test
pnpm test:browser:coverage
pnpm test:e2e
pnpm test:visual
pnpm size
pnpm check:package
pnpm release:smoke
```

`release:smoke` mengemas **11 tarball**, memasangnya di aplikasi bersih, lalu
memeriksa API publik dan empat adapter.

Sejak 1.2.0, `@simpleuijs/pivotgrid` mengekspor API model
(`buildPivotLayout`, `computePivotWindow`, dan `computePivotHeaderWindow`) agar
konsumen dapat membangun layout dan virtual window sendiri tanpa renderer. Pada
rilis minor 1.3.0, paket ini menambahkan `createPivotGrid` sebagai entry point
publik pertama untuk renderer PivotGrid. Rilis minor 1.4.0 menambahkan adapter
PivotGrid untuk React, Vue, Angular, vanilla, dan jQuery, serta dukungan
`cellTemplate`. Rilis minor 1.5.0 menambahkan subpath kontributor
`@simpleuijs/testing/pivot-grid-parity`, formatting sel PivotGrid beserta opsi
`locale`, dan penyempurnaan aksesibilitas. Tag rilis terbaru adalah `v1.5.0`.

Commit semua perubahan versi, lalu merge PR rilis ke `main`.

## 5. Tag dan jalankan Release

```bash
git checkout main
git pull --ff-only
git tag -a v1.5.0 -m "SimpleUI 1.5.0"
git push origin v1.5.0
```

Tag memicu `.github/workflows/release.yml`:

1. install, build
2. API report + version check
3. unit, browser, E2E 4 adapter
4. release smoke 11 tarball
5. `pnpm -r publish --access public --provenance`
6. CDN smoke unpkg + jsDelivr

Pantau:

```bash
gh run list --workflow release.yml --limit 3
gh run watch <run-id> --exit-status
```

## 6. Verifikasi setelah publish

```bash
npm view @simpleuijs/core version
npm view @simpleuijs/datagrid dist-tags
npm access list packages @simpleuijs
pnpm release:cdn
```

Semua paket harus `latest: 1.5.0` (atau versi rilis). CDN bisa butuh beberapa
menit untuk propagasi.

### Propagasi CDN

Setelah `npm publish`, metadata `dist-tags` dapat muncul sebelum tarball tersedia;
tarball atau unpkg mungkin masih 404 selama beberapa menit (pernah teramati
hingga sekitar 15 menit). Tunggu, lalu unduh dan periksa tarball sebelum
menyimpulkan rilis gagal; workflow rilis mencoba ulang CDN smoke selama sekitar 6 menit.

Cek instalasi bersih:

```bash
mkdir /tmp/simpleui-check && cd /tmp/simpleui-check
npm init -y
npm install @simpleuijs/datagrid@1.5.0
node -e "import('@simpleuijs/datagrid').then(m => console.log(Object.keys(m).length))"
```

## 7. Masalah umum

| Gejala                 | Penyebab                           | Solusi                                            |
| ---------------------- | ---------------------------------- | ------------------------------------------------- |
| `ENEEDAUTH`            | Token tidak terbaca                | Cek `/tmp/npmrc`, ulangi paste token              |
| `E401`                 | Token invalid/expired              | Buat token baru, update secret                    |
| `E403`                 | Scope/izin kurang                  | Pastikan owner org dan scope `@simpleuijs`        |
| Publish 422 provenance | `repository.url` kosong            | Isi `repository` di semua `package.json`          |
| `0.0.0-stage`          | Placeholder publish pertama npm    | Normal; tunggu/approve sampai `latest` 1.5.0      |
| CDN 404                | Propagasi atau nama file berbeda   | Cek `styles.min.css` untuk jsDelivr, tunggu retry |
| Versi sudah ada        | `npm publish` tidak boleh menimpa  | Naikkan patch/minor, tag baru                     |
| Tag sudah dipakai      | Tag tidak boleh menunjuk dua rilis | Buat tag versi baru                               |

### Jika publish sukses tetapi CDN gagal

**Jangan** mengulang workflow Release; publish versi yang sama akan ditolak.
Jalankan workflow manual **CDN Smoke** (`Actions → CDN Smoke → Run workflow`)
atau:

```bash
pnpm release:cdn
```

Perbaiki pemeriksaan CDN di PR terpisah bila ada perbedaan path (misalnya
jsDelivr menyajikan CSS sebagai `styles.min.css`).

### Jika perlu membatalkan rilis

Jangan langsung `npm unpublish` (kebijakan npm membatasi). Pilihan yang lebih
aman:

```bash
# tandai versi bermasalah
npm deprecate @simpleuijs/core@1.0.0 "Rilis bermasalah; gunakan 1.0.1"

# arahkan latest ke versi sebelumnya
npm dist-tag add @simpleuijs/core@0.9.0 latest
```

Lalu terbitkan patch baru dengan changeset.

## 8. Checklist rilis

- [ ] Scope/org dan token valid
- [ ] `NPM_TOKEN` ada di GitHub Secrets
- [ ] Changeset/version/changelog benar
- [ ] `check:versions` dan `api:report:check` lulus
- [ ] Semua gate test, browser, E2E, visual lulus
- [ ] `release:smoke` 11 tarball lulus
- [ ] PR rilis sudah merge
- [ ] Tag `vX.Y.Z` dibuat dan di-push
- [ ] Workflow Release sukses publish
- [ ] npm `latest` benar untuk semua paket
- [ ] CDN Smoke sukses
- [ ] Instalasi bersih berhasil
