# Family App

Aplikasi keuangan + to-do rumah tangga untuk berdua (Riki & Febie). PWA tanpa build step, backend Supabase.

- **App**: dipasang di HP dari URL Vercel (project `dompet-app`, folder `public/`). Push ke `main` = otomatis rilis.
- **Backend**: Supabase project `serskylzlevhjidqrvjm` (Postgres + Edge Function `kantong`). API: `https://serskylzlevhjidqrvjm.supabase.co/functions/v1/kantong`.
- **Panduan pasang lengkap**: [`kantong/PANDUAN.md`](kantong/PANDUAN.md).

Data keuangan pribadi tidak disertakan di repo ini.

---

## Fitur aktif — versi terbaru (v1.28.0 · 26 Des 2026)

| Status | Fitur | Bisa apa |
|---|---|---|
| ✅ Live | **Beranda** (`/`) | Sapaan + status sinkron, pintasan ke semua fitur, ringkasan Kantong (sisa dompet RT, budget terpakai, saldo pribadi, 3 transaksi terakhir), catat transaksi cepat, to-do & catatan + tambah cepat, pengingat evaluasi bulanan, pilih mood → lanjut ke Journal |
| ✅ Live | **Pengaturan** (`/pengaturan/`, akses dari ikon gear di Beranda) | Halaman sendiri, expand-collapse per fitur, tombol kembali ke Beranda di kanan atas: Umum (tema, akun, sinkron, putuskan koneksi) · Kantong (budget, kantong, kategori) · Agenda (filter awal, status Google Calendar, jadwalkan evaluasi) · Komitmen · Journal (profil, kondisi, prompt, cadangan) |
| ✅ Live | **Kantong** (`/kantong/`) | Catat pengeluaran/pemasukan/transfer, 3 buku (Riki, Febie, Rumah Tangga), budget bulanan, saldo khusus (topup bulanan & batas), talangan, reimburse, Ringkasan (donut per kategori), Riwayat + pencarian (keterangan, kategori, nominal) |
| ✅ Live | **Agenda** (`/agenda/`) | Tab **To-do** (Pomodoro + musik lofi, tercatat tanggal dibuat; input melayang di bawah), **Catatan** (satu daftar berdua, cari + filter, tag pembuat), **Kalender** (grid bulan + tanggal merah libur nasional & cuti bersama, bisa tampil/sembunyi + agenda terdekat; agenda = tanggal-jam-durasi, masuk Google Calendar). To-do untuk sendiri atau pasangan, berjam = notifikasi HP; agenda Riki/Febie/Bersama |
| 🆕 Server siap, app menunggu merge | **Notifikasi HP (push)** (Pengaturan › Agenda › Notifikasi HP) | Pengingat agenda ke HP walau app ditutup: agenda berjam N menit sebelum (saat mulai/10/30/60/120, bawaan 30), agenda seharian jam 07.00 (bisa diubah). Agenda Bersama ke dua orang. Aktifkan per HP + kirim tes. iPhone: iOS 16.4+ dari Layar Utama. Setup: PANDUAN §9 |
| ✅ Live | **Siklus** (lapisan di Kalender Agenda + kartu Beranda + Pengaturan › Siklus) | Catatan haid Febie: mulai/selesai/catatan, perkiraan berikutnya (rata-rata 6 jarak terakhir, ±2 hari). Mati secara default; Febie setuju teks privasi lalu memilih bagikan jadwal (default ya) & catatan (default tidak) ke Riki. Tiap orang bisa menampilkan/menyembunyikan Siklus untuk dirinya sendiri. Aturan dijalankan di server |
| ✅ Live | **Komitmen** (`/komitmen/`) | Baca & cari pasal (Kesepakatan + Definisi A–Z), filter (pranikah, usulan, dicabut). Usul **pasal baru, ubah, cabut, keterangan** (baru/ganti/cabut) → **Lembar Pengesahan** (sebelum vs sesudah + alasan) → **tanda tangan dengan jari** berdua → berlaku. "Diskusikan dulu" menunda item; isi lembar berubah = TTD batal. Riwayat versi per pasal. Pasal pranikah hanya bisa diberi keterangan |
| ✅ Live | **Journal** (`/daily-mood/`, dulu Daily Mood / Ruang Catat) | Satu halaman: rantai catat + lencana, kalender mood berisi agenda & libur, catat hari ini atau susulan tanggal lalu (mood, emosi, pengaruh, prompt). Refleksi bulan/tahun/rentang → kesimpulan otomatis + PDF berilustrasi kalender mood. Cadangan & pulihkan. Data pribadi di Supabase (pasangan tidak bisa baca) |
| 🆕 Perlu migrasi + deploy | **Couple Journaling** (Journal › tab **Berdua**) | Evaluasi harian (3 tap), check-in mingguan terpandu (timer 30 menit, satu topik per layar, fakta → dampak → permintaan, rangkum ulang, tindakan + PIC), review bulanan (rekap tren, fokus bulan depan, keputusan target, perlu konselor?). Target personal dinilai diri + pasangan → Selaras / Hampir selaras / Perlu dibicarakan (otomatis masuk agenda). Editor pertanyaan draft → preview → persetujuan → publish (berlaku periode berikutnya) + riwayat versi. Pohon tumbuh bersama, streak per minggu, lencana proses, ekspor PDF/teks untuk konselor, tautan Healing119 & 112. Aktif hanya kalau kedua pasangan setuju. Brief: [`claude/couple-journaling-brief.md`](claude/couple-journaling-brief.md) |
| ✅ Live | **Offline & sinkron** | Input masuk antrean di HP, terkirim otomatis saat online, tanpa data dobel |
| ✅ Live | **Fitur modular** | Admin menyalakan/mematikan Kantong, Agenda, Komitmen, Journal di Panel Admin › Fitur. Menu, Beranda, dan Pengaturan menyesuaikan; server menolak aksi fitur yang mati |
| ✅ Live | **Tema & mode demo** | Gelap/terang berlaku di semua fitur. Mode demo mulai kosong, data hanya di HP |
| ⏳ Perlu setup sekali | **Google Calendar "Rumah Kita"** | Sync to-do berwaktu ke kalender. Secret Google belum diisi di Supabase (PANDUAN §7) |
| 🔜 Menyusul | Komitmen | Sesi evaluasi bulanan (Fase 4d) & import perjanjian pranikah (Fase 4c, menunggu file) |

### Rilis v1.28.0 (26 Des 2026) — Kantong: cari nominal di Riwayat
- Kolom cari di **Riwayat** juga membaca nominal: `50000`, `50.000`, `Rp 50.000`, `50rb`, `1,5jt`. Angka dicocokkan dari depan, jadi `50` menampilkan 50.000 dan 500.000, sedangkan `50.000` tidak menampilkan 500.000.
- Hasil kosong menyebut kata yang dicari dan bulannya. Pencarian tetap per bulan.
- Tanpa migrasi, perilaku Edge Function tidak berubah (hanya nomor versi). Tes baru `test_riwayat_cari.js`. Cache SW `kantong-v88-versi-1-28-0`.

