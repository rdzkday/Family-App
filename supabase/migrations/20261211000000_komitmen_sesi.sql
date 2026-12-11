-- Komitmen: pengesahan sekaligus (lembar 'sesi') & hapus usulan. HANYA MEMPERLUAS pilihan nilai (kompatibel ke belakang):
--   * pengesahan.jenis       + 'sesi'    (satu lembar untuk banyak usulan, TTD sekaligus)
--   * komitmen_versi.status  + 'dihapus' (usulan yang dihapus sebelum disahkan)
-- Kode production lama tidak pernah menulis nilai baru ini dan mengabaikannya saat membaca.
select kantong_semua_rt($sql$
  alter table %1$I.pengesahan drop constraint if exists pengesahan_jenis_check;
  alter table %1$I.pengesahan add constraint pengesahan_jenis_check check (jenis in ('pranikah', 'evaluasi', 'tunggal', 'sesi'));
  alter table %1$I.komitmen_versi drop constraint if exists komitmen_versi_status_check;
  alter table %1$I.komitmen_versi add constraint komitmen_versi_status_check check (status in ('usulan', 'berlaku', 'ditunda', 'digantikan', 'dihapus'));
$sql$);
