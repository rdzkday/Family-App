/* Kantong Mini (/kantong/mini/): dompet acara sekali pakai atau proyek jangka panjang, bisa dengan orang luar.
   Aturan & perhitungan di core.js (kmAksi, KM.*). Halaman ini hanya tampilan + form. Perlu online. */
'use strict';

var KM = { list: null, err: '', detail: {}, tab: 'transaksi', muat: false };
var KM_TIPE_NAMA = { topup: 'Topup', keluar: 'Pengeluaran', kembali: 'Pengembalian', settle: 'Settle' };
var KM_STATUS_NAMA = { berjalan: 'Berjalan', hitung: 'Dihitung', selesai: 'Selesai' };

function kmMuatList() {
  KM.muat = true;
  return rpc('km.list', {}).then(function (d) { KM.list = d.kantong_mini; KM.err = ''; }, function (e) { KM.err = tbErr(e); })
    .then(function () { KM.muat = false; if (view === KmView) KmView.render($('#view')); });
}
function kmMuatDetail(id) {
  return rpc('km.get', { id: id }).then(function (v) { KM.detail[id] = v; KM.err = ''; }, function (e) { KM.err = tbErr(e); })
    .then(function () { if (view === KmView) KmView.render($('#view')); });
}
function kmSetView(v) { KM.detail[v.km.id] = v; KM.list = null; if (view === KmView) KmView.render($('#view')); if (KM.onUbah) KM.onUbah(v); }   // onUbah: kartu Beranda
function kmNama(v, id) {
  if (id === C.KM.KAS) return 'Kas ' + v.km.nama;
  var m = v.member.filter(function (x) { return x.id === id; })[0]; return m ? m.nama : '?';
}
function kmSaya(v) { var m = v.member.filter(function (x) { return x.user_id === me().id; })[0]; return m ? m.id : ''; }

