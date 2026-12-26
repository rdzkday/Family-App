/* Kantong — Mutasi bank: unggah e-statement PDF, cocokkan dengan catatan, catat yang belum ada.
   PDF dibaca di HP ini (pdf.js di kantong/vendor), tidak pernah dikirim ke server. Pembaca & pencocok ada di mutasi-baca.js.
   Skrip biasa (bukan modul): nama top-level dipakai bersama file js/ lain. */
'use strict';

var MT = { tahap: 'awal', buf: null, err: '', contoh: '', data: null, kantong: '', bulan: {}, baris: [], lama: false, buka: {}, sibuk: false, kerja: 0 };
function mtReset() { MT = { tahap: 'awal', buf: null, err: '', contoh: '', data: null, kantong: '', bulan: {}, baris: [], lama: false, buka: {}, sibuk: false, kerja: MT.kerja + 1 }; }

// ---------- baca PDF ----------
var mtPdfjs = null;
function mtMuatPdfjs() {
  if (!mtPdfjs) mtPdfjs = import('./vendor/pdf.min.js').then(function (L) {
    L.GlobalWorkerOptions.workerSrc = new URL('kantong/vendor/pdf.worker.min.js', new URL(ROOT || './', location.href)).href;
    return L;
  }).catch(function () { mtPdfjs = null; var e = new Error('Pembaca PDF gagal dimuat. Cek koneksi internet, lalu coba lagi.'); e.kode = 'muat'; throw e; });
  return mtPdfjs;
}
function mtBacaPdf(buf, password) {
  return mtMuatPdfjs().then(function (L) {
    var tugas = L.getDocument({ data: new Uint8Array(buf.slice(0)), password: password || undefined, isEvalSupported: false, verbosity: 0 });
    return tugas.promise.then(function (doc) {
      if (doc.numPages > 100) throw Object.assign(new Error('PDF terlalu panjang. Unggah e-statement satu bulan.'), { kode: 'format' });
      var hal = [], urut = Promise.resolve();
      for (var i = 1; i <= doc.numPages; i++) (function (n) {
        urut = urut.then(function () { return doc.getPage(n); }).then(function (pg) {
          return pg.getTextContent().then(function (t) {
            hal.push({ lebar: pg.getViewport({ scale: 1 }).width, items: t.items.filter(function (x) { return x.str; }).map(function (x) { return { s: x.str, x: x.transform[4], y: x.transform[5] }; }) });
          });
        });
      })(i);
      return urut.then(function () { return doc.getMetadata().catch(function () { return {}; }); }).then(function (m) {
        var t = /^D:(\d{4})(\d\d)(\d\d)/.exec((m.info || {}).CreationDate || '');
        try { return MutasiBaca.baca(hal, t ? t[1] + '-' + t[2] + '-' + t[3] : ''); }
        catch (e) {   // staging: tawarkan contoh format yang sudah disamarkan, supaya bank baru bisa dibuatkan pembacanya
          if (window.KANTONG_ENV === 'staging' && e.kode && hal.some(function (h) { return h.items.length; })) e.contoh = MutasiBaca.samarkan(hal);
          throw e;
        }
      });
    }).then(function (r) { tugas.destroy(); return r; }, function (e) { tugas.destroy(); throw e; });
  });
}

