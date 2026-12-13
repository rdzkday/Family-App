---
name: Family App
description: Keuangan, urusan harian, dan komunikasi pasangan dalam satu meja berdua.
colors:
  meja-malam: "#0E1014"
  permukaan: "#161920"
  permukaan-2: "#1D2129"
  garis: "#262B35"
  pembatas: "#20242D"
  teks: "#ECEEF2"
  teks-redup: "#9AA3B2"
  teks-samar: "#8A93A3"
  daun-kantong: "#7DD3A8"
  langit-agenda: "#93C5FD"
  madu-komitmen: "#FCD34D"
  lavender-mood: "#C4B5FD"
  merah-jambu-siklus: "#F9A8D4"
  bata-peringatan: "#F87171"
  tinta-di-aksen: "#0E1014"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "26px"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  angka-besar:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "32px"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  title:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 800
    lineHeight: 1.3
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.45
    fontFeature: "tnum"
  label:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.4
  nav:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.2
rounded:
  pill: "999px"
  sheet: "28px"
  card: "22px"
  tombol: "18px"
  field: "16px"
  dalam: "14px"
  ikon: "10px"
spacing:
  gutter: "16px"
  kartu: "18px"
  kartu-desktop: "24px"
  celah: "16px"
  celah-desktop: "24px"
  rapat: "8px"
components:
  tombol-utama:
    backgroundColor: "{colors.daun-kantong}"
    textColor: "{colors.tinta-di-aksen}"
    rounded: "{rounded.dalam}"
    padding: "0 18px"
    height: "48px"
  tombol-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.teks}"
    rounded: "{rounded.dalam}"
    padding: "0 18px"
    height: "48px"
  kartu:
    backgroundColor: "{colors.permukaan}"
    textColor: "{colors.teks}"
    rounded: "{rounded.card}"
    padding: "{spacing.kartu}"
  input:
    backgroundColor: "{colors.permukaan-2}"
    textColor: "{colors.teks}"
    rounded: "{rounded.field}"
    padding: "0 14px"
    height: "48px"
  chip:
    backgroundColor: "{colors.permukaan}"
    textColor: "{colors.teks-redup}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "42px"
  chip-aktif:
    backgroundColor: "{colors.daun-kantong}"
    textColor: "{colors.tinta-di-aksen}"
    rounded: "{rounded.pill}"
  segmented:
    backgroundColor: "{colors.meja-malam}"
    textColor: "{colors.teks-redup}"
    rounded: "{rounded.dalam}"
    padding: "4px"
  menu-bawah:
    backgroundColor: "{colors.meja-malam}"
    textColor: "{colors.teks-samar}"
    height: "68px"
---

# Design System: Family App

## Overview

**Creative North Star: "Meja Dapur Berdua"**

Family App adalah meja dapur tempat pasangan duduk bareng membereskan urusan rumah: catatan uang, daftar belanja, jadwal, janji yang disepakati, dan perasaan hari ini. Meja ini dipakai setiap hari, jadi ia harus akrab dan praktis: semua yang penting ada dalam jangkauan satu tangan, tidak ada yang dipajang hanya untuk dilihat.

Kehangatannya datang dari bahasa yang santai, sudut yang membulat lembut, dan warna yang tidak berteriak, bukan dari dekorasi. Permukaannya datar seperti meja: kartu bergaris tipis di atas latar gelap (atau terang), tanpa bayangan. Warna fitur dipakai hemat, sebagai penanda kecil (ikon, titik, garis progres) supaya mata tahu sedang di "laci" mana.

Yang ditolak: kesan aplikasi bank/fintech yang dingin dan kaku, serta pola media sosial (feed, like, notifikasi ramai). Ini ruang berdua, bukan panggung.

**Key Characteristics:**
- Tema gelap bawaan, terang sebagai pilihan; keduanya lolos kontras AA.
- Satu keluarga huruf (Plus Jakarta Sans), berat 500 sampai 900, angka sama lebar.
- Kartu datar bergaris 1px, sudut 22px, tanpa bayangan.
- Warna fitur hanya sebagai penanda kecil; aksi utama memakai hijau Kantong.
- Mobile-first, kolom tunggal di HP; dua kolom di desktop (≥ 900px).

