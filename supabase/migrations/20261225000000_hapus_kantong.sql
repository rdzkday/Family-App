-- Kantong yang belum pernah dipakai boleh dihapus permanen (aksi kantong.delete).
-- Sama dengan versi 20261205000000, tambah: tabel 'kantong' boleh dihapus kalau tidak punya transaksi. Data lama tidak disentuh.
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
  dipakai boolean;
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
      if tabel not in ('kategori', 'budget', 'kantong') then
        raise exception 'tabel % tidak bisa dihapus permanen', tabel;
      end if;
      if tabel = 'kantong' then
        execute format('select exists (select 1 from %I.transaksi where coalesce(dihapus, '''') = '''' and $1 in (kantong, kantong_tujuan))', sk)
          into dipakai using r->'baris'->>'id';
        if dipakai then raise exception 'kantong masih punya transaksi'; end if;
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
