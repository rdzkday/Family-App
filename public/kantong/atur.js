/* Kantong — Pengaturan Kantong: daftar kantong, kategori, budget bulanan.
   Ditampilkan di Beranda (bagian Pengaturan > Kantong, expand-collapse). Form dibuka sebagai sheet.
   Skrip biasa (bukan modul): nama top-level dipakai bersama file js/ lain. Urutan muat ada di tiap index.html halaman. */
'use strict';

function settingCall(action, payload, okMsg) {
  return rpc(action, payload).then(function (d) { toast(okMsg); return sync().then(function () { return d; }); })
    .catch(function (e) { toast(e.offline ? 'Perlu koneksi internet untuk menyimpan pengaturan' : e.message, true); throw e; });
}

// ---------- bagian yang bisa dibuka-tutup (keadaannya diingat di HP) ----------
function aturLipatan() { S.prefs.aturLipat = S.prefs.aturLipat || {}; return S.prefs.aturLipat; }
function aturLipat(id, judul, ket, isi) {
  var on = !!aturLipatan()[id];
  return '<section class="lipat"><button type="button" class="lipat-h" data-lipat="' + esc(id) + '" aria-expanded="' + on + '" aria-controls="lipat-' + esc(id) + '">' +
    '<span class="main"><span class="t1">' + judul + '</span><span class="t2">' + ket + '</span></span>' + CHEVRON + '</button>' +
    '<div class="lipat-b" id="lipat-' + esc(id) + '"' + (on ? '' : ' hidden') + '>' + isi + '</div></section>';
}
function bindLipat(el) {
  $$('[data-lipat]', el).forEach(function (h) { h.addEventListener('click', function () {
    var id = h.getAttribute('data-lipat'), on = !aturLipatan()[id];
    aturLipatan()[id] = on; persist();
    h.setAttribute('aria-expanded', String(on)); h.nextElementSibling.hidden = !on;
  }); });
}

var IKON_HAPUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
// jumlah catatan di satu kantong. null = belum diketahui (server lama); servernya tetap menolak kalau terpakai
function kantongPakai(id) { var p = S.boot && S.boot.pakai; return p && id in p ? p[id] : null; }

var AturKantong = {
  html: function () {
    var d = db(), saldo = S.boot.saldo || {}, bb = bukuBersama();
    function bisaHapus(k) { return canWrite(k.buku) && kantongPakai(k.id) === 0; }
    // rata = ada kantong lain di daftar ini yang punya ikon hapus, jadi angkanya disejajarkan
    function baris(k, ket, attr, rata) {
      var v = saldo[k.id] || 0;
      return '<div class="ak-row"><button type="button" class="wallet" ' + attr + '="' + esc(k.id) + '"><span class="main"><span class="t1">' + esc(k.nama) + '</span><span class="t2">' + ket + '</span></span>' +
        '<span class="amt num' + (v < 0 ? ' neg' : '') + '">' + rp(v) + '</span></button>' +
        (bisaHapus(k) ? '<button type="button" class="ak-hapus" data-hapusk="' + esc(k.id) + '" aria-label="Hapus ' + esc(k.nama) + '">' + IKON_HAPUS + '</button>' : rata ? '<span class="ak-hapus" aria-hidden="true"></span>' : '') + '</div>';
    }
    var tambah = function (attr, label) { return '<button type="button" class="btn ghost" ' + attr + '>' + label + '</button>'; };
    var html = d.Buku.slice().sort(function (a, b) { return a.urutan - b.urutan; }).map(function (b) {
      var ks = d.Kantong.filter(function (k) { return k.buku === b.id && !(C.isSaldoKhusus(k) && C.bool(k.aktif)); })
        .sort(function (x, y) { return C.bool(y.aktif) - C.bool(x.aktif) || x.urutan - y.urutan; });
      var mati = ks.filter(function (k) { return !C.bool(k.aktif); }).length;
      return aturLipat('buku-' + b.id, 'Kantong ' + esc(b.nama), (ks.length - mati) + ' aktif' + (mati ? ', ' + mati + ' nonaktif' : '') + (canWrite(b.id) ? '' : ', hanya lihat'),
        '<div class="list">' + (ks.length ? ks.map(function (k) {
          return baris(k, esc(k.jenis) + (C.bool(k.aktif) ? '' : ', nonaktif') + (kantongPakai(k.id) === 0 ? ', belum pernah dipakai' : ''), 'data-k', ks.some(bisaHapus));
        }).join('') : '<div class="empty">Belum ada kantong.</div>') + '</div>' + (canWrite(b.id) ? tambah('data-addk="' + esc(b.id) + '"', 'Tambah kantong') : ''));
    }).join('');
    var sk = saldoKhususList();
    if (bb || sk.length) html += aturLipat('saldo', 'Saldo khusus', sk.length ? sk.length + ' saldo, diisi tiap bulan' : 'Belum ada',
      (sk.length ? '<div class="list">' + sk.map(function (k) {
        return baris(k, (C.num(k.topup) ? 'Topup ' + compact(C.num(k.topup)) + ' per bulan' : 'Topup belum diatur') + (C.num(k.batas) ? ', batas ' + compact(C.num(k.batas)) : ''), 'data-ask', sk.some(bisaHapus));
      }).join('') + '</div>' : '<p class="hint">Pisahkan uang untuk pendidikan, kesehatan, fashion, atau dana darurat. Diisi tiap bulan sampai batas yang kamu tentukan.</p>') +
      (bb ? tambah('data-addsk', 'Tambah saldo khusus') : ''));
    return html;
  },
  bind: function (el) {
    var kantong = function (b, attr) { return C.byId(db().Kantong)[b.getAttribute(attr)]; };
    $$('[data-k]', el).forEach(function (b) { b.addEventListener('click', function () { openKantongSheet(kantong(b, 'data-k')); }); });
    $$('[data-ask]', el).forEach(function (b) { b.addEventListener('click', function () { var k = kantong(b, 'data-ask'); if (canWrite(k.buku)) openSaldoAtur(k); else openSaldoSheet(k.id); }); });
    $$('[data-hapusk]', el).forEach(function (b) { b.addEventListener('click', function () { openHapusKantong(kantong(b, 'data-hapusk')); }); });
    $$('[data-addsk]', el).forEach(function (b) { b.addEventListener('click', function () { openSaldoAtur(null); }); });
    $$('[data-addk]', el).forEach(function (b) { b.addEventListener('click', function () { openKantongSheet(null, b.getAttribute('data-addk')); }); });
  }
};

