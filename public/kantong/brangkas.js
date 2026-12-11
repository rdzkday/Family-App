/* Brangkas (/kantong/brangkas/): pencatatan investasi & total aset. Aturan & nilai di core.js (brangkasAksi, Brangkas.*).
   Brangkas Sendiri hanya dikirim server ke pemiliknya. Perlu online. */
'use strict';

var BR = { data: null, err: '', muat: false, filter: 'semua', cekEmas: false };
var BR_SUMBER = { harga_otomatis: 'harga buyback', harga_manual: 'harga manual', bunga: 'bunga berjalan', manual: 'update manual', modal: 'modal', gagal_bayar: 'gagal bayar' };
var BR_WARNA = { emas_fisik: '#F2C94C', emas_digital: '#F2B544', deposito: '#8FA2FF', reksa_dana: '#5EEAD4', saham: '#F28DB5', sbn: '#A78BFA', obligasi: '#C9B8FF',
  kripto: '#FFB86B', tabungan: '#86EFAC', p2p: '#FFC2B0', properti: '#B8D4FF', lainnya: '#D5DCE6' };
// isian khusus tiap jenis: [kunci, label, tipe]
var BR_ISIAN = {
  emas_fisik: [['merek', 'Merek (Antam / UBS / Galeri24)', 'teks']],
  emas_digital: [['platform', 'Platform', 'teks']],
  deposito: [['bunga', 'Bunga %/tahun', 'des'], ['tenor', 'Tenor (bulan)', 'des'], ['mulai', 'Tanggal mulai', 'date'], ['pajak', 'Pajak bunga % (bawaan 20)', 'des']],
  reksa_dana: [['platform', 'Platform / manajer investasi', 'teks'], ['nab', 'NAB per unit saat beli (opsional)', 'des']],
  saham: [['kode', 'Kode saham', 'teks'], ['harga_rata', 'Harga rata-rata per lembar', 'des']],
  sbn: [['seri', 'Seri (ORI / SR / SBR / ST)', 'teks'], ['bunga', 'Kupon %/tahun', 'des'], ['pajak', 'Pajak kupon % (bawaan 10)', 'des']],
  obligasi: [['penerbit', 'Penerbit', 'teks'], ['bunga', 'Kupon %/tahun', 'des']],
  kripto: [['koin', 'Koin', 'teks'], ['platform', 'Platform', 'teks']],
  tabungan: [['platform', 'Bank / lembaga', 'teks']],
  p2p: [['platform', 'Platform', 'teks'], ['bunga', 'Bunga %/tahun', 'des'], ['tenor', 'Tenor (bulan)', 'des'], ['mulai', 'Tanggal mulai', 'date'], ['pajak', 'Pajak % (bawaan 15)', 'des']],
  properti: [['catatan', 'Lokasi / catatan', 'teks']],
  lainnya: [['catatan', 'Catatan', 'teks']]
};
var BR_UNIT_LABEL = { gram: 'Gram', unit: 'Unit', lot: 'Lot (1 lot = 100 lembar)', koin: 'Jumlah koin' };

function brMuat() {
  BR.muat = true;
  return rpc('brangkas.list', {}).then(function (d) { BR.data = d; BR.err = ''; }, function (e) { BR.err = tbErr(e); })
    .then(function () { BR.muat = false; if (view === BrView) BrView.render($('#view')); });
}
function brSet(d) { BR.data = d; if (view === BrView) BrView.render($('#view')); }
function brJenis(id) { return (C.Brangkas.JENIS[id] || C.Brangkas.JENIS.lainnya); }
function brItem(id) { return BR.data ? BR.data.aset.filter(function (x) { return x.aset.id === id; })[0] : null; }
function brPersen(untung, modal) { return modal ? (untung >= 0 ? '+' : '−') + (Math.abs(untung) / modal * 100).toFixed(1).replace('.', ',') + '%' : ''; }

