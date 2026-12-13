# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Pasangan suami-istri di Indonesia yang mengelola rumah tangga berdua. Saat ini dipakai Riki & Febie; arah produknya untuk pasangan umum (misalnya komunitas membersamai.id), satu rumah tangga per pasangan, dikelola lewat Panel Admin.

Situasi pakai: di HP, sering cepat dan sekali tangan di sela aktivitas (catat pengeluaran setelah bayar, centang to-do, isi mood malam hari). Desktop dipakai sesekali untuk melihat ringkasan.

## Product Purpose

Satu aplikasi untuk menjalankan rumah tangga berdua: uang, urusan harian, dan hubungan. Berhasil kalau:

- Keuangan rumah tangga terkendali: transaksi tercatat rutin berdua, budget bulanan terjaga.
- Komunikasi pasangan sehat: kesepakatan (Komitmen), check-in mingguan, dan evaluasi bulanan benar-benar dijalankan.
- Urusan harian rapi: agenda, to-do, dan catatan bersama tidak ada yang terlewat.

## Positioning

Menggabungkan keuangan rumah tangga dengan alat komunikasi pasangan dalam satu tempat: kesepakatan tertulis yang disahkan dengan tanda tangan berdua, couple journaling terpandu, dan privasi per orang (data pribadi tetap pribadi walau satu aplikasi berdua). (Disimpulkan dari fitur yang ada; perlu dikonfirmasi saat menulis materi pemasaran.)

## Operating Context

- PWA dipasang di Layar Utama HP; bekerja offline (antrean, sinkron otomatis tanpa data dobel).
- Ritual: catat transaksi harian, evaluasi harian Berdua (3 tap), check-in mingguan (30 menit), review & evaluasi bulanan, pengesahan Komitmen dengan tanda tangan jari.
- Terhubung ke Google Calendar (agenda) dan notifikasi push HP.

## Capabilities and Constraints

- Fitur: Beranda, Kantong (+ Kantong Mini, Brangkas), Agenda (To-do, Catatan, Kalender, Siklus), Komitmen, Daily Mood (+ Berdua / Couple Journaling), Pengaturan, Panel Admin. Fitur bisa dinyalakan/dimatikan per rumah tangga.
- Istilah tetap: Kantong, Kantong Mini, Brangkas, Agenda, Komitmen, Daily Mood, Berdua, Siklus, Rumah Tangga, Bersama, Pribadi.
- Teknis: HTML/CSS/JS tanpa build step (`public/`), Vercel; backend Supabase (Edge Function `kantong`). Satu project Supabase untuk staging & production.
- Aturan kerja (branch, rilis, modular per fitur): lihat `CLAUDE.md`.
- Belum diputuskan: model bisnis dan cara pendaftaran pasangan umum (saat ini akun dibuat admin).

## Brand Commitments

- Bahasa Indonesia santai, hangat, sederhana di seluruh UI.
- Selaras dengan merek membersamai.id. Aset merek membersamai.id belum ada di repo.
- Identitas visual yang ada dipertahankan (font Plus Jakarta Sans, token warna di `public/shared/tokens.css`, tema gelap & terang); aturan desain di `CLAUDE.md`.

## Evidence on Hand

- Data contoh mode demo di semua fitur: `public/shared/demo.js`.
- Brief fitur: `claude/komitmen-brief.md`, `claude/couple-journaling-brief.md`.
- Ilustrasi: `illustrations/`, `public/ilustrasi/`.
- Belum ada: testimoni, angka pengguna, atau studi kasus. Jangan dikarang.

## Product Principles

1. Berdua tapi tetap pribadi: data pribadi (mood, Brangkas Sendiri, Siklus) tidak terlihat pasangan tanpa izin yang jelas.
2. Cepat di HP: aksi harian selesai dalam beberapa ketukan, sekali tangan.
3. Kesepakatan dibuat bersama: perubahan penting butuh persetujuan berdua, tidak sepihak.
4. Ritual lebih penting dari fitur: alat mendukung kebiasaan rutin (harian, mingguan, bulanan), bukan menambah beban.
5. Data tidak pernah hilang: offline-first, sinkron aman, perubahan database selalu kompatibel ke belakang.

## Accessibility & Inclusion

- Kontras teks minimal WCAG AA (4.5:1), di tema gelap dan terang.
- Target sentuh nyaman untuk pemakaian sekali tangan; fokus keyboard terlihat.
- Menghormati `prefers-reduced-motion`.