### Lanjutan v1.27.0 (26 Des 2026) — Kantong: mutasi bank dari Jago · RISET, belum dirilis
- **Hanya di staging**, satu paket dengan v1.27.0 di bawah.
- Unggah PDF **riwayat transaksi pocket Jago** (bahasa Inggris, satu pocket, satu bulan kalender, tanpa filter). Bank dikenali sendiri dari isi PDF.
- Bukti hasil baca: saldo tiap baris harus menyambung dan berakhir di saldo yang dicetak Jago. Kalau tidak, prosesnya berhenti.
- Riwayat bulan berjalan dibandingkan sampai tanggal PDF dibuat, jadi catatan setelahnya tidak dianggap salah.
- Pindah pocket, deposito, dan transfer ke rekening sendiri dicatat sebagai transfer. Kantong lawannya disarankan, tetap harus diterima dulu.
- Mandiri belum ada pembacanya. Tanpa migrasi, Edge Function tidak berubah. Cache SW `kantong-v89-versi-1-28-0-contoh`.
- Khusus staging: PDF bank yang belum dikenali menampilkan **contoh format** yang bisa disalin. Nama jadi x dan angka jadi 9 di HP, supaya pembaca bank baru bisa dibuat tanpa mengirim PDF.

### v1.27.0 (26 Des 2026) — Kantong: cocokkan mutasi bank (PDF BCA) · RISET, belum dirilis
- **Hanya di staging.** Jangan merge `staging` → `main` begitu saja sebelum Riki menyetujui fitur ini; rilis fitur lain per commit.
- Tab Catat › **Cocokkan mutasi bank**: unggah e-statement PDF BCA. Hasilnya: belum dicatat, perlu dicek, ada di app tapi tidak di bank, sudah cocok, dan selisih saldo app dengan bank.
- **Kategori wajib dipilih** sebelum tersimpan. Tebakan app hanya jadi saran yang harus diterima dulu. Tarik tunai, bayar kartu kredit, dan uang dari rekening sendiri dicatat sebagai transfer.
- **Tidak dobel**: satu baris bank berpasangan dengan satu catatan (nominal, arah, kantong, tanggal ±2 hari). Yang meragukan ditanyakan. Catatan terbaru dibaca ulang sebelum menyimpan.
- **Privasi**: PDF dibaca di HP (pdf.js 4.10.38 di `kantong/vendor`), tidak dikirim dan tidak disimpan. Kalau hasil baca tidak sama dengan total di PDF, prosesnya berhenti.
- File baru `kantong/mutasi-baca.js`, `kantong/mutasi.js`. Tanpa migrasi, perilaku Edge Function tidak berubah (`core` hanya mengekspor `txEffects`). Tes baru `test_mutasi.js`, `test_mutasi_ui.js` (data karangan). Cache SW `kantong-v87-versi-1-27-0`.

### Rilis v1.26.1 (26 Des 2026) — Kantong: semua reimburse tampil di Ringkasan
- Kartu **Reimburse** baru di Ringkasan untuk reimburse yang tidak masuk Talangan (buku pribadi, atau dibayar kantong Rumah Tangga). Berisi semua bulan, bisa langsung centang / silang. Daftar di Catat juga membaca semua bulan.
- **Perbaikan**: "Menunggu reimburse" di Ringkasan tidak lagi menjumlahkan yang sudah diganti uang keluarga. Yang sudah diganti punya baris sendiri.
- **Pencegahan salah catat**: form menjelaskan siapa yang mengganti saat reimburse dinyalakan; pindah buku tidak lagi mengganti kantong yang membayar.
- **Kategori**: tipe kategori yang sudah dipakai tidak bisa diubah; kategori saldo khusus tidak bisa dijadikan sub, dilepas, atau dinonaktifkan. Kategori yang punya reimburse ditolak sekarang bisa dihapus, dan pembatalan tolaknya memakai kategori pengganti.
- Edge Function berubah (`bootstrap`, `kategori.save`, `kategori.delete`), tanpa migrasi. Cache SW `kantong-v86-versi-1-26-1`.

### Rilis v1.26.0 (26 Des 2026) — Kantong: budget & kategori Rumah Tangga dikunci ke manajer keuangan
- Hanya **manajer keuangan** yang bisa mengubah budget dan kategori buku bersama. Anggota lain melihat saja, tetap bebas mencatat transaksi dan mengatur kantong. Buku pribadi tidak berubah.
- Anggota tetap bisa **Pakai** / **Lepas** kategori Rumah Tangga di dompetnya sendiri, tanpa mengubah nama, warna, atau pos. Selama manajer belum dipilih, semua anggota masih bisa mengatur.
- Pengaturan menjelaskan tugas manajer. Edge Function berubah (`canKelola` di `core.js`), tanpa migrasi. Cache SW `kantong-v85-versi-1-26-0`.

### Rilis v1.25.2 (26 Des 2026) — Kantong: kategori di semua transfer internal
- Form **Transfer** selalu menampilkan **Kategori**. Rumah Tangga ke suami/istri: wajib, jadi deposit. Topup saldo khusus: terisi otomatis. Transfer lain: opsional, hanya penanda dan tidak mengubah hitungan.
- Nama kategori tampil di baris & detail transfer. Edge Function berubah (`cleanTx`), tanpa migrasi. Cache SW `kantong-v84-versi-1-25-2`.

### Rilis v1.25.1 (26 Des 2026) — Kantong: centang & silang di rincian Talangan
- Rincian **Talangan** ("See more") memakai tombol **centang** (sudah di-reimburse) & **silang** (tolak, jadi pengeluaran pribadi) per baris, menggantikan kotak centang. **Setujui semua** untuk menutup sekaligus.
- Talangan yang tidak ditandai reimburse juga bisa ditolak & dibatalkan. Edge Function berubah (`tx.reimburse`), tanpa migrasi. Cache SW `kantong-v83-versi-1-25-1`.

### Rilis v1.25.0 (26 Des 2026) — Kantong: reimburse disetujui atau ditolak
- Tiap reimburse yang menunggu punya tombol **centang** (setujui) & **silang** (tolak), di Catat, Riwayat, dan detail transaksi.
- **Disetujui** = sudah di-reimburse. Pilih asal uangnya seperti biasa. Menyetujui reimburse pasangan: uang pengganti dari kantong Rumah Tangga masuk ke kantong yang membayar.
- **Ditolak** = jadi pengeluaran pribadi yang membayar, keluar dari pengeluaran & budget Rumah Tangga, tidak jadi talangan. Memakai kategori bernama sama di dompet pribadinya kalau ada, selain itu kategori asalnya. Bisa dibatalkan dari detail transaksi.
- Edge Function berubah (`tx.reimburse` menerima `tolak`), tanpa migrasi. Tes baru `test_reimburse.js`, `test_reimburse_ui.js`. Cache SW `kantong-v82-versi-1-25-0`.

### Rilis v1.24.0 (25 Des 2026) — Kantong: kategori bersama
- **Pengaturan > Kategori**: nama yang sama tampil satu baris dengan semua dompet pemakainya. Kategori yang belum dipakai dompetmu punya tombol **Pakai**. Menambah kategori dengan nama yang sudah ada = ikut memakai yang itu, tidak membuat baru. Berlaku untuk Pengeluaran & Pemasukan.
- Catatan & budget tetap terpisah per dompet. Kategori yang masih dipakai pasangan tidak bisa dinonaktifkan atau dihapus, cukup dilepas dari dompet sendiri.
- **Ringkasan > Semua**: satu baris & satu garis per nama kategori, dibagi per dompet (Riki, Febie, Rumah Tangga) dengan nominal masing-masing dan totalnya. Rinciannya ikut digabung. Beda tanda baca atau kata "dan" dianggap sama ("Lain lain" = "Lain-lain", "Makan dan jajan" = "Makan/jajan").
- Kategori lama tidak diubah atau dipindah, hanya digabung di tampilan. Peringatan budget dihitung dari budget dompet masing-masing.
- Edge Function berubah (`kategori.save`), tanpa migrasi. Tes baru `test_kategori_bersama.js`, `test_kategori_bersama_ui.js`. Cache SW `kantong-v81-versi-1-24-0`.

