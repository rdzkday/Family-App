-- Push notifikasi Agenda (Web Push). Lewat Edge Function kantong yang sama.
--   * push_langganan : satu baris per HP/browser yang mengaktifkan notifikasi (endpoint + kunci enkripsi).
--   * push_atur      : pilihan per user: berapa menit sebelum agenda berjam, jam pengingat agenda seharian.
--   * push_terkirim  : kunci pengingat yang sudah diklaim (anti notif dobel kalau cron jalan dua kali).
--   * pg_cron memanggil Edge Function tiap menit (pg_net) dengan header x-push-key.
--     URL & kunci diambil dari Vault (nama: kantong_push_url, kantong_push_key) supaya tidak tertulis di repo.
--     Selama dua secret itu belum ada, cron tidak memanggil apa pun.
-- Hanya menambah tabel/fungsi; aman dijalankan berulang.

-- pg_net & pg_cron dipasang di bagian bawah (dilewati di Postgres tanpa ekstensi itu, mis. tes lokal).

create table if not exists push_langganan (
  id text primary key,                                    -- sha256(endpoint), 40 hex
  user_id text not null references users (id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  perangkat text not null default '',                     -- label singkat, mis. "Android · Chrome"
  dibuat timestamptz not null default now(),
  terakhir_ok timestamptz,
  gagal integer not null default 0                        -- gagal berturut-turut; dihapus setelah 10x
);
create index if not exists push_langganan_user_idx on push_langganan (user_id);

create table if not exists push_atur (
  id text primary key references users (id) on delete cascade,   -- id user
  menit integer not null default 30 check (menit between 0 and 1440),
  pagi text not null default '07:00' check (pagi ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  diubah timestamptz not null default now()
);

create table if not exists push_terkirim (
  kunci text primary key,                                 -- user|todo|waktu pengingat
  dikirim timestamptz not null default now()
);

alter table push_langganan enable row level security;
alter table push_atur enable row level security;
alter table push_terkirim enable row level security;
revoke all on push_langganan, push_atur, push_terkirim from anon, authenticated;

-- Data untuk cron: agenda di rentang tanggal (belum selesai), user, langganan, pilihan, status fitur.
create or replace function kantong_push_muat(p_dari date, p_sampai date)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'todo', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'judul', t.judul, 'pemilik', t.pemilik, 'tanggal', t.tanggal,
               'jam', t.jam, 'selesai', t.selesai, 'tipe', t.tipe, 'oleh', t.oleh, 'dihapus', t.dihapus)), '[]'::jsonb)
             from todo t
             where t.tanggal between p_dari and p_sampai and not t.selesai and coalesce(t.dihapus, '') = ''
               and coalesce(t.tipe, 'todo') <> 'catatan'),
    'users', (select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'nama', u.nama)), '[]'::jsonb) from users u),
    'langganan', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'user_id', l.user_id, 'endpoint', l.endpoint,
               'p256dh', l.p256dh, 'auth', l.auth)), '[]'::jsonb) from push_langganan l),
    'atur', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'menit', a.menit, 'pagi', a.pagi)), '[]'::jsonb) from push_atur a),
    'fitur', kantong_fitur()
  );
$$;

