-- Kantong Mini & Brangkas (claude/kantong-mini-brangkas-brief.md). HANYA MENAMBAH: tabel baru di setiap schema
-- rumah tangga (+ cetakan rt_template), tabel harga emas di public, dan daftar tabel/fitur di fungsi yang sudah ada.
-- Tabel & kolom lama tidak diubah. Fitur baru mati sampai admin menyalakan (core.js FITUR bawaan:false):
-- setelan fitur lama yang belum punya kunci kantong_mini/brangkas = mati, jadi tidak perlu mengubah data.
-- Nama kolom = KantongCore.SCHEMA di public/shared/core.js (huruf kecil). Stempel waktu = text ISO '+07:00' seperti tabel lama.

-- ---------- 1. daftar tabel milik rumah tangga (dipakai kantong_buat_rt & kantong_rt_kunci) ----------
create or replace function kantong_rt_tabel()
returns text[]
language sql
immutable
set search_path = public
as $$
  select array['buku', 'users', 'kategori', 'kantong', 'budget', 'transaksi', 'todo',
    'komitmen_bab', 'komitmen_pasal', 'komitmen_versi', 'komitmen_keterangan', 'pengesahan', 'evaluasi',
    'jurnal', 'siklus', 'siklus_atur', 'jurnal_pasangan', 'app_setting',
    'kantong_mini', 'km_member', 'km_tahap', 'km_transaksi', 'brangkas_aset', 'brangkas_riwayat'];
$$;

-- ---------- 2. tabel baru di setiap rumah tangga + cetakan ----------
select kantong_semua_rt($sql$
  create table if not exists %1$I.kantong_mini (
    id text primary key,
    nama text not null default '',
    jenis text not null default 'sekali',          -- sekali | panjang
    mulai date,
    sampai date,                                    -- kosong untuk jangka panjang
    status text not null default 'berjalan',        -- berjalan | hitung | selesai (arsip)
    mode_budget text not null default 'total',      -- total | tahap
    budget bigint not null default 0,               -- budget total (mode total)
    pemilik text not null default '',               -- id user pembuat
    catatan text not null default '',
    dibuat text not null default '',
    diubah text not null default '',
    dihapus text not null default ''
  );
  create table if not exists %1$I.km_member (
    id text primary key,
    km_id text not null default '',
    user_id text not null default '',               -- kosong = orang luar (tanpa akun)
    nama text not null default '',
    dibuat text not null default '',
    dihapus text not null default ''
  );
  create index if not exists km_member_km_idx on %1$I.km_member (km_id);
  create table if not exists %1$I.km_tahap (
    id text primary key,
    km_id text not null default '',
    jenis text not null default 'kategori',         -- tahap | kategori
    induk text not null default '',                 -- kategori di dalam tahap (mode tahap)
    nama text not null default '',
    budget bigint not null default 0,
    urutan integer not null default 0,
    dihapus text not null default ''
  );
  create index if not exists km_tahap_km_idx on %1$I.km_tahap (km_id);
  create table if not exists %1$I.km_transaksi (
    id text primary key,
    km_id text not null default '',
    tanggal date,
    tipe text not null default '',                  -- topup | keluar | kembali | settle
    nominal bigint not null default 0,
    member text not null default '',                -- topup/kembali: member; settle: pembayar
    ke text not null default '',                    -- settle: penerima
    dibayar text not null default '',               -- keluar: '' = saldo Kantong Mini, id member = talangan
    dompet_kantong text not null default '',        -- kantong dompet asli yang ikut berubah (kalau ada)
    tx_dompet text not null default '',             -- id baris di transaksi (Transfer ke/dari kantong virtual)
    tahap text not null default '',
    kategori text not null default '',
    keterangan text not null default '',
    bagi text not null default '',                  -- JSON {cara: rata|nominal|porsi|satu, ke: {member: angka}}
    oleh text not null default '',
    dibuat text not null default '',
    diubah text not null default '',
    dihapus text not null default ''
  );
  create index if not exists km_transaksi_km_idx on %1$I.km_transaksi (km_id);
  create table if not exists %1$I.brangkas_aset (
    id text primary key,
    pemilik text not null default '',               -- id user (Brangkas Sendiri) | 'bersama'
    jenis text not null default '',                 -- emas_fisik | emas_digital | deposito | reksa_dana | saham | sbn | ...
    nama text not null default '',
    detail text not null default '{}',              -- JSON khusus jenis (merek, bunga, tenor, kode, ...)
    terkunci boolean not null default false,
    jatuh_tempo date,
    tampil boolean not null default true,           -- ikut dihitung di total aset
    oleh text not null default '',
    dibuat text not null default '',
    diubah text not null default '',
    dihapus text not null default ''
  );
  create table if not exists %1$I.brangkas_riwayat (
    id text primary key,
    aset_id text not null default '',
    tanggal date,
    tipe text not null default '',                  -- setor | cair | nilai | kupon
    nominal bigint not null default 0,              -- setor/kupon: rupiah; cair: yang diterima; nilai: nilai sekarang
    unit numeric not null default 0,                -- gram / unit / lot / koin; nilai emas: harga buyback per gram
    modal_keluar bigint not null default 0,         -- cair: bagian modal yang keluar (sisanya untung/rugi)
    tutup boolean not null default false,           -- cair semua
    dompet_kantong text not null default '',
    tx_dompet text not null default '',             -- id baris transaksi dompet (dipisah koma)
    keterangan text not null default '',
    oleh text not null default '',
    dibuat text not null default '',
    dihapus text not null default ''
  );
  create index if not exists brangkas_riwayat_aset_idx on %1$I.brangkas_riwayat (aset_id);
$sql$);