## Colors

Netral gelap kebiruan sebagai meja, dengan lima warna pastel fitur yang dipakai hemat.

### Primary
- **Daun Kantong** (#7DD3A8; terang #1E7F55): warna aksi utama di seluruh aplikasi (tombol utama, chip aktif, tautan "Buka"), sekaligus warna fitur Kantong.

### Secondary
- **Langit Agenda** (#93C5FD; terang #2F5FBF): fitur Agenda dan cincin fokus keyboard.
- **Madu Komitmen** (#FCD34D; terang #8A6100): fitur Komitmen.
- **Lavender Mood** (#C4B5FD; terang #6550C8): fitur Daily Mood.
- **Merah Jambu Siklus** (#F9A8D4; terang #B0306F): lapisan Siklus.
- **Bata Peringatan** (#F87171; terang #C2343F): lewat budget, hapus, error.

### Neutral
- **Meja Malam** (#0E1014; terang #F5F6F8): latar halaman, juga teks di atas warna aksen.
- **Permukaan** (#161920; terang #FFFFFF): kartu dan sheet.
- **Permukaan 2** (#1D2129; terang #EEF0F3): isian, segmented, blok sekunder.
- **Garis** (#262B35; terang #E2E5EB) dan **Pembatas** (#20242D; terang #ECEEF2): tepi kartu dan pemisah baris.
- **Teks** (#ECEEF2; terang #14171C), **Teks Redup** (#9AA3B2; terang #5B6472), **Teks Samar** (#8A93A3; terang #626B79).

### Named Rules

**The Penanda Kecil Rule.** Warna fitur hanya untuk penanda kecil: ikon, titik kategori, garis progres, tautan, tag kecil, atau tint lembut (≤ 15%) yang menandai status. Tombol, chip/pilihan aktif, latar kartu, dan blok besar memakai netral atau Daun Kantong; tidak pernah isi penuh warna fitur. Pengecualian: kartu Kantong Mini. (Keputusan Riki 13 Des 2026.)

**The Teks Diwarnai Rule.** Di permukaan berwarna, teks sekunder diwarnai dari hue permukaan itu, tidak pernah abu-abu.

## Typography

**Font:** Plus Jakarta Sans (self-hosted `public/fonts/jakarta.woff2`, variable 200–800), fallback system-ui. Geometris tapi ramah; satu keluarga untuk semua peran. Tidak diganti.

### Hierarchy
- **Display** (800, 26px HP / 34px desktop, 1.15, -0.02em): sapaan & judul halaman.
- **Angka Besar** (800, 32px, -0.02em, tabular): saldo dan total; input nominal 46px / 900.
- **Title** (800, 17–18px): judul kartu & bagian; judul sheet 20px / 900.
- **Body** (500, 15px, 1.45): isi, daftar, paragraf; isian 15–16px (16px di iPhone supaya tidak auto-zoom).
- **Label** (600–700, 12–13px): keterangan, meta baris, tanggal; label bagian huruf kapital 12px / 700 / 0.06em hanya untuk sub-bagian di dalam kartu, tidak pernah di atas judul.
- **Nav** (700, 11px): label menu bawah.

**The Angka Tegak Rule.** Semua angka sama lebar (`font-variant-numeric: tabular-nums` di `body`), supaya nominal dan tanggal tidak bergeser.

## Layout

- HP: satu kolom, gutter 16px, kartu bertumpuk dengan celah 16px; konten fitur maksimal 480–720px.
- Desktop (≥ 900px): Beranda dua kolom (`minmax(0,1fr) 360px`, 380px di ≥ 1100px), celah 24px, padding kartu 24px, lebar maksimal 1200px; menu bawah jadi pil melayang 560px.
- Area bawah dicadangkan untuk menu bawah (68px + safe area); aksi melayang ditumpuk di atasnya.
- Target sentuh minimal 44px.

## Elevation & Depth

Datar. Lapisan dibedakan dengan nada (Meja Malam → Permukaan → Permukaan 2) dan garis 1px, bukan bayangan (`--shadow: none`).

**Shadow Vocabulary:**
- `0 1px 3px rgba(0,0,0,.15)`: kenop saklar (toggle) saja.
- `0 2px 8px rgba(80,60,140,.10)`: tombol terpilih di segmented lama (`.seg`).
- Blur 14px hanya di menu bawah (fungsional: konten terlihat samar di belakangnya).

**The Meja Datar Rule.** Tidak ada kartu di dalam kartu, tidak ada bayangan dekoratif, tidak ada efek kaca selain menu bawah.

## Shapes

Sudut membulat lembut dan konsisten: sheet 28px (atas saja), kartu 22–24px, tombol 14–18px, isian 16px, ikon berbingkai 10–12px, chip & pil 999px. Garis tepi selalu penuh 1px; tidak pernah garis di satu sisi saja.

## Components

### Tombol
Tegas dan mudah dijangkau. Utama: Daun Kantong dengan teks Meja Malam, tinggi 48px (Beranda) atau 54px (form, lebar penuh), sudut 14–18px, ikon SVG 18px di depan label. Ghost: transparan bergaris 1px. Bahaya: teks Bata Peringatan tanpa latar. Tekan: `scale(.98)`. Nonaktif: opacity .4. Fokus: cincin 2px Langit Agenda, offset 2px.

### Chip & Segmented
Chip pil 42px, aktif berisi Daun Kantong (atau warna kategori pastel dengan teks gelap). Segmented: wadah Permukaan 2 / Meja Malam berpadding 4px, tombol terpilih Permukaan.

### Kartu
Permukaan, garis 1px, sudut 22px, padding 18px (24px desktop), celah isi 14px. Kepala kartu: ikon berbingkai 32px + judul 17px + tautan aksi di kanan.

### Isian
Latar Permukaan 2, tanpa garis; fokus = garis 2px Daun Kantong dan latar Permukaan. Placeholder Teks Samar.

### Sheet
Panel dari bawah, sudut atas 28px, pegangan 44×5px, maksimal 92dvh, masuk dengan `cubic-bezier(.2,.9,.3,1.05)` 280ms; latar redup.

### Menu Bawah
Lima tujuan, ikon 24px + label 11px; halaman aktif: teks penuh dan ikon Daun Kantong.

### Signature: Kartu Kantong Mini
Satu-satunya kartu berwarna penuh: latar ilustrasi sesuai nama (liburan, rumah, acara, alam), teks sekunder diwarnai dari hue kartu, tombol "Tambah catatan" di dasar.

## Do's and Don'ts

### Do:
- **Do** pakai token di `public/shared/tokens.css` (`--br-*`, `--text`, `--surface`, `--accent`) untuk setiap warna, di kedua tema.
- **Do** pakai ikon SVG garis (stroke 2–2.4, `currentColor`) untuk semua ikon, termasuk tanda tambah.
- **Do** jaga kontras teks ≥ 4.5:1 di gelap dan terang.
- **Do** beri setiap kontrol state fokus, tekan, nonaktif, kosong, dan error.
- **Do** tulis label dengan bahasa Indonesia santai dan kata kerja yang jelas ("Catat transaksi", "Tambah catatan").

### Don't:
- **Don't** taruh kartu di dalam kartu; isi langsung di kartu induk.
- **Don't** pakai bayangan dekoratif, efek kaca, atau teks bergradasi.
- **Don't** pakai garis tebal di satu sisi kotak; pakai tint penuh atau ikon di depan.
- **Don't** pakai emoji atau glyph ("+", "✓", "✕") sebagai ikon.
- **Don't** taruh label kecil berhuruf kapital di atas judul.
- **Don't** pakai warna fitur untuk tombol utama atau latar besar (lihat Penanda Kecil Rule).
- **Don't** ganti font atau menambah keluarga huruf baru.
