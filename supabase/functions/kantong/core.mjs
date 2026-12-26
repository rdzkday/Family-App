// DIBUAT OTOMATIS dari public/shared/core.js. Jangan diedit di sini. Jalankan: node kantong/tools/build_core.js
/*
 * Kantong — core logic (dipakai bersama oleh PWA, mode demo, dan Edge Function Supabase).
 * Salinan untuk Edge Function dibuat oleh: node kantong/tools/build_core.js
 * Gaya ES5 (tanpa optional chaining) dipertahankan supaya jalan di browser lama.
 */
var KantongCore = (function () {
  'use strict';

  var SCHEMA = {
    // manajer = id user manajer keuangan (hanya buku Bersama). penghasilan/rasio/rencana_diubah = rencana budget 40:30:20:10
    Buku: ['id', 'nama', 'tipe', 'pemilik', 'urutan', 'manajer', 'penghasilan', 'rasio', 'rencana_diubah'],
    // peran: master = pembuat rumah tangga (kotak TTD pertama), anggota = yang bergabung
    Users: ['id', 'nama', 'buku', 'peran'],
    // induk = id kategori induk ('' = induk). pos = kebutuhan | cicilan | tabungan | sosial | ''
    Kategori: ['id', 'nama', 'tipe', 'buku', 'warna', 'hitung', 'aktif', 'urutan', 'induk', 'pos'],
    // saldo_kategori terisi = kantong ini "saldo khusus" kategori itu. topup = rencana per bulan, batas = saldo penuh (0 = tanpa batas)
    Kantong: ['id', 'nama', 'jenis', 'buku', 'saldo_awal', 'per_tanggal', 'limit', 'aktif', 'urutan', 'saldo_kategori', 'topup', 'batas'],
    Budget: ['id', 'bulan', 'buku', 'kategori', 'nominal'],
    // saldo_khusus = id kantong saldo khusus: Transfer = topup (dihitung pengeluaran), Pengeluaran = dibayar dari saldo itu (tidak dijumlah lagi)
    Transaksi: ['id', 'tanggal', 'tipe', 'nominal', 'buku', 'kategori', 'kantong', 'kantong_tujuan',
      'keterangan', 'reimburse', 'oleh', 'sumber', 'dibuat', 'diubah', 'dihapus', 'terbayar', 'tx_balik', 'saldo_khusus'],
    Todo: ['id', 'judul', 'pemilik', 'tanggal', 'jam', 'durasi', 'selesai', 'selesai_oleh',
      'gcal_event_id', 'gcal_status', 'gcal_error', 'oleh', 'dibuat', 'diubah', 'dihapus', 'tipe', 'isi', 'ke_gcal'],
    // ---- Komitmen (claude/komitmen-brief.md §10) ----
    KomitmenBab: ['id', 'nomor', 'judul', 'urutan', 'dibuat_at', 'dihapus'],
    KomitmenPasal: ['id', 'nomor', 'bab_id', 'tipe', 'judul', 'kata_kunci', 'sumber_asal', 'rujukan_asli', 'terkunci',
      'status', 'versi_berlaku_id', 'dibuat_oleh', 'dibuat_at', 'diubah_at', 'dihapus'],
    KomitmenVersi: ['id', 'pasal_id', 'versi', 'isi_ayat', 'alasan', 'jenis', 'sumber', 'evaluasi_id', 'pengesahan_id',
      'status', 'berlaku_sejak', 'dibuat_oleh', 'dibuat_at'],
    KomitmenKeterangan: ['id', 'pasal_id', 'isi', 'menggantikan_id', 'jenis', 'evaluasi_id', 'pengesahan_id', 'status',
      'berlaku_sejak', 'dibuat_oleh', 'dibuat_at'],
    Pengesahan: ['id', 'judul', 'jenis', 'evaluasi_id', 'ttd_riki', 'ttd_riki_at', 'ttd_febie', 'ttd_febie_at', 'isi_hash',
      'status', 'dibuat_at'],
    Evaluasi: ['id', 'tanggal', 'catatan', 'dibuat_oleh', 'selesai_at'],
    // Ruang Catat (pribadi): satu baris per hari + satu baris pengaturan per orang. isi = JSON dari app.
    Jurnal: ['id', 'pemilik', 'jenis', 'tanggal', 'isi', 'diubah', 'dihapus'],
    // Siklus (catatan haid istri). Baris dihapus = tombstone: tanggal & catatan dikosongkan.
    Siklus: ['id', 'pemilik', 'mulai', 'akhir', 'abaikan_jarak', 'catatan', 'dibuat', 'diubah', 'dihapus', 'harian'],
    // pengaturan Siklus per user (id = id user). tampil = pilihan masing-masing; sisanya hanya berarti untuk pemilik.
    SiklusAtur: ['id', 'aktif', 'bagikan_jadwal', 'bagikan_catatan', 'tampil', 'setuju_at', 'versi_teks', 'diubah'],
    // Couple Journaling (sub menu Berdua di Journal). isi = JSON; aturan baca/tulis di cjAksi.
    JurnalPasangan: ['id', 'jenis', 'pemilik', 'kunci', 'isi', 'dibuat', 'diubah', 'dihapus'],
    // ---- Kantong Mini (dompet acara / proyek, bisa dengan orang luar). Aturan di kmAksi. ----
    KantongMini: ['id', 'nama', 'jenis', 'mulai', 'sampai', 'status', 'mode_budget', 'budget', 'pemilik', 'catatan', 'dibuat', 'diubah', 'dihapus'],
    KmMember: ['id', 'km_id', 'user_id', 'nama', 'dibuat', 'dihapus'],
    KmTahap: ['id', 'km_id', 'jenis', 'induk', 'nama', 'budget', 'urutan', 'dihapus'],
    KmTransaksi: ['id', 'km_id', 'tanggal', 'tipe', 'nominal', 'member', 'ke', 'dibayar', 'dompet_kantong', 'tx_dompet', 'tahap', 'kategori',
      'keterangan', 'bagi', 'oleh', 'dibuat', 'diubah', 'dihapus'],
    // ---- Brangkas (investasi & total aset). detail = JSON per jenis; modal/nilai dihitung dari riwayat (brHitung). ----
    BrangkasAset: ['id', 'pemilik', 'jenis', 'nama', 'detail', 'terkunci', 'jatuh_tempo', 'tampil', 'oleh', 'dibuat', 'diubah', 'dihapus'],
    BrangkasRiwayat: ['id', 'aset_id', 'tanggal', 'tipe', 'nominal', 'unit', 'modal_keluar', 'tutup', 'dompet_kantong', 'tx_dompet',
      'keterangan', 'oleh', 'dibuat', 'dihapus']
  };
  var KAT_REIMBURSE = 'reimburse-masuk';   // kategori pemasukan otomatis, tidak dihitung sebagai pendapatan
  var KAT_HASIL_INVESTASI = 'hasil-investasi';   // pemasukan otomatis dari keuntungan pencairan Brangkas (dihitung)
  // Kategori sistem lama untuk setoran pribadi -> dompet bersama. Sejak v1.12 setoran = transfer internal
  // (bukan pengeluaran/pemasukan, tidak memakai budget); id tetap dipakai untuk data & budget lama.
  var KAT_SETORAN = 'setoran-rt';
  // baris budget khusus: perkiraan pendapatan bulan itu (bukan kategori). '_' = penanda snapshot kosong.
  var BUDGET_PENDAPATAN = '__pendapatan';
  function addMonth(b, n) { var y = +b.slice(0, 4), m = +b.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + (m < 9 ? '0' : '') + (m + 1); }
  var KAT_SETORAN_MASUK = 'setoran-rt-in';
  var TIPE_TX = ['Pengeluaran', 'Pemasukan', 'Transfer'];
  var JENIS_KANTONG = ['Cash', 'Debit', 'E-wallet', 'Kredit'];
  var VERSION = '1.28.0';
  // ---------- to-do ----------
  var TODO_BERSAMA = 'bersama';          // pemilik to-do bersama (selain itu: id user)
  var TODO_DURASI = 30;                  // menit, dipakai kalau jam diisi tapi durasi kosong
  var TODO_SELESAI_EVENT = 'centang';    // 'centang' = event dibiarkan, judul diberi tanda ✓ ; 'hapus' = event dihapus saat dicentang
  var TODO_SIMPAN_SELESAI_HARI = 30;     // to-do selesai lebih lama dari ini tidak dikirim ke app
  // tipe baris di tabel Todo: to-do biasa, catatan (tanpa centang & tanpa kalender), agenda evaluasi bulanan
  var TODO_TIPE = ['todo', 'catatan', 'evaluasi'];
  var EVALUASI_JUDUL = 'Evaluasi bulanan';
  var EVALUASI_PENGINGAT_JAM = 6;         // kartu pengingat evaluasi muncul mulai 6 jam sebelum jadwal

  // ---------- util ----------
  function err(msg) { var e = new Error(msg); e.userFacing = true; return e; }

  // ---------- fitur modular ----------
  // Fitur yang bisa dinyalakan/dimatikan admin (tabel app_setting, kunci 'fitur'). Beranda & Pengaturan selalu ada.
  // aksi: prefiks/nama aksi milik fitur itu. Fitur nonaktif = aksinya ditolak.
  var FITUR = [
    { id: 'kantong', nama: 'Kantong', aksi: ['month', 'tx.', 'budget.', 'kantong.', 'kategori.', 'talangan.', 'buku.'] },
    { id: 'agenda', nama: 'Agenda', aksi: ['todo.', 'kalender.', 'siklus.', 'push.'] },   // push. = notifikasi HP agenda   // Siklus = lapisan di Kalender Agenda
    { id: 'komitmen', nama: 'Komitmen', aksi: ['komitmen.', 'pengesahan.'] },
    { id: 'mood', nama: 'Journal', aksi: ['jurnal.', 'cj.'] },   // cj. = Couple Journaling
    // fitur tambahan Kantong: mati sampai admin menyalakan (bawaan: false) dan ikut mati kalau Kantong mati (induk)
    { id: 'kantong_mini', nama: 'Kantong Mini', aksi: ['km.'], bawaan: false, induk: 'kantong' },
    { id: 'brangkas', nama: 'Brangkas', aksi: ['brangkas.'], bawaan: false, induk: 'kantong' }
  ];
  function fiturDariAksi(action) {
    action = String(action || '');
    for (var i = 0; i < FITUR.length; i++) {
      for (var j = 0; j < FITUR[i].aksi.length; j++) {
        var a = FITUR[i].aksi[j];
        if (a.slice(-1) === '.' ? action.indexOf(a) === 0 : action === a) return FITUR[i];
      }
    }
    return null;
  }
  // setelan: { kantong: true, ... } atau null (semua aktif). Fitur yang tidak disebut dianggap aktif.
  function fiturAktif(setelan, id) {
    var f = FITUR.filter(function (x) { return x.id === id; })[0];
    if (f && f.bawaan === false) return !!setelan && setelan[id] === true && (!f.induk || fiturAktif(setelan, f.induk));
    return !setelan || setelan[id] !== false;
  }
  function cekFitur(setelan, action) {
    var f = fiturDariAksi(action);
    if (f && !fiturAktif(setelan, f.id)) throw err('Fitur ' + f.nama + ' tidak aktif');
  }
  function isDate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
  function isMonth(s) { return typeof s === 'string' && /^\d{4}-\d{2}$/.test(s); }
  function isTime(s) { return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s); }
  function bool(v) { return v === true || v === 'TRUE' || v === 'true' || v === 1; }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function byId(list) { var m = {}; for (var i = 0; i < list.length; i++) m[list[i].id] = list[i]; return m; }
  function scopeOf(k) { return String(k.buku || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean); }
  function slug(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'item';
  }
  function addDays(iso, n) {
    var p = iso.split('-'); var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    return d.toISOString().slice(0, 10);
  }
  function sortBy(list, key) {
    return list.slice().sort(function (a, b) { return num(a[key]) - num(b[key]); });
  }

  // ---------- izin ----------
  function canWrite(db, user, bukuId) {
    var b = byId(db.Buku)[bukuId];
    if (!b || !user) return false;
    return b.tipe === 'Bersama' || b.pemilik === user.id;
  }
  // Budget & kategori buku bersama hanya diatur manajer keuangan. Belum ada manajer: semua anggota boleh (seperti dulu).
  // Transaksi & kantong tetap memakai canWrite.
  function canKelola(db, user, bukuId) {
    if (!canWrite(db, user, bukuId)) return false;
    var b = byId(db.Buku)[bukuId];
    return b.tipe !== 'Bersama' || !b.manajer || b.manajer === user.id;
  }
  function cekKelola(db, user, bukuId, apa) {
    if (canWrite(db, user, bukuId) && !canKelola(db, user, bukuId)) throw err('Hanya manajer keuangan yang bisa mengubah ' + apa + ' ' + byId(db.Buku)[bukuId].nama);
  }
  function writableBuku(db, user) {
    return sortBy(db.Buku, 'urutan').filter(function (b) { return canWrite(db, user, b.id); });
  }

  // ---------- perhitungan ----------
  function liveTx(db) { return db.Transaksi.filter(function (t) { return !t.dihapus; }); }

  function txEffects(t) {
    // [ [kantongId, delta], ... ]
    var n = num(t.nominal);
    if (t.tipe === 'Pengeluaran') return [[t.kantong, -n]];
    if (t.tipe === 'Pemasukan') return [[t.kantong, n]];
    if (t.tipe === 'Transfer') return [[t.kantong, -n], [t.kantong_tujuan, n]];
    return [];
  }

  function computeSaldo(db) {
    var kmap = byId(db.Kantong), out = {}, delta = {};
    db.Kantong.forEach(function (k) { out[k.id] = num(k.saldo_awal); delta[k.id] = 0; });
    liveTx(db).forEach(function (t) {
      txEffects(t).forEach(function (e) {
        var k = kmap[e[0]];
        if (k && String(t.tanggal) > String(k.per_tanggal || '')) { out[k.id] += e[1]; delta[k.id] += e[1]; }
      });
    });
    return { saldo: out, delta: delta };
  }

  function effectiveBudget(db, bulan) {
    // { bukuId: { sumber: 'YYYY-MM' | null, items: { kategoriId: nominal }, pendapatan: nominal } }
    // bulan tanpa snapshot sendiri mengikuti snapshot terakhir sebelumnya (budget & pendapatan)
    var res = {};
    db.Buku.forEach(function (b) {
      var best = null;
      db.Budget.forEach(function (r) {
        if (r.buku === b.id && String(r.bulan) <= bulan && (!best || String(r.bulan) > best)) best = String(r.bulan);
      });
      var items = {}, pendapatan = 0;
      if (best) db.Budget.forEach(function (r) {
        if (r.buku !== b.id || String(r.bulan) !== best || r.kategori === '_') return;
        if (r.kategori === BUDGET_PENDAPATAN) pendapatan = num(r.nominal);
        else items[r.kategori] = num(r.nominal);
      });
      res[b.id] = { sumber: best, items: items, pendapatan: pendapatan };
    });
    return res;
  }

  function bukuOfKantong(db, kantongId) { var k = byId(db.Kantong)[kantongId]; return k ? k.buku : ''; }

  // Arah transfer antar buku:
  //  'topup' = kantong pribadi -> kantong dompet bersama (setoran bulanan)
  //  'ganti' = kantong dompet bersama -> kantong pribadi (penggantian talangan)
  //  ''      = pindah dalam buku yang sama atau antar buku pribadi
  function arahTransfer(db, t) {
    if (t.tipe !== 'Transfer') return '';
    var bmap = byId(db.Buku), kmap = byId(db.Kantong);
    var ks = kmap[t.kantong], kt = kmap[t.kantong_tujuan];
    if (!ks || !kt || ks.buku === kt.buku) return '';
    var bs = bmap[ks.buku], bt = bmap[kt.buku];
    if (!bs || !bt) return '';
    if (bs.tipe === 'Pribadi' && bt.tipe === 'Bersama') return 'topup';
    if (bs.tipe === 'Bersama' && bt.tipe === 'Pribadi') return 'ganti';
    return '';
  }

  // ---------- saldo khusus (Pendidikan, Kesehatan, Fashion, Dana darurat, ...) ----------
  // Kantong di buku bersama yang diikat ke satu kategori. Aturan hitung (tidak pernah dobel):
  //  * topup (Transfer ke saldo khusus)      = pengeluaran kategori itu di bulan topup, memotong budget
  //  * belanja yang dibayar dari saldo khusus = tercatat, hanya mengurangi saldo itu, tidak dijumlah lagi ke pengeluaran
  // Tandanya disimpan di transaksi (saldo_khusus), jadi catatan lama tidak berubah saat pengaturan kantong diubah.
  function isSaldoKhusus(k) { return !!(k && k.saldo_kategori); }
  function isTopupSaldo(t) { return !!t && t.tipe === 'Transfer' && !!t.saldo_khusus; }
  function isDariSaldo(t) { return !!t && t.tipe === 'Pengeluaran' && !!t.saldo_khusus; }
  // buku yang menanggung pengeluaran: topup = buku pemilik saldo khusus, selain itu buku transaksinya
  function bukuBiaya(db, t) { return ((isTopupSaldo(t) || (isDeposit(t) && arahTransfer(db, t) === 'topup')) && bukuOfKantong(db, t.kantong_tujuan)) || t.buku; }
  // Talangan / reimburse yang dulu diganti dari saldo khusus: tandanya dilepas saat penggantian dibatalkan
  function lepasSaldo(t) { if (t.saldo_khusus && t.saldo_khusus !== t.kantong) t.saldo_khusus = ''; }
  // Keadaan satu saldo khusus bulan ini. saran = nominal topup, dipaskan supaya tidak melewati batas.
  function statusSaldo(k, saldo, monthTx) {
    var batas = num(k.batas), rutin = num(k.topup), v = num(saldo);
    var sudah = (monthTx || []).reduce(function (s, t) { return s + (!t.dihapus && isTopupSaldo(t) && t.saldo_khusus === k.id ? num(t.nominal) : 0); }, 0);
    var pakai = (monthTx || []).reduce(function (s, t) { return s + (!t.dihapus && isDariSaldo(t) && t.saldo_khusus === k.id ? num(t.nominal) : 0); }, 0);
    var ruang = batas > 0 ? Math.max(0, batas - v) : Infinity;
    var saran = Math.min(rutin, ruang);
    return { saldo: v, batas: batas, topup: rutin, sudah: sudah, pakai: pakai, ruang: ruang, penuh: batas > 0 && v >= batas, saran: saran,
      perlu: bool(k.aktif) && !sudah && saran > 0 };
  }

  // ---------- deposit: uang dompet bersama yang dititipkan ke dompet pribadi untuk satu kategori ----------
  // Tanda di tx_balik: 'deposit', atau 'deposit:<id>' kalau uangnya berasal dari saldo khusus <id> (sudah dihitung saat topup).
  //  * Transfer bersama -> pribadi  = deposit masuk. Belum dihitung sebagai pengeluaran.
  //  * Pengeluaran buku bersama     = dibelanjakan dari deposit. Dihitung saat ini, dan tidak jadi talangan.
  //  * Transfer pribadi -> bersama  = sisa deposit dikembalikan.
  // Kolamnya per dompet bersama + orang + kategori induk + asal saldo, terpisah dari hitungan utang / talangan.
  var DEPOSIT = 'deposit';
  function isDeposit(t) { var x = String((t && t.tx_balik) || ''); return x === DEPOSIT || x.indexOf(DEPOSIT + ':') === 0; }
  // transfer yang kategorinya hanya penanda (bukan topup saldo khusus, bukan deposit)
  function isPenanda(t) { return t.tipe === 'Transfer' && !t.saldo_khusus && !isDeposit(t); }
  function isDariDeposit(t) { return isDeposit(t) && t.tipe === 'Pengeluaran'; }
  function depositSaldo(t) { return String(t.tx_balik).slice(DEPOSIT.length + 1); }
  function efekDeposit(db, t) {
    if (!t || t.dihapus || !isDeposit(t)) return null;
    var asal = bukuOfKantong(db, t.kantong), tuju = bukuOfKantong(db, t.kantong_tujuan), n = num(t.nominal), masuk = false, b = t.buku, p = asal;
    if (t.tipe === 'Transfer') { masuk = arahTransfer(db, t) === 'ganti'; b = masuk ? asal : tuju; p = masuk ? tuju : asal; }
    return { buku: b, pemilik: p, kategori: indukDari(byId(db.Kategori), t.kategori), saldo: depositSaldo(t),
      sisa: masuk ? n : -n, kantong: masuk ? t.kantong_tujuan : '', asal: masuk ? t.kantong : '', tanggal: masuk ? String(t.tanggal) : '' };
  }
  function kunciDeposit(p) { return [p.buku, p.pemilik, p.kategori, p.saldo].join('|'); }
  // kolam baru setelah transaksi 'buang' dicabut dan 'tambah' dimasukkan (dipakai server & tampilan sebelum tersinkron)
  function geserDeposit(db, kolam, buang, tambah) {
    var map = {}, urut = [];
    function slot(p) { var k = kunciDeposit(p); if (!map[k]) { map[k] = { buku: p.buku, pemilik: p.pemilik, kategori: p.kategori, saldo: p.saldo, sisa: 0, kantong: '', asal: '', tanggal: '' }; urut.push(k); } return map[k]; }
    (kolam || []).forEach(function (p) { var s = slot(p); Object.keys(p).forEach(function (f) { s[f] = p[f]; }); });
    function ubah(arah) { return function (t) {
      var e = efekDeposit(db, t); if (!e) return;
      var s = slot(e); s.sisa += arah * e.sisa;
      if (arah > 0 && e.kantong && e.tanggal >= s.tanggal) { s.kantong = e.kantong; s.asal = e.asal; s.tanggal = e.tanggal; }
    }; }
    (buang || []).forEach(ubah(-1)); (tambah || []).forEach(ubah(1));
    return urut.map(function (k) { return map[k]; });
  }
  function computeDeposit(db) { return geserDeposit(db, [], [], liveTx(db)).filter(function (p) { return p.sisa !== 0; }); }
  // tolak perubahan yang membuat deposit minus (mis. menghapus deposit yang sudah dibelanjakan)
  function cekDeposit(db, lama, baru) {
    var dulu = {}; lama.forEach(function (p) { dulu[kunciDeposit(p)] = p.sisa; });
    baru.forEach(function (p) {
      if (p.sisa >= 0 || p.sisa >= (dulu[kunciDeposit(p)] || 0)) return;
      throw err('Sisa deposit ' + ((byId(db.Kategori)[p.kategori] || {}).nama || '') + ' kurang Rp ' + String(-p.sisa).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '. Bagian yang sudah dipakai tidak bisa ditarik.');
    });
    return baru;
  }
  // Belanja yang memakai deposit: sebesar sisanya ditandai dari deposit, kelebihannya jadi catatan talangan sendiri (id pecahId).
  function bagiDeposit(db, t, kolam, pecahId) {
    var p = bukuOfKantong(db, t.kantong), ki = indukDari(byId(db.Kategori), t.kategori), sisa = num(t.nominal), out = [];
    if (t.tipe !== 'Pengeluaran') return [t];
    function potong(n, tanda, saldo) {
      var x = clone(t); x.nominal = n; x.reimburse = false; x.terbayar = tanda ? t.tanggal : ''; x.tx_balik = tanda; x.saldo_khusus = saldo;
      if (out.length) x.id = pecahId + (out.length > 1 ? '-' + out.length : '');
      out.push(x); sisa -= n;
    }
    kolam.forEach(function (k) {
      if (sisa > 0 && k.sisa > 0 && k.buku === t.buku && k.pemilik === p && k.kategori === ki) potong(Math.min(sisa, k.sisa), DEPOSIT + (k.saldo ? ':' + k.saldo : ''), k.saldo);
    });
    if (!out.length) return [t];
    if (sisa > 0) potong(sisa, '', '');
    return out;
  }

  // apakah transaksi relevan untuk tampilan buku tertentu ('all' = semua)
  function txInBuku(db, t, bukuSel) {
    if (bukuSel === 'all') return true;
    if (t.buku === bukuSel) return true;
    return t.tipe === 'Transfer' && bukuOfKantong(db, t.kantong_tujuan) === bukuSel;
  }

  // nama cadangan kalau baris kategori otomatis belum ada di Sheet
  function katBawaan(kid) {
    if (kid === KAT_SETORAN) return { id: kid, nama: 'Setoran RT', warna: '#A8B6D9' };
    if (kid === KAT_SETORAN_MASUK) return { id: kid, nama: 'Setoran dari pribadi', warna: '#A8B6D9' };
    return { id: kid, nama: kid || 'Tanpa kategori', warna: '#94A3B8' };
  }

  // Reimburse yang diganti dari kantong buku bersama sendiri: uang baliknya dicatat sebagai transfer, bukan pemasukan.
  // 'titipan' = ditutup pakai uang bersama yang sudah dipegang orangnya (aksi talangan.lunas), tanpa transfer baru.
  var TITIPAN = 'titipan';
  function reimburseInternal(txmap, t) {
    if (t && t.tx_balik === TITIPAN) return true;
    var b = t && t.tx_balik ? txmap[t.tx_balik] : null;
    return !!(b && !b.dihapus && b.tipe === 'Transfer');
  }

  function summarize(db, monthTx, budgets, bukuSel) {
    var inSet = function (b) { return bukuSel === 'all' || b === bukuSel; };
    var kmap = byId(db.Kategori);
    var s = { pemasukan: 0, pengeluaran: 0, reimburse: 0, reimburseMenunggu: 0, reimburseDiganti: 0, transferMasuk: 0, transferKeluar: 0,
      setoran: 0, setoranMasuk: 0, budgetTotal: 0, perKategori: [], perMasuk: [],
      topupSaldo: 0, dariSaldo: 0, perSaldo: [] };
    var bagi = {}, bagiKe = function (kid, b, n) { bagi[kid] = bagi[kid] || {}; bagi[kid][b] = (bagi[kid][b] || 0) + n; };   // per kategori: { buku: total }
    var spend = {}, inc = {}, rinci = {}, pakaiSaldo = {}, txmap = byId(db.Transaksi || []);
    monthTx.forEach(function (t) {
      if (t.dihapus) return;
      var n = num(t.nominal), k = kmap[t.kategori];
      if (t.tipe === 'Pengeluaran' && inSet(t.buku)) {
        // reimburse: tetap dihitung selama menunggu; keluar dari hitungan setelah dibayar pihak luar.
        // Diganti dari kantong buku bersama (tx_balik = transfer) = tetap pengeluaran keluarga, tetap dihitung.
        if (bool(t.reimburse) && t.terbayar && !reimburseInternal(txmap, t)) { s.reimburse += n; return; }
        // dibayar dari saldo khusus: sudah dihitung saat topup, jadi hanya dicatat terpisah
        if (isDariSaldo(t)) { s.dariSaldo += n; pakaiSaldo[t.saldo_khusus] = (pakaiSaldo[t.saldo_khusus] || 0) + n; return; }
        // yang sudah diganti uang keluarga sendiri tidak lagi menunggu, walau tetap dihitung pengeluaran
        if (bool(t.reimburse)) s[t.terbayar ? 'reimburseDiganti' : 'reimburseMenunggu'] += n;
        if (k && !bool(k.hitung)) return;
        // pengeluaran di sub dijumlah ke induknya; rincian per sub disimpan terpisah
        var ki = indukDari(kmap, t.kategori);
        s.pengeluaran += n; spend[ki] = (spend[ki] || 0) + n; bagiKe(ki, t.buku, n);
        rinci[ki] = rinci[ki] || {}; rinci[ki][t.kategori] = (rinci[ki][t.kategori] || 0) + n;
      } else if (t.tipe === 'Pemasukan' && inSet(t.buku)) {
        if (k && !bool(k.hitung)) return;
        var km = indukDari(kmap, t.kategori);
        s.pemasukan += n; inc[km] = (inc[km] || 0) + n; bagiKe(km, t.buku, n);
      } else if (t.tipe === 'Transfer') {
        var src = inSet(t.buku), dst = inSet(bukuOfKantong(db, t.kantong_tujuan));
        // Transfer internal (pindah antar kantong, setoran pribadi -> dompet bersama, penggantian talangan)
        // BUKAN pengeluaran/pemasukan dan tidak memakai budget. Yang dihitung pengeluaran = belanja nyata.
        // src && dst berarti kedua sisi ada di tampilan ini (mis. buku 'all' atau pindah dalam buku): tidak dicatat.
        var topup = !isDeposit(t) && arahTransfer(db, t) === 'topup';
        if (src && !dst) { s.transferKeluar += n; if (topup) s.setoran += n; }
        if (dst && !src) { s.transferMasuk += n; if (topup) s.setoranMasuk += n; }
        // pengecualian: topup saldo khusus = pengeluaran kategorinya, di buku pemilik saldo
        if (isTopupSaldo(t) && dst && !(k && !bool(k.hitung))) {
          var kt = indukDari(kmap, t.kategori);
          s.pengeluaran += n; s.topupSaldo += n; spend[kt] = (spend[kt] || 0) + n; bagiKe(kt, bukuBiaya(db, t), n);
          rinci[kt] = rinci[kt] || {}; rinci[kt][t.kategori] = (rinci[kt][t.kategori] || 0) + n;
        }
      }
    });
    var bud = {}, budB = {};
    Object.keys(budgets || {}).forEach(function (b) {
      if (!inSet(b)) return;
      var items = budgets[b].items || {};
      // budget hanya di induk; kalau ada budget lama di sub, ikut ke induknya
      Object.keys(items).forEach(function (kid) {
        if (kid === KAT_SETORAN || kid === KAT_SETORAN_MASUK) return;   // budget setoran lama: transfer, bukan pengeluaran
        var ki = indukDari(kmap, kid); bud[ki] = (bud[ki] || 0) + num(items[kid]);
        if (num(items[kid])) { budB[ki] = budB[ki] || {}; budB[ki][b] = (budB[ki][b] || 0) + num(items[kid]); }
      });
    });
    var ids = {};
    Object.keys(spend).forEach(function (k) { ids[k] = 1; });
    Object.keys(bud).forEach(function (k) { if (bud[k] > 0) ids[k] = 1; });
    s.perKategori = Object.keys(ids).map(function (kid) {
      var k = kmap[kid] || katBawaan(kid);
      var total = spend[kid] || 0, b = bud[kid] || 0;
      s.budgetTotal += b;
      var sub = Object.keys(rinci[kid] || {}).map(function (sid) {
        var sk = kmap[sid] || katBawaan(sid);
        return { id: sid, nama: sk.nama, warna: sk.warna, total: rinci[kid][sid], langsung: sid === kid };
      }).sort(function (a, b) { return b.total - a.total; });
      return { id: kid, nama: k.nama, warna: k.warna, total: total, budget: b, sisa: b - total,
        pct: s.pengeluaran > 0 ? total / s.pengeluaran : 0, pos: k.pos || '', sub: sub, perBuku: bagi[kid] || {}, budBuku: budB[kid] || {} };
    }).sort(function (a, b) { return b.total - a.total || b.budget - a.budget; });
    s.perMasuk = Object.keys(inc).map(function (kid) {
      var k = kmap[kid] || katBawaan(kid);
      return { id: kid, nama: k.nama, warna: k.warna, total: inc[kid], perBuku: bagi[kid] || {} };
    }).sort(function (a, b) { return b.total - a.total; });
    s.perSaldo = Object.keys(pakaiSaldo).map(function (id) { return { id: id, total: pakaiSaldo[id] }; })
      .sort(function (a, b) { return b.total - a.total; });
    s.selisih = s.pemasukan - s.pengeluaran;
    s.sisaBudget = s.budgetTotal - s.pengeluaran;
    return s;
  }

  // ---------- template kategori, sub-kategori, rencana budget 40:30:20:10 ----------
  // Template disimpan di kode (bukan database) supaya gampang diedit. Tiap baris: [nama, level minimal, pos, sub].
  // Level: s = Simpel, m = Menengah, d = Detail. Level lebih tinggi selalu memuat isi level di bawahnya.
  // Pos: K = kebutuhan, C = cicilan, T = tabungan, S = sosial. Sub: [nama, level minimal]. Kategori Pemasukan tanpa pos & budget.
  // Isi = daftar kategori keluarga yang biasa dipakai (Personal & Bersama). Semua di level s, jadi ketiga level isinya sama.
  var TEMPLATE_KATEGORI = {
    pribadi: {
      pengeluaran: [
        ['Makan/jajan', 's', 'K', []],
        ['Ojol/taxi', 's', 'K', []],
        ['Kendaraan pribadi', 's', 'K', []],
        ['Emoney', 's', 'K', []],
        ['Bank', 's', 'K', []],
        ['Paket data', 's', 'K', []],
        ['Cafe/hangout', 's', 'K', []],
        ['Lain-lain', 's', 'K', []]
      ],
      pemasukan: [['Gaji', 's'], ['Bonus', 's'], ['Freelance', 's'], ['THR', 's'], ['Hasil investasi', 's'], ['Pemasukan lain', 's']]
    },
    rt: {
      pengeluaran: [
        ['Cicilan', 's', 'C', []],
        ['Operasional rumah', 's', 'K', []],
        ['Belanja bulanan', 's', 'K', []],
        ['Bahan makanan', 's', 'K', []],
        ['Perabotan rumah tangga', 's', 'K', []],
        ['Laundry', 's', 'K', []],
        ['Fashion', 's', 'K', []],
        ['Kesehatan', 's', 'K', []],
        ['Pendidikan', 's', 'K', []],
        ['Hiburan', 's', 'K', []],
        ['Sosial', 's', 'S', []],
        ['Sumbangan keluarga', 's', 'S', []],
        ['Subscription', 's', 'K', []],
        ['Personal care', 's', 'K', []],
        ['Belanja barang', 's', 'K', []],
        ['Work', 's', 'K', []],
        ['Modal usaha', 's', 'T', []],
        ['Bangun rumah', 's', 'T', []],
        ['Dana darurat', 's', 'T', []],
        ['Tak terduga', 's', 'K', []]
      ],
      // Setoran dari pribadi dibuat otomatis oleh sistem, jadi tidak ada di sini
      pemasukan: [['Pemasukan lain', 's']]
    }
  };
  var TEMPLATE_LEVEL = ['simpel', 'menengah', 'detail'];
  var POS = ['kebutuhan', 'cicilan', 'tabungan', 'sosial'];          // urutan = urutan rasio
  var POS_NAMA = { kebutuhan: 'Kebutuhan', cicilan: 'Cicilan', tabungan: 'Tabungan', sosial: 'Sosial' };
  var POS_KODE = { K: 'kebutuhan', C: 'cicilan', T: 'tabungan', S: 'sosial' };
  var RASIO_BAKU = '40,30,20,10';
  var TEMPLATE_WARNA = ['#FFC2B0', '#B8D4FF', '#A8E0E8', '#C9B8FF', '#FFE29A', '#FFC6DA', '#F4B8B8', '#B8E6CF', '#E3C6F2', '#FFD6A5',
    '#C6EBA8', '#D5DCE6', '#F7D9C4', '#BFE3F5', '#E8E1A6', '#D9C2FF'];
  var WARNA_MASUK = ['#34D399', '#5EEAD4', '#6EE7B7', '#A7F3D0', '#99F6E4', '#86EFAC'];
  var KAT_SISTEM = [KAT_REIMBURSE, KAT_SETORAN, KAT_SETORAN_MASUK, KAT_HASIL_INVESTASI];

  // nama dibandingkan tanpa beda huruf besar/kecil & spasi (sama dengan index unik di database)
  // Kunci nama untuk menyamakan kategori antar dompet: "Lain lain" = "Lain-lain", "Makan dan jajan" = "Makan/jajan".
  function kunciNama(s) {
    var n = normNama(s), k = n.replace(/[-\/&+.,_]+/g, ' ').replace(/(^| )dan(?= |$)/g, ' ').replace(/\s+/g, ' ').trim();
    return k || n;
  }
  // Gabungkan baris perKategori / perMasuk (tampilan semua buku) yang namanya sama. Datanya tetap terpisah; pembagiannya ada di perBuku.
  function gabungKategori(list) {
    var map = {}, urut = [], total = 0;
    list.forEach(function (x) {
      total += x.total;
      var kn = kunciNama(x.nama), g = map[kn];
      if (!g) { g = map[kn] = clone(x); g.ids = [x.id]; g.perBuku = clone(x.perBuku || {}); g.budBuku = clone(x.budBuku || {}); g.sub = (x.sub || []).slice(); urut.push(g); return; }
      g.ids.push(x.id); g.total += x.total; g.pos = g.pos || x.pos;
      if (x.budget !== undefined) { g.budget += x.budget; g.sisa = g.budget - g.total; }
      ['perBuku', 'budBuku'].forEach(function (f) { Object.keys(x[f] || {}).forEach(function (b) { g[f][b] = (g[f][b] || 0) + x[f][b]; }); });
      (x.sub || []).forEach(function (s) {
        var ada = s.langsung && g.sub.filter(function (y) { return y.langsung; })[0];
        if (ada) { var i = g.sub.indexOf(ada); g.sub[i] = clone(ada); g.sub[i].total += s.total; } else g.sub.push(s);
      });
    });
    return urut.map(function (g) { g.pct = total > 0 ? g.total / total : 0; return g; })
      .sort(function (a, b) { return b.total - a.total || num(b.budget) - num(a.budget); });
  }
  function normNama(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function isSistem(k) { return KAT_SISTEM.indexOf(k && k.id) >= 0; }
  function jenisTemplate(b) { return b && b.tipe === 'Bersama' ? 'rt' : 'pribadi'; }

  // Daftar datar isi template: [{ nama, tipe, pos, induk (nama induk, '' = induk), warna }]
  function templateDaftar(jenis, level) {
    var t = TEMPLATE_KATEGORI[jenis], lv = TEMPLATE_LEVEL.indexOf(level);
    if (!t || lv < 0) throw err('Level template tidak dikenal');
    var ikut = function (x) { return TEMPLATE_LEVEL.indexOf({ s: 'simpel', m: 'menengah', d: 'detail' }[x]) <= lv; };
    var out = [];
    t.pengeluaran.forEach(function (r, i) {
      if (!ikut(r[1])) return;
      var pos = POS_KODE[r[2]] || '', w = TEMPLATE_WARNA[i % TEMPLATE_WARNA.length];
      out.push({ nama: r[0], tipe: 'Pengeluaran', pos: pos, induk: '', warna: w });
      (r[3] || []).forEach(function (sb) { if (ikut(sb[1])) out.push({ nama: sb[0], tipe: 'Pengeluaran', pos: pos, induk: r[0], warna: w }); });
    });
    t.pemasukan.forEach(function (r, i) {
      if (ikut(r[1])) out.push({ nama: r[0], tipe: 'Pemasukan', pos: '', induk: '', warna: WARNA_MASUK[i % WARNA_MASUK.length] });
    });
    return out;
  }

  // Siapa boleh memilih template & mengatur budget otomatis: pemilik buku pribadi, atau manajer keuangan buku bersama.
  function bolehAturRencana(db, user, bukuId) {
    var b = byId(db.Buku)[bukuId];
    if (!b || !user) return false;
    if (b.tipe === 'Bersama') return !!b.manajer && b.manajer === user.id;
    return b.pemilik === user.id;
  }
  function cekAturRencana(db, user, bukuId) {
    var b = byId(db.Buku)[bukuId];
    if (!b) throw err('Buku tidak valid');
    if (bolehAturRencana(db, user, bukuId)) return b;
    if (b.tipe === 'Bersama') throw err(b.manajer ? 'Hanya manajer keuangan yang bisa mengatur ini' : 'Pilih dulu manajer keuangan rumah tangga');
    throw err('Hanya pemilik buku yang bisa mengatur ini');
  }
  // Buku "kosong" = belum punya kategori sendiri. Kategori sistem (setoran, reimburse) tidak dihitung.
  function bukuKosong(db, bukuId) {
    return !(db.Kategori || []).some(function (k) { return !isSistem(k) && scopeOf(k).indexOf(bukuId) >= 0; });
  }
  // kategori lain yang namanya sama di buku & induk yang sama (aturan anti dobel)
  function kategoriKembar(db, nama, bukuList, induk, kecualiId) {
    var n = normNama(nama);
    return (db.Kategori || []).filter(function (k) {
      if (k.id === kecualiId || !bool(k.aktif) || String(k.induk || '') !== String(induk || '') || normNama(k.nama) !== n) return false;
      return scopeOf(k).some(function (b) { return bukuList.indexOf(b) >= 0; });
    })[0] || null;
  }
  // id kategori -> id induknya (atau dirinya sendiri)
  function indukDari(kmap, kid) {
    var k = kmap[kid];
    return k && k.induk && kmap[k.induk] ? k.induk : kid;
  }
  function parseRasio(v) {
    var a = (Object.prototype.toString.call(v) === '[object Array]' ? v : String(v == null || v === '' ? RASIO_BAKU : v).split(','))
      .map(function (x) { return String(x).trim(); });
    if (a.length !== 4 || a.some(function (x) { return !/^\d+$/.test(x); })) throw err('Rasio harus 4 angka, mis. 40,30,20,10');
    var n = a.map(Number);
    if (n[0] + n[1] + n[2] + n[3] !== 100) throw err('Total rasio harus 100');
    return n;
  }
  // Pembagian murni (dipakai server & layar pratinjau). induk: [{ key, pos }] berurutan.
  // Nominal pos dibagi rata ke induk di pos itu, dibulatkan ke ribuan; sisa pembulatan masuk ke induk pertama pos itu.
  function bagiRencana(induk, penghasilan, rasio) {
    var r = parseRasio(rasio), total = Math.max(0, Math.round(num(penghasilan)));
    var out = { penghasilan: total, rasio: r.join(','), pos: [], items: {}, belum_dialokasikan: [] };
    POS.forEach(function (p, i) {
      var nom = Math.round(total * r[i] / 100);
      var anggota = induk.filter(function (x) { return x.pos === p; });
      out.pos.push({ pos: p, nama: POS_NAMA[p], persen: r[i], nominal: nom, kategori: anggota.map(function (x) { return x.key; }) });
      if (!anggota.length) { if (nom > 0) out.belum_dialokasikan.push({ pos: p, nama: POS_NAMA[p], nominal: nom }); return; }
      var tiap = Math.floor(nom / anggota.length / 1000) * 1000;
      anggota.forEach(function (x, j) { out.items[x.key] = j === 0 ? nom - tiap * (anggota.length - 1) : tiap; });
    });
    return out;
  }
  // induk Pengeluaran di buku ini yang ikut rencana budget
  function indukRencana(db, bukuId) {
    return sortBy((db.Kategori || []).filter(function (k) {
      return k.tipe === 'Pengeluaran' && !k.induk && !isSistem(k) && bool(k.aktif) && bool(k.hitung) &&
        POS.indexOf(k.pos) >= 0 && scopeOf(k).indexOf(bukuId) >= 0;
    }), 'urutan').map(function (k) { return { key: k.id, pos: k.pos, nama: k.nama }; });
  }
  function rencanaBuku(b) {
    return { penghasilan: num(b.penghasilan), rasio: String(b.rasio || RASIO_BAKU), diubah: String(b.rencana_diubah || '') };
  }

  // id kategori dari template: '<buku>-<nama>' atau '<buku>-<induk>-<nama>', unik
  function idTemplate(ada, bukuId, indukNama, nama) {
    var base = slug(bukuId + ' ' + (indukNama ? indukNama + ' ' : '') + nama), id = base, n = 2;
    while (ada[id]) id = base.slice(0, 36) + '-' + (n++);
    return id;
  }
  function terapkanTemplate(store, db, user, bukuId, level) {
    var b = cekAturRencana(db, user, bukuId);
    var daftar = templateDaftar(jenisTemplate(b), level);
    var ada = byId(db.Kategori), dibuat = 0, dilewati = [], idInduk = {};
    var urut = (db.Kategori || []).reduce(function (m, k) { return Math.max(m, num(k.urutan)); }, 0);
    // nama yang sudah ada (aktif atau nonaktif) di buku ini dilewati, tidak error. Aman dipanggil 2x.
    function cari(nama, induk) {
      var n = normNama(nama);
      return (db.Kategori || []).filter(function (k) {
        return !isSistem(k) && String(k.induk || '') === induk && normNama(k.nama) === n && scopeOf(k).indexOf(bukuId) >= 0;
      })[0];
    }
    daftar.forEach(function (x) {
      var indukId = '';
      if (x.induk) {
        indukId = idInduk[normNama(x.induk)] || '';
        if (!indukId) { dilewati.push(x.induk + ' › ' + x.nama); return; }
      }
      var kembar = cari(x.nama, indukId);
      if (kembar) {
        if (!x.induk) idInduk[normNama(x.nama)] = kembar.id;
        dilewati.push(x.induk ? x.induk + ' › ' + x.nama : x.nama);
        return;
      }
      var id = idTemplate(ada, bukuId, x.induk, x.nama);
      var kat = { id: id, nama: x.nama, tipe: x.tipe, buku: bukuId, warna: x.warna, hitung: true, aktif: true,
        urutan: ++urut, induk: indukId, pos: x.pos };
      store.upsert('Kategori', kat);
      db.Kategori.push(kat); ada[id] = kat; dibuat++;
      if (!x.induk) idInduk[normNama(x.nama)] = id;
    });
    db.Kategori = store.all('Kategori');
    return { dibuat: dibuat, dilewati: dilewati };
  }

  // ---------- reimburse ditolak ----------
  // Ditolak = jadi pengeluaran pribadi yang membayar. Dompet & kategori asalnya disimpan di tx_balik ('tolak:<buku>|<kategori>') supaya bisa dibatalkan.
  var TOLAK = 'tolak:';
  function isTolak(t) { return !!t && t.tipe === 'Pengeluaran' && !bool(t.reimburse) && String(t.tx_balik || '').indexOf(TOLAK) === 0; }
  function asalTolak(t) { var p = String(t.tx_balik).slice(TOLAK.length).split('|'); return { buku: p[0], kategori: p[1] || '', talangan: p[2] === 't' }; }
  // yang bisa ditolak: reimburse, atau talangan (belanja bersama pakai kantong pribadi) walau tidak ditandai reimburse
  function bisaTolak(db, t) {
    var tb = byId(db.Buku)[t.buku], kb = byId(db.Buku)[bukuOfKantong(db, t.kantong)];
    return t.tipe === 'Pengeluaran' && !isDeposit(t) && (bool(t.reimburse) || !!(tb && kb && tb.tipe === 'Bersama' && kb.tipe === 'Pribadi'));
  }
  function tolakReimburse(db, t) {
    var u = clone(t), k = byId(db.Kategori)[t.kategori], kb = byId(db.Buku)[bukuOfKantong(db, t.kantong)], tb = byId(db.Buku)[t.buku];
    u.reimburse = false; u.terbayar = ''; u.tx_balik = TOLAK + t.buku + '|' + t.kategori + (bool(t.reimburse) ? '' : '|t');
    if (tb && tb.tipe === 'Bersama' && kb && kb.tipe === 'Pribadi') {
      u.buku = kb.id;
      // kategori dengan nama yang sama di dompet pribadinya, kalau tidak ada tetap kategori asal
      if (k && scopeOf(k).indexOf(kb.id) < 0) {
        var sama = db.Kategori.filter(function (x) { return x.tipe === k.tipe && bool(x.aktif) && scopeOf(x).indexOf(kb.id) >= 0 && kunciNama(x.nama) === kunciNama(k.nama); })[0];
        if (sama) u.kategori = sama.id;
      }
    }
    return u;
  }
  function batalTolak(db, t) {
    var u = clone(t), a = asalTolak(t);
    if (byId(db.Buku)[a.buku]) u.buku = a.buku;
    if (byId(db.Kategori)[a.kategori]) u.kategori = a.kategori;
    u.reimburse = !a.talangan; u.terbayar = ''; u.tx_balik = '';
    return u;
  }

  // ---------- validasi ----------
  function cleanTx(input, db, user, existing) {
    var t = {
      id: String(input.id || ''), tanggal: String(input.tanggal || ''), tipe: String(input.tipe || ''),
      nominal: Math.round(num(input.nominal)), buku: String(input.buku || ''),
      kategori: String(input.kategori || ''), kantong: String(input.kantong || ''),
      kantong_tujuan: String(input.kantong_tujuan || ''),
      keterangan: String(input.keterangan || '').trim().slice(0, 200),
      reimburse: bool(input.reimburse),
      // status terbayar hanya diubah lewat aksi tx.reimburse, tidak bisa dari form biasa
      terbayar: existing ? String(existing.terbayar || '') : '',
      tx_balik: existing ? String(existing.tx_balik || '') : '',
      saldo_khusus: ''   // ditentukan di sini dari kantongnya, tidak pernah dari input
    };
    if (!t.id || t.id.length > 64) throw err('ID transaksi tidak valid');
    if (TIPE_TX.indexOf(t.tipe) < 0) throw err('Tipe transaksi tidak valid');
    if (!(t.nominal > 0) || t.nominal > 1e12) throw err('Nominal harus lebih dari 0');
    if (!isDate(t.tanggal)) throw err('Tanggal tidak valid');
    var kan = byId(db.Kantong), kat = byId(db.Kategori);
    var src = kan[t.kantong];
    if (!src) throw err('Pilih kantong');
    var keep = function (field) { return existing && existing[field] === t[field]; };
    if (!bool(src.aktif) && !keep('kantong')) throw err('Kantong "' + src.nama + '" nonaktif');
    if (!canWrite(db, user, src.buku)) throw err('Kamu tidak bisa memakai kantong "' + src.nama + '"');
    if (t.tipe === 'Transfer') {
      var dst = kan[t.kantong_tujuan];
      if (!dst) throw err('Pilih kantong tujuan');
      if (dst.id === src.id) throw err('Kantong asal dan tujuan sama');
      if (!bool(dst.aktif) && !keep('kantong_tujuan')) throw err('Kantong tujuan nonaktif');
      t.buku = src.buku; t.kategori = ''; t.reimburse = false; t.terbayar = ''; t.tx_balik = '';
      if (existing && existing.tipe === 'Transfer' && keep('kantong') && keep('kantong_tujuan')) {
        t.saldo_khusus = String(existing.saldo_khusus || ''); t.kategori = t.saldo_khusus ? String(existing.kategori || '') : '';
      } else if (isSaldoKhusus(dst) && !isSaldoKhusus(src)) { t.saldo_khusus = dst.id; t.kategori = dst.saldo_kategori; }
      // deposit: hanya kalau diminta (input.deposit) atau memang sudah deposit
      var arahD = arahTransfer(db, t), exD = isDeposit(existing) && existing.tipe === 'Transfer' && arahTransfer(db, existing) === arahD ? existing : null;
      if (arahD && (input.deposit === undefined ? exD : bool(input.deposit))) {
        var kd = kat[String(input.kategori || (exD || {}).kategori || '')], sal = arahD === 'ganti' ? src : dst;
        if (!kd || kd.tipe !== 'Pengeluaran') throw err('Pilih kategori deposit');
        if (scopeOf(kd).indexOf(sal.buku) < 0) throw err('Kategori "' + kd.nama + '" tidak tersedia di ' + (byId(db.Buku)[sal.buku] || {}).nama);
        t.tx_balik = exD && exD[arahD === 'ganti' ? 'kantong' : 'kantong_tujuan'] === sal.id ? exD.tx_balik : DEPOSIT + (isSaldoKhusus(sal) ? ':' + sal.id : '');
        if (isSaldoKhusus(sal) && depositSaldo(t) && indukDari(kat, kd.id) !== sal.saldo_kategori) throw err(sal.nama + ' hanya untuk kategori ' + ((kat[sal.saldo_kategori] || {}).nama || ''));
        t.kategori = kd.id; t.saldo_khusus = '';
      } else if (!t.saldo_khusus && input.kategori) {
        // transfer lain: kategori hanya penanda, tidak pernah dihitung. Yang tidak cocok dibuang supaya kiriman versi lama tetap masuk.
        var kl = kat[String(input.kategori)];
        if (kl && kl.tipe === 'Pengeluaran' && ((bool(kl.aktif) && scopeOf(kl).some(function (b) { return b === src.buku || b === dst.buku; })) || (existing && existing.kategori === kl.id))) t.kategori = kl.id;
      }
    } else {
      t.kantong_tujuan = '';
      if (!byId(db.Buku)[t.buku]) throw err('Buku tidak valid');
      var k = kat[t.kategori];
      if (!k) throw err('Pilih kategori');
      if (k.tipe !== t.tipe) throw err('Kategori tidak cocok dengan tipe transaksi');
      if (!bool(k.aktif) && !keep('kategori')) throw err('Kategori "' + k.nama + '" nonaktif');
      if (scopeOf(k).indexOf(t.buku) < 0 && !keep('kategori')) throw err('Kategori "' + k.nama + '" tidak tersedia di buku ini');
      if (t.tipe === 'Pemasukan') { t.reimburse = false; t.terbayar = ''; t.tx_balik = ''; }
      else {
        // tanda ditolak lepas kalau diajukan lagi atau dipindah ke dompet lain
        if (String(t.tx_balik).indexOf(TOLAK) === 0 && (t.reimburse || t.buku !== existing.buku)) t.tx_balik = '';
        var lama = existing && existing.tipe === 'Pengeluaran' ? String(existing.saldo_khusus || '') : '';
        // tanda deposit dilepas dulu, lalu dibagi ulang (bagiDeposit) sesuai isi terbarunya
        if (isDeposit(t)) { if (lama && lama === depositSaldo(t)) lama = ''; t.terbayar = ''; t.tx_balik = ''; }
        var gantiSaldo = lama && lama !== existing.kantong;   // talangan / reimburse yang diganti dari saldo khusus
        if (existing && existing.tipe === 'Pengeluaran' && keep('kantong')) t.saldo_khusus = lama;
        else if (isSaldoKhusus(src)) t.saldo_khusus = src.id;
        else if (gantiSaldo) t.saldo_khusus = lama;
        if (isSaldoKhusus(src) && t.buku !== src.buku && !(keep('kantong') && keep('buku'))) {
          throw err(src.nama + ' hanya untuk belanja ' + (byId(db.Buku)[src.buku] || {}).nama);
        }
      }
    }
    if (!canWrite(db, user, t.buku)) throw err('Kamu hanya bisa melihat buku ini');
    return t;
  }

  // ---------- utang antar buku (Rumah Tangga <-> pribadi) ----------
  // Jumlah positif = buku bersama masih berutang ke pemilik buku pribadi.
  //  + pengeluaran buku bersama yang dibayar pakai kantong pribadi
  //  - transfer dari kantong buku bersama ke kantong pribadi (penggantian)
  // Topup (transfer pribadi -> bersama) sengaja tidak dihitung: itu alokasi dana, bukan utang.
  function computeUtang(db) {
    var txmapU = byId(db.Transaksi);
    var kmap = byId(db.Kantong), bmap = byId(db.Buku), acc = {};
    function key(b, p) { return b + '|' + p; }
    function add(b, p, n) { var k = key(b, p); acc[k] = (acc[k] || 0) + n; }
    function pribadi(kid) { var k = kmap[kid]; var b = k ? bmap[k.buku] : null; return b && b.tipe === 'Pribadi' ? b : null; }
    function bersama(kid) { var k = kmap[kid]; var b = k ? bmap[k.buku] : null; return b && b.tipe === 'Bersama' ? b : null; }
    liveTx(db).forEach(function (t) {
      if (isDeposit(t)) return;   // punya hitungan sendiri (computeDeposit)
      var n = num(t.nominal), tb = bmap[t.buku];
      if (t.tipe === 'Pengeluaran' && tb && tb.tipe === 'Bersama' && (!bool(t.reimburse) || reimburseLunasTalangan(t, txmapU))) {
        var p = pribadi(t.kantong); if (p) add(tb.id, p.id, n);
      } else if (t.tipe === 'Pemasukan' && tb && tb.tipe === 'Bersama' && t.sumber !== 'auto') {
        var p2 = pribadi(t.kantong); if (p2) add(tb.id, p2.id, -n);
      } else if (t.tipe === 'Transfer') {
        // penggantian reimburse dari kantong bersama (rb-...) tidak mengurangi utang: pengeluarannya juga tidak dihitung di sini
        if (String(t.id).indexOf('rb-') === 0) return;
        var from = bersama(t.kantong), to = pribadi(t.kantong_tujuan);
        if (from && to) add(from.id, to.id, -n);
      }
    });
    return Object.keys(acc).filter(function (k) { return acc[k] !== 0; }).map(function (k) {
      var p = k.split('|');
      return { dari: p[0], ke: p[1], jumlah: acc[k] };
    });
  }

  // reimburse yang ditutup lewat halaman Talangan (transfer 'ln-' atau titipan) ikut hitungan utang; yang lewat 'rb-' tidak
  // (juga yang dipasangkan ke transfer biasa yang sudah ada)
  function reimburseLunasTalangan(t, txmap) {
    if (!t.terbayar) return false;
    if (t.tx_balik === TITIPAN) return true;
    var l = txmap[t.tx_balik];
    return !!(l && !l.dihapus && l.tipe === 'Transfer' && String(l.id).indexOf('rb-') !== 0);
  }
  // ditutup dari uang yang sudah dipegang (titipan / dipasangkan ke transfer lama), bukan lewat transfer pengganti baru
  function ditutupPegangan(t, txmap) { return !!t.terbayar && (t.tx_balik === TITIPAN || (reimburseLunasTalangan(t, txmap) && String(t.tx_balik).indexOf('ln-') !== 0)); }
  // keterangan transfer pengganti sesuai peruntukannya: "Pengganti Laundry, Sewa HP +2 lainnya"
  function namaPeruntukan(list, kmap) {
    var n = list.map(function (t) { return String(t.keterangan || '').trim() || (kmap[t.kategori] || {}).nama || 'pengeluaran'; });
    return n.slice(0, 2).join(', ').slice(0, 170) + (n.length > 2 ? ' +' + (n.length - 2) + ' lainnya' : '');
  }

  // ---------- talangan: belanja buku bersama yang dibayar pakai kantong pribadi ----------
  // Daftar per transaksi (bukan total), hanya yang belum ditandai lunas.
  function computeTalangan(db) {
    var kmap = byId(db.Kantong), bmap = byId(db.Buku), out = [];
    liveTx(db).forEach(function (t) {
      if (t.tipe !== 'Pengeluaran' || bool(t.reimburse) || t.terbayar) return;
      var tb = bmap[t.buku];
      if (!tb || tb.tipe !== 'Bersama') return;
      var k = kmap[t.kantong];
      if (!k) return;
      var pb = bmap[k.buku];
      if (!pb || pb.tipe !== 'Pribadi') return;
      out.push({ id: t.id, tanggal: String(t.tanggal), nominal: num(t.nominal),
        keterangan: String(t.keterangan || ''), kategori: String(t.kategori || ''),
        buku: tb.id, pemilik: pb.id, kantong: t.kantong, oleh: String(t.oleh || '') });
    });
    return out.sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : (a.tanggal > b.tanggal ? 1 : 0); });
  }

  // Semua reimburse yang belum dibayar, di buku mana pun dan bulan apa pun, supaya tidak ada yang terlewat dari layar.
  //  talangan = belanja buku bersama dari kantong pribadi (tampil di kartu Talangan). Selain itu yang mengganti pihak luar.
  function isTalanganReimburse(db, t) {
    var bmap = byId(db.Buku), tb = bmap[t.buku], pb = bmap[bukuOfKantong(db, t.kantong)];
    return !!(tb && pb && tb.tipe === 'Bersama' && pb.tipe === 'Pribadi');
  }
  function computeReimburse(db) {
    return liveTx(db).filter(function (t) { return t.tipe === 'Pengeluaran' && bool(t.reimburse) && !t.terbayar; })
      .sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : (a.tanggal > b.tanggal ? 1 : 0); }).map(function (t) {
      return { id: t.id, tanggal: String(t.tanggal), tipe: t.tipe, nominal: num(t.nominal), keterangan: String(t.keterangan || ''), kategori: String(t.kategori || ''),
        buku: t.buku, kantong: t.kantong, reimburse: true, terbayar: '', oleh: String(t.oleh || ''), talangan: isTalanganReimburse(db, t) };
    });
  }

  // Rincian per orang untuk halaman Talangan: [{ buku, pemilik, tunggu, pegang, baru }]
  //  tunggu = reimburse yang belum dibayar (dari kantong pribadi), pegang = uang bersama yang belum terpakai (yang terlama dipakai dulu),
  //  baru   = 5 terakhir yang ditutup pakai titipan. Total sisa pegang = -(utang - talangan yang belum ditandai), kalau positif.
  function computePegangan(db) {
    var kmap = byId(db.Kantong), bmap = byId(db.Buku), acc = {}, urut = [], live = liveTx(db), tmap = byId(live);
    function tipeBuku(kid, tipe) { var k = kmap[kid], b = k ? bmap[k.buku] : null; return b && b.tipe === tipe ? b.id : ''; }
    function slot(b, p) { var k = b + '|' + p; if (!acc[k]) { acc[k] = { buku: b, pemilik: p, tunggu: [], pegang: [], baru: [], pakai: 0 }; urut.push(k); } return acc[k]; }
    function ringkas(t) {
      return { id: t.id, tanggal: String(t.tanggal), nominal: num(t.nominal), keterangan: String(t.keterangan || ''), kategori: String(t.kategori || ''),
        kantong: t.kantong, reimburse: bool(t.reimburse), terbayar: String(t.terbayar || '') };
    }
    var terpasang = {};   // id transfer -> total belanja yang ditutupnya
    live.forEach(function (t) {
      var bb = bmap[t.buku];
      if (!bb || bb.tipe !== 'Bersama' || t.tipe === 'Transfer' || isDeposit(t)) return;
      var p = tipeBuku(t.kantong, 'Pribadi'); if (!p) return;
      if (t.tipe === 'Pemasukan') { if (t.sumber !== 'auto') slot(bb.id, p).pegang.push(Object.assign(ringkas(t), { tipe: t.tipe, kantong_tujuan: '', sisa: num(t.nominal) })); return; }
      if (bool(t.reimburse) && !t.terbayar) { slot(bb.id, p).tunggu.push(Object.assign(ringkas(t), { buku: bb.id, pemilik: p })); return; }
      if (!t.terbayar || (bool(t.reimburse) && !reimburseLunasTalangan(t, tmap))) return;
      var l = tmap[t.tx_balik];
      if (l && l.tipe === 'Transfer' && tipeBuku(l.kantong_tujuan, 'Pribadi') === p && l.buku === bb.id) terpasang[l.id] = (terpasang[l.id] || 0) + num(t.nominal);
      else slot(bb.id, p).pakai += num(t.nominal);
      if (ditutupPegangan(t, tmap)) slot(bb.id, p).baru.push(ringkas(t));
    });
    live.forEach(function (t) {
      if (t.tipe !== 'Transfer' || isDeposit(t) || String(t.id).indexOf('rb-') === 0) return;
      var b = tipeBuku(t.kantong, 'Bersama'), p = tipeBuku(t.kantong_tujuan, 'Pribadi'); if (!b || !p) return;
      var sisa = num(t.nominal) - (terpasang[t.id] || 0);
      if (sisa > 0) slot(b, p).pegang.push(Object.assign(ringkas(t), { tipe: t.tipe, kantong_tujuan: t.kantong_tujuan, sisa: sisa }));
      else if (sisa < 0) slot(b, p).pakai -= sisa;
    });
    return urut.map(function (k) {
      var g = acc[k];
      return { buku: g.buku, pemilik: g.pemilik, tunggu: g.tunggu, pegang: pakaiPegangan(g.pegang, g.pakai),
        baru: g.baru.sort(function (a, b) { return a.terbayar < b.terbayar ? 1 : (a.terbayar > b.terbayar ? -1 : 0); }).slice(0, 5) };
    }).filter(function (g) { return g.tunggu.length || g.pegang.length || g.baru.length; });
  }
  // kurangi uang yang dipegang sebesar n, mulai dari yang terlama
  function pakaiPegangan(list, n) {
    return list.slice().sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : (a.tanggal > b.tanggal ? 1 : 0); }).map(function (x) {
      var ambil = Math.min(n, x.sisa); n -= ambil; var y = clone(x); y.sisa = x.sisa - ambil; return y;
    }).filter(function (x) { return x.sisa > 0; });
  }

  // jumlah catatan per kantong: { id: n }. Hanya kantong tanpa catatan yang boleh dihapus permanen.
  function pakaiKantong(db) {
    var n = {}; db.Kantong.forEach(function (k) { n[k.id] = 0; });
    var tambah = function (id) { if (id in n) n[id]++; };
    liveTx(db).forEach(function (t) { tambah(t.kantong); if (t.kantong_tujuan !== t.kantong) tambah(t.kantong_tujuan); });
    ['KmTransaksi', 'BrangkasRiwayat'].forEach(function (x) { (db[x] || []).forEach(function (r) { if (!r.dihapus && !r.tx_dompet) tambah(r.dompet_kantong); }); });
    return n;
  }

  function ensureKategoriSetoran(store, db) {
    var semua = db.Buku.map(function (b) { return b.id; }).join(',');
    var perlu = [
      { id: KAT_SETORAN, nama: 'Setoran RT', tipe: 'Pengeluaran', urutan: 97 },
      { id: KAT_SETORAN_MASUK, nama: 'Setoran dari pribadi', tipe: 'Pemasukan', urutan: 98 }
    ];
    var kmap = byId(db.Kategori), dibuat = false;
    perlu.forEach(function (p) {
      if (kmap[p.id]) return;
      store.upsert('Kategori', { id: p.id, nama: p.nama, tipe: p.tipe, buku: semua,
        warna: '#A8B6D9', hitung: true, aktif: true, urutan: p.urutan });
      dibuat = true;
    });
    if (dibuat) db.Kategori = store.all('Kategori');
  }

  function ensureKategoriReimburse(store, db) {
    var ada = byId(db.Kategori)[KAT_REIMBURSE];
    if (ada) return ada;
    var kat = { id: KAT_REIMBURSE, nama: 'Reimburse masuk', tipe: 'Pemasukan',
      buku: db.Buku.map(function (b) { return b.id; }).join(','), warna: '#9CA3AF',
      hitung: false, aktif: true, urutan: 99 };
    store.upsert('Kategori', kat);
    db.Kategori = store.all('Kategori');
    return kat;
  }
  function clone(o) { var c = {}; Object.keys(o).forEach(function (k) { c[k] = o[k]; }); return c; }
  function softDelete(store, t, nowIso) { var d = clone(t); d.dihapus = nowIso; d.diubah = nowIso; store.upsert('Transaksi', d); }

  // ---------- to-do rumah tangga ----------
  // pemilik: id user ('riki', 'istri', ...) atau 'bersama'.
  // Tulis = pemilik sendiri atau bersama; to-do (tanpa tanggal) juga boleh oleh pembuatnya, mis. yang dititipkan ke pasangan.
  // Semua orang bisa lihat semua.
  function canWriteTodo(user, t) {
    if (!user || !t) return false;
    if (t.pemilik === TODO_BERSAMA || t.pemilik === user.id) return true;
    return t.oleh === user.id && !t.tanggal && todoTipe(t) === 'todo';
  }
  function todoPemilikNama(db, pemilik) {
    if (pemilik === TODO_BERSAMA) return 'Bersama';
    var u = byId(db.Users || [])[pemilik];
    return u ? u.nama : pemilik;
  }
  function todoTipe(t) { var x = String((t && t.tipe) || 'todo'); return TODO_TIPE.indexOf(x) >= 0 ? x : 'todo'; }
  function cleanTodo(input, db, user, existing) {
    var tipe = String(input.tipe || (existing ? todoTipe(existing) : 'todo'));
    if (TODO_TIPE.indexOf(tipe) < 0) throw err('Tipe tidak dikenal');
    var t = {
      id: String(input.id || ''),
      tipe: tipe,
      isi: String(input.isi || '').replace(/\r\n?/g, '\n').trim().slice(0, 2000),
      judul: String(input.judul || '').replace(/\s+/g, ' ').trim().slice(0, 120),
      pemilik: String(input.pemilik || (existing ? existing.pemilik : (tipe === 'evaluasi' ? TODO_BERSAMA : user.id))),
      tanggal: String(input.tanggal || ''),
      jam: String(input.jam || ''),
      durasi: (input.durasi === undefined || input.durasi === null || input.durasi === '')
        ? (existing && num(existing.durasi) ? num(existing.durasi) : TODO_DURASI) : Math.round(num(input.durasi)),
      // masuk Google Calendar atau hanya di app. Bawaan: ya (baris lama tanpa kolom ini = ya)
      ke_gcal: input.ke_gcal === undefined ? (existing ? todoKeGcal(existing) : true) : todoKeGcal(input)
    };
    if (!t.id || t.id.length > 64) throw err('ID to-do tidak valid');
    if (tipe === 'catatan') {
      // catatan: cukup isi; judul = baris pertama. Tidak pernah punya waktu, jadi tidak pernah masuk kalender.
      if (!t.judul) t.judul = t.isi.split('\n')[0].replace(/\s+/g, ' ').trim().slice(0, 120);
      t.tanggal = ''; t.jam = '';
    }
    if (tipe === 'evaluasi' && !t.judul) t.judul = EVALUASI_JUDUL;
    if (!t.judul) throw err(tipe === 'catatan' ? 'Tulis dulu catatannya' : 'Tulis dulu to-do-nya');
    if (t.pemilik !== TODO_BERSAMA && !byId(db.Users || [])[t.pemilik]) throw err('Pilih untuk siapa to-do ini');
    if (tipe === 'evaluasi' && !t.tanggal) throw err('Evaluasi butuh tanggal');
    if (t.tanggal && !isDate(t.tanggal)) throw err('Tanggal tidak valid');
    // to-do boleh punya jam saja (opsional, tanpa tanggal): penanda jam, tidak masuk kalender. Selain to-do: tanpa tanggal = tanpa jam
    if (!t.tanggal && tipe !== 'todo') t.jam = '';
    if (t.jam && !isTime(t.jam)) throw err('Jam tidak valid');
    if (!(t.durasi >= 5 && t.durasi <= 1440)) throw err('Durasi 5 menit sampai 24 jam');
    return t;
  }
  // Kartu pengingat evaluasi: agenda evaluasi terdekat yang belum selesai, kalau sekarang sudah masuk
  // jendela EVALUASI_PENGINGAT_JAM sebelum mulai dan acaranya belum lewat. nowLocal: 'YYYY-MM-DDTHH:MM' (waktu lokal).
  function evaluasiPengingat(todos, nowLocal) {
    var best = null;
    (todos || []).forEach(function (t) {
      if (t.dihapus || bool(t.selesai) || todoTipe(t) !== 'evaluasi' || !t.tanggal) return;
      var mulai = t.tanggal + 'T' + (t.jam || '00:00');
      var akhir = t.jam ? addMinutes(t.tanggal, t.jam, num(t.durasi) || TODO_DURASI) : addDays(t.tanggal, 1) + 'T00:00';
      var buka = addMinutes(t.tanggal, t.jam || '00:00', -EVALUASI_PENGINGAT_JAM * 60);
      if (nowLocal < buka || nowLocal >= akhir) return;
      if (!best || mulai < best.mulai) best = { todo: t, mulai: mulai, akhir: akhir, menit: menitAntara(nowLocal, mulai) };
    });
    return best;
  }
  function menitAntara(a, b) {   // b - a dalam menit, keduanya 'YYYY-MM-DDTHH:MM'
    var pa = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10), +a.slice(11, 13), +a.slice(14, 16));
    var pb = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10), +b.slice(11, 13), +b.slice(14, 16));
    return Math.round((pb - pa) / 60000);
  }
  // jam akhir event: 'YYYY-MM-DDTHH:MM' + menit, aman lewat tengah malam
  function addMinutes(tanggal, jam, menit) {
    var p = tanggal.split('-'), h = jam.split(':');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], +h[0], +h[1] + menit));
    return d.toISOString().slice(0, 16);
  }
  // Rincian event kalender dari satu to-do. Adapter kalender tinggal memakainya, tidak perlu tahu aturan.
  function todoEventSpec(t, db) {
    var users = db.Users || [], idx = -1, nama = 'Bersama';
    for (var i = 0; i < users.length; i++) if (users[i].id === t.pemilik) { idx = i; nama = users[i].nama; }
    var huruf = t.pemilik === TODO_BERSAMA ? 'B' : String(nama || t.pemilik).charAt(0).toUpperCase();
    var selesai = bool(t.selesai);
    var spec = {
      judul: '[' + huruf + '] ' + (selesai ? '\u2713 ' : '') + t.judul,
      tanggal: t.tanggal, jam: t.jam, durasi: num(t.durasi) || TODO_DURASI, seharian: !t.jam,
      pemilik: t.pemilik, pemilikNama: nama, warna: t.pemilik === TODO_BERSAMA ? 'bersama' : idx, selesai: selesai,
      deskripsi: (todoTipe(t) === 'evaluasi' ? 'Evaluasi bulanan berdua. Buka Beranda untuk lihat kesepakatan yang berlaku.' : 'To-do ' + nama + ' dari Family App.') +
        (selesai ? ' Sudah selesai.' : '') + '\nkantong-todo:' + t.id
    };
    if (!spec.seharian) { spec.mulai = t.tanggal + 'T' + t.jam; spec.akhir = addMinutes(t.tanggal, t.jam, spec.durasi); }
    return spec;
  }
  function todoKeGcal(t) { return !(t.ke_gcal === false || t.ke_gcal === 'false' || t.ke_gcal === 'FALSE' || t.ke_gcal === 0); }
  function todoPerluEvent(t) {
    if (t.dihapus || !t.tanggal || todoTipe(t) === 'catatan' || !todoKeGcal(t)) return false;
    if (bool(t.selesai) && TODO_SELESAI_EVENT === 'hapus') return false;
    return true;
  }
  // Keputusan #5 brief integrasi: hanya to-do mendatang yang dikirim massal ke kalender.
  function todoSudahLewat(t, today) { return !!t.tanggal && String(t.tanggal).slice(0, 10) < today; }
  function todoSyncMassal(t, today) {
    return todoPerluEvent(t) && !t._pending && t.gcal_status === 'gagal' && !bool(t.selesai) && !todoSudahLewat(t, today);
  }
  // to-do lewat yang tak pernah terkirim karena kalender belum disiapkan: tampil netral, bukan error
  function todoTidakDikirimLewat(t, today) {
    return todoSudahLewat(t, today) && t.gcal_status === 'gagal' && /belum disiapkan/i.test(t.gcal_error || '');
  }
  // Samakan Google Calendar dengan isi to-do. Tidak pernah melempar error:
  // kegagalan dicatat di gcal_status supaya to-do tetap tersimpan dan bisa "Coba lagi".
  // store.calendar: { upsert(eventId, spec, todo) -> eventId, remove(eventId, todo) } (opsional).
  // Argumen ketiga/kedua (todo) hanya dipakai adapter yang bekerja asinkron (Supabase) untuk menulis hasil belakangan.
  function syncTodoCalendar(store, db, t) {
    var cal = store.calendar, mau = todoPerluEvent(t);
    try {
      if (!cal) {
        if (mau || t.gcal_event_id) throw new Error('Kalender belum disiapkan');
        t.gcal_status = ''; t.gcal_error = '';
      } else if (mau) {
        t.gcal_event_id = String(cal.upsert(String(t.gcal_event_id || ''), todoEventSpec(t, db), t) || '');
        if (!t.gcal_event_id) throw new Error('Kalender tidak mengembalikan id event');
        t.gcal_status = 'ok'; t.gcal_error = '';
      } else {
        if (t.gcal_event_id) cal.remove(String(t.gcal_event_id), t);
        t.gcal_event_id = ''; t.gcal_status = ''; t.gcal_error = '';
      }
    } catch (e) {
      t.gcal_status = 'gagal';
      t.gcal_error = String(e && e.message ? e.message : e).slice(0, 200);
    }
    return t;
  }
  function todoEventSama(a, b) {
    return !!a && !!b && a.judul === b.judul && todoTipe(a) === todoTipe(b) && a.pemilik === b.pemilik && a.tanggal === b.tanggal &&
      a.jam === b.jam && num(a.durasi) === num(b.durasi) && bool(a.selesai) === bool(b.selesai) && !a.dihapus === !b.dihapus &&
      todoKeGcal(a) === todoKeGcal(b);
  }
  function liveTodo(db, today) {
    var batas = addDays(today, -TODO_SIMPAN_SELESAI_HARI);
    return (db.Todo || []).filter(function (t) {
      if (t.dihapus) return false;
      if (bool(t.selesai) && String(t.diubah || t.dibuat || '').slice(0, 10) < batas) return false;
      return true;
    });
  }
  function todoAksi(store, db, user, action, payload, nowIso) {
    var today = nowIso.slice(0, 10);
    if (action === 'todo.list') return { todos: liveTodo(db, today) };
    var ex = byId(db.Todo || [])[String(payload.id || '')];
    if (action === 'todo.save') {
      if (ex && ex.dihapus) throw err('To-do sudah dihapus');
      if (ex && !canWriteTodo(user, ex)) throw err('To-do ini milik ' + todoPemilikNama(db, ex.pemilik) + '. Kamu hanya bisa melihat.');
      var t = cleanTodo(payload, db, user, ex);
      t.selesai = ex && t.tipe !== 'catatan' ? bool(ex.selesai) : false;
      t.selesai_oleh = t.selesai ? String(ex.selesai_oleh || '') : '';
      t.gcal_event_id = ex ? String(ex.gcal_event_id || '') : '';
      t.gcal_status = ex ? String(ex.gcal_status || '') : ''; t.gcal_error = ex ? String(ex.gcal_error || '') : '';
      t.oleh = ex ? ex.oleh : user.id; t.dibuat = ex ? ex.dibuat : nowIso; t.diubah = nowIso; t.dihapus = '';
      // kalender hanya disentuh kalau ada yang berubah atau sync sebelumnya gagal: hemat kuota, idempoten saat request diulang
      if (!ex || !todoEventSama(ex, t) || t.gcal_status === 'gagal' || (todoPerluEvent(t) && !t.gcal_event_id)) syncTodoCalendar(store, db, t);
      store.upsert('Todo', t);
      return { todo: t };
    }
    if (action === 'todo.done') {
      if (!ex || ex.dihapus) throw err('To-do tidak ditemukan');
      if (todoTipe(ex) === 'catatan') throw err('Catatan tidak bisa dicentang');
      if (!canWriteTodo(user, ex)) throw err('To-do ini milik ' + todoPemilikNama(db, ex.pemilik) + '. Kamu hanya bisa melihat.');
      var d = clone(ex), selesai = bool(payload.selesai);
      d.selesai = selesai; d.selesai_oleh = selesai ? user.id : ''; d.diubah = nowIso;
      if (bool(ex.selesai) !== selesai || d.gcal_status === 'gagal') syncTodoCalendar(store, db, d);
      store.upsert('Todo', d);
      return { todo: d };
    }
    if (action === 'todo.delete') {
      if (!ex || ex.dihapus) return { id: String(payload.id || '') };   // idempoten
      if (!canWriteTodo(user, ex)) throw err('To-do ini milik ' + todoPemilikNama(db, ex.pemilik) + '. Kamu hanya bisa melihat.');
      var h = clone(ex); h.dihapus = nowIso; h.diubah = nowIso;
      syncTodoCalendar(store, db, h);
      store.upsert('Todo', h);
      return { id: h.id };
    }
    if (action === 'todo.sync') {
      if (!ex) throw err('To-do tidak ditemukan');
      if (!canWriteTodo(user, ex)) throw err('To-do ini milik ' + todoPemilikNama(db, ex.pemilik) + '. Kamu hanya bisa melihat.');
      var s = clone(ex); s.diubah = nowIso;
      syncTodoCalendar(store, db, s);
      store.upsert('Todo', s);
      return { todo: s };
    }
    throw err('Aksi tidak dikenal: ' + action);
  }

  // ---------- komitmen: baca & cari (Fase 4a) ----------
  // Pasal = map (nomor & judul tetap), Versi = isi pada satu waktu. Yang tampil = versi berlaku (atau usulan untuk pasal baru).
  // isi_ayat: JSON array teks ayat, atau objek {pembuka, ayat} untuk pasal yang punya kalimat tanpa nomor (mis. teks akta pranikah)
  function isiObjek(v) {
    if (v && typeof v === 'object' && Object.prototype.toString.call(v) !== '[object Array]') return v;
    var s = String(v == null ? '' : v).trim();
    if (s.charAt(0) !== '{') return null;
    try { var o = JSON.parse(s); return o && typeof o === 'object' ? o : null; } catch (e) { return null; }
  }
  function pembukaDari(v) { var o = isiObjek(v); return o ? String(o.pembuka == null ? '' : o.pembuka) : ''; }
  function ayatDari(v) {
    var obj = isiObjek(v);
    if (obj) v = obj.ayat || [];
    if (Object.prototype.toString.call(v) === '[object Array]') return v.map(function (x) { return String(x == null ? '' : x); });
    var s = String(v == null ? '' : v).trim();
    if (!s) return [];
    try { var a = JSON.parse(s); if (Object.prototype.toString.call(a) === '[object Array]') return a.map(function (x) { return String(x == null ? '' : x); }); }
    catch (e) { /* teks biasa: satu ayat */ }
    return [s];
  }
  function listDari(s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
  // kotak TTD milik user: kotak pertama ('riki') untuk master rumah tangga, kotak kedua ('febie') untuk pasangannya.
  // Nama kotak tetap 'riki'/'febie' karena jadi nama kolom (ttd_riki, ttd_febie) (claude/komitmen-brief.md §17).
  function slotTtd(user) {
    if (!user) return 'febie';
    if (user.peran) return user.peran === 'master' ? 'riki' : 'febie';
    return user.id === 'riki' || user.buku === 'riki' ? 'riki' : 'febie';   // data lama / mode demo tanpa peran
  }
  function kelompok(list, key) {
    var m = {};
    (list || []).forEach(function (r) { var k = String(r[key] || ''); (m[k] = m[k] || []).push(r); });
    return m;
  }
  function terakhir(list, fn) { var out = null; list.forEach(function (r) { if (fn(r)) out = r; }); return out; }
  function normCari(s) {
    s = String(s == null ? '' : s).toLowerCase();
    if (s.normalize) s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    return s.replace(/\s+/g, ' ').trim();
  }
  function cocokToken(teks, tok) {
    if (/^\d+$/.test(tok)) return new RegExp('(^|[^0-9])' + tok + '([^0-9]|$)').test(teks);   // "3" tidak cocok dengan "13"
    return teks.indexOf(tok) >= 0;
  }
  function kataUtuh(teks, kata) {
    var i = teks.indexOf(kata);
    while (i >= 0) {
      var a = i === 0 ? ' ' : teks.charAt(i - 1), b = teks.charAt(i + kata.length) || ' ';
      if (!/[a-z0-9]/.test(a) && !/[a-z0-9]/.test(b)) return true;
      i = teks.indexOf(kata, i + 1);
    }
    return false;
  }

  function komitmenView(db, user) {
    var versiBy = kelompok(db.KomitmenVersi, 'pasal_id'), ketBy = kelompok(db.KomitmenKeterangan, 'pasal_id');
    var sah = byId(db.Pengesahan || []), dipakai = {};
    var bab = sortBy((db.KomitmenBab || []).filter(function (b) { return !b.dihapus; }), 'urutan').map(function (b) {
      return { id: b.id, nomor: String(b.nomor || ''), judul: String(b.judul || ''), urutan: num(b.urutan) };
    });
    var pasal = (db.KomitmenPasal || []).filter(function (p) { return !p.dihapus; }).map(function (p) {
      var vs = (versiBy[p.id] || []).slice().sort(function (a, b) { return num(a.versi) - num(b.versi); });
      var sahV = function (v) { return v.status === 'berlaku' || v.status === 'digantikan'; };
      var cur = byId(vs)[p.versi_berlaku_id] || terakhir(vs, function (v) { return v.status === 'berlaku'; });
      if (!cur && p.status === 'usulan') cur = terakhir(vs, function (v) { return v.status === 'usulan'; }) || terakhir(vs, function (v) { return v.status === 'ditunda'; });
      var isi = cur && cur.jenis === 'cabut' ? terakhir(vs, function (v) { return v.jenis !== 'cabut' && sahV(v); }) : cur;
      var cabut = p.status === 'dicabut' ? terakhir(vs, function (v) { return v.jenis === 'cabut' && v.status === 'berlaku'; }) : null;
      var kets = ketBy[p.id] || [];
      var ket = kets.filter(function (k) { return k.status === 'berlaku' && k.jenis !== 'cabut'; })
        .sort(function (a, b) { return String(a.berlaku_sejak).localeCompare(String(b.berlaku_sejak)); })
        .map(function (k) {
          if (k.pengesahan_id) dipakai[k.pengesahan_id] = 1;
          return { id: k.id, isi: String(k.isi || ''), berlaku_sejak: String(k.berlaku_sejak || ''), pengesahan_id: String(k.pengesahan_id || ''),
            dibuat_oleh: String(k.dibuat_oleh || ''), dibuat_at: String(k.dibuat_at || '') };
        });
      var pid = cur ? String(cur.pengesahan_id || '') : '';
      if (pid && cur.status === 'berlaku') dipakai[pid] = 1;
      return {
        id: p.id, nomor: num(p.nomor), bab_id: String(p.bab_id || ''), tipe: p.tipe === 'definisi' ? 'definisi' : 'kesepakatan',
        judul: String(p.judul || ''), kata_kunci: listDari(p.kata_kunci), sumber_asal: p.sumber_asal === 'pranikah' ? 'pranikah' : 'app',
        rujukan_asli: String(p.rujukan_asli || ''), terkunci: bool(p.terkunci), status: String(p.status || 'usulan'),
        versi: isi ? num(isi.versi) : 0, ayat: isi ? ayatDari(isi.isi_ayat) : [], pembuka: isi ? pembukaDari(isi.isi_ayat) : '', sumber: isi ? String(isi.sumber || '') : '',
        berlaku_sejak: cur && cur.status === 'berlaku' ? String(cur.berlaku_sejak || '') : '',
        pengesahan_id: cur && cur.status === 'berlaku' ? pid : '',
        dicabut: cabut ? { tanggal: String(cabut.berlaku_sejak || ''), alasan: String(cabut.alasan || ''), oleh: String(cabut.dibuat_oleh || ''), id: String(cabut.id || '') } : null,
        keterangan: ket,
        ada_usulan: vs.some(function (v) { return v.status === 'usulan'; }) || kets.some(function (k) { return k.status === 'usulan'; }),
        // lembar yang sedang menunggu TTD untuk pasal ini, dan usulan yang ditunda ("Diskusikan dulu")
        lembar_usulan: vs.concat(kets).filter(function (r) { return r.status === 'usulan' && r.pengesahan_id; }).map(function (r) { return String(r.pengesahan_id); })
          .filter(function (id, i, a) { return a.indexOf(id) === i; }),
        ditunda: vs.filter(function (v) { return v.status === 'ditunda'; }).map(function (v) { return { id: v.id, jenis: v.jenis, alasan: String(v.alasan || '') }; })
          .concat(kets.filter(function (k) { return k.status === 'ditunda'; }).map(function (k) { return { id: k.id, jenis: 'keterangan', alasan: String(k.isi || '') }; }))
      };
    }).sort(function (a, b) { return a.nomor - b.nomor; });
    // "Lihat juga": pasal lain yang memakai istilah sebuah definisi
    pasal.forEach(function (d) {
      d.lihat_juga = [];
      var istilah = normCari(d.judul);
      if (d.tipe !== 'definisi' || !istilah) return;
      var alias = [normCari(d.judul.replace(/\([^)]*\)/g, ' '))];
      var kurung = /\(([^)]+)\)/.exec(d.judul); if (kurung) alias.push(normCari(kurung[1]));
      pasal.forEach(function (p) {
        if (p.id === d.id || p.status === 'dicabut') return;
        var teks = normCari((p.pembuka || '') + ' ' + p.ayat.join(' ') + ' ' + p.keterangan.map(function (k) { return k.isi; }).join(' '));
        if (kataUtuh(teks, istilah) || alias.some(function (a) { return a && kataUtuh(teks, a); })) d.lihat_juga.push(p.nomor);
      });
    });
    // "Bahasan terkait": definisi yang dipakai di sebuah bahasan, bahasan yang memakai sebuah definisi, dan kata kunci yang sama
    pasal.forEach(function (p) { p.terkait = []; });
    var aktif = pasal.filter(function (p) { return p.status !== 'dicabut'; });
    function kaitkan(a, b) { if (a.id !== b.id && a.terkait.indexOf(b.nomor) < 0) a.terkait.push(b.nomor); }
    aktif.forEach(function (d) {
      (d.lihat_juga || []).forEach(function (n) { var t = aktif.filter(function (x) { return x.nomor === n; })[0]; if (t) { kaitkan(d, t); kaitkan(t, d); } });
      var kk = d.kata_kunci.map(normCari).filter(Boolean);
      if (!kk.length) return;
      aktif.forEach(function (x) { if (x.id !== d.id && x.kata_kunci.some(function (k) { return kk.indexOf(normCari(k)) >= 0; })) { kaitkan(d, x); kaitkan(x, d); } });
    });
    pasal.forEach(function (p) { p.terkait.sort(function (a, b) { return a - b; }); });
    var slot = slotTtd(user);
    var lembar = {};
    Object.keys(dipakai).forEach(function (id) {
      var s = sah[id]; if (!s) return;
      lembar[id] = { id: s.id, judul: String(s.judul || ''), jenis: String(s.jenis || ''), status: String(s.status || ''),
        ttd_riki: String(s.ttd_riki || ''), ttd_riki_at: String(s.ttd_riki_at || ''),
        ttd_febie: String(s.ttd_febie || ''), ttd_febie_at: String(s.ttd_febie_at || '') };
    });
    // Pengesahan sekaligus: lembar 'sesi' yang menunggu TTD. Lembar model lama (per pasal) tidak dipakai lagi: isinya kembali jadi usulan biasa.
    var menunggu = (db.Pengesahan || []).filter(function (s) { return s.status === 'menunggu' && s.jenis === 'sesi'; })
      .map(function (s) { return lembarView(db, s, user); }).filter(function (l) { return l.items.length; })
      .sort(function (a, b) { return String(a.dibuat_at).localeCompare(String(b.dibuat_at)); });
    var sesiAda = {}; menunggu.forEach(function (l) { sesiAda[l.id] = 1; });
    var usulan = usulanItems(db).map(function (it) { it.sesi_id = sesiAda[it.pengesahan_id] ? it.pengesahan_id : ''; return it; });
    return {
      bab: bab, pasal: pasal, pengesahan: lembar, menunggu: menunggu, usulan: usulan, slot_saya: slot,
      berlaku: pasal.filter(function (p) { return p.status === 'berlaku'; }).length,
      menunggu_ttd: menunggu.filter(function (l) { return !l['ttd_' + slot]; }).length
    };
  }

  // Cari di daftar pasal hasil komitmenView. Urutan: nomor (0) → judul (1) → kata kunci/rujukan (2) → isi/keterangan (3).
  // Hasil: [{ pasal, tingkat, lokasi: [{ di: 'nomor'|'judul'|'kata_kunci'|'rujukan'|'ayat'|'keterangan', idx }] }]
  function nomorDariKueri(q) {
    var m = /^(?:pasal|psl|ps)?\.?\s*(\d{1,4})$/.exec(normCari(q));
    return m ? Number(m[1]) : 0;
  }
  function cariKomitmen(pasal, q) {
    var nq = normCari(q);
    if (!nq) return [];
    var nomor = nomorDariKueri(q), toks = nq.split(' '), out = [];
    var TINGKAT = { judul: 1, kata_kunci: 2, rujukan: 2, pembuka: 3, ayat: 3, keterangan: 3 };
    (pasal || []).forEach(function (p) {
      var f = [['judul', -1, p.judul], ['kata_kunci', -1, (p.kata_kunci || []).join(', ')], ['rujukan', -1, p.rujukan_asli]];
      if (p.pembuka) f.push(['pembuka', -1, p.pembuka]);
      (p.ayat || []).forEach(function (a, i) { f.push(['ayat', i, a]); });
      (p.keterangan || []).forEach(function (k, i) { f.push(['keterangan', i, k.isi]); });
      var lokasi = [], semua = '';
      f.forEach(function (x) {
        var n = normCari(x[2]); semua += ' | ' + n;
        if (n && (n.indexOf(nq) >= 0 || toks.some(function (t) { return cocokToken(n, t); }))) lokasi.push({ di: x[0], idx: x[1], frasa: n.indexOf(nq) >= 0 });
      });
      var tingkat = 9;
      if (nomor && p.nomor === nomor) { tingkat = 0; lokasi.unshift({ di: 'nomor', idx: -1, frasa: true }); }
      else if (toks.every(function (t) { return cocokToken(semua, t); })) {
        lokasi.sort(function (a, b) { return (b.frasa - a.frasa) || (TINGKAT[a.di] - TINGKAT[b.di]); });
        lokasi.forEach(function (l) { tingkat = Math.min(tingkat, TINGKAT[l.di]); });
      }
      if (tingkat < 9) out.push({ pasal: p, tingkat: tingkat, frasa: lokasi.some(function (l) { return l.frasa; }), lokasi: lokasi });
    });
    return out.sort(function (a, b) { return (a.tingkat - b.tingkat) || (b.frasa - a.frasa) || (a.pasal.nomor - b.pasal.nomor); });
  }

  function komitmenAksi(store, db, user, action, payload, nowIso) {
    if (action === 'komitmen.list') return komitmenView(db, user);
    if (action === 'komitmen.history') {
      var id = String(payload.pasal_id || '');
      var p = byId(db.KomitmenPasal || [])[id];
      if (!p || p.dihapus) throw err('Pasal tidak ditemukan');
      var sah = byId(db.Pengesahan || []);
      var item = (db.KomitmenVersi || []).filter(function (v) { return v.pasal_id === id; }).map(function (v) {
        return { jenis_item: 'versi', id: v.id, versi: num(v.versi), jenis: v.jenis, status: v.status, ayat: ayatDari(v.isi_ayat), pembuka: pembukaDari(v.isi_ayat), alasan: String(v.alasan || ''),
          sumber: String(v.sumber || ''), berlaku_sejak: String(v.berlaku_sejak || ''), dibuat_at: String(v.dibuat_at || ''),
          pengesahan_id: String(v.pengesahan_id || ''), pengesahan_judul: sah[v.pengesahan_id] ? String(sah[v.pengesahan_id].judul || '') : '' };
      }).concat((db.KomitmenKeterangan || []).filter(function (k) { return k.pasal_id === id; }).map(function (k) {
        return { jenis_item: 'keterangan', id: k.id, jenis: k.jenis, status: k.status, isi: String(k.isi || ''), menggantikan_id: String(k.menggantikan_id || ''),
          berlaku_sejak: String(k.berlaku_sejak || ''), dibuat_at: String(k.dibuat_at || ''),
          pengesahan_id: String(k.pengesahan_id || ''), pengesahan_judul: sah[k.pengesahan_id] ? String(sah[k.pengesahan_id].judul || '') : '' };
      }));
      // terbaru dulu; usulan (belum disahkan) paling atas; seri → versi lebih tinggi dulu
      var kunci = function (r) { return (r.status === 'usulan' ? '9' : '0') + String(r.berlaku_sejak || r.dibuat_at); };
      item.sort(function (a, b) { return kunci(b).localeCompare(kunci(a)) || (num(b.versi) - num(a.versi)); });
      return { pasal_id: id, riwayat: item };
    }
    // Tarik usulan pasal baru yang belum disahkan (belum pernah berlaku → boleh dihapus dari daftar).
    if (action === 'komitmen.tarik_usulan') {
      var pu = byId(db.KomitmenPasal || [])[String(payload.pasal_id || '')];
      if (!pu || pu.dihapus) throw err('Pasal tidak ditemukan');
      if (pu.status !== 'usulan') throw err('Hanya usulan yang belum disahkan yang bisa ditarik');
      var nowT = String(nowIso || new Date().toISOString());
      pu.dihapus = nowT; pu.diubah_at = nowT; store.upsert('KomitmenPasal', pu);
      (db.KomitmenVersi || []).filter(function (v) { return v.pasal_id === pu.id && v.status === 'usulan'; }).forEach(function (v) {
        var s = byId(db.Pengesahan || [])[v.pengesahan_id];
        if (s && s.status === 'menunggu') { s.status = 'batal'; store.upsert('Pengesahan', s); }
      });
      return { pasal_id: pu.id };
    }
    // ---------- Fase 4b: usul ubah / cabut / keterangan (brief §5, §6, §7, §8C-D) ----------
    var now = String(nowIso || new Date().toISOString());
    var pasalMap = byId(db.KomitmenPasal || []);
    function ambilPasal(id) {
      var p = pasalMap[String(id || '')];
      if (!p || p.dihapus) throw err('Bahasan tidak ditemukan');
      return p;
    }
    function cekBelumAdaUsulan(p) {
      var ada = (db.KomitmenVersi || []).some(function (v) { return v.pasal_id === p.id && v.status === 'usulan'; });
      if (ada) throw err('“' + p.judul + '” masih punya usulan yang belum disahkan');
    }
    function lembarBaru(judul) {
      var sid = 'sah-' + Math.random().toString(36).slice(2, 8);
      store.upsert('Pengesahan', { id: sid, judul: judul, jenis: 'tunggal', evaluasi_id: '', isi_hash: '', status: 'menunggu', dibuat_at: now });
      return sid;
    }
    function versiBerlaku(p) {
      var vs = (db.KomitmenVersi || []).filter(function (v) { return v.pasal_id === p.id; });
      return byId(vs)[p.versi_berlaku_id] || terakhir(sortBy(vs, 'versi'), function (v) { return v.status === 'berlaku'; });
    }
    function versiBerikut(p) { return (db.KomitmenVersi || []).filter(function (v) { return v.pasal_id === p.id; }).reduce(function (m, v) { return Math.max(m, num(v.versi)); }, 0) + 1; }
    // isi bahasan: satu teks (boleh beberapa paragraf) → disimpan sebagai satu elemen; data lama berupa daftar ayat tetap diterima
    function isiDari(o) {
      if (o && o.isi != null && String(o.isi).trim()) return [String(o.isi).replace(/\r/g, '').trim()];
      return ayatDari(o && o.ayat).map(function (a) { return a.trim(); }).filter(Boolean);
    }
    function pasalBaru(tipe, judul, isi, babId, kunci, at) {
      var nomor = (db.KomitmenPasal || []).reduce(function (m, x) { return Math.max(m, num(x.nomor)); }, 0) + 1;   // nomor internal, tidak dipakai ulang
      var pid = 'p-' + Math.random().toString(36).slice(2, 8);
      store.upsert('KomitmenVersi', { id: pid + '-v1', pasal_id: pid, versi: 1, isi_ayat: JSON.stringify(isi), alasan: '',
        jenis: 'baru', sumber: 'luar_evaluasi', evaluasi_id: '', pengesahan_id: '', status: 'usulan', berlaku_sejak: '', dibuat_oleh: user.id, dibuat_at: at });
      var row = { id: pid, nomor: nomor, bab_id: babId || '', tipe: tipe, judul: judul, kata_kunci: kunci || '',
        sumber_asal: 'app', rujukan_asli: '', terkunci: false, status: 'usulan', versi_berlaku_id: '', dibuat_oleh: user.id, dibuat_at: at, diubah_at: at, dihapus: '' };
      store.upsert('KomitmenPasal', row); db.KomitmenPasal = (db.KomitmenPasal || []).concat([row]); pasalMap[pid] = row;
      return { pasal_id: pid, nomor: nomor };
    }
    // definisi (catatan kaki): istilah + arti. Istilah yang sudah ada & artinya beda → usulan perubahan definisi itu.
    function cekDefinisi(list) {
      var out = [], lihat = {};
      [].concat(list || []).forEach(function (d) {
        var ist = String((d && (d.istilah || d.judul)) || '').trim(), arti = String((d && (d.arti || d.isi)) || '').replace(/\r/g, '').trim();
        if (!ist && !arti) return;
        if (!ist) throw err('Istilah definisi wajib diisi');
        if (!arti) throw err('Arti untuk “' + ist + '” wajib diisi');
        if (ist.length > 120) throw err('Istilah maksimal 120 huruf');
        var key = normCari(ist);
        if (lihat[key]) throw err('Istilah “' + ist + '” ditulis dua kali');
        lihat[key] = 1;
        var ada = (db.KomitmenPasal || []).filter(function (p) { return !p.dihapus && p.tipe === 'definisi' && p.status !== 'dicabut' && normCari(p.judul) === key; })[0];
        if (ada) {
          if (ada.status === 'usulan') throw err('Definisi “' + ist + '” sudah ada di daftar usulan');
          if (bool(ada.terkunci)) throw err('“' + ist + '” sudah didefinisikan di perjanjian pranikah');
          var lamaD = versiBerlaku(ada);
          if (lamaD && JSON.stringify(ayatDari(lamaD.isi_ayat)) === JSON.stringify([arti])) return;   // sama persis: tidak perlu usulan
          cekBelumAdaUsulan(ada);
        }
        out.push({ istilah: ist, arti: arti, ada: ada || null });
      });
      return out;
    }
    function usulDefinisi(d, at) {
      if (!d.ada) return pasalBaru('definisi', d.istilah, [d.arti], '', '', at);
      var vno = versiBerikut(d.ada);
      store.upsert('KomitmenVersi', { id: d.ada.id + '-v' + vno, pasal_id: d.ada.id, versi: vno, isi_ayat: JSON.stringify([d.arti]), alasan: '',
        jenis: 'ubah', sumber: 'luar_evaluasi', evaluasi_id: '', pengesahan_id: '', status: 'usulan', berlaku_sejak: '', dibuat_oleh: user.id, dibuat_at: at });
      return { pasal_id: d.ada.id, nomor: num(d.ada.nomor) };
    }

    // Usul bahasan baru: beberapa topik sekaligus (judul + isi) + definisi untuk catatan kaki. Semua berstatus Usulan,
    // disahkan lewat Pengesahan sekaligus (pengesahan.mulai). Data lama {tipe, judul, ayat} tetap diterima.
    if (action === 'komitmen.usul_baru') {
      var nowU = String(nowIso || new Date().toISOString());
      var topik = payload.topik ? [].concat(payload.topik) : [{ tipe: payload.tipe, judul: payload.judul, isi: payload.isi, ayat: payload.ayat, bab_id: payload.bab_id, kata_kunci: payload.kata_kunci }];
      var defs = [].concat(payload.definisi || []);
      topik.forEach(function (t) { [].concat(t.definisi || []).forEach(function (d) { defs.push(d); }); });
      var siap = topik.map(function (t, i) {
        var judul = String(t.judul || '').trim(), isi = isiDari(t);
        var lbl = topik.length > 1 ? 'Topik ' + (i + 1) + ': ' : '';
        if (!judul) throw err(lbl + 'Judul topik wajib diisi');
        if (judul.length > 120) throw err(lbl + 'Judul maksimal 120 huruf');
        if (!isi.length) throw err(lbl + 'Isi bahasan wajib diisi');
        return { tipe: t.tipe === 'definisi' ? 'definisi' : 'kesepakatan', judul: judul, isi: isi, bab_id: String(t.bab_id || ''), kata_kunci: listDari(t.kata_kunci).join(', ') };
      });
      if (!siap.length) throw err('Tambahkan minimal satu topik');
      var defSiap = cekDefinisi(defs);
      var hasil = siap.map(function (t) { return pasalBaru(t.tipe, t.judul, t.isi, t.bab_id, t.kata_kunci, nowU); });
      defSiap.forEach(function (d) { usulDefinisi(d, nowU); });
      return { pasal_id: hasil[0].pasal_id, nomor: hasil[0].nomor, pasal: hasil, definisi: defSiap.length };
    }
    // Cabut: langsung berlaku tanpa TTD, pasangan diberi notifikasi (HP lewat api.mjs + penanda di app).
    if (action === 'komitmen.cabut') {
      var pc = ambilPasal(payload.pasal_id);
      if (bool(pc.terkunci)) throw err('Teks pranikah tidak bisa dicabut');
      if (pc.status !== 'berlaku') throw err('Hanya bahasan yang berlaku yang bisa dicabut');
      var lamaC = versiBerlaku(pc), vc = versiBerikut(pc);
      (db.KomitmenVersi || []).forEach(function (x) {   // usulan perubahan yang masih ada ikut batal
        if (x.pasal_id === pc.id && (x.status === 'usulan' || x.status === 'ditunda')) { x.status = 'dihapus'; x.pengesahan_id = ''; store.upsert('KomitmenVersi', x); }
      });
      if (lamaC) { lamaC.status = 'digantikan'; store.upsert('KomitmenVersi', lamaC); }
      var idC = pc.id + '-v' + vc;
      store.upsert('KomitmenVersi', { id: idC, pasal_id: pc.id, versi: vc, isi_ayat: lamaC ? lamaC.isi_ayat : '[]', alasan: String(payload.alasan || '').trim(),
        jenis: 'cabut', sumber: 'luar_evaluasi', evaluasi_id: '', pengesahan_id: '', status: 'berlaku', berlaku_sejak: now, dibuat_oleh: user.id, dibuat_at: now });
      pc.status = 'dicabut'; pc.versi_berlaku_id = idC; pc.diubah_at = now; store.upsert('KomitmenPasal', pc);
      var ke = (db.Users || []).filter(function (x) { return x.id !== user.id; }).map(function (x) { return x.id; });
      return { pasal_id: pc.id, nomor: num(pc.nomor),
        notif: { ke: ke, title: (user.nama || 'Pasanganmu') + ' mencabut kesepakatan', body: '“' + pc.judul + '” sudah tidak berlaku.', tag: 'komitmen-cabut-' + pc.id, url: 'komitmen/#p/' + num(pc.nomor) } };
    }
    // Kembalikan bahasan yang dicabut (siapa pun dari pasangan) selama belum dihapus dari daftar
    if (action === 'komitmen.batal_cabut') {
      var pb = ambilPasal(payload.pasal_id);
      if (pb.status !== 'dicabut') throw err('Bahasan ini tidak sedang dicabut');
      var vsB = sortBy((db.KomitmenVersi || []).filter(function (v) { return v.pasal_id === pb.id; }), 'versi');
      var cab = terakhir(vsB, function (v) { return v.jenis === 'cabut' && v.status === 'berlaku'; });
      var balik = terakhir(vsB, function (v) { return v.jenis !== 'cabut' && (v.status === 'digantikan' || v.status === 'berlaku'); });
      if (!balik) throw err('Isi sebelum dicabut tidak ditemukan');
      if (cab) { cab.status = 'dihapus'; store.upsert('KomitmenVersi', cab); }
      balik.status = 'berlaku'; store.upsert('KomitmenVersi', balik);
      pb.status = 'berlaku'; pb.versi_berlaku_id = balik.id; pb.diubah_at = now; store.upsert('KomitmenPasal', pb);
      return { pasal_id: pb.id, nomor: num(pb.nomor) };
    }
    // Hapus dari daftar: hanya yang sudah dicabut. Data tetap di database, tidak tampil di app.
    if (action === 'komitmen.hapus_dicabut') {
      var ph2 = ambilPasal(payload.pasal_id);
      if (ph2.status !== 'dicabut') throw err('Hanya bahasan yang sudah dicabut yang bisa dihapus dari daftar');
      ph2.dihapus = now; ph2.diubah_at = now; store.upsert('KomitmenPasal', ph2);
      return { pasal_id: ph2.id };
    }
    if (action === 'komitmen.usul_ubah' || action === 'komitmen.usul_cabut') {
      var cabutkah = action === 'komitmen.usul_cabut';
      var pp = ambilPasal(payload.pasal_id);
      if (bool(pp.terkunci)) throw err('Teks pranikah hanya bisa diberi keterangan');
      if (pp.status !== 'berlaku') throw err(cabutkah ? 'Hanya pasal yang berlaku yang bisa dicabut' : 'Hanya pasal yang berlaku yang bisa diubah');
      cekBelumAdaUsulan(pp);
      var alasan = String(payload.alasan || '').trim(), lama = versiBerlaku(pp);   // alasan opsional
      var ayatU = cabutkah ? ayatDari(lama && lama.isi_ayat) : isiDari(payload);
      var defU = cabutkah ? [] : cekDefinisi(payload.definisi);
      if (!cabutkah) {
        if (!ayatU.length) throw err('Isi bahasan wajib diisi');
        if (lama && JSON.stringify(ayatU) === JSON.stringify(ayatDari(lama.isi_ayat)) && !defU.length) throw err('Isi bahasan belum diubah');
      }
      if (!cabutkah && lama && JSON.stringify(ayatU) === JSON.stringify(ayatDari(lama.isi_ayat))) {   // hanya menambah definisi
        defU.forEach(function (d) { usulDefinisi(d, now); });
        return { pasal_id: pp.id, nomor: num(pp.nomor), definisi: defU.length };
      }
      var vno = versiBerikut(pp);
      store.upsert('KomitmenVersi', { id: pp.id + '-v' + vno, pasal_id: pp.id, versi: vno, isi_ayat: JSON.stringify(ayatU), alasan: alasan,
        jenis: cabutkah ? 'cabut' : 'ubah', sumber: 'luar_evaluasi', evaluasi_id: '', pengesahan_id: '', status: 'usulan', berlaku_sejak: '', dibuat_oleh: user.id, dibuat_at: now });
      pp.diubah_at = now; store.upsert('KomitmenPasal', pp);
      defU.forEach(function (d) { usulDefinisi(d, now); });
      return { pasal_id: pp.id, nomor: num(pp.nomor), definisi: defU.length };
    }
    // Keterangan: langsung tersimpan tanpa tanda tangan; dicatat siapa & kapan. Siapa pun dari pasangan boleh menulis, mengganti, menghapus.
    if (action === 'komitmen.keterangan_simpan' || action === 'komitmen.usul_keterangan') {
      var pk = ambilPasal(payload.pasal_id);
      if (pk.status !== 'berlaku') throw err('Keterangan hanya untuk bahasan yang sudah berlaku');
      var gantiId = String(payload.ganti_id || payload.menggantikan_id || ''), lamaK = null;
      if (gantiId) {
        lamaK = (db.KomitmenKeterangan || []).filter(function (k) { return k.id === gantiId && k.pasal_id === pk.id && k.status === 'berlaku'; })[0];
        if (!lamaK) throw err('Keterangan yang dimaksud tidak ditemukan');
      }
      if (payload.jenis === 'cabut') {   // kompatibel: usul_keterangan jenis cabut = hapus
        if (!lamaK) throw err('Keterangan yang dimaksud tidak ditemukan');
        lamaK.status = 'dicabut'; store.upsert('KomitmenKeterangan', lamaK);
        return { pasal_id: pk.id, nomor: num(pk.nomor), keterangan_id: lamaK.id };
      }
      var isiK = String(payload.isi || '').trim();
      if (!isiK) throw err('Isi keterangan wajib diisi');
      if (isiK.length > 2000) throw err('Keterangan maksimal 2.000 huruf');
      if (lamaK) { lamaK.status = 'digantikan'; store.upsert('KomitmenKeterangan', lamaK); }
      var kid = 'k-' + Math.random().toString(36).slice(2, 8);
      store.upsert('KomitmenKeterangan', { id: kid, pasal_id: pk.id, isi: isiK, menggantikan_id: lamaK ? lamaK.id : '', jenis: lamaK ? 'ganti' : 'baru', evaluasi_id: '',
        pengesahan_id: '', status: 'berlaku', berlaku_sejak: now, dibuat_oleh: user.id, dibuat_at: now });
      return { pasal_id: pk.id, nomor: num(pk.nomor), keterangan_id: kid };
    }
    if (action === 'komitmen.keterangan_hapus') {
      var kh = (db.KomitmenKeterangan || []).filter(function (k) { return k.id === String(payload.id || '') && k.status === 'berlaku'; })[0];
      if (!kh) throw err('Keterangan tidak ditemukan');
      kh.status = 'dicabut'; store.upsert('KomitmenKeterangan', kh);
      return { id: kh.id, pasal_id: kh.pasal_id };
    }
    // Hapus usulan (siapa pun dari pasangan). Bahasan baru ikut hilang; perubahan/pencabutan batal. Kalau ada di lembar yang
    // sedang menunggu TTD: keluar dari lembar, TTD yang ada tetap sah (isi lembar berkurang).
    if (action === 'komitmen.hapus_usulan') {
      var iidH = String(payload.item_id || '');
      var vh = (db.KomitmenVersi || []).filter(function (v) { return v.id === iidH && (v.status === 'usulan' || v.status === 'ditunda'); })[0];
      var kuh = vh ? null : (db.KomitmenKeterangan || []).filter(function (k) { return k.id === iidH && (k.status === 'usulan' || k.status === 'ditunda'); })[0];
      if (!vh && !kuh) throw err('Usulan tidak ditemukan');
      var sesiH = byId(db.Pengesahan || [])[(vh || kuh).pengesahan_id];
      var sisaSebelum = sesiH && sesiH.status === 'menunggu' && sesiH.jenis === 'sesi' ? lembarItems(db, sesiH.id) : null;
      if (vh) {
        vh.status = 'dihapus'; vh.pengesahan_id = ''; store.upsert('KomitmenVersi', vh);
        var ph = pasalMap[vh.pasal_id];
        if (ph && vh.jenis === 'baru' && ph.status === 'usulan') { ph.dihapus = now; ph.diubah_at = now; store.upsert('KomitmenPasal', ph); }
      } else { kuh.status = 'dicabut'; kuh.pengesahan_id = ''; store.upsert('KomitmenKeterangan', kuh); }
      if (sisaSebelum) {
        var sisa = sisaSebelum.filter(function (x) { return x.id !== iidH; });
        if (!sisa.length) sesiH.status = 'batal'; else if (sesiH.isi_hash) sesiH.isi_hash = hashLembar(sisa);
        store.upsert('Pengesahan', sesiH);
      }
      return { item_id: iidH };
    }
    // usulan yang ditunda ("Diskusikan dulu") diajukan lagi → lembar tunggal baru
    if (action === 'komitmen.ajukan_ulang') {
      var iid = String(payload.item_id || '');
      var vi = (db.KomitmenVersi || []).filter(function (v) { return v.id === iid && v.status === 'ditunda'; })[0];
      var ki = vi ? null : (db.KomitmenKeterangan || []).filter(function (k) { return k.id === iid && k.status === 'ditunda'; })[0];
      if (!vi && !ki) throw err('Usulan yang ditunda tidak ditemukan');
      var pa = ambilPasal((vi || ki).pasal_id);
      if (vi) cekBelumAdaUsulan(pa);
      var sidA = lembarBaru('Usulan ulang: ' + pa.judul);
      var row = vi || ki; row.status = 'usulan'; row.pengesahan_id = sidA;
      store.upsert(vi ? 'KomitmenVersi' : 'KomitmenKeterangan', row);
      return { pasal_id: pa.id, nomor: num(pa.nomor), pengesahan_id: sidA };
    }
    throw err('Aksi belum tersedia: ' + action);
  }

  // ---------- Lembar Pengesahan & tanda tangan (brief §6) ----------
  // Item lembar = versi & keterangan berstatus usulan yang menunjuk lembar itu.
  function itemsDari(db, fv, fk) {
    var pmap = byId(db.KomitmenPasal || []), kmap = byId(db.KomitmenKeterangan || []);
    var vs = (db.KomitmenVersi || []).filter(fv).filter(function (v) { var p = pmap[v.pasal_id]; return p && !p.dihapus; }).map(function (v) {
      var p = pmap[v.pasal_id] || {};
      var lama = v.jenis === 'baru' ? null : (db.KomitmenVersi || []).filter(function (x) { return x.pasal_id === v.pasal_id && x.status === 'berlaku'; })[0];
      return { id: v.id, jenis_item: 'versi', jenis: v.jenis, pasal_id: v.pasal_id, nomor: num(p.nomor), judul: String(p.judul || ''), tipe: String(p.tipe || ''),
        sumber_asal: p.sumber_asal === 'pranikah' ? 'pranikah' : 'app',
        sesudah: v.jenis === 'cabut' ? [] : ayatDari(v.isi_ayat), sebelum: lama ? ayatDari(lama.isi_ayat) : [],
        pembuka: v.jenis === 'cabut' ? '' : pembukaDari(v.isi_ayat), alasan: String(v.alasan || ''), dibuat_oleh: String(v.dibuat_oleh || ''),
        dibuat_at: String(v.dibuat_at || ''), pengesahan_id: String(v.pengesahan_id || '') };
    });
    var ks = (db.KomitmenKeterangan || []).filter(fk).map(function (k) {
      var p = pmap[k.pasal_id] || {}, lama = kmap[k.menggantikan_id];
      return { id: k.id, jenis_item: 'keterangan', jenis: k.jenis, pasal_id: k.pasal_id, nomor: num(p.nomor), judul: String(p.judul || ''), tipe: String(p.tipe || ''),
        sumber_asal: p.sumber_asal === 'pranikah' ? 'pranikah' : 'app',
        sesudah: k.jenis === 'cabut' ? [] : [String(k.isi || '')], sebelum: lama ? [String(lama.isi || '')] : [], alasan: '', dibuat_oleh: String(k.dibuat_oleh || ''),
        dibuat_at: String(k.dibuat_at || ''), pengesahan_id: String(k.pengesahan_id || '') };
    });
    return vs.concat(ks).sort(function (a, b) { return a.nomor - b.nomor; });
  }
  // Item lembar = versi & keterangan berstatus usulan yang menunjuk lembar itu.
  function lembarItems(db, sid) {
    return itemsDari(db, function (v) { return v.pengesahan_id === sid && v.status === 'usulan'; }, function (k) { return k.pengesahan_id === sid && k.status === 'usulan'; });
  }
  // Semua usulan yang belum disahkan (termasuk yang dulu ditunda / ada di lembar model lama)
  function usulanItems(db) {
    var aktif = function (r) { return r.status === 'usulan' || r.status === 'ditunda'; };
    return itemsDari(db, aktif, aktif);
  }
  function tglPendek(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')), B = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return m ? (+m[3]) + ' ' + B[+m[2] - 1] + ' ' + m[1] : '';
  }
  // "sidik jari" isi lembar (FNV-1a 32-bit): isi berubah → hash beda → TTD lama batal
  function hashLembar(items) {
    var s = JSON.stringify(items.map(function (i) { return i.pembuka ? [i.id, i.jenis, i.sesudah, i.alasan, i.pembuka] : [i.id, i.jenis, i.sesudah, i.alasan]; })), h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul ? Math.imul(h, 0x01000193) : (h * 0x01000193) | 0; }
    return ('0000000' + (h >>> 0).toString(16)).slice(-8);
  }
  function lembarView(db, s, user) {
    var items = lembarItems(db, s.id), hash = hashLembar(items);
    var basi = !!s.isi_hash && s.isi_hash !== hash;   // isi berubah setelah ada TTD
    return { id: s.id, judul: String(s.judul || ''), jenis: String(s.jenis || ''), status: String(s.status || ''), dibuat_at: String(s.dibuat_at || ''),
      isi_hash: hash, items: items, slot_saya: slotTtd(user),
      ttd_riki: basi ? '' : String(s.ttd_riki || ''), ttd_riki_at: basi ? '' : String(s.ttd_riki_at || ''),
      ttd_febie: basi ? '' : String(s.ttd_febie || ''), ttd_febie_at: basi ? '' : String(s.ttd_febie_at || '') };
  }
  function cekTtdPath(d) {
    d = String(d || '').trim();
    if (!d) throw err('Gambar tanda tanganmu dulu');
    if (d.length > 60000) throw err('Tanda tangan terlalu panjang, ulangi lebih sederhana');
    if (!/^[MLQCZmlqcz0-9.,\s-]+$/.test(d) || !/^M/.test(d)) throw err('Format tanda tangan tidak valid');
    return d;
  }
  function pengesahanAksi(store, db, user, action, payload, nowIso) {
    var now = String(nowIso || new Date().toISOString());
    var slotKu = slotTtd(user), slotLain = slotKu === 'riki' ? 'febie' : 'riki';
    // Pengesahan sekaligus: pilih usulan, langsung TTD → lembar 'sesi' menunggu TTD pasangan.
    if (action === 'pengesahan.mulai') {
      var ids = [].concat(payload.item_ids || []).map(String);
      if (!ids.length) throw err('Pilih minimal satu usulan');
      var sesiAktif = {}; (db.Pengesahan || []).forEach(function (x) { if (x.status === 'menunggu' && x.jenis === 'sesi') sesiAktif[x.id] = 1; });
      var pool = byId(usulanItems(db));
      var pilih = ids.map(function (id) {
        var it = pool[id];
        if (!it) throw err('Usulan tidak ditemukan. Muat ulang daftar.');
        if (sesiAktif[it.pengesahan_id]) throw err('“' + it.judul + '” sudah ada di lembar yang menunggu tanda tangan');
        return it;
      });
      var ttd = cekTtdPath(payload.ttd);
      var sid = 'sah-' + Math.random().toString(36).slice(2, 8);
      var vmap = byId(db.KomitmenVersi || []), kmap = byId(db.KomitmenKeterangan || []);
      pilih.forEach(function (it) {
        var row = it.jenis_item === 'versi' ? vmap[it.id] : kmap[it.id];
        row.status = 'usulan'; row.pengesahan_id = sid; store.upsert(it.jenis_item === 'versi' ? 'KomitmenVersi' : 'KomitmenKeterangan', row);
      });
      var lembarBaru = { id: sid, judul: 'Pengesahan ' + tglPendek(now), jenis: 'sesi', evaluasi_id: '', isi_hash: '', status: 'menunggu', dibuat_at: now,
        ttd_riki: '', ttd_riki_at: '', ttd_febie: '', ttd_febie_at: '' };
      lembarBaru['ttd_' + slotKu] = ttd; lembarBaru['ttd_' + slotKu + '_at'] = now;
      lembarBaru.isi_hash = hashLembar(lembarItems(db, sid));
      store.upsert('Pengesahan', lembarBaru);
      return { id: sid, status: 'menunggu', sah: false, jumlah: pilih.length };
    }
    var s = byId(db.Pengesahan || [])[String(payload.id || '')];
    if (!s) throw err('Lembar pengesahan tidak ditemukan');
    if (action === 'pengesahan.get') return lembarView(db, s, user);
    if (s.status !== 'menunggu') throw err(s.status === 'sah' ? 'Lembar ini sudah sah' : 'Lembar ini sudah dibatalkan');
    var items = lembarItems(db, s.id), hash = hashLembar(items);
    // Kurangi isi lembar: yang tidak dipilih keluar ke lembar baru yang membawa TTD yang sudah ada (cukup TTD pasangan nanti).
    // TTD di lembar ini tetap sah karena isinya hanya berkurang. Menambah isi tidak bisa: buat lembar baru.
    function kurangi(keep) {
      var ada = {}; items.forEach(function (i) { ada[i.id] = 1; });
      keep.forEach(function (id) { if (!ada[id]) throw err('Usulan tambahan tidak bisa masuk lembar yang sudah ditandatangani. Sahkan lewat lembar baru.'); });
      if (!keep.length) throw err('Pilih minimal satu usulan');
      var keluar = items.filter(function (i) { return keep.indexOf(i.id) < 0; });
      if (!keluar.length) return;
      var punyaTtd = !!(s.ttd_riki || s.ttd_febie);
      var sid2 = punyaTtd ? 'sah-' + Math.random().toString(36).slice(2, 8) : '';
      var vmap = byId(db.KomitmenVersi || []), kmap = byId(db.KomitmenKeterangan || []);
      keluar.forEach(function (it) {
        var row = it.jenis_item === 'versi' ? vmap[it.id] : kmap[it.id];
        row.pengesahan_id = sid2; store.upsert(it.jenis_item === 'versi' ? 'KomitmenVersi' : 'KomitmenKeterangan', row);
      });
      if (punyaTtd) store.upsert('Pengesahan', { id: sid2, judul: s.judul, jenis: 'sesi', evaluasi_id: '', status: 'menunggu', dibuat_at: now,
        ttd_riki: s.ttd_riki || '', ttd_riki_at: s.ttd_riki_at || '', ttd_febie: s.ttd_febie || '', ttd_febie_at: s.ttd_febie_at || '',
        isi_hash: hashLembar(lembarItems(db, sid2)) });
      items = lembarItems(db, s.id); hash = hashLembar(items);
      if (s.isi_hash) s.isi_hash = hash;
    }
    if (action === 'pengesahan.atur') {
      if (String(payload.isi_hash || '') !== hash) throw err('Isi lembar berubah. Muat ulang lalu baca lagi.');
      kurangi([].concat(payload.item_ids || []).map(String));
      store.upsert('Pengesahan', s);
      return { id: s.id, status: s.status, jumlah: items.length };
    }
    if (action === 'pengesahan.batal') {   // batalkan lembar: semua isinya kembali jadi usulan, TTD dibuang
      var vb = byId(db.KomitmenVersi || []), kb = byId(db.KomitmenKeterangan || []);
      items.forEach(function (it) {
        var row = it.jenis_item === 'versi' ? vb[it.id] : kb[it.id];
        row.pengesahan_id = ''; store.upsert(it.jenis_item === 'versi' ? 'KomitmenVersi' : 'KomitmenKeterangan', row);
      });
      s.status = 'batal'; store.upsert('Pengesahan', s);
      return { id: s.id, status: s.status };
    }
    if (action === 'pengesahan.defer') {   // "Diskusikan dulu": item keluar dari lembar, TTD yang ada batal
      var iid = String(payload.item_id || '');
      var v = (db.KomitmenVersi || []).filter(function (x) { return x.id === iid && x.pengesahan_id === s.id && x.status === 'usulan'; })[0];
      var k = v ? null : (db.KomitmenKeterangan || []).filter(function (x) { return x.id === iid && x.pengesahan_id === s.id && x.status === 'usulan'; })[0];
      if (!v && !k) throw err('Item tidak ada di lembar ini');
      var row = v || k; row.status = 'ditunda'; row.pengesahan_id = '';
      store.upsert(v ? 'KomitmenVersi' : 'KomitmenKeterangan', row);
      s.ttd_riki = s.ttd_riki_at = s.ttd_febie = s.ttd_febie_at = s.isi_hash = '';
      if (items.length <= 1) s.status = 'batal';
      store.upsert('Pengesahan', s);
      return { id: s.id, status: s.status, item_id: iid };
    }
    if (action === 'pengesahan.sign') {
      if (!items.length) throw err('Lembar ini kosong');
      if (String(payload.isi_hash || '') !== hash) throw err('Isi lembar berubah. Muat ulang lalu baca lagi sebelum tanda tangan.');
      var slot = slotKu, lain = slotLain;
      if (s.jenis === 'sesi' && s['ttd_' + slot] && !(s.isi_hash && s.isi_hash !== hash)) throw err('Kamu sudah tanda tangan. Menunggu pasanganmu.');
      if (payload.item_ids) kurangi([].concat(payload.item_ids).map(String));
      if (payload.slot && payload.slot !== slot) throw err('Kamu hanya bisa mengisi kotak tanda tanganmu sendiri');
      if (s.isi_hash && s.isi_hash !== hash) { s['ttd_' + lain] = ''; s['ttd_' + lain + '_at'] = ''; }   // TTD pasangan untuk isi lama → batal
      s['ttd_' + slot] = cekTtdPath(payload.ttd); s['ttd_' + slot + '_at'] = now; s.isi_hash = hash;
      var sah = !!(s.ttd_riki && s.ttd_febie);
      if (sah) { s.status = 'sah'; terapkanLembar(store, db, s.id, now); }
      store.upsert('Pengesahan', s);
      return { id: s.id, status: s.status, sah: sah };
    }
    throw err('Aksi tidak dikenal: ' + action);
  }
  // TTD kedua: semua item berlaku dengan tanggal hari itu; versi/keterangan lama → digantikan (brief §6.5, §10)
  function terapkanLembar(store, db, sid, at) {
    var pmap = byId(db.KomitmenPasal || []), kmap = byId(db.KomitmenKeterangan || []);
    (db.KomitmenVersi || []).filter(function (v) { return v.pengesahan_id === sid && v.status === 'usulan'; }).forEach(function (v) {
      var p = pmap[v.pasal_id]; if (!p) return;
      (db.KomitmenVersi || []).forEach(function (x) {
        if (x.pasal_id === p.id && x.id !== v.id && x.status === 'berlaku') { x.status = 'digantikan'; store.upsert('KomitmenVersi', x); }
      });
      v.status = 'berlaku'; v.berlaku_sejak = at; store.upsert('KomitmenVersi', v);
      p.status = v.jenis === 'cabut' ? 'dicabut' : 'berlaku'; p.versi_berlaku_id = v.id; p.diubah_at = at;
      store.upsert('KomitmenPasal', p);
    });
    (db.KomitmenKeterangan || []).filter(function (k) { return k.pengesahan_id === sid && k.status === 'usulan'; }).forEach(function (k) {
      var lama = kmap[k.menggantikan_id];
      if (lama && lama.status === 'berlaku') { lama.status = k.jenis === 'cabut' ? 'dicabut' : 'digantikan'; store.upsert('KomitmenKeterangan', lama); }
      k.status = 'berlaku'; k.berlaku_sejak = at; store.upsert('KomitmenKeterangan', k);
    });
  }

  // ---------- Ruang Catat (jurnal pribadi) ----------
  // id = '<user>|YYYY-MM-DD' (entri) atau '<user>|_pengaturan'. Hanya pemilik yang bisa baca & tulis.
  function jurnalAksi(store, db, user, action, payload, nowIso) {
    var milik = (db.Jurnal || []).filter(function (j) { return j.pemilik === user.id; });
    if (action === 'jurnal.list') return { jurnal: milik.filter(function (j) { return !j.dihapus; }) };
    var id = String(payload.id || ''), pre = user.id + '|', kunci = id.slice(pre.length);
    if (id.indexOf(pre) !== 0) throw err('Catatan ini bukan milikmu');
    var jenis = kunci === '_pengaturan' ? 'pengaturan' : 'entri';
    if (jenis === 'entri' && !isDate(kunci)) throw err('ID catatan tidak valid');
    var ex = byId(db.Jurnal || [])[id];
    if (ex && ex.pemilik !== user.id) throw err('Catatan ini bukan milikmu');
    if (action === 'jurnal.save') {
      var isi = String(payload.isi || '');
      if (isi.length > 60000) throw err('Catatan terlalu panjang');
      try { JSON.parse(isi); } catch (e) { throw err('Isi catatan tidak valid'); }
      var j = { id: id, pemilik: user.id, jenis: jenis, tanggal: jenis === 'entri' ? kunci : '', isi: isi, diubah: nowIso, dihapus: '' };
      store.upsert('Jurnal', j);
      return { jurnal: j };
    }
    if (action === 'jurnal.delete') {
      if (!ex || ex.dihapus) return { id: id };
      var h = clone(ex); h.dihapus = nowIso; h.diubah = nowIso; h.isi = '';   // isi dikosongkan: catatan pribadi tidak disimpan setelah dihapus
      store.upsert('Jurnal', h);
      return { id: id };
    }
    throw err('Aksi tidak dikenal: ' + action);
  }

  // ---------- Siklus (catatan haid) ----------
  // Pemilik = user 'istri' (rumah tangga 1); rumah tangga lain: anggota pertama (bukan master). Aturan baca/tulis dijalankan di sini (server), bukan hanya di tampilan:
  //  * pemilik : baca + tulis semua catatannya.
  //  * pasangan: baca SELURUH Siklus (jadwal, perkiraan, catatan, aliran, gejala, mood) hanya kalau Siklus aktif & "bagikan" nyala (bawaan nyala); mati = tidak melihat apa pun.
  //  * tiap user memilih sendiri Siklus ditampilkan atau tidak di app-nya (tampil).
  var SIKLUS_PEMILIK = 'istri';
  function siklusPemilik(db) {
    var us = db.Users || [];
    if (us.some(function (u) { return u.id === SIKLUS_PEMILIK; })) return SIKLUS_PEMILIK;
    var bukuUrut = byId(db.Buku || []);
    var anggota = us.filter(function (u) { return u.peran === 'anggota'; }).sort(function (a, b) {
      return num((bukuUrut[a.buku] || {}).urutan) - num((bukuUrut[b.buku] || {}).urutan);
    })[0];
    return anggota ? anggota.id : SIKLUS_PEMILIK;
  }
  var SIKLUS_VERSI_TEKS = 1;        // naikkan kalau teks privasi berubah -> pemilik diminta setuju ulang
  var SK = { NORMAL_MIN: 21, NORMAL_MAX: 35, BAKU_SIKLUS: 28, BAKU_DURASI: 5, JUMLAH: 6, RENTANG: 2, MAKS_DURASI: 15, CATATAN_MAKS: 300,
    // jenis catatan harian (acuan: Flo & Clue): aliran 1 pilihan/hari; gejala & mood boleh lebih dari satu
    ALIRAN: [['bercak', 'Bercak'], ['ringan', 'Ringan'], ['sedang', 'Sedang'], ['deras', 'Deras'], ['gumpalan', 'Gumpalan']],
    GEJALA: [['kram', 'Kram perut'], ['sakit_kepala', 'Sakit kepala'], ['nyeri_punggung', 'Nyeri punggung'], ['kembung', 'Kembung'], ['mual', 'Mual'],
      ['payudara', 'Payudara nyeri'], ['jerawat', 'Jerawat'], ['lelah', 'Lelah'], ['pusing', 'Pusing'], ['nafsu_makan', 'Nafsu makan naik']],
    MOOD: [['senang', 'Senang'], ['tenang', 'Tenang'], ['sensitif', 'Sensitif'], ['cemas', 'Cemas'], ['sedih', 'Sedih'], ['mudah_marah', 'Mudah marah']] };
  function skIds(arr) { return arr.map(function (x) { return x[0]; }); }
  function skBacaHarian(v) {
    if (v && typeof v === 'object') return v;
    try { var o = JSON.parse(String(v || '')); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; }
  }
  // rapikan catatan harian; strict = lempar error kalau ada isi tak dikenal / di luar rentang, tidak strict = buang diam-diam
  function skCleanHarian(input, mulai, akhir, today, strict) {
    var src = skBacaHarian(input), out = {}, maks = akhir || addDays(mulai, SK.MAKS_DURASI - 1);
    Object.keys(src).sort().forEach(function (d) {
      var e = src[d] || {};
      if (!isDate(d) || d < mulai || d > maks || d > today) { if (strict) throw err('Tanggal catatan harian di luar masa haid'); return; }
      var a = String(e.a || ''), m = String(e.m || ''), g = Array.isArray(e.g) ? e.g.map(String) : [];
      if (strict && ((a && skIds(SK.ALIRAN).indexOf(a) < 0) || (m && skIds(SK.MOOD).indexOf(m) < 0) ||
        g.some(function (x) { return skIds(SK.GEJALA).indexOf(x) < 0; }))) throw err('Pilihan catatan harian tidak dikenal');
      if (skIds(SK.ALIRAN).indexOf(a) < 0) a = '';
      if (skIds(SK.MOOD).indexOf(m) < 0) m = '';
      g = g.filter(function (x, i) { return skIds(SK.GEJALA).indexOf(x) >= 0 && g.indexOf(x) === i; });
      if (a || m || g.length) out[d] = { a: a, g: g, m: m };
    });
    return out;
  }
  // rentang siklus dewasa yang umum 21–35 hari (ACOG; Cleveland Clinic)
  function skSelisih(a, b) {   // jumlah hari dari a ke b
    var pa = a.split('-'), pb = b.split('-');
    return Math.round((Date.UTC(+pb[0], +pb[1] - 1, +pb[2]) - Date.UTC(+pa[0], +pa[1] - 1, +pa[2])) / 86400000);
  }
  function skUrut(rows) {
    return (rows || []).filter(function (r) { return r && r.mulai && !r.dihapus; }).slice()
      .sort(function (a, b) { return a.mulai < b.mulai ? -1 : (a.mulai > b.mulai ? 1 : 0); });
  }
  function skRata(arr) { return Math.round(arr.reduce(function (s, x) { return s + x; }, 0) / arr.length); }
  // jarak antar hari pertama berturut-turut; abaikan = pemilik bilang ada catatan terlewat sebelum siklus itu
  function skJarak(rows) {
    var s = skUrut(rows), out = [];
    for (var i = 1; i < s.length; i++) out.push({ dari: s[i - 1].mulai, ke: s[i].mulai, hari: skSelisih(s[i - 1].mulai, s[i].mulai), abaikan: bool(s[i].abaikan_jarak) });
    return out;
  }
  // panjang siklus = rata-rata 6 jarak terakhir yang dipakai; belum ada jarak = 28 hari ("perkiraan kasar")
  function skRingkas(rows) {
    var s = skUrut(rows);
    var j = skJarak(s).filter(function (x) { return !x.abaikan && x.hari > 0; }).slice(-SK.JUMLAH);
    var d = s.filter(function (r) { return r.akhir; }).map(function (r) { return skSelisih(r.mulai, r.akhir) + 1; }).slice(-SK.JUMLAH);
    return { jumlah: s.length, dipakai: j.length, kasar: j.length === 0, panjang: j.length ? skRata(j.map(function (x) { return x.hari; })) : SK.BAKU_SIKLUS,
      durasi: d.length ? Math.min(SK.MAKS_DURASI, skRata(d)) : SK.BAKU_DURASI };
  }
  function skAkhir(r, durasi) { return r.akhir || addDays(r.mulai, durasi - 1); }
  function skPerkiraan(rows, today) {
    var s = skUrut(rows); if (!s.length) return null;
    var r = skRingkas(s), berikut = addDays(s[s.length - 1].mulai, r.panjang);
    // terlambat <= 1 siklus: tampilkan apa adanya + "sudah lewat N hari".
    // terlambat > 1 siklus (kemungkinan lupa mencatat): geser ke perkiraan berikutnya yang belum lewat.
    var telat = skSelisih(berikut, today), geser = 0;
    if (telat > r.panjang) {
      while (skSelisih(berikut, today) > SK.RENTANG && geser < 60) { berikut = addDays(berikut, r.panjang); geser++; }
      telat = 0;
    }
    return { berikut: berikut, dari: addDays(berikut, -SK.RENTANG), sampai: addDays(berikut, SK.RENTANG), kasar: r.kasar,
      panjang: r.panjang, durasi: r.durasi, jumlah: r.jumlah, dipakai: r.dipakai, telat: telat > SK.RENTANG ? telat : 0 };
  }
  // tanda per tanggal di [awal, akhir]: 'catat' (tercatat) atau 'kira' (rentang perkiraan, 3 siklus ke depan)
  function skTanda(rows, today, awal, akhir) {
    var s = skUrut(rows), r = skRingkas(s), out = {}, akhirTerakhir = '';
    s.forEach(function (row) {
      var z = skAkhir(row, r.durasi);
      if (z > akhirTerakhir) akhirTerakhir = z;
      if (z < awal || row.mulai > akhir) return;
      for (var d = row.mulai; d <= z; d = addDays(d, 1)) if (d >= awal && d <= akhir) out[d] = 'catat';
    });
    var p = skPerkiraan(s, today);
    if (p) for (var k = 0; k < 3; k++) {
      var m = addDays(p.berikut, k * r.panjang);
      for (var i = -SK.RENTANG; i <= SK.RENTANG; i++) {
        var d2 = addDays(m, i);
        if (d2 >= awal && d2 <= akhir && !out[d2] && d2 > akhirTerakhir) out[d2] = 'kira';
      }
    }
    return out;
  }
  function skCatatanDi(rows, d, durasi) {
    var hit = null;
    skUrut(rows).forEach(function (row) { if (d >= row.mulai && d <= skAkhir(row, durasi)) hit = row; });
    return hit;
  }
  // catatan yang masih berjalan (belum dicatat selesai, belum lewat batas) pada tanggal d
  function skBerjalan(rows, d) {
    var s = skUrut(rows), last = s[s.length - 1];
    if (!last || last.akhir || d < last.mulai || skSelisih(last.mulai, d) >= SK.MAKS_DURASI) return null;
    return last;
  }
  // jarak tidak biasa ke hari pertama sebelumnya (di luar 21–35 hari) -> jumlah hari; 0 kalau wajar / tidak ada pembanding
  function skJarakAneh(rows, mulaiBaru, kecualiId) {
    var prev = null;
    skUrut(rows).forEach(function (r) { if (r.id !== kecualiId && r.mulai < mulaiBaru) prev = r; });
    if (!prev) return 0;
    var h = skSelisih(prev.mulai, mulaiBaru);
    return h < SK.NORMAL_MIN || h > SK.NORMAL_MAX ? h : 0;
  }
  var Siklus = { K: SK, selisih: skSelisih, urut: skUrut, jarak: skJarak, ringkas: skRingkas, akhir: skAkhir, perkiraan: skPerkiraan,
    tanda: skTanda, catatanDi: skCatatanDi, berjalan: skBerjalan, jarakAneh: skJarakAneh, bacaHarian: skBacaHarian };

  function siklusAturDari(db, uid) {
    var a = byId(db.SiklusAtur || [])[uid];
    if (!a) return { aktif: false, bagikan_jadwal: true, bagikan_catatan: false, tampil: true, setuju_at: '', versi_teks: 0 };
    return { aktif: bool(a.aktif), bagikan_jadwal: bool(a.bagikan_jadwal), bagikan_catatan: bool(a.bagikan_catatan), tampil: bool(a.tampil),
      setuju_at: a.setuju_at || '', versi_teks: num(a.versi_teks) };
  }
  // tampilan Siklus untuk user tertentu (hanya data yang boleh ia lihat)
  function siklusView(db, user) {
    var pemilik = siklusPemilik(db), milikku = user.id === pemilik;
    var ap = siklusAturDari(db, pemilik), aku = siklusAturDari(db, user.id);
    var u = (db.Users || []).filter(function (x) { return x.id === pemilik; })[0];
    var aktif = ap.aktif && ap.versi_teks >= SIKLUS_VERSI_TEKS;
    var jadwal = milikku || (aktif && ap.bagikan_jadwal), catatan = jadwal;   // satu saklar: dibagikan = semuanya terlihat
    var rows = !jadwal ? [] : skUrut((db.Siklus || []).filter(function (r) { return r.pemilik === pemilik; })).map(function (r) {
      return { id: r.id, mulai: r.mulai, akhir: r.akhir || '', abaikan_jarak: bool(r.abaikan_jarak), catatan: catatan ? (r.catatan || '') : '', harian: catatan ? skBacaHarian(r.harian) : {} };
    });
    var v = { peran: milikku ? 'pemilik' : 'pembaca', pemilik: { id: pemilik, nama: u ? u.nama : 'Istri', ada: !!u }, tampil: aku.tampil, versi_wajib: SIKLUS_VERSI_TEKS, siklus: rows };
    if (milikku) {
      v.aktif = aktif; v.bagikan_jadwal = ap.bagikan_jadwal; v.bagikan_catatan = ap.bagikan_jadwal; v.setuju_at = ap.setuju_at; v.versi_teks = ap.versi_teks;
    } else { v.dibagikan = !!jadwal; v.catatan_dibagikan = !!jadwal; }
    return v;
  }
  function siklusSimpanAtur(store, db, uid, ubah, nowIso) {
    var lama = byId(db.SiklusAtur || [])[uid], a = siklusAturDari(db, uid);
    Object.keys(ubah).forEach(function (k) { a[k] = ubah[k]; });
    var row = { id: uid, aktif: !!a.aktif, bagikan_jadwal: !!a.bagikan_jadwal, bagikan_catatan: !!a.bagikan_catatan, tampil: a.tampil !== false,
      setuju_at: a.setuju_at || '', versi_teks: num(a.versi_teks), diubah: nowIso };
    store.upsert('SiklusAtur', row);
    db.SiklusAtur = (db.SiklusAtur || []).filter(function (x) { return x.id !== uid; }).concat([row]);
    return lama;
  }
  function siklusAksi(store, db, user, action, payload, nowIso) {
    var pemilik = siklusPemilik(db), milikku = user.id === pemilik, today = nowIso.slice(0, 10);
    var namaPemilik = siklusView(db, user).pemilik.nama;
    function hanyaPemilik() { if (!milikku) throw err('Hanya ' + namaPemilik + ' yang bisa mengubah catatan Siklus'); }
    var hidup = (db.Siklus || []).filter(function (r) { return r.pemilik === pemilik && !r.dihapus && r.mulai; });
    if (action === 'siklus.list') return siklusView(db, user);
    if (action === 'siklus.atur') {
      var ubah = {};
      if ('tampil' in payload) ubah.tampil = bool(payload.tampil);
      ['aktif', 'bagikan_jadwal', 'bagikan_catatan', 'setuju'].forEach(function (k) { if (k in payload) hanyaPemilik(); });
      if ('bagikan_jadwal' in payload) ubah.bagikan_jadwal = bool(payload.bagikan_jadwal);
      if ('bagikan_jadwal' in payload) ubah.bagikan_catatan = bool(payload.bagikan_jadwal);   // kolom lama dipertahankan, ikut saklar bagikan
      if (payload.setuju) {
        if (num(payload.setuju) < SIKLUS_VERSI_TEKS) throw err('Teks privasi sudah diperbarui. Baca dan setujui lagi.');
        ubah.setuju_at = nowIso; ubah.versi_teks = num(payload.setuju);
      }
      if ('aktif' in payload) {
        ubah.aktif = bool(payload.aktif);
        var versi = 'versi_teks' in ubah ? ubah.versi_teks : siklusAturDari(db, pemilik).versi_teks;
        if (ubah.aktif && versi < SIKLUS_VERSI_TEKS) throw err('Setujui teks privasi dulu untuk mengaktifkan Siklus');
      }
      siklusSimpanAtur(store, db, user.id, ubah, nowIso);
      return siklusView(db, user);
    }
    if (action === 'siklus.save') {
      hanyaPemilik();
      if (!siklusView(db, user).aktif) throw err('Aktifkan Siklus dulu di Pengaturan');
      var id = String(payload.id || '');
      if (!id || id.length > 64) throw err('ID catatan tidak valid');
      var ex = byId(db.Siklus || [])[id];
      if (ex && ex.pemilik !== pemilik) throw err('Catatan ini bukan milikmu');
      if (ex && ex.dihapus) throw err('Catatan sudah dihapus');
      var mulai = String(payload.mulai || ''), akhir = String(payload.akhir || '');
      if (!isDate(mulai)) throw err('Isi tanggal mulai');
      if (mulai > today) throw err('Tanggal mulai tidak boleh di masa depan');
      if (akhir) {
        if (!isDate(akhir)) throw err('Tanggal selesai tidak valid');
        if (akhir < mulai || skSelisih(mulai, akhir) >= SK.MAKS_DURASI) throw err('Tanggal selesai harus 1–' + SK.MAKS_DURASI + ' hari sejak mulai');
        if (akhir > today) throw err('Tanggal selesai tidak boleh di masa depan');
      }
      var cat = String(payload.catatan == null ? (ex ? ex.catatan : '') : payload.catatan).trim();
      if (cat.length > SK.CATATAN_MAKS) throw err('Catatan maksimal ' + SK.CATATAN_MAKS + ' karakter');
      var ujung = akhir || mulai;
      hidup.forEach(function (o) {
        if (o.id === id) return;
        if (o.mulai === mulai) throw err('Sudah ada catatan yang mulai di tanggal itu');
        if (mulai <= (o.akhir || o.mulai) && ujung >= o.mulai) throw err('Tanggalnya bertabrakan dengan catatan lain');
      });
      var harian = payload.harian === undefined ? skCleanHarian(ex ? ex.harian : '', mulai, akhir, today, false) : skCleanHarian(payload.harian, mulai, akhir, today, true);
      store.upsert('Siklus', { id: id, pemilik: pemilik, mulai: mulai, akhir: akhir, abaikan_jarak: bool(payload.abaikan_jarak), catatan: cat,
        dibuat: ex ? ex.dibuat : nowIso, diubah: nowIso, dihapus: '', harian: JSON.stringify(harian) });
      db.Siklus = store.all('Siklus');
      return siklusView(db, user);
    }
    if (action === 'siklus.delete') {
      hanyaPemilik();
      var h = byId(db.Siklus || [])[String(payload.id || '')];
      if (h && h.pemilik === pemilik && !h.dihapus) {
        store.upsert('Siklus', { id: h.id, pemilik: pemilik, mulai: '', akhir: '', abaikan_jarak: false, catatan: '', dibuat: h.dibuat, diubah: nowIso, dihapus: nowIso, harian: '' });
        db.Siklus = store.all('Siklus');
      }
      return siklusView(db, user);
    }
    if (action === 'siklus.hapus_semua') {
      hanyaPemilik();
      hidup.forEach(function (r) {
        store.upsert('Siklus', { id: r.id, pemilik: pemilik, mulai: '', akhir: '', abaikan_jarak: false, catatan: '', dibuat: r.dibuat, diubah: nowIso, dihapus: nowIso, harian: '' });
      });
      db.Siklus = store.all('Siklus');
      siklusSimpanAtur(store, db, pemilik, { aktif: false, bagikan_jadwal: true, bagikan_catatan: false, setuju_at: '', versi_teks: 0 }, nowIso);
      return siklusView(db, user);
    }
    throw err('Aksi tidak dikenal: ' + action);
  }

  // ---------- Couple Journaling (tabel jurnal_pasangan, aksi cj.*) ----------
  // Evaluasi harian / mingguan / bulanan untuk pasangan. Bukan penentu hubungan: hasilnya jadi bahan fokus bulan berikutnya.
  // Aturan dijalankan di server (bukan hanya tampilan):
  //  * aktif hanya kalau KEDUA pasangan setuju (cj|pref|<user>.setuju).
  //  * isian harian privat sampai pemiliknya membagikan (cj.bagikan). Item privat (kesehatan) & catatannya tidak pernah dikirim ke pasangan.
  //  * isian mingguan/bulanan terlihat pasangan setelah pemiliknya menekan Selesai. Mood (H7) privat kecuali bagikan_mood.
  //  * set pertanyaan: draft -> persetujuan pasangan (kalau menyentuh item yang bukan milik pengusul) -> publish, berlaku periode berikutnya.
  var CJ_SKALA = {
    frekuensi: [
      { v: 4, label: 'Selalu', arti: 'Dilakukan setiap ada kesempatan' },
      { v: 3, label: 'Hampir selalu', arti: 'Sebagian besar kesempatan, sesekali terlewat' },
      { v: 2, label: 'Sedang', arti: 'Kadang dilakukan, kadang tidak' },
      { v: 1, label: 'Hampir tidak', arti: 'Jarang sekali dilakukan' },
      { v: 0, label: 'Tidak dilakukan', arti: 'Tidak dilakukan sama sekali' }
    ],
    kejadian: [
      { v: 'ya', label: 'Ya', arti: 'Dilakukan / terjadi' },
      { v: 'tidak', label: 'Tidak', arti: 'Seharusnya dilakukan, tapi tidak' },
      { v: 'belum', label: 'Belum muncul', arti: 'Situasinya belum terjadi, jadi tidak dinilai' }
    ]
  };
  var CJ_KESIMPULAN = {
    selaras: { label: 'Selaras', lanjut: 'Pertahankan' },
    hampir: { label: 'Hampir selaras', lanjut: 'Cukup dicatat' },
    perlu: { label: 'Perlu dibicarakan', lanjut: 'Masuk agenda check-in mingguan' }
  };
  var CJ_PERIODE = ['harian', 'mingguan', 'bulanan'];
  var CJ_KODE = { harian: 'H', mingguan: 'M', bulanan: 'B' };
  var CJ_DARI_KODE = { H: 'harian', M: 'mingguan', B: 'bulanan' };
  var CJ_CATATAN_MAKS = 280;
  var CJ_MAKS_ITEM = 60;
  var CJ_MUNDUR = { harian: 7, mingguan: 2, bulanan: 1 };   // isian boleh menyusul: 7 hari / 2 minggu / 1 bulan ke belakang
  var CJ_SESI_MENIT = 30;

  function cjQ(id, periode, teks, o) {
    var q = { id: id, teks: teks, periode: periode, jenis: 'bersama', skala: 'frekuensi', wajib: false, tampil: false, catatan: true,
      privat: false, observer: false, sumber: '', topik: false, penanda: false, milik: 'bersama', bawaan: true };
    Object.keys(o || {}).forEach(function (k) { q[k] = o[k]; });
    if (q.wajib) q.tampil = true;
    return q;
  }
  // Template bawaan (brief Couple Journaling, 24 Nov 2026). Item opsional tersembunyi sampai dimunculkan.
  var CJ_TEMPLATE = [
    cjQ('H1', 'harian', 'Hari ini saya merasa tenang', { wajib: true }),
    cjQ('H2', 'harian', 'Hari ini saya merasa didengar', { wajib: true }),
    cjQ('H3', 'harian', 'Ada hal yang ingin dibahas minggu ini?', { wajib: true, skala: 'kejadian', topik: true }),
    cjQ('H4', 'harian', 'Mengabari sesuai kesepakatan yang dibuat saat berjauhan', { skala: 'kejadian' }),
    cjQ('H5', 'harian', 'Janji kecil hari ini ditepati', { skala: 'kejadian' }),
    cjQ('H6', 'harian', 'Perawatan diri berjalan (obat, tidur, olahraga; pilih sendiri)', { skala: 'kejadian', jenis: 'personal', privat: true }),
    cjQ('H7', 'harian', 'Mood hari ini', { skala: 'otomatis', jenis: 'personal', sumber: 'mood', tampil: true, catatan: false }),
    cjQ('M1', 'mingguan', 'Satu topik tuntas sebelum ganti topik', { wajib: true }),
    cjQ('M2', 'mingguan', 'Pendengar merangkum ulang sebelum merespons', { wajib: true }),
    cjQ('M3', 'mingguan', 'Tiap masalah punya tindak lanjut dan PIC', { wajib: true }),
    cjQ('M4', 'mingguan', 'Target pengembangan diri saya', { wajib: true, jenis: 'personal', observer: true, sumber: 'target1' }),
    cjQ('M5', 'mingguan', 'Kritik disampaikan dengan fakta → dampak → permintaan'),
    cjQ('M6', 'mingguan', 'Tugas rumah tangga dilakukan'),
    cjQ('M7', 'mingguan', 'Berbagi progres pembelajaran', { skala: 'kejadian' }),
    cjQ('M8', 'mingguan', 'Waktu mandiri dihargai (tanpa telepon berulang)'),
    // tampil = ya, tapi hanya muncul kalau orangnya punya target kedua
    cjQ('M9', 'mingguan', 'Target pengembangan diri kedua', { jenis: 'personal', observer: true, sumber: 'target2', tampil: true }),
    cjQ('M10', 'mingguan', 'Ada kondisi berat minggu ini (misal perubahan obat)', { skala: 'kejadian', jenis: 'personal', privat: true, penanda: true }),
    cjQ('B1', 'bulanan', 'Keputusan rumah tangga diambil berimbang', { wajib: true }),
    cjQ('B2', 'bulanan', 'Langkah menuju harapan jangka panjang berjalan', { wajib: true }),
    cjQ('B3', 'bulanan', 'Daftar peran & keputusan rumah tangga ditinjau', { skala: 'kejadian' }),
    cjQ('B4', 'bulanan', 'Pengeluaran sesuai anggaran'),
    cjQ('B5', 'bulanan', 'Rekap target personal', { skala: 'otomatis', jenis: 'personal', sumber: 'rekap', tampil: true, catatan: false })
  ];
  // contoh pertanyaan tambahan (Atur pertanyaan > Tambah dari template)
  var CJ_TEMPLATE_TAMBAHAN = [
    { periode: 'harian', teks: 'Saya mengucapkan terima kasih ke pasangan', skala: 'kejadian', jenis: 'bersama' },
    { periode: 'harian', teks: 'Ada waktu berdua tanpa gawai', skala: 'kejadian', jenis: 'bersama' },
    { periode: 'harian', teks: 'Ibadah harian berjalan', skala: 'kejadian', jenis: 'personal' },
    { periode: 'mingguan', teks: 'Ada waktu berkualitas berdua (kencan, jalan, ngobrol panjang)', skala: 'kejadian', jenis: 'bersama' },
    { periode: 'mingguan', teks: 'Pengasuhan anak terasa terbagi adil', skala: 'frekuensi', jenis: 'bersama' },
    { periode: 'mingguan', teks: 'Saling menginspirasi lewat bidang keahlian masing-masing', skala: 'frekuensi', jenis: 'bersama' },
    { periode: 'mingguan', teks: 'Ibadah atau aktivitas spiritual bersama', skala: 'frekuensi', jenis: 'bersama' },
    { periode: 'bulanan', teks: 'Silaturahmi dengan keluarga besar terjaga', skala: 'frekuensi', jenis: 'bersama' },
    { periode: 'bulanan', teks: 'Rencana keuangan ditinjau bersama', skala: 'kejadian', jenis: 'bersama' },
    { periode: 'bulanan', teks: 'Ada waktu istirahat/liburan yang cukup', skala: 'frekuensi', jenis: 'bersama' }
  ];
  function cjTemplate() { return CJ_TEMPLATE.map(function (q) { return clone(q); }); }
  function cjBawaan(id) { for (var i = 0; i < CJ_TEMPLATE.length; i++) if (CJ_TEMPLATE[i].id === id) return CJ_TEMPLATE[i]; return null; }
  // item bawaan yang perilakunya khusus (target, mood, rekap, topik, penanda): skala/periode/jenis tidak bisa diubah
  function cjKhusus(q) { return !!(q.sumber || q.topik || q.penanda || q.observer); }

  // ---- periode ----
  function cjMinggu(iso) {   // ISO 8601: minggu mulai Senin, minggu ke-1 memuat Kamis pertama
    var p = iso.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    var h = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - h);
    var y = d.getUTCFullYear(), w = Math.ceil(((d - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7);
    return y + '-W' + (w < 10 ? '0' : '') + w;
  }
  function cjSenin(w) {
    var y = +w.slice(0, 4), n = +w.slice(6), j4 = new Date(Date.UTC(y, 0, 4)), h = j4.getUTCDay() || 7;
    return addDays(j4.toISOString().slice(0, 10), 1 - h + (n - 1) * 7);
  }
  function cjHariDalam(w) { var s = cjSenin(w), out = []; for (var i = 0; i < 7; i++) out.push(addDays(s, i)); return out; }
  function cjMingguGeser(w, n) { return cjMinggu(addDays(cjSenin(w), 7 * n)); }
  function cjBulanGeser(m, n) {
    var y = +m.slice(0, 4), b = +m.slice(5, 7) - 1 + n;
    y += Math.floor(b / 12); b = ((b % 12) + 12) % 12;
    return y + '-' + (b < 9 ? '0' : '') + (b + 1);
  }
  function cjBulanDariMinggu(w) { return addDays(cjSenin(w), 3).slice(0, 7); }   // bulan hari Kamis
  function cjMingguDalamBulan(m) {
    var out = [], w = cjMinggu(m + '-01');
    if (cjBulanDariMinggu(w) < m) w = cjMingguGeser(w, 1);
    while (cjBulanDariMinggu(w) === m) { out.push(w); w = cjMingguGeser(w, 1); }
    return out;
  }
  function isMinggu(s) { return typeof s === 'string' && /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/.test(s); }
  // 'H:2026-11-24' -> { periode:'harian', nilai:'2026-11-24' }
  function cjUraiKunci(k) {
    k = String(k || ''); var kode = k.slice(0, 1), nilai = k.slice(2), periode = CJ_DARI_KODE[kode];
    if (k.charAt(1) !== ':' || !periode) return null;
    if (periode === 'harian' && !isDate(nilai)) return null;
    if (periode === 'mingguan' && !isMinggu(nilai)) return null;
    if (periode === 'bulanan' && !isMonth(nilai)) return null;
    return { periode: periode, nilai: nilai };
  }
  function cjSekarang(periode, today) { return periode === 'harian' ? today : periode === 'mingguan' ? cjMinggu(today) : today.slice(0, 7); }
  function cjBerikut(periode, today) {
    return periode === 'harian' ? addDays(today, 1) : periode === 'mingguan' ? cjMingguGeser(cjMinggu(today), 1) : cjBulanGeser(today.slice(0, 7), 1);
  }
  function cjMundur(periode, today) {
    var n = CJ_MUNDUR[periode];
    return periode === 'harian' ? addDays(today, -n) : periode === 'mingguan' ? cjMingguGeser(cjMinggu(today), -n) : cjBulanGeser(today.slice(0, 7), -n);
  }

  // ---- set pertanyaan ----
  // sets: daftar versi terbit { versi, pertanyaan, berlaku: {harian, mingguan, bulanan} }. Set yang berlaku untuk periode itu.
  function cjSetUntuk(sets, periode, nilai) {
    var s = (sets || []).slice().sort(function (a, b) { return a.versi - b.versi; }), hit = s[0] || null;
    s.forEach(function (x) { if (x.berlaku && x.berlaku[periode] <= nilai) hit = x; });
    return hit;
  }
  function cjPunyaTarget(targets, uid, sumber) {
    var t = targets && targets[uid];
    if (sumber === 'target1') return !!(t && t.t1 && t.t1.teks);
    if (sumber === 'target2') return !!(t && t.t2 && t.t2.teks);
    return true;
  }
  // pertanyaan yang dijawab uid untuk dirinya sendiri
  function cjItem(set, periode, uid, targets) {
    return ((set && set.pertanyaan) || []).filter(function (q) {
      return q.tampil && q.periode === periode && (q.milik === 'bersama' || q.milik === uid) && cjPunyaTarget(targets, uid, q.sumber);
    });
  }
  // pertanyaan personal milik pasangan yang dinilai uid sebagai observer
  function cjItemObserver(set, periode, pasanganId, targets) {
    if (!pasanganId) return [];
    return ((set && set.pertanyaan) || []).filter(function (q) {
      return q.tampil && q.observer && q.periode === periode && (q.milik === 'bersama' || q.milik === pasanganId) && cjPunyaTarget(targets, pasanganId, q.sumber);
    });
  }
  function cjTeksItem(q, targets, uid) {   // teks M4/M9 = target orangnya
    var t = targets && targets[uid];
    if (q.sumber === 'target1' && t && t.t1 && t.t1.teks) return t.t1.teks;
    if (q.sumber === 'target2' && t && t.t2 && t.t2.teks) return t.t2.teks;
    return q.teks;
  }
  function cjNilaiValid(q, v) {
    if (q.skala === 'frekuensi') return typeof v === 'number' && v >= 0 && v <= 4 && Math.floor(v) === v;
    if (q.skala === 'kejadian') return q.topik ? (v === 'ya' || v === 'tidak') : (v === 'ya' || v === 'tidak' || v === 'belum');
    return false;
  }
  function cjLabelNilai(q, v) {
    var sk = CJ_SKALA[q.skala] || [];
    for (var i = 0; i < sk.length; i++) if (sk[i].v === v) return sk[i].label;
    return '';
  }
  // selisih kategori diri vs pasangan -> selaras | hampir | perlu
  function cjKesimpulan(diri, pasangan) {
    if (typeof diri !== 'number' || typeof pasangan !== 'number') return '';
    var d = Math.abs(diri - pasangan);
    return d === 0 ? 'selaras' : d === 1 ? 'hampir' : 'perlu';
  }
  // bandingkan item personal (observer) dua isian mingguan/bulanan: isi[uid] = isian uid (bentuk view)
  function cjBanding(set, periode, isi, ids, targets) {
    var out = [];
    ids.forEach(function (uid) {
      var lain = ids[0] === uid ? ids[1] : ids[0];
      cjItemObserver(set, periode, uid, targets).forEach(function (q) {
        var a = isi[uid] && isi[uid].jawaban && isi[uid].jawaban[q.id], b = isi[lain] && isi[lain].observer && isi[lain].observer[q.id];
        if (!a || !b) return;
        out.push({ qid: q.id, pemilik: uid, teks: cjTeksItem(q, targets, uid), diri: a.n, pasangan: b.n, hasil: cjKesimpulan(a.n, b.n) });
      });
    });
    return out;
  }
  function cjSamaItem(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  // perubahan draft menyentuh item yang bukan milik pengusul? -> perlu persetujuan pasangan
  function cjPerluSetuju(baru, lama, oleh) {
    var ma = {}, mb = {}, ids = {};
    (lama || []).forEach(function (q) { ma[q.id] = q; ids[q.id] = 1; });
    (baru || []).forEach(function (q) { mb[q.id] = q; ids[q.id] = 1; });
    var urutLama = (lama || []).filter(function (q) { return q.milik !== oleh; }).map(function (q) { return q.id; }).join(',');
    var urutBaru = (baru || []).filter(function (q) { return q.milik !== oleh; }).map(function (q) { return q.id; }).join(',');
    if (urutLama !== urutBaru) return true;
    return Object.keys(ids).some(function (id) {
      var a = ma[id], b = mb[id];
      if (a && b && cjSamaItem(a, b)) return false;
      return (a && a.milik !== oleh) || (b && b.milik !== oleh);
    });
  }
  // bersihkan satu pertanyaan dari app. lama = versi sebelumnya (id sama) kalau ada.
  function cjBersihItem(q, lama, oleh, ids) {
    if (!q || typeof q !== 'object') throw err('Pertanyaan tidak valid');
    var id = String(q.id || ''), b = cjBawaan(id), teks = String(q.teks || '').replace(/\s+/g, ' ').trim();
    if (!b && !/^q-[a-z0-9]{3,16}$/.test(id)) throw err('ID pertanyaan tidak valid');
    if (!teks) throw err('Teks pertanyaan tidak boleh kosong');
    if (teks.length > 160) throw err('Teks pertanyaan maksimal 160 karakter');
    var o;
    if (b) {
      o = clone(b);
      if (!cjKhusus(b)) {
        if (CJ_PERIODE.indexOf(q.periode) >= 0) o.periode = q.periode;
        if (q.skala === 'frekuensi' || q.skala === 'kejadian') o.skala = q.skala;
        if (q.jenis === 'bersama' || q.jenis === 'personal') o.jenis = q.jenis;
      }
      o.privat = b.privat || (o.jenis === 'personal' && bool(q.privat));
    } else {
      if (CJ_PERIODE.indexOf(q.periode) < 0) throw err('Frekuensi pertanyaan tidak valid');
      if (q.skala !== 'frekuensi' && q.skala !== 'kejadian') throw err('Skala pertanyaan tidak valid');
      if (q.jenis !== 'bersama' && q.jenis !== 'personal') throw err('Jenis pertanyaan tidak valid');
      var milik = lama ? lama.milik : (q.milik === oleh ? oleh : 'bersama');
      if (milik !== 'bersama' && ids.indexOf(milik) < 0) milik = 'bersama';
      o = cjQ(id, q.periode, teks, { skala: q.skala, jenis: q.jenis, milik: milik, bawaan: false });
      o.privat = o.jenis === 'personal' && bool(q.privat);
      o.observer = o.jenis === 'personal' && o.skala === 'frekuensi' && !o.privat && bool(q.observer);
    }
    o.teks = teks;
    o.tampil = bool(q.tampil);
    o.catatan = o.skala === 'otomatis' ? false : (o.topik ? true : bool(q.catatan));
    return o;
  }
  function cjBersihSet(list, lama, oleh, ids) {
    if (!Array.isArray(list)) throw err('Daftar pertanyaan tidak valid');
    if (list.length > CJ_MAKS_ITEM) throw err('Maksimal ' + CJ_MAKS_ITEM + ' pertanyaan');
    var ml = {}; (lama || []).forEach(function (q) { ml[q.id] = q; });
    var lihat = {}, out = list.map(function (q) {
      var x = cjBersihItem(q, ml[q && q.id], oleh, ids);
      if (lihat[x.id]) throw err('Ada pertanyaan ganda');
      lihat[x.id] = 1;
      return x;
    });
    // item bawaan tidak bisa dihapus, hanya disembunyikan
    CJ_TEMPLATE.forEach(function (b) { if (!lihat[b.id]) { var x = clone(ml[b.id] || b); x.tampil = false; out.push(x); } });
    return out;
  }

  // ---- baris ----
  function cjBaca(row) { if (!row || row.dihapus) return null; try { return JSON.parse(row.isi || '{}'); } catch (e) { return {}; } }
  function cjPut(store, db, id, jenis, pemilik, kunci, isi, nowIso) {
    var ex = byId(db.JurnalPasangan || [])[id];
    var row = { id: id, jenis: jenis, pemilik: pemilik, kunci: kunci, isi: JSON.stringify(isi), dibuat: ex && !ex.dihapus && ex.dibuat ? ex.dibuat : nowIso, diubah: nowIso, dihapus: '' };
    store.upsert('JurnalPasangan', row);
    db.JurnalPasangan = (db.JurnalPasangan || []).filter(function (r) { return r.id !== id; }).concat([row]);
    return row;
  }
  function cjHapus(store, db, id, nowIso) {
    var ex = byId(db.JurnalPasangan || [])[id];
    if (!ex || ex.dihapus) return;
    var row = { id: id, jenis: ex.jenis, pemilik: ex.pemilik, kunci: ex.kunci, isi: '', dibuat: ex.dibuat, diubah: nowIso, dihapus: nowIso };
    store.upsert('JurnalPasangan', row);
    db.JurnalPasangan = (db.JurnalPasangan || []).filter(function (r) { return r.id !== id; }).concat([row]);
  }
  function cjAmbil(db, id) { return cjBaca(byId(db.JurnalPasangan || [])[id]); }
  function cjSemua(db, jenis) {
    return (db.JurnalPasangan || []).filter(function (r) { return r.jenis === jenis && !r.dihapus; })
      .map(function (r) { var o = cjBaca(r) || {}; o._id = r.id; o._pemilik = r.pemilik; o._kunci = r.kunci; o._diubah = r.diubah; return o; });
  }
  function cjPasanganDari(db, uid) { return (db.Users || []).filter(function (u) { return u.id !== uid; })[0] || null; }
  function cjSets(db) {
    return cjSemua(db, 'set').map(function (s) { return { versi: num(s.versi), pertanyaan: s.pertanyaan || [], berlaku: s.berlaku || {}, oleh: s.oleh || '', disetujui: s.disetujui || '', terbit_at: s.terbit_at || '' }; })
      .sort(function (a, b) { return a.versi - b.versi; });
  }
  function cjTargets(db) {
    var t = {}; cjSemua(db, 'target').forEach(function (x) { t[x._pemilik] = { t1: x.t1 || null, t2: x.t2 || null, riwayat: x.riwayat || [] }; });
    return t;
  }
  function cjPref(db, uid) { var p = cjAmbil(db, 'cj|pref|' + uid) || {}; return { setuju: p.setuju || '', bagikan_mood: !!p.bagikan_mood }; }
  function cjAktif(db, uid) {
    var ps = cjPasanganDari(db, uid);
    return !!(ps && cjPref(db, uid).setuju && cjPref(db, ps.id).setuju);
  }
  // isian dalam bentuk yang boleh dilihat viewer
  function cjSaringIsian(row, viewer, sets, prefPemilik) {
    var o = cjBaca(row); if (!o) return null;
    var k = cjUraiKunci(row.kunci); if (!k) return null;
    var set = cjSetUntuk(sets, k.periode, k.nilai), pq = {};
    ((set && set.pertanyaan) || []).forEach(function (q) { pq[q.id] = q; });
    var berat = Object.keys(o.jawaban || {}).some(function (id) { return pq[id] && pq[id].penanda && o.jawaban[id] && o.jawaban[id].n === 'ya'; });
    var v = { id: row.id, pemilik: row.pemilik, kunci: row.kunci, periode: k.periode, nilai: k.nilai, selesai_at: o.selesai_at || '', terisi: !!o.selesai_at,
      dibagikan: !!o.dibagikan, berat: berat, diubah: row.diubah };
    if (row.pemilik === viewer) { v.jawaban = o.jawaban || {}; v.observer = o.observer || {}; v.mood = o.mood || 0; return v; }
    var boleh = k.periode === 'harian' ? !!(o.dibagikan && o.selesai_at) : !!o.selesai_at;
    if (!boleh) return v;   // hanya status: sudah/belum mengisi
    v.jawaban = {};
    Object.keys(o.jawaban || {}).forEach(function (id) { if (pq[id] && !pq[id].privat) v.jawaban[id] = o.jawaban[id]; });
    v.observer = o.observer || {};
    v.mood = prefPemilik.bagikan_mood ? (o.mood || 0) : 0;
    return v;
  }
  function cjView(db, user, nowIso) {
    var today = nowIso.slice(0, 10), ps = cjPasanganDari(db, user.id), aku = cjPref(db, user.id), dia = ps ? cjPref(db, ps.id) : { setuju: '', bagikan_mood: false };
    var v = {
      today: today, minggu: cjMinggu(today), bulan: today.slice(0, 7),
      aktif: cjAktif(db, user.id),
      saya: { id: user.id, nama: user.nama, setuju: aku.setuju, bagikan_mood: aku.bagikan_mood },
      pasangan: ps ? { id: ps.id, nama: ps.nama, setuju: dia.setuju, bagikan_mood: dia.bagikan_mood, ada: true } : { id: '', nama: 'Pasangan', setuju: '', ada: false }
    };
    if (!v.aktif) return v;
    var atur = cjAmbil(db, 'cj|atur') || {}, sets = cjSets(db), draft = cjAmbil(db, 'cj|draft');
    v.fondasi = atur.fondasi || { tujuan: '', visi: '', misi: [] };
    v.hari = atur.hari == null ? 0 : num(atur.hari);
    v.konselor = atur.konselor || { nama: '', kontak: '' };
    v.atur_oleh = atur.oleh || ''; v.atur_diubah = atur.diubah || '';
    v.sets = sets;
    if (draft) {
      var akhir = sets[sets.length - 1];
      v.draft = { pertanyaan: draft.pertanyaan || [], oleh: draft.oleh || '', diubah: draft.diubah || '', dari_versi: num(draft.dari_versi),
        setuju_oleh: draft.setuju_oleh || '', perlu_setuju: cjPerluSetuju(draft.pertanyaan, akhir ? akhir.pertanyaan : [], draft.oleh) };
    } else v.draft = null;
    v.target = cjTargets(db);
    var prefPs = dia;
    v.isian = (db.JurnalPasangan || []).filter(function (r) { return r.jenis === 'isian' && !r.dihapus && (r.pemilik === user.id || (ps && r.pemilik === ps.id)); })
      .map(function (r) { return cjSaringIsian(r, user.id, sets, r.pemilik === user.id ? aku : prefPs); }).filter(Boolean);
    v.topik = cjSemua(db, 'topik').map(function (t) { t.id = t._id; delete t._id; delete t._pemilik; delete t._kunci; return t; });
    v.sesi = cjSemua(db, 'sesi').map(function (s) { s.minggu = s._kunci; delete s._id; delete s._pemilik; delete s._kunci; return s; });
    v.bulanan = cjSemua(db, 'bulan').map(function (b) { b.bulan = b._kunci; delete b._id; delete b._pemilik; delete b._kunci; return b; });
    return v;
  }
  function cjTeks(s, maks, nama) {
    var t = String(s == null ? '' : s).trim();
    if (t.length > maks) throw err((nama || 'Catatan') + ' maksimal ' + maks + ' karakter');
    return t;
  }
  function cjAksi(store, db, user, action, payload, nowIso) {
    var today = nowIso.slice(0, 10), ps = cjPasanganDari(db, user.id), ids = [user.id].concat(ps ? [ps.id] : []);
    function selesai() { return cjView(db, user, nowIso); }
    function wajibAktif() { if (!cjAktif(db, user.id)) throw err('Couple Journaling belum aktif. Kedua pasangan perlu menyetujui dulu.'); }

    if (action === 'cj.state') return selesai();

    if (action === 'cj.setuju') {
      if (!ps) throw err('Belum ada akun pasangan. Minta admin membuatkan akun dulu.');
      var pref = cjPref(db, user.id);
      pref.setuju = bool(payload.setuju) ? (pref.setuju || nowIso) : '';
      cjPut(store, db, 'cj|pref|' + user.id, 'pref', user.id, '', pref, nowIso);
      // pertama kali aktif: terbitkan template bawaan, berlaku mulai hari ini
      if (cjAktif(db, user.id) && !cjSets(db).length) {
        cjPut(store, db, 'cj|set|1', 'set', '', '1', { versi: 1, pertanyaan: cjTemplate(), oleh: user.id, disetujui: 'template',
          terbit_at: nowIso, berlaku: { harian: today, mingguan: cjMinggu(today), bulanan: today.slice(0, 7) } }, nowIso);
      }
      return selesai();
    }
    if (action === 'cj.pref') {
      var pf = cjPref(db, user.id);
      if ('bagikan_mood' in payload) pf.bagikan_mood = bool(payload.bagikan_mood);
      cjPut(store, db, 'cj|pref|' + user.id, 'pref', user.id, '', pf, nowIso);
      return selesai();
    }

    wajibAktif();
    var sets = cjSets(db), targets = cjTargets(db);

    if (action === 'cj.fondasi') {
      var atur = cjAmbil(db, 'cj|atur') || {};
      if (payload.fondasi) {
        var f = payload.fondasi, misi = Array.isArray(f.misi) ? f.misi : [];
        if (misi.length > 6) throw err('Misi maksimal 6 butir');
        atur.fondasi = { tujuan: cjTeks(f.tujuan, 200, 'Tujuan'), visi: cjTeks(f.visi, 200, 'Visi'),
          misi: misi.map(function (m) { return cjTeks(m, 200, 'Misi'); }).filter(Boolean) };
      }
      if ('hari' in payload) {
        var hr = num(payload.hari);
        if (hr < 0 || hr > 6 || Math.floor(hr) !== hr) throw err('Hari check-in tidak valid');
        atur.hari = hr;
      }
      if (payload.konselor) atur.konselor = { nama: cjTeks(payload.konselor.nama, 80, 'Nama konselor'), kontak: cjTeks(payload.konselor.kontak, 80, 'Kontak konselor') };
      atur.oleh = user.id; atur.diubah = nowIso;
      cjPut(store, db, 'cj|atur', 'atur', '', '', atur, nowIso);
      return selesai();
    }

    if (action === 'cj.target') {
      var lamaT = cjAmbil(db, 'cj|target|' + user.id) || {}, baruT = { t1: lamaT.t1 || null, t2: lamaT.t2 || null, riwayat: lamaT.riwayat || [] };
      ['t1', 't2'].forEach(function (k) {
        if (!(k in payload)) return;
        var teks = cjTeks(payload[k], 120, 'Target');
        var cur = baruT[k];
        if (cur && cur.teks === teks) return;
        if (cur && cur.teks) baruT.riwayat = baruT.riwayat.concat([{ slot: k, teks: cur.teks, sejak: cur.sejak, sampai: today }]).slice(-20);
        baruT[k] = teks ? { teks: teks, sejak: today } : null;
      });
      if (!baruT.t1 && baruT.t2) { baruT.t1 = baruT.t2; baruT.t2 = null; }
      cjPut(store, db, 'cj|target|' + user.id, 'target', user.id, '', baruT, nowIso);
      return selesai();
    }

    if (action === 'cj.isi') {
      var k = cjUraiKunci(payload.kunci);
      if (!k) throw err('Periode isian tidak valid');
      if (k.nilai > cjSekarang(k.periode, today)) throw err('Belum bisa mengisi periode yang akan datang');
      if (k.nilai < cjMundur(k.periode, today)) throw err('Periode ini sudah lewat terlalu lama untuk diisi');
      var set = cjSetUntuk(sets, k.periode, k.nilai);
      var items = cjItem(set, k.periode, user.id, targets), obsItems = cjItemObserver(set, k.periode, ps && ps.id, targets);
      var idIsi = 'cj|isi|' + user.id + '|' + CJ_KODE[k.periode] + ':' + k.nilai;
      var lamaI = cjAmbil(db, idIsi) || {};
      function bersihJawaban(src, daftar) {
        var out = {}; src = src && typeof src === 'object' ? src : {};
        daftar.forEach(function (q) {
          if (q.skala === 'otomatis') return;
          var a = src[q.id]; if (!a || typeof a !== 'object') return;
          var n = q.skala === 'frekuensi' && typeof a.n === 'string' && a.n !== '' ? Number(a.n) : a.n;
          if (!cjNilaiValid(q, n)) return;
          var c = q.catatan ? cjTeks(a.c, CJ_CATATAN_MAKS, 'Catatan') : '';
          out[q.id] = c ? { n: n, c: c } : { n: n };
        });
        return out;
      }
      var jaw = bersihJawaban(payload.jawaban, items), obs = bersihJawaban(payload.observer, obsItems);
      var mood = 0;
      if (k.periode === 'harian' && items.some(function (q) { return q.sumber === 'mood'; })) {
        mood = num(payload.mood); if (mood < 1 || mood > 5 || Math.floor(mood) !== mood) mood = 0;
      }
      var tutup = bool(payload.selesai) || !!lamaI.selesai_at;
      if (tutup) {
        var kurang = items.filter(function (q) { return q.wajib && q.skala !== 'otomatis' && !jaw[q.id]; });
        if (kurang.length) throw err('Lengkapi dulu: ' + cjTeksItem(kurang[0], targets, user.id));
        if (obsItems.some(function (q) { return q.wajib && !obs[q.id]; })) throw err('Lengkapi dulu penilaianmu untuk target pasangan');
        var topikQ = items.filter(function (q) { return q.topik; })[0];
        if (topikQ && jaw[topikQ.id] && jaw[topikQ.id].n === 'ya' && !jaw[topikQ.id].c) throw err('Tulis singkat hal yang ingin dibahas');
      }
      cjPut(store, db, idIsi, 'isian', user.id, CJ_KODE[k.periode] + ':' + k.nilai,
        { jawaban: jaw, observer: obs, mood: mood, selesai_at: tutup ? (lamaI.selesai_at || nowIso) : '', dibagikan: !!lamaI.dibagikan }, nowIso);
      // H3: "ada yang ingin dibahas" -> antrian topik check-in minggu itu
      if (k.periode === 'harian') {
        items.filter(function (q) { return q.topik; }).forEach(function (q) {
          var idT = 'cj|topik|h|' + user.id + '|' + k.nilai, lamaTp = cjAmbil(db, idT), a = jaw[q.id];
          if (a && a.n === 'ya' && a.c && tutup) {
            if (lamaTp && lamaTp.status !== 'antri') return;
            cjPut(store, db, idT, 'topik', user.id, cjMinggu(k.nilai), { judul: a.c, dari: user.id, sumber: 'harian', tanggal: k.nilai,
              minggu: cjMinggu(k.nilai), status: 'antri', dibuat: lamaTp ? lamaTp.dibuat : nowIso }, nowIso);
          } else if (lamaTp && lamaTp.status === 'antri') cjHapus(store, db, idT, nowIso);
        });
      }
      // mingguan: dua-duanya selesai -> beda persepsi >= 2 tingkat otomatis masuk agenda minggu berikutnya
      if (k.periode === 'mingguan' && tutup && ps) {
        var isiPs = cjAmbil(db, 'cj|isi|' + ps.id + '|M:' + k.nilai);
        if (isiPs && isiPs.selesai_at) {
          var isiMap = {}; isiMap[user.id] = cjAmbil(db, idIsi); isiMap[ps.id] = isiPs;
          cjBanding(set, 'mingguan', isiMap, [user.id, ps.id], targets).forEach(function (b) {
            var idA = 'cj|topik|a|' + k.nilai + '|' + b.qid + '|' + b.pemilik, ada = cjAmbil(db, idA), mgBerikut = cjMingguGeser(k.nilai, 1);
            var nama = b.pemilik === user.id ? user.nama : ps.nama;
            if (b.hasil === 'perlu') {
              if (ada) return;
              cjPut(store, db, idA, 'topik', '', mgBerikut, { judul: 'Target ' + nama + ': "' + b.teks + '"', dari: '', sumber: 'selisih', qid: b.qid, target_milik: b.pemilik,
                minggu: mgBerikut, dari_minggu: k.nilai, status: 'antri', dibuat: nowIso }, nowIso);
            } else if (ada && ada.status === 'antri') cjHapus(store, db, idA, nowIso);
          });
        }
      }
      return selesai();
    }

    if (action === 'cj.bagikan') {
      var w = String(payload.minggu || '');
      if (!isMinggu(w)) throw err('Minggu tidak valid');
      var hari = cjHariDalam(w), on = payload.bagikan !== false;
      hari.forEach(function (d) {
        var idH = 'cj|isi|' + user.id + '|H:' + d, isiH = cjAmbil(db, idH);
        if (!isiH || !!isiH.dibagikan === on) return;
        isiH.dibagikan = on;
        cjPut(store, db, idH, 'isian', user.id, 'H:' + d, isiH, nowIso);
      });
      return selesai();
    }

    if (action === 'cj.topik') {   // topik manual
      var tid = String(payload.id || '');
      if (!/^[a-z0-9-]{4,40}$/.test(tid)) throw err('ID topik tidak valid');
      var judul = cjTeks(payload.judul, 160, 'Topik');
      if (!judul) throw err('Tulis topiknya dulu');
      var idM = 'cj|topik|m|' + tid, exM = cjAmbil(db, idM), mg = isMinggu(payload.minggu) ? payload.minggu : cjMinggu(today);
      if (exM && exM.dari !== user.id) throw err('Topik ini dibuat pasangan');
      cjPut(store, db, idM, 'topik', user.id, mg, { judul: judul, dari: user.id, sumber: 'manual', minggu: mg, status: exM ? exM.status : 'antri',
        dibuat: exM ? exM.dibuat : nowIso }, nowIso);
      return selesai();
    }

    if (action === 'cj.topik.update') {
      var idU = String(payload.id || ''), row = byId(db.JurnalPasangan || [])[idU], tp = cjBaca(row);
      if (!tp || row.jenis !== 'topik') throw err('Topik tidak ditemukan');
      ['fakta', 'dampak', 'permintaan', 'rangkum', 'tindakan'].forEach(function (f) { if (f in payload) tp[f] = cjTeks(payload[f], CJ_CATATAN_MAKS, 'Isian'); });
      if ('pic' in payload) {
        var pic = String(payload.pic || '');
        if (pic && pic !== 'berdua' && ids.indexOf(pic) < 0) throw err('PIC tidak valid');
        tp.pic = pic;
      }
      if ('tenggat' in payload) {
        var tg = String(payload.tenggat || '');
        if (tg && !isDate(tg)) throw err('Tenggat tidak valid');
        tp.tenggat = tg;
      }
      if ('status' in payload) {
        var st = String(payload.status);
        if (['antri', 'dibahas', 'ditunda'].indexOf(st) < 0) throw err('Status topik tidak valid');
        if (st === 'dibahas' && (!tp.tindakan || !tp.pic)) throw err('Isi tindak lanjut dan PIC dulu');
        tp.status = st;
        if (st === 'dibahas') { tp.dibahas_at = nowIso; tp.dibahas_minggu = cjMinggu(today); }
      }
      if (payload.hapus) {
        if (tp.dari !== user.id || tp.status === 'dibahas') throw err('Hanya pembuat yang bisa menghapus topik yang belum dibahas');
        cjHapus(store, db, idU, nowIso);
        return selesai();
      }
      tp.diubah_oleh = user.id;
      cjPut(store, db, idU, 'topik', row.pemilik, row.kunci, tp, nowIso);
      return selesai();
    }

    if (action === 'cj.sesi') {
      var ws = String(payload.minggu || '');
      if (!isMinggu(ws) || ws > cjMinggu(today) || ws < cjMingguGeser(cjMinggu(today), -CJ_MUNDUR.mingguan)) throw err('Minggu check-in tidak valid');
      var idS = 'cj|sesi|' + ws, ss = cjAmbil(db, idS), aks = String(payload.aksi || '');
      if (aks === 'mulai') {
        if (ss && ss.selesai_at) return selesai();
        cjPut(store, db, idS, 'sesi', '', ws, ss || { mulai_at: nowIso, mulai_oleh: user.id, menit: CJ_SESI_MENIT }, nowIso);
      } else if (aks === 'selesai') {
        if (!ss) throw err('Check-in belum dimulai');
        if (!ss.selesai_at) {
          ss.selesai_at = nowIso; ss.selesai_oleh = user.id;
          ss.durasi = Math.max(1, Math.round((Date.parse(nowIso) - Date.parse(ss.mulai_at)) / 60000)) || 1;
          ss.topik_dibahas = cjSemua(db, 'topik').filter(function (t) { return t.status === 'dibahas' && t.dibahas_minggu === cjMinggu(today); }).length;
          cjPut(store, db, idS, 'sesi', '', ws, ss, nowIso);
        }
      } else if (aks === 'batal') {
        if (ss && !ss.selesai_at) cjHapus(store, db, idS, nowIso);
      } else throw err('Aksi check-in tidak dikenal');
      return selesai();
    }

    if (action === 'cj.bulan') {
      var bl = String(payload.bulan || '');
      if (!isMonth(bl) || bl > today.slice(0, 7) || bl < cjBulanGeser(today.slice(0, 7), -CJ_MUNDUR.bulanan)) throw err('Bulan tidak valid');
      var idB = 'cj|bulan|' + bl, lb = cjAmbil(db, idB) || {};
      function daftarTeks(a, maks) {
        if (!Array.isArray(a)) return [];
        if (a.length > maks) throw err('Pilih maksimal ' + maks);
        return a.map(function (x) { return cjTeks(x, 160, 'Isian'); }).filter(Boolean);
      }
      var ob = { membaik: daftarTeks(payload.membaik, 2), fokus: daftarTeks(payload.fokus, 2), target: {}, konselor: '', catatan: cjTeks(payload.catatan, CJ_CATATAN_MAKS) };
      var tgt = payload.target && typeof payload.target === 'object' ? payload.target : {};
      ids.forEach(function (u) { var x = String(tgt[u] || ''); if (['tetap', 'ganti', 'naik'].indexOf(x) >= 0) ob.target[u] = x; });
      var ks = String(payload.konselor || '');
      if (ks && ['ya', 'tidak', 'nanti'].indexOf(ks) < 0) throw err('Pilihan konselor tidak valid');
      ob.konselor = ks;
      ob.oleh = user.id;
      ob.selesai_at = bool(payload.selesai) ? (lb.selesai_at || nowIso) : (lb.selesai_at || '');
      if (bool(payload.selesai) && (!ob.fokus.length || !ob.konselor)) throw err('Pilih fokus bulan depan dan jawab soal konselor dulu');
      cjPut(store, db, idB, 'bulan', '', bl, ob, nowIso);
      return selesai();
    }

    if (action === 'cj.draft') {
      var akhirSet = sets[sets.length - 1], lamaD = cjAmbil(db, 'cj|draft');
      var aks2 = String(payload.aksi || 'simpan');
      if (aks2 === 'simpan') {
        var bersih = cjBersihSet(payload.pertanyaan, (lamaD && lamaD.pertanyaan) || (akhirSet ? akhirSet.pertanyaan : []), user.id, ids);
        cjPut(store, db, 'cj|draft', 'draft', '', '', { pertanyaan: bersih, oleh: user.id, diubah: nowIso, dari_versi: akhirSet ? akhirSet.versi : 0, setuju_oleh: '' }, nowIso);
      } else if (aks2 === 'pulihkan') {
        var vs = num(payload.versi), sv = sets.filter(function (s) { return s.versi === vs; })[0];
        if (!sv) throw err('Versi tidak ditemukan');
        cjPut(store, db, 'cj|draft', 'draft', '', '', { pertanyaan: sv.pertanyaan, oleh: user.id, diubah: nowIso, dari_versi: akhirSet ? akhirSet.versi : 0, setuju_oleh: '', pulih_dari: vs }, nowIso);
      } else if (aks2 === 'setuju') {
        if (!lamaD) throw err('Tidak ada draft');
        if (lamaD.oleh === user.id) throw err('Persetujuan diberikan oleh pasangan');
        lamaD.setuju_oleh = user.id; lamaD.setuju_at = nowIso;
        cjPut(store, db, 'cj|draft', 'draft', '', '', lamaD, nowIso);
      } else if (aks2 === 'batal') {
        cjHapus(store, db, 'cj|draft', nowIso);
      } else if (aks2 === 'publish') {
        if (!lamaD) throw err('Tidak ada draft');
        var perlu = cjPerluSetuju(lamaD.pertanyaan, akhirSet ? akhirSet.pertanyaan : [], lamaD.oleh);
        if (perlu && (!lamaD.setuju_oleh || lamaD.setuju_oleh === lamaD.oleh)) throw err('Perubahan item Bersama perlu persetujuan pasangan dulu');
        if (!perlu && lamaD.oleh !== user.id) throw err('Perubahan ini hanya bisa diterbitkan pemiliknya');
        // belum ada isian sama sekali: langsung berlaku. Selain itu mulai periode berikutnya agar data lama tetap sebanding.
        var segar = !(db.JurnalPasangan || []).some(function (r) { return r.jenis === 'isian' && !r.dihapus; });
        var berlaku = {};
        CJ_PERIODE.forEach(function (p) { berlaku[p] = segar ? cjSekarang(p, today) : cjBerikut(p, today); });
        var versi = (akhirSet ? akhirSet.versi : 0) + 1;
        cjPut(store, db, 'cj|set|' + versi, 'set', '', String(versi), { versi: versi, pertanyaan: lamaD.pertanyaan, oleh: lamaD.oleh,
          disetujui: perlu ? lamaD.setuju_oleh : '', terbit_at: nowIso, berlaku: berlaku }, nowIso);
        cjHapus(store, db, 'cj|draft', nowIso);
      } else throw err('Aksi draft tidak dikenal');
      return selesai();
    }

    if (action === 'cj.hapus_saya') {   // hapus semua isian milikku (target & pengaturan bersama tetap)
      (db.JurnalPasangan || []).filter(function (r) { return r.jenis === 'isian' && r.pemilik === user.id && !r.dihapus; })
        .forEach(function (r) { cjHapus(store, db, r.id, nowIso); });
      return selesai();
    }
    throw err('Aksi tidak dikenal: ' + action);
  }
  var CJ = { SKALA: CJ_SKALA, KESIMPULAN: CJ_KESIMPULAN, PERIODE: CJ_PERIODE, KODE: CJ_KODE, CATATAN_MAKS: CJ_CATATAN_MAKS, MAKS_ITEM: CJ_MAKS_ITEM,
    SESI_MENIT: CJ_SESI_MENIT, MUNDUR: CJ_MUNDUR, TEMPLATE_TAMBAHAN: CJ_TEMPLATE_TAMBAHAN,
    template: cjTemplate, bawaan: cjBawaan, khusus: cjKhusus, minggu: cjMinggu, senin: cjSenin, hariDalam: cjHariDalam, mingguGeser: cjMingguGeser,
    bulanGeser: cjBulanGeser, bulanDariMinggu: cjBulanDariMinggu, mingguDalamBulan: cjMingguDalamBulan, uraiKunci: cjUraiKunci, sekarang: cjSekarang,
    berikut: cjBerikut, mundur: cjMundur, setUntuk: cjSetUntuk, item: cjItem, itemObserver: cjItemObserver, teksItem: cjTeksItem, nilaiValid: cjNilaiValid,
    labelNilai: cjLabelNilai, kesimpulan: cjKesimpulan, banding: cjBanding, perluSetuju: cjPerluSetuju, bersihSet: cjBersihSet, view: cjView };

  // ---------- API handler (dipakai server & mode demo) ----------
  // store: { all(table) -> array, upsert(table, obj) -> obj, calendar?: { upsert, remove } }
  // =====================================================================================================
  // ---------- Kantong Mini & Brangkas (claude/kantong-mini-brangkas-brief.md) ----------
  // Fitur tambahan dengan tabel sendiri; aksi km.* dan brangkas.*. Tidak mengubah tabel/aksi lama.
  // Hubungan ke dompet asli HANYA lewat baris Transfer ke "kantong virtual" (VK_KM + id, VK_BRANGKAS) yang tidak ada
  // di tabel Kantong. Akibatnya (tanpa mengubah computeSaldo/summarize): saldo dompet berubah, tapi bukan
  // pengeluaran/pemasukan, tidak memakai budget, dan tampil sebagai "Transfer keluar/masuk (tidak dihitung)".
  //  * keluar dari dompet: buku = buku kantong asal, kantong = kantong asli, kantong_tujuan = virtual
  //  * masuk ke dompet:    buku = '' (bukan milik buku mana pun), kantong = virtual, kantong_tujuan = kantong asli
  // Baris dompet ini bertanda sumber 'km' / 'brangkas' dan hanya bisa diubah lewat fiturnya.
  // Keuntungan pencairan Brangkas = Pemasukan kategori sistem "Hasil investasi" (dihitung sebagai pemasukan).
  var VK_KM = 'km:', VK_BRANGKAS = 'brangkas';
  var SUMBER_FITUR = { km: 'Kantong Mini', brangkas: 'Brangkas' };
  function isVirtual(kid) { kid = String(kid || ''); return kid === VK_BRANGKAS || kid.indexOf(VK_KM) === 0; }
  function idSah(id) { id = String(id || ''); if (!/^[A-Za-z0-9_-]{4,60}$/.test(id)) throw err('ID tidak valid'); return id; }
  function nominalSah(v, nama) {
    var n = Math.round(num(v));
    if (!(n > 0) || n > 1e13) throw err((nama || 'Nominal') + ' harus lebih dari 0');
    return n;
  }
  function tanggalSah(v, today) { var t = String(v || today); if (!isDate(t)) throw err('Tanggal tidak valid'); return t; }
  function teks(v, max) { return String(v == null ? '' : v).trim().slice(0, max || 120); }
  function jsonDari(v, cadangan) {
    if (v && typeof v === 'object') return v;
    try { var o = JSON.parse(String(v || '')); return o && typeof o === 'object' ? o : cadangan; } catch (e) { return cadangan; }
  }
  function aktifFitur(store, id) {
    if (!fiturAktif(store.fitur || null, id)) throw err('Fitur ' + (id === 'brangkas' ? 'Brangkas' : 'Kantong Mini') + ' tidak aktif');
  }

  // Kantong asli (bukan virtual) yang boleh dipakai user untuk transfer. pribadiSaja = hanya buku pribadinya sendiri.
  function kantongDompet(db, user, kid, pribadiSaja) {
    var k = byId(db.Kantong)[String(kid || '')];
    if (!k) throw err('Pilih kantong dompet');
    if (!bool(k.aktif)) throw err('Kantong "' + k.nama + '" nonaktif');
    if (!canWrite(db, user, k.buku)) throw err('Kamu tidak bisa memakai kantong "' + k.nama + '"');
    if (pribadiSaja && k.buku !== user.buku) throw err('Brangkas Sendiri hanya terhubung ke dompet pribadimu');
    return k;
  }
  // Tulis / perbarui baris Transfer dompet <-> kantong virtual. o: { id, tanggal, nominal, kantong, keluar, vk, keterangan, sumber }
  function tulisTxVirtual(store, db, user, o, nowIso) {
    var ex = byId(db.Transaksi)[o.id];
    var k = byId(db.Kantong)[o.kantong];
    var row = { id: o.id, tanggal: o.tanggal, tipe: 'Transfer', nominal: o.nominal,
      buku: o.keluar ? k.buku : '', kategori: '', kantong: o.keluar ? k.id : o.vk, kantong_tujuan: o.keluar ? o.vk : k.id,
      keterangan: String(o.keterangan || '').slice(0, 200), reimburse: false, oleh: ex ? ex.oleh : user.id, sumber: o.sumber,
      dibuat: ex ? ex.dibuat : nowIso, diubah: nowIso, dihapus: '', terbayar: '', tx_balik: '' };
    store.upsert('Transaksi', row);
    db.Transaksi = db.Transaksi.filter(function (t) { return t.id !== row.id; }).concat([row]);
    return row;
  }
  // Pemasukan "Hasil investasi" (keuntungan pencairan / kupon)
  function tulisHasilInvestasi(store, db, user, o, nowIso) {
    ensureKategoriHasilInvestasi(store, db);
    var ex = byId(db.Transaksi)[o.id];
    var k = byId(db.Kantong)[o.kantong];
    var row = { id: o.id, tanggal: o.tanggal, tipe: 'Pemasukan', nominal: o.nominal, buku: k.buku, kategori: KAT_HASIL_INVESTASI,
      kantong: k.id, kantong_tujuan: '', keterangan: String(o.keterangan || '').slice(0, 200), reimburse: false,
      oleh: ex ? ex.oleh : user.id, sumber: 'brangkas', dibuat: ex ? ex.dibuat : nowIso, diubah: nowIso, dihapus: '', terbayar: '', tx_balik: '' };
    store.upsert('Transaksi', row);
    db.Transaksi = db.Transaksi.filter(function (t) { return t.id !== row.id; }).concat([row]);
    return row;
  }
  function hapusTxDompet(store, db, id, nowIso) {
    var t = byId(db.Transaksi)[id];
    if (t && !t.dihapus) softDelete(store, t, nowIso);
  }
  function ensureKategoriHasilInvestasi(store, db) {
    if (byId(db.Kategori)[KAT_HASIL_INVESTASI]) return;
    // nonaktif = tidak muncul di pilihan kategori saat catat manual; tetap tampil di Ringkasan & riwayat
    store.upsert('Kategori', { id: KAT_HASIL_INVESTASI, nama: 'Hasil investasi', tipe: 'Pemasukan',
      buku: db.Buku.map(function (b) { return b.id; }).join(','), warna: '#34D399', hitung: true, aktif: false, urutan: 96, induk: '', pos: '' });
    db.Kategori = store.all('Kategori');
  }

  // ================= Kantong Mini =================
  var KM_JENIS = ['sekali', 'panjang'];
  var KM_STATUS = ['berjalan', 'hitung', 'selesai'];
  var KM_TIPE = ['topup', 'keluar', 'kembali', 'settle'];
  var KM_BAGI = ['rata', 'nominal', 'porsi', 'satu'];
  var KAS = 'kas';   // pihak "kas Kantong Mini" di rencana settle (sisa saldo dikembalikan)

  function kmMember(db, kmId) { return (db.KmMember || []).filter(function (m) { return m.km_id === kmId && !m.dihapus; }); }
  function kmTahap(db, kmId) { return sortBy((db.KmTahap || []).filter(function (t) { return t.km_id === kmId && !t.dihapus; }), 'urutan'); }
  function kmTx(db, kmId) {
    return (db.KmTransaksi || []).filter(function (t) { return t.km_id === kmId && !t.dihapus; })
      .sort(function (a, b) { return String(a.tanggal) < String(b.tanggal) ? -1 : String(a.tanggal) > String(b.tanggal) ? 1 : (String(a.dibuat) < String(b.dibuat) ? -1 : 1); });
  }
  function kmLihat(db, user, km) {
    if (!km || km.dihapus) return false;
    if (km.pemilik === user.id) return true;
    return kmMember(db, km.id).some(function (m) { return m.user_id === user.id; });
  }
  function kmAmbil(db, user, id) {
    var km = byId(db.KantongMini || [])[String(id || '')];
    if (!kmLihat(db, user, km)) throw err('Kantong Mini tidak ditemukan');
    return km;
  }
  // bagian tiap member dari satu pengeluaran: { memberId: rupiah }. Sisa pembulatan ke member pertama.
  function kmBagi(nominal, bagi, memberIds) {
    var b = jsonDari(bagi, {}), cara = KM_BAGI.indexOf(b.cara) >= 0 ? b.cara : 'rata', ke = b.ke && typeof b.ke === 'object' ? b.ke : {};
    var ids = Object.keys(ke).filter(function (id) { return memberIds.indexOf(id) >= 0; });
    if (cara === 'rata' && !ids.length) ids = memberIds.slice();
    var out = {};
    if (!ids.length) return out;
    if (cara === 'satu') { out[ids[0]] = nominal; return out; }
    if (cara === 'nominal') { ids.forEach(function (id) { out[id] = Math.max(0, Math.round(num(ke[id]))); }); return out; }
    var w = ids.map(function (id) { return cara === 'porsi' ? Math.max(0, num(ke[id])) : 1; });
    var tw = w.reduce(function (s, x) { return s + x; }, 0);
    if (!(tw > 0)) { w = ids.map(function () { return 1; }); tw = ids.length; }
    var dibagi = 0;
    ids.forEach(function (id, i) { out[id] = Math.floor(nominal * w[i] / tw); dibagi += out[id]; });
    for (var i = 0; dibagi < nominal; i = (i + 1) % ids.length) { if (w[i] > 0) { out[ids[i]]++; dibagi++; } }
    return out;
  }
  // transfer paling sedikit (greedy: yang berutang terbesar ke yang berpiutang terbesar; kas didahulukan)
  function kmRencana(net) {
    var piutang = [], utang = [];
    Object.keys(net).forEach(function (id) {
      if (net[id] > 0) piutang.push({ id: id, n: net[id] });
      else if (net[id] < 0) utang.push({ id: id, n: -net[id] });
    });
    var urut = function (a, b) { return (b.id === KAS) - (a.id === KAS) || b.n - a.n || (a.id < b.id ? -1 : 1); };
    piutang.sort(function (a, b) { return b.n - a.n || (a.id < b.id ? -1 : 1); }); utang.sort(urut);
    var out = [], i = 0, j = 0;
    while (i < utang.length && j < piutang.length) {
      var n = Math.min(utang[i].n, piutang[j].n);
      if (n > 0) out.push({ dari: utang[i].id, ke: piutang[j].id, nominal: n });
      utang[i].n -= n; piutang[j].n -= n;
      if (!utang[i].n) i++;
      if (!piutang[j].n) j++;
    }
    return out;
  }
  // ringkasan satu Kantong Mini: saldo, per member (topup vs pemakaian), realisasi budget, rencana settle
  function kmHitung(km, members, tahap, txs) {
    var ids = members.map(function (m) { return m.id; });
    var per = {};
    members.forEach(function (m) { per[m.id] = { masuk: 0, kembali: 0, pakai: 0, bayar: 0, terima: 0, net: 0 }; });
    var saldo = 0, keluar = 0, masuk = 0, perTahap = {}, perKat = {};
    txs.forEach(function (t) {
      var n = num(t.nominal);
      if (t.tipe === 'topup') { saldo += n; masuk += n; if (per[t.member]) per[t.member].masuk += n; }
      else if (t.tipe === 'keluar') {
        keluar += n;
        // ditalangi member = dihitung topup member itu (pemasukan kas) + pengeluaran
        if (t.dibayar && per[t.dibayar]) { per[t.dibayar].masuk += n; masuk += n; } else saldo -= n;
        var bag = kmBagi(n, t.bagi, ids);
        Object.keys(bag).forEach(function (id) { if (per[id]) per[id].pakai += bag[id]; });
        if (t.tahap) perTahap[t.tahap] = (perTahap[t.tahap] || 0) + n;
        if (t.kategori) perKat[t.kategori] = (perKat[t.kategori] || 0) + n;
      } else if (t.tipe === 'kembali') { saldo -= n; if (per[t.member]) per[t.member].kembali += n; }
      else if (t.tipe === 'settle') {
        if (per[t.member]) per[t.member].bayar += n;
        if (per[t.ke]) per[t.ke].terima += n;
      }
    });
    var net = {};
    ids.forEach(function (id) {
      var p = per[id];
      p.net = p.masuk - p.kembali - p.pakai + p.bayar - p.terima;   // + = harus menerima, - = harus membayar
      net[id] = p.net;
    });
    if (saldo) net[KAS] = -saldo;
    var budget = km.mode_budget === 'tahap'
      ? tahap.filter(function (x) { return x.jenis === 'tahap'; }).reduce(function (s, x) { return s + num(x.budget); }, 0)
      : num(km.budget);
    var pos = tahap.map(function (x) {
      return { id: x.id, jenis: x.jenis, induk: x.induk, nama: x.nama, budget: num(x.budget),
        terpakai: x.jenis === 'tahap' ? (perTahap[x.id] || 0) : (perKat[x.id] || 0) };
    });
    return { saldo: saldo, keluar: keluar, masuk: masuk, budget: budget, sisa_budget: budget - keluar, per: per, pos: pos,
      rencana: kmRencana(net), lunas: !kmRencana(net).length };
  }
  function kmRingkas(db, user, km) {
    var h = kmHitung(km, kmMember(db, km.id), kmTahap(db, km.id), kmTx(db, km.id));
    return { id: km.id, nama: km.nama, jenis: km.jenis, status: km.status, mulai: km.mulai, sampai: km.sampai,
      pemilik: km.pemilik, milikku: km.pemilik === user.id, saldo: h.saldo, keluar: h.keluar, masuk: h.masuk, budget: h.budget,
      member: kmMember(db, km.id).length, lunas: h.lunas, dibuat: km.dibuat };
  }
  function kmView(db, user, km) {
    var members = kmMember(db, km.id), tahap = kmTahap(db, km.id), txs = kmTx(db, km.id);
    return { km: km, milikku: km.pemilik === user.id, member: members, tahap: tahap, transaksi: txs,
      hitung: kmHitung(km, members, tahap, txs) };
  }
  // member KM yang mewakili user yang sedang login ('' kalau bukan member)
  function kmMemberSaya(db, km, user) {
    var m = kmMember(db, km.id).filter(function (x) { return x.user_id === user.id; })[0];
    return m ? m.id : '';
  }
  function kmNamaMember(db, id) { var m = byId(db.KmMember || [])[id]; return m ? m.nama : ''; }

  function kmAksi(store, db, user, action, p, nowIso) {
    aktifFitur(store, 'kantong_mini');
    var today = nowIso.slice(0, 10);
    if (action === 'km.list') {
      var semua = (db.KantongMini || []).filter(function (k) { return kmLihat(db, user, k); }).map(function (k) { return kmRingkas(db, user, k); });
      return { kantong_mini: semua.sort(function (a, b) { return a.dibuat < b.dibuat ? 1 : -1; }), users: db.Users };
    }
    if (action === 'km.get') return kmView(db, user, kmAmbil(db, user, p.id));

    if (action === 'km.save') {
      var id = idSah(p.id), ex = byId(db.KantongMini || [])[id];
      if (ex && ex.dihapus) throw err('Kantong Mini sudah dihapus');
      if (ex && ex.pemilik !== user.id) throw err('Hanya pemilik yang bisa mengubah Kantong Mini ini');
      if (ex && ex.status === 'selesai') throw err('Kantong Mini sudah selesai (arsip)');
      var km = { id: id, nama: teks(p.nama, 60), jenis: KM_JENIS.indexOf(p.jenis) >= 0 ? p.jenis : 'sekali',
        mulai: p.mulai ? String(p.mulai) : '', sampai: p.sampai ? String(p.sampai) : '',
        status: ex ? ex.status : 'berjalan', mode_budget: p.mode_budget === 'tahap' ? 'tahap' : 'total',
        budget: Math.max(0, Math.round(num(p.budget))), pemilik: ex ? ex.pemilik : user.id, catatan: teks(p.catatan, 300),
        dibuat: ex ? ex.dibuat : nowIso, diubah: nowIso, dihapus: '' };
      if (!km.nama) throw err('Isi nama Kantong Mini');
      if (km.mulai && !isDate(km.mulai)) throw err('Tanggal mulai tidak valid');
      if (km.jenis === 'panjang') km.sampai = '';
      if (km.sampai && !isDate(km.sampai)) throw err('Tanggal selesai tidak valid');
      if (km.mulai && km.sampai && km.sampai < km.mulai) throw err('Tanggal selesai sebelum tanggal mulai');
      // ---- member: pemilik selalu ikut ----
      var lamaM = ex ? kmMember(db, id) : [], adaTx = ex ? kmTx(db, id) : [];
      var dipakai = {};
      adaTx.forEach(function (t) { [t.member, t.ke, t.dibayar].forEach(function (x) { if (x) dipakai[x] = 1; }); Object.keys(jsonDari(t.bagi, {}).ke || {}).forEach(function (x) { dipakai[x] = 1; }); });
      var uidAda = byId(db.Users), masukM = Array.isArray(p.member) ? p.member : [], barisM = [], lihatUser = {};
      var pemilikU = uidAda[km.pemilik];
      masukM = [{ user_id: km.pemilik, nama: pemilikU ? pemilikU.nama : '' }].concat(masukM.filter(function (m) { return m && m.user_id !== km.pemilik; }));
      masukM.forEach(function (m) {
        var uid = String(m.user_id || '');
        if (uid && !uidAda[uid]) throw err('Member tidak dikenal');
        if (uid && lihatUser[uid]) return;
        if (uid) lihatUser[uid] = 1;
        var lama = lamaM.filter(function (x) { return (m.id && x.id === m.id) || (uid && x.user_id === uid); })[0];
        var nama = uid ? uidAda[uid].nama : teks(m.nama, 40);
        if (!nama) throw err('Isi nama member');
        barisM.push({ id: lama ? lama.id : (m.id ? idSah(m.id) : id + '-' + (uid || slug(nama) || 'm') + '-' + barisM.length),
          km_id: id, user_id: uid, nama: nama, dibuat: lama ? lama.dibuat : nowIso, dihapus: '' });
      });
      var idBaru = barisM.map(function (m) { return m.id; });
      lamaM.forEach(function (m) {
        if (idBaru.indexOf(m.id) >= 0) return;
        if (dipakai[m.id]) throw err('Member "' + m.nama + '" sudah punya transaksi, tidak bisa dikeluarkan');
        var h = clone(m); h.dihapus = nowIso; store.upsert('KmMember', h);
      });
      barisM.forEach(function (m) { store.upsert('KmMember', m); });
      // ---- tahap & kategori budget ----
      var lamaT = ex ? kmTahap(db, id) : [], masukT = Array.isArray(p.tahap) ? p.tahap : [], barisT = [];
      var pakaiPos = {};
      adaTx.forEach(function (t) { if (t.tahap) pakaiPos[t.tahap] = 1; if (t.kategori) pakaiPos[t.kategori] = 1; });
      masukT.forEach(function (x, i) {
        var jenis = x.jenis === 'tahap' ? 'tahap' : 'kategori';
        if (jenis === 'tahap' && km.mode_budget !== 'tahap') return;
        var nm = teks(x.nama, 40); if (!nm) throw err('Isi nama ' + (jenis === 'tahap' ? 'tahap' : 'kategori'));
        barisT.push({ id: x.id ? idSah(x.id) : id + '-p' + i, km_id: id, jenis: jenis, induk: jenis === 'kategori' ? String(x.induk || '') : '',
          nama: nm, budget: Math.max(0, Math.round(num(x.budget))), urutan: i + 1, dihapus: '' });
      });
      var tId = barisT.map(function (x) { return x.id; });
      barisT.forEach(function (x) {
        if (x.induk && !barisT.some(function (y) { return y.id === x.induk && y.jenis === 'tahap'; })) x.induk = '';
      });
      lamaT.forEach(function (x) {
        if (tId.indexOf(x.id) >= 0) return;
        if (pakaiPos[x.id]) throw err('"' + x.nama + '" sudah dipakai transaksi, tidak bisa dihapus');
        var h = clone(x); h.dihapus = nowIso; store.upsert('KmTahap', h);
      });
      barisT.forEach(function (x) { store.upsert('KmTahap', x); });
      store.upsert('KantongMini', km);
      Object.keys(SCHEMA).forEach(function (t) { db[t] = store.all(t); });
      return kmView(db, user, byId(db.KantongMini)[id]);
    }

    if (action === 'km.status') {
      var ks = kmAmbil(db, user, p.id);
      if (ks.pemilik !== user.id) throw err('Hanya pemilik yang bisa mengubah status');
      var st = String(p.status || '');
      if (KM_STATUS.indexOf(st) < 0) throw err('Status tidak valid');
      if (st === 'selesai' && ks.jenis !== 'sekali') throw err('Kantong Mini jangka panjang tidak ditutup; settle kapan saja');
      if (st === 'selesai' && !bool(p.paksa)) {
        var hs = kmView(db, user, ks).hitung;
        if (hs.saldo || !hs.lunas) throw err('BELUM_LUNAS');
      }
      var u = clone(ks); u.status = st; u.diubah = nowIso; store.upsert('KantongMini', u);
      Object.keys(SCHEMA).forEach(function (t) { db[t] = store.all(t); });
      return kmView(db, user, byId(db.KantongMini)[u.id]);
    }

    if (action === 'km.hapus') {
      var kh = kmAmbil(db, user, p.id);
      if (kh.pemilik !== user.id) throw err('Hanya pemilik yang bisa menghapus');
      if (kmTx(db, kh.id).length) throw err('Hapus dulu semua transaksinya');
      var dh = clone(kh); dh.dihapus = nowIso; dh.diubah = nowIso; store.upsert('KantongMini', dh);
      return { id: kh.id };
    }

    if (action === 'km.tx.save') {
      var tid = idSah(p.id), lamaTx = byId(db.KmTransaksi || [])[tid];
      var kmT = kmAmbil(db, user, lamaTx ? lamaTx.km_id : p.km_id);
      var saya = kmMemberSaya(db, kmT, user);
      if (!saya) throw err('Hanya member yang bisa mencatat');
      if (lamaTx && lamaTx.dihapus) throw err('Transaksi sudah dihapus');
      if (lamaTx && lamaTx.oleh !== user.id && kmT.pemilik !== user.id) throw err('Hanya pencatat atau pemilik yang bisa mengubah');
      var tipe = String(p.tipe || (lamaTx ? lamaTx.tipe : ''));
      if (KM_TIPE.indexOf(tipe) < 0) throw err('Jenis transaksi tidak valid');
      if (kmT.status === 'selesai') throw err('Kantong Mini sudah selesai (arsip)');
      if (kmT.status === 'hitung' && (tipe === 'topup' || tipe === 'keluar')) throw err('Sedang dihitung. Kembalikan ke Berjalan untuk mencatat lagi');
      var mIds = kmMember(db, kmT.id).map(function (m) { return m.id; }), mMap = byId(kmMember(db, kmT.id));
      var t = { id: tid, km_id: kmT.id, tanggal: tanggalSah(p.tanggal, today), tipe: tipe, nominal: nominalSah(p.nominal),
        member: '', ke: '', dompet_kantong: '', tx_dompet: '', dibayar: '', tahap: '', kategori: '',
        keterangan: teks(p.keterangan, 120), bagi: '', oleh: lamaTx ? lamaTx.oleh : user.id,
        dibuat: lamaTx ? lamaTx.dibuat : nowIso, diubah: nowIso, dihapus: '' };
      var dompet = String(p.dompet_kantong || ''), arahKeluar = true, ket = '';
      if (tipe === 'topup' || tipe === 'kembali') {
        t.member = String(p.member || saya);
        if (!mMap[t.member]) throw err('Pilih member');
        if (dompet && mMap[t.member].user_id !== user.id) throw err('Dompet hanya bisa dipakai untuk topup/pengembalian milikmu sendiri');
        if (tipe === 'kembali') {
          var sal = kmHitung(kmT, kmMember(db, kmT.id), kmTahap(db, kmT.id), kmTx(db, kmT.id).filter(function (x) { return x.id !== tid; })).saldo;
          if (t.nominal > sal) throw err('Melebihi saldo Kantong Mini (' + sal + ')');
          arahKeluar = false; ket = 'Dari Kantong Mini: ' + kmT.nama;
        } else ket = 'Ke Kantong Mini: ' + kmT.nama;
      } else if (tipe === 'keluar') {
        t.dibayar = String(p.dibayar || '');
        if (t.dibayar && !mMap[t.dibayar]) throw err('Pembayar tidak dikenal');
        if (dompet && (!t.dibayar || mMap[t.dibayar].user_id !== user.id)) throw err('Dompet hanya bisa dipakai kalau kamu yang menalangi');
        if (!t.dibayar) {
          var sal2 = kmHitung(kmT, kmMember(db, kmT.id), kmTahap(db, kmT.id), kmTx(db, kmT.id).filter(function (x) { return x.id !== tid; })).saldo;
          if (t.nominal > sal2) throw err('Saldo Kantong Mini tidak cukup (' + sal2 + '). Pilih "dibayar oleh" member');
        }
        var pos = byId(kmTahap(db, kmT.id));
        t.tahap = String(p.tahap || ''); t.kategori = String(p.kategori || '');
        if (t.tahap && (!pos[t.tahap] || pos[t.tahap].jenis !== 'tahap')) throw err('Tahap tidak dikenal');
        if (t.kategori && (!pos[t.kategori] || pos[t.kategori].jenis !== 'kategori')) throw err('Kategori tidak dikenal');
        var bg = jsonDari(p.bagi, { cara: 'rata', ke: {} });
        if (KM_BAGI.indexOf(bg.cara) < 0) bg.cara = 'rata';
        var ke = {}; Object.keys(bg.ke || {}).forEach(function (mid) { if (mMap[mid]) ke[mid] = num(bg.ke[mid]); });
        if (bg.cara !== 'rata' && !Object.keys(ke).length) throw err('Pilih member yang ikut menanggung');
        if (bg.cara === 'satu' && Object.keys(ke).length !== 1) throw err('Pilih satu orang');
        if (bg.cara === 'nominal') {
          var tot = Object.keys(ke).reduce(function (s, k) { return s + Math.round(ke[k]); }, 0);
          if (tot !== t.nominal) throw err('Jumlah bagian (' + tot + ') harus sama dengan nominal (' + t.nominal + ')');
        }
        t.bagi = JSON.stringify({ cara: bg.cara, ke: ke });
        ket = 'Ke Kantong Mini: ' + kmT.nama + ' (talangan)';
      } else {   // settle: member (dari) bayar ke member (ke), langsung ditandai lunas
        t.member = String(p.member || ''); t.ke = String(p.ke || '');
        if (!mMap[t.member] || !mMap[t.ke] || t.member === t.ke) throw err('Pilih pembayar dan penerima');
        dompet = '';
      }
      // baris dompet
      var txDompetId = 'km-' + tid;
      if (dompet) {
        var kd = kantongDompet(db, user, dompet, false);
        t.dompet_kantong = kd.id; t.tx_dompet = txDompetId;
        tulisTxVirtual(store, db, user, { id: txDompetId, tanggal: t.tanggal, nominal: t.nominal, kantong: kd.id, keluar: arahKeluar,
          vk: VK_KM + kmT.id, keterangan: ket + (t.keterangan ? ' · ' + t.keterangan : ''), sumber: 'km' }, nowIso);
      } else if (lamaTx && lamaTx.tx_dompet) hapusTxDompet(store, db, lamaTx.tx_dompet, nowIso);
      store.upsert('KmTransaksi', t);
      Object.keys(SCHEMA).forEach(function (x) { db[x] = store.all(x); });
      return kmView(db, user, byId(db.KantongMini)[kmT.id]);
    }

    if (action === 'km.tx.hapus') {
      var dx = byId(db.KmTransaksi || [])[String(p.id || '')];
      if (!dx || dx.dihapus) return { id: p.id };
      var kmD = kmAmbil(db, user, dx.km_id);
      if (dx.oleh !== user.id && kmD.pemilik !== user.id) throw err('Hanya pencatat atau pemilik yang bisa menghapus');
      if (kmD.status === 'selesai') throw err('Kantong Mini sudah selesai (arsip)');
      if (dx.tx_dompet) hapusTxDompet(store, db, dx.tx_dompet, nowIso);
      var hx = clone(dx); hx.dihapus = nowIso; hx.diubah = nowIso; store.upsert('KmTransaksi', hx);
      Object.keys(SCHEMA).forEach(function (x) { db[x] = store.all(x); });
      return kmView(db, user, byId(db.KantongMini)[kmD.id]);
    }
    throw err('Aksi tidak dikenal: ' + action);
  }

  // teks ringkasan siap kirim WA + CSV (pengeluaran + settle-up)
  function kmTeksWa(v, fmtRp) {
    var f = fmtRp || function (n) { return 'Rp' + Math.round(n).toLocaleString('id-ID'); };
    var nama = function (id) { if (id === KAS) return 'Kas ' + v.km.nama; var m = v.member.filter(function (x) { return x.id === id; })[0]; return m ? m.nama : id; };
    var h = v.hitung, baris = ['*' + v.km.nama + '*'];
    if (v.km.mulai) baris.push(v.km.mulai + (v.km.sampai ? ' s.d. ' + v.km.sampai : ''));
    baris.push('Total pengeluaran: ' + f(h.keluar));
    if (h.budget) baris.push('Budget: ' + f(h.budget) + ' (sisa ' + f(h.sisa_budget) + ')');
    baris.push('Sisa saldo: ' + f(h.saldo), '', '*Per orang* (setor / pakai)');
    v.member.forEach(function (m) { var p = h.per[m.id]; baris.push('- ' + m.nama + ': ' + f(p.masuk) + ' / ' + f(p.pakai)); });
    baris.push('', '*Settle-up*');
    if (!h.rencana.length) baris.push('Semua sudah lunas ✅');
    h.rencana.forEach(function (r) { baris.push('- ' + nama(r.dari) + ' → ' + nama(r.ke) + ': ' + f(r.nominal)); });
    return baris.join('\n');
  }
  function csvSel(v) { var s = String(v == null ? '' : v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function kmCsv(v) {
    var nama = function (id) { if (id === KAS) return 'Kas Kantong Mini'; var m = v.member.filter(function (x) { return x.id === id; })[0]; return m ? m.nama : ''; };
    var pos = byId(v.tahap), ids = v.member.map(function (m) { return m.id; });
    var rows = [['Tanggal', 'Jenis', 'Keterangan', 'Tahap', 'Kategori', 'Nominal', 'Dibayar oleh', 'Dibagi untuk']];
    v.transaksi.forEach(function (t) {
      var jenis = { topup: 'Topup', keluar: 'Pengeluaran', kembali: 'Pengembalian', settle: 'Settle (lunas)' }[t.tipe];
      var oleh = t.tipe === 'keluar' ? (t.dibayar ? nama(t.dibayar) : 'Saldo Kantong Mini') : nama(t.member);
      var bagi = t.tipe === 'keluar' ? Object.keys(kmBagi(num(t.nominal), t.bagi, ids)).map(function (id) { return nama(id) + ' ' + kmBagi(num(t.nominal), t.bagi, ids)[id]; }).join('; ')
        : t.tipe === 'settle' ? 'ke ' + nama(t.ke) : '';
      rows.push([t.tanggal, jenis, t.keterangan, pos[t.tahap] ? pos[t.tahap].nama : '', pos[t.kategori] ? pos[t.kategori].nama : '', num(t.nominal), oleh, bagi]);
    });
    rows.push([], ['Member', 'Setor', 'Dikembalikan', 'Bagian pemakaian', 'Sudah bayar (settle)', 'Sudah terima (settle)', 'Selisih (+ terima / - bayar)']);
    v.member.forEach(function (m) { var p = v.hitung.per[m.id]; rows.push([m.nama, p.masuk, p.kembali, p.pakai, p.bayar, p.terima, p.net]); });
    rows.push([], ['Settle-up: dari', 'ke', 'Nominal']);
    v.hitung.rencana.forEach(function (r) { rows.push([nama(r.dari), nama(r.ke), r.nominal]); });
    return rows.map(function (r) { return r.map(csvSel).join(','); }).join('\n');
  }

  // ================= Brangkas =================
  // nilai: emas = gram x harga buyback; bunga = pokok + bunga berjalan (setelah pajak); pokok = modal; manual = isian terakhir
  var ASET_JENIS = {
    emas_fisik: { nama: 'Emas fisik', nilai: 'emas', unit: 'gram' },
    emas_digital: { nama: 'Emas digital', nilai: 'emas', unit: 'gram' },
    deposito: { nama: 'Deposito', nilai: 'bunga', pajak: 20, kunci: true },
    reksa_dana: { nama: 'Reksa dana', nilai: 'manual', unit: 'unit', bulanan: true },
    saham: { nama: 'Saham', nilai: 'manual', unit: 'lot', bulanan: true },
    sbn: { nama: 'SBN ritel', nilai: 'pokok', pajak: 10 },
    obligasi: { nama: 'Obligasi korporasi', nilai: 'manual', pajak: 10 },
    kripto: { nama: 'Kripto', nilai: 'manual', unit: 'koin' },
    tabungan: { nama: 'Tabungan berjangka / pensiun / JHT', nilai: 'manual' },
    p2p: { nama: 'P2P lending', nilai: 'bunga', pajak: 15 },
    properti: { nama: 'Properti', nilai: 'manual' },
    lainnya: { nama: 'Lainnya', nilai: 'manual' }
  };
  var BR_TIPE = ['setor', 'cair', 'nilai', 'kupon'];
  var HARI_UPDATE = 31;

  function brLihat(user, a) { return !!a && !a.dihapus && (a.pemilik === 'bersama' || a.pemilik === user.id); }
  function brAmbil(db, user, id) {
    var a = byId(db.BrangkasAset || [])[String(id || '')];
    if (!brLihat(user, a)) throw err('Aset tidak ditemukan');
    return a;
  }
  function brRiwayat(db, asetId) {
    return (db.BrangkasRiwayat || []).filter(function (r) { return r.aset_id === asetId && !r.dihapus; })
      .sort(function (a, b) { return String(a.tanggal) < String(b.tanggal) ? -1 : String(a.tanggal) > String(b.tanggal) ? 1 : (String(a.dibuat) < String(b.dibuat) ? -1 : 1); });
  }
  function hariAntara(a, b) {   // b - a (hari), tanggal ISO
    var pa = a.split('-'), pb = b.split('-');
    return Math.round((Date.UTC(+pb[0], +pb[1] - 1, +pb[2]) - Date.UTC(+pa[0], +pa[1] - 1, +pa[2])) / 864e5);
  }
  function tambahBulan(iso, n) {
    var p = iso.split('-'), y = +p[0], m = +p[1] - 1 + n, d = +p[2];
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    var maks = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return y + '-' + (m < 9 ? '0' : '') + (m + 1) + '-' + (Math.min(d, maks) < 10 ? '0' : '') + Math.min(d, maks);
  }
  function brJatuhTempo(a) {
    var d = jsonDari(a.detail, {});
    if (a.jatuh_tempo) return String(a.jatuh_tempo);
    if (d.mulai && isDate(d.mulai) && num(d.tenor) > 0) return tambahBulan(d.mulai, Math.round(num(d.tenor)));
    return '';
  }
  // hitung posisi satu aset. ctx: { today, emas: { harga, tanggal, sumber } | null }
  function brHitung(a, riwayat, ctx) {
    var cfg = ASET_JENIS[a.jenis] || ASET_JENIS.lainnya, d = jsonDari(a.detail, {}), today = ctx.today;
    var modal = 0, unit = 0, cair = 0, untungCair = 0, kupon = 0, manual = null, hargaManual = null, setorPertama = '';
    riwayat.forEach(function (r) {
      var n = num(r.nominal);
      if (r.tipe === 'setor') { modal += n; unit += num(r.unit); if (!setorPertama) setorPertama = String(r.tanggal); if (manual) manual.n += n; }
      else if (r.tipe === 'cair') {
        modal -= num(r.modal_keluar); unit -= num(r.unit); cair += n; untungCair += n - num(r.modal_keluar);
        if (manual) manual.n = Math.max(0, manual.n - n);
      } else if (r.tipe === 'kupon') kupon += n;
      else if (r.tipe === 'nilai') {
        if (cfg.nilai === 'emas' && num(r.unit) > 0) hargaManual = { harga: num(r.unit), tanggal: String(r.tanggal) };
        else manual = { n: n, tanggal: String(r.tanggal) };
      }
    });
    modal = Math.max(0, modal); unit = Math.max(0, Math.round(unit * 10000) / 10000);
    var tutup = riwayat.some(function (r) { return r.tipe === 'cair' && bool(r.tutup); });
    var jt = brJatuhTempo(a);
    var out = { modal: modal, unit: unit, satuan: cfg.unit || '', nilai: modal, sumber_nilai: 'modal', nilai_tanggal: '',
      kupon: kupon, untung_cair: untungCair, jatuh_tempo: jt, status: tutup ? 'cair' : 'aktif', perlu_update: false, harga: 0 };
    if (cfg.nilai === 'emas') {
      var h = hargaManual, g = ctx.emas;
      if (g && num(g.harga) > 0 && (!h || String(g.tanggal).slice(0, 10) >= h.tanggal)) h = { harga: num(g.harga), tanggal: String(g.tanggal).slice(0, 10), sumber: g.sumber || 'otomatis' };
      if (h) { out.harga = h.harga; out.nilai = Math.round(unit * h.harga); out.sumber_nilai = h.sumber ? 'harga_otomatis' : 'harga_manual'; out.nilai_tanggal = h.tanggal; }
    } else if (cfg.nilai === 'bunga') {
      if (a.jenis === 'p2p' && bool(d.gagal_bayar)) { out.nilai = manual ? manual.n : 0; out.sumber_nilai = 'gagal_bayar'; out.nilai_tanggal = manual ? manual.tanggal : ''; }
      else {
        var mulai = isDate(d.mulai) ? d.mulai : setorPertama;
        var sampai = jt && jt < today ? jt : today;
        var hari = mulai ? Math.max(0, hariAntara(mulai, sampai)) : 0;
        var pajak = d.pajak === '' || d.pajak == null ? cfg.pajak : num(d.pajak);
        out.nilai = Math.round(modal + modal * num(d.bunga) / 100 * hari / 365 * (1 - pajak / 100));
        out.sumber_nilai = 'bunga'; out.nilai_tanggal = sampai;
      }
    } else if (cfg.nilai === 'manual') {
      if (manual) { out.nilai = Math.round(manual.n); out.sumber_nilai = 'manual'; out.nilai_tanggal = manual.tanggal; }
      out.perlu_update = !!cfg.bulanan && !tutup && (!manual || hariAntara(manual.tanggal, today) > HARI_UPDATE);
    }
    if (tutup) { out.nilai = 0; out.modal = 0; }
    out.untung = out.nilai - out.modal;
    out.terkunci = !tutup && bool(a.terkunci) && (!jt || today < jt);
    out.jatuh_tempo_dekat = !tutup && !!jt && today <= jt && hariAntara(today, jt) <= 14;
    return out;
  }
  function brView(db, user, ctx) {
    var aset = (db.BrangkasAset || []).filter(function (a) { return brLihat(user, a); });
    var ids = {}; aset.forEach(function (a) { ids[a.id] = 1; });
    var riwayat = (db.BrangkasRiwayat || []).filter(function (r) { return ids[r.aset_id] && !r.dihapus; });
    var list = aset.map(function (a) {
      return { aset: a, hitung: brHitung(a, riwayat.filter(function (r) { return r.aset_id === a.id; })
        .sort(function (x, y) { return String(x.tanggal) < String(y.tanggal) ? -1 : String(x.tanggal) > String(y.tanggal) ? 1 : (String(x.dibuat) < String(y.dibuat) ? -1 : 1); }), ctx) };
    });
    var r = { total: 0, modal: 0, bisa_cair: 0, terkunci: 0, per_jenis: {} };
    list.forEach(function (x) {
      if (!bool(x.aset.tampil) || x.hitung.status === 'cair') return;
      var n = x.hitung.nilai;
      r.total += n; r.modal += x.hitung.modal;
      if (x.hitung.terkunci) r.terkunci += n; else r.bisa_cair += n;
      r.per_jenis[x.aset.jenis] = (r.per_jenis[x.aset.jenis] || 0) + n;
    });
    r.untung = r.total - r.modal;
    return { aset: list, riwayat: riwayat, ringkas: r, emas: ctx.emas || null, jenis: ASET_JENIS };
  }
  // total aset = saldo kantong dompet yang bisa dilihat (pribadi sendiri + bersama; kredit ikut sebagai minus) + Brangkas tampil
  function totalAset(db, user, saldo, ringkasBrangkas) {
    var bmap = byId(db.Buku), cash = 0, rinci = [];
    db.Kantong.forEach(function (k) {
      var b = bmap[k.buku];
      if (!b || (b.tipe !== 'Bersama' && k.buku !== user.buku)) return;
      if (!bool(k.aktif) && !num(saldo[k.id])) return;
      cash += num(saldo[k.id]); rinci.push({ id: k.id, nama: k.nama, buku: k.buku, saldo: num(saldo[k.id]) });
    });
    return { cash: cash, brangkas: ringkasBrangkas.total, total: cash + ringkasBrangkas.total, rinci: rinci };
  }
  // simulasi (tidak disimpan): bunga majemuk tahunan
  function proyeksi(nilai, persen, tahun) {
    var out = [], v = num(nilai), r = num(persen) / 100, t = Math.max(0, Math.min(50, Math.round(num(tahun))));
    for (var i = 1; i <= t; i++) out.push({ tahun: i, nilai: Math.round(v * Math.pow(1 + r, i)) });
    return { awal: Math.round(v), akhir: t ? out[t - 1].nilai : Math.round(v), per_tahun: out };
  }

  function brDetailBersih(jenis, d) {
    d = jsonDari(d, {});
    var keep = ['merek', 'platform', 'bunga', 'tenor', 'mulai', 'pajak', 'seri', 'kode', 'harga_rata', 'koin', 'catatan', 'gagal_bayar', 'nab', 'penerbit'];
    var o = {};
    keep.forEach(function (k) { if (d[k] !== undefined && d[k] !== '') o[k] = typeof d[k] === 'string' ? d[k].trim().slice(0, 80) : d[k]; });
    ['bunga', 'tenor', 'pajak', 'harga_rata', 'nab'].forEach(function (k) { if (o[k] !== undefined) { o[k] = num(o[k]); if (o[k] < 0) throw err('Angka tidak boleh minus'); } });
    if (o.mulai && !isDate(o.mulai)) throw err('Tanggal mulai tidak valid');
    if (o.bunga > 100) throw err('Bunga tidak masuk akal');
    if (o.gagal_bayar !== undefined) o.gagal_bayar = bool(o.gagal_bayar);
    return o;
  }
  // baris dompet untuk satu riwayat Brangkas. Hasil: id tx dompet (dipisah koma) atau ''.
  function brTulisDompet(store, db, user, a, r, dompet, nowIso) {
    var ids = [];
    if (!dompet) return '';
    var k = kantongDompet(db, user, dompet, a.pemilik !== 'bersama');
    var n = num(r.nominal);
    if (r.tipe === 'setor') {
      tulisTxVirtual(store, db, user, { id: 'br-' + r.id, tanggal: r.tanggal, nominal: n, kantong: k.id, keluar: true, vk: VK_BRANGKAS, keterangan: 'Ke Brangkas', sumber: 'brangkas' }, nowIso);
      ids.push('br-' + r.id);
    } else if (r.tipe === 'cair') {
      var modalBagian = Math.min(n, num(r.modal_keluar)), untung = n - num(r.modal_keluar);
      if (modalBagian > 0) { tulisTxVirtual(store, db, user, { id: 'br-' + r.id, tanggal: r.tanggal, nominal: modalBagian, kantong: k.id, keluar: false, vk: VK_BRANGKAS, keterangan: 'Dari Brangkas', sumber: 'brangkas' }, nowIso); ids.push('br-' + r.id); }
      if (untung > 0) { tulisHasilInvestasi(store, db, user, { id: 'bri-' + r.id, tanggal: r.tanggal, nominal: untung, kantong: k.id, keterangan: 'Hasil investasi (Brangkas)' }, nowIso); ids.push('bri-' + r.id); }
    } else if (r.tipe === 'kupon') {
      tulisHasilInvestasi(store, db, user, { id: 'bri-' + r.id, tanggal: r.tanggal, nominal: n, kantong: k.id, keterangan: 'Kupon / bunga (Brangkas)' }, nowIso);
      ids.push('bri-' + r.id);
    }
    return ids.join(',');
  }
  function brHapusDompet(store, db, r, nowIso) {
    String(r.tx_dompet || '').split(',').filter(Boolean).forEach(function (id) { hapusTxDompet(store, db, id, nowIso); });
  }

  function brangkasAksi(store, db, user, action, p, nowIso) {
    aktifFitur(store, 'brangkas');
    var today = nowIso.slice(0, 10);
    var ctx = { today: today, emas: store.hargaEmas || null };
    var jadi = function () { Object.keys(SCHEMA).forEach(function (t) { db[t] = store.all(t); }); return brView(db, user, ctx); };
    if (action === 'brangkas.list') return brView(db, user, ctx);

    if (action === 'brangkas.save') {
      var id = idSah(p.id), ex = byId(db.BrangkasAset || [])[id];
      if (ex && !brLihat(user, ex)) throw err('Aset tidak ditemukan');
      if (ex && ex.dihapus) throw err('Aset sudah dihapus');
      var jenis = ex ? ex.jenis : String(p.jenis || '');
      if (!ASET_JENIS[jenis]) throw err('Pilih jenis aset');
      var pemilik = ex ? ex.pemilik : (p.pemilik === 'bersama' ? 'bersama' : user.id);
      var a = { id: id, pemilik: pemilik, jenis: jenis, nama: teks(p.nama, 60) || ASET_JENIS[jenis].nama,
        detail: JSON.stringify(brDetailBersih(jenis, p.detail)), terkunci: p.terkunci === undefined ? !!ASET_JENIS[jenis].kunci : bool(p.terkunci),
        jatuh_tempo: p.jatuh_tempo ? String(p.jatuh_tempo) : '', tampil: p.tampil === undefined ? (ex ? bool(ex.tampil) : true) : bool(p.tampil),
        oleh: ex ? ex.oleh : user.id, dibuat: ex ? ex.dibuat : nowIso, diubah: nowIso, dihapus: '' };
      if (a.jatuh_tempo && !isDate(a.jatuh_tempo)) throw err('Tanggal jatuh tempo tidak valid');
      var modal0 = Math.max(0, Math.round(num(p.modal))), unit0 = Math.max(0, num(p.unit));
      if (!ex && p.dompet_kantong && !(modal0 > 0)) throw err('Isi modal kalau dananya dari dompet');
      store.upsert('BrangkasAset', a);
      db.BrangkasAset = store.all('BrangkasAset');
      // aset baru: setoran awal (modal) dari dompet atau aset yang sudah dimiliki (tanpa dompet).
      // Semua isian opsional: modal kosong tapi jumlah (gram/unit) diisi tetap dicatat (modal 0).
      if (!ex && (modal0 > 0 || unit0 > 0)) {
        var r0 = { id: id + '-awal', aset_id: id, tanggal: tanggalSah(p.tanggal, today), tipe: 'setor', nominal: modal0 > 0 ? nominalSah(modal0, 'Modal') : 0,
          unit: unit0, modal_keluar: 0, tutup: false, dompet_kantong: '', tx_dompet: '', keterangan: 'Modal awal', oleh: user.id, dibuat: nowIso, dihapus: '' };
        if (p.dompet_kantong) { r0.dompet_kantong = String(p.dompet_kantong); r0.tx_dompet = brTulisDompet(store, db, user, a, r0, r0.dompet_kantong, nowIso); }
        store.upsert('BrangkasRiwayat', r0);
      }
      return jadi();
    }
    if (action === 'brangkas.tampil') {
      var at = brAmbil(db, user, p.id), ut = clone(at); ut.tampil = bool(p.tampil); ut.diubah = nowIso;
      store.upsert('BrangkasAset', ut);
      return jadi();
    }
    if (action === 'brangkas.hapus') {
      var ah = brAmbil(db, user, p.id);
      if (brRiwayat(db, ah.id).some(function (r) { return r.tx_dompet; })) throw err('Aset punya transaksi dompet. Hapus riwayatnya dulu');
      brRiwayat(db, ah.id).forEach(function (r) { var h = clone(r); h.dihapus = nowIso; store.upsert('BrangkasRiwayat', h); });
      var dh = clone(ah); dh.dihapus = nowIso; dh.diubah = nowIso; store.upsert('BrangkasAset', dh);
      return jadi();
    }
    if (action === 'brangkas.riwayat.hapus') {
      var rh = byId(db.BrangkasRiwayat || [])[String(p.id || '')];
      if (!rh || rh.dihapus) return jadi();
      brAmbil(db, user, rh.aset_id);
      brHapusDompet(store, db, rh, nowIso);
      var hr = clone(rh); hr.dihapus = nowIso; store.upsert('BrangkasRiwayat', hr);
      return jadi();
    }
    if (['brangkas.setor', 'brangkas.cair', 'brangkas.nilai', 'brangkas.kupon'].indexOf(action) >= 0) {
      var as = brAmbil(db, user, p.aset_id), tipe = action.slice(9);
      var rid = idSah(p.id);
      if (byId(db.BrangkasRiwayat || [])[rid]) throw err('Riwayat sudah tercatat');
      var pos = brHitung(as, brRiwayat(db, as.id), ctx);
      if (pos.status === 'cair' && tipe !== 'nilai') throw err('Aset sudah dicairkan semua');
      var r = { id: rid, aset_id: as.id, tanggal: tanggalSah(p.tanggal, today), tipe: tipe, nominal: 0, unit: Math.max(0, num(p.unit)),
        modal_keluar: 0, tutup: false, dompet_kantong: '', tx_dompet: '', keterangan: teks(p.keterangan, 120), oleh: user.id, dibuat: nowIso, dihapus: '' };
      if (tipe === 'nilai') {
        // emas: unit = harga buyback per gram isian manual; lainnya: nominal = nilai sekarang
        if ((ASET_JENIS[as.jenis] || {}).nilai === 'emas') { r.unit = nominalSah(p.harga || p.unit, 'Harga per gram'); r.nominal = Math.round(r.unit * pos.unit); }
        else { r.nominal = Math.max(0, Math.round(num(p.nominal))); r.unit = 0; }
      } else if (tipe === 'cair') {
        if (pos.terkunci && !bool(p.paksa)) throw err('TERKUNCI');
        r.nominal = Math.max(0, Math.round(num(p.nominal)));   // nilai yang benar-benar diterima (boleh 0 kalau rugi total)
        r.tutup = bool(p.semua);
        if (r.tutup) { r.modal_keluar = pos.modal; r.unit = pos.unit; }
        else {
          if (r.unit > pos.unit + 1e-9) throw err('Melebihi jumlah yang dimiliki');
          r.modal_keluar = p.modal_keluar !== undefined && p.modal_keluar !== '' ? Math.round(num(p.modal_keluar))
            : (pos.unit > 0 && r.unit > 0 ? Math.round(pos.modal * r.unit / pos.unit) : Math.min(pos.modal, r.nominal));
          if (r.modal_keluar < 0 || r.modal_keluar > pos.modal) throw err('Modal yang dicairkan melebihi modal aset');
          if (!(r.nominal > 0)) throw err('Isi nominal yang diterima');
        }
      } else if (tipe === 'setor' && !(Math.round(num(p.nominal)) > 0) && r.unit > 0 && !p.dompet_kantong) {
        r.nominal = 0;   // tambah jumlah tanpa nominal (mis. hadiah emas): opsional
      } else {
        r.nominal = nominalSah(p.nominal);
      }
      if (p.dompet_kantong && tipe !== 'nilai') { r.dompet_kantong = String(p.dompet_kantong); r.tx_dompet = brTulisDompet(store, db, user, as, r, r.dompet_kantong, nowIso); }
      store.upsert('BrangkasRiwayat', r);
      return jadi();
    }
    throw err('Aksi tidak dikenal: ' + action);
  }

  // Tutup talangan / reimburse pakai uang bersama yang sudah dipegang orangnya: tidak ada transfer baru, saldo kantong tidak berubah.
  function tutupTitipan(store, db, user, ids, tgl, nowIso, transfer) {
    var tmap = byId(db.Transaksi), bmap = byId(db.Buku), total = 0, buku = '', pemilik = '';
    var list = ids.map(function (id) {
      var t = tmap[String(id)];
      if (!t || t.dihapus) throw err('Ada transaksi yang sudah tidak ada. Muat ulang dulu.');
      if (t.terbayar) throw err('Ada transaksi yang sudah dilunasi. Muat ulang dulu.');
      var p = bukuOfKantong(db, t.kantong);
      if (t.tipe !== 'Pengeluaran' || !bmap[t.buku] || bmap[t.buku].tipe !== 'Bersama' || !bmap[p] || bmap[p].tipe !== 'Pribadi') throw err('Ada transaksi yang bukan talangan');
      if (!canWrite(db, user, t.buku)) throw err('Kamu hanya bisa melihat transaksi ini');
      if (buku && (t.buku !== buku || p !== pemilik)) throw err('Pilih talangan dari satu orang saja');
      buku = t.buku; pemilik = p; total += num(t.nominal);
      return t;
    });
    var ada = computePegangan(db).filter(function (g) { return g.buku === buku && g.pemilik === pemilik; })[0];
    var pegang = ada ? ada.pegang : [], sisa = pegang.reduce(function (s, x) { return s + x.sisa; }, 0);
    // dipasangkan ke transfer tertentu: yang dipilih, atau yang sisanya pas dengan totalnya
    var tuju = pegang.filter(function (x) { return x.tipe === 'Transfer' && (transfer ? x.id === transfer : x.sisa === total); })[0];
    if (transfer && !tuju) throw err('Transfernya sudah tidak ada atau sudah terpakai. Muat ulang dulu.');
    if (transfer && tuju.sisa < total) throw err('Sisa transfer itu tidak cukup');
    if (sisa < total) throw err('Uang yang dipegang ' + bmap[pemilik].nama + ' tidak cukup. Muat ulang dulu.');
    list.forEach(function (t) { var u = clone(t); u.terbayar = tgl; u.tx_balik = tuju ? tuju.id : TITIPAN; u.diubah = nowIso; store.upsert('Transaksi', u); });
    // transfer tanpa keterangan: tulis peruntukannya
    if (tuju && !tuju.keterangan.trim()) {
      var tj = clone(tmap[tuju.id]); tj.keterangan = 'Pengganti ' + namaPeruntukan(list, byId(db.Kategori)); tj.diubah = nowIso;
      store.upsert('Transaksi', tj);
    }
    return { ids: list.map(function (t) { return t.id; }), total: total, titipan: true };
  }

  function handle(store, user, action, payload, nowIso) {
    payload = payload || {};
    cekFitur(store.fitur || null, action);
    var db = {};
    Object.keys(SCHEMA).forEach(function (t) { db[t] = store.all(t); });
    var today = nowIso.slice(0, 10);

    switch (action) {
      case 'bootstrap': {
        var months = {};
        liveTx(db).forEach(function (t) { months[String(t.tanggal).slice(0, 7)] = 1; });
        months[today.slice(0, 7)] = 1;
        // kategori setoran dibuat sekali; kalau Sheet sedang tidak bisa ditulis, bootstrap tetap jalan
        try { ensureKategoriSetoran(store, db); } catch (eSet) { /* pakai nama cadangan */ }
        return {
          version: VERSION, user: user, today: today,
          buku: sortBy(db.Buku, 'urutan'), users: db.Users,
          kategori: sortBy(db.Kategori, 'urutan'), kantong: sortBy(db.Kantong, 'urutan'),
          saldo: computeSaldo(db).saldo, bulan: Object.keys(months).sort().reverse(),
          utang: computeUtang(db), talangan: computeTalangan(db), pegangan: computePegangan(db), reimburse: computeReimburse(db), deposit: computeDeposit(db), pakai: pakaiKantong(db),
          rencana: db.Buku.reduce(function (m, b) { m[b.id] = rencanaBuku(b); return m; }, {}),
          fitur: store.fitur || null
        };
      }
      case 'month': {
        var bulan = String(payload.bulan || '');
        if (!isMonth(bulan)) throw err('Bulan tidak valid');
        return {
          bulan: bulan,
          transaksi: liveTx(db).filter(function (t) { return String(t.tanggal).slice(0, 7) === bulan; }),
          budget: effectiveBudget(db, bulan)
        };
      }
      case 'tx.save': {
        var ex = byId(db.Transaksi)[payload.id];
        if (ex && ex.dihapus) throw err('Transaksi sudah dihapus');
        if (ex && !canWrite(db, user, ex.buku)) throw err('Kamu hanya bisa melihat transaksi ini');
        if (ex && ex.sumber === 'auto') throw err('Catatan otomatis. Ubah lewat transaksi reimburse aslinya.');
        if (ex && SUMBER_FITUR[ex.sumber]) throw err('Dicatat oleh ' + SUMBER_FITUR[ex.sumber] + '. Ubah lewat ' + SUMBER_FITUR[ex.sumber] + '.');
        var t = cleanTx(payload, db, user, ex);
        // belanja pakai deposit: kelebihannya dicatat dengan id dari pengirim. Id itu sudah ada = kiriman ulang, jangan dicatat dua kali.
        var pecahId = String(payload.pecah_id || '').slice(0, 64), pakaiDep = t.tipe === 'Pengeluaran' && (payload.pakai_deposit === undefined ? isDariDeposit(ex) : bool(payload.pakai_deposit));
        if (pecahId && byId(db.Transaksi)[pecahId]) return { tx: ex || t };
        if (pakaiDep && ex && ex.terbayar && !isDeposit(ex)) throw err('Transaksi ini sudah ditandai dibayar. Batalkan dulu sebelum memakai deposit.');
        // transfer lama jadi deposit: hanya kalau belum dipakai menutup talangan
        if (ex && ex.tipe === 'Transfer' && isDeposit(t) && !isDeposit(ex) && arahTransfer(db, ex) === 'ganti' &&
          !computePegangan(db).some(function (g) { return g.pegang.some(function (x) { return x.id === ex.id && x.sisa === num(ex.nominal); }); })) throw err('Transfer ini sudah dipakai mengganti talangan, jadi tidak bisa jadi deposit.');
        var kolamLama = computeDeposit(db);
        // jika transaksi reimburse yang sudah terbayar diubah, catatan pemasukan otomatisnya ikut
        var linked = ex && ex.tx_balik ? byId(db.Transaksi)[ex.tx_balik] : null;
        if (linked && !linked.dihapus) {
          if (linked.tipe === 'Transfer' && String(linked.id).indexOf('rb-') === 0) {
            // reimburse diganti dari kantong buku bersama: 1 transfer milik transaksi ini saja
            if (t.tipe === 'Pengeluaran' && t.reimburse && t.buku === linked.buku) {
              var lt = clone(linked);
              lt.nominal = t.nominal; lt.keterangan = 'Ganti reimburse: ' + (t.keterangan || 'pengeluaran'); lt.diubah = nowIso;
              store.upsert('Transaksi', lt);
            } else { softDelete(store, linked, nowIso); t.terbayar = ''; t.tx_balik = ''; lepasSaldo(t); }
          } else if (linked.tipe === 'Transfer') {
            // pelunasan talangan: 1 transfer bisa menutup beberapa transaksi, jadi jangan diubah di sini.
            // Kalau transaksi ini tidak lagi berupa talangan, cukup lepas tandanya.
            var masihTalangan = t.tipe === 'Pengeluaran' && (!t.reimburse || bool(ex.reimburse)) && t.buku === linked.buku;
            if (!masihTalangan) { t.terbayar = ''; t.tx_balik = ''; lepasSaldo(t); }
          } else if (!t.reimburse || t.tipe !== 'Pengeluaran') {
            softDelete(store, linked, nowIso); t.terbayar = ''; t.tx_balik = '';
          } else {
            var lk = clone(linked);
            lk.nominal = t.nominal; lk.buku = t.buku;
            lk.keterangan = 'Reimburse: ' + (t.keterangan || 'pengeluaran'); lk.diubah = nowIso;
            store.upsert('Transaksi', lk);
          }
        }
        // transfer diubah jadi bukan transfer: pengeluaran yang dipasangkan ke sana kembali ke daftar
        if (ex && ex.tipe === 'Transfer' && t.tipe !== 'Transfer') db.Transaksi.forEach(function (x) {
          if (x.dihapus || x.tx_balik !== ex.id) return;
          var lp = clone(x); lp.terbayar = ''; lp.tx_balik = ''; lp.diubah = nowIso; lepasSaldo(lp); store.upsert('Transaksi', lp);
        });
        // ditutup pakai titipan: tandanya lepas kalau bukan lagi belanja buku itu dari kantong orang yang sama
        if (ex && ditutupPegangan(ex, byId(db.Transaksi)) && (t.tipe !== 'Pengeluaran' || t.buku !== ex.buku || bukuOfKantong(db, t.kantong) !== bukuOfKantong(db, ex.kantong))) { t.terbayar = ''; t.tx_balik = ''; }
        t.oleh = ex ? ex.oleh : user.id;
        t.sumber = ex ? (ex.sumber || 'app') : 'app';
        t.dibuat = ex ? ex.dibuat : nowIso;
        t.diubah = nowIso; t.dihapus = '';
        var bagian = pakaiDep ? bagiDeposit(db, t, geserDeposit(db, kolamLama, ex ? [ex] : [], []), pecahId || t.id + '-t') : [t];
        cekDeposit(db, kolamLama, geserDeposit(db, kolamLama, ex ? [ex] : [], bagian));
        bagian.forEach(function (x) { store.upsert('Transaksi', x); });
        return { tx: bagian[0], pecahan: bagian.slice(1) };
      }
      case 'tx.reimburse': {
        var rx = byId(db.Transaksi)[payload.id];
        if (!rx || rx.dihapus) throw err('Transaksi tidak ditemukan');
        if (payload.tolak !== undefined) {
          var hasilR;
          if (bool(payload.tolak)) {
            if (isTolak(rx)) return { tx: rx };   // kiriman ulang
            if (!bisaTolak(db, rx)) throw err('Transaksi ini bukan reimburse');
            if (!canWrite(db, user, rx.buku)) throw err('Kamu hanya bisa melihat transaksi ini');
            if (rx.terbayar) throw err('Sudah di-reimburse. Batalkan dulu sebelum menolak.');
            hasilR = tolakReimburse(db, rx);
          } else {
            if (!isTolak(rx)) return { tx: rx };   // sudah dibatalkan
            if (!canWrite(db, user, asalTolak(rx).buku)) throw err('Kamu hanya bisa melihat transaksi ini');
            hasilR = batalTolak(db, rx);
          }
          hasilR.diubah = nowIso;
          store.upsert('Transaksi', hasilR);
          return { tx: hasilR };
        }
        if (rx.tipe !== 'Pengeluaran' || !bool(rx.reimburse)) throw err('Transaksi ini bukan reimburse');
        if (!canWrite(db, user, rx.buku)) throw err('Kamu hanya bisa melihat transaksi ini');
        var rid = 'rb-' + rx.id, cur = byId(db.Transaksi)[rid];
        var upd = clone(rx);
        if (bool(payload.bayar)) {
          var tujuan = byId(db.Kantong)[payload.kantong];
          if (!tujuan) throw err('Pilih kantong tempat uang masuk');
          if (!bool(tujuan.aktif)) throw err('Kantong "' + tujuan.nama + '" nonaktif');
          // diganti dari kantong bersama: boleh masuk ke dompet orang yang membayar, walau disetujui pasangannya
          if (!canWrite(db, user, tujuan.buku) && !(payload.dari && tujuan.buku === bukuOfKantong(db, rx.kantong))) throw err('Kamu tidak bisa memakai kantong "' + tujuan.nama + '"');
          var tgl = isDate(payload.tanggal) ? payload.tanggal : today;
          var bukuRx = byId(db.Buku)[rx.buku];
          if (payload.dari) {
            // diganti dari kantong buku bersama: transfer keluarga -> kantong penerima, pengeluaran tetap dihitung
            var dari = byId(db.Kantong)[payload.dari];
            if (!bukuRx || bukuRx.tipe !== 'Bersama') throw err('Sumber kantong keluarga hanya untuk buku bersama');
            if (!dari || dari.buku !== rx.buku) throw err('Pilih kantong ' + bukuRx.nama + ' sebagai sumber uang');
            if (!bool(dari.aktif)) throw err('Kantong "' + dari.nama + '" nonaktif');
            if (dari.id === tujuan.id) throw err('Kantong sumber dan tujuan tidak boleh sama');
            store.upsert('Transaksi', { id: rid, tanggal: tgl, tipe: 'Transfer', nominal: rx.nominal, buku: rx.buku,
              kategori: '', kantong: dari.id, kantong_tujuan: tujuan.id,
              keterangan: 'Ganti reimburse: ' + (rx.keterangan || 'pengeluaran'), reimburse: false,
              oleh: user.id, sumber: 'auto', dibuat: cur ? cur.dibuat : nowIso, diubah: nowIso, dihapus: '',
              terbayar: '', tx_balik: '' });
            upd.terbayar = tgl; upd.tx_balik = rid; upd.diubah = nowIso;
            lepasSaldo(upd);
            if (isSaldoKhusus(dari) && !upd.saldo_khusus) upd.saldo_khusus = dari.id;   // diganti dari saldo khusus = dibayar saldo itu
            store.upsert('Transaksi', upd);
            return { tx: upd };
          }
          ensureKategoriReimburse(store, db);
          var masuk = { id: rid, tanggal: tgl, tipe: 'Pemasukan', nominal: rx.nominal, buku: rx.buku,
            kategori: KAT_REIMBURSE, kantong: tujuan.id, kantong_tujuan: '',
            keterangan: 'Reimburse: ' + (rx.keterangan || 'pengeluaran'), reimburse: false,
            oleh: user.id, sumber: 'auto', dibuat: cur ? cur.dibuat : nowIso, diubah: nowIso, dihapus: '',
            terbayar: '', tx_balik: '' };
          store.upsert('Transaksi', masuk);
          upd.terbayar = tgl; upd.tx_balik = rid; lepasSaldo(upd);
        } else {
          if (cur && !cur.dihapus) softDelete(store, cur, nowIso);
          upd.terbayar = ''; upd.tx_balik = ''; lepasSaldo(upd);
        }
        upd.diubah = nowIso;
        store.upsert('Transaksi', upd);
        return { tx: upd };
      }
      case 'talangan.lunas': {
        var ids = payload.ids || [];
        if (!ids.length) throw err('Pilih dulu transaksi yang mau dilunasi');
        if (ids.length > 100) throw err('Maksimal 100 transaksi sekaligus');
        if (bool(payload.titipan)) return tutupTitipan(store, db, user, ids, isDate(payload.tanggal) ? payload.tanggal : today, nowIso, String(payload.transfer || ''));
        var kanL = byId(db.Kantong), bmapL = byId(db.Buku);
        var srcK = kanL[payload.kantong], dstK = kanL[payload.kantong_tujuan];
        if (!srcK) throw err('Pilih kantong dompet bersama');
        if (!dstK) throw err('Pilih kantong tujuan');
        if (srcK.id === dstK.id) throw err('Kantong asal dan tujuan sama');
        if (!bool(srcK.aktif)) throw err('Kantong "' + srcK.nama + '" nonaktif');
        if (!bool(dstK.aktif)) throw err('Kantong "' + dstK.nama + '" nonaktif');
        var bSrc = bmapL[srcK.buku], bDst = bmapL[dstK.buku];
        if (!bSrc || bSrc.tipe !== 'Bersama') throw err('Kantong asal harus kantong dompet bersama');
        if (!bDst || bDst.tipe !== 'Pribadi') throw err('Kantong tujuan harus kantong pribadi');
        if (!canWrite(db, user, bSrc.id)) throw err('Kamu tidak bisa memakai kantong "' + srcK.nama + '"');
        var nomL = Math.round(num(payload.nominal));
        if (!(nomL > 0) || nomL > 1e12) throw err('Nominal harus lebih dari 0');
        var tglL = isDate(payload.tanggal) ? payload.tanggal : today;
        var txmapL = byId(db.Transaksi), pilih = [], totalPilih = 0;
        for (var iL = 0; iL < ids.length; iL++) {
          var p = txmapL[String(ids[iL])];
          if (!p || p.dihapus) throw err('Ada transaksi yang sudah tidak ada. Muat ulang dulu.');
          if (p.terbayar) throw err('Ada transaksi yang sudah dilunasi. Muat ulang dulu.');
          if (p.tipe !== 'Pengeluaran') throw err('Ada transaksi yang bukan talangan');
          if (p.buku !== bSrc.id) throw err('Ada transaksi yang bukan milik buku ' + bSrc.nama);
          var pk = kanL[p.kantong];
          if (!pk || pk.buku !== bDst.id) throw err('Ada transaksi yang tidak dibayar pakai kantong ' + bDst.nama);
          pilih.push(p); totalPilih += num(p.nominal);
        }
        var tidL = 'ln-' + tglL.replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 8);
        var ketL = String(payload.keterangan || '').trim().slice(0, 200) ||
          ('Pengganti ' + namaPeruntukan(pilih, byId(db.Kategori)));
        var trf = { id: tidL, tanggal: tglL, tipe: 'Transfer', nominal: nomL, buku: bSrc.id,
          kategori: '', kantong: srcK.id, kantong_tujuan: dstK.id, keterangan: ketL,
          reimburse: false, oleh: user.id, sumber: 'app', dibuat: nowIso, diubah: nowIso, dihapus: '',
          terbayar: '', tx_balik: '' };
        store.upsert('Transaksi', trf);
        pilih.forEach(function (p2) {
          var up = clone(p2); up.terbayar = tglL; up.tx_balik = tidL; up.diubah = nowIso;
          if (isSaldoKhusus(srcK)) up.saldo_khusus = srcK.id;   // talangan diganti dari saldo khusus = dibayar saldo itu
          store.upsert('Transaksi', up);
        });
        // selisih lebih/kurang tidak disimpan terpisah: computeUtang sudah menghitungnya
        // dari (total pengeluaran talangan - total transfer penggantian), jadi otomatis jalan ke bulan depan.
        return { tx: trf, ids: pilih.map(function (p3) { return p3.id; }), total: totalPilih, selisih: nomL - totalPilih };
      }
      case 'talangan.batal': {
        // batalkan penutupan pakai titipan: belanja kembali ke daftar, uangnya kembali tercatat dipegang
        var tmB = byId(db.Transaksi), kena = (payload.ids || []).map(function (x) { return tmB[String(x)]; })
          .filter(function (x) { return x && !x.dihapus && ditutupPegangan(x, tmB); });
        kena.forEach(function (x) { if (!canWrite(db, user, x.buku)) throw err('Kamu hanya bisa melihat transaksi ini'); });
        kena.forEach(function (x) { var ub2 = clone(x); ub2.terbayar = ''; ub2.tx_balik = ''; ub2.diubah = nowIso; store.upsert('Transaksi', ub2); });
        // keterangan otomatis di transfernya ikut dikosongkan, supaya peruntukannya tidak salah
        kena.forEach(function (x) {
          var tb2 = tmB[x.tx_balik], isi = tb2 && String(tb2.keterangan || '');
          var sama = tb2 && isi === 'Pengganti ' + namaPeruntukan(db.Transaksi.filter(function (y) { return !y.dihapus && y.tx_balik === tb2.id; }), byId(db.Kategori));
          if (sama) { var kb = clone(tb2); kb.keterangan = ''; kb.diubah = nowIso; store.upsert('Transaksi', kb); }
        });
        return { ids: kena.map(function (x) { return x.id; }) };
      }
      case 'tx.delete': {
        var d = byId(db.Transaksi)[payload.id];
        if (!d || d.dihapus) return { id: payload.id };        // idempoten
        if (!canWrite(db, user, d.buku)) throw err('Kamu hanya bisa melihat transaksi ini');
        if (d.sumber === 'auto') throw err('Catatan otomatis. Batalkan lewat transaksi reimburse aslinya.');
        if (SUMBER_FITUR[d.sumber]) throw err('Dicatat oleh ' + SUMBER_FITUR[d.sumber] + '. Hapus lewat ' + SUMBER_FITUR[d.sumber] + '.');
        if (isDeposit(d)) { var kolamD = computeDeposit(db); cekDeposit(db, kolamD, geserDeposit(db, kolamD, [d], [])); }
        if (d.tx_balik) {
          var dl = byId(db.Transaksi)[d.tx_balik];
          // transfer pelunasan talangan dibiarkan: bisa dipakai transaksi lain.
          // Selisihnya otomatis muncul sebagai titipan di kartu utang antar dompet.
          if (dl && !dl.dihapus && (dl.tipe !== 'Transfer' || String(dl.id).indexOf('rb-') === 0)) softDelete(store, dl, nowIso);
        }
        if (d.tipe === 'Transfer') {
          // hapus transfer pelunasan = batalkan pelunasannya, transaksi balik ke daftar talangan
          db.Transaksi.forEach(function (x) {
            if (x.dihapus || x.tx_balik !== d.id) return;
            var ub = clone(x); ub.terbayar = ''; ub.tx_balik = ''; ub.diubah = nowIso; lepasSaldo(ub);
            store.upsert('Transaksi', ub);
          });
        }
        softDelete(store, d, nowIso);
        return { id: d.id };
      }
      case 'kategori.save': {
        var kin = payload, kex = byId(db.Kategori)[kin.id];
        var nama = String(kin.nama || '').trim().slice(0, 40);
        if (!nama) throw err('Nama kategori wajib diisi');
        var tipe = String(kin.tipe || (kex && kex.tipe) || '');
        if (tipe !== 'Pengeluaran' && tipe !== 'Pemasukan') throw err('Tipe kategori tidak valid');
        var scope = String(kin.buku || '').split(',').map(function (s) { return s.trim(); })
          .filter(function (b) { return byId(db.Buku)[b]; });
        if (!scope.length) throw err('Pilih minimal satu buku');
        // boleh ubah hanya jika semua buku lama & baru yang disentuh bisa ditulis user,
        // atau buku yang tidak bisa ditulis tidak berubah
        var old = kex ? scopeOf(kex) : [];
        var touched = scope.filter(function (b) { return old.indexOf(b) < 0; })
          .concat(old.filter(function (b) { return scope.indexOf(b) < 0; }));
        touched.forEach(function (b) { if (!canWrite(db, user, b)) throw err('Tidak bisa mengubah kategori buku orang lain'); cekKelola(db, user, b, 'kategori'); });
        if (kex && !scope.concat(old).some(function (b) { return canWrite(db, user, b); })) throw err('Tidak bisa mengubah kategori ini');
        // sub-kategori: 2 level saja (induk -> sub). Sub ikut buku & pos induknya.
        var kmapS = byId(db.Kategori);
        var induk = kin.induk === undefined ? (kex ? String(kex.induk || '') : '') : String(kin.induk || '');
        var pos = kin.pos === undefined ? (kex ? String(kex.pos || '') : '') : String(kin.pos || '');
        if (pos && POS.indexOf(pos) < 0) throw err('Pos budget tidak dikenal');
        if (induk) {
          var ik = kmapS[induk];
          if (!ik) throw err('Induk kategori tidak ditemukan');
          if (kex && ik.id === kex.id) throw err('Kategori tidak bisa jadi sub dirinya sendiri');
          if (ik.induk) throw err('Sub-kategori tidak bisa punya sub lagi');
          if (isSistem(ik)) throw err('Kategori otomatis tidak bisa punya sub');
          if (ik.tipe !== tipe) throw err('Tipe sub harus sama dengan induknya');
          if (kex && db.Kategori.some(function (x) { return x.induk === kex.id; })) throw err('Kategori ini punya sub, jadi tidak bisa jadi sub');
          scope.forEach(function (b) { if (scopeOf(ik).indexOf(b) < 0) throw err('Sub harus di buku yang sama dengan induknya'); });
          pos = String(ik.pos || '');
        }
        if (tipe === 'Pemasukan') pos = '';
        if (kex && tipe !== kex.tipe && liveTx(db).some(function (t) { return t.kategori === kex.id; })) throw err('Kategori ini sudah dipakai transaksi, jadi tipenya tidak bisa diubah. Buat kategori baru.');
        // kategori saldo khusus harus tetap kategori utama yang aktif di dompet pemilik saldonya
        var saldoK = kex && db.Kantong.filter(function (x) { return bool(x.aktif) && x.saldo_kategori === kex.id; })[0];
        if (saldoK && (induk || tipe !== kex.tipe || scope.indexOf(saldoK.buku) < 0 || (kin.aktif !== undefined && !bool(kin.aktif)))) {
          throw err('Kategori ini dipakai saldo khusus "' + saldoK.nama + '". Ganti kategori saldonya dulu.');
        }
        var aktifBaru = kin.aktif === undefined ? (kex ? bool(kex.aktif) : true) : bool(kin.aktif);
        if (aktifBaru) {
          var kembar = kategoriKembar(db, nama, scope, induk, kex ? kex.id : '');
          if (kembar) throw err('Kategori "' + kembar.nama + '" sudah ada' + (induk ? ' di induk ini' : ' di buku ini'));
        } else if (kex && bool(kex.aktif)) {
          var lainH = old.filter(function (b) { return !canWrite(db, user, b); })[0];
          if (lainH) throw err('Kategori ini masih dipakai ' + byId(db.Buku)[lainH].nama + '. Lepas dari dompetmu saja.');
        }
        // kategori baru yang namanya sudah dipakai dompet lain: ikut memakai kategori itu, tidak membuat yang baru
        if (!kex && !induk && aktifBaru) {
          var samaN = db.Kategori.filter(function (x) { return bool(x.aktif) && !x.induk && !isSistem(x) && x.tipe === tipe && kunciNama(x.nama) === kunciNama(nama); });
          if (samaN.length) {
            var tambahB = scope.filter(function (b) { return !samaN.some(function (x) { return scopeOf(x).indexOf(b) >= 0; }); });
            if (!tambahB.length) throw err('Kategori "' + samaN[0].nama + '" sudah ada di buku ini');
            var ikut = clone(sortBy(samaN, 'urutan')[0]); ikut.buku = scopeOf(ikut).concat(tambahB).join(',');
            store.upsert('Kategori', ikut);
            return { kategori: ikut, bersama: true };
          }
        }
        var id = kex ? kex.id : (String(kin.id || '') || slug(nama));
        if (!kex && byId(db.Kategori)[id]) id = id + '-' + Math.random().toString(36).slice(2, 6);
        if (!kex) {
          var urMax = db.Kategori.reduce(function (m, x) { return Math.max(m, num(x.urutan)); }, 0);
          if (kin.urutan === undefined) kin.urutan = urMax + 1;
        }
        var kat = { id: id, nama: nama, tipe: tipe, buku: scope.join(','), induk: induk, pos: pos,
          warna: /^#[0-9a-fA-F]{6}$/.test(kin.warna || '') ? kin.warna : (kex ? kex.warna : '#7C9CFF'),
          hitung: kin.hitung === undefined ? (kex ? bool(kex.hitung) : true) : bool(kin.hitung),
          aktif: kin.aktif === undefined ? (kex ? bool(kex.aktif) : true) : bool(kin.aktif),
          urutan: kin.urutan !== undefined ? num(kin.urutan) : (kex ? num(kex.urutan) : db.Kategori.length + 1) };
        // dipakai buku bersama: selain manajer hanya boleh memasang / melepas dompetnya sendiri, isi kategorinya tetap
        if (kex && (kat.nama !== String(kex.nama).trim() || kat.tipe !== kex.tipe || kat.induk !== String(kex.induk || '') || kat.pos !== String(kex.pos || '') ||
          kat.warna !== kex.warna || kat.hitung !== bool(kex.hitung) || kat.aktif !== bool(kex.aktif) || kat.urutan !== num(kex.urutan))) {
          old.forEach(function (b) { cekKelola(db, user, b, 'kategori'); });
        }
        store.upsert('Kategori', kat);
        // pos induk berubah -> sub ikut
        if (!induk) db.Kategori.forEach(function (x) {
          if (x.induk === kat.id && String(x.pos || '') !== kat.pos) { var u = clone(x); u.pos = kat.pos; store.upsert('Kategori', u); }
        });
        return { kategori: kat };
      }
      case 'kategori.template': {
        var hasilT = terapkanTemplate(store, db, user, String(payload.buku || ''), String(payload.level || ''));
        hasilT.kategori = sortBy(db.Kategori, 'urutan');
        return hasilT;
      }
      case 'kategori.delete': {
        // payload: { id, sub_ke: '' (sub jadi kategori utama) | id induk lain | '_baru', nama_baru, tx_ke: id kategori pengganti }
        // Semua dicek dulu, baru ditulis (batch tidak boleh menyisakan tulisan setengah jadi).
        var kmapH = byId(db.Kategori), kh = kmapH[String(payload.id || '')];
        if (!kh) return { id: String(payload.id || '') };     // idempoten
        if (isSistem(kh)) throw err('Kategori otomatis tidak bisa dihapus');
        var scopeH = scopeOf(kh);
        if (!scopeH.every(function (b) { return canWrite(db, user, b); })) throw err('Tidak bisa menghapus kategori buku orang lain');
        scopeH.forEach(function (b) { cekKelola(db, user, b, 'kategori'); });
        var pakaiK = db.Kantong.filter(function (k) { return k.saldo_kategori === kh.id; })[0];
        if (pakaiK) throw err('Kategori ini dipakai saldo khusus "' + pakaiK.nama + '". Ganti kategori saldonya dulu.');
        var subsH = db.Kategori.filter(function (x) { return x.induk === kh.id; });
        var subKe = subsH.length ? String(payload.sub_ke || '') : '', indukBaru = null;
        var tujuanSub = null;   // kategori induk tujuan sub (lama atau baru)
        if (subKe === '_baru') {
          var namaB = String(payload.nama_baru || '').trim().slice(0, 40);
          if (!namaB) throw err('Isi nama kategori baru');
          var kembarB = kategoriKembar(db, namaB, scopeH, '', kh.id);
          if (kembarB) throw err('Kategori "' + kembarB.nama + '" sudah ada. Pilih "Pindah ke kategori lain".');
          var idB = slug(scopeH[0] + ' ' + namaB);
          if (!idB || kmapH[idB]) idB = (idB || 'kat') + '-' + Math.random().toString(36).slice(2, 6);
          indukBaru = { id: idB, nama: namaB, tipe: kh.tipe, buku: kh.buku, warna: kh.warna, hitung: bool(kh.hitung), aktif: true,
            urutan: num(kh.urutan), induk: '', pos: kh.tipe === 'Pemasukan' ? '' : String(kh.pos || '') };
          tujuanSub = indukBaru;
        } else if (subKe) {
          tujuanSub = kmapH[subKe];
          if (!tujuanSub || tujuanSub.id === kh.id) throw err('Kategori tujuan sub tidak ditemukan');
          if (tujuanSub.induk) throw err('Sub hanya bisa dipindah ke kategori utama');
          if (isSistem(tujuanSub)) throw err('Kategori otomatis tidak bisa punya sub');
          if (tujuanSub.tipe !== kh.tipe) throw err('Tipe kategori tujuan harus sama');
        }
        subsH.forEach(function (s) {
          if (tujuanSub) {
            if (!scopeOf(s).every(function (b) { return scopeOf(tujuanSub).indexOf(b) >= 0; })) throw err('Kategori tujuan harus di buku yang sama');
            var dobelS = !indukBaru && kategoriKembar(db, s.nama, scopeOf(s), tujuanSub.id, s.id);
            if (dobelS && bool(s.aktif)) throw err('Sub "' + s.nama + '" sudah ada di ' + tujuanSub.nama + '. Ganti nama salah satunya dulu.');
          } else if (bool(s.aktif)) {
            var dobelU = kategoriKembar(db, s.nama, scopeOf(s), '', s.id);
            if (dobelU && dobelU.id !== kh.id) throw err('Kategori utama "' + s.nama + '" sudah ada. Ganti nama sub-nya dulu atau pindahkan ke kategori lain.');
          }
        });
        // kategori pengganti untuk transaksi: pilihan user, atau tujuan sub, atau induknya (kalau yang dihapus sub)
        var txH = db.Transaksi.filter(function (t) { return t.kategori === kh.id; });
        var txKe = String(payload.tx_ke || '') || (tujuanSub ? tujuanSub.id : '') || String(kh.induk || '');
        var penggantiH = txKe === (indukBaru && indukBaru.id) ? indukBaru : kmapH[txKe];
        if (penggantiH && penggantiH.id === kh.id) penggantiH = null;
        if (txH.length) {
          if (!penggantiH) throw err('Ada ' + txH.length + ' transaksi di kategori ini. Pilih kategori pengganti.');
          if (isSistem(penggantiH)) throw err('Kategori otomatis tidak bisa dipilih sebagai pengganti');
          if (penggantiH.tipe !== kh.tipe) throw err('Tipe kategori pengganti harus sama');
          var bukuTx = {}; txH.forEach(function (t) { if (!t.dihapus) bukuTx[isTolak(t) && scopeOf(kh).indexOf(t.buku) < 0 ? asalTolak(t).buku : bukuBiaya(db, t)] = 1; });
          Object.keys(bukuTx).forEach(function (b) {
            if (scopeOf(penggantiH).indexOf(b) < 0) throw err('Kategori pengganti tidak tersedia di buku ' + ((byId(db.Buku)[b] || {}).nama || b));
          });
        }
        // --- tulis ---
        store.remove('Kategori', kh.id);   // dihapus dulu supaya nama yang sama bisa dipakai kategori baru
        if (indukBaru) { store.upsert('Kategori', indukBaru); kmapH[indukBaru.id] = indukBaru; }
        subsH.forEach(function (s) {
          var us = clone(s);
          us.induk = tujuanSub ? tujuanSub.id : '';
          us.pos = tujuanSub ? String(tujuanSub.pos || '') : String(kh.pos || '');
          store.upsert('Kategori', us); kmapH[us.id] = us;
        });
        // kategori asal di tanda 'ditolak' ikut diganti, supaya pembatalannya tidak kembali ke kategori yang sudah hilang
        if (penggantiH) db.Transaksi.forEach(function (t) {
          var asalK = isTolak(t) && asalTolak(t).kategori === kh.id, kena = t.kategori === kh.id;
          if (!kena && !asalK) return;
          var ut = clone(t); if (kena) ut.kategori = penggantiH.id;
          if (asalK) ut.tx_balik = String(t.tx_balik).replace('|' + kh.id, '|' + penggantiH.id);
          ut.diubah = nowIso; store.upsert('Transaksi', ut);
        });
        // budget (hanya di induk): digabung ke induk pengganti kalau ada di buku yang sama, selain itu dihapus
        var indukG = penggantiH ? kmapH[indukDari(kmapH, penggantiH.id)] : (tujuanSub || null);
        var budgetMap = byId(db.Budget), budgetPindah = 0;
        db.Budget.filter(function (r) { return r.kategori === kh.id; }).forEach(function (r) {
          store.remove('Budget', r.id); delete budgetMap[r.id];
          if (indukG && indukG.id !== kh.id && scopeOf(indukG).indexOf(r.buku) >= 0) {
            var gid = r.bulan + '|' + r.buku + '|' + indukG.id, g = budgetMap[gid];
            var row = { id: gid, bulan: r.bulan, buku: r.buku, kategori: indukG.id, nominal: (g ? num(g.nominal) : 0) + num(r.nominal) };
            store.upsert('Budget', row); budgetMap[gid] = row; budgetPindah++;
          } else {
            // bulan itu tetap punya snapshot sendiri supaya budget bulan lain tidak ikut berubah
            var sisa = Object.keys(budgetMap).some(function (id) { var x = budgetMap[id]; return x.bulan === r.bulan && x.buku === r.buku; });
            if (!sisa) { var ph = { id: r.bulan + '|' + r.buku + '|_', bulan: r.bulan, buku: r.buku, kategori: '_', nominal: 0 }; store.upsert('Budget', ph); budgetMap[ph.id] = ph; }
          }
        });
        return { id: kh.id, sub: subsH.length, transaksi: txH.length, budget_pindah: budgetPindah,
          kategori_baru: indukBaru, pengganti: penggantiH ? penggantiH.id : '' };
      }
      case 'buku.manajer': {
        var bm = byId(db.Buku)[String(payload.buku || '')];
        if (!bm || bm.tipe !== 'Bersama') throw err('Manajer keuangan hanya untuk buku bersama');
        var calon = byId(db.Users || [])[String(payload.user || '')];
        if (!calon) throw err('Pilih user yang ada');
        // pertama kali: siapa pun yang login boleh memilih. Setelah itu: hanya manajer saat ini (atau admin lewat Panel Admin)
        if (bm.manajer && bm.manajer !== user.id) throw err('Hanya manajer keuangan saat ini yang bisa menggantinya');
        var bu = clone(bm); bu.manajer = calon.id;
        store.upsert('Buku', bu);
        return { buku: bu };
      }
      case 'budget.rencana': {
        var bkR = String(payload.buku || ''), blR = String(payload.bulan || today.slice(0, 7));
        if (!isMonth(blR)) throw err('Bulan tidak valid');
        var bR = cekAturRencana(db, user, bkR);
        var gaji = Math.round(num(payload.penghasilan));
        if (!(gaji > 0) || gaji > 1e12) throw err('Isi penghasilan per bulan');
        var hasil = bagiRencana(indukRencana(db, bkR), gaji, payload.rasio);
        // nominal per kategori boleh diubah user sebelum simpan (hanya induk yang ikut rencana)
        var ubah = payload.items || {};
        Object.keys(ubah).forEach(function (k) { if (k in hasil.items) hasil.items[k] = Math.max(0, Math.round(num(ubah[k]))); });
        var bRow = clone(bR); bRow.penghasilan = gaji; bRow.rasio = hasil.rasio; bRow.rencana_diubah = nowIso;
        store.upsert('Buku', bRow);
        handle(store, user, 'budget.save', { bulan: blR, buku: bkR, items: hasil.items, pendapatan: gaji }, nowIso);
        db.Budget = store.all('Budget');
        hasil.bulan = blR; hasil.buku = bkR;
        hasil.total = Object.keys(hasil.items).reduce(function (t, k) { return t + hasil.items[k]; }, 0);
        hasil.budget = effectiveBudget(db, blR)[bkR];
        return hasil;
      }
      case 'kantong.save': {
        var kin2 = payload, kx = byId(db.Kantong)[kin2.id];
        var buku = kx ? kx.buku : String(kin2.buku || '');
        if (!canWrite(db, user, buku)) throw err('Kamu hanya bisa melihat kantong ini');
        var nm = String(kin2.nama || '').trim().slice(0, 40);
        if (!nm) throw err('Nama kantong wajib diisi');
        var jenis = String(kin2.jenis || (kx && kx.jenis) || '');
        if (JENIS_KANTONG.indexOf(jenis) < 0) throw err('Jenis kantong tidak valid');
        var kid = kx ? kx.id : (String(kin2.id || '') || slug(nm + '-' + buku));
        if (!kx && byId(db.Kantong)[kid]) kid = kid + '-' + Math.random().toString(36).slice(2, 6);
        var k2 = { id: kid, nama: nm, jenis: jenis, buku: buku,
          saldo_awal: kx ? num(kx.saldo_awal) : 0,
          per_tanggal: kx ? String(kx.per_tanggal || addDays(today, -1)) : addDays(today, -1),
          limit: Math.max(0, num(kin2.limit !== undefined ? kin2.limit : (kx ? kx.limit : 0))),
          aktif: kin2.aktif === undefined ? (kx ? bool(kx.aktif) : true) : bool(kin2.aktif),
          urutan: kin2.urutan !== undefined ? num(kin2.urutan) : (kx ? num(kx.urutan) : db.Kantong.length + 1) };
        // saldo khusus: field yang tidak dikirim (form kantong biasa) dibiarkan seperti semula
        k2.saldo_kategori = String((kin2.saldo_kategori !== undefined ? kin2.saldo_kategori : (kx && kx.saldo_kategori)) || '');
        k2.topup = 0; k2.batas = 0;
        if (k2.saldo_kategori) {
          k2.topup = Math.min(1e12, Math.max(0, Math.round(num(kin2.topup !== undefined ? kin2.topup : (kx && kx.topup)))));
          k2.batas = Math.min(1e12, Math.max(0, Math.round(num(kin2.batas !== undefined ? kin2.batas : (kx && kx.batas)))));
          if ((byId(db.Buku)[buku] || {}).tipe !== 'Bersama') throw err('Saldo khusus hanya untuk buku bersama');
          if (jenis === 'Kredit') throw err('Kartu kredit tidak bisa jadi saldo khusus');
          if (!kx || kx.saldo_kategori !== k2.saldo_kategori) {
            var ks2 = byId(db.Kategori)[k2.saldo_kategori];
            if (!ks2 || ks2.tipe !== 'Pengeluaran' || ks2.induk || isSistem(ks2) || !bool(ks2.aktif) || !bool(ks2.hitung) || scopeOf(ks2).indexOf(buku) < 0) throw err('Pilih kategori pengeluaran utama untuk saldo ini');
          }
          var dobelK = db.Kantong.filter(function (x) { return x.id !== k2.id && x.buku === buku && bool(x.aktif) && x.saldo_kategori === k2.saldo_kategori; })[0];
          if (dobelK && k2.aktif) throw err('Kategori itu sudah dipakai saldo "' + dobelK.nama + '"');
        }
        if (kin2.saldo_sekarang !== undefined && kin2.saldo_sekarang !== null && kin2.saldo_sekarang !== '') {
          var delta = kx ? (computeSaldo(db).delta[kx.id] || 0) : 0;
          k2.saldo_awal = Math.round(num(kin2.saldo_sekarang) - delta);
        }
        store.upsert('Kantong', k2);
        db.Kantong = store.all('Kantong');
        return { kantong: k2, saldo: computeSaldo(db).saldo[k2.id] };
      }
      case 'kantong.delete': {
        var kd = byId(db.Kantong)[String(payload.id || '')];
        if (!kd) return { id: String(payload.id || '') };     // idempoten
        if (!canWrite(db, user, kd.buku)) throw err('Kamu hanya bisa melihat kantong ini');
        var nd = pakaiKantong(db)[kd.id];
        if (nd) throw err('"' + kd.nama + '" punya ' + nd + ' catatan, jadi tidak bisa dihapus. Nonaktifkan saja.');
        store.remove('Kantong', kd.id);
        return { id: kd.id };
      }
      case 'kantong.topup': {
        // konfirmasi topup bulanan: { tanggal, dari, items: [{ id, nominal }] } -> satu Transfer per saldo khusus.
        // Satu topup per saldo per bulan (id tetap), jadi aman kalau dikonfirmasi berdua atau terkirim dua kali.
        // Batas dijaga di layar; di sini yang dicatat = uang yang benar-benar dipindah.
        var tglT = String(payload.tanggal || today), dariT = byId(db.Kantong)[payload.dari], itT = payload.items || [];
        if (!isDate(tglT)) throw err('Tanggal tidak valid');
        if (!itT.length || itT.length > 50) throw err('Pilih saldo yang mau di-topup');
        if (!dariT || !bool(dariT.aktif) || isSaldoKhusus(dariT)) throw err('Pilih kantong sumber topup');
        var blT = tglT.slice(0, 7), txT = byId(db.Transaksi), lewatT = [];
        var barisT = itT.map(function (x) {
          var kT = byId(db.Kantong)[x && x.id];
          if (!isSaldoKhusus(kT) || !bool(kT.aktif)) throw err('Saldo khusus tidak ditemukan. Muat ulang dulu.');
          if (kT.buku !== dariT.buku) throw err('Sumber topup harus dari dompet yang sama');
          var idT = 'tp-' + blT + '-' + kT.id, exT = txT[idT];
          if (exT && !exT.dihapus) {
            if (isTopupSaldo(exT) && exT.saldo_khusus === kT.id && String(exT.tanggal).slice(0, 7) === blT) { lewatT.push(kT.id); return null; }
            idT = 'tp-' + Math.random().toString(36).slice(2, 10) + nowIso.replace(/\D/g, '').slice(0, 14);   // catatan lamanya sudah dipindah ke bulan / saldo lain
          }
          var rT = cleanTx({ id: idT, tanggal: tglT, tipe: 'Transfer', nominal: x.nominal, kantong: dariT.id, kantong_tujuan: kT.id, keterangan: 'Topup ' + kT.nama }, db, user, null);
          rT.oleh = user.id; rT.sumber = 'app'; rT.dibuat = nowIso; rT.diubah = nowIso; rT.dihapus = '';
          return rT;
        }).filter(Boolean);
        barisT.forEach(function (x) { store.upsert('Transaksi', x); });
        return { tx: barisT, dilewati: lewatT };
      }
      case 'budget.save': {
        var bl = String(payload.bulan || ''), bk = String(payload.buku || '');
        if (!isMonth(bl)) throw err('Bulan tidak valid');
        if (!canWrite(db, user, bk)) throw err('Kamu hanya bisa melihat budget buku ini');
        cekKelola(db, user, bk, 'budget');
        var bulanIni = today.slice(0, 7);
        if (bl < bulanIni) throw err('Budget bulan yang sudah lewat terkunci');
        if (bl > addMonth(bulanIni, 12)) throw err('Budget hanya bisa diatur sampai 12 bulan ke depan');
        var items = payload.items || {}, kmap = byId(db.Kategori), saved = 0;
        // simpan semua item termasuk 0 agar bulan ini punya snapshot sendiri
        var effB = effectiveBudget(db, bl)[bk], eff = effB.items;
        var all = {};
        // reset: semua angka bulan ini jadi 0 (bulan berikutnya yang belum diatur ikut 0)
        Object.keys(eff).forEach(function (k) { all[k] = payload.reset ? 0 : eff[k]; });
        if (payload.reset) {
          items = {};
          // reset hanya bulan ini: bulan depan yang belum punya snapshot sendiri dikunci ke angka lama dulu
          var nb = addMonth(bl, 1);
          var adaNb = db.Budget.some(function (r) { return r.buku === bk && String(r.bulan) === nb; });
          if (!adaNb && effB.sumber && nb <= addMonth(bulanIni, 12)) {
            Object.keys(eff).forEach(function (k) { store.upsert('Budget', { id: nb + '|' + bk + '|' + k, bulan: nb, buku: bk, kategori: k, nominal: eff[k] }); });
            store.upsert('Budget', { id: nb + '|' + bk + '|' + BUDGET_PENDAPATAN, bulan: nb, buku: bk, kategori: BUDGET_PENDAPATAN, nominal: effB.pendapatan });
          }
        }
        var pend = payload.reset ? 0 : (payload.pendapatan == null ? effB.pendapatan : num(payload.pendapatan));
        all[BUDGET_PENDAPATAN] = Math.min(1e12, Math.max(0, Math.round(pend)));
        // budget hanya di kategori induk
        Object.keys(items).forEach(function (k) { if (kmap[k] && !kmap[k].induk) all[k] = Math.max(0, Math.round(num(items[k]))); });
        Object.keys(all).forEach(function (k) {
          store.upsert('Budget', { id: bl + '|' + bk + '|' + k, bulan: bl, buku: bk, kategori: k, nominal: all[k] });
          saved++;
        });
        if (!saved) store.upsert('Budget', { id: bl + '|' + bk + '|_', bulan: bl, buku: bk, kategori: '_', nominal: 0 });
        db.Budget = store.all('Budget');
        return { bulan: bl, buku: bk, budget: effectiveBudget(db, bl)[bk] };
      }
      case 'batch': {
        var ops = payload.ops || [];
        if (ops.length > 200) throw err('Terlalu banyak operasi');
        return { results: ops.map(function (op) {
          if (op.action === 'batch') return { ok: false, error: 'Nested batch' };
          try { return { ok: true, opId: op.opId, data: handle(store, user, op.action, op.payload, nowIso) }; }
          catch (e) { return { ok: false, opId: op.opId, error: e.userFacing ? e.message : 'Kesalahan server: ' + e.message }; }
        }) };
      }
      default:
        if (String(action).indexOf('todo.') === 0) return todoAksi(store, db, user, action, payload, nowIso);
        if (String(action).indexOf('komitmen.') === 0) return komitmenAksi(store, db, user, action, payload, nowIso);
        if (String(action).indexOf('pengesahan.') === 0) return pengesahanAksi(store, db, user, action, payload || {}, nowIso);
        if (String(action).indexOf('jurnal.') === 0) return jurnalAksi(store, db, user, action, payload, nowIso);
        if (String(action).indexOf('siklus.') === 0) return siklusAksi(store, db, user, action, payload, nowIso);
        if (String(action).indexOf('cj.') === 0) return cjAksi(store, db, user, action, payload, nowIso);
        if (String(action).indexOf('km.') === 0) return kmAksi(store, db, user, action, payload, nowIso);
        if (String(action).indexOf('brangkas.') === 0) return brangkasAksi(store, db, user, action, payload, nowIso);
        throw err('Aksi tidak dikenal: ' + action);
    }
  }

  // ---------- memory store (mode demo & test) ----------
  function memoryStore(seed) {
    var data = {};
    Object.keys(SCHEMA).forEach(function (t) { data[t] = (seed && seed[t] ? seed[t] : []).map(function (r) { return JSON.parse(JSON.stringify(r)); }); });
    // kalender tiruan: menyimpan event di memori, bisa dibuat gagal lewat calendar.gagal = 'pesan'
    var calendar = {
      events: {}, n: 0, gagal: '',
      upsert: function (id, spec) {
        if (this.gagal) throw new Error(this.gagal);
        if (!id || !this.events[id]) id = 'ev-' + (++this.n);
        this.events[id] = spec; return id;
      },
      remove: function (id) { if (this.gagal) throw new Error(this.gagal); delete this.events[id]; }
    };
    return {
      data: data, calendar: calendar,
      all: function (t) { return data[t].map(function (r) { return JSON.parse(JSON.stringify(r)); }); },
      upsert: function (t, obj) {
        var row = {}; SCHEMA[t].forEach(function (h) { row[h] = obj[h] === undefined ? '' : obj[h]; });
        for (var i = 0; i < data[t].length; i++) if (data[t][i].id === row.id) { data[t][i] = row; return row; }
        data[t].push(row); return row;
      },
      remove: function (t, id) { data[t] = data[t].filter(function (r) { return r.id !== id; }); }
    };
  }

  return {
    VERSION: VERSION, SCHEMA: SCHEMA, FITUR: FITUR, fiturDariAksi: fiturDariAksi, fiturAktif: fiturAktif, cekFitur: cekFitur, TIPE_TX: TIPE_TX, JENIS_KANTONG: JENIS_KANTONG,
    canWrite: canWrite, canKelola: canKelola, writableBuku: writableBuku, computeSaldo: computeSaldo, txEffects: txEffects,
    effectiveBudget: effectiveBudget, addMonth: addMonth, BUDGET_PENDAPATAN: BUDGET_PENDAPATAN, summarize: summarize, txInBuku: txInBuku,
    isSaldoKhusus: isSaldoKhusus, isTopupSaldo: isTopupSaldo, isDariSaldo: isDariSaldo, bukuBiaya: bukuBiaya, statusSaldo: statusSaldo,
    bukuOfKantong: bukuOfKantong, scopeOf: scopeOf, bool: bool, num: num, byId: byId,
    addDays: addDays, slug: slug, handle: handle, memoryStore: memoryStore, cleanTx: cleanTx,
    isTolak: isTolak, asalTolak: asalTolak, tolakReimburse: tolakReimburse, batalTolak: batalTolak, kunciNama: kunciNama, gabungKategori: gabungKategori, isDeposit: isDeposit, isPenanda: isPenanda, isDariDeposit: isDariDeposit, computeDeposit: computeDeposit, geserDeposit: geserDeposit, cekDeposit: cekDeposit, bagiDeposit: bagiDeposit,
    computeUtang: computeUtang, computeTalangan: computeTalangan, computePegangan: computePegangan, computeReimburse: computeReimburse, isTalanganReimburse: isTalanganReimburse, pakaiPegangan: pakaiPegangan, TITIPAN: TITIPAN, namaPeruntukan: namaPeruntukan, arahTransfer: arahTransfer, reimburseInternal: reimburseInternal,
    KAT_REIMBURSE: KAT_REIMBURSE, KAT_SETORAN: KAT_SETORAN, KAT_SETORAN_MASUK: KAT_SETORAN_MASUK,
    TEMPLATE_KATEGORI: TEMPLATE_KATEGORI, TEMPLATE_LEVEL: TEMPLATE_LEVEL, POS: POS, POS_NAMA: POS_NAMA, RASIO_BAKU: RASIO_BAKU,
    templateDaftar: templateDaftar, jenisTemplate: jenisTemplate, bolehAturRencana: bolehAturRencana, bukuKosong: bukuKosong,
    bagiRencana: bagiRencana, indukRencana: indukRencana, parseRasio: parseRasio, normNama: normNama, isSistem: isSistem, indukDari: indukDari,
    cleanTodo: cleanTodo, canWriteTodo: canWriteTodo, todoEventSpec: todoEventSpec, todoPerluEvent: todoPerluEvent, todoKeGcal: todoKeGcal,
    todoSudahLewat: todoSudahLewat, todoSyncMassal: todoSyncMassal, todoTidakDikirimLewat: todoTidakDikirimLewat,
    komitmenView: komitmenView, cariKomitmen: cariKomitmen, hashLembar: hashLembar, lembarItems: lembarItems, nomorDariKueri: nomorDariKueri, normCari: normCari,
    ayatDari: ayatDari, pembukaDari: pembukaDari, slotTtd: slotTtd,
    isTime: isTime, TODO_BERSAMA: TODO_BERSAMA, TODO_DURASI: TODO_DURASI, TODO_SELESAI_EVENT: TODO_SELESAI_EVENT,
    TODO_TIPE: TODO_TIPE, todoTipe: todoTipe, evaluasiPengingat: evaluasiPengingat, EVALUASI_JUDUL: EVALUASI_JUDUL,
    EVALUASI_PENGINGAT_JAM: EVALUASI_PENGINGAT_JAM,
    Siklus: Siklus, siklusView: siklusView, siklusPemilik: siklusPemilik, SIKLUS_PEMILIK: SIKLUS_PEMILIK, SIKLUS_VERSI_TEKS: SIKLUS_VERSI_TEKS,
    CJ: CJ,
    VK_KM: VK_KM, VK_BRANGKAS: VK_BRANGKAS, isVirtual: isVirtual, SUMBER_FITUR: SUMBER_FITUR, KAT_HASIL_INVESTASI: KAT_HASIL_INVESTASI,
    KM: { JENIS: KM_JENIS, STATUS: KM_STATUS, KAS: KAS, bagi: kmBagi, rencana: kmRencana, hitung: kmHitung, teksWa: kmTeksWa, csv: kmCsv },
    Brangkas: { JENIS: ASET_JENIS, hitung: brHitung, view: brView, totalAset: totalAset, proyeksi: proyeksi, jatuhTempo: brJatuhTempo, hariAntara: hariAntara }
  };
})();
export default KantongCore;
