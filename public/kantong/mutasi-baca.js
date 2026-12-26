/* Kantong — Mutasi bank: baca e-statement PDF & cocokkan dengan catatan. Tanpa DOM, dipakai layar (mutasi.js) dan tes Node.
   Masukan = potongan teks + posisinya dari pdf.js. Semua uang dihitung dalam sen (bilangan bulat) supaya tidak ada galat desimal.
   Satu bank = satu pembaca dengan bentuk keluaran yang sama. Bank dikenali dari isi PDF di baca(). Mandiri belum ada. */
'use strict';
var MutasiBaca = (function () {
  var BLN = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
  var UANG = /^\d{1,3}(,\d{3})*\.\d{2}$/;
  function rapat(s) { return String(s || '').replace(/\s+/g, ''); }
  function sen(s) { return Number(rapat(s).replace(/[,.]/g, '')); }
  function dua(n) { return (n < 10 ? '0' : '') + n; }
  function hari(iso) { return Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5); }
  function geser(iso, n) { return new Date((hari(iso) + n) * 864e5).toISOString().slice(0, 10); }
  function akhirBulan(b) { return new Date(Date.UTC(+b.slice(0, 4), +b.slice(5, 7), 0)).toISOString().slice(0, 10); }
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
    if (!info || !mulai) throw galat('format', 'PDF ini belum dikenali. Pakai e-statement asli BCA atau riwayat transaksi Jago, bukan hasil scan atau foto.');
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
      bank: info.bank, rekening: info.rekening.slice(-4), bulan: info.bulan, sampai: akhirBulan(info.bulan), saldoAwal: saldoAwal, saldoAkhir: jalan, masuk: cr, keluar: dbt, valas: lewati,
      baris: tx.map(function (t, i) {
        var r = rapikan(t, info.pemilik);
        return { no: i, tanggal: r.tanggal, buku: t.buku, arah: t.sen < 0 ? -1 : 1, sen: Math.abs(t.sen), nominal: Math.round(Math.abs(t.sen) / 100), jalan: t.jalan, ket: r.ket, macam: r.macam };
      })
    };
  }

  // ---------- Jago: riwayat transaksi satu pocket ----------
  var BLN_JAGO = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, agt: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12 };
  function tglJago(s) { var m = /^(\d\d?)([a-z]{3})[a-z]*(\d{4})$/i.exec(rapat(s)), b = m && BLN_JAGO[m[2].toLowerCase()]; return b ? m[3] + '-' + dua(b) + '-' + dua(+m[1]) : ''; }
  // "+1.234.567,00", "-50.000", "0,25" -> sen. Bukan uang -> null
  function senJago(s) {
    var m = /^([+-]?)(\d{1,3}(?:\.\d{3})*)(?:,(\d{2}))?$/.exec(rapat(s));
    return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2].replace(/\./g, '')) * 100 + Number(m[3] || 0)) : null;
  }
  function rapikanJago(t, pemilik) {
    var iId = t.rinci.findIndex(function (s) { return /^ID#/.test(s); }), jenis = (iId < 0 ? t.rinci : t.rinci.slice(0, iId)).join(' ');
    // nama bisa turun ke baris berikutnya; berakhir di baris bank / nomor rekening
    var batas = t.sumber.findIndex(function (s, i) { return i > 0 && (/\d{6,}$/.test(s) || /^(Bank |Movement between)/i.test(s) || /^(GoPay|OVO|DANA|ShopeePay|LinkAja)$/i.test(s)); });
    var nama = (batas < 0 ? t.sumber : t.sumber.slice(0, batas)).join(' '), sisa = batas < 0 ? [] : t.sumber.slice(batas), keluar = t.sen < 0;
    var rek = /^(\S.*?)\s+(\d{6,})$/.exec(sisa[0] || ''), polos = rapat(nama).toUpperCase(), catatan = t.catatan.join(' ').replace(/^-$/, '');
    var pocket = /^Movement between/i.test(sisa[0] || ''), deposito = /^Term Deposit$/i.test(nama), macam = '', ket = [catatan, judul(nama)].filter(Boolean).join(' ') || jenis, lawan = null;
    if (pocket) { macam = 'sendiri'; ket = catatan || (keluar ? 'Ke pocket ' : 'Dari pocket ') + nama; lawan = { nama: nama }; }
    else if (deposito && /Principal/i.test(jenis)) { macam = 'sendiri'; ket = catatan || (keluar ? 'Penempatan deposito' : 'Pencairan deposito'); lawan = { nama: nama }; }
    else if (/Transfer/i.test(jenis) && polos.length >= 8 && polos === pemilik.slice(0, polos.length)) {
      macam = 'sendiri'; ket = catatan || (keluar ? 'Ke rekening sendiri' : 'Dari rekening sendiri');
      if (rek) lawan = { bank: rek[1].toUpperCase(), rekening: rek[2].slice(-4) };
    }
    return { ket: ket.slice(0, 200), macam: macam, lawan: lawan };
  }
  // dibuat: tanggal PDF dibuat (ISO). Riwayat bulan berjalan hanya lengkap sampai hari itu.
  function bacaJago(halaman, dibuat) {
    var info = null, tx = [], kini = null;
    halaman.forEach(function (h) {
      var k = 595 / (h.lebar || 595), baris = barisDari(h.items.map(function (i) { return { s: i.s, x: i.x * k, y: i.y * k }; }));
      var iTabel = baris.findIndex(function (b) { return /^Date&TimeSource\/Destination/i.test(b.rapat); });
      if (iTabel < 0) return;
      var kop = baris.slice(0, iTabel).map(function (b) { return b.isi.map(function (i) { return i.s.trim(); }).join(' ').replace(/\s+/g, ' ').trim(); });
      kop.forEach(function (s, i) {
        var per = /(\d\d? [A-Za-z]+ \d{4}) - (\d\d? [A-Za-z]+ \d{4})(?: IDR ([\d.,]+))?$/.exec(s), pk, a, z;
        if (!per) return;
        pk = kop.slice(0, i).map(function (x) { return /^(.+?) (\d{8,})$/.exec(x); }); a = tglJago(per[1]); z = tglJago(per[2]);
        var iPk = pk.findIndex(Boolean), akhir = per[3] ? senJago(per[3]) : null;
        if (iPk < 0 || !a || !z || akhir === null || !/IDR/.test(kop[i - 1] || '')) throw galat('format', 'Kepala PDF Jago ini tidak terbaca. Unduh ulang riwayat pocket Rupiah dari app Jago.');
        if (info) throw galat('ganda', 'PDF ini berisi lebih dari satu pocket. Unggah satu pocket per bulan.');
        if (a.slice(0, 7) !== z.slice(0, 7)) throw galat('ganda', 'Riwayat Jago ini lebih dari satu bulan. Unduh ulang dengan periode satu bulan kalender.');
        info = { pocket: pk[iPk][1], rekening: pk[iPk][2], pemilik: rapat(kop[iPk - 1] || '').toUpperCase(), bulan: a.slice(0, 7), mulai: a, sampai: dibuat && dibuat >= a && dibuat < z ? dibuat : z, akhir: akhir };
      });
      kini = null;
      baris.slice(iTabel + 1).some(function (b) {
        if (/^(Disclaimer$|PTBankJago|www\.jago)/i.test(b.rapat)) return true;
        var kolom = function (a, z) { return b.isi.filter(function (i) { return i.x >= a && i.x < z; }).map(function (i) { return i.s.trim(); }).join(' ').replace(/\s+/g, ' ').trim(); };
        var kiri = kolom(0, 80), sumber = kolom(80, 180), rinci = kolom(180, 285), kanan = b.isi.filter(function (i) { return i.x >= 285; }), tgl = tglJago(kiri);
        if (/^[A-Za-z]+ \d{4}$/.test(kiri)) { kini = null; return false; }   // judul bulan
        if (tgl) {
          var u = kanan.splice(-2).map(function (i) { return rapat(i.s); });
          if (u.length < 2 || !/^[+-]/.test(u[0]) || senJago(u[0]) === null || senJago(u[1]) === null) throw galat('format', 'Ada baris mutasi yang tidak terbaca (' + kiri + ').');
          kini = { buku: tgl, sen: senJago(u[0]), saldo: senJago(u[1]), sumber: [], rinci: [], catatan: [] };
          tx.push(kini);
        }
        if (!kini) return false;
        if (sumber) kini.sumber.push(sumber);
        if (rinci) kini.rinci.push(rinci);
        if (kanan.length) kini.catatan.push(kanan.map(function (i) { return i.s.trim(); }).join(' '));
        return false;
      });
    });
    if (!info) throw galat('format', 'Kepala PDF Jago ini tidak terbaca. Unduh ulang riwayat pocket Rupiah dari app Jago.');
    // bukti semua baris terbaca: saldo tiap baris harus menyambung dan berakhir di saldo yang dicetak Jago
    var awal = tx.length ? tx[0].saldo - tx[0].sen : info.akhir, jalan = awal, cr = 0, dbt = 0;
    var cocok = tx.every(function (t) {
      jalan += t.sen; if (t.sen < 0) dbt -= t.sen; else cr += t.sen;
      return jalan === t.saldo && t.buku >= info.mulai && t.buku.slice(0, 7) === info.bulan;
    });
    if (!cocok || jalan !== info.akhir) throw galat('total', 'Saldo di PDF Jago ini tidak menyambung, jadi tidak dilanjutkan. Unduh ulang riwayat satu bulan tanpa filter atau pencarian.');
    return {
      bank: 'JAGO', pocket: info.pocket, rekening: info.rekening.slice(-4), bulan: info.bulan, mulai: info.mulai, sampai: info.sampai, saldoAwal: awal, saldoAkhir: jalan, masuk: cr, keluar: dbt, valas: 0,
      baris: tx.map(function (t, i) {
        var r = rapikanJago(t, info.pemilik);
        return { no: i, tanggal: t.buku, buku: t.buku, arah: t.sen < 0 ? -1 : 1, sen: Math.abs(t.sen), nominal: Math.round(Math.abs(t.sen) / 100), jalan: t.saldo, ket: r.ket, macam: r.macam, lawan: r.lawan };
      })
    };
  }
  function baca(halaman, dibuat) {
    var jago = halaman.some(function (h) { var s = h.items.map(function (i) { return rapat(i.s); }).join(''); return /PocketTransactionsHistory/i.test(s) && /BankJago/i.test(s); });
    return jago ? bacaJago(halaman, dibuat) : bacaBca(halaman);
  }

  // ---------- contoh format yang disamarkan (staging, untuk membuat pembaca bank baru) ----------
  // Hanya istilah umum bank yang dibiarkan; huruf lain jadi x, semua angka jadi 9. Posisi & bentuk teks tetap.
  var ISTILAH = ('januari februari maret april mei juni juli agustus september oktober november desember january february march may june july august october december ' +
    'jan feb mar apr jun jul agu agt aug sep sept okt oct nov des dec tanggal tgl date waktu jam time wib keterangan uraian deskripsi description remarks remark detail details rincian transaksi transaction transactions ' +
    'nominal jumlah amount mutasi saldo balance awal akhir opening closing initial ending masuk keluar dana incoming outgoing debit debet kredit credit db cr total no nomor number rekening account mata uang currency idr rp rupiah ' +
    'periode period dari sampai from to per halaman page of nama name cabang branch dicetak pada issued on statement estatement e bank mandiri tabungan savings saving livin by plus pt persero tbk ' +
    'transfer pembayaran payment qris qr top up topup biaya admin administrasi fee bunga interest pajak tax tarik tunai penarikan cash withdrawal atm setor setoran deposit bi fast rtgs kartu card pembelian purchase ke di dan and the via antar sesama').split(' ');
  var KUNCI = ISTILAH.filter(function (k) { return k.length >= 6; });
  function samarkan(halaman) {
    var pilih = halaman.length > 3 ? [0, 1, halaman.length - 1] : halaman.map(function (_, i) { return i; });
    return pilih.map(function (n) {
      var h = halaman[n];
      return '#' + (n + 1) + '/' + halaman.length + ' lebar ' + Math.round(h.lebar) + '\n' + barisDari(h.items).map(function (b) {
        // istilah yang terpotong jadi beberapa potongan teks tetap dikenali: cari di gabungan satu baris tanpa spasi
        var polos = '', peta = [], aman = {};
        b.isi.forEach(function (i, a) { for (var c = 0; c < i.s.length; c++) if (/\S/.test(i.s[c])) { polos += i.s[c].toLowerCase().slice(0, 1); peta.push(a + ':' + c); } });
        KUNCI.forEach(function (k) { for (var p = polos.indexOf(k); p >= 0; p = polos.indexOf(k, p + 1)) for (var q = 0; q < k.length; q++) aman[peta[p + q]] = 1; });
        return b.y.toFixed(1) + ' ' + b.isi.map(function (i, a) {
          return Math.round(i.x) + ':' + i.s.replace(/\p{L}+/gu, function (w, di) {
            if (ISTILAH.indexOf(w.toLowerCase()) >= 0) return w;
            return w.split('').map(function (c, z) { return aman[a + ':' + (di + z)] ? c : c === c.toUpperCase() && c !== c.toLowerCase() ? 'X' : 'x'; }).join('');
          }).replace(/\p{N}/gu, '9');
        }).join(' | ');
      }).join('\n');
    }).join('\n\n');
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

  return { baca: baca, samarkan: samarkan, bacaBca: bacaBca, bacaJago: bacaJago, cocokkan: cocokkan, mirip: mirip, geser: geser, hari: hari };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = MutasiBaca;
