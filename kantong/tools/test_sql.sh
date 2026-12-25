#!/usr/bin/env bash
# Tes skema Supabase (supabase/migrations/*.sql) di Postgres lokal.
# Pakai: PGURL=postgres://user:pass@host/db kantong/tools/test_sql.sh
# Tanpa PGURL: membuat cluster sementara dengan pg_ctlcluster (Ubuntu) di direktori temp.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
MIGRASI=()   # urut nama file = urut waktu. Migrasi multi rumah tangga (memindah tabel ke schema rt_1) dites terpisah di akhir.
RT_MIGRASI="$ROOT/supabase/migrations/20261203000000_rumah_tangga.sql"
SETELAH_RT=()
for f in "$ROOT"/supabase/migrations/*.sql; do
  if [[ "$f" < "$RT_MIGRASI" ]]; then MIGRASI+=("$f"); elif [[ "$f" != "$RT_MIGRASI" ]]; then SETELAH_RT+=("$f"); fi
done
TMP=""
if [ -z "${PGURL:-}" ]; then
  TMP="$(mktemp -d)"
  PGBIN="$(ls -d /usr/lib/postgresql/*/bin | tail -1)"
  RUN=""
  if [ "$(id -u)" = "0" ]; then RUN="runuser -u postgres --"; chown postgres "$TMP"; fi   # initdb menolak root
  $RUN "$PGBIN/initdb" -D "$TMP/data" -A trust -U postgres >/dev/null
  $RUN "$PGBIN/pg_ctl" -D "$TMP/data" -o "-k $TMP -p 54329 -c listen_addresses=''" -l "$TMP/log" start >/dev/null
  PGURL="postgres://postgres@/postgres?host=$TMP&port=54329"
  trap '$RUN "$PGBIN/pg_ctl" -D "$TMP/data" stop -m immediate >/dev/null; rm -rf "$TMP"' EXIT
  # peran Supabase yang dirujuk migrasi
  psql -q "$PGURL" -c "do \$\$ begin
    if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
  end \$\$; create schema if not exists extensions;"
fi

for f in "${MIGRASI[@]}"; do psql -q -v ON_ERROR_STOP=1 "$PGURL" -f "$f"; done
for f in "${MIGRASI[@]}"; do psql -q -v ON_ERROR_STOP=1 "$PGURL" -f "$f"; done   # idempoten: boleh dijalankan dua kali
echo "✓ migrasi (sebelum multi rumah tangga) jalan dua kali tanpa error"

q() { psql -qtA -v ON_ERROR_STOP=1 "$PGURL" -c "$1"; }

# kode koneksi: base64url JSON {api, token}; hash token tersimpan
KODE="$(q "select kantong_buat_kode('riki', 'https://proj.supabase.co/functions/v1/kantong')")"
DECODED="$(node -e "let s=process.argv[1].replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const o=JSON.parse(Buffer.from(s,'base64').toString());console.log(o.api, o.token.length)" "$KODE")"
[ "$DECODED" = "https://proj.supabase.co/functions/v1/kantong 40" ] || { echo "kode koneksi salah: $DECODED"; exit 1; }
TOKEN="$(node -e "let s=process.argv[1].replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';console.log(JSON.parse(Buffer.from(s,'base64').toString()).token)" "$KODE")"
HASH="$(q "select token_hash from akses where user_id='riki'")"
[ "$HASH" = "$(printf %s "$TOKEN" | sha256sum | cut -d' ' -f1)" ] || { echo "hash token tidak cocok"; exit 1; }
echo "✓ kantong_buat_kode: kode koneksi valid, hash sha256 tersimpan"
q "select kantong_buat_kode('riki', 'https://proj.supabase.co/functions/v1/kantong')" >/dev/null
[ "$(q "select count(*) from akses")" = "1" ] || { echo "kode ganti harus menimpa, bukan menambah"; exit 1; }
[ "$(q "select token_hash from akses where user_id='riki'")" != "$HASH" ] || { echo "kode lama harus mati"; exit 1; }
echo "✓ buat kode lagi: kode lama tidak berlaku"
if q "select kantong_buat_kode('siapa', 'https://x')" 2>/dev/null; then echo "user tak dikenal harus ditolak"; exit 1; fi
echo "✓ user tak dikenal ditolak"

# kantong_simpan: upsert lintas tabel, tanggal null & bigint, kolom "limit"
ROWS='[{"tabel":"kantong","baris":{"id":"bca","nama":"BCA","jenis":"Debit","buku":"riki","saldo_awal":1000000,"per_tanggal":"2026-10-31","limit":0,"aktif":true,"urutan":1}},
       {"tabel":"transaksi","baris":{"id":"tx-1","tanggal":"2026-11-16","tipe":"Pengeluaran","nominal":25000,"buku":"riki","kategori":"makan","kantong":"bca","kantong_tujuan":"","keterangan":"kopi","reimburse":false,"oleh":"riki","sumber":"app","dibuat":"2026-11-16T10:00:00+07:00","diubah":"2026-11-16T10:00:00+07:00","dihapus":"","terbayar":"","tx_balik":""}},
       {"tabel":"todo","baris":{"id":"td-1","judul":"Beli galon","pemilik":"riki","tanggal":null,"jam":"","durasi":30,"selesai":false,"selesai_oleh":"","gcal_event_id":"","gcal_status":"","gcal_error":"","oleh":"riki","dibuat":"2026-11-16T10:00:00+07:00","diubah":"2026-11-16T10:00:00+07:00","dihapus":""}}]'
[ "$(q "select kantong_simpan('$ROWS'::jsonb)")" = "3" ] || { echo "kantong_simpan harus mengembalikan 3"; exit 1; }
ROWS2='[{"tabel":"transaksi","baris":{"id":"tx-1","tanggal":"2026-11-17","tipe":"Pengeluaran","nominal":30000,"buku":"riki","kategori":"makan","kantong":"bca","kantong_tujuan":"","keterangan":"kopi lagi","reimburse":true,"oleh":"riki","sumber":"app","dibuat":"2026-11-16T10:00:00+07:00","diubah":"2026-11-17T10:00:00+07:00","dihapus":"","terbayar":"","tx_balik":""}}]'
q "select kantong_simpan('$ROWS2'::jsonb)" >/dev/null
[ "$(q "select count(*) from transaksi")" = "1" ] || { echo "upsert harus menimpa"; exit 1; }
[ "$(q "select nominal||'|'||tanggal||'|'||reimburse from transaksi where id='tx-1'")" = "30000|2026-11-17|true" ] || { echo "nilai update salah"; exit 1; }
echo "✓ kantong_simpan: insert + update by id, tanggal/bigint/boolean benar"
if q "select kantong_simpan('[{\"tabel\":\"akses\",\"baris\":{\"user_id\":\"riki\"}}]'::jsonb)" 2>/dev/null; then echo "tabel akses tidak boleh lewat kantong_simpan"; exit 1; fi
if q "select kantong_simpan('[{\"tabel\":\"todo\",\"baris\":{\"judul\":\"tanpa id\"}}]'::jsonb)" 2>/dev/null; then echo "baris tanpa id harus ditolak"; exit 1; fi
echo "✓ kantong_simpan menolak tabel terlarang & baris tanpa id"