### Rilis v1.23.1 (25 Des 2026) — Kantong: donat ketuk di Ringkasan
- **Donat ketuk di Ringkasan**: ketuk potongan = nama, nominal & persennya tampil di tengah; ketuk tengah = kembali ke total. Isi kartu tetap pemasukan, pengeluaran, selisih. 6 kategori terbesar dapat warna yang pasti berbeda, sisanya abu; daftar Per kategori memakai warna yang sama. Hanya web (`laporan.js`, `kantong.css`), donat Brangkas tidak berubah. Tes `test_donat.js`. Versi app v1.23.1, cache SW `kantong-v80-versi-1-23-1`. Edge Function tidak berubah.

### Rilis v1.23.0 (25 Des 2026) — Kantong: deposit per kategori
- **Transfer Rumah Tangga → dompet Riki/Febie** wajib pilih kategori dan jadi **deposit** kategori itu. Transfernya belum dihitung pengeluaran; baru dihitung saat dibelanjakan.
- **Catat pengeluaran**: kalau kategorinya masih punya deposit, muncul pilihan **Pakai deposit**. Belanja yang melebihi sisa dicatat jadi 2: dari deposit, dan talangan.
- Kartu **Deposit** di Catat & Ringkasan: sisa per kategori, Pakai, **Kembalikan** ke dompet Rumah Tangga, riwayat. Deposit yang sudah dipakai tidak bisa dihapus / dikecilkan di bawah pemakaiannya.
- Terpisah dari Talangan: mengganti talangan tetap lewat kartu Talangan. Transfer lama tidak berubah; yang belum terpakai bisa dijadikan deposit dengan mengisi kategorinya.
- Edge Function berubah (`tx.save`, `tx.delete`, bootstrap `deposit`), tanpa migrasi. Tes baru `test_deposit.js`, `test_deposit_ui.js`. Cache SW `kantong-v79-versi-1-23-0`.

### Rilis v1.22.0 (25 Des 2026) — Kantong: pengaturan kantong & saldo khusus
- **Pengaturan › Kantong** dibagi per bagian yang bisa **dibuka-tutup**: kantong per orang, saldo khusus, kategori. Keadaannya diingat di HP.
- **Hapus kantong** dengan popup konfirmasi, hanya untuk yang belum pernah dipakai (ikon hapus di daftar). Yang punya catatan ditawarkan **nonaktif** supaya riwayat & saldo tetap benar.
- **Saldo khusus** ditambah, diubah, dan dihapus di Pengaturan. Halaman Kantong hanya menampilkan saldo yang sudah ada.
- Edge Function berubah (aksi `kantong.delete`, bootstrap `pakai`). Migrasi `20261225000000_hapus_kantong.sql` (fungsi `kantong_simpan`, data tidak disentuh). Tes baru `test_atur_kantong.js`. Cache SW `kantong-v78-versi-1-22-0`.

### Rilis v1.21.0 (24 Des 2026) — Pomodoro di To-do
- **Tombol timer di tiap to-do** (untukku & Bersama, belum selesai): fokus lalu istirahat, bawaan **25-5**, bisa diubah (maks 180 / 60 menit) dan diingat di HP itu.
- **Musik lofi**, 3 pilihan (Tenang, Beat, Hujan), berulang selama fokus, berhenti saat istirahat / dijeda, bisa dimatikan. Istirahat mulai otomatis; fokus berikutnya menunggu diketuk.
- Bar timer tampil di semua tab Agenda. Waktu dihitung dari jam selesai, jadi tetap benar walau app ditutup. Musik berhenti kalau pindah ke fitur lain.
- Lagu CC0 dari OpenGameArt: "Chill lofi inspired" (omfgdude/qubodup), "Letting Go Of The Past" & "Love" (HoliznaCC0). Sumber & cara mengganti: `kantong/tools/make_suara.py`.
- File: `public/agenda/pomodoro.js` + `.css`, tes `test_pomodoro.js`. Tanpa perubahan database; Edge Function hanya nomor versi. Versi app v1.21.0, cache SW `kantong-v77-versi-1-21-0`.

### Rilis v1.20.0 (24 Des 2026) — Catatan & To-do
- **Catatan**: tab Untukku/Bersama/Semua diganti **cari + filter** (pembuat, jenis). Satu daftar untuk berdua, tag = siapa yang membuat. Catatan baru bisa diubah berdua (`pemilik = bersama`); catatan lama tetap hanya bisa diubah pemiliknya.
- **To-do**: untuk diri sendiri atau pasangan saja (Agenda & Beranda). To-do lama milik Bersama tampil di dua daftar. Pembuat boleh mengubah & menghapus to-do yang ia titipkan. Agenda & evaluasi tetap boleh Bersama.
- **To-do berjam = notifikasi HP** sekali tepat di jamnya (jam sudah lewat = besok). Migrasi `20261224100000_push_todo_jam.sql`, Edge Function berubah (`push.mjs`). Cron push hanya jalan di production.
- Tes baru `test_catatan_todo.js`. Versi app v1.20.0, cache SW `kantong-v74-versi-1-20-0`.

### Rilis v1.19.0 (24 Des 2026) — Kantong: rincian talangan per orang
- **Kartu talangan** (Catat & Ringkasan) ringkas: nama, total yang belum diganti, See more. Setelah diketuk: belanja yang belum diganti (talangan **dan** reimburse dari kantong pribadi), uang Rumah Tangga yang masih dipegang orang itu per transfer, dan sisa akhirnya.
- **Peruntukan jelas**: uang yang dipegang ditulis sesuai keterangannya. Transfer tanpa keterangan dicocokkan ke pengeluaran yang nominalnya sama ("Sepertinya pengganti …"), sekali ketuk dipasangkan dan keterangannya terisi. Transfer pengganti baru otomatis bernama pengeluaran yang diganti.
- **Tandai dibayar**: pakai uang yang sudah dipegang (tanpa transfer baru), transfer baru, atau gabungan. Penutupan pakai uang yang dipegang bisa dibatalkan.
- **Perbaikan**: reimburse yang diganti dari uang keluarga sekarang ikut total harian & rincian kategori, sama dengan Ringkasan.
- Edge Function berubah (aksi `talangan.lunas` + `titipan`, `talangan.batal`, bootstrap `pegangan`), tanpa migrasi. File baru `kantong/talangan.js`. Tes baru `test_talangan.js`, `test_talangan_ui.js`. Cache SW `kantong-v73-versi-1-19-0`.

### Rilis v1.18.1 (24 Des 2026) — Agenda: hapus to-do langsung dari daftar
- **To-do**: ikon hapus di kanan setiap to-do, sekali ketuk langsung terhapus, bisa **Urungkan** 5 detik. Hanya to-do sendiri & Bersama; agenda & catatan tetap dihapus lewat detailnya.
- Tes baru `test_todo_hapus.js`. Versi app v1.18.1, cache SW `kantong-v68-versi-1-18-1`. Edge Function tidak berubah.

