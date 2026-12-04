# Aturan kerja repo Family App

Pemilik: Riki (UI/UX designer). Jawab singkat, padat, pakai poin, bahasa Indonesia.

## Lingkungan

| | Production | Staging |
|---|---|---|
| Branch | `main` | `staging` |
| Web | https://dompet-app.vercel.app | https://dompet-app-git-staging-membersamai.vercel.app (login Vercel) |
| Edge Function | `kantong` | `kantong-staging` (kode sama, mode staging dari path URL) |
| Data | rumah tangga asli (`rumah_tangga.staging = false`) | rumah tangga tes (`staging = true`), akun `tes.master` & `tes.anggota` |

- Satu project Supabase (paket gratis) dipakai berdua. Pemisahan dijaga di Edge Function (`api.mjs` `cocokLingkungan`):
  akun asli ditolak di staging, akun tes ditolak di production, Panel Admin & cron push mati di staging.
- Web memilih backend dari domain (`public/shared/env.js`). Domain production baru wajib ditambahkan ke `PRODUKSI` di sana.
- Siapkan / tambah akun tes: `select kantong_staging_siapkan();` (idempoten; password sementara wajib diganti saat masuk).

## Branch

- `main` = production. **Jangan pernah push / merge langsung ke `main`** tanpa persetujuan eksplisit Riki setelah ia mencoba di staging.
- `staging` = tempat Riki mencoba. Semua perubahan masuk sini dulu.
- Branch kerja dari `staging`, satu branch = satu fitur / satu perbaikan. Nama: `<jenis>/<fitur>-<ringkas>`
  - jenis: `fitur` (fitur baru), `perbaikan` (bug), `desain` (UI saja), `infra` (deploy, CI, tooling), `refactor`
  - fitur: `kantong`, `agenda`, `komitmen`, `daily-mood`, `siklus`, `beranda`, `pengaturan`, `admin`, `shared` (dipakai semua fitur)
  - contoh: `perbaikan/daily-mood-sync-aman`, `fitur/agenda-riwayat`, `desain/kantong-budget-sheet`, `infra/staging`
- Kalau sesi diberi nama branch otomatis (`claude/...`), tetap buat branch bernama sesuai aturan ini untuk pekerjaannya.

## Alur rilis

1. Branch kerja dari `staging` → commit → jalankan semua tes lokal (daftar di `.github/workflows/tes.yml`).
2. Merge ke `staging` (PR hanya kalau Riki minta). CI menjalankan tes **semua fitur** di setiap push ke `staging`/`main`;
   kalau merah, perbaiki dulu sebelum lanjut.
3. Vercel deploy web staging otomatis dari branch `staging`.
   Kalau Edge Function berubah: `node kantong/tools/deploy_supabase.js serskylzlevhjidqrvjm --staging`.
4. Beri tahu Riki apa yang perlu dicoba (poin singkat + akun tes). Tunggu persetujuannya.
5. Setelah disetujui: merge `staging` → `main`. Kalau Edge Function berubah:
   `node kantong/tools/deploy_supabase.js serskylzlevhjidqrvjm --production` (hanya dari kode `main`).
6. Catat rilis di README (versi + poin perubahan).

## Database (dipakai bersama staging & production)

- Migrasi langsung mengenai data asli. Wajib **kompatibel ke belakang**: hanya menambah (kolom/tabel/fungsi baru,
  kolom baru punya default). Mengubah / menghapus = dua tahap: tambah yang baru → pindahkan pemakaian → hapus yang lama
  di rilis berikutnya setelah production memakai versi baru.
- Sebelum diterapkan: `bash kantong/tools/test_sql.sh` lulus. Terapkan saat merge ke `staging`.

## Modular: update satu fitur tidak boleh mengubah fitur lain

- Ubah hanya file milik fitur itu (`public/<fitur>/`, bagian fiturnya di `core.js`). Jangan rapikan / ubah fitur lain "sekalian".
- File bersama (`public/shared/*`, `supabase/functions/kantong/{api,store,index}`, `sw.js`) hanya diubah kalau memang perlu,
  di branch `…/shared-…` tersendiri, dan sebutkan ke Riki fitur mana saja yang ikut terdampak untuk dicoba di staging.
- `supabase/functions/kantong/core.mjs` dibuat otomatis: edit `public/shared/core.js` lalu `node kantong/tools/build_core.js`.
- Setiap bug yang diperbaiki dapat tes. Tes per fitur ada di `kantong/tools/test_*.js` / `test_sql.sh`.
- Ubah cache `CACHE` di `public/sw.js` setiap kali file web berubah.