# Beranda: catatan bertipe di todo; baris todo versi lama (tanpa tipe/isi) tetap bisa disimpan
ROWS3='[{"tabel":"todo","baris":{"id":"c-1","judul":"Catatan","pemilik":"bersama","tanggal":null,"jam":"","durasi":30,"selesai":false,"selesai_oleh":"","gcal_event_id":"","gcal_status":"","gcal_error":"","oleh":"riki","dibuat":"y","diubah":"y","dihapus":"","tipe":"catatan","isi":"isi"}}]'
[ "$(q "select kantong_simpan('$ROWS3'::jsonb)")" = "1" ] || { echo "kantong_simpan tabel Beranda gagal"; exit 1; }
[ "$(q "select coalesce(tipe,'') from todo where id='td-1'")" = "" ] || { echo "todo lama: tipe kosong (core membacanya sebagai todo)"; exit 1; }
echo "✓ catatan tersimpan; to-do versi lama tetap bisa disimpan (tipe kosong = todo)"
JR='[{"tabel":"jurnal","baris":{"id":"riki|_pengaturan","pemilik":"riki","jenis":"pengaturan","tanggal":null,"isi":"{}","diubah":"x","dihapus":""}},{"tabel":"jurnal","baris":{"id":"riki|2026-11-18","pemilik":"riki","jenis":"entri","tanggal":"2026-11-18","isi":"{}","diubah":"x","dihapus":""}}]'
[ "$(q "select kantong_simpan('$JR'::jsonb)")" = "2" ] || { echo "simpan jurnal gagal"; exit 1; }
[ "$(q "select jsonb_array_length(kantong_muat()->'jurnal')")" = "2" ] || { echo "jurnal harus ada di snapshot"; exit 1; }
echo "✓ jurnal Daily Mood: tersimpan & ikut snapshot"
SK='[{"tabel":"siklus","baris":{"id":"sk-1","pemilik":"istri","mulai":"2026-10-01","akhir":null,"abaikan_jarak":false,"catatan":"kram","dibuat":"x","diubah":"x","dihapus":""}},{"tabel":"siklus","baris":{"id":"sk-2","pemilik":"istri","mulai":null,"akhir":null,"abaikan_jarak":false,"catatan":"","dibuat":"x","diubah":"x","dihapus":"y"}},{"tabel":"siklus_atur","baris":{"id":"istri","aktif":true,"bagikan_jadwal":true,"bagikan_catatan":false,"tampil":true,"setuju_at":"x","versi_teks":1,"diubah":"x"}}]'
[ "$(q "select kantong_simpan('$SK'::jsonb)")" = "3" ] || { echo "simpan siklus gagal"; exit 1; }
node -e '
const s = JSON.parse(process.argv[1]); const a = require("assert");
a.strictEqual(s.siklus.length, 2); a.strictEqual(s.siklus.find((x) => x.id === "sk-1").mulai, "2026-10-01");
a.strictEqual(s.siklus.find((x) => x.id === "sk-2").mulai, null);
a.strictEqual(s.siklus_atur[0].aktif, true); a.strictEqual(s.siklus_atur[0].versi_teks, 1);
' "$(q "select kantong_muat()")"
BADSK='[{"tabel":"siklus","baris":{"id":"sk-3","pemilik":"istri","mulai":"2026-10-05","akhir":"2026-10-01","abaikan_jarak":false,"catatan":"","dibuat":"","diubah":"","dihapus":""}}]'
if q "select kantong_simpan('$BADSK'::jsonb)" 2>/dev/null; then echo "akhir sebelum mulai harus ditolak"; exit 1; fi
NOUSER='[{"tabel":"siklus_atur","baris":{"id":"siapa","aktif":false,"bagikan_jadwal":true,"bagikan_catatan":false,"tampil":true,"setuju_at":"","versi_teks":0,"diubah":""}}]'
if q "select kantong_simpan('$NOUSER'::jsonb)" 2>/dev/null; then echo "siklus_atur user tak dikenal harus ditolak"; exit 1; fi
[ "$(psql -qtA "$PGURL" -c "set role anon; select count(*) from siklus" 2>&1 | tr -d '\n' | grep -c 'permission denied\|^0$')" = "1" ] || { echo "anon tidak boleh membaca siklus"; exit 1; }
[ "$(psql -qtA "$PGURL" -c "set role authenticated; select count(*) from siklus_atur" 2>&1 | tr -d '\n' | grep -c 'permission denied\|^0$')" = "1" ] || { echo "authenticated tidak boleh membaca siklus_atur"; exit 1; }
[ "$(q "select coalesce(array_to_string(proconfig, ','), '') from pg_proc where proname = 'kantong_admin_tandai'")" = "search_path=public" ] || { echo "kantong_admin_tandai harus punya search_path tetap"; exit 1; }
echo "✓ siklus: tersimpan & ikut snapshot, tanggal null untuk tombstone, akhir>=mulai dijaga, anon/authenticated ditolak"

# kantong_muat: snapshot semua tabel, tanggal sebagai string, null tetap null
MUAT="$(q "select kantong_muat()")"
node -e '
const s = JSON.parse(process.argv[1]);
const a = require("assert");
a.strictEqual(s.buku.length, 3); a.strictEqual(s.users.length, 2);
a.strictEqual(s.transaksi[0].tanggal, "2026-11-17"); a.strictEqual(s.transaksi[0].nominal, 30000);
a.strictEqual(s.kantong[0].limit, 0); a.strictEqual(s.kantong[0].per_tanggal, "2026-10-31");
a.strictEqual(s.todo[0].tanggal, null); a.strictEqual(s.todo[0].selesai, false);
a.strictEqual(s.todo.find((t) => t.id === "c-1").tipe, "catatan");
a.strictEqual(s.akses.length, 1); a.ok(s.akses[0].token_hash.length === 64);
' "$MUAT"
echo "✓ kantong_muat: snapshot lengkap, tipe kolom sesuai harapan core"

# Komitmen: tabel ikut snapshot, nomor pasal unik, enum dijaga check constraint (isi sintetis)
KOM='[{"tabel":"komitmen_bab","baris":{"id":"bab-1","nomor":"I","judul":"Contoh","urutan":1,"dibuat_at":"","dihapus":""}},
      {"tabel":"komitmen_pasal","baris":{"id":"p-1","nomor":1,"bab_id":"bab-1","tipe":"definisi","judul":"Contoh","kata_kunci":"","sumber_asal":"pranikah","rujukan_asli":"","terkunci":true,"status":"berlaku","versi_berlaku_id":"v-1","dibuat_oleh":"riki","dibuat_at":"","diubah_at":"","dihapus":""}},
      {"tabel":"komitmen_versi","baris":{"id":"v-1","pasal_id":"p-1","versi":1,"isi_ayat":"[\"[placeholder]\"]","alasan":"","jenis":"baru","sumber":"pranikah","evaluasi_id":"","pengesahan_id":"s-1","status":"berlaku","berlaku_sejak":"2026-12-01T20:00:00+07:00","dibuat_oleh":"riki","dibuat_at":""}},
      {"tabel":"pengesahan","baris":{"id":"s-1","judul":"Contoh","jenis":"pranikah","evaluasi_id":"","ttd_riki":"M0 0L1 1","ttd_riki_at":"","ttd_febie":"","ttd_febie_at":"","isi_hash":"","status":"menunggu","dibuat_at":""}},
      {"tabel":"evaluasi","baris":{"id":"e-1","tanggal":"2026-12-01","catatan":"","dibuat_oleh":"riki","selesai_at":""}}]'