// ---------- kantong & catatan app ----------
function mtKantongList() {
  return db().Kantong.filter(function (k) { return C.bool(k.aktif) && canWrite(k.buku) && !C.isSaldoKhusus(k) && k.jenis !== 'Cash'; });
}
function mtNamaPas(ks, nama) {   // satu-satunya kantong yang namanya sama / memuat nama pocket
  var rata = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }, n = rata(nama);
  var pas = ks.filter(function (k) { return rata(k.nama) === n; });
  if (!pas.length) pas = ks.filter(function (k) { return n && (' ' + rata(k.nama) + ' ').indexOf(' ' + n + ' ') >= 0; });
  return pas.length === 1 ? pas[0].id : '';
}
function mtTebakKantong(d) {
  var ks = mtKantongList(), ingat = (S.prefs.mutasiRek || {})[d.bank + d.rekening];
  if (ks.some(function (k) { return k.id === ingat; })) return ingat;
  var pocket = d.pocket ? mtNamaPas(ks, d.pocket) : '';
  if (pocket) return pocket;
  var nama = ks.filter(function (k) { return k.nama.toUpperCase().indexOf(d.bank) >= 0 && k.jenis === 'Debit'; });
  var milik = nama.filter(function (k) { return k.buku === me().buku; });
  return milik.length === 1 ? milik[0].id : nama.length === 1 ? nama[0].id : '';
}
function mtK() { return C.byId(db().Kantong)[MT.kantong] || null; }
// ambil semua bulan dari periode PDF sampai sekarang: dipakai mencocokkan & menghitung saldo di akhir periode
function mtMuatCatatan() {
  var kirim = S.outbox.length ? sync() : Promise.resolve();
  return kirim.then(function () {
    if (S.outbox.length) throw new Error('Masih ada catatan yang belum terkirim. Tunggu sampai tersinkron, lalu coba lagi.');
    var awal = MutasiBaca.geser(MT.data.bulan + '-01', -16).slice(0, 7), akhir = [thisMonth(), ((S.boot.bulan || [])[0] || ''), shiftMonth(MT.data.bulan, 1)].sort().pop(), bl = [];
    for (var b = awal; b <= akhir; b = shiftMonth(b, 1)) bl.push(b);
    return rpc('batch', { ops: [{ opId: 'boot', action: 'bootstrap' }].concat(bl.map(function (x) { return { opId: x, action: 'month', payload: { bulan: x } }; })) });
  }).then(function (d) {
    d.results.forEach(function (r) {
      if (!r.ok) throw new Error(r.error);
      if (r.opId === 'boot') S.boot = r.data; else { MT.bulan[r.data.bulan] = r.data; S.months[r.data.bulan] = r.data; }
    });
    persist();
  });
}
function mtSemuaTx() {
  var out = [];
  Object.keys(MT.bulan).forEach(function (b) { out = out.concat((S.months[b] || MT.bulan[b]).transaksi || []); });
  return out;
}
function mtDelta(t) { return C.txEffects(t).reduce(function (s, e) { return s + (e[0] === MT.kantong ? e[1] : 0); }, 0); }
function mtTeks(t) { var k = kategoriOf(t.kategori); return (t.keterangan || '') + ' ' + (k ? k.nama : '') + (t.tipe === 'Transfer' ? ' ' + kantongLabel(t.kantong) + ' ' + kantongLabel(t.kantong_tujuan) : ''); }

// ---------- saran isian ----------
function mtSaranKat(buku, tipe, ket) {
  var g = guessKategori(buku, tipe, ket), n = {}, best = '', boleh = C.byId(katChoices(buku, tipe));
  if (g && boleh[g]) return g;
  mtSemuaTx().forEach(function (t) {
    if (t.buku === buku && t.tipe === tipe && boleh[t.kategori] && MutasiBaca.mirip(ket, t.keterangan)) n[t.kategori] = (n[t.kategori] || 0) + 1;
  });
  Object.keys(n).forEach(function (k) { if (!best || n[k] > n[best]) best = k; });
  return best;
}
function mtLawan(k, macam) {   // tarik tunai -> Cash sendiri, bayar kartu -> kantong Kredit bank yang sama
  var ks = db().Kantong.filter(function (x) { return x.id !== k.id && C.bool(x.aktif) && canWrite(x.buku) && x.buku === k.buku && x.jenis === (macam === 'tunai' ? 'Cash' : 'Kredit'); });
  if (macam === 'kartu' && ks.length > 1) ks = ks.filter(function (x) { return x.nama.toUpperCase().indexOf(MT.data.bank) >= 0; });
  return ks.length === 1 ? ks[0].id : '';
}
// uang antar rekening / pocket sendiri: kantong yang pernah dipasangkan dengan rekening itu, lalu nama pocket, lalu nama bank
function mtLawanSendiri(k, b) {
  var l = b.lawan, ks = mtLawanList(b.arah), ingat, milik;
  if (!l) return '';
  if (l.nama) return mtNamaPas(ks.filter(function (x) { return canWrite(x.buku); }), l.nama);
  ingat = (S.prefs.mutasiRek || {})[l.bank + l.rekening];
  if (ks.some(function (x) { return x.id === ingat; })) return ingat;
  milik = ks.filter(function (x) { return x.buku === k.buku && x.jenis === 'Debit' && x.nama.toUpperCase().indexOf(l.bank) >= 0; });
  return milik.length === 1 ? milik[0].id : '';
}
function mtSiapkanBaris() {   // isian awal per baris; saran harus disetujui user dulu
  var k = mtK();
  MT.baris = MT.data.baris.map(function (b) {
    var r = { id: uid(), tipe: b.macam ? 'Transfer' : b.arah < 0 ? 'Pengeluaran' : 'Pemasukan', buku: k ? k.buku : '', kategori: '', lawan: '', ket: b.ket, saran: false, lewati: false, putus: '', err: '' };
    if (!k) return r;
    if (r.tipe === 'Transfer') r.lawan = b.macam === 'sendiri' ? mtLawanSendiri(k, b) : mtLawan(k, b.macam); else r.kategori = mtSaranKat(r.buku, r.tipe, r.ket);
    r.saran = !!(r.lawan || r.kategori);
    return r;
  });
}
function mtLengkap(r) { return !r.saran && !!(r.tipe === 'Transfer' ? r.lawan : r.kategori); }

