-- Kantong: saldo khusus (Pendidikan, Kesehatan, Fashion, Dana darurat, ...). HANYA MENAMBAH kolom, data lama aman.
--   kantong.saldo_kategori  : id kategori yang diikat ('' / null = kantong biasa)
--   kantong.topup, batas    : rencana topup per bulan & saldo penuh (0 = tanpa batas)
--   transaksi.saldo_khusus  : id kantong saldo khusus (topup = dihitung, belanja dari saldo = tidak dijumlah lagi)
-- Sengaja TANPA not null: Edge Function versi lama tidak mengirim kolom ini, dan kantong_simpan menulisnya sebagai null.
select kantong_semua_rt('alter table %I.kantong add column if not exists saldo_kategori text default ''''');
select kantong_semua_rt('alter table %I.kantong add column if not exists topup bigint default 0');
select kantong_semua_rt('alter table %I.kantong add column if not exists batas bigint default 0');
select kantong_semua_rt('alter table %I.transaksi add column if not exists saldo_khusus text default ''''');