### Rilis v1.18.0 (24 Des 2026) — Kantong: saldo khusus
- **Saldo khusus** di Kantong: Pendidikan, Kesehatan, Fashion, Dana darurat (bisa tambah lain). Tiap saldo = rekening sendiri di Rumah Tangga dengan satu kategori, topup per bulan, dan batas.
- **Topup** = pengeluaran bulan itu & memakai budget kategorinya. **Belanja dari saldo** hanya mengurangi saldo: tetap tercatat dengan label "Dari …", tidak dijumlah lagi. Contoh: topup 500rb + berobat 300rb → total 500rb, dipakai dari saldo 300rb, sisa saldo 200rb.
- Pengingat topup di halaman Catat (sekali konfirmasi, nominal bisa diubah), topup terakhir dipaskan ke batas, berhenti saat penuh. Saldo boleh minus.
- Pilih kategori yang punya saldo → otomatis dibayar dari saldo itu (bisa diganti). Beranda: saldo dompet Rumah Tangga tidak termasuk saldo khusus.
- Backend: migrasi `20261224000000_saldo_khusus.sql` (hanya menambah kolom), aksi baru `kantong.topup`. Tes baru `test_saldo.js`, `test_saldo_ui.js`. Cache SW `kantong-v67-versi-1-18-0`. Edge Function berubah.

### Rilis v1.17.5 (24 Des 2026) — Kantong: kartu Kantong Mini & Brangkas
- Tombol di tab Catat jadi **kartu berilustrasi** (tinggi 96px): Kantong Mini = saku denim berjahit + pouch uang, Brangkas = pintu baja + brankas & emas. Tema gelap & terang.
- Gaya di file baru `kantong/kantong.css` (hanya halaman Kantong). Versi app v1.17.5, cache SW `kantong-v67-versi-1-17-5`. Edge Function tidak berubah.

### Rilis v1.17.4 (22 Des 2026) — Menu bawah sticky & zoom dikunci
- **Komitmen & Journal (HP)**: menu bawah sticky, ikut alur halaman (`body.nav-lengket` di `shared/nav.css`), tidak lagi `position: fixed`. Desktop tetap.
- **Semua halaman app**: tidak bisa di-zoom (cubit, ketuk dua kali, zoom otomatis di kolom isian). Scroll tetap jalan.
- Tes `kantong/tools/test_nav.js` ditambah: menu di ujung halaman / isi pendek, cubit dua jari di 8 halaman.
- Versi app v1.17.4, cache SW `kantong-v65-versi-1-17-4`. Edge Function tidak berubah.

### Rilis v1.17.3 (22 Des 2026) — Menu bawah Komitmen & Journal
- **Perbaikan**: menu bawah geser ke atas saat membuka Komitmen & Journal. Komitmen memakai meta app terpasang (iPhone) yang sama dengan halaman lain; Journal men-scroll seluruh halaman, bukan kotak di dalamnya (judul & tab ikut naik saat di-scroll).
- Tes baru `kantong/tools/test_nav.js`: posisi menu harus sama di semua halaman.
- Versi app v1.17.3, cache SW `kantong-v62-versi-1-17-3`. Edge Function tidak berubah.

### Rilis v1.17.2 (19 Des 2026) — Kantong: pilih dompet dulu
- Form catat (Bayar pakai / Dari / Ke) dan sheet reimburse terbayar: **pilih dompet dulu** (Riki / Febie / Rumah Tangga), baru kantongnya. Ganti dompet = otomatis pilih kantong terakhir di dompet itu. Kalau cuma 1 dompet, namanya tampil di label.
- Ikut terdampak (form yang sama): catat cepat di Beranda, Agenda, Pengaturan. Gaya tombol di `shared/styles.css`.
- Versi app v1.17.2, cache SW `kantong-v60-versi-1-17-2`. Edge Function tidak berubah.

### Rilis v1.17.1 (19 Des 2026) — Kantong: reimburse dari dompet keluarga tetap masuk budget
- **Perbaikan**: belanja Rumah Tangga yang ditalangi kantong pribadi lalu diganti dari dompet keluarga (mis. Wifi rumah, kategori Sumbangan keluarga) sebelumnya hilang dari pengeluaran & budget setelah ditandai terbayar.
- Tandai terbayar di buku bersama sekarang punya pilihan **Uang pengganti dari**: kantong keluarga → dicatat 1 transfer otomatis, pengeluaran **tetap dihitung**, tidak dobel; **Pihak luar (kantor, usaha)** → keluar dari hitungan seperti dulu.
- Ubah nominal / batal terbayar / hapus transaksi ikut memperbarui transfer otomatisnya. Kartu utang antar dompet tidak terpengaruh.
- Versi app v1.17.1, cache SW `kantong-v59-versi-1-17-1`. Edge Function di-deploy ulang.

### Rilis v1.17.0 (14 Des 2026) — Journal (dulu Daily Mood)
- **Ganti nama** Daily Mood → **Journal** (menu, Beranda, Pengaturan, tab Berdua, Panel Admin). Alamat `/daily-mood/` & id fitur `mood` tetap.
- **Satu halaman** (tab Jurnal): tab Hari ini + Kalender digabung. Tap tanggal lalu di kalender untuk **catat susulan**.
- **Agenda & libur di kalender Journal**: titik agenda + daftar agenda di tanggal terpilih (milikku + bersama, baca saja), tanggal merah libur nasional.
- **Rantai catat + 8 lencana** (3/7/14/30/60/100/180/365 hari), dirayakan sekali dengan pesan afirmasi; toast terima kasih setiap mencatat.
- **Refleksi Bulan / Tahun / Rentang**: kalender mood, kesimpulan otomatis (hanya kalimat yang datanya cukup), emosi, pengaruh, agenda di hari berat/baik, pertanyaan refleksi. **PDF** berilustrasi kalender mood tiap bulan terisi; tulisan harian opsional.
- Versi app v1.17.0, cache SW `kantong-v58-versi-1-17`. Edge Function di-deploy ulang (nama fitur di server).