// ---------- popup konfirmasi hapus. Punya catatan = tidak dihapus permanen, ditawarkan nonaktif supaya riwayat & saldo tetap benar ----------
function openHapusKantong(k, onDone) {
  var n = kantongPakai(k.id), v = (S.boot.saldo || {})[k.id] || 0, sk = C.isSaldoKhusus(k), jenis = sk ? 'saldo' : 'kantong';
  openSheet(n ? 'Nonaktifkan ' + k.nama + '?' : 'Hapus ' + k.nama + '?', function (sh) {
    sh.el.innerHTML = '<p class="hapus-isi">' + (n
      ? esc(k.nama) + ' punya <b class="num">' + n + ' catatan</b>, jadi tidak bisa dihapus permanen. Kalau dinonaktifkan, ' + jenis + ' ini tidak muncul lagi saat mencatat dan riwayatnya tetap ada.' + (v ? ' Masih tercatat <b class="num">' + rp(v) + '</b> di dalamnya, pindahkan dulu kalau uangnya masih ada.' : '')
      : 'Kantong ini belum punya catatan.'.replace('Kantong', sk ? 'Saldo' : 'Kantong') + (v ? ' Angka <b class="num">' + rp(v) + '</b> yang tercatat di dalamnya ikut hilang.' : '') + ' Tidak bisa dibatalkan.') + '</p>' +
      '<div class="err" id="hk-err" role="alert"></div><div class="row2 hapus-aksi"><button type="button" class="btn ghost" id="hk-batal">Batal</button>' +
      '<button type="button" class="btn' + (n ? '' : ' bahaya') + '" id="hk-ya">' + (n ? 'Nonaktifkan' : 'Hapus') + '</button></div>';
    $('#hk-batal', sh.el).addEventListener('click', function () { sh.close(); });
    $('#hk-ya', sh.el).addEventListener('click', function () {
      var btn = this; btn.disabled = true;
      (n ? settingCall('kantong.save', { id: k.id, nama: k.nama, aktif: false, saldo_kategori: '' }, k.nama + ' dinonaktifkan')
        : settingCall('kantong.delete', { id: k.id }, k.nama + ' dihapus')).then(function () { sh.close(); if (onDone) onDone(); refresh(); },
        function (e) { btn.disabled = false; $('#hk-err', sh.el).textContent = e.offline ? 'Perlu koneksi internet' : e.message; });
    });
  });
}
function openKantongSheet(k, bukuId) {
  if (C.isSaldoKhusus(k) && C.bool(k.aktif)) { openSaldoSheet(k.id); return; }   // saldo khusus punya halaman sendiri (kantong/saldo.js)
  var editable = canWrite(k ? k.buku : bukuId);
  var f = k ? { id: k.id, nama: k.nama, jenis: k.jenis, limit: k.limit, aktif: C.bool(k.aktif) } : { nama: '', jenis: 'Debit', limit: 0, aktif: true, buku: bukuId };
  var cur = k ? ((S.boot.saldo || {})[k.id] || 0) : 0;
  openSheet(k ? (editable ? 'Ubah kantong' : k.nama) : 'Kantong baru', function (sh) {
    function draw() {
      var kredit = f.jenis === 'Kredit';
      sh.el.innerHTML = (editable ? '' : '<div class="readonly-note">' + ICON.lock + '<span>Kantong ini hanya bisa kamu lihat.</span></div>') +
        '<div class="field"><label for="k-nama">Nama</label><input id="k-nama" class="input" maxlength="40" value="' + esc(f.nama) + '" placeholder="mis. BCA, GoPay, Cash"' + (editable ? '' : ' disabled') + '></div>' +
        '<div class="field"><span class="lbl">Jenis</span><div class="seg">' + C.JENIS_KANTONG.map(function (j) { return '<button type="button" data-j="' + j + '" aria-pressed="' + (f.jenis === j) + '"' + (editable ? '' : ' disabled') + '>' + j + '</button>'; }).join('') + '</div></div>' +
        '<div class="field"><label for="k-saldo">' + (kredit ? 'Tagihan saat ini' : 'Saldo saat ini') + '</label><input id="k-saldo" class="input num" inputmode="numeric" value="' + fmt(kredit ? Math.max(0, -cur) : cur) + '"' + (editable ? '' : ' disabled') + '>' +
        '<div class="faint" style="font-size:12px;margin-top:6px">' + (kredit ? 'Disimpan sebagai saldo minus. ' : '') + 'Isi sesuai angka di aplikasi bank. Transaksi berikutnya otomatis mengubah saldo.</div></div>' +
        (kredit ? '<div class="field"><label for="k-limit">Limit kartu</label><input id="k-limit" class="input num" inputmode="numeric" value="' + fmt(f.limit) + '"' + (editable ? '' : ' disabled') + '></div>' : '') +
        (k && editable ? toggleHtml('k-aktif', 'Aktif', 'Kantong nonaktif tidak muncul saat input', f.aktif) : '') +
        (editable ? '<div class="err" id="k-err"></div><button class="btn" id="k-save">Simpan kantong</button>' : '') +
        (k && editable ? (kantongPakai(k.id) && !C.bool(k.aktif) ? '<p class="hint">Punya ' + kantongPakai(k.id) + ' catatan, jadi tidak bisa dihapus permanen.</p>' : '<button type="button" class="btn danger" id="k-hapus">Hapus kantong</button>') : '');
      if (!editable) return;
      $('#k-nama', sh.el).addEventListener('input', function (e) { f.nama = e.target.value; });
      ['k-saldo', 'k-limit'].forEach(function (id) { var i = $('#' + id, sh.el); if (i) i.addEventListener('input', function () { var n = parseNum(i.value); i.value = n ? fmt(n) : ''; }); });
      $$('[data-j]', sh.el).forEach(function (b) { b.addEventListener('click', function () { f.jenis = b.getAttribute('data-j'); draw(); }); });
      bindToggle(sh.el, 'k-aktif', f, 'aktif');
      var hk = $('#k-hapus', sh.el);
      if (hk) hk.addEventListener('click', function () { openHapusKantong(k, function () { sh.close(); }); });
      $('#k-save', sh.el).addEventListener('click', function () {
        var saldo = parseNum($('#k-saldo', sh.el).value);
        var p = { id: f.id, nama: f.nama, jenis: f.jenis, buku: f.buku, aktif: f.aktif,
          limit: f.jenis === 'Kredit' ? parseNum(($('#k-limit', sh.el) || {}).value) : 0,
          saldo_sekarang: f.jenis === 'Kredit' ? -saldo : saldo };
        var btn = this; btn.disabled = true;
        settingCall('kantong.save', p, 'Kantong disimpan').then(function () { sh.close(); refresh(); }, function (e) { btn.disabled = false; $('#k-err', sh.el).textContent = e.message; });
      });
    }
    draw();
  });
}