var BrView = {
  render: function (el) {
    if (!el) return;
    this.aktif = tbAktif('brangkas');
    if (!this.aktif) return tbMati(el, 'Brangkas');
    if (!BR.data && !BR.muat && !BR.err) brMuat();
    if (S.sub && S.sub.aset) return this.detail(el, S.sub.aset);
    var head = tbHead('Brangkas', 'Investasi & total aset');
    if (!BR.data) { el.innerHTML = head + (BR.err ? '<div class="card"><p class="err" style="margin:0">' + esc(BR.err) + '</p><button class="btn ghost" id="br-ulang" style="margin-top:12px">Coba lagi</button></div>' : skeleton(4)); var u = $('#br-ulang', el); if (u) u.onclick = function () { BR.err = ''; brMuat(); }; return; }
    var d = BR.data, r = d.ringkas, u = me();
    var ta = C.Brangkas.totalAset(db(), u, (S.boot && S.boot.saldo) || {}, r);
    var items = Object.keys(r.per_jenis).map(function (j) { return { nama: brJenis(j).nama, warna: BR_WARNA[j] || '#D5DCE6', total: r.per_jenis[j] }; }).sort(function (a, b) { return b.total - a.total; });
    var list = d.aset.filter(function (x) { return BR.filter === 'semua' || (BR.filter === 'bersama' ? x.aset.pemilik === 'bersama' : x.aset.pemilik !== 'bersama'); });
    var aktif = list.filter(function (x) { return x.hitung.status !== 'cair'; }), cair = list.filter(function (x) { return x.hitung.status === 'cair'; });
    var punyaEmas = d.aset.some(function (x) { return brJenis(x.aset.jenis).nilai === 'emas' && x.hitung.status !== 'cair'; });
    var perhatian = d.aset.filter(function (x) { return x.hitung.perlu_update || x.hitung.jatuh_tempo_dekat; });
    el.innerHTML = head +
      '<div class="hero"><div class="budget-head"><span class="muted">Total aset</span><span class="big num">' + rp(ta.total) + '</span></div>' +
      '<div class="budget-foot"><span>Cash dompet ' + rp(ta.cash) + '</span><span>Brangkas ' + rp(ta.brangkas) + '</span></div>' +
      '<p class="faint" style="font-size:11px;margin:8px 0 0">Cash = dompet pribadimu + dompet bersama (kartu kredit mengurangi). Kantong Mini tidak dihitung.</p></div>' +
      (items.length ? '<div class="card overview" style="margin-top:12px">' + donut(items, r.total, 'Brangkas') +
        '<div class="stats"><div class="stat"><small>Untung/rugi</small><b class="num' + (r.untung < 0 ? ' over' : ' in') + '">' + (r.untung >= 0 ? '+' : '') + rp(r.untung) + '</b></div>' +
        '<div class="stat"><small>Bisa dicairkan</small><b class="num">' + compactRp(r.bisa_cair) + '</b></div>' +
        '<div class="stat"><small>Terkunci</small><b class="num">' + compactRp(r.terkunci) + '</b></div></div>' +
        '<div class="br-legend">' + items.map(function (x) { return '<span><i style="background:' + x.warna + '"></i>' + esc(x.nama) + ' ' + Math.round(x.total / (r.total || 1) * 100) + '%</span>'; }).join('') + '</div></div>' : '') +
      (punyaEmas || d.emas ? brEmasHtml(d.emas) : '') +
      (perhatian.length ? '<section class="section"><div class="section-h"><h2>Perlu perhatian</h2></div><div class="list">' + perhatian.map(function (x) {
        return '<button class="wallet" data-aset="' + esc(x.aset.id) + '"><span class="main"><span class="t1">' + esc(x.aset.nama) + '</span><span class="t2">' +
          (x.hitung.jatuh_tempo_dekat ? 'Jatuh tempo ' + tbTanggal(x.hitung.jatuh_tempo) : 'Nilai belum di-update bulan ini') + '</span></span>' + ICON.right.replace('<svg', '<svg width="18" height="18"') + '</button>';
      }).join('') + '</div></section>' : '') +
      '<section class="section"><div class="section-h"><h2>Aset</h2></div>' + segHtml('data-brfilter', [['semua', 'Semua'], ['sendiri', 'Sendiri'], ['bersama', 'Bersama']], BR.filter) +
      '<div class="list" style="margin-top:12px">' + (aktif.length ? aktif.map(brBaris).join('') : '<div class="empty">Belum ada aset. Tambahkan emas, deposito, reksa dana, dan lainnya.</div>') + '</div>' +
      '<button class="btn" id="br-tambah" style="margin-top:12px">' + ICON.plus.replace('<svg', '<svg width="18" height="18" style="vertical-align:-4px;margin-right:6px"') + 'Tambah aset</button></section>' +
      (cair.length ? '<section class="section"><div class="section-h"><h2>Sudah dicairkan</h2></div><div class="list">' + cair.map(brBaris).join('') + '</div></section>' : '') +
      '<section class="section"><button class="wallet" id="br-sim" style="width:100%"><span class="main"><span class="t1">Simulasi proyeksi</span><span class="t2">Hitung nilai di masa depan (tidak disimpan)</span></span>' + ICON.right.replace('<svg', '<svg width="18" height="18"') + '</button></section>' +
      '<p class="faint" style="font-size:12px">Brangkas Sendiri tidak bisa dilihat pasangan. Di dompet, setor/cair hanya tampil sebagai "Ke Brangkas" / "Dari Brangkas".</p>';
    $$('[data-brfilter]', el).forEach(function (b) { b.onclick = function () { BR.filter = b.getAttribute('data-brfilter'); BrView.render(el); }; });
    $$('[data-aset]', el).forEach(function (b) { b.onclick = function (e) {
      if (e.target.closest('[data-brmata]')) return;
      goSub({ aset: b.getAttribute('data-aset') });
    }; });
    $$('[data-brmata]', el).forEach(function (b) { b.onclick = function (e) {
      e.stopPropagation();
      var x = brItem(b.getAttribute('data-brmata'));
      tbCall('brangkas.tampil', { id: x.aset.id, tampil: !C.bool(x.aset.tampil) }).then(brSet, function (er) { toast(tbErr(er), true); });
    }; });
    $('#br-tambah', el).onclick = function () { brFormSheet(null); };
    $('#br-sim', el).onclick = function () { brSimulasi(r.total); };
    brBindEmas(el);
  },
  update: function (el) { if (tbAktif('brangkas') !== this.aktif || (!S.sub && BR.data)) this.render(el); },   // saldo dompet baru masuk: total aset ikut
  detail: function (el, id) {
    var back = 'href="#" data-brback aria-label="Kembali ke Brangkas"';
    var x = brItem(id);
    if (!x) { el.innerHTML = tbHead('Brangkas', '', '', back) + (BR.data ? '<p class="muted">Aset tidak ditemukan.</p>' : skeleton(3)); brBindBack(el); return; }
    var a = x.aset, h = x.hitung, j = brJenis(a.jenis), det = {};
    try { det = JSON.parse(a.detail || '{}'); } catch (e) { det = {}; }
    var riw = BR.data.riwayat.filter(function (r) { return r.aset_id === a.id; }).slice().reverse();
    var tutup = h.status === 'cair';
    var info = [];
    if (h.unit) info.push([BR_UNIT_LABEL[h.satuan] || 'Jumlah', String(h.unit).replace('.', ',')]);
    if (h.harga) info.push(['Harga buyback/gram', rp(h.harga) + ' (' + tbTanggal(h.nilai_tanggal) + ')']);
    if (h.jatuh_tempo) info.push(['Jatuh tempo', tbTanggal(h.jatuh_tempo)]);
    (BR_ISIAN[a.jenis] || []).forEach(function (f) { if (det[f[0]] !== undefined && det[f[0]] !== '') info.push([f[1].replace(/ \(.*\)$/, ''), f[2] === 'date' ? tbTanggal(det[f[0]]) : String(det[f[0]])]); });
    if (h.kupon) info.push(['Total kupon/bunga diterima', rp(h.kupon)]);
    if (h.untung_cair) info.push(['Untung/rugi yang sudah dicairkan', (h.untung_cair > 0 ? '+' : '') + rp(h.untung_cair)]);
    el.innerHTML = tbHead(esc(a.nama), j.nama + ' · ' + (a.pemilik === 'bersama' ? 'Bersama' : 'Sendiri') + (tutup ? ' · sudah dicairkan' : ''), '<button class="iconbtn" id="br-ubah" aria-label="Ubah aset">' + ICON.gear + '</button>', back) +
      '<div class="hero"><div class="budget-head"><span class="muted">Nilai sekarang</span><span class="big num">' + rp(h.nilai) + '</span></div>' +
      '<div class="budget-foot"><span>Modal ' + rp(h.modal) + '</span><span class="' + (h.untung < 0 ? 'over' : 'in') + '">' + (h.untung >= 0 ? '+' : '') + rp(h.untung) + ' ' + brPersen(h.untung, h.modal) + '</span></div>' +
      '<p class="faint" style="font-size:11px;margin:8px 0 0">Dasar nilai: ' + (BR_SUMBER[h.sumber_nilai] || h.sumber_nilai) + (h.nilai_tanggal ? ' per ' + tbTanggal(h.nilai_tanggal) : '') + (C.bool(a.tampil) ? '' : ' · disembunyikan dari total') + '</p></div>' +
      (h.terkunci ? '<div class="readonly-note">' + ICON.lock + '<span>Terkunci' + (h.jatuh_tempo ? ' sampai ' + tbTanggal(h.jatuh_tempo) : '') + '. Tetap bisa dicairkan dengan peringatan (mungkin kena penalti).</span></div>' : '') +
      (h.perlu_update ? '<div class="readonly-note">' + ICON.clock + '<span>Nilai belum di-update bulan ini. Ketuk Update nilai.</span></div>' : '') +
      (!tutup ? '<div class="km-aksi"><button class="btn" data-bra="setor">Setor</button><button class="btn ghost" data-bra="cair">Cairkan</button></div>' +
        '<div class="km-aksi"><button class="btn ghost" data-bra="nilai">' + (j.nilai === 'emas' ? 'Isi harga manual' : 'Update nilai') + '</button>' +
        (['sbn', 'obligasi', 'p2p', 'deposito'].indexOf(a.jenis) >= 0 ? '<button class="btn ghost" data-bra="kupon">Catat kupon/bunga</button>' : '<button class="btn ghost" data-bra="sim">Simulasi</button>') + '</div>' : '') +
      (j.nilai === 'emas' && !tutup ? brEmasHtml(BR.data.emas) : '') +
      (info.length ? '<section class="section"><div class="list">' + info.map(function (r) { return '<div class="wallet"><span class="main"><span class="t2">' + esc(r[0]) + '</span><span class="t1">' + esc(r[1]) + '</span></span></div>'; }).join('') + '</div></section>' : '') +
      '<section class="section"><div class="section-h"><h2>Riwayat</h2><span class="aside">ketuk untuk hapus</span></div><div class="list">' + (riw.length ? riw.map(function (r) {
        var lbl = { setor: 'Setor', cair: r.tutup ? 'Cair semua' : 'Cair', nilai: j.nilai === 'emas' ? 'Harga manual' : 'Update nilai', kupon: 'Kupon / bunga' }[r.tipe];
        var sub = [tbTanggal(r.tanggal)];
        if (r.unit && r.tipe !== 'nilai') sub.push(String(r.unit).replace('.', ',') + ' ' + (h.satuan || ''));
        if (r.tipe === 'nilai' && j.nilai === 'emas') sub.push(rp(r.unit) + '/gram');
        if (r.tipe === 'cair') sub.push((r.nominal - r.modal_keluar >= 0 ? 'untung ' : 'rugi ') + rp(Math.abs(r.nominal - r.modal_keluar)));
        if (r.dompet_kantong) sub.push((r.tipe === 'setor' ? 'dari ' : 'ke ') + kantongLabel(r.dompet_kantong));
        sub.push(userName(r.oleh));
        return '<button class="wallet" data-brr="' + esc(r.id) + '"><span class="main"><span class="t1">' + lbl + (r.keterangan ? ' · ' + esc(r.keterangan) : '') + '</span><span class="t2">' + esc(sub.join(' · ')) + '</span></span><span class="amt num">' + rp(r.nominal) + '</span></button>';
      }).join('') : '<div class="empty">Belum ada riwayat.</div>') + '</div></section>' +
      '<section class="section"><div class="list"><button class="wallet" id="br-hapus"><span class="main"><span class="t1" style="color:var(--danger,#F87171)">Hapus aset</span><span class="t2">Riwayat yang terhubung ke dompet harus dihapus dulu</span></span></button></div></section>';
    brBindBack(el); brBindEmas(el);
    $('#br-ubah', el).onclick = function () { brFormSheet(x); };
    $$('[data-bra]', el).forEach(function (b) { b.onclick = function () {
      var t = b.getAttribute('data-bra');
      if (t === 'sim') brSimulasi(h.nilai); else brAksiSheet(x, t);
    }; });
    $$('[data-brr]', el).forEach(function (b) { b.onclick = function () {
      var r = BR.data.riwayat.filter(function (z) { return z.id === b.getAttribute('data-brr'); })[0];
      if (!confirm('Hapus riwayat ini?' + (r.tx_dompet ? ' Catatan di dompet ikut terhapus (saldo dompet kembali).' : ''))) return;
      tbCall('brangkas.riwayat.hapus', { id: r.id }).then(brSet, function (e) { toast(tbErr(e), true); });
    }; });
    $('#br-hapus', el).onclick = function () {
      if (!confirm('Hapus aset "' + a.nama + '"?')) return;
      tbCall('brangkas.hapus', { id: a.id }).then(function (d) { brSet(d); backSub(); }, function (e) { toast(tbErr(e), true); });
    };
  }
};
function brBaris(x) {
  var a = x.aset, h = x.hitung, j = brJenis(a.jenis), tampil = C.bool(a.tampil);
  var sub = [j.nama, a.pemilik === 'bersama' ? 'Bersama' : 'Sendiri'];
  if (h.unit) sub.push(String(h.unit).replace('.', ',') + ' ' + (h.satuan || ''));
  return '<div class="wallet br-aset' + (tampil ? '' : ' redup') + '" data-aset="' + esc(a.id) + '" role="button" tabindex="0">' +
    '<span class="ic" style="width:10px;height:10px;border-radius:3px;background:' + (BR_WARNA[a.jenis] || '#D5DCE6') + '"></span>' +
    '<span class="main"><span class="t1">' + esc(a.nama) + (h.terkunci ? ' ' + ICON.lock.replace('width="18" height="18"', 'width="13" height="13"') : '') + (h.perlu_update ? ' <span class="tag wait">update</span>' : '') + '</span>' +
    '<span class="t2">' + esc(sub.join(' · ')) + '</span></span>' +
    '<span class="amt num">' + rp(h.nilai) + (h.status !== 'cair' ? '<small class="' + (h.untung < 0 ? 'over' : 'in') + '" style="display:block;font-size:11px;font-weight:600">' + brPersen(h.untung, h.modal) + '</small>' : '') + '</span>' +
    (h.status !== 'cair' ? '<button class="iconbtn br-mata" data-brmata="' + esc(a.id) + '" aria-label="' + (tampil ? 'Sembunyikan dari total' : 'Hitung di total') + '" aria-pressed="' + tampil + '">' + (tampil ? ICON.eye : ICON.eyeoff) + '</button>' : '') + '</div>';
}
function brEmasHtml(e) {
  return '<div class="card br-emas"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center"><div><div class="muted" style="font-size:13px">Harga buyback emas Antam / gram</div>' +
    '<div class="num" style="font-size:18px;font-weight:700">' + (e ? rp(e.harga) : '—') + '</div>' +
    '<div class="faint" style="font-size:11px">' + (e ? 'per ' + tbTanggal(String(e.tanggal || e.diambil || '').slice(0, 10)) + ' · ' + esc(e.sumber || '') : 'Belum pernah dicek') + '</div></div>' +
    '<button class="btn ghost" data-brcek style="width:auto;margin:0;padding:0 14px;flex:none"' + (BR.cekEmas ? ' disabled' : '') + '>' + (BR.cekEmas ? 'Mengecek…' : 'Cek harga terbaru') + '</button></div></div>';
}
function brBindEmas(el) {
  $$('[data-brcek]', el).forEach(function (b) { b.onclick = function () {
    BR.cekEmas = true; b.disabled = true; b.textContent = 'Mengecek…';
    rpc('brangkas.harga_emas', {}).then(function (d) {
      BR.cekEmas = false;
      if (d.baru) toast('Harga buyback ' + rp(d.emas.harga) + '/gram');
      else toast('Sumber harga tidak bisa diambil. Memakai harga terakhir' + (d.emas ? '' : ' (belum ada)') + '; isi manual di aset emas.', true);
      return brMuat();
    }, function (e) { BR.cekEmas = false; toast(tbErr(e), true); BrView.render($('#view')); });
  }; });
}
function brBindBack(el) { var b = $('[data-brback]', el); if (b) b.onclick = function (e) { e.preventDefault(); backSub(); }; }

