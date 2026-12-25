/* Family App — Isi mode demo.
   Mode demo langsung berisi data contoh di SEMUA fitur supaya bisa dicek tanpa tutorial / isi data awal:
   Kantong (kategori, budget, transaksi 2 bulan), Agenda (to-do, catatan, siklus), Kantong Mini, Brangkas,
   Komitmen (pasal & tanda tangan), Daily Mood (profil & jurnal 3 minggu), Couple Journaling.
   Data dibuat lewat KantongCore.handle (logika yang sama dengan server), tanggal relatif ke hari ini.
   Semua data demo tersimpan di HP ini saja, tidak pernah dikirim ke server.
   Dipakai oleh: shared/base.js (Kantong/Agenda/Mini/Brangkas), komitmen/komitmen.js, daily-mood/app.js & berdua.js.
   Mandiri (tidak butuh base.js) supaya bisa dimuat halaman Komitmen & Daily Mood. */
'use strict';

// Naikkan angka ini kalau isi awal demo berubah: data demo lama di HP dibuang sekali (lihat demoTables di base.js).
var DEMO_VERSI = 6;   // 3 = demo langsung berisi data contoh di semua fitur, 4 = saldo khusus, 5 = talangan & uang RT yang dipegang

// Fitur tambahan (bawaan mati di akun asli) ikut menyala di mode demo supaya bisa dicoba.
var DEMO_FITUR = { kantong_mini: true, brangkas: true };

