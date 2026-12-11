-- Siklus: catatan harian haid (aliran, gejala, mood) disimpan sebagai JSON teks per catatan haid.
-- HANYA MENAMBAH kolom (bawaan kosong). Aturan siapa boleh melihat sama dengan kolom catatan (dijalankan di server).
select kantong_semua_rt('alter table %I.siklus add column if not exists harian text not null default ''''');