// ---------- tambah / ubah aset ----------
function brFormSheet(x) {
  var a = x ? x.aset : null, det = {};
  try { det = a ? JSON.parse(a.detail || '{}') : {}; } catch (e) { det = {}; }
  var f = { id: a ? a.id : uid(), pemilik: a ? (a.pemilik === 'bersama' ? 'bersama' : 'saya') : 'saya', jenis: a ? a.jenis : 'emas_fisik', nama: a ? a.nama : '',
    terkunci: a ? C.bool(a.terkunci) : !!brJenis('emas_fisik').kunci, jatuh_tempo: a ? a.jatuh_tempo : '', detail: det, dompet: '', tanggal: todayISO(), kunciDiubah: !!a };
  openSheet(a ? 'Ubah aset' : 'Tambah aset', function (sh) {
    function baca() {
      var r = sh.el;
      f.nama = $('#bf-nama', r).value;
      (BR_ISIAN[f.jenis] || []).forEach(function (s) { var i = $('#bf-d-' + s[0], r); if (i) f.detail[s[0]] = s[2] === 'des' ? (i.value === '' ? '' : Number(i.value.replace(',', '.'))) : i.value; });
      var jt = $('#bf-jt', r); if (jt) f.jatuh_tempo = jt.value;
      if (!a) { f.modal = nilaiRp(r, 'bf-modal'); f.unit = nilaiDes(r, 'bf-unit'); f.tanggal = $('#bf-tgl', r).value; }
    }
    function draw() {
      var j = brJenis(f.jenis);
      sh.el.innerHTML = (a ? '' : '<div class="field"><span class="lbl">Kepemilikan</span>' + segHtml('data-bfpem', [['saya', 'Sendiri'], ['bersama', 'Bersama']], f.pemilik) +
          '<p class="faint" style="font-size:12px;margin:6px 0 0">' + (f.pemilik === 'saya' ? 'Hanya kamu yang bisa melihat. Terhubung ke dompet pribadimu.' : 'Terlihat berdua. Bisa terhubung ke dompet RT atau dompet pribadi.') + '</p></div>' +
        '<div class="field"><span class="lbl">Jenis</span><div class="chips wrap">' + Object.keys(C.Brangkas.JENIS).map(function (id) { return chipHtml('data-bfjenis', id, C.Brangkas.JENIS[id].nama, f.jenis === id, BR_WARNA[id]); }).join('') + '</div></div>') +
        teksField('bf-nama', 'Nama <span class="faint">(opsional)</span>', f.nama, j.nama + (j.nilai === 'emas' ? ' 10 gram' : '')) +
        (BR_ISIAN[f.jenis] || []).map(function (s) {
          var v = f.detail[s[0]];
          return s[2] === 'date' ? teksField('bf-d-' + s[0], s[1], v || '', '', 'date')
            : '<div class="field"><label for="bf-d-' + s[0] + '">' + s[1] + '</label><input id="bf-d-' + s[0] + '" class="input' + (s[2] === 'des' ? ' num" inputmode="decimal' : '') + '" autocomplete="off" value="' + esc(v == null ? '' : v) + '"></div>';
        }).join('') +
        (f.jenis === 'p2p' ? toggleHtml('bf-gagal', 'Gagal bayar', 'Nilai jadi 0 sampai kamu isi manual', !!f.detail.gagal_bayar) : '') +
        (a ? '' : '<div class="row2">' + rpField('bf-modal', (j.nilai === 'bunga' || j.nilai === 'pokok' ? 'Pokok' : 'Modal (harga beli)') + ' <span class="faint">(opsional)</span>', f.modal) +
          (j.unit ? '<div class="field"><label for="bf-unit">' + (BR_UNIT_LABEL[j.unit] || 'Jumlah') + ' <span class="faint">(opsional)</span></label><input id="bf-unit" class="input num" inputmode="decimal" autocomplete="off" value="' + (f.unit || '') + '"></div>' : '<div></div>') + '</div>' +
          teksField('bf-tgl', 'Tanggal beli / setor', f.tanggal, '', 'date') +
          '<div class="field"><span class="lbl">Sumber dana</span>' + dompetChips('data-bfdompet', f.dompet, f.pemilik === 'saya', 'Sudah punya (tanpa dompet)') +
          '<p class="faint" style="font-size:12px;margin:6px 0 0">Dari dompet = saldo dompet berkurang, dicatat "Ke Brangkas" (bukan pengeluaran, tidak memotong budget).</p></div>' +
          '<p class="faint" style="font-size:12px;margin:0 0 12px">Semua isian opsional, bisa dilengkapi nanti lewat Setor / Update nilai.</p>') +
        toggleHtml('bf-kunci', 'Terkunci', 'Tidak bisa dicairkan bebas (deposito, SBR/ST, JHT). Tetap bisa dibuka dengan peringatan.', f.terkunci) +
        (f.jenis !== 'deposito' && f.jenis !== 'p2p' ? teksField('bf-jt', 'Jatuh tempo (opsional)', f.jatuh_tempo, '', 'date') : '') +
        '<div class="err" id="bf-err" role="alert"></div><button type="button" class="btn" id="bf-simpan">' + (a ? 'Simpan perubahan' : 'Tambah aset') + '</button>';
      bindRp(sh.el);
      $$('[data-bfpem]', sh.el).forEach(function (b) { b.onclick = function () { baca(); f.pemilik = b.getAttribute('data-bfpem'); f.dompet = ''; draw(); }; });
      $$('[data-bfjenis]', sh.el).forEach(function (b) { b.onclick = function () { baca(); f.jenis = b.getAttribute('data-bfjenis'); f.detail = {}; f.terkunci = !!brJenis(f.jenis).kunci; draw(); }; });
      $$('[data-bfdompet]', sh.el).forEach(function (b) { b.onclick = function () { baca(); f.dompet = b.getAttribute('data-bfdompet'); draw(); }; });
      var kunci = { terkunci: f.terkunci }; bindToggle(sh.el, 'bf-kunci', kunci, 'terkunci');
      var gagal = { v: !!f.detail.gagal_bayar }; bindToggle(sh.el, 'bf-gagal', gagal, 'v');
      $('#bf-simpan', sh.el).onclick = function () {
        baca(); f.terkunci = kunci.terkunci; if (f.jenis === 'p2p') f.detail.gagal_bayar = gagal.v;
        var err = $('#bf-err', sh.el);
        if (!a && f.dompet && !(f.modal > 0)) { err.textContent = 'Isi modal kalau dananya dari dompet, atau pilih "Sudah punya".'; return; }
        var p = { id: f.id, jenis: f.jenis, pemilik: f.pemilik === 'bersama' ? 'bersama' : 'saya', nama: f.nama, detail: f.detail, terkunci: f.terkunci, jatuh_tempo: f.jatuh_tempo };
        if (!a) { p.modal = f.modal; p.unit = f.unit; p.tanggal = f.tanggal; p.dompet_kantong = f.dompet; }
        tbCall('brangkas.save', p, this).then(function (d) { sh.close(); brSet(d); toast(a ? 'Disimpan' : 'Aset ditambahkan'); }, function (e) { err.textContent = tbErr(e); });
      };
    }
    draw();
  });
}

