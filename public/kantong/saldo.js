/* Kantong — Saldo khusus (Pendidikan, Kesehatan, Fashion, Dana darurat, ...): daftar, topup bulanan, rincian, pengaturan.
   Aturan hitungnya ada di shared/core.js (bagian "saldo khusus"): topup = pengeluaran, belanja dari saldo tidak dijumlah lagi.
   Skrip biasa (bukan modul): nama top-level dipakai bersama file js/ lain. Urutan muat ada di tiap index.html halaman. */
'use strict';

var SALDO_CONTOH = [['Pendidikan', 'kebutuhan'], ['Kesehatan', 'kebutuhan'], ['Fashion', 'kebutuhan'], ['Dana darurat', 'tabungan']];

function saldoKhususList(bukuSel) {
  return db().Kantong.filter(function (k) { return C.isSaldoKhusus(k) && C.bool(k.aktif) && (!bukuSel || bukuSel === 'all' || k.buku === bukuSel); });
}
function saldoStatus(k) {
  var m = S.months[thisMonth()];
  return C.statusSaldo(k, ((S.boot && S.boot.saldo) || {})[k.id], m ? m.transaksi : []);
}
function bukuBersama() { return db().Buku.filter(function (b) { return b.tipe === 'Bersama' && canWrite(b.id); })[0] || null; }
// saldo yang belum di-topup bulan ini & belum penuh. Menunggu data bulan ini supaya tidak salah mengingatkan.
function saldoPerluTopup() {
  if (!S.months[thisMonth()]) return [];
  return saldoKhususList().filter(function (k) { return canWrite(k.buku) && saldoStatus(k).perlu; });
}

// ---------- pengingat topup (di atas form Catat) ----------
function renderTopupIngat(root) {
  if (!root) return;
  var ks = saldoPerluTopup();
  if (!ks.length) { root.innerHTML = ''; return; }
  var total = ks.reduce(function (s, k) { return s + saldoStatus(k).saran; }, 0);
  root.innerHTML = '<section class="section"><div class="card sk-ingat"><div class="main"><h2>Topup saldo ' + BULAN[new Date().getMonth()] + '</h2>' +
    '<p>' + ks.length + ' saldo belum diisi, total <b class="num">' + rp(total) + '</b></p></div>' +
    '<button type="button" class="btn small" data-sk-topup>Topup</button></div></section>';
  $('[data-sk-topup]', root).addEventListener('click', function () { openTopupSheet(); });
}

// ---------- daftar saldo ----------
function saldoMeter(st) {
  if (!st.batas) return '';
  var pct = Math.max(0, Math.min(1, st.saldo / st.batas)) * 100;
  return '<span class="meter" role="img" aria-label="Terisi ' + Math.floor(pct) + ' persen"><i style="width:' + pct.toFixed(1) + '%"></i></span>';
}
function saldoKet(st) {
  if (st.saldo < 0) return 'Minus, ditutup topup berikutnya';
  if (st.penuh) return 'Penuh, tidak perlu topup';
  if (st.sudah) return 'Bulan ini sudah topup ' + rp(st.sudah);
  if (st.topup) return 'Topup ' + rp(st.topup) + ' per bulan';
  return 'Topup bulanan belum diatur';
}
function renderSaldoKhusus(root, bukuSel) {
  if (!root) return;
  var ks = saldoKhususList(bukuSel), bb = bukuBersama();
  var bisa = bb && (!bukuSel || bukuSel === 'all' || bukuSel === bb.id);
  if (!ks.length && !bisa) { root.innerHTML = ''; return; }
  root.innerHTML = '<section class="section"><div class="section-h"><h2>Saldo khusus</h2>' +
    (ks.length && bisa ? '<button type="button" class="aside lnk" data-sk-add>' + ICON.plus + 'Tambah</button>' : '') + '</div>' +
    (ks.length ? '<div class="list">' + ks.map(function (k) {
      var st = saldoStatus(k), kat = kategoriOf(k.saldo_kategori);
      return '<button type="button" class="cat" data-sk="' + esc(k.id) + '" style="--c:' + (kat ? kat.warna : 'var(--accent)') + '"><span class="cat-top"><span class="dot"></span><span class="name">' + esc(k.nama) + '</span>' +
        '<span class="val num' + (st.saldo < 0 ? ' sk-min' : '') + '">' + rp(st.saldo) + '</span></span>' + saldoMeter(st) +
        '<span class="cat-sub"><span>' + saldoKet(st) + '</span>' + (st.batas ? '<span class="num">batas ' + compact(st.batas) + '</span>' : '') + '</span></button>';
    }).join('') + '</div>'
      : '<div class="card sk-kosong"><p>Pisahkan uang untuk pendidikan, kesehatan, fashion, atau dana darurat. Diisi tiap bulan sampai batas yang kamu tentukan.</p>' +
        '<button type="button" class="btn ghost" data-sk-add>Siapkan saldo khusus</button></div>') + '</section>';
  $$('[data-sk-add]', root).forEach(function (b) { b.addEventListener('click', function () { openSaldoAtur(null); }); });
  $$('[data-sk]', root).forEach(function (b) { b.addEventListener('click', function () { openSaldoSheet(b.getAttribute('data-sk')); }); });
}

