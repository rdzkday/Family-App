# Kantong: panduan pasang (Supabase)

Backend memakai **Supabase** (Postgres + Edge Function). Logika bisnis ada di `public/shared/core.js`, jadi aturan akses, hitungan, dan to-do sama persis dengan versi Google Sheets sebelumnya. Total sekitar 30 menit, cukup sekali.

| Folder/file | Fungsinya |
|---|---|
| `public/` | PWA. Di-deploy ke Vercel (push ke `main`). Tidak berisi data keuangan. |
| `supabase/migrations/` | Skema database: tabel, kode akses, fungsi RPC |
| `supabase/functions/kantong/` | Edge Function: API untuk PWA + sync to-do ke Google Calendar |
| `kantong/tools/` | Tes & alat bantu (`build_core.js`, `test_core.js`, `test_supabase.js`, `test_sql.sh`) |

Butuh di laptop: [Supabase CLI](https://supabase.com/docs/guides/cli) dan Node.

---

## 1. Buat project Supabase (5 menit)

1. supabase.com → **New project**. Region pilih **Singapore** (paling dekat Jakarta). Simpan **database password**.
2. **Project Settings → General**: salin **Project ID** (reference id).

## 2. Pasang skema (5 menit)

Di folder repo:

```bash
supabase login
supabase link --project-ref <PROJECT_ID>
supabase db push
```

Ini membuat tabel `buku, users, kategori, kantong, budget, transaksi, todo, akses` beserta fungsi `kantong_muat`, `kantong_simpan`, `kantong_buat_kode`. Semua tabel memakai RLS tanpa policy: hanya Edge Function (service role) yang bisa membaca/menulis.

Alternatif tanpa CLI: buka **SQL Editor**, tempel isi tiap file di `supabase/migrations/` **berurutan** (`20261116000000_kantong.sql`, `20261117000000_komitmen.sql`, `20261117120000_beranda.sql`, `20261118000000_ruang_catat.sql`), **Run**.

Migrasi Beranda (`20261117120000`) hanya menambah kolom `tipe` & `isi` di `todo` (catatan, agenda evaluasi). Data lama aman.

Lalu di **Table Editor → users** dan **buku**: ganti nama `Istri` sesuai nama pasangan. Kolom `id` jangan diubah.

## 3. Deploy API (5 menit)

```bash
supabase functions deploy kantong --no-verify-jwt
```

`--no-verify-jwt` wajib: autentikasi memakai **kode akses** di body request, bukan JWT Supabase. Tanpa kode akses yang cocok, server menolak.

Tanpa Supabase CLI: buat token di supabase.com → Account → **Access Tokens**, lalu

```bash
SUPABASE_ACCESS_TOKEN=sbp_xxx node kantong/tools/deploy_supabase.js <PROJECT_ID>
```

URL API: `https://<PROJECT_ID>.supabase.co/functions/v1/kantong`. Buka di browser, harus muncul `{"ok":true,"app":"Kantong API","backend":"supabase"}`.

## 4. Buat kode koneksi (usang)

> Sejak multi rumah tangga (migrasi `20261203000000_rumah_tangga.sql`) kode koneksi tidak dipakai lagi dan `kantong_buat_kode` dihapus. Buat akun lewat **Panel Admin** (`/admin/`): pilih rumah tangga baru / gabung. Bagian di bawah hanya catatan sejarah.

Di **SQL Editor**, jalankan satu per satu (ganti `<PROJECT_ID>`):

```sql
select kantong_buat_kode('riki',  'https://<PROJECT_ID>.supabase.co/functions/v1/kantong');
select kantong_buat_kode('istri', 'https://<PROJECT_ID>.supabase.co/functions/v1/kantong');
```

Hasilnya adalah kode koneksi (teks panjang) untuk masing-masing. Kirim lewat chat pribadi, jangan dibagikan ke orang lain. Yang disimpan di database hanya hash-nya. Menjalankan ulang perintah ini = kode lama langsung mati (berguna kalau HP hilang).

## 5. Pindahkan data dari Google Sheets (opsional, lewati kalau mulai dari nol)

Nama tabel dan kolom di Supabase sama dengan tab di Sheet, hanya huruf kecil.

1. Di Google Sheets: tiap tab → **File → Download → CSV**.
2. Supabase **Table Editor** → pilih tabel → **Insert → Import data from CSV** → pilih file. Urutan: `buku`, `users`, `kategori`, `kantong`, `budget`, `transaksi`, `todo`.
3. Kalau baris `riki`/`istri`/`rt` sudah ada dari langkah 2, lewati baris itu atau hapus dulu.

Cek: buka app, saldo kantong & ringkasan bulan lalu harus sama dengan versi Sheets.

## 6. Hosting PWA & pasang di HP

PWA di-host di Vercel (`public/`, lihat `vercel.json`). Push ke `main` = otomatis rilis.

- **Android (Chrome)**: buka URL → ⋮ → **Install app**.
- **iPhone (Safari)**: buka URL → Share → **Add to Home Screen**. Tempel kode **setelah** app dibuka dari home screen.

Buka app dari home screen → tempel **kode koneksi** → **Hubungkan**.

## 7. To-do + Google Calendar "Rumah Kita" (10 menit, opsional)

To-do yang **punya waktu** otomatis masuk ke satu kalender khusus bernama **Rumah Kita**. Tanpa waktu = hanya di app. Server memakai **service account** Google, jadi tidak perlu login Google per orang.

Cukup **satu kali** buat kunci robot. Kalender dibuat robot sendiri dan dibagikan dari dalam app.

1. console.cloud.google.com (akun Gmail pribadi) → project baru `kantong` → **APIs & Services → Enable APIs** → aktifkan **Google Calendar API**.
2. **IAM & Admin → Service Accounts → Create** (nama `kantong`, tanpa role) → tab **Keys → Add key → JSON**. File JSON terunduh.
3. Supabase dashboard → **Edge Functions → Secrets** → tambah `GOOGLE_SA_JSON` = seluruh isi file JSON. Atau:

```bash
supabase secrets set GOOGLE_SA_JSON="$(cat kantong-xxxx.json)"
```

4. Hapus file JSON dari Downloads.
5. Di app: **Beranda → Pengaturan → Agenda → Email penerima kalender** → masukkan email Google → **Bagikan kalender**. Saat email pertama, robot membuat kalender **Rumah Kita** (zona Jakarta). Ulangi untuk email lain. To-do mendatang yang tertunda langsung dikirim.
6. Tiap orang: buka email undangan → **Add this calendar**. Lalu Google Calendar → Settings → **Rumah Kita → Event notifications → 30 menit** (setelan ini per orang).

Opsional: pakai kalender buatan sendiri dengan `TODO_CAL_ID` (share ke email robot, izin *Make changes to events*). Kalau diisi, robot tidak membuat kalender sendiri.

Aturan yang dijalankan server:

| | To-do Riki | To-do Istri | Bersama |
|---|---|---|---|
| Riki | tulis + centang | lihat | tulis + centang |
| Istri | lihat | tulis + centang | tulis + centang |

- Judul event diberi awalan `[R]`, `[F]` (inisial nama di tabel `users`), atau `[B]` untuk bersama; warnanya berbeda per pemilik.
- Ubah waktu → event pindah. Hapus waktu → event dihapus, to-do tetap. Hapus to-do → event ikut dihapus.
- Centang selesai → event dibiarkan, judulnya diberi tanda ✓. Mau event dihapus saat dicentang? Ganti `TODO_SELESAI_EVENT` di `public/shared/core.js` menjadi `'hapus'`, lalu `node kantong/tools/build_core.js` dan deploy ulang.
- Sync satu arah: app → kalender. Mengubah event langsung di Google Calendar **tidak** kembali ke app.
- Offline: to-do tersimpan di HP, dikirim saat online lagi; request ulang tidak membuat event dobel.
- Gagal masuk kalender (secret belum diisi, kalender belum di-share): to-do tetap tersimpan, barisnya merah dengan tombol **Coba lagi**.

---

## Beranda

| Fitur | URL | Isi | Kode |
|---|---|---|---|
| Beranda | `/` | Ringkasan Kantong, pengingat evaluasi, to-do & catatan, mood, **Pengaturan** semua fitur (expand-collapse) | `public/beranda/` |
| Kantong | `/kantong/` | Catat, Ringkasan, Riwayat. Pengaturan kantong/kategori/budget ada di Beranda | `public/kantong/` |
| Agenda | `/agenda/` (`#catatan`, `#jadwal`) | To-do, Catatan, Jadwal (to-do berwaktu & evaluasi) | `public/agenda/` |
| Komitmen | `/komitmen/` | Lihat §8 | `public/komitmen/` |
| Daily Mood | `/daily-mood/?mood=…` | Jurnal mood (dulu Ruang Catat), tersimpan di Supabase (tabel `jurnal`), hanya pemiliknya yang bisa baca | `public/daily-mood/` |

URL lama (`/kantong.html`, `/komitmen.html`, `/ruang-catat/`, `/#todo`, `/#agenda`, `/#setelan`, `/kantong.html#pengaturan`) otomatis dialihkan.

- **Catatan**: tidak punya centang, tidak pernah masuk kalender. Bisa pribadi atau Bersama.
- **Evaluasi bulanan**: buat to-do → nyalakan **Agenda evaluasi bulanan** → atur tanggal & jam. Masuk Google Calendar sebagai `[B] Evaluasi bulanan`. Kartu pengingat muncul di Beranda mulai 6 jam sebelumnya; **Ingatkan nanti** = sembunyi 1 jam.

## 8. Komitmen (kamus kesepakatan)

- Halaman: `/komitmen/` (dari Beranda → Komitmen). Brief: `claude/komitmen-brief.md`.
- Butuh migrasi `20261117000000_komitmen.sql` + deploy ulang Edge Function (core baru).
- Fase 4a sudah ada: baca, cari (nomor + isi), filter, A–Z. Usul/ubah/TTD menyusul (4b).
- Isi asli kesepakatan & perjanjian pranikah **hanya** di database. Jangan taruh di repo.
- **Data contoh** (17 Nov) sudah dimasukkan ke database: 12 pasal, id berawalan `contoh-`. Hapus **sebelum import perjanjian pranikah** supaya nomor Pasal 1–12 bebas lagi. Jalankan di SQL Editor:

  ```sql
  delete from komitmen_keterangan where id like 'contoh-%';
  delete from komitmen_versi where id like 'contoh-%';
  delete from komitmen_pasal where id like 'contoh-%';
  delete from komitmen_bab where id like 'contoh-%';
  delete from pengesahan where id like 'contoh-%';
  ```

## Aturan akses

| | Buku Riki | Buku Istri | Rumah Tangga |
|---|---|---|---|
| Riki | tulis + baca | baca | tulis + baca |
| Istri | baca | tulis + baca | tulis + baca |

Aturan ini dijalankan di server (`core.js` di Edge Function), bukan cuma di tampilan.

### Antar rumah tangga
- Tiap rumah tangga = schema Postgres sendiri (`rt_1`, `rt_2`, …). Edge Function memuat & menulis **hanya** schema dari sesi login (`kantong_sesi` → `rt`). App tidak bisa memilih schema.
- Schema rumah tangga tidak bisa dibaca langsung oleh `anon`, `authenticated`, maupun `service_role`; semua akses lewat fungsi `kantong_*` yang memeriksa nama schema terdaftar di `rumah_tangga`.
- Panel admin hanya menerima daftar akun & setelan, tidak pernah isi data.
- Catatan jujur: pemilik project Supabase (SQL Editor / dashboard) secara teknis tetap bisa membuka semua schema. Pemisahan ini mencegah akses lewat app & panel admin, bukan dari pemilik server.

### Siklus (catatan haid)

Migrasi `20261121000000_siklus.sql` (tabel `siklus`, `siklus_atur`). Pemilik = user `istri`.

| | Jadwal (tanggal & perkiraan) | Catatan teks | Mencatat / mengubah |
|---|---|---|---|
| Istri | selalu | selalu | ya (setelah mengaktifkan & setuju teks privasi) |
| Suami | hanya kalau Siklus aktif **dan** istri membagikan jadwal | hanya kalau istri juga membagikan catatan | tidak |

- **Tampil/sembunyi** dipilih masing-masing (chip "Siklus" di Agenda › Kalender atau Pengaturan › Siklus); tidak mengubah apa pun untuk pasangan.
- Hapus catatan = tanggal & isi dikosongkan di database. "Hapus semua" juga menarik persetujuan dan mematikan Siklus.
- Tidak pernah dikirim ke Google Calendar. Pemilik project Supabase tetap bisa membuka tabel lewat dashboard (disebutkan di teks privasi).
- Teks privasi berubah → naikkan `SIKLUS_VERSI_TEKS` di `core.js`; istri diminta setuju ulang.

## 9. Push notifikasi Agenda (sekali pasang, ±10 menit)

Pengingat agenda muncul di HP walau app ditutup (Web Push, standar PWA). Alurnya: `pg_cron` memanggil Edge Function `kantong` tiap menit → fungsi mencari agenda yang jatuh tempo → kirim ke HP yang sudah mengaktifkan notifikasi.

1. **Migrasi** `20261202000000_push.sql` (tabel, `pg_cron` + `pg_net`, jadwal `kantong-push-agenda`) dan `20261202010000_push_kunci.sql` (kunci cron acak di Vault, fungsi kunci VAPID).
2. **Kontak & URL** di Vault (SQL editor, sekali):
   ```sql
   select vault.create_secret('mailto:<email-pemilik>', 'kantong_vapid_subject');
   select vault.create_secret('https://<ref>.supabase.co/functions/v1/kantong', 'kantong_push_url');
   ```
3. **Deploy** Edge Function `kantong` (file `push.mjs` ikut). Kunci VAPID dibuat otomatis oleh fungsi saat notifikasi pertama kali diaktifkan, lalu disimpan di Vault (`kantong_vapid_public`, `kantong_vapid_private`). Jangan dihapus: semua HP yang sudah berlangganan terikat ke kunci itu.
4. (Opsional) Secret Edge Function `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `PUSH_CRON_KEY` kalau ingin memakai kunci sendiri; nilainya didahulukan daripada Vault.
5. Cron hanya memanggil fungsi kalau ada HP yang berlangganan.
6. Di tiap HP: **Pengaturan › Agenda › Notifikasi HP** → nyalakan → **Kirim notifikasi tes**.

Aturan: agenda berjam diingatkan N menit sebelum mulai (pilihan per orang: saat mulai / 10 / 30 / 60 / 120 menit, bawaan 30). Agenda seharian diingatkan jam 07.00 di hari-H (bisa diubah). Agenda **Bersama** dikirim ke dua orang. Catatan, to-do tanpa tanggal, agenda selesai/dihapus tidak dikirim. Fitur Agenda dimatikan admin = tidak ada notif.

- **iPhone**: hanya iOS 16.4+ dan hanya dari app yang dipasang di Layar Utama (Safari › Bagikan › Tambah ke Layar Utama).
- **Android**: Chrome / Samsung Internet / Edge, langsung dari browser maupun app terpasang.
- Keluar akun = HP ini berhenti berlangganan. Langganan yang sudah tidak berlaku (410) dihapus otomatis.
- Cek kiriman: Supabase → Edge Functions → kantong → Logs; jadwal: `select * from cron.job_run_details order by start_time desc limit 5;`

## Cara update nanti

- **Logika (`public/shared/core.js`)**: ubah, lalu `node kantong/tools/build_core.js` supaya salinan untuk Edge Function (`core.mjs`) ikut. `node kantong/tools/test_core.js` menolak kalau salinan tidak sinkron.
- **API**: `supabase functions deploy kantong --no-verify-jwt`. URL tidak berubah, kode koneksi tetap berlaku.
- **Skema**: tambah file di `supabase/migrations/`, lalu `supabase db push`. Perubahan tabel rumah tangga wajib lewat `kantong_semua_rt('... %I.tabel ...')` supaya semua rumah tangga + `rt_template` ikut.
- **PWA**: push ke `main`. HP otomatis memuat versi baru saat online.

## Tes

```bash
node kantong/tools/test_core.js        # logika bersama (tanpa data asli)
node kantong/tools/test_siklus.js      # Siklus: perkiraan + aturan privasi
node kantong/tools/test_supabase.js    # Edge Function dengan database & Google tiruan
node kantong/tools/test_push.js        # push notifikasi agenda (jadwal, anti dobel, aksi app)
bash kantong/tools/test_sql.sh         # skema SQL di Postgres lokal (Ubuntu: butuh paket postgresql)
```

## Darurat

- **HP hilang**: jalankan lagi `select kantong_buat_kode('riki', '…')`. Kode lama langsung mati.
- **Salah input massal**: transaksi yang dihapus dari app tidak benar-benar hilang (kolom `dihapus` terisi). Supabase juga menyimpan backup harian (Database → Backups).
- **Cek log API**: Supabase → Edge Functions → kantong → Logs.

## Versi lama (Google Sheets)

Sudah dihapus dari repo (data dimulai dari nol di Supabase). Kodenya masih ada di riwayat git sebelum commit pembersihan.