var AturKategori = {
  render: function (el) {
    var d = db();
    el.innerHTML =
      '<div class="seg" style="margin-bottom:16px">' + ['Pengeluaran', 'Pemasukan'].map(function (t) { return '<button data-ct="' + t + '" aria-pressed="' + (S.catTab === t) + '">' + t + '</button>'; }).join('') + '</div>' +
      '<div class="list">' + katGabung(katUrutPohon(d.Kategori.filter(function (k) { return k.tipe === S.catTab && !C.isSistem(k); }))).map(function (g) {
        var k = g.k, sub = !!k.induk && !!kategoriOf(k.induk), punya = g.buku.indexOf(me().buku) >= 0;
        return '<div class="ak-row"><button class="wallet' + (sub ? ' kat-sub' : '') + '" data-c="' + esc(k.id) + '"' + (C.bool(k.aktif) ? '' : ' style="opacity:.45"') + '><span style="width:12px;height:12px;border-radius:4px;background:' + k.warna + ';flex:none"></span><span class="main"><span class="t1" style="display:block">' + esc(k.nama) + '</span><span class="t2" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">' +
          (sub ? '' : g.buku.map(function (b) { var bk = bukuById(b); return bk ? '<span class="tag" style="--c:' + bukuColor(b) + '"><i></i>' + esc(bk.nama) + '</span>' : ''; }).join('') +
            (k.pos ? '<span class="tag pos-' + esc(k.pos) + '">' + esc(C.POS_NAMA[k.pos] || k.pos) + '</span>' : '')) +
          (C.bool(k.hitung) ? '' : '<span class="tag">tidak dihitung</span>') + (C.bool(k.aktif) ? '' : '<span class="tag">nonaktif</span>') + '</span></span>' + ICON.right.replace('<svg', '<svg width="18" height="18" style="color:var(--text-3)"') + '</button>' +
          (!sub && !punya && C.bool(k.aktif) ? '<button type="button" class="btn small ghost ak-pakai" data-pakaik="' + esc(k.id) + '" aria-label="Pakai ' + esc(k.nama) + ' di dompetku">Pakai</button>' : '') + '</div>';
      }).join('') + '</div>' +
      '<button class="btn ghost" id="add-cat">' + ICON.plus.replace('<svg', '<svg width="18" height="18" style="vertical-align:-4px;margin-right:6px"') + 'Tambah kategori ' + S.catTab.toLowerCase() + '</button>' +
      '<button class="btn ghost" id="tpl-cat" style="margin-top:8px">Tambah dari template</button>';
    var self = this;
    $$('[data-ct]', el).forEach(function (b) { b.addEventListener('click', function () { S.catTab = b.getAttribute('data-ct'); self.render(el); }); });
    $$('[data-c]', el).forEach(function (b) { b.addEventListener('click', function () { bukaKategori(kategoriOf(b.getAttribute('data-c'))); }); });
    $$('[data-pakaik]', el).forEach(function (b) { b.addEventListener('click', function () {
      var k = kategoriOf(b.getAttribute('data-pakaik')); b.disabled = true;
      settingCall('kategori.save', { id: k.id, nama: k.nama, tipe: k.tipe, buku: C.scopeOf(k).concat(me().buku).join(',') }, k.nama + ' bisa dipakai di dompetmu').then(refresh, function () { b.disabled = false; });
    }); });
    $('#add-cat', el).addEventListener('click', function () { openKategoriSheet(null, S.catTab, me().buku); });
    $('#tpl-cat', el).addEventListener('click', openTemplateSheet);
  }
};
// kategori utama aktif yang namanya sama di beberapa dompet = satu baris: [{ k, ids, buku }]
function katGabung(list) {
  var map = {}, out = [];
  list.forEach(function (k) {
    var utama = !k.induk && C.bool(k.aktif), kn = C.kunciNama(k.nama), g = utama && map[kn];
    if (!g) { g = { k: k, ids: [k.id], buku: C.scopeOf(k) }; out.push(g); if (utama) map[kn] = g; return; }
    g.ids.push(k.id); C.scopeOf(k).forEach(function (b) { if (g.buku.indexOf(b) < 0) g.buku.push(b); });
  });
  return out;
}
// kategori lama yang terlanjur dibuat terpisah per dompet: pilih dulu punya dompet mana
function bukaKategori(k) {
  var sama = !k.induk && C.bool(k.aktif) ? db().Kategori.filter(function (x) { return x.tipe === k.tipe && !x.induk && !C.isSistem(x) && C.bool(x.aktif) && C.kunciNama(x.nama) === C.kunciNama(k.nama); }) : [k];
  if (sama.length < 2) { openKategoriSheet(k); return; }
  openSheet(k.nama, function (sh) {
    sh.el.innerHTML = '<p class="hint" style="margin-bottom:12px">Dicatat terpisah per dompet, digabung di laporan Semua. Pilih yang mau diatur.</p><div class="list">' + sama.map(function (x) {
      return '<button type="button" class="wallet" data-ck="' + esc(x.id) + '"><span class="main"><span class="t1" style="display:block">' + esc(C.scopeOf(x).map(function (b) { return (bukuById(b) || {}).nama; }).filter(Boolean).join(' & ')) + '</span><span class="t2">' + esc(x.nama) + '</span></span>' +
        ICON.right.replace('<svg', '<svg width="18" height="18" style="color:var(--text-3)"') + '</button>';
    }).join('') + '</div>';
    $$('[data-ck]', sh.el).forEach(function (b) { b.addEventListener('click', function () { sh.close(); openKategoriSheet(kategoriOf(b.getAttribute('data-ck'))); }); });
  });
}
// urutan pohon: induk (aktif dulu, lalu urutan), tiap induk langsung diikuti sub-nya
function katUrutPohon(list) {
  var ids = {}; list.forEach(function (k) { ids[k.id] = 1; });
  var urut = function (a, b) { return C.bool(b.aktif) - C.bool(a.aktif) || a.urutan - b.urutan; };
  var anak = {};
  list.forEach(function (k) { if (k.induk && ids[k.induk]) (anak[k.induk] = anak[k.induk] || []).push(k); });
  var out = [];
  list.filter(function (k) { return !k.induk || !ids[k.induk]; }).sort(urut).forEach(function (k) {
    out.push(k); (anak[k.id] || []).sort(urut).forEach(function (s) { out.push(s); });
  });
  return out;
}
var PALETTE = ['#FFC2B0', '#B8E6CF', '#C9B8FF', '#FFE29A', '#B8D4FF', '#FFC6DA', '#C6EBA8', '#FFD6A5', '#A8E0E8', '#E3C6F2', '#F4B8B8', '#D5DCE6', '#F7D9C4', '#BFE3F5', '#E8E1A6', '#D9C2FF'];
function openKategoriSheet(k, tipe, bukuId, onSaved) {
  var d = db();
  var f = k ? { id: k.id, nama: k.nama, tipe: k.tipe, buku: C.scopeOf(k), warna: k.warna, hitung: C.bool(k.hitung), aktif: C.bool(k.aktif), induk: k.induk || '', pos: k.pos || '' }
    : { nama: '', tipe: tipe || 'Pengeluaran', buku: [bukuId || me().buku], warna: PALETTE[d.Kategori.length % PALETTE.length], hitung: true, aktif: true, induk: '', pos: '' };
  var punyaSub = !!k && d.Kategori.some(function (x) { return x.induk === k.id; });
  // dipakai buku bersama & bukan manajer: isinya terkunci, hanya bisa dilepas dari dompet sendiri
  var kunciRt = k ? f.buku.filter(function (b) { return canWrite(b) && !canKelola(b); }).map(bukuById)[0] : null;
  var bisaLepas = !!kunciRt && !f.induk && !C.isSistem(k) && f.buku.indexOf(me().buku) >= 0;
  var editable = !k || (!kunciRt && f.buku.some(function (b) { return canWrite(b); }));
  var orang = k ? f.buku.filter(function (b) { return !canWrite(b); }).map(function (b) { return (bukuById(b) || {}).nama; }) : [];   // dipakai juga oleh
  var bolehHapus = !!k && !C.isSistem(k) && f.buku.every(function (b) { return canKelola(b); });
  openSheet(k ? (editable ? 'Ubah kategori' : k.nama) : 'Kategori ' + f.tipe.toLowerCase(), function (sh) {
    // kategori baru yang namanya sudah dipakai dompet lain: ikut memakai yang itu (server: kategori.save)
    function ketSama() {
      var el = $('#c-sama', sh.el), x = !k && !f.induk && f.nama.trim() ? d.Kategori.filter(function (y) {
        return y.tipe === f.tipe && !y.induk && !C.isSistem(y) && C.bool(y.aktif) && C.kunciNama(y.nama) === C.kunciNama(f.nama) && !C.scopeOf(y).some(function (b) { return f.buku.indexOf(b) >= 0; });
      })[0] : null;
      el.textContent = x ? '"' + x.nama + '" sudah dipakai ' + C.scopeOf(x).map(function (b) { return (bukuById(b) || {}).nama; }).join(' & ') + '. Dompetmu ikut memakai kategori itu, catatannya tetap terpisah.' : '';
      el.style.display = x ? '' : 'none';
    }
    // pilih induk: kategori induk dengan tipe sama di buku yang bisa ditulis. Kategori yang punya sub tidak bisa jadi sub.
    function indukHtml() {
      if (punyaSub) return '';
      var bukuInduk = f.induk ? C.scopeOf(kategoriOf(f.induk) || {}) : f.buku;
      var calon = d.Kategori.filter(function (x) {
        return x.tipe === f.tipe && !x.induk && !C.isSistem(x) && (!k || x.id !== k.id) && (C.bool(x.aktif) || x.id === f.induk) &&
          C.scopeOf(x).some(function (b) { return bukuInduk.indexOf(b) >= 0 && canKelola(b); });
      }).sort(function (a, b) { return a.urutan - b.urutan; });
      if (!calon.length) return '';
      return '<div class="field"><span class="lbl">Induk</span><div class="chips wrap">' +
        '<button type="button" class="chip" data-ci="" aria-pressed="' + !f.induk + '"' + (editable ? '' : ' disabled') + '>Tanpa induk</button>' +
        calon.map(function (x) {
          return '<button type="button" class="chip" data-ci="' + esc(x.id) + '" aria-pressed="' + (f.induk === x.id) + '" style="--c:' + x.warna + '"' + (editable ? '' : ' disabled') + '><span class="dot" style="background:' + x.warna + '"></span>' + esc(x.nama) + '</button>';
        }).join('') + '</div>' + (f.induk ? '<p class="faint" style="font-size:12px;margin:6px 0 0">Sub ikut buku & pos induknya. Budget diatur di induk.</p>' : '') + '</div>';
    }
    function draw() {
      sh.el.innerHTML = (editable ? '' : '<div class="readonly-note">' + ICON.lock + '<span>' + (kunciRt ? 'Kategori ' + esc(kunciRt.nama) + ' diatur ' + esc(manajerOf(kunciRt)) + ', manajer keuangan.' : 'Kategori ini milik buku lain.') + '</span></div>') +
        (editable && orang.length ? '<p class="hint">Dipakai juga oleh ' + esc(orang.join(' & ')) + '. Nama, warna, dan pos berlaku untuk semua. Catatan dan budget tetap terpisah.</p>' : '') +
        '<div class="field"><label for="c-nama">Nama</label><input id="c-nama" class="input" maxlength="40" value="' + esc(f.nama) + '"' + (editable ? '' : ' disabled') + '></div><p class="hint" id="c-sama" aria-live="polite"></p>' +
        indukHtml() +
        '<div class="field"' + (f.induk ? ' hidden' : '') + '><span class="lbl">Dipakai di buku</span><div class="chips wrap">' + d.Buku.map(function (b) {
          var on = f.buku.indexOf(b.id) >= 0, can = canKelola(b.id) && editable;
          return '<button type="button" class="chip" data-cb="' + esc(b.id) + '" aria-pressed="' + on + '" style="--c:' + bukuColor(b.id) + '"' + (can ? '' : ' disabled') + '><span class="dot" style="background:' + bukuColor(b.id) + '"></span>' + esc(b.nama) + '</button>';
        }).join('') + '</div></div>' +
        (f.tipe === 'Pengeluaran' && !f.induk ? '<div class="field"><span class="lbl">Pos budget 40:30:20:10</span><div class="chips wrap">' +
          [['', 'Tanpa pos']].concat(C.POS.map(function (p) { return [p, C.POS_NAMA[p]]; })).map(function (p) {
            return '<button type="button" class="chip" data-cpos="' + p[0] + '" aria-pressed="' + (f.pos === p[0]) + '"' + (editable ? '' : ' disabled') + '>' + p[1] + '</button>';
          }).join('') + '</div></div>' : '') +
        '<div class="field"><span class="lbl">Warna</span><div class="swatches">' + PALETTE.map(function (c) { return '<button type="button" data-cw="' + c + '" aria-label="Warna ' + c + '" aria-pressed="' + (f.warna.toUpperCase() === c) + '" style="--c:' + c + '"' + (editable ? '' : ' disabled') + '></button>'; }).join('') + '</div></div>' +
        (editable ? toggleHtml('c-hitung', f.tipe === 'Pemasukan' ? 'Hitung sebagai pemasukan' : 'Hitung ke pengeluaran & budget', f.tipe === 'Pemasukan' ? 'Matikan untuk uang titipan atau reimburse' : 'Matikan untuk pos yang tidak ingin dianalisis', f.hitung) : '') +
        (k && editable && !orang.length ? toggleHtml('c-aktif', 'Aktif', 'Kategori nonaktif tetap muncul di riwayat', f.aktif) : '') +
        (editable ? '<div class="err" id="c-err"></div><button class="btn" id="c-save">Simpan kategori</button>' : '') +
        (bolehHapus ? '<button class="btn danger" id="c-hapus">Hapus kategori</button>' : '') +
        (bisaLepas ? '<div class="err" id="c-err"></div><button type="button" class="btn ghost" id="c-lepas">Lepas dari dompetku</button>' : '');
      if (bisaLepas) $('#c-lepas', sh.el).addEventListener('click', function () {
        var btn = this; btn.disabled = true;
        settingCall('kategori.save', { id: k.id, nama: k.nama, tipe: k.tipe, buku: C.scopeOf(k).filter(function (b) { return b !== me().buku; }).join(',') }, k.nama + ' dilepas dari dompetmu')
          .then(function () { sh.close(); refresh(); }, function (e) { btn.disabled = false; $('#c-err', sh.el).textContent = e.message; });
      });
      if (!editable) return;
      $('#c-nama', sh.el).addEventListener('input', function (e) { f.nama = e.target.value; ketSama(); });
      ketSama();
      $$('[data-ci]', sh.el).forEach(function (b) { b.addEventListener('click', function () {
        f.induk = b.getAttribute('data-ci');
        var ik = kategoriOf(f.induk);
        if (ik) { f.buku = C.scopeOf(ik).filter(canKelola).slice(0, 1); f.warna = ik.warna; f.pos = ik.pos || ''; }
        draw();
      }); });
      $$('[data-cpos]', sh.el).forEach(function (b) { b.addEventListener('click', function () { f.pos = b.getAttribute('data-cpos'); $$('[data-cpos]', sh.el).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }); });
      $$('[data-cb]', sh.el).forEach(function (b) { b.addEventListener('click', function () {
        var id = b.getAttribute('data-cb'), i = f.buku.indexOf(id);
        if (i >= 0) f.buku.splice(i, 1); else f.buku.push(id);
        b.setAttribute('aria-pressed', String(i < 0));
      }); });
      $$('[data-cw]', sh.el).forEach(function (b) { b.addEventListener('click', function () { f.warna = b.getAttribute('data-cw'); $$('[data-cw]', sh.el).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }); });
      bindToggle(sh.el, 'c-hitung', f, 'hitung'); bindToggle(sh.el, 'c-aktif', f, 'aktif');
      if ($('#c-hapus', sh.el)) $('#c-hapus', sh.el).addEventListener('click', function () { openHapusKategoriSheet(k, sh); });
      $('#c-save', sh.el).addEventListener('click', function () {
        var btn = this; btn.disabled = true;
        settingCall('kategori.save', { id: f.id, nama: f.nama, tipe: f.tipe, buku: f.buku.join(','), warna: f.warna, hitung: f.hitung, aktif: f.aktif, induk: f.induk, pos: f.pos }, 'Kategori disimpan')
          .then(function (res) { sh.close(); refresh(); if (onSaved) onSaved(res.kategori); }, function (e) { btn.disabled = false; $('#c-err', sh.el).textContent = e.message; });
      });
    }
    draw();
  });
}