-- RLS + cabut akses langsung (hanya service role lewat Edge Function), sama seperti tabel lama
do $$ begin
  perform kantong_rt_kunci(skema) from rumah_tangga;
  perform kantong_rt_kunci('rt_template');
end $$;

-- ---------- 3. muat & simpan: tambah tabel baru (isi lain sama dengan 20261203000000_rumah_tangga.sql) ----------
create or replace function kantong_muat(p_rt text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  sk text := kantong_rt_cek(p_rt);
  hasil jsonb := '{}'::jsonb;
  x jsonb;
  r record;
begin
  for r in select * from (values
    ('buku', 'order by t.urutan'), ('users', ''), ('kategori', 'order by t.urutan'), ('kantong', 'order by t.urutan'),
    ('budget', ''), ('transaksi', 'order by t.tanggal, t.dibuat'), ('todo', 'order by t.dibuat'),
    ('komitmen_bab', 'order by t.urutan'), ('komitmen_pasal', 'order by t.nomor'), ('komitmen_versi', 'order by t.pasal_id, t.versi'),
    ('komitmen_keterangan', 'order by t.dibuat_at'), ('pengesahan', 'order by t.dibuat_at'), ('evaluasi', 'order by t.tanggal'),
    ('jurnal', 'order by t.tanggal nulls first, t.id'), ('siklus', 'order by t.mulai nulls first, t.id'), ('siklus_atur', ''),
    ('jurnal_pasangan', 'order by t.id'),
    ('kantong_mini', 'order by t.dibuat'), ('km_member', 'order by t.dibuat, t.id'), ('km_tahap', 'order by t.urutan'),
    ('km_transaksi', 'order by t.tanggal, t.dibuat'), ('brangkas_aset', 'order by t.dibuat'),
    ('brangkas_riwayat', 'order by t.tanggal, t.dibuat')) v(tabel, urut)
  loop
    execute format('select coalesce(jsonb_agg(to_jsonb(t) %s), ''[]''::jsonb) from %I.%I t', r.urut, sk, r.tabel) into x;
    hasil := hasil || jsonb_build_object(r.tabel, x);
  end loop;
  return hasil;
end;
$$;

create or replace function kantong_simpan(p_rt text, rows jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  sk text := kantong_rt_cek(p_rt);
  r jsonb;
  tabel text;
  cols text;
  n integer := 0;
begin
  perform pg_advisory_xact_lock(734001, hashtext(sk));
  for r in select * from jsonb_array_elements(coalesce(rows, '[]'::jsonb)) loop
    tabel := r->>'tabel';
    if tabel is null or tabel not in ('buku', 'users', 'kategori', 'kantong', 'budget', 'transaksi', 'todo',
        'komitmen_bab', 'komitmen_pasal', 'komitmen_versi', 'komitmen_keterangan', 'pengesahan', 'evaluasi', 'jurnal',
        'siklus', 'siklus_atur', 'jurnal_pasangan',
        'kantong_mini', 'km_member', 'km_tahap', 'km_transaksi', 'brangkas_aset', 'brangkas_riwayat') then
      raise exception 'tabel tidak dikenal: %', coalesce(tabel, '(kosong)');
    end if;
    if coalesce(r->'baris'->>'id', '') = '' then
      raise exception 'baris tanpa id untuk tabel %', tabel;
    end if;
    if coalesce((r->>'hapus')::boolean, false) then
      if tabel not in ('kategori', 'budget') then
        raise exception 'tabel % tidak bisa dihapus permanen', tabel;
      end if;
      execute format('delete from %I.%I where id = $1', sk, tabel) using r->'baris'->>'id';
      n := n + 1;
      continue;
    end if;
    select string_agg(format('%I = excluded.%I', column_name, column_name), ', ')
      into cols
      from information_schema.columns
     where table_schema = sk and table_name = tabel and column_name <> 'id';
    execute format(
      'insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1) on conflict (id) do update set %s',
      sk, tabel, sk, tabel, cols) using r->'baris';
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------- 4. Panel Admin › Fitur: kenal kantong_mini & brangkas (bawaan MATI, fitur lama bawaan nyala) ----------
create or replace function kantong_admin_fitur(p_hash text, p_rt integer, p_fitur jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  ids constant text[] := array['kantong', 'agenda', 'komitmen', 'mood', 'kantong_mini', 'brangkas'];
  mati constant text[] := array['kantong_mini', 'brangkas'];
  baru jsonb := '{}'::jsonb;
  k text;
  sk text;
  e jsonb := kantong_admin_cek(p_hash);
begin
  if e is not null then return e; end if;
  select skema into sk from rumah_tangga where id = p_rt;
  if sk is null then return jsonb_build_object('ok', false, 'error', 'Rumah tangga tidak ditemukan'); end if;
  if p_fitur is not null and jsonb_typeof(p_fitur) = 'object' then
    foreach k in array ids loop
      baru := baru || jsonb_build_object(k, coalesce((p_fitur->>k)::boolean, not (k = any (mati))));
    end loop;
    execute format($f$insert into %I.app_setting (kunci, nilai, diubah) values ('fitur', $1, now())
      on conflict (kunci) do update set nilai = excluded.nilai, diubah = now()$f$, sk) using baru;
  end if;
  return jsonb_build_object('ok', true, 'fitur', kantong_fitur(sk));
end;
$$;

-- ---------- 5. Harga emas (buyback per gram), dipakai semua rumah tangga ----------
-- Hanya diambil saat user menekan "Cek harga terbaru" (Edge Function), disimpan dengan tanggalnya.
create table if not exists harga_emas (
  id bigserial primary key,
  harga bigint not null,                    -- rupiah per gram (buyback)
  tanggal text not null default '',         -- waktu harga menurut sumber / waktu diambil (ISO)
  sumber text not null default '',
  diambil timestamptz not null default now()
);
alter table harga_emas enable row level security;
revoke all on harga_emas from public, anon, authenticated;

create or replace function kantong_harga_emas_terakhir()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object('harga', harga, 'tanggal', tanggal, 'sumber', sumber, 'diambil', diambil)
    from harga_emas order by diambil desc, id desc limit 1;
$$;

create or replace function kantong_harga_emas_simpan(p_harga bigint, p_tanggal text, p_sumber text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_harga is null or p_harga < 100000 or p_harga > 100000000 then raise exception 'harga emas tidak masuk akal: %', p_harga; end if;
  insert into harga_emas (harga, tanggal, sumber) values (p_harga, coalesce(p_tanggal, ''), left(coalesce(p_sumber, ''), 120));
  delete from harga_emas where id not in (select id from harga_emas order by diambil desc, id desc limit 400);
  return kantong_harga_emas_terakhir();
end;
$$;

revoke all on function kantong_harga_emas_terakhir() from public, anon, authenticated;
revoke all on function kantong_harga_emas_simpan(bigint, text, text) from public, anon, authenticated;
grant execute on function kantong_harga_emas_terakhir() to service_role;
grant execute on function kantong_harga_emas_simpan(bigint, text, text) to service_role;