### Rilis v1.16.0 (14 Des 2026) — Kalender: tanggal merah libur nasional
- **Libur nasional & cuti bersama** di Kalender Agenda: angka merah di grid, nama libur di panel hari ("Libur nasional" / "Cuti bersama").
- Chip **Libur nasional** di bawah kalender untuk tampil/sembunyi (tersimpan per perangkat, bawaan tampil).
- Data 2026 (17 libur + 8 cuti, SKB 1497/2/5 Th 2025) & 2027 (18 libur + 8 cuti, SKB 1205/3/2 Th 2026) di `public/agenda/libur.js`, dicek silang dengan [guangrei/APIHariLibur_V2](https://github.com/guangrei/APIHariLibur_V2). Tahun berikutnya: tambah setelah SKB terbit, lalu `node kantong/tools/test_libur.js`.
- Versi app v1.16.0, cache SW `kantong-v57-versi-1-16`.

### Rilis v1.15.0 (11–13 Des 2026) — Kantong Mini & Brangkas (fitur tambahan Kantong, bawaan MATI), polish Impeccable
- **Kantong Mini** (`/kantong/mini/`): dompet acara/proyek, sekali pakai atau jangka panjang. Member = user app atau orang luar (nama saja). Topup / pengeluaran (dari saldo atau "dibayar oleh" = talangan) / pengembalian / settle. Bagi rata, nominal, porsi, 1 orang. Budget total + kategori atau per tahap. Settle-up transfer paling sedikit, tandai lunas. Bagikan ringkasan WA & unduh CSV. Status Berjalan → Dihitung → Selesai (arsip).
- **Brangkas** (`/kantong/brangkas/`): investasi Sendiri (tidak terlihat pasangan, dijaga server) / Bersama. Total aset = cash dompet + Brangkas (Kantong Mini tidak dihitung). Modal vs nilai sekarang, donut per jenis, bisa dicairkan vs terkunci, show/hide per aset, simulasi proyeksi (tidak disimpan). Harga buyback emas hanya lewat tombol **Cek harga terbaru**; gagal = harga terakhir "per tanggal X" + isi manual.
- **Ke dompet hanya 2 jalur:** topup/setor = Transfer "Ke Kantong Mini: <nama>" / "Ke Brangkas", kembali/cair = Transfer "Dari …". Bukan pengeluaran, tidak memotong budget. Untung cair & kupon = Pemasukan kategori sistem **Hasil investasi**. Transaksi dompet ini terkunci di Riwayat (ubah lewat fiturnya).
- **Nyalakan:** Panel Admin › Fitur (Kantong Mini, Brangkas). Mati kalau Kantong mati. Saat menyala, muncul 2 tombol di tab Catat di bawah jatah bulan ini.
- Backend: migrasi `20261205000000_kantong_mini_brangkas.sql` (6 tabel baru per rumah tangga + `public.harga_emas`, hanya menambah), Edge Function + `emas.mjs`. Tes baru `test_km_brangkas.js`. Cache SW `kantong-v39-km-brangkas`.
- **Update 11 Des 2026:**
  - **Kartu Kantong Mini di Beranda** (dipoles dengan panduan Impeccable: tanpa label di atas judul, tanpa kotak di dalam kartu, teks sekunder ikut warna kartu dengan kontras ≥ 4.5:1, tombol sejajar di dasar): tiap Kantong Mini yang belum Selesai tampil sebagai kartu (nama, tanggal rencana, saldo, pemasukan, pengeluaran, budget) dengan latar ilustrasi sesuai nama (liburan / rumah / acara / alam). Tombol **Tambah catatan** membuka form catat langsung di Beranda; ketuk judul = buka detail. Hilang setelah Kantong Mini ditutup (Selesai & arsipkan).
  - **Brangkas: semua isian opsional.** Aset bisa ditambah tanpa modal / jumlah (lengkapi nanti). Emas tanpa modal (mis. hadiah) tetap dinilai dari gram × harga buyback. Setor boleh hanya jumlah (gram/unit). Wajib modal/nominal hanya kalau dananya dari dompet.
  - **Harga emas diperbaiki**: logammulia.com menolak server (403) & API komunitas mati (404), jadi tidak pernah dapat harga. Sumber baru: **galeri24.co.id** (tabel ANTAM) lalu **anekalogam.co.id**; logammulia.com tetap dicoba pertama.
  - Sheet catat Kantong Mini: tap Simpan setelah isi nominal tidak lagi hilang. Cache SW `kantong-v47-km-polish`.
  - **Skill Impeccable dipasang** di `.claude/skills/impeccable/` (v4.13.8, Apache 2.0) + aturan desain di CLAUDE.md. **Polish semua fitur** (cek otomatis kontras semua teks di 9 halaman × tema gelap/terang: 0 di bawah 4.5:1):
    - Bersama: token `--text-3`, placeholder, label menu bawah (terang) dinaikkan kontrasnya; chip aktif terang pakai teks putih; ikon SVG tutup/centang/mata menggantikan glyph; warna seleksi teks bertema.
    - Kantong: label "Sekali saja" / "Langkah x dari 4" di atas judul diganti progress bar; pos budget tanpa bilah satu sisi. Kantong Mini: input tanggal Mulai/Selesai tidak meluber; ikon hapus SVG. Brangkas: tombol mata SVG.
    - Komitmen: keterangan, pernyataan, baris aktif & usulan pakai tint (bukan bilah/ring terpotong).
    - Daily Mood: emoji (fase bulan, lencana, gembok, bendera, pensil, daun/cabang/bunga) jadi ikon SVG; lencana terkunci tanpa opacity.
    - Agenda (hapus jam), Pengaturan (hapus tag), Admin (gembok, tombol Masuk terang): ikon SVG / kontras. Cache SW `kantong-v49-impeccable`.
  - **Form pengeluaran Kantong Mini:** tab "1 orang" dihapus (sama dengan Rata + pilih satu orang; data lama otomatis tampil sebagai Rata), ganti cara bagi = semua member terpilih, input nominal per orang berawalan Rp, Keterangan pindah ke paling bawah. Tombol "Buat Kantong Mini" ikut kolom tengah di desktop; tombol Kantong Mini/Brangkas di tab Catat tanpa garis bawah. Cache SW `kantong-v50-km-form`.
  - **Audit konsistensi sebelum rilis (Impeccable craft-floor):** kontras 10 halaman × gelap/terang × HP/desktop lolos, 0 error JS. Tanda "+" teks di tombol (Komitmen, Kantong, Kantong Mini, Daily Mood) diganti ikon plus SVG seperti tombol lain; tombol Daily Mood datar tanpa bayangan offset (sama dengan fitur lain); pemberitahuan "Dicabut pasanganmu" di Komitmen pakai tint penuh, bukan bilah satu sisi. Cache SW `kantong-v52-polish-konsisten`.
  - **Audit Impeccable lengkap (detektor resmi, 9 halaman × gelap/terang × HP/desktop):** Beranda desktop dua kolom seimbang (To-do & Tambah cepat pindah ke kolom kanan; urutan HP tetap); kartu Siklus di Beranda tanpa kartu di dalam kartu; teks kecil Brangkas 11px → 12px; angka sama lebar (`tabular-nums`) & paragraf tanpa kata yatim di semua fitur (`shared/tokens.css`). Sisa temuan disengaja: font Plus Jakarta Sans (identitas), label "Bersama" per agenda (data), segmented control (bukan kartu). Cache SW `kantong-v54-audit-impeccable`.
  - **Impeccable: PRODUCT.md, DESIGN.md ("Meja Dapur Berdua"), hook desain otomatis, polish aturan Penanda Kecil:** tombol, chip aktif & banner tidak lagi diisi penuh warna fitur. Komitmen (Bahasan baru, Tanda tangani, chip filter, banner & kartu usulan), Daily Mood (semua tombol & chip terpilih, saklar Berdua), Beranda/Pengaturan (tombol Lihat kesepakatan & Daily Mood) memakai hijau Kantong / netral; warna fitur tinggal di ikon, tag, tint. Cache SW `kantong-v55-penanda-kecil`.
  - **Nomor versi app** di Pengaturan sekarang v1.15.0 (sebelumnya masih v1.12.0). Cache SW `kantong-v56-versi-1-15`.

### Yang baru (v1.14.0 · 4 Des 2026) — mode lihat, checklist, deskripsi to-do
- **Catatan dibuka dalam mode lihat dulu, layar penuh** (judul tebal, isi rapi, tombol Ubah menempel di bawah). Tombol **Ubah catatan** → form; **Batal** kembali ke mode lihat.
- **Checklist di catatan**: tombol **Checklist** di atas kolom tulis menjadikan baris item ☐. Enter di item = item baru; Enter di item kosong = keluar dari checklist. Ketik `[ ]`/`- [ ]`/`[x]` juga otomatis jadi ☐/☑.
- Di mode lihat: **ketuk item untuk centang**, **Tambah item checklist…** langsung di bawah daftar. Catatan **Bersama** yang sedang dibuka menarik data tiap 15 detik, jadi centang pasangan ikut muncul (cocok untuk belanja berdua).
- **To-do bisa punya deskripsi** (opsional, kotak centang **Tambah deskripsi**, default mati seperti sebelumnya). Deskripsi juga bisa berisi checklist.
- To-do berdeskripsi/judul panjang dibuka di **Detail to-do** dulu (bisa centang selesai & item dari situ); to-do pendek tetap langsung ke form ubah.
- Daftar Agenda & Beranda menampilkan ringkasan isi + progres checklist (mis. 2/5).
- Disimpan sebagai teks biasa di kolom `isi` (☐/☑ di awal baris): **tanpa migrasi, Edge Function tetap v44**. Cache SW `kantong-v37-catatan-full`.
- Batasan: centang bersamaan dari dua HP = simpanan terakhir yang menang untuk seluruh teks catatan (jarang terjadi; sinkron tiap 15 detik saat dibuka).

### Infra (v1.14.0 · 4 Des 2026) — staging terpisah dari production
- **Branch:** `main` = production, `staging` = tempat mencoba. Branch kerja diberi nama `<jenis>/<fitur>-<ringkas>` (aturan lengkap di `CLAUDE.md`).
- **Web staging:** https://dompet-app-git-staging-membersamai.vercel.app (login Vercel), ada label **STAGING** di atas layar.
- **Backend staging:** Edge Function `kantong-staging` (kode sama dengan `kantong`) + rumah tangga tes bertanda `staging` dengan akun `tes.master` & `tes.anggota`. Akun asli ditolak di staging, akun tes ditolak di production, Panel Admin & cron push mati di staging.
- Web memilih backend dari domain (`public/shared/env.js`).
- **CI:** `.github/workflows/tes.yml` menjalankan tes semua fitur (core, Couple Journaling, Siklus, push, Edge Function, SQL, Daily Mood di browser) di setiap push/PR ke `staging` & `main`.
- `deploy_supabase.js` wajib `--staging` atau `--production`.
- Backend: migrasi `20261204000000_staging.sql` (kolom `rumah_tangga.staging`, `kantong_sesi` membawa tanda staging, `kantong_staging_siapkan()`).

### Perbaikan (v1.13.1 · 4 Des 2026) — Daily Mood tidak pernah menghapus catatan di server
- **Bug:** kalau data Daily Mood di HP terhapus (mis. browser membersihkan penyimpanan) tapi catatan sinkronnya masih ada, app mengirim `jurnal.delete` untuk semua entri ke server. Belum pernah terjadi di data `rt_1` (0 entri terhapus), tapi bisa kapan saja.
- Daily Mood tidak punya fitur hapus entri, jadi HP **tidak lagi pernah mengirim `jurnal.delete`**. Antrean hapus lama di HP dibuang.
- Entri yang hilang di HP **diambil ulang dari server**. Entri yang hilang di server **dikirim ulang dari HP** (bukan dihapus dari HP).
- Tarik data saat Daily Mood dibuka tidak lagi bisa terlewat bila ada kiriman yang sedang berjalan.
- Hanya frontend (`public/daily-mood/app.js`, cache SW `kantong-v35-mood-aman`). Tanpa migrasi, Edge Function tetap v44.

### Yang baru (v1.13.0 · 3 Des 2026) — multi rumah tangga, database terpisah
- **Tiap rumah tangga punya schema Postgres sendiri** (`rt_1`, `rt_2`, …) berisi semua datanya (keuangan, agenda, komitmen, jurnal, siklus, setelan fitur). Tidak ada baris yang dipakai bersama antar rumah tangga.
- `public` hanya menyimpan akun: `rumah_tangga`, `login`, `sesi`, `push_*`. Server menentukan schema dari **sesi login**, tidak pernah dari app.
- **Panel Admin › Tambah akun** wajib memilih dulu: **Rumah tangga baru** (akun jadi *master*, schema baru dibuat otomatis dari cetakan `rt_template`) atau **Gabung rumah tangga** yang sudah ada (*anggota*).
- Admin hanya melihat akun & setelan (fitur, manajer keuangan, nama rumah tangga) **per rumah tangga**; isi data tidak pernah dikirim ke panel.
- Data Riki & Febie dipindah utuh ke `rt_1` (tanpa salin/ubah baris). Akun Dhika (tanpa data) dihapus.
- Peran `master`/`anggota` menggantikan hardcode `riki`/`istri`: kotak TTD Komitmen (master = kotak pertama), pemilik Siklus di rumah tangga lain = anggota pertama.
- Google Calendar "Rumah Kita" (satu kalender) hanya untuk rumah tangga yang ditandai `rumah_tangga.kalender` (= `rt_1`). Push agenda "Bersama" hanya ke anggota rumah tangga itu.
- Kode koneksi lama (`akses`) tidak dipakai lagi; login wajib username + password.
- Backend: migrasi `20261203000000_rumah_tangga.sql`, Edge Function `kantong` v43.

### Rilis v1.12.0 (1 Des 2026) — transfer internal bukan pengeluaran
- Semua **transfer antar kantong** (pindah kantong, setoran pribadi → Rumah Tangga, penggantian talangan) **tidak dihitung** sebagai pengeluaran/pemasukan dan tidak memakai budget, kecuali topup ke saldo khusus. Yang dihitung = belanja nyata. Di Ringkasan tampil terpisah sebagai "Transfer masuk/keluar (tidak dihitung)".
- Toggle "Tampilkan setoran Rumah Tangga di grafik" dihapus (tidak relevan lagi). Kategori sistem setoran disembunyikan dari daftar kategori & budget; budget setoran lama diabaikan.
- Server: Edge Function `kantong` v42 (gabungan push agenda + transfer internal).

### Perubahan terbaru (UI konsisten)
- **Daily Mood desktop**: kolom 720px & jarak atas 40px, sama dengan Kantong/Agenda/Pengaturan; latar tidak lagi bergaris; tab bergaya segmen yang sama; sel kalender tidak lagi persegi raksasa; minggu mulai Senin (sama dengan Kalender Agenda).
- **Kartu & tombol bulat** di Kantong, Agenda, Komitmen, Pengaturan memakai garis tipis 1px seperti Beranda (lebih terbaca di tema terang).
- Beranda: kartu Siklus yang disembunyikan tidak lagi tampil sebagai kotak kosong.
- Komitmen: bar mode demo punya tombol **Keluar** seperti halaman lain; jarak atas disamakan.
- Kantong › Riwayat: kolom cari kembali sejajar kolom konten di desktop.

### Perubahan terbaru (Agenda)
- To-do: tombol Agenda dihapus (agenda ditambah lewat tab Kalender). Input to-do pindah ke bawah, melayang di atas menu, ikut naik saat keyboard terbuka.
- To-do bisa diberi **jam opsional** (default tanpa jam): ikon jam di input bawah atau field "Jam (opsional)" saat ubah to-do. Hanya penanda jam, tanpa tanggal, tidak masuk Kalender/Google Calendar. To-do berjam tampil paling atas, urut jam. Server: Edge Function `kantong` v40.
- Catatan: tombol **Tulis catatan** jadi tombol melayang. Preview catatan menampilkan "Dibuat …" / "Diedit …".
- Semua popup (sheet) bisa ditutup dengan menarik ke bawah.
- **Push notifikasi agenda** (Web Push): Pengaturan › Agenda › Notifikasi HP. Backend: migrasi `20261202000000_push.sql` + `20261202010000_push_kunci.sql` (pg_cron tiap menit, kunci di Vault), `supabase/functions/kantong/push.mjs`. Server sudah terpasang (Edge Function v40, 1 Des 2026); app aktif setelah merge ke `main`. Setup: PANDUAN §9.

### Rilis v1.11.0 (1 Des 2026) — hapus kategori & template keluarga
- **Pengaturan › Kantong › Kategori › (pilih kategori) › Hapus kategori.** Sub-kategori bisa: **pindah ke kategori lain**, **masuk kategori baru** (nama diisi, ikut buku/warna/pos lama), atau **jadi kategori utama**. Transaksi pindah ke kategori pengganti (otomatis ke tujuan sub / induknya), budget digabung ke kategori utama pengganti. Kategori otomatis (setoran, reimburse) tidak bisa dihapus.
- **Template kategori** diganti daftar keluarga: Personal (Makan/jajan, Ojol/taxi, Kendaraan pribadi, Emoney, Bank, Paket data, Cafe/hangout, Lain-lain) & Bersama (Cicilan … Tak terduga, 19 kategori). Pilihan level disembunyikan karena isinya satu daftar.
- Backend: migrasi `20261201000000_hapus_kategori.sql` (`kantong_simpan` menerima baris hapus, hanya untuk tabel kategori & budget) terpasang, Edge Function `kantong` v39.
- Data: kategori buku Riki & Rumah Tangga sudah diganti ke daftar baru; budget Rumah Tangga Des 2026 (Rp13 jt) dibagi ulang 40:30:20:10.

### Rilis v1.8.0
- **Fitur modular:** admin memilih fitur aktif (Panel Admin › Fitur). Bisa dipakai hanya untuk keuangan, tanpa fitur lain.
- **Satu navigasi:** semua fitur (termasuk Daily Mood & Komitmen) memakai menu bawah & header yang sama. Daily Mood tidak lagi jadi app terpisah (manifest & service worker ikut app utama).
- **Bersih saat pertama dibuka:** data contoh dihapus dari mode demo dan dari database (pasal Komitmen contoh).
- Backend: migrasi `20261121100000_fitur.sql` (tabel `app_setting`), Edge Function `kantong` v32.

### Rilis sebelumnya (v1.7.0)
- **Siklus**: kalender haid untuk Febie, tampil di Kalender Agenda. Bisa ditampilkan/disembunyikan oleh Febie maupun Riki (chip "Siklus" di kalender atau Pengaturan › Siklus). Tabel `siklus` + `siklus_atur`, migrasi `20261121000000_siklus.sql`.
- **Agenda › Kalender** menggantikan tab Jadwal: grid bulan (titik biru = agenda), tap tanggal untuk detail, daftar agenda terdekat.
- **To-do tanpa atur waktu**: cukup tampil "Dibuat …". Yang butuh tanggal & jam dibuat sebagai **Agenda** (to-do lama yang sudah berwaktu otomatis pindah ke Kalender).
- Beranda: kartu **Agenda terdekat** dan **Siklus**.
- Backend dirapikan: fungsi trigger `kantong_admin_tandai` diberi `search_path` tetap & dicabut dari anon/authenticated (peringatan Security Advisor).

### v1.6.0
- **Komitmen Fase 4b:** ubah & cabut pasal, keterangan, Lembar Pengesahan, tanda tangan berdua, Diskusikan dulu, Riwayat.
- Nama app jadi **Family App** (fitur keuangan tetap bernama Kantong).
- Pengaturan semua fitur pindah ke Beranda (expand-collapse); tab Pengaturan Kantong & halaman Setelan dihapus.
- Agenda jadi halaman sendiri; Ruang Catat jadi **Daily Mood** dan sinkron ke Supabase.
- Komitmen: usul & tarik pasal baru.
- Repo dirapikan per fitur; file redundan dihapus (config Cloudflare, font duplikat).
- Backend: database 4 migrasi terpasang, Edge Function `kantong` v14.

---

## Setup login & admin panel (sekali saja)

1. **Jalankan migrasi** — Supabase › SQL Editor › tempel & Run isi file berurutan:
   - `supabase/migrations/20261119000000_login.sql`
   - `supabase/migrations/20261119100000_admin.sql`
   - `supabase/migrations/20261120000000_ganti_password.sql`
2. **Deploy Edge Function** `kantong` (terminal, di folder repo):
   ```bash
   supabase functions deploy kantong --no-verify-jwt --project-ref serskylzlevhjidqrvjm
   ```
3. **Buat akun admin pertama** (SQL Editor):
   ```sql
   select kantong_atur_login('riki', 'riki', 'password-kuat-min-8');
   update login set admin = true where user_id = 'riki';
   ```
4. **Merge branch ke `main`** → Vercel rilis otomatis.
5. **Buka admin panel** `https://<url-vercel>/admin/` → masuk dengan akun admin.
6. **Buat akun lain** di panel: **+ Tambah akun** → pilih **Rumah tangga baru** (isi nama) atau **Gabung rumah tangga** → isi ID, nama, username → Simpan → salin password yang muncul → kirim lewat jalur pribadi.
7. **Login di HP**: buka app → isi username + password → Masuk.

### Admin panel (`/admin/`)
- **Rumah tangga**: chip per rumah tangga (jumlah akun), ganti nama. Akun, Fitur, dan Manajer keuangan tampil per rumah tangga yang dipilih.
- Tambah akun: **wajib pilih rumah tangga baru / gabung** (rumah tangga tidak bisa dipindah setelahnya). User baru otomatis dapat buku pribadi di rumah tangganya. Ubah nama/username, aktif/nonaktif, jadikan admin.
- **Privasi**: panel hanya mengelola akun & setelan; isi data rumah tangga tidak bisa dibuka dari sini.
- **Reset password** (user lupa) → password **sementara** acak 12 karakter, tampil sekali, semua HP user itu keluar. Saat login, user **wajib membuat password baru sendiri** — admin tidak pernah tahu password user.
- User bisa ganti password kapan saja: **Beranda › Pengaturan › Umum › Ubah password** (perangkat lain otomatis keluar).
- Keluarkan semua HP, hapus login (data rumah tangganya tetap aman).
- Pengaman: admin tidak bisa menonaktifkan/menghapus akunnya sendiri; non-admin ditolak server.

## Cara pakai

### Pertama kali
1. Buka URL app di HP → **Install app** (Android: menu ⋮; iPhone: Share → Add to Home Screen).
2. Buka app dari home screen → isi **username + password** → **Masuk**.
3. Akun dibuat admin di Supabase **SQL Editor** (password min. 8 karakter, di-hash bcrypt):
   ```sql
   select kantong_atur_login('riki',  'riki',  'password-rahasia');
   select kantong_atur_login('istri', 'febie', 'password-rahasia');
   ```
   Menjalankan ulang = ganti password + semua perangkat user itu otomatis keluar (dipakai kalau HP hilang). 5x salah password = akun terkunci 15 menit.
4. **Beranda › Pengaturan › Kantong**: isi saldo tiap kantong sesuai aplikasi bank, atur kategori & budget bulanan.
5. Belum punya kode? Tombol **Coba mode demo** memakai data contoh di HP saja.

### Sehari-hari
- **Kantong › Catat** (tab pertama): ketik nominal → keterangan → kategori (ditebak otomatis dari catatan sebelumnya) → kantong → Simpan. Enter di nominal = simpan.
- **Agenda › To-do**: ketik → Enter untuk simpan cepat. **Atur waktu** untuk tanggal/jam → masuk Google Calendar.
- **Ringkasan**: geser bulan, ketuk kategori untuk rincian.
- **Riwayat**: cari keterangan/kategori, ketuk transaksi untuk ubah/hapus.
- Sinkron otomatis (Supabase). Status sinkron manual ada di **Beranda › Pengaturan › Umum**.

---

## Fitur

### Keuangan
- **3 buku**: Riki, Febie (pribadi), Rumah Tangga (bersama). Tiap orang menulis bukunya sendiri + Rumah Tangga, bisa melihat semua. Aturan dijalankan di server.
- **Tipe transaksi**: Pengeluaran, Pemasukan, Transfer antar kantong.
- **Kantong**: Cash, Debit, E-wallet, Kartu Kredit (tagihan & limit). Saldo dihitung otomatis dari transaksi.
- **Kategori**: per buku, warna, bisa dinonaktifkan, pilihan "tidak dihitung" untuk titipan/reimburse. Tebakan kategori dari keterangan.
- **Budget bulanan** per kategori; bulan berikutnya mewarisi otomatis. Kartu "Jatah bulan ini tinggal segini" di Catat.
- **Setoran Rumah Tangga**: transfer pribadi → dompet bersama dihitung sebagai pengeluaran pribadi & pemasukan RT, tidak dobel di tampilan "Semua". Bisa disembunyikan dari grafik.
- **Talangan**: belanja RT yang dibayar pakai uang pribadi tercatat per transaksi; centang yang sudah diganti → **Catat transfer**. Lebih/kurang bayar jadi titipan/utang berjalan.
- **Reimburse kantor**: tandai "akan di-reimburse", tetap dihitung sampai ditandai terbayar; uang masuk dicatat otomatis.
- **Ringkasan**: donut per kategori, pemasukan/pengeluaran/selisih, sisa budget, saldo kantong, rincian per kategori.
- **Riwayat**: per bulan, pencarian, filter "menunggu reimburse". Hapus = soft delete (baris tetap ada di database).

### To-do rumah tangga
- Pemilik: **Riki / Febie / Bersama**. Filter **Untukku** (milikku + bersama), **Bersama**, **Semua**.
- Tambah cepat tanpa waktu, atau **Atur waktu**: tanggal + jam + durasi (default 30 menit) atau **Seharian**.
- Centang selesai (bersama: dicatat siapa yang menyelesaikan), ubah, hapus.
- To-do berwaktu → event di Google Calendar **Rumah Kita** dengan awalan `[R]`/`[F]`/`[B]`, warna per pemilik. Ubah waktu = event pindah; hapus waktu/hapus to-do = event dihapus; selesai = judul event diberi ✓. Sync satu arah (app → kalender).
- Status per baris: Menunggu koneksi · Menyinkronkan… · ikon kalender biru (tersinkron) · merah + **Coba lagi** (gagal).
- Kartu **To-do hari ini** (hari ini + terlewat) di tab Catat.

### Umum
- **Offline-first**: semua input masuk antrean, dikirim saat online. Request ulang tidak menggandakan data/event.
- **Tema** terang/gelap (Beranda › Pengaturan › Umum).
- **Keamanan**: kode akses disimpan sebagai hash; tabel Supabase RLS tanpa policy (hanya Edge Function yang bisa akses).
- **Mode demo** tanpa server, mulai kosong (hanya buku, kategori, kantong bersaldo 0).

### Fitur modular
- Daftar fitur: `kantong`, `agenda`, `komitmen`, `mood`. Beranda & Pengaturan selalu ada.
- Setelan disimpan di tabel `app_setting` (kunci `fitur`), diubah lewat **Panel Admin › Fitur**, dikirim ke app lewat `bootstrap`.
- **Server**: `FITUR` di `shared/core.js` memetakan aksi ke fitur (mis. `tx.*` → kantong). Aksi fitur yang mati ditolak: "Fitur X tidak aktif".
- **App**: registry `shared/fitur.js` jadi satu sumber untuk menu bawah, pintasan & kartu Beranda, bagian Pengaturan, dan penjaga halaman.
- Menambah fitur baru: daftarkan di `FITUR` (core.js) + `DAFTAR` (fitur.js) + daftar id di migrasi, lalu halaman fitur memanggil `daftarHalaman()` (tab) atau `Fitur.jaga()` (halaman mandiri).

---

## Struktur repo (per fitur)

| Path | Isi |
|---|---|
| `public/index.html` + `public/beranda/` | Beranda: kartu ringkasan + Pengaturan semua fitur (`pengaturan.js`) |
| `public/kantong/` | Kantong: `index.html`, `catat.js`, `transaksi.js`, `laporan.js` (Ringkasan/Riwayat), `atur.js` (kantong, kategori, budget; tampil di Beranda) |
| `public/agenda/` | Agenda: `index.html`, `todo.js` (data, sheet, tab To-do), `agenda.js` (tab Catatan & Kalender), `siklus.js` (lapisan Siklus, Pengaturan › Siklus, kartu Beranda) |
| `public/komitmen/` | Komitmen: kamus kesepakatan berbentuk pasal |
| `public/daily-mood/` | Daily Mood (dulu Ruang Catat): jurnal mood, sinkron ke tabel `jurnal`. `data.js` dipakai juga oleh Pengaturan. `berdua.js` + `berdua.css` = Couple Journaling (tab Berdua, tabel `jurnal_pasangan`, aksi `cj.*`) |
| `public/shared/` | Dipakai semua halaman: `fitur.js` (registry fitur & menu), `core.js` (logika bersama, disalin ke Edge Function), `base.js` (state, API, antrean offline, registry halaman), `ui.js`, `shell.js` (shell + tab), `connect.js`, `demo.js`, `start.js`, `tokens.css`, `styles.css`, `nav.css` |
| `supabase/migrations/` | Skema database |
| `supabase/functions/kantong/` | Edge Function: API + adapter Postgres + Google Calendar |
| `kantong/PANDUAN.md` | Panduan pasang & update |
| `kantong/tools/` | `test_core.js`, `test_supabase.js`, `test_sql.sh`, `build_core.js`, `deploy_supabase.js` |

## Update & tes

```bash
node kantong/tools/test_core.js        # 435 cek logika bersama
node kantong/tools/test_siklus.js      # 79 cek Siklus: perkiraan + aturan privasi
node kantong/tools/test_cj.js          # 74 cek Couple Journaling: periode, kesimpulan, privasi, persetujuan
node kantong/tools/test_supabase.js    # 28 tes Edge Function (DB & Google tiruan, isolasi rumah tangga)
node kantong/tools/test_push.js        # 12 tes push agenda (termasuk multi rumah tangga)
bash kantong/tools/test_sql.sh         # skema SQL di Postgres lokal (termasuk pindah ke rt_1 & isolasi schema)
```

- Ubah `public/shared/core.js` → `node kantong/tools/build_core.js` (salinan untuk Edge Function).
- Deploy API: `supabase functions deploy kantong --no-verify-jwt` atau `SUPABASE_ACCESS_TOKEN=sbp_xxx node kantong/tools/deploy_supabase.js serskylzlevhjidqrvjm` (di sesi Claude Code cloud: tanpa token, tambah `NODE_USE_ENV_PROXY=1`).
- PWA: push ke `main`.
- **Ubah tabel rumah tangga** (migrasi baru): jalankan di semua schema sekaligus, termasuk cetakan:
  `select kantong_semua_rt('alter table %I.todo add column if not exists contoh text not null default ''''');`