// ---------- rincian satu saldo ----------
function openSaldoSheet(id) {
  var k = C.byId(db().Kantong)[id]; if (!k) return;
  openSheet(k.nama, function (sh) {
    var st = saldoStatus(k), kat = kategoriOf(k.saldo_kategori), bisa = canWrite(k.buku), list = [];
    Object.keys(S.months).sort().reverse().forEach(function (b) {
      (S.months[b].transaksi || []).forEach(function (t) { if (t.kantong === id || t.kantong_tujuan === id) list.push(t); });
    });
    var tampil = list.sort(function (a, b) { return (b.tanggal + String(b.dibuat || '9')).localeCompare(a.tanggal + String(a.dibuat || '9')); }).slice(0, 30);
    sh.el.innerHTML = '<div style="--c:' + (kat ? kat.warna : 'var(--accent)') + '"><div class="reim-sum"><div class="num big' + (st.saldo < 0 ? ' sk-min' : '') + '">' + rp(st.saldo) + '</div></div>' +
      (st.batas ? '<div class="sk-meter">' + saldoMeter(st) + '<div class="budget-foot"><span>' + (st.penuh ? 'Sudah penuh' : 'Kurang ' + rp(st.ruang)) + '</span><span>Batas ' + rp(st.batas) + '</span></div></div>' : '') + '</div>' +
      '<div class="list sk-rinci"><div class="wallet"><span class="main">Topup bulan ini</span><span class="amt num">' + rp(st.sudah) + '</span></div>' +
      '<div class="wallet"><span class="main">Dipakai bulan ini</span><span class="amt num">' + rp(st.pakai) + '</span></div></div>' +
      (bisa ? '<div class="row2 sk-aksi"><button type="button" class="btn" id="sk-belanja">Catat belanja</button><button type="button" class="btn ghost" id="sk-topup">Topup</button></div>' : '') +
      '<div class="section-h sk-h"><h2>Riwayat</h2>' + (bisa ? '<button type="button" class="aside lnk" id="sk-atur">Atur saldo</button>' : '') + '</div>' +
      '<div class="list">' + (tampil.length ? tampil.map(function (t) { return txRow(t, k.buku); }).join('') : '<div class="empty">Belum ada catatan di saldo ini.</div>') + '</div>';
    bindTxRows(sh.el);
    if (!bisa) return;
    function form(judul, isi) {
      sh.close();
      openSheet(judul, function (s2) { txForm(s2.el, isi, { allowAdd: true, onDone: function () { s2.close(); } }); });
    }
    $('#sk-belanja', sh.el).addEventListener('click', function () {
      form('Belanja dari ' + k.nama, { tipe: 'Pengeluaran', buku: k.buku, kategori: k.saldo_kategori, kantong: k.id, walManual: true });
    });
    $('#sk-topup', sh.el).addEventListener('click', function () {
      if (st.perlu) { sh.close(); openTopupSheet(k.id); return; }
      form('Topup ' + k.nama, { tipe: 'Transfer', buku: k.buku, kantong: defaultKantong(k.buku), kantong_tujuan: k.id, keterangan: 'Topup ' + k.nama });
    });
    $('#sk-atur', sh.el).addEventListener('click', function () { sh.close(); openSaldoAtur(k); });
  });
}