-- Klaim kunci pengingat: hanya kunci yang BARU diklaim yang dikembalikan (yang lain sudah pernah dikirim).
create or replace function kantong_push_klaim(p_kunci text[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  hasil jsonb;
begin
  delete from push_terkirim where dikirim < now() - interval '7 days';
  with baru as (
    insert into push_terkirim (kunci) select distinct k from unnest(coalesce(p_kunci, '{}'::text[])) k
    on conflict (kunci) do nothing
    returning kunci
  )
  select coalesce(jsonb_agg(kunci), '[]'::jsonb) into hasil from baru;
  return hasil;
end;
$$;

-- Hasil kirim: sukses → reset gagal; 404/410 → hapus; gagal lain → hitung, hapus setelah 10x berturut-turut.
create or replace function kantong_push_hasil(p_ok text[], p_gagal text[], p_hapus text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update push_langganan set gagal = 0, terakhir_ok = now() where id = any (coalesce(p_ok, '{}'::text[]));
  update push_langganan set gagal = gagal + 1 where id = any (coalesce(p_gagal, '{}'::text[]));
  delete from push_langganan where id = any (coalesce(p_hapus, '{}'::text[])) or gagal >= 10;
end;
$$;

create or replace function kantong_push_daftar(p_id text, p_user text, p_endpoint text, p_p256dh text, p_auth text, p_perangkat text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into push_langganan (id, user_id, endpoint, p256dh, auth, perangkat)
  values (p_id, p_user, p_endpoint, p_p256dh, p_auth, coalesce(p_perangkat, ''))
  on conflict (id) do update set user_id = excluded.user_id, endpoint = excluded.endpoint, p256dh = excluded.p256dh,
    auth = excluded.auth, perangkat = excluded.perangkat, gagal = 0;
$$;

create or replace function kantong_push_hapus(p_id text, p_user text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from push_langganan where id = p_id and user_id = p_user;
$$;

create or replace function kantong_push_atur(p_user text, p_menit integer, p_pagi text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into push_atur (id, menit, pagi, diubah) values (p_user, p_menit, p_pagi, now())
  on conflict (id) do update set menit = excluded.menit, pagi = excluded.pagi, diubah = now();
$$;

create or replace function kantong_push_status(p_user text, p_id text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'atur', (select jsonb_build_object('id', a.id, 'menit', a.menit, 'pagi', a.pagi) from push_atur a where a.id = p_user),
    'perangkat', (select count(*) from push_langganan l where l.user_id = p_user),
    'terdaftar', exists (select 1 from push_langganan l where l.user_id = p_user and l.id = coalesce(p_id, ''))
  );
$$;

create or replace function kantong_push_milik(p_user text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'user_id', l.user_id, 'endpoint', l.endpoint, 'p256dh', l.p256dh, 'auth', l.auth)), '[]'::jsonb)
  from push_langganan l where l.user_id = p_user;
$$;

revoke all on function kantong_push_muat(date, date) from public, anon, authenticated;
revoke all on function kantong_push_klaim(text[]) from public, anon, authenticated;
revoke all on function kantong_push_hasil(text[], text[], text[]) from public, anon, authenticated;
revoke all on function kantong_push_daftar(text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function kantong_push_hapus(text, text) from public, anon, authenticated;
revoke all on function kantong_push_atur(text, integer, text) from public, anon, authenticated;
revoke all on function kantong_push_status(text, text) from public, anon, authenticated;
revoke all on function kantong_push_milik(text) from public, anon, authenticated;
grant execute on function kantong_push_muat(date, date) to service_role;
grant execute on function kantong_push_klaim(text[]) to service_role;
grant execute on function kantong_push_hasil(text[], text[], text[]) to service_role;
grant execute on function kantong_push_daftar(text, text, text, text, text, text) to service_role;
grant execute on function kantong_push_hapus(text, text) to service_role;
grant execute on function kantong_push_atur(text, integer, text) to service_role;
grant execute on function kantong_push_status(text, text) to service_role;
grant execute on function kantong_push_milik(text) to service_role;

-- Penjadwal: tiap menit, hanya kalau ada HP yang berlangganan dan secret Vault sudah diisi.
-- Isi secret sekali (di SQL editor, jangan di repo):
--   select vault.create_secret('https://<ref>.supabase.co/functions/v1/kantong', 'kantong_push_url');
--   select vault.create_secret('<kunci acak = PUSH_CRON_KEY di Edge Function>', 'kantong_push_key');
do $do$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron')
     or not exists (select 1 from pg_available_extensions where name = 'pg_net') then
    raise notice 'pg_cron/pg_net tidak tersedia: penjadwal push dilewati';
    return;
  end if;
  create extension if not exists pg_net;
  create extension if not exists pg_cron;
  perform cron.schedule('kantong-push-agenda', '* * * * *', $cron$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'kantong_push_url'),
      headers := jsonb_build_object('Content-Type', 'application/json',
        'x-push-key', (select decrypted_secret from vault.decrypted_secrets where name = 'kantong_push_key')),
      body := '{"aksi":"push.cron"}'::jsonb,
      timeout_milliseconds := 25000)
    where exists (select 1 from public.push_langganan)
      and exists (select 1 from vault.decrypted_secrets where name = 'kantong_push_url')
      and exists (select 1 from vault.decrypted_secrets where name = 'kantong_push_key');
  $cron$);
end
$do$;
