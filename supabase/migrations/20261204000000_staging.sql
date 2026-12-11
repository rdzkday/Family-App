-- Staging di project Supabase yang sama (paket gratis: tidak bisa project kedua).
--   * rumah_tangga.staging = true  -> hanya dilayani Edge Function "kantong-staging" (web staging).
--   * rumah_tangga.staging = false -> hanya dilayani Edge Function "kantong" (web production).
-- Edge Function menolak sesi / login yang tidak cocok (api.mjs: cocokLingkungan), jadi tes di staging tidak pernah
-- menyentuh data asli dan akun tes tidak bisa masuk ke production.
alter table rumah_tangga add column if not exists staging boolean not null default false;

-- Sesi -> {user_id, wajib_ganti, rt (schema), kalender, staging}. null = tidak ada / akun nonaktif.
create or replace function kantong_sesi(p_hash text)
returns jsonb
language sql
security definer
set search_path = public
as $$
  with u as (
    update sesi s set dipakai = now() from login l
     where s.token_hash = p_hash and l.user_id = s.user_id and l.aktif
    returning s.user_id, l.wajib_ganti, l.rumah_tangga
  ) select jsonb_build_object('user_id', u.user_id, 'wajib_ganti', u.wajib_ganti, 'rt', r.skema, 'kalender', r.kalender,
             'staging', r.staging)
      from u join rumah_tangga r on r.id = u.rumah_tangga;
$$;
revoke all on function kantong_sesi(text) from public, anon, authenticated;

-- SQL Editor: siapkan rumah tangga staging + 2 akun tes (master & anggota). Idempoten.
-- Akun yang sudah ada tidak diubah. Password sementara (wajib diganti saat masuk pertama) hanya dikembalikan
-- untuk akun yang baru dibuat.
--   select kantong_staging_siapkan();
create or replace function kantong_staging_siapkan()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  sk text;
  rid integer;
  a record;
  pw text;
  hasil jsonb := '[]'::jsonb;
begin
  select id, skema into rid, sk from rumah_tangga where staging order by id limit 1;
  if sk is null then
    sk := kantong_buat_rt('Staging (tes)');
    update rumah_tangga set staging = true where skema = sk returning id into rid;
  end if;
  for a in select * from (values ('stg_master', 'tes.master', 'Tes Master', 'master', 1),
                                 ('stg_anggota', 'tes.anggota', 'Tes Anggota', 'anggota', 2)) v(uid, uname, nm, peran, urut) loop
    if exists (select 1 from login where user_id = a.uid) then continue; end if;
    execute format($f$insert into %I.buku (id, nama, tipe, pemilik, urutan) values ($1, $2, 'Pribadi', $1, $3)
      on conflict (id) do nothing$f$, sk) using a.uid, a.nm, a.urut;
    execute format($f$insert into %I.users (id, nama, buku, peran) values ($1, $2, $1, $3)
      on conflict (id) do nothing$f$, sk) using a.uid, a.nm, a.peran;
    pw := kantong_password_acak();
    insert into login (user_id, username, pass_hash, admin, aktif, rumah_tangga, nama, wajib_ganti)
      values (a.uid, a.uname, crypt(pw, gen_salt('bf', 10)), false, true, rid, a.nm, true);
    hasil := hasil || jsonb_build_object('username', a.uname, 'password', pw);
  end loop;
  return jsonb_build_object('rt', sk, 'akun_baru', hasil);
end;
$$;
revoke all on function kantong_staging_siapkan() from public, anon, authenticated;