// ---------- hitung hasil ----------
function mtHitung() {
  var d = MT.data, k = mtK(), per = String(k.per_tanggal || ''), akhir = d.sampai, tx = mtSemuaTx();
  var catatan = tx.map(function (t) { return { id: t.id, tanggal: t.tanggal, delta: mtDelta(t), teks: mtTeks(t) }; }).filter(function (c) { return c.delta; });
  var c = MutasiBaca.cocokkan(d.baris, catatan), h = { per: per, akhir: akhir, cek: [], baru: [], lama: [], lewat: [], cocok: [], tx: C.byId(tx) };
  d.baris.forEach(function (b, i) {
    var s = c.hasil[i], r = MT.baris[i], st = s.status;
    if ((st === 'mirip' || st === 'beda') && r.putus) st = r.putus === 'sama' ? 'cocok' : 'baru';
    var x = { i: i, b: b, r: r, st: st, tx: s.tx };
    if (st === 'nol') return;
    if (st === 'cocok') h.cocok.push(x);
    else if (st !== 'baru') h.cek.push(x);
    else if (r.lewati) h.lewat.push(x);
    else if (per && b.tanggal <= per && !MT.lama) h.lama.push(x);
    else h.baru.push(x);
  });
  // catatan yang ternyata bukan pasangan baris bank (user memilih "beda") kembali ke daftar tidak ada di bank
  var lepas = {}; d.baris.forEach(function (b, i) { if (MT.baris[i].putus === 'beda') lepas[c.hasil[i].tx] = 1; });
  h.sisa = c.sisa.concat(catatan.filter(function (x) { return lepas[x.id]; })).filter(function (x) { return x.tanggal >= (d.mulai || d.bulan + '-01') && x.tanggal <= akhir; })
    .sort(function (a, b) { return a.tanggal.localeCompare(b.tanggal); });
  h.bank = Math.round(d.saldoAkhir / 100);
  h.bisaSaldo = per <= akhir;
  if (h.bisaSaldo) {
    h.app = C.num((S.boot.saldo || {})[k.id]) - catatan.reduce(function (s, x) { return s + (x.tanggal > akhir && x.tanggal > per ? x.delta : 0); }, 0);
    h.selisih = h.app - h.bank;
    if (Math.abs(h.selisih) <= 1) h.selisih = 0;   // sen di bank vs rupiah bulat di app
    if (per.slice(0, 7) === d.bulan) {
      // batasnya tanggal transaksi, sama dengan cara app menghitung saldo (catatan sampai per_tanggal dianggap sudah termasuk)
      h.bankPer = Math.round(d.baris.reduce(function (s, b) { return s + (b.tanggal <= per ? b.arah * b.sen : 0); }, d.saldoAwal) / 100);
    }
  }
  h.siap = h.baru.filter(function (x) { return mtLengkap(x.r); });
  h.saran = h.baru.filter(function (x) { return x.r.saran; });
  return h;
}

// ---------- layar ----------
function mutasiPintuHtml() {
  return '<section class="section"><button type="button" class="mt-pintu" data-mutasi>' + ICON.note + '<span><b>Cocokkan mutasi bank</b><small>Unggah PDF dari BCA atau Jago</small></span>' + ICON.right + '</button></section>';
}
function mtUang(n) { return '<span class="num">' + rp(n) + '</span>'; }
function mtTgl(b) { return shortDate(b.tanggal) + (b.buku !== b.tanggal ? ', dibukukan ' + shortDate(b.buku) : ''); }
function mtBuka(id, judul, n, isi) {
  return '<details class="mt-lipat" data-mtl="' + id + '"' + (MT.buka[id] ? ' open' : '') + '><summary><span>' + judul + '</span><span class="num">' + n + '</span>' + ICON.right + '</summary>' + isi + '</details>';
}
function mtAngka(b) { return '<span class="amt num' + (b.arah > 0 ? ' in' : '') + '">' + (b.arah > 0 ? '+' : '−') + fmt(b.nominal) + '</span>'; }