// ---------- setor / cair / update nilai / kupon ----------
function brAksiSheet(x, tipe) {
  var a = x.aset, h = x.hitung, j = brJenis(a.jenis);
  var judul = { setor: 'Setor ke ' + a.nama, cair: 'Cairkan ' + a.nama, nilai: j.nilai === 'emas' ? 'Harga buyback manual' : 'Update nilai', kupon: 'Catat kupon / bunga' }[tipe];
  var f = { semua: false, dompet: '', paksa: false };
  openSheet(judul, function (sh) {
    function draw() {
      var html = '';
      if (tipe === 'nilai') {
        html = j.nilai === 'emas' ? rpField('ba-harga', 'Harga buyback per gram', h.harga) + '<p class="faint" style="font-size:12px">Dipakai kalau lebih baru dari harga otomatis. Nilai = ' + String(h.unit).replace('.', ',') + ' gram × harga.</p>'
          : rpField('ba-nom', 'Nilai sekarang (total)', h.nilai) + (a.jenis === 'saham' ? '<p class="faint" style="font-size:12px">Saham: harga terakhir × lot × 100 lembar.</p>' : '');
      } else {
        if (tipe === 'cair') {
          html += (h.terkunci ? '<div class="readonly-note">' + ICON.lock + '<span>' + (h.jatuh_tempo ? 'Belum jatuh tempo (' + tbTanggal(h.jatuh_tempo) + ')' : 'Aset terkunci') + ', bisa kena penalti. Isi nominal yang benar-benar kamu terima.</span></div>' : '') +
            toggleHtml('ba-semua', 'Cairkan semua', 'Aset ditutup dan keluar dari total', f.semua) +
            (!f.semua && h.unit ? '<div class="field"><label for="ba-unit">' + (BR_UNIT_LABEL[h.satuan] || 'Jumlah') + ' yang dicairkan (punya ' + String(h.unit).replace('.', ',') + ')</label><input id="ba-unit" class="input num" inputmode="decimal" autocomplete="off"></div>' : '') +
            (!f.semua && !h.unit ? rpField('ba-modal', 'Bagian modal yang dicairkan (modal ' + rp(h.modal) + ')', 0) : '');
        }
        html += rpField('ba-nom', tipe === 'cair' ? 'Nominal yang diterima' : tipe === 'kupon' ? 'Kupon / bunga diterima (setelah pajak)' : 'Nominal setor', 0) +
          (tipe === 'setor' && j.unit ? '<div class="field"><label for="ba-unit">' + (BR_UNIT_LABEL[j.unit] || 'Jumlah') + ' tambahan</label><input id="ba-unit" class="input num" inputmode="decimal" autocomplete="off"></div>' : '') +
          '<div class="field"><span class="lbl">' + (tipe === 'setor' ? 'Dari dompet' : 'Masuk ke dompet') + '</span>' + dompetChips('data-badompet', f.dompet, a.pemilik !== 'bersama', 'Tanpa dompet') + '</div>' +
          '<div class="hint" id="ba-hint"></div>';
      }
      sh.el.innerHTML = html + teksField('ba-tgl', 'Tanggal', todayISO(), '', 'date') + teksField('ba-ket', 'Keterangan (opsional)', '', '') +
        '<div class="err" id="ba-err" role="alert"></div><button type="button" class="btn" id="ba-simpan">Simpan</button>';
      bindRp(sh.el);
      var st = { semua: f.semua }; var tg = $('#ba-semua', sh.el);
      if (tg) tg.onclick = function () { f.semua = !f.semua; draw(); };
      $$('[data-badompet]', sh.el).forEach(function (b) { b.onclick = function () { f.dompet = b.getAttribute('data-badompet'); $$('[data-badompet]', sh.el).forEach(function (z) { z.setAttribute('aria-pressed', String(z === b)); }); hint(); }; });
      function hint() {
        var el = $('#ba-hint', sh.el); if (!el) return;
        var n = nilaiRp(sh.el, 'ba-nom');
        if (tipe !== 'cair' || !n) { el.textContent = tipe === 'kupon' && f.dompet ? 'Dicatat sebagai Pemasukan "Hasil investasi".' : ''; return; }
        var modal = f.semua ? h.modal : (h.unit ? Math.round(h.modal * nilaiDes(sh.el, 'ba-unit') / (h.unit || 1)) : nilaiRp(sh.el, 'ba-modal'));
        var u = n - modal;
        el.textContent = u > 0 ? 'Modal ' + rp(modal) + ' = transfer dari Brangkas, untung ' + rp(u) + ' = Pemasukan "Hasil investasi".'
          : 'Rugi ' + rp(-u) + ' (tercatat di riwayat Brangkas). Dompet menerima transfer ' + rp(n) + '.';
      }
      $$('input', sh.el).forEach(function (i) { i.addEventListener('input', hint); });
      $('#ba-simpan', sh.el).onclick = function () {
        var err = $('#ba-err', sh.el), btn = this;
        var p = { id: uid(), aset_id: a.id, tanggal: $('#ba-tgl', sh.el).value, keterangan: $('#ba-ket', sh.el).value, dompet_kantong: f.dompet };
        if (tipe === 'nilai') { if (j.nilai === 'emas') p.harga = nilaiRp(sh.el, 'ba-harga'); else p.nominal = nilaiRp(sh.el, 'ba-nom'); }
        else {
          p.nominal = nilaiRp(sh.el, 'ba-nom'); p.unit = nilaiDes(sh.el, 'ba-unit');
          if (tipe === 'cair') { p.semua = f.semua; if (!f.semua && !h.unit) p.modal_keluar = nilaiRp(sh.el, 'ba-modal'); }
          if (tipe === 'kupon' && !(p.nominal > 0)) { err.textContent = 'Isi nominal.'; return; }
          if (tipe === 'setor' && !(p.nominal > 0) && (!(p.unit > 0) || f.dompet)) { err.textContent = f.dompet ? 'Isi nominal kalau dari dompet.' : 'Isi nominal atau jumlah tambahan.'; return; }
        }
        (function kirim(paksa) {
          p.paksa = paksa;
          tbCall('brangkas.' + tipe, p, btn).then(function (d) { sh.close(); brSet(d); toast('Tersimpan'); }, function (e) {
            if (e.message === 'TERKUNCI') {
              if (confirm((h.jatuh_tempo ? 'Belum jatuh tempo (' + tbTanggal(h.jatuh_tempo) + ')' : 'Aset terkunci') + ', bisa kena penalti. Tetap cairkan?')) kirim(true);
              return;
            }
            err.textContent = tbErr(e);
          });
        })(false);
      };
      hint();
    }
    draw();
  });
}

