-- Kunci push notifikasi disimpan di Supabase Vault (terenkripsi), bukan secret Edge Function:
--   * kantong_vapid_public / kantong_vapid_private : dibuat SENDIRI oleh Edge Function saat pertama dipakai
--     (kantong_push_simpan_kunci). Kunci privat tidak pernah keluar dari server.
--   * kantong_vapid_subject : kontak pemilik app (mailto:/https:), diisi sekali lewat SQL editor.
--   * kantong_push_key      : kunci cron (header x-push-key), dibuat acak di sini.
-- Secret Edge Function VAPID_* / PUSH_CRON_KEY (kalau diisi) tetap didahulukan.
-- Aman dijalankan berulang.

do $do$
begin
  if not exists (select 1 from pg_namespace where nspname = 'vault') then
    raise notice 'Vault tidak tersedia: kunci cron dilewati';
  elsif not exists (select 1 from vault.secrets where name = 'kantong_push_key') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'kantong_push_key',
      'Kunci pg_cron -> Edge Function kantong (push agenda)');
  end if;
end
$do$;

create or replace function kantong_push_kunci()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return jsonb_build_object(
    'pub', (select decrypted_secret from vault.decrypted_secrets where name = 'kantong_vapid_public'),
    'priv', (select decrypted_secret from vault.decrypted_secrets where name = 'kantong_vapid_private'),
    'subjek', (select decrypted_secret from vault.decrypted_secrets where name = 'kantong_vapid_subject')
  );
end;
$$;

-- Simpan pasangan kunci pertama kali; kalau sudah ada (request lain lebih dulu), kunci yang ada dipakai.
create or replace function kantong_push_simpan_kunci(p_pub text, p_priv text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(734002);
  if not exists (select 1 from vault.secrets where name = 'kantong_vapid_private') then
    if coalesce(p_pub, '') !~ '^[A-Za-z0-9_-]{80,100}$' or coalesce(p_priv, '') !~ '^[A-Za-z0-9_-]{40,50}$' then
      raise exception 'kunci VAPID tidak valid';
    end if;
    delete from vault.secrets where name = 'kantong_vapid_public';
    perform vault.create_secret(p_pub, 'kantong_vapid_public', 'VAPID public key (push agenda)');
    perform vault.create_secret(p_priv, 'kantong_vapid_private', 'VAPID private key (push agenda)');
  end if;
  return kantong_push_kunci();
end;
$$;

create or replace function kantong_push_cek_cron(p_kunci text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return length(coalesce(p_kunci, '')) >= 32 and coalesce(
    (select decrypted_secret from vault.decrypted_secrets where name = 'kantong_push_key') = p_kunci, false);
end;
$$;

revoke all on function kantong_push_kunci() from public, anon, authenticated;
revoke all on function kantong_push_simpan_kunci(text, text) from public, anon, authenticated;
revoke all on function kantong_push_cek_cron(text) from public, anon, authenticated;
grant execute on function kantong_push_kunci() to service_role;
grant execute on function kantong_push_simpan_kunci(text, text) to service_role;
grant execute on function kantong_push_cek_cron(text) to service_role;
