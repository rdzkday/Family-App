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

## Branch (aturan Riki, 11 Des 2026)

- **Jangan buat branch baru.** Semua pekerjaan (fitur baru, perbaikan, desain, infra) langsung di branch `staging`.
- Kalau sesi diberi nama branch otomatis (`claude/...`), abaikan: checkout `staging`, commit & push ke `staging`.
- `main` = production. **Jangan pernah push / merge ke `main`** sebelum Riki mencoba di staging dan menyetujui secara eksplisit.
- Setelah disetujui: merge `staging` → `main`.

## Alur rilis

1. Kerja langsung di `staging` → jalankan semua tes lokal (daftar di `.github/workflows/tes.yml`) → commit.
2. Push ke `staging` (PR hanya kalau Riki minta). CI menjalankan tes **semua fitur** di setiap push ke `staging`/`main`;
   kalau merah, perbaiki dulu sebelum lanjut.
3. Vercel deploy web staging otomatis dari branch `staging`.
   Kalau Edge Function berubah: `node kantong/tools/deploy_supabase.js serskylzlevhjidqrvjm --staging`.
4. **Setiap update fitur, wajib kirim link staging untuk dicoba**: https://dompet-app-git-staging-membersamai.vercel.app
   + path halaman yang berubah (mis. `/kantong/mini/`), poin singkat apa yang dicoba, akun tes. Tunggu persetujuannya.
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
  dan sebutkan ke Riki fitur mana saja yang ikut terdampak untuk dicoba di staging.
- `supabase/functions/kantong/core.mjs` dibuat otomatis: edit `public/shared/core.js` lalu `node kantong/tools/build_core.js`.
- Setiap bug yang diperbaiki dapat tes. Tes per fitur ada di `kantong/tools/test_*.js` / `test_sql.sh`.
- Ubah cache `CACHE` di `public/sw.js` setiap kali file web berubah.

## Desain: skill Impeccable (aturan Riki, 11 Des 2026)

- Semua pekerjaan UI/desain memakai skill proyek `.claude/skills/impeccable/` (otomatis aktif di sesi Claude Code repo ini; panggil `/impeccable`).
- Mode register: **Operate** (aplikasi alat harian). Perintah utama: `polish` (rapikan tanpa ganti identitas), `audit`, `critique`.
- Wajib lolos `reference/craft-floor.md`: kontras ≥ 4.5:1, teks sekunder di permukaan berwarna diwarnai dari hue (bukan abu), tanpa eyebrow/kicker di atas judul, tanpa kartu bertumpuk, tanpa glass/blur dekoratif, tanpa border satu sisi, tanpa emoji sebagai ikon, angka `tabular-nums`, state lengkap (hover/focus/active/disabled/loading/kosong/error).
- Pakai token warna yang sudah ada (`--accent`, `--text`, `--muted`, tema terang/gelap). Jangan ganti font / identitas.
- Launcher `scripts/impeccable` mengunduh biner: tidak dijalankan di sesi cloud; baca referensinya langsung. Cek hasil dengan screenshot Playwright (mode demo), terang & gelap, HP & desktop.