[ "$(q "select kantong_simpan('$KOM'::jsonb)")" = "5" ] || { echo "simpan komitmen harus 5 baris"; exit 1; }
node -e '
const s = JSON.parse(process.argv[1]); const a = require("assert");
a.strictEqual(s.komitmen_pasal[0].nomor, 1); a.strictEqual(s.komitmen_pasal[0].terkunci, true);
a.strictEqual(s.komitmen_bab[0].nomor, "I"); a.strictEqual(s.komitmen_versi[0].versi, 1);
a.deepStrictEqual(JSON.parse(s.komitmen_versi[0].isi_ayat), ["[placeholder]"]);
a.strictEqual(s.evaluasi[0].tanggal, "2026-12-01"); a.strictEqual(s.pengesahan[0].ttd_riki, "M0 0L1 1");
a.ok(Array.isArray(s.komitmen_keterangan));
' "$(q "select kantong_muat()")"
DUP='[{"tabel":"komitmen_pasal","baris":{"id":"p-2","nomor":1,"bab_id":"bab-1","tipe":"kesepakatan","judul":"x","kata_kunci":"","sumber_asal":"app","rujukan_asli":"","terkunci":false,"status":"usulan","versi_berlaku_id":"","dibuat_oleh":"riki","dibuat_at":"","diubah_at":"","dihapus":""}}]'
if q "select kantong_simpan('$DUP'::jsonb)" 2>/dev/null; then echo "nomor pasal dobel harus ditolak"; exit 1; fi
BAD='[{"tabel":"komitmen_pasal","baris":{"id":"p-3","nomor":3,"bab_id":"","tipe":"lain","judul":"x","kata_kunci":"","sumber_asal":"app","rujukan_asli":"","terkunci":false,"status":"usulan","versi_berlaku_id":"","dibuat_oleh":"","dibuat_at":"","diubah_at":"","dihapus":""}}]'
if q "select kantong_simpan('$BAD'::jsonb)" 2>/dev/null; then echo "tipe pasal tak dikenal harus ditolak"; exit 1; fi
[ "$(psql -qtA "$PGURL" -c "set role anon; select count(*) from komitmen_pasal" 2>&1 | tr -d '\n' | grep -c 'permission denied\|^0$')" = "1" ] || { echo "anon tidak boleh membaca komitmen"; exit 1; }
echo "✓ komitmen: 6 tabel di snapshot, nomor pasal unik, enum dijaga, anon ditolak"