// Hapus kategori: sub-nya dipindah (ke kategori lain / kategori baru / jadi kategori utama),
// transaksinya dipindah ke kategori pengganti, budget-nya ikut ke induk pengganti. Aturan lengkap di core.js (kategori.delete).
function openHapusKategoriSheet(k, parentSheet) {
  var d = db(), kmap = C.byId(d.Kategori), scope = C.scopeOf(k);
  var subs = d.Kategori.filter(function (x) { return x.induk === k.id; }).sort(function (a, b) { return a.urutan - b.urutan; });
  var dalam = function (x) { return scope.every(function (b) { return C.scopeOf(x).indexOf(b) >= 0; }); };
  // calon induk tujuan sub: kategori utama lain, tipe sama, di buku yang sama
  var calonInduk = d.Kategori.filter(function (x) {
    return x.id !== k.id && !x.induk && !C.isSistem(x) && x.tipe === k.tipe && C.bool(x.aktif) && dalam(x);
  }).sort(function (a, b) { return a.urutan - b.urutan; });
  // calon pengganti transaksi: kategori aktif tipe sama (utama & sub), kecuali yang dihapus & sub-nya
  var calonTx = katUrutPohon(d.Kategori.filter(function (x) {
    return x.id !== k.id && x.induk !== k.id && !C.isSistem(x) && x.tipe === k.tipe && C.bool(x.aktif) && dalam(x);
  }));
  var f = { mode: subs.length ? (calonInduk.length ? 'pindah' : 'baru') : '', ke: (calonInduk[0] || {}).id || '', nama: subs.length && !calonInduk.length ? k.nama : '', tx: '' };
  openSheet('Hapus ' + k.nama, function (sh) {
    function tujuanSubNama() {
      if (f.mode === 'pindah') return (kmap[f.ke] || {}).nama || '';
      if (f.mode === 'baru') return f.nama.trim();
      return '';
    }
    function draw() {
      var html = '<p class="faint" style="font-size:13px;margin:0 0 16px">' +
        (k.induk ? 'Sub-kategori dari <b>' + esc((kmap[k.induk] || {}).nama || '') + '</b>. ' : '') +
        'Kategori dihapus permanen. Transaksi lama tidak hilang, hanya pindah kategori.</p>';
      if (subs.length) {
        html += '<div class="field"><span class="lbl">' + subs.length + ' sub-kategori: ' + esc(subs.map(function (x) { return x.nama; }).join(', ')) + '</span>' +
          '<div class="seg" style="margin-top:8px">' + [['pindah', 'Pindah ke lain'], ['baru', 'Kategori baru'], ['utama', 'Jadi utama']].map(function (m) {
            return '<button type="button" data-hm="' + m[0] + '" aria-pressed="' + (f.mode === m[0]) + '"' + (m[0] === 'pindah' && !calonInduk.length ? ' disabled' : '') + '>' + m[1] + '</button>';
          }).join('') + '</div></div>';
        if (f.mode === 'pindah') {
          html += '<div class="field"><span class="lbl">Pindahkan sub ke</span><div class="chips wrap">' + calonInduk.map(function (x) {
            return '<button type="button" class="chip" data-hk="' + esc(x.id) + '" aria-pressed="' + (f.ke === x.id) + '" style="--c:' + x.warna + '"><span class="dot" style="background:' + x.warna + '"></span>' + esc(x.nama) + '</button>';
          }).join('') + '</div></div>';
        } else if (f.mode === 'baru') {
          html += '<div class="field"><label for="h-nama">Nama kategori baru</label><input id="h-nama" class="input" maxlength="40" value="' + esc(f.nama) + '" placeholder="mis. Operasional rumah">' +
            '<p class="faint" style="font-size:12px;margin:6px 0 0">Ikut buku, warna, dan pos budget "' + esc(k.nama) + '".</p></div>';
        } else {
          html += '<p class="faint" style="font-size:12px;margin:-8px 0 16px">Tiap sub jadi kategori utama sendiri.</p>';
        }
      }
      var otomatis = tujuanSubNama() || (k.induk ? (kmap[k.induk] || {}).nama : '');
      html += '<div class="field"><label for="h-tx">Transaksi di kategori ini pindah ke</label><select id="h-tx" class="input">' +
        '<option value="">' + (otomatis ? esc(otomatis) + ' (otomatis)' : 'Pilih kategori…') + '</option>' +
        calonTx.map(function (x) {
          var sub = !!x.induk && !!kmap[x.induk];
          return '<option value="' + esc(x.id) + '"' + (f.tx === x.id ? ' selected' : '') + '>' + (sub ? '— ' : '') + esc(x.nama) + '</option>';
        }).join('') + '</select>' +
        '<p class="faint" style="font-size:12px;margin:6px 0 0">Kalau belum ada transaksi, boleh dikosongkan. Budget ikut ke kategori utama pengganti.</p></div>' +
        '<div class="err" id="h-err"></div><button class="btn" id="h-go" style="background:var(--over)">Hapus kategori</button>';
      sh.el.innerHTML = html;
      $$('[data-hm]', sh.el).forEach(function (b) { b.addEventListener('click', function () { f.mode = b.getAttribute('data-hm'); if (f.mode === 'baru' && !f.nama) f.nama = k.nama; draw(); }); });
      $$('[data-hk]', sh.el).forEach(function (b) { b.addEventListener('click', function () { f.ke = b.getAttribute('data-hk'); draw(); }); });
      var nm = $('#h-nama', sh.el);
      if (nm) { nm.addEventListener('input', function () { f.nama = nm.value; }); nm.addEventListener('change', draw); }
      $('#h-tx', sh.el).addEventListener('change', function (e) { f.tx = e.target.value; });
      $('#h-go', sh.el).addEventListener('click', function () {
        if (subs.length && f.mode === 'baru' && !f.nama.trim()) { $('#h-err', sh.el).textContent = 'Isi nama kategori baru'; return; }
        var info = subs.length ? (f.mode === 'utama' ? 'Sub jadi kategori utama. ' : 'Sub pindah ke "' + tujuanSubNama() + '". ') : '';
        if (!confirm('Hapus kategori "' + k.nama + '"? ' + info + 'Tidak bisa dibatalkan.')) return;
        var btn = this; btn.disabled = true;
        var p = { id: k.id, tx_ke: f.tx };
        if (subs.length) { p.sub_ke = f.mode === 'pindah' ? f.ke : f.mode === 'baru' ? '_baru' : ''; p.nama_baru = f.nama.trim(); }
        S.months = {};   // transaksi semua bulan dimuat ulang dengan kategori baru
        settingCall('kategori.delete', p, 'Kategori "' + k.nama + '" dihapus').then(function () {
          sh.close(); if (parentSheet) parentSheet.close(); refresh();
        }, function (e) { btn.disabled = false; $('#h-err', sh.el).textContent = e.message; });
      });
    }
    draw();
  });
}

