-- Hapus kategori (Pengaturan › Kantong › Kategori › Hapus).
-- kantong_simpan sekarang juga menerima baris hapus: { "tabel": "kategori", "hapus": true, "baris": { "id": "..." } }.
-- Hanya tabel kategori & budget yang boleh dihapus permanen (data lain tetap pakai tombstone kolom dihapus).
-- Aman dijalankan berulang (create or replace). Isi lain fungsi sama dengan versi sebelumnya.

create or replace function kantong_simpan(rows jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r jsonb;
  tabel text;
  cols text;
  n integer := 0;
begin
  perform pg_advisory_xact_lock(734001);
  for r in select * from jsonb_array_elements(coalesce(rows, '[]'::jsonb)) loop
    tabel := r->>'tabel';
    if tabel is null or tabel not in ('buku', 'users', 'kategori', 'kantong', 'budget', 'transaksi', 'todo',
        'komitmen_bab', 'komitmen_pasal', 'komitmen_versi', 'komitmen_keterangan', 'pengesahan', 'evaluasi', 'jurnal',
        'siklus', 'siklus_atur', 'jurnal_pasangan') then
      raise exception 'tabel tidak dikenal: %', coalesce(tabel, '(kosong)');
    end if;
    if coalesce(r->'baris'->>'id', '') = '' then
      raise exception 'baris tanpa id untuk tabel %', tabel;
    end if;
    if coalesce((r->>'hapus')::boolean, false) then
      if tabel not in ('kategori', 'budget') then
        raise exception 'tabel % tidak bisa dihapus permanen', tabel;
      end if;
      execute format('delete from %I where id = $1', tabel) using r->'baris'->>'id';
      n := n + 1;
      continue;
    end if;
    select string_agg(format('%I = excluded.%I', column_name, column_name), ', ')
      into cols
      from information_schema.columns
     where table_schema = 'public' and table_name = tabel and column_name <> 'id';
    execute format(
      'insert into %I select * from jsonb_populate_record(null::%I, $1) on conflict (id) do update set %s',
      tabel, tabel, cols) using r->'baris';
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function kantong_simpan(jsonb) from public, anon, authenticated;
grant execute on function kantong_simpan(jsonb) to service_role;