var KmView = {
  render: function (el) {
    if (!el) return;
    this.aktif = tbAktif('kantong_mini');
    if (!this.aktif) return tbMati(el, 'Kantong Mini');
    // dari kartu Beranda: /kantong/mini/?km=<id> langsung membuka detailnya (sekali)
    var dariBeranda = /[?&]km=([^&]+)/.exec(location.search);
    if (dariBeranda && !KM.bukaAwal) { KM.bukaAwal = true; history.replaceState(null, '', location.pathname); KM.tab = 'transaksi'; S.sub = { km: decodeURIComponent(dariBeranda[1]) }; }   // tanpa pushState: tombol back HP kembali ke Beranda
    if (S.sub && S.sub.km) return this.detail(el, S.sub.km);
    if (!KM.list && !KM.muat && !KM.err) kmMuatList();
    var head = tbHead('Kantong Mini', 'Dompet acara & proyek, bisa rame-rame');
    if (!KM.list) { el.innerHTML = head + (KM.err ? '<div class="card"><p class="err" style="margin:0">' + esc(KM.err) + '</p><button class="btn ghost" id="km-ulang" style="margin-top:12px">Coba lagi</button></div>' : skeleton(3)); var u = $('#km-ulang', el); if (u) u.onclick = function () { KM.err = ''; kmMuatList(); }; return; }
    var jalan = KM.list.filter(function (k) { return k.status !== 'selesai'; }), arsip = KM.list.filter(function (k) { return k.status === 'selesai'; });
    var kartu = function (k) {
      var pct = k.budget ? Math.min(1, k.keluar / k.budget) : 0;
      return '<button class="wallet km-card" data-km="' + esc(k.id) + '"><span class="main"><span class="t1" style="display:block">' + esc(k.nama) + '</span>' +
        '<span class="t2">' + (k.jenis === 'panjang' ? 'Jangka panjang' : (k.mulai ? tbTanggal(k.mulai) + (k.sampai ? ' – ' + tbTanggal(k.sampai) : '') : 'Sekali pakai')) +
        ' · ' + k.member + ' orang' + (k.status === 'hitung' ? ' · <b>Dihitung</b>' : '') + (!k.lunas && k.status !== 'berjalan' ? ' · belum lunas' : '') + '</span>' +
        (k.budget ? '<span class="meter' + (k.keluar > k.budget ? ' over' : '') + '" style="margin-top:8px"><i style="width:' + (pct * 100).toFixed(1) + '%"></i></span>' : '') + '</span>' +
        '<span class="amt num">' + rp(k.saldo) + '<small class="faint" style="display:block;font-size:11px;font-weight:500">saldo</small></span></button>';
    };
    el.innerHTML = head +
      '<button class="btn" id="km-baru">' + ICON.plus.replace('<svg', '<svg width="18" height="18" style="vertical-align:-4px;margin-right:6px"') + 'Buat Kantong Mini</button>' +
      '<section class="section"><div class="section-h"><h2>Berjalan</h2></div><div class="list">' +
      (jalan.length ? jalan.map(kartu).join('') : '<div class="empty">Belum ada. Buat untuk liburan, acara, atau proyek bangun rumah.</div>') + '</div></section>' +
      (arsip.length ? '<section class="section"><div class="section-h"><h2>Arsip</h2></div><div class="list">' + arsip.map(kartu).join('') + '</div></section>' : '') +
      '<p class="faint" style="font-size:12px;margin-top:20px">Topup dari dompet tidak dihitung sebagai pengeluaran dan tidak memakai budget bulanan. Saldo Kantong Mini tidak masuk total aset Brangkas.</p>';
    $('#km-baru', el).onclick = function () { kmFormSheet(null); };
    $$('[data-km]', el).forEach(function (b) { b.onclick = function () { KM.tab = 'transaksi'; goSub({ km: b.getAttribute('data-km') }); }; });
  },
  update: function (el) { if (tbAktif('kantong_mini') !== this.aktif) this.render(el); },   // sinkron dompet lain tidak mengubah tampilan
  detail: function (el, id) {
    var v = KM.detail[id];
    var back = 'href="#" data-kmback aria-label="Kembali ke daftar Kantong Mini"';
    if (!v) {
      el.innerHTML = tbHead('Kantong Mini', '', '', back) + (KM.err ? '<p class="err">' + esc(KM.err) + '</p>' : skeleton(4));
      if (!KM.err) kmMuatDetail(id);
      kmBindBack(el); return;
    }
    var h = v.hitung, km = v.km, saya = kmSaya(v), milik = v.milikku;
    var bolehInput = !!saya && km.status === 'berjalan', arsip = km.status === 'selesai';
    var pct = h.budget ? Math.min(1, h.keluar / h.budget) : 0;
    var aksi = milik && !arsip ? '<button class="iconbtn" id="km-ubah" aria-label="Ubah Kantong Mini">' + ICON.gear + '</button>' : '';
    el.innerHTML = tbHead(esc(km.nama), (km.jenis === 'panjang' ? 'Jangka panjang' : 'Sekali pakai') + ' · ' + KM_STATUS_NAMA[km.status], aksi, back) +
      '<div class="hero"><div class="budget-head"><span class="muted">Saldo Kantong Mini</span><span class="big num">' + rp(h.saldo) + '</span></div>' +
      (h.budget ? '<div class="meter' + (h.keluar > h.budget ? ' over' : '') + '"><i style="width:' + (pct * 100).toFixed(1) + '%"></i></div>' +
        '<div class="budget-foot"><span>Terpakai ' + rp(h.keluar) + '</span><span>Budget ' + rp(h.budget) + '</span></div>'
        : '<div class="budget-foot"><span>Total pengeluaran ' + rp(h.keluar) + '</span><span>' + v.member.length + ' orang</span></div>') + '</div>' +
      (bolehInput ? '<div class="km-aksi"><button class="btn" data-kmtx="keluar">Pengeluaran</button><button class="btn ghost" data-kmtx="topup">Topup</button></div>' : '') +
      (!saya ? '<div class="readonly-note">' + ICON.lock + '<span>Kamu bukan member, hanya bisa melihat.</span></div>' : '') +
      (km.status === 'hitung' ? '<div class="readonly-note">' + ICON.lock + '<span>Sedang dihitung: topup & pengeluaran dikunci. Selesaikan settle-up di tab Per orang.</span></div>' : '') +
      '<div style="margin-top:16px">' + segHtml('data-kmtab', [['transaksi', 'Transaksi'], ['orang', 'Per orang'], ['budget', 'Budget']], KM.tab) + '</div>' +
      '<div id="km-isi"></div>' +
      '<section class="section"><div class="list">' +
        '<button class="wallet" id="km-wa"><span class="main"><span class="t1">Bagikan ringkasan (WA)</span><span class="t2">Teks siap kirim, termasuk settle-up</span></span>' + ICON.right.replace('<svg', '<svg width="18" height="18"') + '</button>' +
        '<button class="wallet" id="km-csv"><span class="main"><span class="t1">Unduh CSV</span><span class="t2">Daftar pengeluaran + tabel settle-up</span></span>' + ICON.right.replace('<svg', '<svg width="18" height="18"') + '</button>' +
        (milik ? kmTombolStatus(km) : '') +
      '</div></section>';
    this.isi($('#km-isi', el), v, saya);
    kmBindBack(el);
    $$('[data-kmtab]', el).forEach(function (b) { b.onclick = function () { KM.tab = b.getAttribute('data-kmtab'); KmView.detail(el, id); }; });
    $$('[data-kmtx]', el).forEach(function (b) { b.onclick = function () { kmTxSheet(v, { tipe: b.getAttribute('data-kmtx') }); }; });
    var ub = $('#km-ubah', el); if (ub) ub.onclick = function () { kmFormSheet(v); };
    $('#km-wa', el).onclick = function () { tbBagikanTeks(C.KM.teksWa(v, rp)); };
    $('#km-csv', el).onclick = function () { tbUnduh('kantong-mini-' + C.slug(km.nama) + '.csv', C.KM.csv(v)); };
    $$('[data-kmstatus]', el).forEach(function (b) { b.onclick = function () { kmUbahStatus(v, b.getAttribute('data-kmstatus'), b); }; });
    var hp = $('#km-hapus', el); if (hp) hp.onclick = function () {
      if (!confirm('Hapus Kantong Mini "' + km.nama + '"?')) return;
      tbCall('km.hapus', { id: km.id }, hp).then(function () { delete KM.detail[km.id]; KM.list = null; backSub(); }, function (e) { toast(tbErr(e), true); });
    };
  },
  isi: function (box, v, saya) {
    var h = v.hitung, pos = C.byId(v.tahap);
    if (KM.tab === 'transaksi') {
      var txs = v.transaksi.slice().reverse();
      box.innerHTML = '<div class="list" style="margin-top:12px">' + (txs.length ? txs.map(function (t) {
        var masuk = t.tipe === 'topup', ket = t.keterangan || KM_TIPE_NAMA[t.tipe];
        var meta = t.tipe === 'keluar' ? (t.dibayar ? 'ditalangi ' + kmNama(v, t.dibayar) : 'dari saldo') + (pos[t.kategori] ? ' · ' + pos[t.kategori].nama : '') + (pos[t.tahap] ? ' · ' + pos[t.tahap].nama : '')
          : t.tipe === 'settle' ? kmNama(v, t.member) + ' → ' + kmNama(v, t.ke) + ' · lunas'
          : kmNama(v, t.member) + (t.dompet_kantong ? ' · dompet' : '');
        return '<button class="tx" data-kmt="' + esc(t.id) + '"><span class="ic' + (t.tipe === 'keluar' ? '' : ' tf') + '" style="--c:' + (t.tipe === 'keluar' ? '#FFC2B0' : '#C7D3FF') + '" aria-hidden="true">' + (t.tipe === 'keluar' ? '' : ICON.swap) + '</span>' +
          '<span class="main"><span class="t1 sr">' + esc(ket) + '</span><span class="t2">' + shortDate(t.tanggal) + ' · ' + esc(meta) + '</span></span>' +
          '<span class="amt num ' + (masuk ? 'in' : t.tipe === 'settle' ? 'tf' : '') + '">' + (masuk ? '+' : t.tipe === 'settle' ? '' : '−') + fmt(t.nominal) + '</span></button>';
      }).join('') : '<div class="empty">Belum ada transaksi. Mulai dengan topup.</div>') + '</div>';
      $$('[data-kmt]', box).forEach(function (b) { b.onclick = function () { var t = v.transaksi.filter(function (x) { return x.id === b.getAttribute('data-kmt'); })[0]; kmTxDetail(v, t); }; });
    } else if (KM.tab === 'orang') {
      var rencana = h.rencana;
      box.innerHTML = '<div class="list" style="margin-top:12px">' + v.member.map(function (m) {
        var p = h.per[m.id];
        return '<div class="wallet"><span class="main"><span class="t1">' + esc(m.nama) + (m.user_id ? '' : ' <span class="tag">orang luar</span>') + '</span>' +
          '<span class="t2">Setor ' + rp(p.masuk - p.kembali) + ' · Pakai ' + rp(p.pakai) + '</span></span>' +
          '<span class="amt num' + (p.net < 0 ? ' neg' : p.net > 0 ? ' in' : '') + '">' + (p.net > 0 ? '+' : '') + rp(p.net) + '<small class="faint" style="display:block;font-size:11px;font-weight:500">' + (p.net > 0 ? 'terima' : p.net < 0 ? 'bayar' : 'pas') + '</small></span></div>';
      }).join('') + '</div>' +
      '<section class="section"><div class="section-h"><h2>Settle-up</h2><span class="aside">' + (rencana.length ? rencana.length + ' transfer' : 'lunas') + '</span></div>' +
      '<div class="list">' + (rencana.length ? rencana.map(function (r, i) {
        return '<div class="wallet"><span class="main"><span class="t1">' + esc(kmNama(v, r.dari)) + ' → ' + esc(kmNama(v, r.ke)) + '</span><span class="t2">' + (r.dari === C.KM.KAS ? 'Kembalikan sisa saldo' : 'Bayar langsung') + '</span></span>' +
          '<span class="amt num">' + rp(r.nominal) + '</span>' + (saya && v.km.status !== 'selesai' ? '<button class="chip" data-lunas="' + i + '" style="margin-left:8px">Tandai lunas</button>' : '') + '</div>';
      }).join('') : '<div class="empty">Semua sudah lunas.</div>') + '</div>' +
      '<p class="faint" style="font-size:12px">Jumlah transfer dibuat sesedikit mungkin. Selisih + = harus menerima, − = harus membayar.</p></section>';
      $$('[data-lunas]', box).forEach(function (b) { b.onclick = function () {
        var r = rencana[+b.getAttribute('data-lunas')];
        if (r.dari === C.KM.KAS) kmTxSheet(v, { tipe: 'kembali', member: r.ke, nominal: r.nominal });
        else kmTxSheet(v, { tipe: 'settle', member: r.dari, ke: r.ke, nominal: r.nominal });
      }; });
    } else {
      var tahap = h.pos.filter(function (p) { return p.jenis === 'tahap'; }), kat = h.pos.filter(function (p) { return p.jenis === 'kategori'; });
      var baris = function (p, sub) {
        var r = p.budget ? Math.min(1, p.terpakai / p.budget) : 0;
        return '<div class="wallet' + (sub ? ' kat-sub' : '') + '" style="display:block"><div class="budget-head"><span>' + esc(p.nama) + '</span><span class="num' + (p.budget && p.terpakai > p.budget ? ' over' : '') + '">' + rp(p.terpakai) + (p.budget ? ' <span class="faint">/ ' + compactRp(p.budget) + '</span>' : '') + '</span></div>' +
          (p.budget ? '<div class="meter' + (p.terpakai > p.budget ? ' over' : '') + '"><i style="width:' + (r * 100).toFixed(1) + '%"></i></div>' : '') + '</div>';
      };
      var html = v.km.mode_budget === 'tahap' ? tahap.map(function (t) {
        return baris(t) + kat.filter(function (k) { return k.induk === t.id; }).map(function (k) { return baris(k, true); }).join('');
      }).join('') + kat.filter(function (k) { return !k.induk; }).map(function (k) { return baris(k); }).join('') : kat.map(function (k) { return baris(k); }).join('');
      var tanpa = v.transaksi.filter(function (t) { return t.tipe === 'keluar' && !t.kategori && !t.tahap; }).reduce(function (s, t) { return s + t.nominal; }, 0);
      box.innerHTML = '<div class="list" style="margin-top:12px">' + (html || '<div class="empty">Belum ada ' + (v.km.mode_budget === 'tahap' ? 'tahap' : 'kategori') + '. Atur lewat ikon pengaturan.</div>') +
        (tanpa ? '<div class="wallet"><span class="main muted">Tanpa ' + (v.km.mode_budget === 'tahap' ? 'tahap/kategori' : 'kategori') + '</span><span class="num">' + rp(tanpa) + '</span></div>' : '') + '</div>' +
        '<div class="total-row"><span>Total budget</span><span class="num">' + rp(h.budget) + ' · sisa ' + rp(h.sisa_budget) + '</span></div>';
    }
  }
};
function kmTombolStatus(km) {
  var b = [];
  if (km.status === 'berjalan') b.push(['hitung', km.jenis === 'panjang' ? 'Kunci input sementara (hitung)' : 'Mulai hitung (settle-up)', 'Topup & pengeluaran dikunci']);
  if (km.status === 'hitung') { b.push(['berjalan', 'Kembali ke Berjalan', 'Buka lagi untuk mencatat']); if (km.jenis === 'sekali') b.push(['selesai', 'Selesai & arsipkan', 'Setelah semua lunas']); }
  if (km.status === 'selesai') b.push(['hitung', 'Buka arsip (kembali ke Dihitung)', '']);
  return b.map(function (x) {
    return '<button class="wallet" data-kmstatus="' + x[0] + '"><span class="main"><span class="t1">' + x[1] + '</span><span class="t2">' + x[2] + '</span></span>' + ICON.right.replace('<svg', '<svg width="18" height="18"') + '</button>';
  }).join('') + (km.status === 'berjalan' ? '<button class="wallet" id="km-hapus"><span class="main"><span class="t1" style="color:var(--danger,#F87171)">Hapus Kantong Mini</span><span class="t2">Hanya kalau belum ada transaksi</span></span></button>' : '');
}
function kmBindBack(el) { var b = $('[data-kmback]', el); if (b) b.onclick = function (e) { e.preventDefault(); backSub(); }; }
function kmUbahStatus(v, st, btn, paksa) {
  tbCall('km.status', { id: v.km.id, status: st, paksa: !!paksa }, btn).then(kmSetView, function (e) {
    if (e.message === 'BELUM_LUNAS') {
      if (confirm('Masih ada sisa saldo atau settle-up yang belum lunas. Tetap tutup & arsipkan?')) kmUbahStatus(v, st, btn, true);
      return;
    }
    toast(tbErr(e), true);
  });
}

