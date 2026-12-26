/* Kantong — Mutasi bank: baca e-statement PDF & cocokkan dengan catatan. Tanpa DOM, dipakai layar (mutasi.js) dan tes Node.
   Masukan = potongan teks + posisinya dari pdf.js. Semua uang dihitung dalam sen (bilangan bulat) supaya tidak ada galat desimal.
   Bank lain (Jago, Mandiri) cukup menambah satu pembaca yang mengembalikan bentuk yang sama dengan bacaBca. */
'use strict';
var MutasiBaca = (function () {
  var BLN = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
  var UANG = /^\d{1,3}(,\d{3})*\.\d{2}$/;
  function rapat(s) { return String(s || '').replace(/\s+/g, ''); }
  function sen(s) { return Number(rapat(s).replace(/[,.]/g, '')); }
  function dua(n) { return (n < 10 ? '0' : '') + n; }
  function hari(iso) { return Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5); }
  function geser(iso, n) { return new Date((hari(iso) + n) * 864e5).toISOString().slice(0, 10); }
  function galat(kode, pesan) { var e = new Error(pesan); e.kode = kode; return e; }

  // potongan teks -> baris dari atas ke bawah, tiap baris urut dari kiri
  function barisDari(items) {
    var out = [];
    items.filter(function (i) { return rapat(i.s); }).sort(function (a, b) { return b.y - a.y || a.x - b.x; }).forEach(function (i) {
      var t = out[out.length - 1];
      if (t && Math.abs(t.y - i.y) <= 2.5) t.isi.push(i); else out.push({ y: i.y, isi: [i] });
    });
    out.forEach(function (b) { b.isi.sort(function (a, c) { return a.x - c.x; }); b.rapat = b.isi.map(function (i) { return rapat(i.s); }).join(''); });
    return out;
  }
  // dd/mm di sekitar tanggal pembukuan -> ISO. Jauh dari pembukuan = bukan tanggal transaksi.
  function tglDekat(dd, mm, buku) {
    var hasil = '';
    [0, -1].forEach(function (g) {
      var iso = (+buku.slice(0, 4) + g) + '-' + mm + '-' + dd, beda;
      if (hasil || +mm < 1 || +mm > 12 || +dd < 1 || +dd > new Date(Date.UTC(+iso.slice(0, 4), +mm, 0)).getUTCDate()) return;
      beda = hari(buku) - hari(iso);
      if (beda >= 0 && beda <= 14) hasil = iso;
    });
    return hasil;
  }
  function judul(s) {   // HURUF BESAR SEMUA -> Huruf Besar Awal; singkatan pendek (IDM, ATM) dibiarkan
    return s.split(' ').map(function (k) { return k.length > 3 && /^[A-Z]+$/.test(k) ? k.charAt(0) + k.slice(1).toLowerCase() : k; }).join(' ');
  }
  // baris keterangan BCA -> tanggal transaksi asli + keterangan yang enak dibaca. Nomor kartu / referensi dibuang.
  function rapikan(t, pemilik) {
    var jenis = t.kiri[0] || '', m, tgl = '';
    t.kiri.slice(1).concat(t.kanan).forEach(function (s) {
      if (tgl) return;
      m = /^(?:TGL|TANGGAL)\s*:\s*(\d\d)\/(\d\d)/.exec(s) || /^(\d\d)\/(\d\d)$/.exec(s) || (/E-BANKING/.test(jenis) && /^(\d\d)(\d\d)\//.exec(s));
      if (m) tgl = tglDekat(m[1], m[2], t.buku);
    });
    var nama = t.kiri.slice(1).concat(t.kanan).filter(function (s) {
      return !/^(TGL|TANGGAL)\s*:/.test(s) && !/^QRC?\s*\d+$/.test(s) && !/^\d\d\/\d\d$/.test(s) && !/^[\d.,\s*xX-]+$/.test(s) &&
        !/^\d{4}\s*\/[A-Z]/.test(s) && !/WSID\d/.test(s) && !/^BIF\b/.test(s);
    }).map(function (s) { return s.replace(/^\d+\.\d\d(?=\S)/, '').replace(/\s*-$/, '').trim(); }).filter(Boolean);
    // nama pemilik rekening di keterangan = uang pindah antar rekening sendiri
    var sendiri = nama.some(function (s) { var r = rapat(s).toUpperCase(); return r.length >= 8 && pemilik.some(function (p) { return p.indexOf(r) === 0; }); });
    var ket = nama.map(judul).join(' ');
    var macam = /^TARIKAN/.test(jenis) ? 'tunai' : /^KARTU KREDIT/.test(jenis) ? 'kartu' : /^(BI-FAST|TRSF|SWITCHING|KR OTOMATIS)/.test(jenis) && sendiri ? 'sendiri' : '';
    if (macam === 'tunai') ket = 'Tarik tunai ATM';
    else if (macam === 'kartu') ket = 'Bayar kartu kredit';
    else if (/^BIAYA ADM/.test(jenis)) ket = 'Biaya admin bank';
    else if (/^PAJAK BUNGA/.test(jenis)) ket = 'Pajak bunga';
    else if (/^BUNGA/.test(jenis)) ket = 'Bunga tabungan';
    else if (macam === 'sendiri') ket = t.sen < 0 ? 'Ke rekening sendiri' : 'Dari rekening sendiri';
    return { tanggal: tgl || t.buku, ket: (ket || judul(jenis)).slice(0, 200), macam: macam };
  }

  // halaman: [{ lebar, items: [{ s, x, y }] }]
  function bacaBca(halaman) {
    var info = null, tx = [], kini = null, ringkas = {}, mulai = false, saldoAwal = null, lewati = 0;
    halaman.forEach(function (h) {
      var k = 595 / (h.lebar || 595), baris = barisDari(h.items.map(function (i) { return { s: i.s, x: i.x * k, y: i.y * k }; }));
      var iTabel = baris.findIndex(function (b) { return /^TANGGALKETERANGAN/.test(b.rapat); });
      if (iTabel < 0) return;
      var kop = baris.slice(0, iTabel), teks = kop.map(function (b) { return b.rapat.toUpperCase(); }).join('\n');
      var per = new RegExp('PERIODE:?(' + BLN.join('|') + ')(\\d{4})').exec(teks), rek = /NO\.?REKENING:?(\d{6,})/.exec(teks), uang = (/MATAUANG:?([A-Z]{3})/.exec(teks) || [])[1];
      if (!per || !rek || !/REKENING/.test(teks)) return;
      if (uang !== 'IDR') { lewati++; return; }   // Poket Valas
      var bulan = per[2] + '-' + dua(BLN.indexOf(per[1]) + 1);
      if (!info) info = { bank: 'BCA', rekening: rek[1], bulan: bulan, pemilik: kop.map(function (b) { return rapat(b.isi.filter(function (i) { return i.x < 300; }).map(function (i) { return i.s; }).join('')).toUpperCase(); }).filter(function (s) { return s.length >= 8; }) };
      else if (info.rekening !== rek[1] || info.bulan !== bulan) throw galat('ganda', 'PDF ini berisi lebih dari satu rekening atau bulan. Unggah satu e-statement per bulan.');
      baris.slice(iTabel + 1).some(function (b) {
        if (/^Bersambung/i.test(b.rapat)) return true;
        var rg = /^(SALDOAWAL|MUTASICR|MUTASIDB|SALDOAKHIR):([\d,]+\.\d{2})(\d*)$/.exec(b.rapat);
        if (rg) { kini = null; ringkas[rg[1]] = { sen: sen(rg[2]), n: rg[3] === '' ? null : +rg[3] }; return false; }
        var ambil = function (a, z) { return b.isi.filter(function (i) { return i.x >= a && i.x < z; }).map(function (i) { return i.s.trim(); }).join(' ').replace(/\s+/g, ' ').trim(); };
        var tgl = /^(\d\d)\/(\d\d)$/.exec(rapat(ambil(0, 80))), kiri = ambil(80, 185), kanan = ambil(185, 300), mut = rapat(ambil(345, 465)), sal = rapat(ambil(465, 700));
        if (tgl) {
          kini = null;
          if (rapat(kiri) === 'SALDOAWAL') { if (UANG.test(sal)) saldoAwal = sen(sal); mulai = true; return false; }
          var mm = /^([\d,]+\.\d{2})(DB|CR)?$/.exec(mut);
          if (!mm) throw galat('format', 'Ada baris mutasi yang tidak terbaca (' + tgl[0] + ').');
          kini = { buku: bulan.slice(0, 4) + '-' + tgl[2] + '-' + tgl[1], sen: sen(mm[1]) * (mm[2] === 'DB' ? -1 : 1), saldo: UANG.test(sal) ? sen(sal) : null, kiri: [], kanan: [] };
          tx.push(kini);
        }
        if (kini) { if (kiri) kini.kiri.push(kiri); if (kanan) kini.kanan.push(kanan); }
        return false;
      });
    });
    if (!info || !mulai) throw galat('format', 'Ini bukan e-statement rekening BCA. Pakai PDF asli dari BCA, bukan hasil scan atau foto.');
    // bukti semua baris terbaca: jumlah, banyaknya, dan saldo berjalan harus sama dengan angka bank
    var cr = 0, dbt = 0, nCr = 0, nDb = 0, jalan = saldoAwal, cocok = true;
    tx.forEach(function (t) {
      if (t.sen < 0) { dbt -= t.sen; nDb++; } else { cr += t.sen; nCr++; }
      jalan += t.sen; t.jalan = jalan;
      if (t.saldo !== null && t.saldo !== jalan) cocok = false;
    });
    var R = ringkas, sama = function (r, s, n) { return !!r && r.sen === s && (r.n === null || r.n === n); };
    if (!cocok || !sama(R.SALDOAWAL, saldoAwal, 0) || !sama(R.MUTASICR, cr, nCr) || !sama(R.MUTASIDB, dbt, nDb) || !sama(R.SALDOAKHIR, jalan, 0)) throw galat('total', 'Hasil baca tidak sama dengan total di PDF, jadi tidak dilanjutkan supaya catatanmu tidak salah.');
    return {
      bank: info.bank, rekening: info.rekening.slice(-4), bulan: info.bulan, saldoAwal: saldoAwal, saldoAkhir: jalan, masuk: cr, keluar: dbt, valas: lewati,
      baris: tx.map(function (t, i) {
        var r = rapikan(t, info.pemilik);
        return { no: i, tanggal: r.tanggal, buku: t.buku, arah: t.sen < 0 ? -1 : 1, sen: Math.abs(t.sen), nominal: Math.round(Math.abs(t.sen) / 100), jalan: t.jalan, ket: r.ket, macam: r.macam };
      })
    };
  }

  // ---------- cocokkan ----------
  function kataDari(s) { return String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter(function (k) { return k.length >= 4; }); }
  function mirip(a, b) {
    var kb = kataDari(b);
    return kataDari(a).some(function (x) { return kb.some(function (y) { return x.indexOf(y) === 0 || y.indexOf(x) === 0; }); });
  }
  function jarak(b, iso) { return Math.min(Math.abs(hari(b.tanggal) - hari(iso)), Math.abs(hari(b.buku) - hari(iso))); }
  /* baris: dari pembaca. catatan: [{ id, tanggal, delta, teks }] (delta = efek ke kantong itu).
     Satu baris bank hanya berpasangan dengan satu catatan. Tanggal sama = sama; selisih 1-2 hari = sama kalau keterangannya mirip,
     selain itu "mirip" (user yang memutuskan). beda = keterangan mirip, tanggal berdekatan, nominalnya lain. */
  function cocokkan(baris, catatan) {
    var hasil = baris.map(function () { return { status: 'baru', tx: '' }; }), pakai = {};
    function pasang(calon, isi) {
      calon.sort(function (a, b) { return a.nilai - b.nilai || a.i - b.i; }).forEach(function (c) {
        if (hasil[c.i].tx || pakai[c.id]) return;
        pakai[c.id] = 1; hasil[c.i] = { status: isi(c), tx: c.id };
      });
    }
    var sama = [], beda = [];
    baris.forEach(function (b, i) {
      if (!b.nominal) { hasil[i].status = 'nol'; return; }
      catatan.forEach(function (c) {
        var j = jarak(b, c.tanggal); if (j > 2 || (c.delta < 0 ? -1 : 1) !== b.arah) return;
        var m = mirip(b.ket, c.teks);
        if (Math.abs(c.delta) === b.nominal) sama.push({ i: i, id: c.id, j: j, m: m, nilai: j * 2 + (m ? 0 : 1) });
        else if (m && j <= 1) beda.push({ i: i, id: c.id, nilai: j * 1e12 + Math.abs(Math.abs(c.delta) - b.nominal) });
      });
    });
    pasang(sama, function (c) { return c.j === 0 || c.m ? 'cocok' : 'mirip'; });
    pasang(beda, function () { return 'beda'; });
    return { hasil: hasil, sisa: catatan.filter(function (c) { return !pakai[c.id]; }) };
  }

  return { bacaBca: bacaBca, cocokkan: cocokkan, mirip: mirip, geser: geser, hari: hari };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = MutasiBaca;