var MutasiView = {
  render: function (el) {
    var d = MT.data, sub = MT.tahap === 'hasil' ? (d.pocket ? 'Jago ' + esc(d.pocket) : d.bank) + ' •••• ' + esc(d.rekening) + ', ' + monthName(d.bulan) : 'BCA dan Jago';
    el.innerHTML = pageHead('Mutasi bank', sub, '', 'href="./" data-mtback aria-label="Kembali ke Kantong"') + '<div id="mt">' + (MT.tahap === 'hasil' ? this.hasil() : this.awal()) + '</div>';
    $('[data-mtback]', el).addEventListener('click', function (e) { e.preventDefault(); backSub(); });
    if (MT.tahap === 'hasil') this.pasangHasil(el); else this.pasangAwal(el);
  },
  // sinkron selesai / catatan diubah: hitung ulang. Isian sandi yang sedang diketik tidak disentuh.
  update: function (el) { if (MT.tahap === 'hasil' && !MT.sibuk) this.render(el); },

  awal: function () {
    var muat = MT.tahap === 'baca';
    return '<div class="entry mt-awal">' + (MT.tahap === 'sandi'
      ? '<form id="mt-form"><h2>PDF ini terkunci</h2><p>Masukkan kata sandi yang biasa kamu pakai untuk membukanya. Tidak disimpan.</p>' +
        '<div class="field"><label for="mt-pw">Kata sandi PDF</label><input class="input" id="mt-pw" type="password" autocomplete="off"></div>' +
        (MT.err ? '<p class="err" role="alert">' + esc(MT.err) + '</p>' : '') + '<button class="btn" type="submit">Buka PDF</button><button class="btn ghost" type="button" id="mt-ganti">Pilih PDF lain</button></form>'
      : '<h2>Unggah mutasi satu bulan</h2><p>BCA: e-statement bulanan. Jago: riwayat transaksi pocket.</p><p>App mencocokkan isinya dengan catatanmu. Yang belum tercatat bisa langsung kamu simpan setelah dipilih kategorinya.</p>' +
        '<p>PDF dibaca di HP ini saja, tidak dikirim ke mana pun.</p>' + (MT.err ? '<p class="err" role="alert">' + esc(MT.err) + '</p>' : '') +
        '<label class="btn mt-file' + (muat ? ' muat' : '') + '" for="mt-file">' + (muat ? 'Membaca PDF…' : 'Pilih PDF') + '</label><input id="mt-file" class="mt-sembunyi" type="file" accept="application/pdf,.pdf"' + (muat ? ' disabled' : '') + '>') +
      (MT.contoh ? '</div><div class="entry mt-awal"><h2>Bantu app mengenali bank ini</h2><p>Salin contoh di bawah, lalu tempel di chat Claude. Nama dan angka sudah diganti x dan 9. Cek dulu sebelum dikirim.</p>' +
        '<div class="field"><label for="mt-contoh">Contoh format</label><textarea class="input" id="mt-contoh" rows="8" readonly>' + esc(MT.contoh) + '</textarea></div><button type="button" class="btn" id="mt-salin">Salin contoh format</button>' : '') +
      '</div>';
  },
  pasangAwal: function (el) {
    var self = this, f = $('#mt-file', el), form = $('#mt-form', el);
    if (f) f.addEventListener('change', function () {
      var file = f.files[0]; if (!file) return;
      if (file.size > 10485760) { MT.err = 'File lebih dari 10 MB. Unggah e-statement satu bulan.'; self.render(el); return; }
      var kerja = ++MT.kerja; MT.tahap = 'baca'; MT.err = ''; MT.contoh = ''; self.render(el);
      file.arrayBuffer().then(function (buf) { if (kerja === MT.kerja) { MT.buf = buf; self.baca(''); } }, function () { if (kerja === MT.kerja) self.gagal('File tidak bisa dibuka. Pilih lagi.'); });
    });
    if (MT.contoh) $('#mt-salin', el).addEventListener('click', function () {
      var t = $('#mt-contoh', el), manual = function () { t.focus(); t.select(); toast('Tekan lama teksnya, lalu pilih Salin', true); };
      if (!navigator.clipboard) return manual();
      navigator.clipboard.writeText(MT.contoh).then(function () { toast('Contoh format disalin'); }, manual);
    });
    if (form) {
      form.addEventListener('submit', function (e) { e.preventDefault(); var v = $('#mt-pw', el).value; if (!v) return; MT.tahap = 'baca'; MT.err = ''; self.render(el); self.baca(v); });
      $('#mt-ganti', el).addEventListener('click', function () { mtReset(); self.render(el); });
      $('#mt-pw', el).focus();
    }
  },
  gambar: function () { if (S.sub && S.sub.type === 'mutasi' && $('#view')) this.render($('#view')); },
  gagal: function (pesan, contoh) { MT.tahap = 'awal'; MT.contoh = contoh || ''; MT.buf = null; MT.data = null; MT.err = pesan; this.gambar(); },
  baca: function (password) {
    var self = this, kerja = ++MT.kerja;
    mtBacaPdf(MT.buf, password).then(function (d) {
      if (kerja !== MT.kerja) return;
      MT.data = d; MT.buf = null; MT.kantong = mtTebakKantong(d);
      return mtMuatCatatan().then(function () {
        if (kerja !== MT.kerja) return;
        S.bulan = d.bulan; mtSiapkanBaris(); MT.tahap = 'hasil'; self.gambar(); window.scrollTo(0, 0);
      });
    }).catch(function (e) {
      if (kerja !== MT.kerja) return;
      if (e && e.name === 'PasswordException') { MT.tahap = 'sandi'; MT.err = password ? 'Kata sandinya belum tepat. Coba lagi.' : ''; self.gambar(); return; }
      self.gagal(e && (e.kode || e.server || e.offline) ? e.message : e && e.name === 'InvalidPDFException' ? 'File ini bukan PDF yang utuh. Unduh ulang dari bank.' : (e && e.message) || 'PDF tidak bisa dibaca.', e && e.contoh);
    });
  },

  hasil: function () {
    var d = MT.data, k = mtK(), ks = mtKantongList();
    var pilih = '<div class="field mt-kantong"><span class="lbl">Dicocokkan dengan kantong</span><div class="chips wrap" role="group" aria-label="Kantong">' + ks.map(function (x) {
      return '<button type="button" class="chip" data-mtw="' + esc(x.id) + '" aria-pressed="' + (x.id === MT.kantong) + '">' + esc(x.nama) + ' ' + esc((bukuById(x.buku) || {}).nama) + '</button>';
    }).join('') + '</div></div>';
    if (!k) return pilih + '<p class="hint">Pilih kantong untuk rekening ini dulu.</p>' + '<button type="button" class="btn ghost" id="mt-lain">Unggah PDF lain</button>';
    var h = mtHitung(), html = this.saldo(h) + pilih;
    if (h.cek.length) html += '<section class="section"><div class="section-h"><h2>Perlu dicek</h2><span class="aside num">' + h.cek.length + '</span></div><div class="list">' + h.cek.map(function (x) {
      var t = h.tx[x.tx], beda = x.st === 'beda';
      return '<div class="mt-cek"><div class="mt-banding"><div><small>Di bank</small><b>' + esc(x.b.ket) + '</b><span>' + mtTgl(x.b) + '</span>' + mtUang(x.b.nominal) + '</div>' +
        '<div><small>Di app</small><b>' + esc(t.keterangan || (kategoriOf(t.kategori) || {}).nama || t.tipe) + '</b><span>' + shortDate(t.tanggal) + '</span>' + mtUang(t.nominal) + '</div></div>' +
        '<div class="mt-aksi">' + (beda ? '<button type="button" class="btn small" data-mtubah="' + esc(t.id) + '">Ubah catatan</button>' : '<button type="button" class="btn small" data-mtsama="' + x.i + '">Transaksi yang sama</button>') +
        '<button type="button" class="btn small ghost" data-mtbeda="' + x.i + '">Memang beda</button></div></div>';
    }).join('') + '</div></section>';
    html += '<section class="section"><div class="section-h"><h2>Belum dicatat</h2>' + (h.saran.length ? '<button type="button" class="aside lnk" id="mt-saran">Terima ' + h.saran.length + ' saran</button>' : '<span class="aside num">' + (h.baru.length || '') + '</span>') + '</div>' +
      '<div class="list">' + (h.baru.length ? h.baru.map(function (x) { return MutasiView.barisHtml(x); }).join('') : '<p class="empty">' + (h.lama.length || h.cek.length ? 'Tidak ada baris lain yang perlu dicatat.' : 'Semua mutasi bank sudah ada di catatanmu.') + '</p>') + '</div></section>';
    if (h.sisa.length) html += '<section class="section"><div class="section-h"><h2>Ada di app, tidak di bank</h2><span class="aside num">' + h.sisa.length + '</span></div><div class="list">' +
      h.sisa.map(function (c) { return txRow(h.tx[c.id], null); }).join('') + '</div><p class="hint">Cek apakah dobel, salah kantong, atau salah nominal.' +
      (h.sisa.some(function (c) { return MutasiBaca.hari(h.akhir) - MutasiBaca.hari(c.tanggal) <= 2; }) ? ' Transaksi di akhir bulan bisa baru dibukukan bank bulan berikutnya.' : '') + '</p></section>';
    html += '<div class="mt-lipatan">';
    if (h.lama.length) html += mtBuka('lama', 'Sebelum saldo awal', h.lama.length, '<p class="hint">Saldo awal kantong ini per ' + shortDate(h.per) + ', jadi transaksi sampai tanggal itu sudah terhitung di sana. Kalau dicatat, saldo tidak berubah, tapi masuk laporan ' + monthName(d.bulan) + '.</p>' +
      this.ringkasHtml(h.lama) + '<button type="button" class="btn ghost" id="mt-lama">Catat juga</button>');
    if (h.lewat.length) html += mtBuka('lewat', 'Dilewati', h.lewat.length, this.ringkasHtml(h.lewat, 'Kembalikan'));
    html += mtBuka('cocok', 'Sudah cocok', h.cocok.length, h.cocok.length ? this.ringkasHtml(h.cocok) : '<p class="hint">Belum ada yang cocok.</p>') + '</div>';
    html += '<button type="button" class="btn ghost" id="mt-lain">Unggah PDF lain</button>';
    if (h.baru.length) {
      var kurang = h.baru.length - h.siap.length;
      html += '<div class="mt-simpan"><button type="button" class="btn" id="mt-simpan"' + (h.siap.length && !MT.sibuk ? '' : ' disabled') + '>' + (MT.sibuk ? 'Menyimpan…' : h.siap.length ? 'Simpan ' + h.siap.length + ' transaksi' : 'Pilih kategori dulu') + '</button>' +
        (kurang && h.siap.length ? '<p>' + kurang + ' lainnya belum lengkap, tidak ikut disimpan.</p>' : '') + '</div>';
    }
    return html;
  },
  saldo: function (h) {
    var baris = function (a, b, cls) { return '<div' + (cls ? ' class="' + cls + '"' : '') + '><dt>' + a + '</dt><dd class="num">' + b + '</dd></div>'; };
    var html = '<div class="entry mt-saldo"><dl>' + baris('Saldo bank ' + shortDate(h.akhir), rp(h.bank));
    if (!h.bisaSaldo) return html + '</dl><p>Saldo di app baru dihitung mulai ' + shortDate(h.per) + ', jadi belum bisa dibandingkan untuk bulan ini.</p></div>';
    html += baris('Saldo di app ' + shortDate(h.akhir), rp(h.app)) + baris('Selisih', h.selisih ? rp(h.selisih) : 'Cocok', h.selisih ? 'beda' : 'pas') + '</dl>';
    if (h.selisih && h.bankPer !== undefined) {
      var aw = C.num(mtK().saldo_awal);
      if (Math.abs(aw - h.bankPer) > 1) html += '<p>Saldo awal kantong per ' + shortDate(h.per) + ' diisi ' + mtUang(aw) + ', sedangkan di bank ' + mtUang(h.bankPer) + '. Bedanya ' + mtUang(Math.abs(aw - h.bankPer)) + '.</p>';
    }
    return html + '</div>';
  },
  barisHtml: function (x) {
    var r = x.r, k = r.tipe === 'Transfer' ? null : kategoriOf(r.kategori), isi, cls = '';
    if (r.tipe === 'Transfer') isi = r.lawan ? (x.b.arah < 0 ? 'Ke ' : 'Dari ') + esc(kantongLabel(r.lawan)) : x.b.arah < 0 ? 'Pilih kantong tujuan' : 'Pilih kantong asal';
    else isi = k ? '<span class="dot" style="background:' + k.warna + '"></span>' + esc(k.nama) : 'Pilih kategori';
    if (r.saran) cls = ' saran'; else if (mtLengkap(r)) cls = ' isi';
    var bk = bukuById(r.buku), lain = r.tipe !== 'Transfer' && bk && r.buku !== mtK().buku;
    return '<div class="mt-row"><button type="button" class="mt-isi" data-mt="' + x.i + '"><span class="main"><span class="t1 sr">' + esc(r.ket) + '</span><span class="t2">' + mtTgl(x.b) + (r.tipe === 'Transfer' ? ', transfer' : '') +
      (lain ? '<span class="tag" style="--c:' + bukuColor(bk.id) + '"><i></i>' + esc(bk.nama) + '</span>' : '') + '</span></span>' + mtAngka(x.b) + '</button>' +
      '<div class="mt-pilih"><button type="button" class="mt-kat' + cls + '" data-mtk="' + x.i + '" aria-label="' + (r.tipe === 'Transfer' ? 'Kantong' : 'Kategori') + ' untuk ' + esc(r.ket) + '">' + (r.saran ? '<span class="s">Saran</span>' : '') + isi + '</button>' +
      (r.saran ? '<button type="button" class="mt-ok" data-mtok="' + x.i + '" aria-label="Terima saran untuk ' + esc(r.ket) + '">' + ICON.tick + '</button>' : '') + '</div>' +
      (r.err ? '<p class="err" role="alert">' + esc(r.err) + '</p>' : '') + '</div>';
  },
  ringkasHtml: function (list, aksi) {
    return '<div class="list">' + list.map(function (x) {
      return '<div class="mt-ringkas"><span class="main"><span class="t1 sr">' + esc(x.r.ket) + '</span><span class="t2">' + mtTgl(x.b) + '</span></span>' + mtAngka(x.b) +
        (aksi ? '<button type="button" class="btn small ghost" data-mtbalik="' + x.i + '">' + aksi + '</button>' : '') + '</div>';
    }).join('') + '</div>';
  },
  pasangHasil: function (el) {
    var self = this, ulang = function () { self.render(el); };
    var tiap = function (a, fn) { $$('[' + a + ']', el).forEach(function (b) { b.addEventListener('click', function () { if (!MT.sibuk) fn(b.getAttribute(a)); }); }); };
    tiap('data-mtw', function (id) { if (id === MT.kantong) return; MT.kantong = id; MT.lama = false; mtSiapkanBaris(); ulang(); });
    tiap('data-mt', function (i) { mtBarisSheet(+i, ulang); });
    tiap('data-mtk', function (i) { mtPilih(+i, ulang); });
    tiap('data-mtok', function (i) { MT.baris[i].saran = false; ulang(); });
    tiap('data-mtsama', function (i) { MT.baris[i].putus = 'sama'; ulang(); });
    tiap('data-mtbeda', function (i) { MT.baris[i].putus = 'beda'; ulang(); });
    tiap('data-mtbalik', function (i) { MT.baris[i].lewati = false; ulang(); });
    var bukaTx = function (id) {   // form ubah membaca S.months: pastikan bulannya masih ada
      Object.keys(MT.bulan).forEach(function (b) { if (!S.months[b]) S.months[b] = MT.bulan[b]; });
      openTxSheet(findTx(id));
    };
    tiap('data-mtubah', bukaTx); tiap('data-tx', bukaTx);
    $$('[data-setuju], [data-tolak]', el).forEach(function (b) { b.parentNode.remove(); });   // setujui reimburse bukan urusan layar ini
    $$('[data-mtl]', el).forEach(function (x) { x.addEventListener('toggle', function () { MT.buka[x.getAttribute('data-mtl')] = x.open; }); });
    var klik = function (id, fn) { var b = $('#' + id, el); if (b) b.addEventListener('click', fn); };
    klik('mt-lain', function () { mtReset(); ulang(); window.scrollTo(0, 0); });
    klik('mt-lama', function () { MT.lama = true; ulang(); });
    klik('mt-saran', function () { mtHitung().saran.forEach(function (x) { x.r.saran = false; }); ulang(); });
    klik('mt-simpan', function () { mtSimpan(); });
  }
};