// ---------- konfirmasi topup bulanan ----------
function openTopupSheet(hanya) {
  var ks = saldoPerluTopup().filter(function (k) { return !hanya || k.id === hanya; });
  if (!ks.length) { toast('Semua saldo sudah diisi bulan ini'); return; }
  var buku = ks[0].buku;
  ks = ks.filter(function (k) { return k.buku === buku; });
  var sumber = db().Kantong.filter(function (k) { return k.buku === buku && C.bool(k.aktif) && !C.isSaldoKhusus(k) && k.jenis !== 'Kredit'; });
  if (!sumber.length) { toast('Dompet ' + bukuById(buku).nama + ' belum punya kantong untuk sumber topup', true); return; }
  var last = S.prefs.topupDari;
  var f = { dari: sumber.some(function (k) { return k.id === last; }) ? last : sumber[0].id, tanggal: todayISO(),
    isi: ks.map(function (k) { return { k: k, st: saldoStatus(k), on: true, nominal: saldoStatus(k).saran }; }) };
  openSheet('Topup ' + monthName(thisMonth()), function (sh) {
    sh.el.innerHTML = '<div class="list">' + f.isi.map(function (x, i) {
      return '<div class="sk-row"><label class="sk-cek"><input type="checkbox" data-ti="' + i + '" checked><span class="main"><span class="t1">' + esc(x.k.nama) + '</span>' +
        '<span class="t2 num">' + rp(x.st.saldo) + (x.st.batas ? ' dari ' + rp(x.st.batas) : '') + '</span></span></label>' +
        '<span class="sk-nom"><span aria-hidden="true">Rp</span><input class="input num" data-tn="' + i + '" inputmode="numeric" autocomplete="off" aria-label="Nominal topup ' + esc(x.k.nama) + '" value="' + fmt(x.nominal) + '"></span></div>';
    }).join('') + '</div>' +
      '<div class="field"><span class="lbl">Uang diambil dari</span><div class="chips wrap" role="group">' + sumber.map(function (k) {
        return '<button type="button" class="chip" data-td="' + esc(k.id) + '" aria-pressed="' + (f.dari === k.id) + '" style="--c:' + bukuColor(k.buku) + '"><span class="dot" style="background:' + bukuColor(k.buku) + '"></span>' + esc(k.nama) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="field"><label for="tp-tgl">Tanggal transfer</label><input id="tp-tgl" class="input" type="date" min="' + thisMonth() + '-01" max="' + todayISO() + '" value="' + f.tanggal + '"></div>' +
      '<p class="hint">Dihitung sebagai pengeluaran bulan ini di kategori masing-masing. Pindahkan uangnya di aplikasi bank, app hanya mencatat.</p>' +
      '<div class="err" id="tp-err" role="alert"></div><button type="button" class="btn" id="tp-save"></button>';
    function pilih() { return f.isi.filter(function (x) { return x.on && x.nominal > 0; }); }
    function hitung() {
      var t = pilih().reduce(function (s, x) { return s + x.nominal; }, 0), b = $('#tp-save', sh.el);
      b.textContent = t ? 'Catat topup ' + rp(t) : 'Pilih saldo dulu'; b.disabled = !t;
    }
    $$('[data-ti]', sh.el).forEach(function (c) { c.addEventListener('change', function () { f.isi[+c.getAttribute('data-ti')].on = c.checked; hitung(); }); });
    $$('[data-tn]', sh.el).forEach(function (i) { i.addEventListener('input', function () {
      var n = parseNum(i.value); i.value = n ? fmt(n) : ''; f.isi[+i.getAttribute('data-tn')].nominal = n; $('#tp-err', sh.el).textContent = ''; hitung();
    }); });
    $$('[data-td]', sh.el).forEach(function (b) { b.addEventListener('click', function () {
      f.dari = b.getAttribute('data-td'); $$('[data-td]', sh.el).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    }); });
    $('#tp-tgl', sh.el).addEventListener('change', function (e) { f.tanggal = e.target.value || todayISO(); });
    $('#tp-save', sh.el).addEventListener('click', function () {
      var err = $('#tp-err', sh.el), isi = pilih();
      var lewat = isi.filter(function (x) { return x.nominal > x.st.ruang; })[0];
      if (lewat) { err.textContent = lewat.k.nama + ' melewati batas. Maksimal ' + rp(lewat.st.ruang) + '.'; return; }
      if (f.tanggal.slice(0, 7) !== thisMonth() || f.tanggal > todayISO()) { err.textContent = 'Pilih tanggal di bulan ini, paling lambat hari ini'; return; }
      S.prefs.topupDari = f.dari;
      enqueue('kantong.topup', { tanggal: f.tanggal, dari: f.dari, items: isi.map(function (x) { return { id: x.k.id, nominal: x.nominal }; }) });
      toast('Topup tercatat'); sh.close(); refresh();
    });
    hitung();
  });
}

// ---------- pengaturan satu saldo (baru / ubah) ----------
function openSaldoAtur(k) {
  var b = k ? bukuById(k.buku) : bukuBersama();
  if (!b) { toast('Saldo khusus butuh dompet bersama', true); return; }
  var terpakai = {}; saldoKhususList(b.id).forEach(function (x) { if (!k || x.id !== k.id) terpakai[x.saldo_kategori] = 1; });
  var kats = db().Kategori.filter(function (x) {
    return x.tipe === 'Pengeluaran' && !x.induk && !C.isSistem(x) && C.bool(x.aktif) && C.bool(x.hitung) && C.scopeOf(x).indexOf(b.id) >= 0 && !terpakai[x.id];
  }).sort(function (x, y) { return x.urutan - y.urutan; });
  // kategori yang disarankan di depan; yang belum ada di buku ini dibuat saat disimpan (id sementara '+nama')
  var depan = [];
  SALDO_CONTOH.forEach(function (c) {
    var sama = function (x) { return C.normNama(x.nama) === C.normNama(c[0]); };
    var ada = kats.filter(sama)[0];
    if (ada) depan.push(ada);
    else if (!db().Kategori.some(function (x) { return sama(x) && x.tipe === 'Pengeluaran' && !x.induk && C.scopeOf(x).indexOf(b.id) >= 0; })) depan.push({ id: '+' + c[0], nama: c[0], pos: c[1], warna: '#93C5FD' });
  });
  var pilihan = depan.concat(kats.filter(function (x) { return depan.indexOf(x) < 0; }));
  var biasa = db().Kantong.filter(function (x) { return x.buku === b.id && C.bool(x.aktif) && !C.isSaldoKhusus(x) && x.jenis !== 'Kredit'; });
  var f = { kat: k ? k.saldo_kategori : (pilihan[0] || {}).id || '', rek: k ? k.id : '', nama: k ? k.nama : '', namaAuto: !k,
    topup: k ? C.num(k.topup) : 0, batas: k ? C.num(k.batas) : 0, saldo: k ? (S.boot.saldo || {})[k.id] || 0 : 0, saldoUbah: false };
  var katDari = function (id) { return pilihan.filter(function (x) { return x.id === id; })[0] || kategoriOf(id); };
  function namaOtomatis() { var x = katDari(f.kat); return x ? (/^dana /i.test(x.nama) ? x.nama : 'Saldo ' + x.nama) : ''; }
  if (f.namaAuto) f.nama = namaOtomatis();
  openSheet(k ? 'Atur ' + k.nama : 'Saldo khusus baru', function (sh) {
    function rupiah(id, label, nilai, ket) {
      return '<div class="field"><label for="' + id + '">' + label + '</label><input id="' + id + '" class="input num" inputmode="numeric" autocomplete="off" placeholder="0" value="' + (nilai ? fmt(nilai) : '') + '">' + (ket ? '<p class="hint">' + ket + '</p>' : '') + '</div>';
    }
    function draw() {
      sh.el.innerHTML =
        '<div class="field"><label for="sa-kat">Untuk kategori</label><select id="sa-kat" class="input">' + pilihan.map(function (x) {
          return '<option value="' + esc(x.id) + '"' + (f.kat === x.id ? ' selected' : '') + '>' + esc(x.nama) + (x.id.charAt(0) === '+' ? ' (kategori baru)' : '') + '</option>';
        }).join('') + '</select></div>' +
        (k ? '' : '<div class="field"><span class="lbl">Rekening</span><div class="chips wrap" role="group"><button type="button" class="chip" data-rek="" aria-pressed="' + !f.rek + '">Rekening baru</button>' + biasa.map(function (x) {
          return '<button type="button" class="chip" data-rek="' + esc(x.id) + '" aria-pressed="' + (f.rek === x.id) + '">' + esc(x.nama) + '</button>';
        }).join('') + '</div></div>') +
        '<div class="field"><label for="sa-nama">Nama saldo</label><input id="sa-nama" class="input" maxlength="40" autocomplete="off" value="' + esc(f.nama) + '"></div>' +
        '<div class="row2">' + rupiah('sa-topup', 'Topup per bulan', f.topup) + rupiah('sa-batas', 'Batas saldo', f.batas) + '</div>' +
        '<p class="hint">Kalau saldo sudah mencapai batas, pengingat topup berhenti dan aktif lagi setelah terpakai. Kosongkan batas kalau tidak perlu.</p>' +
        rupiah('sa-saldo', 'Saldo saat ini', Math.max(0, f.saldo), f.saldo < 0 ? 'Sekarang minus ' + rp(-f.saldo) + '. Biarkan kosong kalau tidak mau diubah.' : 'Isi sesuai angka di rekeningnya. Tidak dihitung sebagai topup.') +
        '<div class="err" id="sa-err" role="alert"></div><button type="button" class="btn" id="sa-save">Simpan saldo</button>' +
        (k ? '<button type="button" class="btn danger" id="sa-lepas">Jadikan kantong biasa</button>' : '');
      $('#sa-kat', sh.el).addEventListener('change', function (e) {
        f.kat = e.target.value; if (f.namaAuto && !f.rek) { f.nama = namaOtomatis(); $('#sa-nama', sh.el).value = f.nama; }
      });
      $('#sa-nama', sh.el).addEventListener('input', function (e) { f.nama = e.target.value; f.namaAuto = false; });
      [['sa-topup', 'topup'], ['sa-batas', 'batas'], ['sa-saldo', 'saldo']].forEach(function (x) {
        var i = $('#' + x[0], sh.el);
        i.addEventListener('input', function () { var n = parseNum(i.value); i.value = n ? fmt(n) : ''; f[x[1]] = n; if (x[1] === 'saldo') f.saldoUbah = true; });
      });
      $$('[data-rek]', sh.el).forEach(function (r) { r.addEventListener('click', function () {
        f.rek = r.getAttribute('data-rek'); var kr = C.byId(db().Kantong)[f.rek];
        f.namaAuto = !kr; f.nama = kr ? kr.nama : namaOtomatis(); f.saldo = kr ? (S.boot.saldo || {})[kr.id] || 0 : 0; f.saldoUbah = false; draw();
      }); });
      $('#sa-save', sh.el).addEventListener('click', simpan);
      var l = $('#sa-lepas', sh.el);
      if (l) l.addEventListener('click', function () {
        if (!confirm('Jadikan ' + k.nama + ' kantong biasa? Saldo dan catatan lama tetap ada, pengingat topup berhenti.')) return;
        l.disabled = true;
        settingCall('kantong.save', { id: k.id, nama: k.nama, saldo_kategori: '' }, 'Jadi kantong biasa').then(function () { sh.close(); refresh(); }, function (e) { l.disabled = false; $('#sa-err', sh.el).textContent = e.message; });
      });
    }
    function simpan() {
      var err = $('#sa-err', sh.el), btn = $('#sa-save', sh.el), x = katDari(f.kat);
      if (!x) { err.textContent = 'Pilih kategori'; return; }
      if (!f.nama.trim()) { err.textContent = 'Isi nama saldo'; return; }
      if (!f.topup) { err.textContent = 'Isi topup per bulan'; return; }
      err.textContent = ''; btn.disabled = true;
      var baru = f.kat.charAt(0) === '+';
      (baru ? rpc('kategori.save', { nama: x.nama, tipe: 'Pengeluaran', buku: b.id, warna: x.warna, pos: x.pos }).then(function (d) {
        // kalau langkah berikutnya gagal, coba lagi memakai kategori yang sudah dibuat
        x.id = d.kategori.id; f.kat = x.id; return x.id;
      }) : Promise.resolve(f.kat)).then(function (katId) {
        var p = { nama: f.nama, saldo_kategori: katId, topup: f.topup, batas: f.batas };
        if (f.rek) p.id = f.rek; else { p.buku = b.id; p.jenis = 'Debit'; p.saldo_sekarang = f.saldo; }
        if (f.rek && f.saldoUbah) p.saldo_sekarang = f.saldo;
        return settingCall('kantong.save', p, 'Saldo disimpan');
      }).then(function () { sh.close(); refresh(); }, function (e) {
        btn.disabled = false; err.textContent = e.offline ? 'Perlu koneksi internet untuk menyimpan' : e.message;
      });
    }
    draw();
  });
}