// ---------- form buat / ubah Kantong Mini ----------
function kmFormSheet(v) {
  var km = v ? v.km : null, u = me();
  var f = {
    id: km ? km.id : uid(), nama: km ? km.nama : '', jenis: km ? km.jenis : 'sekali', mulai: km ? km.mulai : todayISO(), sampai: km ? km.sampai : '',
    mode_budget: km ? km.mode_budget : 'total', budget: km ? km.budget : 0, catatan: km ? km.catatan : '',
    users: (v ? v.member.filter(function (m) { return m.user_id && m.user_id !== u.id; }).map(function (m) { return m.user_id; }) : []),
    luar: v ? v.member.filter(function (m) { return !m.user_id; }).map(function (m) { return { id: m.id, nama: m.nama }; }) : [],
    pos: v ? v.tahap.map(function (t) { return { id: t.id, jenis: t.jenis, induk: t.induk, nama: t.nama, budget: t.budget }; }) : []
  };
  openSheet(km ? 'Ubah Kantong Mini' : 'Kantong Mini baru', function (sh) {
    function simpanInput() {
      var r = sh.el;
      f.nama = $('#kf-nama', r).value; f.mulai = $('#kf-mulai', r).value; f.sampai = $('#kf-sampai', r) ? $('#kf-sampai', r).value : '';
      f.budget = nilaiRp(r, 'kf-budget');
      f.pos.forEach(function (p, i) { var n = $('#kp-n' + i, r), b = $('#kp-b' + i, r), ind = $('#kp-i' + i, r); if (n) p.nama = n.value; if (b) p.budget = parseNum(b.value); if (ind) p.induk = ind.value; });
      f.luar.forEach(function (m, i) { var n = $('#kl-' + i, r); if (n) m.nama = n.value; });
    }
    function draw() {
      var lain = db().Users.filter(function (x) { return x.id !== u.id; });
      var tahap = f.pos.filter(function (p) { return p.jenis === 'tahap'; });
      sh.el.innerHTML = teksField('kf-nama', 'Nama', f.nama, 'mis. Liburan Bali, Bangun rumah') +
        '<div class="field"><span class="lbl">Jenis</span>' + segHtml('data-kfjenis', [['sekali', 'Sekali pakai'], ['panjang', 'Jangka panjang']], f.jenis) + '</div>' +
        '<div class="row2">' + teksField('kf-mulai', 'Mulai', f.mulai, '', 'date') + (f.jenis === 'sekali' ? teksField('kf-sampai', 'Selesai', f.sampai, '', 'date') : '<div></div>') + '</div>' +
        '<div class="field"><span class="lbl">Member (pemilik otomatis ikut)</span><div class="chips wrap">' +
          chipHtml('data-x', '', u.nama + ' (kamu)', true) + lain.map(function (x) { return chipHtml('data-kfuser', x.id, x.nama, f.users.indexOf(x.id) >= 0); }).join('') + '</div>' +
          '<p class="faint" style="font-size:12px;margin:6px 0 0">Pasangan tidak otomatis ikut. Member user app bisa mencatat; orang luar cukup nama (tanpa akun).</p></div>' +
        f.luar.map(function (m, i) { return '<div class="field" style="display:flex;gap:8px"><input id="kl-' + i + '" class="input" placeholder="Nama orang luar" value="' + esc(m.nama) + '"><button type="button" class="iconbtn" data-klhapus="' + i + '" aria-label="Hapus">' + ICON.x + '</button></div>'; }).join('') +
        '<button type="button" class="btn ghost" id="kf-luar">' + ICON.plus.replace('<svg', '<svg width="18" height="18" style="vertical-align:-4px;margin-right:6px"') + 'Orang luar</button>' +
        '<div class="field" style="margin-top:16px"><span class="lbl">Budget</span>' + segHtml('data-kfmode', [['total', 'Total + kategori'], ['tahap', 'Per tahap']], f.mode_budget) + '</div>' +
        (f.mode_budget === 'total' ? rpField('kf-budget', 'Budget total', f.budget) : '<p class="faint" style="font-size:12px">Budget total = jumlah budget semua tahap.</p>') +
        f.pos.map(function (p, i) {
          var isTahap = p.jenis === 'tahap';
          return '<div class="card km-pos' + (isTahap ? '' : ' kat') + '"><div style="display:flex;gap:8px;align-items:center"><span class="tag">' + (isTahap ? 'Tahap' : 'Kategori') + '</span>' +
            '<input id="kp-n' + i + '" class="input" placeholder="' + (isTahap ? 'mis. Pondasi' : 'mis. Hotel') + '" value="' + esc(p.nama) + '" style="flex:1">' +
            '<button type="button" class="iconbtn" data-kphapus="' + i + '" aria-label="Hapus">' + ICON.x + '</button></div>' +
            '<div style="display:flex;gap:8px;margin-top:8px"><input id="kp-b' + i + '" class="input num" inputmode="numeric" placeholder="Budget (opsional)" value="' + (p.budget ? fmt(p.budget) : '') + '" data-rp style="flex:1">' +
            (!isTahap && f.mode_budget === 'tahap' ? '<select id="kp-i' + i + '" class="input" style="flex:1"><option value="">Tanpa tahap</option>' + tahap.map(function (t) { return '<option value="' + esc(t.id) + '"' + (p.induk === t.id ? ' selected' : '') + '>' + esc(t.nama || 'Tahap') + '</option>'; }).join('') + '</select>' : '') + '</div></div>';
        }).join('') +
        '<div class="km-aksi">' + (f.mode_budget === 'tahap' ? '<button type="button" class="btn ghost" id="kf-tahap">' + ICON.plus.replace('<svg', '<svg width="18" height="18" style="vertical-align:-4px;margin-right:6px"') + 'Tahap</button>' : '') + '<button type="button" class="btn ghost" id="kf-kat">' + ICON.plus.replace('<svg', '<svg width="18" height="18" style="vertical-align:-4px;margin-right:6px"') + 'Kategori</button></div>' +
        '<div class="err" id="kf-err" role="alert"></div><button type="button" class="btn" id="kf-simpan">' + (km ? 'Simpan perubahan' : 'Buat Kantong Mini') + '</button>';
      bindRp(sh.el);
      $$('[data-kfjenis]', sh.el).forEach(function (b) { b.onclick = function () { simpanInput(); f.jenis = b.getAttribute('data-kfjenis'); draw(); }; });
      $$('[data-kfmode]', sh.el).forEach(function (b) { b.onclick = function () { simpanInput(); f.mode_budget = b.getAttribute('data-kfmode'); if (f.mode_budget === 'total') f.pos = f.pos.filter(function (p) { return p.jenis === 'kategori'; }); draw(); }; });
      $$('[data-kfuser]', sh.el).forEach(function (b) { b.onclick = function () { simpanInput(); var id = b.getAttribute('data-kfuser'), i = f.users.indexOf(id); if (i >= 0) f.users.splice(i, 1); else f.users.push(id); draw(); }; });
      $$('[data-klhapus]', sh.el).forEach(function (b) { b.onclick = function () { simpanInput(); f.luar.splice(+b.getAttribute('data-klhapus'), 1); draw(); }; });
      $$('[data-kphapus]', sh.el).forEach(function (b) { b.onclick = function () { simpanInput(); var p = f.pos.splice(+b.getAttribute('data-kphapus'), 1)[0]; if (p && p.jenis === 'tahap') f.pos.forEach(function (x) { if (x.induk === p.id) x.induk = ''; }); draw(); }; });
      $('#kf-luar', sh.el).onclick = function () { simpanInput(); f.luar.push({ id: '', nama: '' }); draw(); };
      var bt = $('#kf-tahap', sh.el); if (bt) bt.onclick = function () { simpanInput(); f.pos.push({ id: f.id + '-t' + uid().slice(0, 6), jenis: 'tahap', induk: '', nama: '', budget: 0 }); draw(); };
      $('#kf-kat', sh.el).onclick = function () { simpanInput(); f.pos.push({ id: f.id + '-k' + uid().slice(0, 6), jenis: 'kategori', induk: '', nama: '', budget: 0 }); draw(); };
      $('#kf-simpan', sh.el).onclick = function () {
        simpanInput();
        var err = $('#kf-err', sh.el);
        if (!f.nama.trim()) { err.textContent = 'Isi nama dulu.'; return; }
        var member = f.users.map(function (id) { return { user_id: id }; }).concat(f.luar.filter(function (m) { return m.nama.trim(); }).map(function (m) { return { id: m.id, nama: m.nama }; }));
        var pos = f.pos.filter(function (p) { return p.nama.trim(); });
        tbCall('km.save', { id: f.id, nama: f.nama, jenis: f.jenis, mulai: f.mulai, sampai: f.jenis === 'sekali' ? f.sampai : '', mode_budget: f.mode_budget,
          budget: f.mode_budget === 'total' ? f.budget : 0, catatan: f.catatan, member: member, tahap: pos }, this).then(function (nv) {
          sh.close(); kmSetView(nv); toast(km ? 'Disimpan' : 'Kantong Mini dibuat');
          if (!km) goSub({ km: nv.km.id });
        }, function (e) { err.textContent = tbErr(e); });
      };
    }
    draw();
  });
}