// pintu masuk di tab Catat
document.addEventListener('click', function (e) {
  if (!e.target.closest('[data-mutasi]')) return;
  if (MT.tahap !== 'hasil' && MT.tahap !== 'baca') mtReset();
  goSub({ type: 'mutasi' });
});

// ---------- isi satu baris ----------
// kategori yang baru dipilih jadi saran untuk baris lain dengan keterangan yang sama
function mtTular(i) {
  var a = MT.baris[i]; if (a.tipe === 'Transfer' || !a.kategori) return;
  MT.baris.forEach(function (r, j) { if (j !== i && r.tipe === a.tipe && r.buku === a.buku && r.ket === a.ket && (!r.kategori || r.saran)) { r.kategori = a.kategori; r.saran = true; } });
}
function mtPilih(i, selesai) {
  var r = MT.baris[i], b = MT.data.baris[i];
  if (r.tipe !== 'Transfer') { openKategoriPicker({ buku: r.buku, tipe: r.tipe, kategori: r.kategori }, { allowAdd: true }, function (id) { r.kategori = id; r.saran = false; r.err = ''; mtTular(i); selesai(); }); return; }
  openSheet(b.arah < 0 ? 'Ke kantong mana?' : 'Dari kantong mana?', function (sh) {
    var ks = mtLawanList(b.arah);
    sh.el.innerHTML = '<div class="list kp-list">' + ks.map(function (k) {
      return '<button type="button" class="kp-row" data-l="' + esc(k.id) + '" style="--c:' + bukuColor(k.buku) + '"><span class="dot"></span><span class="name">' + esc(k.nama) + ' ' + esc((bukuById(k.buku) || {}).nama) + '</span></button>';
    }).join('') + '</div>' + (ks.length ? '' : '<p class="hint">Belum ada kantong lain yang aktif.</p>');
    $$('[data-l]', sh.el).forEach(function (x) { x.addEventListener('click', function () { r.lawan = x.getAttribute('data-l'); r.saran = false; r.err = ''; sh.close(); selesai(); }); });
  });
}
// kantong asal harus bisa ditulis user; tujuan boleh kantong pasangan
function mtLawanList(arah) { return db().Kantong.filter(function (k) { return k.id !== MT.kantong && C.bool(k.aktif) && !C.isSaldoKhusus(k) && (arah < 0 || canWrite(k.buku)); }); }
function mtBarisSheet(i, selesai) {
  var r = MT.baris[i], b = MT.data.baris[i], f = { tipe: r.tipe, buku: r.buku, ket: r.ket };
  var biasa = b.arah < 0 ? 'Pengeluaran' : 'Pemasukan', bukus = db().Buku.filter(function (x) { return canWrite(x.id); });
  openSheet('Rincian mutasi', function (sh) {
    function gambar() {
      sh.el.innerHTML = '<div class="mt-kepala"><span>' + mtTgl(b) + '</span>' + mtAngka(b) + '</div>' +
        '<div class="seg" role="group" aria-label="Jenis">' + [biasa, 'Transfer'].map(function (t) { return '<button type="button" data-tipe="' + t + '" aria-pressed="' + (f.tipe === t) + '">' + t + '</button>'; }).join('') + '</div>' +
        (f.tipe === 'Transfer' ? '<p class="hint">Uang pindah antar kantongmu, tidak dihitung pengeluaran atau pemasukan.</p>'
          : biasa === 'Pengeluaran' && bukus.length > 1 ? '<div class="field"><span class="lbl">Dicatat di buku</span><div class="chips wrap" role="group" aria-label="Buku">' + bukus.map(function (x) {
            return '<button type="button" class="chip" data-b="' + esc(x.id) + '" aria-pressed="' + (f.buku === x.id) + '" style="--c:' + bukuColor(x.id) + '">' + esc(x.nama) + '</button>'; }).join('') + '</div></div>' : '') +
        '<div class="field"><label for="mt-ket">Keterangan</label><input class="input" id="mt-ket" maxlength="200" value="' + esc(f.ket) + '"></div>' +
        '<button type="button" class="btn" id="mt-selesai">Selesai</button><button type="button" class="btn danger" id="mt-lewat">Lewati baris ini</button>';
      $('#mt-ket', sh.el).addEventListener('input', function (e) { f.ket = e.target.value; });
      $$('[data-tipe]', sh.el).forEach(function (x) { x.addEventListener('click', function () { f.tipe = x.getAttribute('data-tipe'); gambar(); }); });
      $$('[data-b]', sh.el).forEach(function (x) { x.addEventListener('click', function () { f.buku = x.getAttribute('data-b'); gambar(); }); });
      $('#mt-lewat', sh.el).addEventListener('click', function () { r.lewati = true; sh.close(); selesai(); });
      $('#mt-selesai', sh.el).addEventListener('click', function () {
        var ganti = f.tipe !== r.tipe || f.buku !== r.buku;
        r.tipe = f.tipe; r.buku = f.buku; r.ket = f.ket.trim() || b.ket; r.err = '';
        if (ganti) { r.lawan = ''; r.kategori = r.tipe === 'Transfer' ? '' : mtSaranKat(r.buku, r.tipe, r.ket); r.saran = !!r.kategori; }
        sh.close(); selesai();
      });
    }
    gambar();
  });
}