var DemoIsi = (function () {
  var R = { id: 'riki', nama: 'Riki', buku: 'riki' }, F = { id: 'istri', nama: 'Febie', buku: 'istri' };
  var USERS = [{ id: 'riki', nama: 'Riki', buku: 'riki', peran: 'master' }, { id: 'istri', nama: 'Febie', buku: 'istri', peran: 'anggota' }];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function hari(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); }
  function waktu(tgl, jam) { return tgl + 'T' + (jam || '20:00') + ':00+07:00'; }
  function awalBulan(geser) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(1); d.setMonth(d.getMonth() + geser); return iso(d); }
  function tglBulan(geser, tgl) {   // tanggal ke-n pada bulan (0 = bulan ini, -1 = bulan lalu); dibatasi akhir bulan
    var a = awalBulan(geser).slice(0, 8), akhir = new Date(+a.slice(0, 4), +a.slice(5, 7), 0).getDate();
    return a + pad(Math.min(tgl, akhir));
  }

  // Jalankan aksi; kalau satu langkah gagal (mis. aturan berubah), langkah lain tetap jalan.
  function jalan(C, st) {
    return function (u, aksi, p, kapan) {
      try { return C.handle(st, u, aksi, p || {}, kapan || new Date().toISOString()); }
      catch (e) { if (typeof console !== 'undefined') console.warn('[demo] ' + aksi + ': ' + e.message); return null; }
    };
  }

  // ---------- struktur awal: buku, user, kantong bersaldo ----------
  function seed() {
    var per = awalBulan(-2);   // semua data contoh bertanggal setelah ini
    var kan = [['cash-riki', 'Cash', 'Cash', 'riki', 750000], ['rek-riki', 'Rekening BCA', 'Debit', 'riki', 24000000],
      ['cash-istri', 'Cash', 'Cash', 'istri', 600000], ['rek-istri', 'Rekening Mandiri', 'Debit', 'istri', 9500000],
      ['kas-rt', 'Dompet RT', 'Debit', 'rt', 38000000]]
      .map(function (k, i) { return { id: k[0], nama: k[1], jenis: k[2], buku: k[3], saldo_awal: k[4], per_tanggal: per, limit: 0, aktif: true, urutan: i + 1 }; });
    return {
      Buku: [{ id: 'riki', nama: 'Riki', tipe: 'Pribadi', pemilik: 'riki', urutan: 1 }, { id: 'istri', nama: 'Febie', tipe: 'Pribadi', pemilik: 'istri', urutan: 2 },
        { id: 'rt', nama: 'Rumah Tangga', tipe: 'Bersama', pemilik: '', urutan: 3, manajer: '' }],
      Users: USERS.slice(), Kategori: [], Kantong: kan, Budget: [], Transaksi: [], Todo: [], Siklus: [], SiklusAtur: []
    };
  }

  // ---------- Kantong: manajer, template kategori, budget 40:30:20:10, transaksi 2 bulan ----------
  function kantong(C, st, h) {
    h(R, 'bootstrap');
    h(R, 'buku.manajer', { buku: 'rt', user: 'riki' });
    h(R, 'kategori.template', { buku: 'riki', level: 'simpel' });
    h(F, 'kategori.template', { buku: 'istri', level: 'simpel' });
    h(R, 'kategori.template', { buku: 'rt', level: 'simpel' });

    var kat = {};   // 'buku|nama' -> id
    st.all('Kategori').forEach(function (k) { kat[k.buku + '|' + k.nama] = k.id; });
    function k(buku, nama) { return kat[buku + '|' + nama] || ''; }

    // budget: bulan lalu & bulan ini
    [-1, 0].forEach(function (g) {
      var bulan = awalBulan(g).slice(0, 7);
      [[R, 'riki', { 'Makan/jajan': 1500000, 'Ojol/taxi': 400000, 'Kendaraan pribadi': 350000, 'Paket data': 150000, 'Cafe/hangout': 400000, 'Lain-lain': 300000 }],
        [F, 'istri', { 'Makan/jajan': 1200000, 'Ojol/taxi': 300000, 'Paket data': 120000, 'Cafe/hangout': 350000, 'Lain-lain': 250000 }],
        [R, 'rt', { 'Cicilan': 2500000, 'Operasional rumah': 1200000, 'Belanja bulanan': 1800000, 'Bahan makanan': 2000000, 'Laundry': 250000,
          'Kesehatan': 800000, 'Hiburan': 500000, 'Sosial': 300000, 'Subscription': 200000, 'Pendidikan': 500000, 'Fashion': 300000, 'Dana darurat': 1000000, 'Bangun rumah': 1500000 }]].forEach(function (b) {
        var items = {};
        Object.keys(b[2]).forEach(function (n) { if (k(b[1], n)) items[k(b[1], n)] = b[2][n]; });
        h(b[0], 'budget.save', { bulan: bulan, buku: b[1], items: items }, waktu(awalBulan(g), '08:00'));   // bulan lalu terkunci kalau disimpan sekarang
      });
    });

    // saldo khusus: topup bulan lalu sudah dicatat, bulan ini menunggu konfirmasi (Fashion sudah penuh)
    [['sk-pendidikan', 'Saldo Pendidikan', 'Pendidikan', 500000, 5000000, 2700000], ['sk-kesehatan', 'Saldo Kesehatan', 'Kesehatan', 500000, 5000000, 1450000],
      ['sk-fashion', 'Saldo Fashion', 'Fashion', 300000, 3000000, 2700000], ['sk-darurat', 'Dana darurat', 'Dana darurat', 1000000, 30000000, 11000000]].forEach(function (x) {
      h(R, 'kantong.save', { id: x[0], nama: x[1], jenis: 'Debit', buku: 'rt', saldo_kategori: k('rt', x[2]), topup: x[3], batas: x[4], saldo_sekarang: x[5] }, waktu(awalBulan(-1), '07:00'));
    });
    h(R, 'kantong.topup', { tanggal: tglBulan(-1, 2), dari: 'kas-rt', items: [{ id: 'sk-pendidikan', nominal: 500000 }, { id: 'sk-kesehatan', nominal: 500000 },
      { id: 'sk-fashion', nominal: 300000 }, { id: 'sk-darurat', nominal: 1000000 }] }, waktu(tglBulan(-1, 2), '19:00'));

    var n = 0;
    function tx(u, g, tgl, tipe, nominal, buku, katNama, kantongId, ket, extra) {
      var t = tglBulan(g, tgl);
      if (t > hari(0)) return;   // tidak ada transaksi di masa depan
      var p = { id: 'demo-tx' + (++n), tanggal: t, tipe: tipe, nominal: nominal, buku: buku, kategori: katNama ? k(buku, katNama) : '', kantong: kantongId, keterangan: ket || '' };
      Object.keys(extra || {}).forEach(function (x) { p[x] = extra[x]; });
      h(u, 'tx.save', p, waktu(t, '19:30'));
    }
    [-1, 0].forEach(function (g) {
      tx(R, g, 1, 'Pemasukan', 12500000, 'riki', 'Gaji', 'rek-riki', 'Gaji bulanan');
      tx(F, g, 1, 'Pemasukan', 9000000, 'istri', 'Gaji', 'rek-istri', 'Gaji bulanan');
      tx(R, g, 2, 'Transfer', 6000000, 'riki', '', 'rek-riki', 'Setoran RT', { kantong_tujuan: 'kas-rt' });
      tx(F, g, 2, 'Transfer', 4000000, 'istri', '', 'rek-istri', 'Setoran RT', { kantong_tujuan: 'kas-rt' });
      tx(R, g, 3, 'Pengeluaran', 2500000, 'rt', 'Cicilan', 'kas-rt', 'Cicilan KPR');
      tx(R, g, 3, 'Pengeluaran', 485000, 'rt', 'Operasional rumah', 'kas-rt', 'Token listrik');
      tx(F, g, 4, 'Pengeluaran', 1250000, 'rt', 'Belanja bulanan', 'kas-rt', 'Belanja bulanan di supermarket');
      tx(R, g, 4, 'Pengeluaran', 85000, 'riki', 'Makan/jajan', 'cash-riki', 'Makan siang');
      tx(F, g, 5, 'Pengeluaran', 175000, 'rt', 'Bahan makanan', 'kas-rt', 'Sayur & lauk pasar');
      tx(R, g, 5, 'Pengeluaran', 150000, 'riki', 'Paket data', 'rek-riki', 'Paket data');
      tx(F, g, 6, 'Pengeluaran', 65000, 'istri', 'Cafe/hangout', 'cash-istri', 'Kopi bareng teman');
      tx(R, g, 7, 'Pengeluaran', 54000, 'riki', 'Ojol/taxi', 'rek-riki', 'Ojol ke kantor');
      tx(F, g, 8, 'Pengeluaran', 120000, 'istri', 'Paket data', 'rek-istri', 'Paket data');
      tx(R, g, 8, 'Pengeluaran', 159000, 'rt', 'Subscription', 'kas-rt', 'Netflix & Spotify');
      tx(F, g, 9, 'Pengeluaran', 210000, 'rt', 'Bahan makanan', 'kas-rt', 'Belanja mingguan');
      tx(R, g, 10, 'Pengeluaran', 250000, 'riki', 'Kendaraan pribadi', 'cash-riki', 'Bensin & parkir');
      tx(F, g, 11, 'Pengeluaran', 95000, 'istri', 'Makan/jajan', 'cash-istri', 'Makan siang');
      tx(R, g, 12, 'Pengeluaran', 320000, 'rt', 'Hiburan', 'kas-rt', 'Nonton & makan malam berdua');
      tx(F, g, 13, 'Pengeluaran', 180000, 'rt', 'Laundry', 'kas-rt', 'Laundry kiloan');
      if (!g) {   // talangan Febie + uang RT yang masih dipegangnya
        tx(F, g, 1, 'Transfer', 499000, 'rt', '', 'kas-rt', 'Titip bayar BPJS', { kantong_tujuan: 'rek-istri' });
        tx(F, g, 1, 'Pengeluaran', 165000, 'rt', 'Belanja bulanan', 'rek-istri', 'Sabun & tisu');
        tx(F, g, 1, 'Pengeluaran', 150000, 'rt', 'Hiburan', 'rek-istri', 'Tiket museum', { reimburse: true });
      }
      if (!g) {   // deposit RT di dompet Riki, sebagian sudah dibelanjakan
        tx(R, g, 1, 'Transfer', 500000, 'rt', 'Bahan makanan', 'kas-rt', '', { kantong_tujuan: 'rek-riki', deposit: true });
        tx(R, g, 1, 'Pengeluaran', 180000, 'rt', 'Bahan makanan', 'rek-riki', 'Daging & ikan', { pakai_deposit: true });
      }
      if (!g) {   // transfer pengganti tanpa keterangan, nominalnya sama dengan yang ditalangi Riki
        tx(R, g, 1, 'Pengeluaran', 385000, 'rt', 'Operasional rumah', 'rek-riki', 'Internet rumah', { reimburse: true });
        tx(R, g, 1, 'Transfer', 385000, 'rt', '', 'kas-rt', '', { kantong_tujuan: 'rek-riki' });
      }
      tx(R, g, 14, 'Pengeluaran', 275000, 'rt', 'Kesehatan', 'rek-riki', 'Vitamin & obat (talangan Riki)', { reimburse: true });
      tx(F, g, g ? 20 : 1, 'Pengeluaran', 320000, 'rt', 'Kesehatan', 'sk-kesehatan', 'Kontrol ke dokter gigi');
      tx(R, g, 15, 'Pemasukan', 1750000, 'riki', 'Freelance', 'rek-riki', 'Proyek desain UI');
      tx(F, g, 16, 'Pengeluaran', 230000, 'rt', 'Bahan makanan', 'kas-rt', 'Belanja mingguan');
      tx(R, g, 17, 'Pengeluaran', 140000, 'riki', 'Cafe/hangout', 'rek-riki', 'Ngopi sambil kerja');
      tx(F, g, 18, 'Pengeluaran', 350000, 'istri', 'Lain-lain', 'rek-istri', 'Kado ulang tahun teman');
      tx(R, g, 19, 'Pengeluaran', 200000, 'rt', 'Sosial', 'kas-rt', 'Sumbangan pernikahan');
      tx(F, g, 20, 'Pengeluaran', 72000, 'istri', 'Ojol/taxi', 'rek-istri', 'Ojol pulang');
      tx(R, g, 21, 'Pengeluaran', 1500000, 'rt', 'Bangun rumah', 'kas-rt', 'Tabungan renovasi');
      tx(F, g, 22, 'Pengeluaran', 195000, 'rt', 'Bahan makanan', 'kas-rt', 'Belanja mingguan');
      tx(R, g, 23, 'Pengeluaran', 110000, 'riki', 'Makan/jajan', 'cash-riki', 'Martabak');
      tx(R, g, 24, 'Transfer', 500000, 'riki', '', 'rek-riki', 'Tarik tunai', { kantong_tujuan: 'cash-riki' });
      tx(F, g, 10, 'Transfer', 400000, 'istri', '', 'rek-istri', 'Tarik tunai', { kantong_tujuan: 'cash-istri' });
      tx(F, g, 25, 'Pengeluaran', 450000, 'rt', 'Operasional rumah', 'kas-rt', 'Air PDAM & iuran RT');
      tx(R, g, 27, 'Pengeluaran', 98000, 'riki', 'Makan/jajan', 'cash-riki', 'Makan malam');
      tx(F, g, 28, 'Pengeluaran', 260000, 'rt', 'Bahan makanan', 'kas-rt', 'Belanja mingguan');
    });
  }

  // ---------- Agenda: to-do, catatan, siklus ----------
  function agenda(C, st, h) {
    var n = 0;
    function todo(u, p) { p.id = 'demo-td' + (++n); return h(u, 'todo.save', p); }
    [
      [R, { judul: 'Bayar listrik & air', pemilik: 'bersama', tanggal: hari(1) }],
      [F, { judul: 'Belanja bulanan', pemilik: 'bersama', tanggal: hari(2), jam: '10:00', durasi: 90 }],
      [R, { judul: 'Servis motor', tanggal: hari(3), jam: '09:00', durasi: 60 }],
      [F, { judul: 'Kontrol ke dokter gigi', tanggal: hari(5), jam: '16:00', durasi: 60 }],
      [R, { judul: 'Makan malam di rumah Ibu', pemilik: 'bersama', tanggal: hari(6), jam: '18:30', durasi: 120 }],
      [R, { judul: 'Perpanjang STNK', tanggal: hari(12) }],
      [F, { judul: 'Beli kado ulang tahun Ayah', pemilik: 'bersama' }],
      [R, { judul: 'Beli galon' }],
      [R, { judul: 'Rapikan berkas pajak', pemilik: 'bersama', tanggal: hari(-1) }]
    ].forEach(function (x) { todo(x[0], x[1]); });
    // beberapa sudah selesai
    [[R, { judul: 'Ganti lampu teras', tanggal: hari(-2) }], [F, { judul: 'Ambil paket di satpam', tanggal: hari(-1), pemilik: 'bersama' }]].forEach(function (x) {
      var r = todo(x[0], x[1]);
      if (r) h(x[0], 'todo.done', { id: 'demo-td' + n, selesai: true });
    });
    todo(F, { tipe: 'catatan', pemilik: 'bersama', isi: 'Daftar belanja bulanan\n- Beras 10 kg\n- Minyak goreng\n- Sabun cuci\n- Telur 1 kg\n- Kopi' });
    todo(R, { tipe: 'catatan', isi: 'Ide liburan akhir tahun\nBandung atau Jogja, cari penginapan dekat alun-alun.' });
    todo(F, { tipe: 'catatan', pemilik: 'bersama', isi: 'Resep sayur asem Ibu\nAsam jawa, melinjo, labu siam, jagung, kacang panjang. Masak 30 menit.' });

    // Siklus (milik Febie): aktif, jadwal dibagikan ke Riki
    h(F, 'siklus.atur', { aktif: true, setuju: C.SIKLUS_VERSI_TEKS, bagikan_jadwal: true });
    [[-74, -70, 'Kram hari pertama'], [-46, -42, ''], [-18, -14, 'Lebih capek dari biasanya']].forEach(function (s, i) {
      h(F, 'siklus.save', { id: 'demo-sk' + (i + 1), mulai: hari(s[0]), akhir: hari(s[1]), catatan: s[2] });
    });
  }

  // ---------- Kantong Mini ----------
  function mini(C, st, h) {
    var v = h(R, 'km.save', { id: 'demo-km-trip', nama: 'Liburan Bandung', jenis: 'sekali', mulai: hari(-10), sampai: hari(-8), mode_budget: 'total', budget: 4500000,
      member: [{ user_id: 'istri' }, { nama: 'Dimas' }, { nama: 'Sari' }],
      tahap: [{ id: 'demo-km-inap', jenis: 'kategori', nama: 'Penginapan', budget: 2000000 }, { id: 'demo-km-makan', jenis: 'kategori', nama: 'Makan', budget: 1500000 },
        { id: 'demo-km-jalan', jenis: 'kategori', nama: 'Transport & tiket', budget: 1000000 }] }, waktu(hari(-14)));
    if (v) {
      var m = {}; (v.member || []).forEach(function (x) { m[x.user_id || x.nama] = x.id; });
      var kt = 0;
      function t(u, p, tgl) { p.id = 'demo-kt' + (++kt); p.km_id = 'demo-km-trip'; p.tanggal = tgl; return h(u, 'km.tx.save', p, waktu(tgl)); }
      t(R, { tipe: 'topup', nominal: 1200000, member: m.riki, dompet_kantong: 'rek-riki' }, hari(-12));
      t(F, { tipe: 'topup', nominal: 1200000, member: m.istri, dompet_kantong: 'rek-istri' }, hari(-12));
      t(R, { tipe: 'topup', nominal: 1200000, member: m.Dimas }, hari(-11));
      t(R, { tipe: 'topup', nominal: 1000000, member: m.Sari }, hari(-11));
      t(R, { tipe: 'keluar', nominal: 1850000, kategori: 'demo-km-inap', keterangan: 'Villa 2 malam', bagi: { cara: 'rata', ke: {} } }, hari(-10));
      t(R, { tipe: 'keluar', nominal: 420000, kategori: 'demo-km-makan', keterangan: 'Makan siang di Lembang', bagi: { cara: 'rata', ke: {} } }, hari(-10));
      t(R, { tipe: 'keluar', nominal: 360000, kategori: 'demo-km-jalan', keterangan: 'Tiket masuk Kawah Putih', bagi: { cara: 'rata', ke: {} } }, hari(-9));
      t(F, { tipe: 'keluar', nominal: 515000, dibayar: m.istri, dompet_kantong: 'rek-istri', kategori: 'demo-km-makan', keterangan: 'Makan malam seafood', bagi: { cara: 'rata', ke: {} } }, hari(-9));
      t(R, { tipe: 'keluar', nominal: 300000, kategori: 'demo-km-jalan', keterangan: 'Bensin & tol', bagi: { cara: 'rata', ke: {} } }, hari(-8));
    }
    h(R, 'km.save', { id: 'demo-km-dapur', nama: 'Renovasi dapur', jenis: 'panjang', mode_budget: 'tahap', member: [{ user_id: 'istri' }],
      tahap: [{ id: 'demo-km-bongkar', jenis: 'tahap', nama: 'Bongkar & keramik', budget: 8000000 }, { id: 'demo-km-kabinet', jenis: 'tahap', nama: 'Kitchen set', budget: 15000000 },
        { id: 'demo-km-keramik', jenis: 'kategori', induk: 'demo-km-bongkar', nama: 'Keramik', budget: 4000000 }] }, waktu(hari(-40)));
    var vd = h(R, 'km.get', { id: 'demo-km-dapur' });
    var mr = vd && (vd.member || []).filter(function (x) { return x.user_id === 'riki'; })[0];
    if (mr) {
      h(R, 'km.tx.save', { id: 'demo-kd1', km_id: 'demo-km-dapur', tanggal: hari(-35), tipe: 'topup', nominal: 10000000, member: mr.id, dompet_kantong: 'kas-rt' }, waktu(hari(-35)));
      h(R, 'km.tx.save', { id: 'demo-kd2', km_id: 'demo-km-dapur', tanggal: hari(-30), tipe: 'keluar', nominal: 3600000, tahap: 'demo-km-bongkar', kategori: 'demo-km-keramik', keterangan: 'Keramik lantai 30 m²' }, waktu(hari(-30)));
      h(R, 'km.tx.save', { id: 'demo-kd3', km_id: 'demo-km-dapur', tanggal: hari(-28), tipe: 'keluar', nominal: 2500000, tahap: 'demo-km-bongkar', keterangan: 'Upah tukang minggu 1' }, waktu(hari(-28)));
    }
  }

  // ---------- Brangkas ----------
  function brangkas(C, st, h) {
    h(R, 'brangkas.save', { id: 'demo-br-emas', jenis: 'emas_fisik', nama: 'Antam 10 gram', pemilik: 'saya', detail: { merek: 'Antam' }, modal: 11500000, unit: 10,
      tanggal: hari(-50), dompet_kantong: 'rek-riki' }, waktu(hari(-50)));
    h(R, 'brangkas.nilai', { id: 'demo-br-emas-n', aset_id: 'demo-br-emas', tanggal: hari(-3), harga: 1420000 }, waktu(hari(-3)));
    h(R, 'brangkas.save', { id: 'demo-br-saham', jenis: 'saham', nama: 'BBCA', pemilik: 'saya', detail: { kode: 'BBCA', harga_rata: 9200 }, modal: 4600000, unit: 5,
      tanggal: hari(-45), dompet_kantong: 'rek-riki' }, waktu(hari(-45)));
    h(R, 'brangkas.nilai', { id: 'demo-br-saham-n', aset_id: 'demo-br-saham', tanggal: hari(-2), nominal: 4950000 }, waktu(hari(-2)));
    h(R, 'brangkas.save', { id: 'demo-br-depo', jenis: 'deposito', nama: 'Deposito dana darurat', pemilik: 'bersama', detail: { bunga: 4.5, tenor: 12, mulai: hari(-40) },
      modal: 20000000, tanggal: hari(-40), dompet_kantong: 'kas-rt' }, waktu(hari(-40)));
  }

  // ---------- Kantong, Agenda, Mini, Brangkas: satu store (k_demo) ----------
  function utama(C) {
    var st = C.memoryStore(seed());
    st.fitur = DEMO_FITUR;
    var h = jalan(C, st);
    [kantong, agenda, mini, brangkas].forEach(function (f) {
      try { f(C, st, h); } catch (e) { if (typeof console !== 'undefined') console.warn('[demo] ' + e.message); }
    });
    return st.data;
  }

  // ---------- Komitmen (k_km_demo4) ----------
  function komitmen(C) {
    var st = C.memoryStore({ Buku: seed().Buku, Users: USERS.slice() });
    var h = jalan(C, st);
    var SIG_R = 'M10 40 C 30 10, 50 10, 60 35 C 70 55, 90 60, 110 20', SIG_F = 'M12 30 Q 40 5, 55 30 Q 75 50, 100 30 L 115 15';
    function usulanDari(r) {   // id usulan milik bahasan hasil usul_baru (termasuk definisinya)
      var L = h(R, 'komitmen.list', {}, null); if (!L || !r) return [];
      var pid = (r.pasal || []).map(function (x) { return x.pasal_id; });
      return L.usulan.filter(function (i) { return pid.indexOf(i.pasal_id) >= 0 || (i.tipe === 'definisi' && !i.sesi_id); }).map(function (i) { return i.id; });
    }
    function sahkan(r, kapan) {   // pengesahan sekaligus: Riki pilih & TTD, Febie TTD
      var ids = usulanDari(r); if (!ids.length) return;
      var m = h(R, 'pengesahan.mulai', { item_ids: ids, ttd: SIG_R }, kapan); if (!m) return;
      var l = h(F, 'pengesahan.get', { id: m.id }, kapan);
      if (l) h(F, 'pengesahan.sign', { id: m.id, ttd: SIG_F, isi_hash: l.isi_hash }, kapan);
    }
    var t0 = waktu(hari(-60)), t1 = waktu(hari(-45)), t2 = waktu(hari(-20));
    var p = [
      [{ topik: [
        { judul: 'Setoran bulanan', isi: 'Riki menyetor 6 juta dan Febie 4 juta sebagai uang bersama paling lambat tanggal 3.\n\nKalau ada kebutuhan mendadak, setoran bisa dibicarakan ulang bulan itu.' },
        { judul: 'Belanja besar', isi: 'Belanja di atas 1 juta dari uang bersama dibicarakan berdua lebih dulu.' }],
        definisi: [{ istilah: 'Uang bersama', arti: 'Semua uang di buku Rumah Tangga, termasuk setoran bulanan dari masing-masing.' }] }, t0],
      [{ topik: [
        { judul: 'Malam tanpa HP', isi: 'Satu malam per minggu tanpa HP setelah jam 19.00.' },
        { judul: 'Evaluasi bulanan', isi: 'Evaluasi kesepakatan dilakukan setiap akhir bulan, maksimal satu jam.' }] }, t1]
    ];
    p.forEach(function (x) { sahkan(h(R, 'komitmen.usul_baru', x[0], x[1]), x[1]); });
    // satu usulan sudah ditandatangani Febie, menunggu tanda tangan Riki
    var u = h(F, 'komitmen.usul_baru', { topik: [{ judul: 'Pembagian tugas rumah', isi: 'Riki mencuci piring setelah makan malam. Febie menyiapkan menu belanja mingguan.' }] }, t2);
    var idsU = usulanDari(u);
    if (idsU.length) h(F, 'pengesahan.mulai', { item_ids: idsU, ttd: SIG_F }, t2);
    return st.data;
  }

  // ---------- Couple Journaling (k_cj_demo) ----------
  function cj(C) {
    var st = C.memoryStore({ Users: USERS.slice() });
    var h = jalan(C, st);
    var mulai = -6, t = waktu(hari(mulai), '07:00');
    h(R, 'cj.setuju', { setuju: true }, t);
    h(F, 'cj.setuju', { setuju: true }, t);
    h(R, 'cj.fondasi', { fondasi: { tujuan: 'Rumah yang tenang dan saling mendukung', visi: 'Keluarga sakinah, mawaddah, warahmah', misi: ['Komunikasi terbuka', 'Keuangan transparan', 'Waktu berkualitas tiap minggu'] }, hari: 0 }, t);
    h(R, 'cj.target', { t1: 'Mendengar tanpa memotong' }, t);
    h(F, 'cj.target', { t1: 'Menyampaikan kebutuhan dengan jelas', t2: 'Tidur sebelum jam 23' }, t);
    h(R, 'cj.pref', { bagikan_mood: true }, t);
    h(F, 'cj.pref', { bagikan_mood: true }, t);
    // H1/H2 skala frekuensi 0–4, H3 ya/tidak, mood 1–5
    var nilai = [[4, 3, 'tidak', 4], [2, 3, 'ya', 3, 'Jadwal mudik akhir tahun'], [4, 4, 'tidak', 5], [3, 4, 'tidak', 4], [3, 2, 'ya', 3, 'Pembagian tugas rumah'], [4, 3, 'tidak', 4]];
    for (var i = 0; i < nilai.length; i++) {
      var tgl = hari(mulai + i), kapan = waktu(tgl, '21:00');
      [R, F].forEach(function (u, j) {
        var v = nilai[(i + j) % nilai.length], jw = { H1: { n: v[0] }, H2: { n: v[1] }, H3: { n: v[2] } };
        if (v[2] === 'ya') jw.H3.c = v[4];
        h(u, 'cj.isi', { kunci: 'H:' + tgl, jawaban: jw, mood: v[3], selesai: true }, kapan);
      });
    }
    var st2 = h(R, 'cj.state');
    var minggu = st2 && st2.sets && st2.sets[0] && st2.sets[0].berlaku ? st2.sets[0].berlaku.mingguan : '';
    if (minggu) { h(R, 'cj.bagikan', { minggu: minggu }); h(F, 'cj.bagikan', { minggu: minggu }); }
    return { JurnalPasangan: st.data.JurnalPasangan };
  }

  // ---------- Journal (dulu Daily Mood; state lokal app, bukan tabel) ----------
  function mood() {
    var tulisan = [
      [4, ['Senang', 'Bersyukur'], ['Kerjaan', 'Pasangan'], 'Presentasi ke klien lancar, pulangnya dimasakin sayur asem.'],
      [3, ['Lelah'], ['Kerjaan'], 'Rapat beruntun, kepala agak penuh.'],
      [2, ['Cemas', 'Lelah'], ['Uang', 'Kerjaan'], 'Kepikiran tagihan bulan ini, tapi sudah dicatat semua.'],
      [4, ['Tenang'], ['Tidur'], 'Tidur cukup, pagi terasa ringan.'],
      [5, ['Senang', 'Bangga'], ['Pasangan', 'Keluarga besar'], 'Makan malam di rumah Ibu, semua kumpul.'],
      [3, ['Bingung'], ['Kerjaan'], ''],
      [4, ['Semangat'], ['Kesehatan'], 'Olahraga pagi 30 menit.'],
      [1, ['Sedih', 'Kecewa'], ['Teman'], 'Rencana ketemu teman batal mendadak.'],
      [3, ['Lega'], ['Uang'], 'Akhirnya setoran RT beres.'],
      [4, ['Bersyukur'], ['Pasangan'], 'Ngobrol lama sebelum tidur.']
    ];
    var entries = {};
    for (var i = 20; i >= 0; i--) {
      if (i % 4 === 3 && i > 9) continue;   // ada hari yang tidak dicatat; 10 hari terakhir berturut-turut (rantai catat Journal)
      var tgl = hari(-i), x = tulisan[i % tulisan.length];
      entries[tgl] = { date: tgl, mood: x[0], emotions: x[1], tags: x[2], answers: x[3] ? [{ prompt: 'Apa yang paling menyita pikiranmu hari ini?', text: x[3] }] : [] };
    }
    return { profile: { name: 'Riki', age: '25–34', conditions: ['kantor', 'menikah'], extraTags: [] }, entries: entries };
  }

  return { seed: seed, utama: utama, komitmen: komitmen, cj: cj, mood: mood };
})();