# Login: password bcrypt, sesi per perangkat, kunci setelah 5x salah
q "select kantong_atur_login('riki','Riki','rahasia123')" >/dev/null
[ "$(q "select kantong_login('riki','salah')->>'ok'")" = "false" ] || { echo "password salah harus ditolak"; exit 1; }
TOK="$(q "select kantong_login('riki','rahasia123')->>'token'")"
[ "${#TOK}" = "64" ] || { echo "token sesi harus 64 hex"; exit 1; }
H="$(q "select encode(extensions.digest('$TOK','sha256'),'hex')")"
[ "$(q "select kantong_cek_sesi('$H')")" = "riki" ] || { echo "sesi harus dikenali"; exit 1; }
q "select kantong_logout('$H')" >/dev/null
[ -z "$(q "select kantong_cek_sesi('$H')")" ] || { echo "logout harus mencabut sesi"; exit 1; }
for i in 1 2 3 4 5; do q "select kantong_login('riki','x$i')" >/dev/null; done
[ "$(q "select kantong_login('riki','rahasia123')->>'alasan'")" = "terkunci" ] || { echo "5x salah harus terkunci"; exit 1; }
if psql -qtA -v ON_ERROR_STOP=1 "$PGURL" -c "set role anon; select kantong_login('riki','rahasia123')" >/dev/null 2>&1; then echo "anon tidak boleh login langsung"; exit 1; fi
# Admin panel
q "update login set admin = true, gagal = 0, kunci_sampai = null where user_id = 'riki'" >/dev/null
q "select kantong_atur_login('riki','riki','rahasia123')" >/dev/null
q "update login set admin = true where user_id = 'riki'" >/dev/null
AT="$(q "select kantong_login('riki','rahasia123')->>'token'")"
AH="$(q "select encode(extensions.digest('$AT','sha256'),'hex')")"
[ "$(q "select kantong_admin('$AH','list','{}')->>'ok'")" = "true" ] || { echo "admin list gagal"; exit 1; }
PW="$(q "select kantong_admin('$AH','simpan','{\"user_id\":\"tamu\",\"username\":\"tamu\",\"nama\":\"Tamu\"}')->>'password'")"
[ "${#PW}" = "12" ] || { echo "akun baru harus dapat password 12 karakter"; exit 1; }
[ "$(q "select kantong_login('tamu','$PW')->>'ok'")" = "true" ] || { echo "password hasil generate harus bisa login"; exit 1; }
TH="$(q "select encode(extensions.digest(kantong_login('tamu','$PW')->>'token','sha256'),'hex')")"
[ "$(q "select kantong_admin('$TH','list','{}')->>'code'")" = "AUTH" ] || { echo "non-admin harus ditolak"; exit 1; }
PW2="$(q "select kantong_admin('$AH','reset','{\"user_id\":\"tamu\"}')->>'password'")"
[ "$(q "select kantong_login('tamu','$PW')->>'ok'")" = "false" ] || { echo "password lama harus mati setelah reset"; exit 1; }
[ -z "$(q "select kantong_cek_sesi('$TH')")" ] || { echo "reset harus mencabut sesi"; exit 1; }
q "select kantong_admin('$AH','simpan','{\"user_id\":\"tamu\",\"username\":\"tamu\",\"aktif\":false}')" >/dev/null
[ "$(q "select kantong_login('tamu','$PW2')->>'alasan'")" = "nonaktif" ] || { echo "akun nonaktif harus ditolak"; exit 1; }
[ "$(q "select kantong_admin('$AH','hapus','{\"user_id\":\"riki\"}')->>'ok'")" = "false" ] || { echo "admin tidak boleh hapus diri sendiri"; exit 1; }
[ "$(q "select kantong_admin('$AH','hapus','{\"user_id\":\"tamu\"}')->>'ok'")" = "true" ] || { echo "hapus gagal"; exit 1; }
# Password sementara dari admin wajib diganti user sendiri
PW3="$(q "select kantong_admin('$AH','simpan','{\"user_id\":\"tamu2\",\"username\":\"tamu2\"}')->>'password'")"
L3="$(q "select kantong_login('tamu2','$PW3')")"
[ "$(echo "$L3" | node -pe 'JSON.parse(require("fs").readFileSync(0)).wajib_ganti')" = "true" ] || { echo "akun baru harus wajib_ganti"; exit 1; }
H3="$(q "select encode(extensions.digest('$(echo "$L3" | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')','sha256'),'hex')")"
[ "$(q "select kantong_sesi('$H3')->>'wajib_ganti'")" = "true" ] || { echo "sesi harus tandai wajib_ganti"; exit 1; }
[ "$(q "select kantong_ganti_password('$H3','salah','barubaru1')->>'ok'")" = "false" ] || { echo "password lama salah harus ditolak"; exit 1; }
[ "$(q "select kantong_ganti_password('$H3','$PW3','pendek')->>'ok'")" = "false" ] || { echo "password pendek harus ditolak"; exit 1; }
[ "$(q "select kantong_ganti_password('$H3','$PW3','barubaru1')->>'ok'")" = "true" ] || { echo "ganti password gagal"; exit 1; }
[ "$(q "select kantong_sesi('$H3')->>'wajib_ganti'")" = "false" ] || { echo "setelah ganti, wajib_ganti harus false"; exit 1; }
[ "$(q "select kantong_login('tamu2','barubaru1')->>'ok'")" = "true" ] || { echo "password baru harus bisa login"; exit 1; }
q "select kantong_admin('$AH','reset','{\"user_id\":\"tamu2\"}')" >/dev/null
[ "$(q "select wajib_ganti from login where user_id='tamu2'")" = "t" ] || { echo "reset admin harus wajib_ganti"; exit 1; }
q "select kantong_admin('$AH','simpan','{\"user_id\":\"tamu2\",\"username\":\"tamu2\",\"nama\":\"T\"}')" >/dev/null
q "update login set wajib_ganti = true where user_id='riki'" >/dev/null
[ "$(q "select kantong_admin('$AH','list','{}')->>'code'")" = "GANTI_PW" ] || { echo "admin berpassword sementara harus ganti dulu"; exit 1; }
q "update login set wajib_ganti = false where user_id='riki'" >/dev/null
echo "✓ ganti password: wajib ganti setelah generate admin, cek password lama, sesi lain dicabut"
echo "✓ admin: list, buat+generate password, reset, nonaktif, hapus, non-admin ditolak"
echo "✓ login: bcrypt, sesi, logout, kunci 5x salah, anon ditolak"

# Template kategori: kolom baru, anti dobel nama (index unik), manajer lewat admin
q "select kantong_simpan('[{\"tabel\":\"kategori\",\"baris\":{\"id\":\"t-makan\",\"nama\":\"Makan & jajan\",\"tipe\":\"Pengeluaran\",\"buku\":\"riki\",\"warna\":\"#FFFFFF\",\"hitung\":true,\"aktif\":true,\"urutan\":1,\"induk\":\"\",\"pos\":\"kebutuhan\"}},{\"tabel\":\"kategori\",\"baris\":{\"id\":\"t-kopi\",\"nama\":\"Kopi\",\"tipe\":\"Pengeluaran\",\"buku\":\"riki\",\"warna\":\"#FFFFFF\",\"hitung\":true,\"aktif\":true,\"urutan\":2,\"induk\":\"t-makan\",\"pos\":\"kebutuhan\"}}]')" >/dev/null
[ "$(q "select kantong_muat()->'kategori' @> '[{\"id\":\"t-kopi\",\"induk\":\"t-makan\",\"pos\":\"kebutuhan\"}]'")" = "t" ] || { echo "kolom induk/pos harus ikut muat"; exit 1; }
if q "insert into kategori (id, nama, buku) values ('t-dobel', '  makan   &  JAJAN ', 'riki')" >/dev/null 2>&1; then echo "nama dobel (beda kapital/spasi) harus ditolak"; exit 1; fi
q "insert into kategori (id, nama, buku) values ('t-istri', 'Makan & jajan', 'istri')" >/dev/null   # buku lain boleh
q "insert into kategori (id, nama, buku, induk) values ('t-kopi2', 'Kopi', 'riki', 'lain')" >/dev/null   # induk lain boleh
q "insert into kategori (id, nama, buku, aktif) values ('t-lama', 'Makan & jajan', 'riki', false)" >/dev/null   # nonaktif boleh
q "insert into kategori (id, nama, buku) values ('t-multi1', 'Lain', 'riki,rt'), ('t-multi2', 'Lain', 'riki,rt')" >/dev/null   # multi-buku dilewati
q "select kantong_simpan('[{\"tabel\":\"buku\",\"baris\":{\"id\":\"rt\",\"nama\":\"Rumah Tangga\",\"tipe\":\"Bersama\",\"pemilik\":\"\",\"urutan\":3,\"manajer\":\"istri\",\"penghasilan\":10000000,\"rasio\":\"40,30,20,10\",\"rencana_diubah\":\"\"}}]')" >/dev/null
[ "$(q "select manajer || penghasilan from buku where id='rt'")" = "istri10000000" ] || { echo "manajer & rencana harus tersimpan di buku"; exit 1; }
[ "$(q "select kantong_admin_manajer('$AH', 'rt', 'riki')->'buku'->0->>'manajer'")" = "riki" ] || { echo "admin harus bisa ganti manajer"; exit 1; }
[ "$(q "select kantong_admin_manajer('$AH', 'riki', 'riki')->>'ok'")" = "false" ] || { echo "manajer hanya buku bersama"; exit 1; }
[ "$(q "select kantong_admin_manajer('$TH', null, null)->>'code'")" = "AUTH" ] || { echo "non-admin tidak boleh ganti manajer"; exit 1; }
# migrasi berhenti dengan pesan jelas kalau data lama sudah dobel
q "drop index kategori_nama_unik" >/dev/null
q "insert into kategori (id, nama, buku) values ('t-dobel', 'makan &  jajan', 'riki')" >/dev/null
OUT="$(psql -q -v ON_ERROR_STOP=1 "$PGURL" -f "$ROOT/supabase/migrations/20261124000000_template_kategori.sql" 2>&1 || true)"
echo "$OUT" | grep -q "Kategori dobel" || { echo "migrasi harus melaporkan kategori dobel: $OUT"; exit 1; }
q "delete from kategori where id like 't-%'" >/dev/null
PGOPTIONS="-c client_min_messages=warning" psql -q -v ON_ERROR_STOP=1 "$PGURL" -f "$ROOT/supabase/migrations/20261124000000_template_kategori.sql"
echo "✓ template kategori: kolom induk/pos/manajer, nama dobel ditolak, multi-buku dilewati, data dobel dilaporkan, admin ganti manajer"

# RLS: anon tidak bisa baca apa pun, tidak bisa memanggil RPC
[ "$(psql -qtA "$PGURL" -c "set role anon; select count(*) from transaksi" 2>&1 | tr -d '\n' | grep -c 'permission denied\|^0$')" = "1" ] || { echo "anon harus ditolak/kosong"; exit 1; }
if psql -qtA -v ON_ERROR_STOP=1 "$PGURL" -c "set role anon; select kantong_muat()" >/dev/null 2>&1; then echo "anon tidak boleh memanggil kantong_muat"; exit 1; fi
if psql -qtA -v ON_ERROR_STOP=1 "$PGURL" -c "set role authenticated; select kantong_buat_kode('riki','https://x')" >/dev/null 2>&1; then echo "authenticated tidak boleh membuat kode"; exit 1; fi
echo "✓ RLS & hak akses: anon/authenticated ditolak"

# Couple Journaling: tabel jurnal_pasangan lewat kantong_simpan, ikut snapshot kantong_muat, anon ditolak
CJ='[{"tabel":"jurnal_pasangan","baris":{"id":"cj|isi|riki|H:2026-11-24","jenis":"isian","pemilik":"riki","kunci":"H:2026-11-24","isi":"{\"jawaban\":{}}","dibuat":"x","diubah":"x","dihapus":""}}]'
[ "$(q "select kantong_simpan('$CJ'::jsonb)")" = "1" ] || { echo "jurnal_pasangan harus bisa disimpan"; exit 1; }
[ "$(q "select jsonb_array_length(kantong_muat()->'jurnal_pasangan')")" = "1" ] || { echo "jurnal_pasangan harus ada di kantong_muat"; exit 1; }
[ "$(psql -qtA "$PGURL" -c "set role anon; select count(*) from jurnal_pasangan" 2>&1 | tr -d '\n' | grep -c 'permission denied\|^0$')" = "1" ] || { echo "anon harus ditolak di jurnal_pasangan"; exit 1; }
echo "✓ couple journaling: jurnal_pasangan tersimpan, ikut snapshot, anon ditolak"

# Hapus kategori: baris hapus untuk kategori & budget; tabel lain ditolak; nama yang sama bisa dipakai lagi dalam 1 panggilan
q "insert into kategori (id, nama, buku) values ('h-a', 'Hiburan', 'riki')" >/dev/null
q "insert into budget (id, bulan, buku, kategori, nominal) values ('2026-12|riki|h-a', '2026-12', 'riki', 'h-a', 5)" >/dev/null
HP='[{"tabel":"kategori","hapus":true,"baris":{"id":"h-a"}},{"tabel":"budget","hapus":true,"baris":{"id":"2026-12|riki|h-a"}},{"tabel":"kategori","baris":{"id":"h-b","nama":"Hiburan","tipe":"Pengeluaran","buku":"riki","warna":"#FFFFFF","hitung":true,"aktif":true,"urutan":1,"induk":"","pos":""}}]'
[ "$(q "select kantong_simpan('$HP'::jsonb)")" = "3" ] || { echo "hapus kategori harus 3 baris"; exit 1; }
[ "$(q "select count(*) from kategori where id = 'h-a'")$(q "select count(*) from budget where kategori = 'h-a'")$(q "select count(*) from kategori where id = 'h-b'")" = "001" ] || { echo "kategori/budget harus terhapus, kategori baru masuk"; exit 1; }
if q "select kantong_simpan('[{\"tabel\":\"transaksi\",\"hapus\":true,\"baris\":{\"id\":\"x\"}}]'::jsonb)" 2>/dev/null; then echo "hapus permanen transaksi harus ditolak"; exit 1; fi
q "select kantong_simpan('[{\"tabel\":\"kategori\",\"hapus\":true,\"baris\":{\"id\":\"tidak-ada\"}}]'::jsonb)" >/dev/null   # idempoten
echo "✓ hapus kategori: kategori & budget terhapus, tabel lain ditolak, idempoten"
# Push notifikasi agenda: daftar ulang = update, klaim anti dobel, hapus hanya milik sendiri, gagal 10x dihapus, anon ditolak
U1=$(q "select id from users order by id limit 1")
q "select kantong_push_daftar('ps1', '$U1', 'https://push/1', 'p', 'a', 'Android')" >/dev/null
q "select kantong_push_daftar('ps1', '$U1', 'https://push/1', 'p2', 'a2', 'Android')" >/dev/null
[ "$(q "select count(*) || p256dh from push_langganan group by p256dh")" = "1p2" ] || { echo "daftar ulang harus update"; exit 1; }
[ "$(q "select kantong_push_klaim(array['k1','k2'])::text")$(q "select kantong_push_klaim(array['k2','k3'])::text")" = '["k1", "k2"]["k3"]' ] || { echo "klaim push harus anti dobel"; exit 1; }
q "select kantong_push_hapus('ps1', 'orang-lain')" >/dev/null
[ "$(q "select count(*) from push_langganan")" = "1" ] || { echo "hapus langganan orang lain harus ditolak"; exit 1; }
q "update push_langganan set gagal = 9" >/dev/null; q "select kantong_push_hasil('{}', array['ps1'], '{}')" >/dev/null
[ "$(q "select count(*) from push_langganan")" = "0" ] || { echo "langganan gagal 10x harus dihapus"; exit 1; }
if q "select kantong_push_atur('$U1', 10, '25:00')" 2>/dev/null; then echo "jam pagi tidak valid harus ditolak"; exit 1; fi
if psql -qtA "$PGURL" -c "set role anon; select kantong_push_muat('2026-01-01','2026-01-02')" 2>/dev/null; then echo "anon tidak boleh baca push"; exit 1; fi
echo "✓ push: daftar ulang, klaim anti dobel, hapus milik sendiri, gagal 10x dihapus, anon ditolak"

# ---------- Multi rumah tangga: data lama pindah ke rt_1, tiap rumah tangga schema sendiri ----------
TX_SEBELUM="$(q "select count(*) from transaksi")"; KAT_SEBELUM="$(q "select count(*) from kategori")"; JR_SEBELUM="$(q "select count(*) from jurnal")"
PGOPTIONS="-c client_min_messages=warning" psql -q -v ON_ERROR_STOP=1 "$PGURL" -f "$RT_MIGRASI"
PGOPTIONS="-c client_min_messages=warning" psql -q -v ON_ERROR_STOP=1 "$PGURL" -f "$RT_MIGRASI"   # idempoten
for f in "${SETELAH_RT[@]+"${SETELAH_RT[@]}"}"; do psql -q -v ON_ERROR_STOP=1 "$PGURL" -f "$f"; psql -q -v ON_ERROR_STOP=1 "$PGURL" -f "$f"; done
[ "$(q "select to_regclass('public.transaksi') is null and to_regclass('public.users') is null and to_regclass('rt_1.transaksi') is not null")" = "t" ] || { echo "tabel harus pindah ke rt_1"; exit 1; }
[ "$(q "select count(*) from rt_1.transaksi")|$(q "select count(*) from rt_1.kategori")|$(q "select count(*) from rt_1.jurnal")" = "$TX_SEBELUM|$KAT_SEBELUM|$JR_SEBELUM" ] || { echo "data lama harus utuh di rt_1"; exit 1; }
[ "$(q "select string_agg(id || ':' || peran, ',' order by id) from rt_1.users where id in ('riki','istri')")" = "istri:anggota,riki:master" ] || { echo "peran riki=master, istri=anggota"; exit 1; }
[ "$(q "select rumah_tangga || nama from login where user_id='riki'")" = "1Riki" ] || { echo "login lama harus masuk rumah tangga 1 + nama"; exit 1; }
[ "$(q "select kantong_sesi('$AH')->>'rt'")$(q "select kantong_sesi('$AH')->>'kalender'")" = "rt_1true" ] || { echo "sesi lama tetap sah & menunjuk rt_1"; exit 1; }
[ "$(q "select jsonb_array_length(kantong_muat('rt_1')->'transaksi')")" = "$TX_SEBELUM" ] || { echo "kantong_muat rt_1"; exit 1; }
for bad in public rt_9 rt_template "rt_1; drop table login"; do
  if q "select kantong_muat('$bad')" >/dev/null 2>&1; then echo "schema $bad harus ditolak"; exit 1; fi
  if q "select kantong_simpan('$bad', '[]')" >/dev/null 2>&1; then echo "simpan ke $bad harus ditolak"; exit 1; fi
done
echo "✓ rumah tangga: data lama utuh di rt_1, sesi lama tetap jalan, schema tak terdaftar ditolak"

# admin: akun baru wajib memilih rumah tangga baru / gabung
[ "$(q "select kantong_admin('$AH','simpan','{\"user_id\":\"budi\",\"username\":\"budi\",\"nama\":\"Budi\"}')->>'ok'")" = "false" ] || { echo "akun baru tanpa rumah tangga harus ditolak"; exit 1; }
[ "$(q "select kantong_admin('$AH','simpan','{\"user_id\":\"budi\",\"username\":\"budi\",\"rt\":\"baru\"}')->>'ok'")" = "false" ] || { echo "rumah tangga baru tanpa nama harus ditolak"; exit 1; }
[ "$(q "select kantong_admin('$AH','simpan','{\"user_id\":\"budi\",\"username\":\"budi\",\"rt\":\"99\"}')->>'ok'")" = "false" ] || { echo "gabung ke rumah tangga tak ada harus ditolak"; exit 1; }
[ "$(q "select kantong_admin('$AH','simpan','{\"user_id\":\"rt\",\"username\":\"rtx\",\"rt\":\"1\"}')->>'ok'")" = "false" ] || { echo "id sistem harus ditolak"; exit 1; }
PWB="$(q "select kantong_admin('$AH','simpan','{\"user_id\":\"budi\",\"username\":\"budi\",\"nama\":\"Budi\",\"rt\":\"baru\",\"rt_nama\":\"Keluarga Budi\"}')->>'password'")"
[ "${#PWB}" = "12" ] || { echo "akun master rumah tangga baru harus dapat password"; exit 1; }
[ "$(q "select skema from rumah_tangga where nama = 'Keluarga Budi'")" = "rt_2" ] || { echo "rumah tangga baru = rt_2"; exit 1; }
PWA="$(q "select kantong_admin('$AH','simpan','{\"user_id\":\"ani\",\"username\":\"ani\",\"nama\":\"Ani\",\"rt\":\"2\"}')->>'password'")"
[ "${#PWA}" = "12" ] || { echo "gabung rumah tangga gagal"; exit 1; }
[ "$(q "select string_agg(id || ':' || peran, ',' order by id) from rt_2.users")" = "ani:anggota,budi:master" ] || { echo "peran rt_2 salah"; exit 1; }
node -e '
const s = JSON.parse(process.argv[1]); const a = require("assert");
a.deepStrictEqual(s.users.map((u) => u.id).sort(), ["ani", "budi"], "rt_2 hanya berisi anggotanya");
a.deepStrictEqual(s.buku.map((b) => b.id), ["budi", "ani", "rt"], "buku pribadi + Rumah Tangga");
a.strictEqual(s.transaksi.length + s.kategori.length + s.todo.length + s.jurnal.length + s.komitmen_pasal.length, 0, "rumah tangga baru kosong");
a.ok(!("akses" in s));
' "$(q "select kantong_muat('rt_2')")"
HB="$(q "select encode(extensions.digest(kantong_login('budi','$PWB')->>'token','sha256'),'hex')")"
[ "$(q "select kantong_sesi('$HB')->>'rt'")$(q "select kantong_sesi('$HB')->>'kalender'")" = "rt_2false" ] || { echo "sesi budi harus rt_2 tanpa kalender bersama"; exit 1; }
echo "✓ admin: akun baru wajib pilih rumah tangga; rumah tangga baru = schema baru kosong; gabung = anggota"

# isolasi: id yang sama di dua rumah tangga tidak saling menimpa
TX2='[{"tabel":"transaksi","baris":{"id":"tx-1","tanggal":"2026-12-01","tipe":"Pengeluaran","nominal":777,"buku":"budi","kategori":"","kantong":"","kantong_tujuan":"","keterangan":"rt2","reimburse":false,"oleh":"budi","sumber":"app","dibuat":"x","diubah":"x","dihapus":"","terbayar":"","tx_balik":""}}]'
[ "$(q "select kantong_simpan('rt_2', '$TX2'::jsonb)")" = "1" ] || { echo "simpan rt_2 gagal"; exit 1; }
[ "$(q "select nominal from rt_1.transaksi where id='tx-1'")|$(q "select nominal from rt_2.transaksi where id='tx-1'")" = "30000|777" ] || { echo "rt_1 tidak boleh tersentuh"; exit 1; }
q "insert into rt_2.kategori (id, nama, buku) values ('k1', 'Makan', 'budi')" >/dev/null
if q "insert into rt_2.kategori (id, nama, buku) values ('k2', ' makan ', 'budi')" >/dev/null 2>&1; then echo "index nama unik harus ikut cetakan"; exit 1; fi
if q "select kantong_simpan('rt_2', '[{\"tabel\":\"siklus_atur\",\"baris\":{\"id\":\"riki\",\"aktif\":false,\"bagikan_jadwal\":true,\"bagikan_catatan\":false,\"tampil\":true,\"setuju_at\":\"\",\"versi_teks\":0,\"diubah\":\"\"}}]')" >/dev/null 2>&1; then echo "siklus_atur user rumah tangga lain harus ditolak (FK)"; exit 1; fi
for role in anon authenticated service_role; do
  [ "$(psql -qtA "$PGURL" -c "set role $role; select count(*) from rt_2.transaksi" 2>&1 | grep -c 'permission denied')" = "1" ] || { echo "$role tidak boleh membaca rt_2 langsung"; exit 1; }
done
[ "$(q "select bool_and(c.relrowsecurity) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'rt_2' and c.relkind = 'r'")" = "t" ] || { echo "RLS harus aktif di semua tabel rt_2"; exit 1; }
echo "✓ isolasi: id sama di dua rumah tangga terpisah, index & FK ikut cetakan, akses langsung ke schema ditolak, RLS aktif"

# fitur & manajer per rumah tangga; admin tidak melihat isi data
q "select kantong_admin_fitur('$AH', 2, '{\"komitmen\":false}')" >/dev/null
[ "$(q "select kantong_fitur('rt_2')->>'komitmen'")|$(q "select kantong_fitur('rt_1')->>'komitmen'")" = "false|true" ] || { echo "fitur harus per rumah tangga"; exit 1; }
[ "$(q "select kantong_admin_manajer('$AH', 2, 'rt', 'budi')->'buku'->0->>'manajer'")" = "budi" ] || { echo "manajer rt_2"; exit 1; }
[ "$(q "select kantong_admin_manajer('$AH', 2, 'rt', 'riki')->>'ok'")" = "false" ] || { echo "manajer dari rumah tangga lain harus ditolak"; exit 1; }
[ "$(q "select manajer from rt_1.buku where id='rt'")" = "riki" ] || { echo "manajer rt_1 tidak boleh berubah"; exit 1; }
[ "$(q "select kantong_admin_fitur('$HB', 2, null)->>'code'")" = "AUTH" ] || { echo "non-admin tidak boleh atur fitur"; exit 1; }
node -e '
const s = JSON.parse(process.argv[1]); const a = require("assert");
a.strictEqual(s.ok, true);
a.deepStrictEqual(s.rumah_tangga.map((r) => [r.id, r.anggota]), [[1, 2], [2, 2]]);
a.strictEqual(s.akun.find((x) => x.user_id === "budi").rt_nama, "Keluarga Budi");
const teks = JSON.stringify(s);
for (const k of ["nominal", "transaksi", "saldo", "judul", "isi", "catatan"]) a.ok(!teks.includes(k), "admin list tidak boleh memuat " + k);
' "$(q "select kantong_admin('$AH','list','{}')")"
[ "$(q "select kantong_admin('$AH','rt_nama','{\"rt\":\"2\",\"rt_nama\":\"Keluarga B\"}')->>'ok'")" = "true" ] || { echo "ganti nama rumah tangga"; exit 1; }
[ "$(q "select kantong_admin('$AH','rt_nama','{\"rt\":\"x\",\"rt_nama\":\"A\"}')->>'ok'")" = "false" ] || { echo "rumah tangga tak valid harus ditolak"; exit 1; }
echo "✓ panel admin: fitur & manajer per rumah tangga, daftar akun tanpa isi data, ganti nama rumah tangga"

# push: penerima per rumah tangga; hapus akun = sesi & langganan ikut hilang, data tetap
q "insert into rt_2.todo (id, judul, pemilik, tanggal, jam) values ('a1', 'Arisan', 'bersama', '2026-12-02', '10:00')" >/dev/null
q "select kantong_push_daftar('psb', 'ani', 'https://push/b', 'p', 'a', 'HP')" >/dev/null
node -e '
const s = JSON.parse(process.argv[1]); const a = require("assert");
a.deepStrictEqual(s.rumah_tangga.map((r) => r.rt), ["rt_1", "rt_2"]);
const r2 = s.rumah_tangga[1];
a.deepStrictEqual(r2.users.map((u) => u.id).sort(), ["ani", "budi"]); a.strictEqual(r2.todo[0].judul, "Arisan");
a.strictEqual(r2.fitur.komitmen, false);
a.ok(!s.rumah_tangga[0].users.some((u) => u.id === "ani"));
' "$(q "select kantong_push_muat('2026-12-01','2026-12-03')")"
q "select kantong_admin('$AH','hapus','{\"user_id\":\"ani\"}')" >/dev/null
[ "$(q "select count(*) from login where user_id='ani'")$(q "select count(*) from push_langganan where user_id='ani'")$(q "select count(*) from rt_2.users where id='ani'")" = "001" ] || { echo "hapus akun: login & push hilang, data tetap"; exit 1; }
q "select kantong_atur_login('istri','febie','rahasia123')" >/dev/null
[ "$(q "select rumah_tangga from login where user_id='istri'")" = "1" ] || { echo "atur_login harus menemukan rumah tangga user"; exit 1; }
if q "select kantong_atur_login('hantu','hantu','rahasia123')" >/dev/null 2>&1; then echo "user tak dikenal harus ditolak"; exit 1; fi
[ "$(q "select kantong_semua_rt('select 1 from %I.buku limit 0')")" = "3" ] || { echo "kantong_semua_rt harus menjangkau rt_1, rt_2, rt_template"; exit 1; }
if psql -qtA -v ON_ERROR_STOP=1 "$PGURL" -c "set role anon; select kantong_muat('rt_1')" >/dev/null 2>&1; then echo "anon tidak boleh memanggil kantong_muat"; exit 1; fi
if psql -qtA -v ON_ERROR_STOP=1 "$PGURL" -c "set role service_role; select kantong_buat_rt('x')" >/dev/null 2>&1; then echo "kantong_buat_rt hanya lewat admin"; exit 1; fi
echo "✓ push per rumah tangga, hapus akun aman, atur_login, kantong_semua_rt, hak akses fungsi"

# staging (20261204000000_staging.sql): rumah tangga tes terpisah, akun tes wajib ganti password, sesi membawa tanda staging
STG="$(q "select kantong_staging_siapkan()")"
node -e '
const s = JSON.parse(process.argv[1]); const a = require("assert");
a.match(s.rt, /^rt_[0-9]+$/); a.notStrictEqual(s.rt, "rt_1");
a.deepStrictEqual(s.akun_baru.map((x) => x.username), ["tes.master", "tes.anggota"]);
s.akun_baru.forEach((x) => a.ok(x.password.length >= 8));
' "$STG"
SRT="$(node -e 'console.log(JSON.parse(process.argv[1]).rt)' "$STG")"
[ "$(q "select kantong_staging_siapkan()->'akun_baru'")" = "[]" ] || { echo "siapkan staging harus idempoten (akun lama tidak dibuat ulang)"; exit 1; }
[ "$(q "select count(*) from rumah_tangga where staging")" = "1" ] || { echo "hanya satu rumah tangga staging"; exit 1; }
[ "$(q "select string_agg(id||':'||peran, ',' order by id) from $SRT.users")" = "stg_anggota:anggota,stg_master:master" ] || { echo "user staging salah"; exit 1; }
[ "$(q "select bool_and(wajib_ganti) and not bool_or(admin) from login where user_id like 'stg_%'")" = "t" ] || { echo "akun tes: wajib ganti password, bukan admin"; exit 1; }
[ "$(q "select count(*) from rt_1.users where id like 'stg_%'")" = "0" ] || { echo "akun tes tidak boleh masuk rt_1"; exit 1; }
q "insert into sesi (token_hash, user_id) values ('h-stg', 'stg_master')" >/dev/null
[ "$(q "select kantong_sesi('h-stg')->>'staging'")$(q "select kantong_sesi('h-stg')->>'rt'")" = "true$SRT" ] || { echo "sesi staging harus membawa staging=true"; exit 1; }
q "insert into sesi (token_hash, user_id) values ('h-asli', 'riki')" >/dev/null
[ "$(q "select kantong_sesi('h-asli')->>'staging'")" = "false" ] || { echo "sesi asli harus staging=false"; exit 1; }
if psql -qtA -v ON_ERROR_STOP=1 "$PGURL" -c "set role anon; select kantong_staging_siapkan()" >/dev/null 2>&1; then echo "anon tidak boleh menyiapkan staging"; exit 1; fi
echo "✓ staging: rumah tangga & akun tes terpisah, idempoten, sesi membawa tanda staging"

# Kantong Mini & Brangkas (20261205000000_kantong_mini_brangkas.sql): tabel baru di semua rumah tangga + cetakan, data lama utuh
for sk in rt_1 rt_2 rt_template "$SRT"; do
  [ "$(q "select count(*) from information_schema.tables where table_schema='$sk' and table_name in ('kantong_mini','km_member','km_tahap','km_transaksi','brangkas_aset','brangkas_riwayat')")" = "6" ] || { echo "tabel baru belum ada di $sk"; exit 1; }
  [ "$(q "select bool_and(relrowsecurity) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='$sk' and c.relname in ('kantong_mini','km_transaksi','brangkas_aset','brangkas_riwayat')")" = "t" ] || { echo "RLS tabel baru di $sk"; exit 1; }
done
KMROWS='[{"tabel":"kantong_mini","baris":{"id":"km1","nama":"Bali","jenis":"sekali","mulai":"2026-12-10","sampai":null,"status":"berjalan","mode_budget":"total","budget":5000000,"pemilik":"riki","catatan":"","dibuat":"","diubah":"","dihapus":""}},{"tabel":"brangkas_riwayat","baris":{"id":"r1","aset_id":"a1","tanggal":"2026-12-05","tipe":"setor","nominal":15000000,"unit":2.5,"modal_keluar":0,"tutup":false,"dompet_kantong":"","tx_dompet":"","keterangan":"","oleh":"riki","dibuat":"","dihapus":""}}]'
q "select kantong_simpan('rt_1', '$KMROWS')" >/dev/null
node -e '
const s = JSON.parse(process.argv[1]); const a = require("assert");
a.strictEqual(s.kantong_mini[0].nama, "Bali"); a.strictEqual(s.kantong_mini[0].sampai, null);
a.strictEqual(Number(s.brangkas_riwayat[0].unit), 2.5);
for (const t of ["km_member", "km_tahap", "km_transaksi", "brangkas_aset"]) a.deepStrictEqual(s[t], []);
a.ok(s.transaksi.length > 0, "tabel lama tetap dimuat");
' "$(q "select kantong_muat('rt_1')")"
[ "$(q "select count(*) from rt_2.kantong_mini")" = "0" ] || { echo "data Kantong Mini bocor ke rumah tangga lain"; exit 1; }
if q "select kantong_simpan('rt_1', '[{\"tabel\":\"kantong_mini\",\"hapus\":true,\"baris\":{\"id\":\"km1\"}}]')" >/dev/null 2>&1; then echo "Kantong Mini tidak boleh dihapus permanen"; exit 1; fi
RTB="$(q "select kantong_buat_rt('Baru KM')")"
[ "$(q "select count(*) from $RTB.brangkas_aset")" = "0" ] || { echo "rumah tangga baru harus punya tabel Brangkas"; exit 1; }
# fitur: admin menyimpan tanpa kunci baru -> kantong_mini & brangkas MATI, fitur lama tetap nyala
FB="$(q "select kantong_admin_fitur('$AH', 1, '{\"kantong\": true}')->'fitur'")"
node -e '
const f = JSON.parse(process.argv[1]); const a = require("assert");
a.strictEqual(f.kantong_mini, false); a.strictEqual(f.brangkas, false); a.strictEqual(f.agenda, true);
' "$FB"
[ "$(q "select kantong_admin_fitur('$AH', 1, '{\"brangkas\": true}')->'fitur'->>'brangkas'")" = "true" ] || { echo "admin bisa menyalakan Brangkas"; exit 1; }
# harga emas: simpan + ambil terakhir; harga tak masuk akal ditolak; anon tidak boleh
q "select kantong_harga_emas_simpan(1800000, '2026-12-05T08:30:00+07:00', 'tes')" >/dev/null
[ "$(q "select kantong_harga_emas_terakhir()->>'harga'")" = "1800000" ] || { echo "harga emas terakhir"; exit 1; }
if q "select kantong_harga_emas_simpan(5, '', 'x')" >/dev/null 2>&1; then echo "harga emas tak masuk akal harus ditolak"; exit 1; fi
if psql -qtA -v ON_ERROR_STOP=1 "$PGURL" -c "set role anon; select kantong_harga_emas_terakhir()" >/dev/null 2>&1; then echo "anon tidak boleh baca harga emas"; exit 1; fi
echo "✓ Kantong Mini & Brangkas: tabel baru di semua rumah tangga + cetakan, RLS, muat/simpan, fitur bawaan mati, harga emas"
# Push to-do berjam (20261224100000): tanpa tanggal tapi berjam ikut dimuat; tanpa jam, selesai, dan catatan tidak
q "insert into rt_2.todo (id, judul, pemilik, jam, dibuat, selesai, tipe) values ('pj1','a','budi','09:00','2026-12-02T08:00:00+07:00',false,'todo'), ('pj2','b','budi','','x',false,'todo'), ('pj3','c','budi','09:00','x',true,'todo'), ('pj4','d','budi','09:00','x',false,'catatan')" >/dev/null
[ "$(q "select string_agg((t->>'id') || (t->>'dibuat'), ',') from jsonb_array_elements(kantong_push_muat('2026-12-01','2026-12-03')->'rumah_tangga') r, jsonb_array_elements(r->'todo') t where t->>'id' like 'pj%'")" = "pj12026-12-02T08:00:00+07:00" ] || { echo "push harus memuat to-do berjam saja"; exit 1; }
if psql -qtA "$PGURL" -c "set role anon; select kantong_push_muat('2026-01-01','2026-01-02')" >/dev/null 2>&1; then echo "anon tidak boleh baca push"; exit 1; fi
echo "✓ push: to-do berjam ikut dimuat"
# Saldo khusus: kolom baru di semua rumah tangga; baris dari Edge Function versi lama (tanpa kolom baru) tetap bisa disimpan
SKB='[{"tabel":"kantong","baris":{"id":"sk1","nama":"Saldo Kesehatan","jenis":"Debit","buku":"rt","saldo_awal":0,"per_tanggal":"2026-12-01","limit":0,"aktif":true,"urutan":9,"saldo_kategori":"kes","topup":500000,"batas":5000000}},
      {"tabel":"transaksi","baris":{"id":"tp1","tanggal":"2026-12-02","tipe":"Transfer","nominal":500000,"buku":"rt","kategori":"kes","kantong":"bca","kantong_tujuan":"sk1","keterangan":"","reimburse":false,"oleh":"riki","sumber":"app","dibuat":"","diubah":"","dihapus":"","terbayar":"","tx_balik":"","saldo_khusus":"sk1"}},
      {"tabel":"kantong","baris":{"id":"lama1","nama":"Versi lama","jenis":"Debit","buku":"rt","saldo_awal":0,"per_tanggal":"2026-12-01","limit":0,"aktif":true,"urutan":10}},
      {"tabel":"transaksi","baris":{"id":"lama2","tanggal":"2026-12-02","tipe":"Transfer","nominal":1,"buku":"rt","kategori":"","kantong":"bca","kantong_tujuan":"sk1","keterangan":"","reimburse":false,"oleh":"riki","sumber":"app","dibuat":"","diubah":"","dihapus":"","terbayar":"","tx_balik":""}}]'