// ---------- simpan ----------
function mtSimpan() {
  if (MT.sibuk) return;
  var kerja = MT.kerja, k = mtK(), mau = mtHitung().siap.map(function (x) { return x.i; });
  if (!mau.length) return;
  MT.sibuk = true; MutasiView.gambar();
  var gagal = 0, jadi = 0, pas = 0;
  // baca catatan terbaru dulu: kalau pasangan / HP lain baru saja mencatatnya, jangan dicatat dua kali
  mtMuatCatatan().then(function () {
    var siap = mtHitung().siap.filter(function (x) { return mau.indexOf(x.i) >= 0; }), urut = Promise.resolve();
    pas = mau.length - siap.length;
    var kirim = function (bag) {
      return rpc('batch', { ops: bag.map(function (x) {
        var r = x.r, masuk = x.b.arah > 0, tf = r.tipe === 'Transfer';
        return { opId: r.id, action: 'tx.save', payload: { id: r.id, tanggal: x.b.tanggal, tipe: r.tipe, nominal: x.b.nominal, buku: tf ? k.buku : r.buku, kategori: tf ? '' : r.kategori,
          kantong: tf && masuk ? r.lawan : k.id, kantong_tujuan: tf ? (masuk ? k.id : r.lawan) : '', keterangan: r.ket, reimburse: false } };
      }) }).then(function (d) {
        d.results.forEach(function (o, n) { if (o.ok) { jadi++; bag[n].r.err = ''; } else { gagal++; bag[n].r.err = o.error; } });
      });
    };
    for (var i = 0; i < siap.length; i += 50) (function (bag) { urut = urut.then(function () { return kirim(bag); }); })(siap.slice(i, i + 50));
    return urut.then(function () { S.prefs.mutasiRek = S.prefs.mutasiRek || {}; S.prefs.mutasiRek[MT.data.bank + MT.data.rekening] = k.id; return mtMuatCatatan(); });
  }).then(function () {
    toast(gagal ? gagal + ' tidak tersimpan, cek keterangannya' : jadi + ' transaksi tersimpan' + (pas ? ', ' + pas + ' ternyata sudah ada' : ''), !!gagal);
  }, function (e) { toast('Belum semua tersimpan: ' + e.message, true); }).then(function () {
    if (kerja !== MT.kerja) return;
    MT.sibuk = false; MutasiView.gambar();
  });
}