// ---------- simulasi proyeksi (tidak disimpan) ----------
function brSimulasi(awal) {
  var f = { nilai: Math.max(0, Math.round(awal || 0)), persen: 6, tahun: 5 };
  openSheet('Simulasi proyeksi', function (sh) {
    function draw() {
      var p = C.Brangkas.proyeksi(f.nilai, f.persen, f.tahun);
      sh.el.innerHTML = '<div class="readonly-note">' + ICON.note + '<span>Simulasi, tidak disimpan. Hasil nyata bisa berbeda.</span></div>' +
        rpField('bs-nilai', 'Nilai awal', f.nilai) +
        '<div class="row2"><div class="field"><label for="bs-p">Kenaikan / bunga %/tahun</label><input id="bs-p" class="input num" inputmode="decimal" value="' + f.persen + '"></div>' +
        '<div class="field"><label for="bs-t">Lama (tahun)</label><input id="bs-t" class="input num" inputmode="numeric" value="' + f.tahun + '"></div></div>' +
        '<div class="hero"><div class="budget-head"><span class="muted">Perkiraan setelah ' + f.tahun + ' tahun</span><span class="big num">' + rp(p.akhir) + '</span></div>' +
        '<div class="budget-foot"><span>Naik ' + rp(p.akhir - p.awal) + '</span><span>majemuk tahunan</span></div></div>' +
        '<div class="list" style="margin-top:12px">' + p.per_tahun.map(function (r) { return '<div class="wallet" style="min-height:40px"><span class="main muted">Tahun ' + r.tahun + '</span><span class="num">' + rp(r.nilai) + '</span></div>'; }).join('') + '</div>';
      bindRp(sh.el);
      ['bs-nilai', 'bs-p', 'bs-t'].forEach(function (id) {
        $('#' + id, sh.el).addEventListener('change', function () {
          f.nilai = nilaiRp(sh.el, 'bs-nilai'); f.persen = nilaiDes(sh.el, 'bs-p'); f.tahun = Math.min(50, Math.max(0, Math.round(nilaiDes(sh.el, 'bs-t')))); draw();
        });
      });
    }
    draw();
  });
}

daftarHalaman('kantong', [['brangkas', 'Brangkas', BrView]]);
