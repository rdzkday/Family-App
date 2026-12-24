-- Push: to-do berjam (tanpa tanggal) ikut dimuat, plus stempel dibuat/diubah untuk menentukan harinya (push.mjs waktuTugas).
-- Kompatibel ke belakang: Edge Function versi lama melewati baris tanpa tanggal.
create or replace function kantong_push_muat(p_dari date, p_sampai date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  r record;
  x jsonb;
  daftar jsonb := '[]'::jsonb;
begin
  for r in select skema from rumah_tangga order by id loop
    execute format($f$select jsonb_build_object(
      'rt', %L,
      'todo', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'judul', t.judul, 'pemilik', t.pemilik, 'tanggal', t.tanggal,
                 'jam', t.jam, 'selesai', t.selesai, 'tipe', t.tipe, 'oleh', t.oleh, 'dihapus', t.dihapus,
                 'dibuat', t.dibuat, 'diubah', t.diubah)), '[]'::jsonb)
               from %I.todo t
               where (t.tanggal between $1 and $2 or (t.tanggal is null and coalesce(t.jam, '') <> '')) and not t.selesai and coalesce(t.dihapus, '') = ''
                 and coalesce(t.tipe, 'todo') <> 'catatan'),
      'users', (select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'nama', u.nama)), '[]'::jsonb)
               from %I.users u join login l on l.user_id = u.id and l.rumah_tangga = (select id from rumah_tangga where skema = %L)),
      'fitur', coalesce((select nilai from %I.app_setting where kunci = 'fitur'), '{}'::jsonb))$f$,
      r.skema, r.skema, r.skema, r.skema, r.skema) into x using p_dari, p_sampai;
    daftar := daftar || jsonb_build_array(x);
  end loop;
  return jsonb_build_object(
    'rumah_tangga', daftar,
    'langganan', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'user_id', l.user_id, 'endpoint', l.endpoint,
               'p256dh', l.p256dh, 'auth', l.auth)), '[]'::jsonb) from push_langganan l),
    'atur', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'menit', a.menit, 'pagi', a.pagi)), '[]'::jsonb) from push_atur a));
end;
$$;
revoke all on function kantong_push_muat(date, date) from public, anon, authenticated;
grant execute on function kantong_push_muat(date, date) to service_role;