for S in rt_1 "$RTB"; do
  [ "$(q "select kantong_simpan('$S', '$SKB'::jsonb)")" = "4" ] || { echo "simpan saldo khusus di $S"; exit 1; }
  [ "$(q "select saldo_kategori || topup || '|' || batas from $S.kantong where id='sk1'")|$(q "select saldo_khusus from $S.transaksi where id='tp1'")" = "kes500000|5000000|sk1" ] || { echo "kolom saldo khusus di $S"; exit 1; }
done
echo "✓ saldo khusus: kolom baru di semua rumah tangga (termasuk yang baru dibuat), baris versi lama tetap tersimpan"
# Hapus kantong (20261225000000): hanya yang tidak punya transaksi aktif
q "insert into rt_1.kantong (id, nama, jenis, buku) values ('hk-kosong', 'Kosong', 'Debit', 'riki'), ('hk-pakai', 'Pakai', 'Debit', 'riki')" >/dev/null
q "insert into rt_1.transaksi (id, tanggal, tipe, nominal, buku, kantong, kantong_tujuan) values ('hk-t', '2026-12-01', 'Transfer', 5, 'riki', 'bca', 'hk-pakai')" >/dev/null
HK() { q "select kantong_simpan('rt_1', '[{\"tabel\":\"kantong\",\"hapus\":true,\"baris\":{\"id\":\"$1\"}}]'::jsonb)"; }
HK hk-kosong >/dev/null
if HK hk-pakai >/dev/null 2>&1; then echo "kantong yang punya transaksi harus ditolak"; exit 1; fi
q "update rt_1.transaksi set dihapus = 'x' where id = 'hk-t'" >/dev/null; HK hk-pakai >/dev/null
[ "$(q "select count(*) from rt_1.kantong where id like 'hk-%'")" = "0" ] || { echo "kantong harus terhapus"; exit 1; }
q "delete from rt_1.transaksi where id = 'hk-t'" >/dev/null
echo "✓ hapus kantong: hanya yang tidak punya transaksi"
echo
echo "semua tes SQL lulus"