var BudgetEdit = {
  buku: null, vals: {}, pend: 0,
  render: function (el) {
    var d = db(), self = this;
    var writable = C.writableBuku(d, me());
    if (!this.buku || !writable.some(function (b) { return b.id === self.buku; })) this.buku = me().buku;
    this.el = el;
    // bulan lewat terkunci (hanya lihat); bisa diatur sampai 12 bulan ke depan
    var kini = thisMonth(), maks = C.addMonth(kini, 12);
    if (S.bulan > maks) S.bulan = maks;
    var awal = (S.boot && S.boot.bulan && S.boot.bulan.length) ? S.boot.bulan[S.boot.bulan.length - 1] : kini;
    el.innerHTML =
      '<div class="buku-tabs">' + writable.map(function (b) { return '<button data-bb="' + esc(b.id) + '" aria-pressed="' + (self.buku === b.id) + '" style="--c:' + bukuColor(b.id) + '"><i></i>' + esc(b.nama) + '</button>'; }).join('') + '</div>' +
      monthBar(maks, awal < S.bulan ? awal : S.bulan) + '<div id="be"></div>';
    $$('[data-bb]', el).forEach(function (b) { b.addEventListener('click', function () { self.buku = b.getAttribute('data-bb'); self.render(el); }); });
    $$('[data-month]', el).forEach(function (b) { b.addEventListener('click', function () { S.bulan = shiftMonth(S.bulan, +b.getAttribute('data-month')); self.render(el); }); });
    var m = ensureMonth(S.bulan), box = $('#be', el);
    if (!m) { box.innerHTML = skeleton(6); this.waiting = true; return; }
    this.waiting = false;
    var lewat = S.bulan < kini, lihat = !canKelola(this.buku), kunci = lewat || lihat;   // lihat = budget bersama, bukan manajer
    var eff = (m.budget || {})[this.buku] || { sumber: null, items: {}, pendapatan: 0 };
    // budget hanya di induk; pengeluaran sub otomatis masuk ke induknya
    // kategori sistem (setoran = transfer internal) tidak punya budget
    var cats = d.Kategori.filter(function (k) { return k.tipe === 'Pengeluaran' && !k.induk && !C.isSistem(k) && (C.bool(k.aktif) || eff.items[k.id]) && C.scopeOf(k).indexOf(self.buku) >= 0; })
      .sort(function (a, b) { return a.urutan - b.urutan; });
    this.vals = {}; cats.forEach(function (k) { self.vals[k.id] = eff.items[k.id] || 0; });
    this.pend = eff.pendapatan || 0;
    var bln = BULAN[+S.bulan.slice(5) - 1];
    var note = lihat ? 'Budget ' + esc(bukuById(this.buku).nama) + ' diatur ' + esc(manajerOf(bukuById(this.buku))) + ', manajer keuangan. Kamu hanya bisa melihat.' :
      lewat ? 'Bulan sudah lewat, budget terkunci.' :
      !eff.sumber ? 'Belum ada budget. Isi lalu simpan, bulan-bulan berikutnya otomatis ikut.' :
      eff.sumber !== S.bulan ? 'Mengikuti budget ' + monthName(eff.sumber) + '. Ubah lalu simpan untuk mengatur khusus ' + monthName(S.bulan) + '.' :
      'Budget khusus ' + monthName(S.bulan) + '. Bulan berikutnya ikut angka ini kecuali diatur sendiri.';
    var dis = kunci ? ' disabled' : '';
    var auto = !kunci && bolehRencana(this.buku) ? '<button type="button" class="btn ghost small" id="b-auto">Bagi 40:30:20:10</button>' : '';
    var reset = !kunci ? '<button type="button" class="btn ghost small" id="b-reset">Reset</button>' : '';
    box.innerHTML =
      (lihat ? '<div class="readonly-note">' + ICON.lock + '<span>' + note + '</span></div>' : '<p class="faint" style="font-size:13px;margin:0 0 12px">' + note + '</p>') +
      '<div class="field"' + (kunci ? ' style="margin-bottom:16px"' : '') + '><label for="b-pend">Perkiraan pendapatan ' + bln + '</label><input id="b-pend" class="input num" inputmode="numeric" placeholder="0" value="' + (this.pend ? fmt(this.pend) : '') + '"' + dis + '></div>' +
      (auto || reset ? '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px">' + auto + reset + '</div>' : '') +
      '<p class="tpl-warn" id="b-msg" style="display:none"></p>' +
      '<div class="list">' + cats.map(function (k) {
        return '<div class="budget-row" style="--c:' + k.warna + '"><span class="name"><span class="dot"></span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(k.nama) + '</span></span><input class="input num" inputmode="numeric" data-bv="' + esc(k.id) + '" value="' + (self.vals[k.id] ? fmt(self.vals[k.id]) : '') + '" placeholder="0" aria-label="Budget ' + esc(k.nama) + '"' + dis + '></div>';
      }).join('') + '</div>' +
      '<div class="total-row"><span>Total budget</span><span class="num" id="bt" style="color:var(--text);font-weight:700"></span></div>' +
      '<div class="total-row"><span>Sisa belum dialokasikan</span><span class="num" id="bs" style="font-weight:700"></span></div>' +
      (kunci ? '' : '<div class="sticky-save"><button class="btn" id="b-save" style="margin:0">Simpan budget ' + bln + '</button></div>');
    var msg = $('#b-msg', box);
    var info = function (t) { msg.style.display = t ? '' : 'none'; msg.textContent = t || ''; };
    var total = function () {
      var t = Object.keys(self.vals).reduce(function (s, k) { return s + self.vals[k]; }, 0), sisa = self.pend - t;
      $('#bt', box).textContent = rp(t);
      var bs = $('#bs', box);
      bs.textContent = self.pend ? (sisa < 0 ? '−' : '') + rp(Math.abs(sisa)) : '-';
      bs.style.color = self.pend && sisa < 0 ? 'var(--over)' : 'var(--text)';
      // peringatan: total budget melebihi perkiraan pendapatan
      info(self.pend > 0 && sisa < 0 ? 'Total budget melebihi perkiraan pendapatan sebesar ' + rp(-sisa) + '.' : '');
    };
    total();
    var pend = $('#b-pend', box);
    pend.addEventListener('input', function () { var n = parseNum(pend.value); self.pend = n; pend.value = n ? fmt(n) : ''; total(); });
    $$('[data-bv]', box).forEach(function (i) { i.addEventListener('input', function () {
      var n = parseNum(i.value); self.vals[i.getAttribute('data-bv')] = n; i.value = n ? fmt(n) : ''; total();
    }); });
    if (kunci) return;
    var simpan = function (extra, pesan) {
      var btn = $('#b-save', box); btn.disabled = true;
      var p = { bulan: S.bulan, buku: self.buku, items: self.vals, pendapatan: self.pend };
      Object.keys(extra || {}).forEach(function (k) { p[k] = extra[k]; });
      return settingCall('budget.save', p, pesan || 'Budget disimpan').then(function () { btn.disabled = false; }, function () { btn.disabled = false; });
    };
    if ($('#b-auto', box)) $('#b-auto', box).addEventListener('click', function () {
      // opsional: isi otomatis dari perkiraan pendapatan; hasilnya tetap bisa diubah sebelum disimpan
      if (!self.pend) { info('Isi perkiraan pendapatan dulu untuk membagi 40:30:20:10.'); pend.focus(); return; }
      var induk = C.indukRencana(db(), self.buku);
      if (!induk.length) { info('Belum ada kategori induk dengan pos budget. Atur pos di tiap kategori dulu.'); return; }
      var rc = (S.boot && S.boot.rencana && S.boot.rencana[self.buku]) || {};
      var h; try { h = C.bagiRencana(induk, self.pend, rc.rasio || ''); } catch (e) { h = C.bagiRencana(induk, self.pend, ''); }
      Object.keys(h.items).forEach(function (k) {
        if (!(k in self.vals)) return;
        self.vals[k] = h.items[k];
        var inp = $('[data-bv="' + k + '"]', box); if (inp) inp.value = h.items[k] ? fmt(h.items[k]) : '';
      });
      total();
      toast('Terbagi ' + String(h.rasio).replace(/,/g, ':') + '. Cek lalu simpan.');
    });
    $('#b-reset', box).addEventListener('click', function () {
      if (!confirm('Reset budget & pendapatan ' + monthName(S.bulan) + ' ke nol? Bulan lain tidak berubah.')) return;
      Object.keys(self.vals).forEach(function (k) { self.vals[k] = 0; });
      self.pend = 0;
      simpan({ reset: true }, 'Budget ' + bln + ' direset').then(function () { self.render(el); });
    });
    $('#b-save', box).addEventListener('click', function () { simpan(); });
  },
  update: function (el) { if (this.waiting) this.render(el); }
};
function openBudgetSheet() {
  openSheet('Budget bulanan', function (sh) { BudgetEdit.render(sh.el); });
}
