-- Agenda: pilihan per agenda apakah ikut masuk Google Calendar. HANYA MENAMBAH kolom (data lama aman, bawaan = ya).
-- not null default true: Edge Function versi lama yang tak menyertakan kolom ini tetap bisa menyimpan (terisi "ya").
-- Dijalankan di semua schema rumah tangga + rt_template (lihat kantong_semua_rt di 20261203000000_rumah_tangga.sql).
select kantong_semua_rt('alter table %I.todo add column if not exists ke_gcal boolean not null default true');