// ---------- form transaksi (topup / pengeluaran / kembali / settle) ----------
// Pilihan awal saat ganti cara bagi: semua member ikut (rata/porsi = 1 bagian, nominal = kosong untuk diisi).
function kmBagiSemua(ids, cara) { var o = {}; ids.forEach(function (id) { o[id] = cara === 'nominal' ? 0 : 1; }); return o; }
function kmTxSheet(v, init) {
  var saya = kmSaya(v), ids = v.member.map(function (m) { return m.id; });
  var ex = init && init.id ? init : null;
  var bagiLama = ex && ex.bagi ? JSON.parse(ex.bagi) : null;
  var f = {
    id: ex ? ex.id : uid(), tipe: (init && init.tipe) || 'keluar', nominal: (init && init.nominal) || 0, tanggal: ex ? ex.tanggal : todayISO(),
    keterangan: ex ? ex.keterangan : '', member: (init && init.member) || saya, ke: (init && init.ke) || '', dibayar: ex ? ex.dibayar : '',
    dompet: ex ? ex.dompet_kantong : '', tahap: ex ? ex.tahap : '', kategori: ex ? ex.kategori : '',
    cara: bagiLama ? bagiLama.cara : 'rata', ke_bagi: bagiLama ? bagiLama.ke : {}
  };
  if (f.cara === 'satu') f.cara = 'rata';   // tab '1 orang' dihapus: sama dengan Rata dengan satu orang dipilih
  if (!bagiLama || (f.cara === 'rata' && !Object.keys(f.ke_bagi).length)) ids.forEach(function (id) { f.ke_bagi[id] = 1; });
  var tahap = v.tahap.filter(function (t) { return t.jenis === 'tahap'; }), kat = v.tahap.filter(function (t) { return t.jenis === 'kategori'; });
  openSheet(ex ? 'Ubah ' + KM_TIPE_NAMA[f.tipe].toLowerCase() : 'Catat di ' + v.km.nama, function (sh) {
    function baca() {
      var r = sh.el;
      f.nominal = nilaiRp(r, 'kt-nom'); f.keterangan = $('#kt-ket', r).value; f.tanggal = $('#kt-tgl', r).value;
      $$('[data-bagin]', r).forEach(function (i) { f.ke_bagi[i.getAttribute('data-bagin')] = f.cara === 'porsi' ? Number(i.value) || 0 : parseNum(i.value); });
    }
    function dompetBoleh() {
      if (f.tipe === 'topup' || f.tipe === 'kembali') return f.member === saya;
      if (f.tipe === 'keluar') return !!f.dibayar && f.dibayar === saya;
      return false;
    }
    function draw() {
      var memberChips = function (attr, pilih, extra) {
        return '<div class="chips wrap">' + (extra || '') + v.member.map(function (m) { return chipHtml(attr, m.id, m.nama + (m.id === saya ? ' (kamu)' : ''), pilih === m.id); }).join('') + '</div>';
      };
      var bagian = '';
      if (f.tipe === 'keluar') {
        var pratinjau = C.KM.bagi(f.nominal || 0, { cara: f.cara, ke: f.ke_bagi }, ids);
        bagian = '<div class="field"><span class="lbl">Dibagi untuk</span>' + segHtml('data-ktcara', [['rata', 'Rata'], ['nominal', 'Nominal'], ['porsi', 'Porsi']], f.cara) + '</div>' +
          '<div class="list">' + v.member.map(function (m) {
            var ikut = f.ke_bagi.hasOwnProperty(m.id);
            var input = f.cara === 'nominal' ? '<span class="rp-in"><span aria-hidden="true">Rp</span><input class="input num" style="width:150px" inputmode="numeric" data-bagin="' + esc(m.id) + '" value="' + (ikut && f.ke_bagi[m.id] ? fmt(f.ke_bagi[m.id]) : '') + '" data-rp placeholder="0" aria-label="Nominal ' + esc(m.nama) + '"></span>'
              : f.cara === 'porsi' ? '<input class="input num" style="width:80px" inputmode="decimal" data-bagin="' + esc(m.id) + '" value="' + (ikut ? f.ke_bagi[m.id] : '') + '" placeholder="0">'
              : '<span class="num faint" data-kmprev="' + esc(m.id) + '">' + (pratinjau[m.id] ? rp(pratinjau[m.id]) : '-') + '</span>';
            return '<div class="wallet" style="min-height:48px"><button type="button" class="chip" data-ktikut="' + esc(m.id) + '" aria-pressed="' + ikut + '">' + esc(m.nama) + '</button><span class="main"></span>' + (ikut ? input : '') + '</div>';
          }).join('') + '</div>';
      }
      sh.el.innerHTML = (ex ? '' : segHtml('data-kttipe', [['keluar', 'Pengeluaran'], ['topup', 'Topup'], ['kembali', 'Kembalikan'], ['settle', 'Settle']], f.tipe)) +
        '<label class="amount ' + (f.tipe === 'topup' ? 'in' : f.tipe === 'keluar' ? 'out' : 'tf') + '"><span>Rp</span><input id="kt-nom" inputmode="numeric" autocomplete="off" placeholder="0" aria-label="Nominal" value="' + (f.nominal ? fmt(f.nominal) : '') + '" data-rp></label>' +
        (f.tipe === 'topup' || f.tipe === 'kembali' ? '<div class="field"><span class="lbl">' + (f.tipe === 'topup' ? 'Siapa yang topup' : 'Dikembalikan ke') + '</span>' + memberChips('data-ktmember', f.member) + '</div>' : '') +
        (f.tipe === 'keluar' ? '<div class="field"><span class="lbl">Dibayar dari</span>' + memberChips('data-ktbayar', f.dibayar, chipHtml('data-ktbayar', '', 'Saldo Kantong Mini', !f.dibayar)) +
          (f.dibayar ? '<p class="faint" style="font-size:12px;margin:6px 0 0">Ditalangi = dihitung sebagai topup ' + esc(kmNama(v, f.dibayar)) + ' + pengeluaran.</p>' : '') + '</div>' : '') +
        (f.tipe === 'settle' ? '<div class="field"><span class="lbl">Yang membayar</span>' + memberChips('data-ktmember', f.member) + '</div><div class="field"><span class="lbl">Penerima</span>' + memberChips('data-ktke', f.ke) + '</div>' : '') +
        (dompetBoleh() ? '<div class="field"><span class="lbl">' + (f.tipe === 'kembali' ? 'Masuk ke dompet' : 'Potong dari dompet') + '</span>' + dompetChips('data-ktdompet', f.dompet, false, 'Tanpa dompet') +
          '<p class="faint" style="font-size:12px;margin:6px 0 0">Tercatat di dompet sebagai transfer (bukan pengeluaran, tidak memakai budget bulanan).</p></div>' : '') +
        (f.tipe === 'keluar' && tahap.length ? '<div class="field"><span class="lbl">Tahap</span><div class="chips wrap">' + chipHtml('data-kttahap', '', 'Tanpa', !f.tahap) + tahap.map(function (t) { return chipHtml('data-kttahap', t.id, t.nama, f.tahap === t.id); }).join('') + '</div></div>' : '') +
        (f.tipe === 'keluar' && kat.length ? '<div class="field"><span class="lbl">Kategori</span><div class="chips wrap">' + chipHtml('data-ktkat', '', 'Tanpa', !f.kategori) + kat.filter(function (k) { return !f.tahap || !k.induk || k.induk === f.tahap; }).map(function (k) { return chipHtml('data-ktkat', k.id, k.nama, f.kategori === k.id); }).join('') + '</div></div>' : '') +
        bagian +
        teksField('kt-tgl', 'Tanggal', f.tanggal, '', 'date') +
        teksField('kt-ket', 'Keterangan', f.keterangan, f.tipe === 'keluar' ? 'mis. hotel 2 malam' : '') +
        '<div class="err" id="kt-err" role="alert"></div><button type="button" class="btn" id="kt-simpan">' + (ex ? 'Simpan perubahan' : 'Simpan') + '</button>' +
        (ex ? '<button type="button" class="btn danger" id="kt-hapus">Hapus</button>' : '');
      bindRp(sh.el);
      var klik = function (attr, fn) { $$('[' + attr + ']', sh.el).forEach(function (b) { b.onclick = function () { baca(); fn(b.getAttribute(attr)); if (!dompetBoleh()) f.dompet = ''; draw(); }; }); };
      klik('data-kttipe', function (x) { f.tipe = x; });
      klik('data-ktmember', function (x) { f.member = x; });
      klik('data-ktke', function (x) { f.ke = x; });
      klik('data-ktbayar', function (x) { f.dibayar = x; });
      klik('data-ktdompet', function (x) { f.dompet = x; });
      klik('data-kttahap', function (x) { f.tahap = x; var k = C.byId(kat)[f.kategori]; if (k && k.induk && x && k.induk !== x) f.kategori = ''; });
      klik('data-ktkat', function (x) { f.kategori = x; });
      klik('data-ktcara', function (x) { if (x === f.cara) return; f.cara = x; f.ke_bagi = kmBagiSemua(ids, x); });
      klik('data-ktikut', function (x) {
        if (f.ke_bagi.hasOwnProperty(x)) delete f.ke_bagi[x]; else f.ke_bagi[x] = f.cara === 'nominal' ? 0 : 1;
      });
      // pratinjau bagi rata diperbarui di tempat (bukan gambar ulang): gambar ulang saat blur membuat tap pertama di Simpan hilang
      var nom = $('#kt-nom', sh.el); if (f.tipe === 'keluar' && f.cara === 'rata') nom.addEventListener('input', function () {
        var pv = C.KM.bagi(nilaiRp(sh.el, 'kt-nom'), { cara: f.cara, ke: f.ke_bagi }, ids);
        $$('[data-kmprev]', sh.el).forEach(function (x) { var n = pv[x.getAttribute('data-kmprev')]; x.textContent = n ? rp(n) : '-'; });
      });
      $('#kt-simpan', sh.el).onclick = function () {
        baca();
        var err = $('#kt-err', sh.el);
        if (!(f.nominal > 0)) { err.textContent = 'Isi nominal.'; return; }
        var p = { id: f.id, km_id: v.km.id, tipe: f.tipe, nominal: f.nominal, tanggal: f.tanggal, keterangan: f.keterangan, dompet_kantong: dompetBoleh() ? f.dompet : '' };
        if (f.tipe === 'topup' || f.tipe === 'kembali') p.member = f.member;
        if (f.tipe === 'settle') { p.member = f.member; p.ke = f.ke; }
        if (f.tipe === 'keluar') { p.dibayar = f.dibayar; p.tahap = f.tahap; p.kategori = f.kategori; p.bagi = { cara: f.cara, ke: f.ke_bagi }; }
        tbCall('km.tx.save', p, this).then(function (nv) { sh.close(); kmSetView(nv); toast('Tersimpan'); }, function (e) { err.textContent = tbErr(e); });
      };
      var hp = $('#kt-hapus', sh.el); if (hp) hp.onclick = function () {
        if (!confirm('Hapus transaksi ini?' + (ex.tx_dompet ? ' Catatan di dompet ikut terhapus.' : ''))) return;
        tbCall('km.tx.hapus', { id: ex.id }, hp).then(function (nv) { sh.close(); kmSetView(nv); toast('Dihapus'); }, function (e) { $('#kt-err', sh.el).textContent = tbErr(e); });
      };
    }
    draw();
  });
}
function kmTxDetail(v, t) {
  var boleh = v.km.status !== 'selesai' && (t.oleh === me().id || v.milikku) && !!kmSaya(v);
  if (boleh && (v.km.status === 'berjalan' || t.tipe === 'kembali' || t.tipe === 'settle')) { kmTxSheet(v, t); return; }
  openSheet(KM_TIPE_NAMA[t.tipe], function (sh) {
    var rows = [['Nominal', rp(t.nominal)], ['Tanggal', tbTanggal(t.tanggal)], ['Keterangan', t.keterangan || '-'], ['Dicatat oleh', userName(t.oleh)]];
    sh.el.innerHTML = '<div class="readonly-note">' + ICON.lock + '<span>' + (v.km.status === 'selesai' ? 'Sudah diarsipkan.' : v.km.status === 'hitung' ? 'Sedang dihitung, kembalikan ke Berjalan untuk mengubah.' : 'Hanya pencatat atau pemilik yang bisa mengubah.') + '</span></div>' +
      '<div class="list">' + rows.map(function (r) { return '<div class="wallet"><div class="main"><div class="t2">' + esc(r[0]) + '</div><div class="t1">' + esc(r[1]) + '</div></div></div>'; }).join('') + '</div>';
  });
}

// juga dimuat di Beranda (kartu Kantong Mini memakai kmTxSheet): jangan menimpa tab Kantong di sana
if (PAGE === 'kantong') daftarHalaman('kantong', [['mini', 'Kantong Mini', KmView]]);
