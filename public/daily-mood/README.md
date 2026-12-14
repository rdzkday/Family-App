# Journal: jurnal harian (dulu "Daily Mood", sebelumnya "Ruang Catat")

- Lokasi: `public/daily-mood/` → `/daily-mood/` (path & id fitur `mood` sengaja tidak diganti supaya tautan, pengaturan admin, dan data lama tetap jalan). URL lama `/ruang-catat/` dialihkan ke sini.
- Bagian dari Family App: menu bawah, tema, manifest, dan service worker (`/sw.js`) sama dengan fitur lain. Bisa dimatikan admin (fitur `mood`).
  `sw.js` di folder ini hanya pembersih untuk HP yang masih memasang SW lama.
- **Satu halaman (tab Jurnal)**: rantai catat → kalender → tanggal terpilih (libur + agenda) → isian mood/emosi/pengaruh/prompt → tombol Refleksi.
  - Tanggal yang sudah lewat bisa dicatat susulan (tap di kalender). Tanggal mendatang hanya menampilkan agenda.
  - Agenda dibaca (tidak diubah) dari Agenda: `todo.list` saat online, salinan `k_todos` saat offline. Yang tampil: milikku + bersama, tanpa catatan. Libur dari `agenda/libur.js` (ikut setelan tampil/sembunyi Agenda).
  - Rantai catat: hari berturut-turut yang punya mood (catatan susulan ikut dihitung). Lencana 3/7/14/30/60/100/180/365 hari, dirayakan sekali (dialog). Lencana yang sudah ada saat data masuk dari server dicatat diam-diam (`state.lencana`, hanya lokal).
- **Refleksi**: Bulan / Tahun / Rentang. Kalender mood (ilustrasi), kesimpulan otomatis (hanya kalimat yang datanya cukup), emosi, pengaruh, agenda di hari berat/baik, pertanyaan refleksi.
  PDF (jsPDF): halaman 1 ilustrasi + kesimpulan; tahun/rentang + satu halaman per bulan yang terisi; tulisan harian opsional. Di HP lewat lembar Bagikan, di laptop terunduh.
- Data: tabel Supabase `jurnal` lewat Edge Function `kantong` (aksi `jurnal.list/save/delete`). Pribadi: pasangan tidak bisa membaca.
  Satu baris per hari (`<user>|YYYY-MM-DD`) + satu baris pengaturan (`<user>|_pengaturan`). HP tidak pernah mengirim `jurnal.delete`.
- Offline-first: tersimpan di localStorage (`ruang-catat-v2`, nama kunci lama sengaja dipertahankan), dikirim saat online.
- Pengaturan (profil, kondisi, prompt, cadangan) ada di **Beranda › Pengaturan › Journal**. Konstanta bersama: `data.js`.
- **Tab Berdua = Couple Journaling** (`berdua.js`, `berdua.css`): tabel `jurnal_pasangan` lewat aksi `cj.*` (fitur `mood`). Logika & aturan privasi di `shared/core.js` (`cjAksi`, helper `KantongCore.CJ`, dimuat juga di halaman ini). Isian harian jalan offline (antre `cj-outbox-*`), aksi lain butuh koneksi. Mode demo: data di `k_cj_demo`, bisa "lihat sebagai" Riki/Febie. Buka langsung: `/daily-mood/?tab=berdua`.
- Tes browser: `node kantong/tools/test_daily_mood.js` (sinkron, catat susulan, agenda, rantai & lencana, PDF).
