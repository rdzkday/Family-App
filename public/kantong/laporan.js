/* Kantong — Tab Ringkasan & Riwayat.
   Skrip biasa (bukan modul): nama top-level dipakai bersama file js/ lain. Urutan muat ada di tiap index.html halaman. */
'use strict';

// ---------- Ringkasan ----------
function donut(items, total, label) {
  var r = 15.915, off = 0, segs = '';
  var top = items.filter(function (x) { return x.total > 0; });
  if (top.length > 7) { var rest = top.slice(6).reduce(function (s, x) { return s + x.total; }, 0); top = top.slice(0, 6).concat([{ total: rest, warna: '#D5DCE6' }]); }
  top.forEach(function (x) {
    var p = total ? x.total / total * 100 : 0;
    segs += '<circle cx="18" cy="18" r="' + r + '" fill="none" stroke="' + x.warna + '" stroke-width="4.2" stroke-dasharray="' + Math.max(0.1, p - 4).toFixed(2) + ' ' + (100 - Math.max(0.1, p - 4)).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '"/>';
    off += p;
  });
  return '<div class="donut"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="' + r + '" fill="none" stroke="var(--surface-2)" stroke-width="4.2"/>' + segs + '</svg>' +
    '<div class="center"><small>' + esc(label || 'Pengeluaran') + '</small><b class="num">' + compact(total) + '</b></div></div>';
}
// ---------- donat ketuk (Ringkasan) ----------
// 6 kategori terbesar dapat warna tegas yang pasti berbeda (warna kategori pastel bisa kembar), sisanya digabung abu.
// Tiap kategori memakai warna yang ronanya paling dekat dengan warna aslinya; warna yang sudah terpakai dilewati.
var DN_WARNA = ['#E0644A', '#3F7FE0', '#12998C', '#C08A00', '#8A70E6', '#D1568F'], DN_LAIN = '#7F8898';
var DN = { pilih: '', konteks: '' };   // potongan yang sedang dibuka: bertahan saat sinkron, kembali ke total kalau ganti buku / bulan
function dnRona(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return null;
  var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  var mx = Math.max(r, g, b), c = mx - Math.min(r, g, b);
  if (!c) return null;
  return 60 * (mx === r ? ((g - b) / c + 6) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4);
}
function donatData(items, total) {
  var isi = items.filter(function (x) { return x.total > 0; }), bebas = DN_WARNA.slice(), warna = {};
  var seg = isi.slice(0, DN_WARNA.length).map(function (x) {
    var h = dnRona(x.warna), w = bebas[0], dekat = 999;
    if (h !== null) bebas.forEach(function (c) {
      var j = Math.abs(dnRona(c) - h); j = Math.min(j, 360 - j);
      if (j < dekat) { dekat = j; w = c; }
    });
    bebas = bebas.filter(function (c) { return c !== w; });
    warna[x.id] = w;
    return { id: String(x.id), nama: x.nama, total: x.total, warna: w };
  });
  var lain = isi.slice(DN_WARNA.length);
  if (lain.length) seg.push({ id: '_lain', nama: lain.length === 1 ? lain[0].nama : lain.length + ' kategori lain', total: lain.reduce(function (s, x) { return s + x.total; }, 0), warna: DN_LAIN });
  return { seg: seg, total: total, warna: function (id) { return warna[id] || DN_LAIN; } };
}
function donatHtml(d) {
  var r = 97, keliling = 2 * Math.PI * r, off = 0, celah = d.seg.length > 1 ? 2.5 : 0;
  var isi = d.seg.map(function (x) {
    var p = x.total / d.total * keliling, garis = Math.max(1.5, p - celah), mulai = off + celah / 2;
    off += p;
    return '<circle class="dn-seg" data-dn="' + esc(x.id) + '" role="button" tabindex="0" aria-pressed="false" aria-label="' + esc(x.nama + ', ' + rp(x.total)) + '" cx="112" cy="112" r="' + r + '" stroke="' + x.warna +
      '" stroke-dasharray="' + garis.toFixed(2) + ' ' + (keliling - garis).toFixed(2) + '" stroke-dashoffset="' + (-mulai).toFixed(2) + '"/>';
  }).join('');
  return '<div class="dn"><svg viewBox="0 0 224 224" role="group" aria-label="Pengeluaran per kategori"><circle class="dn-alas" cx="112" cy="112" r="' + r + '"/>' + isi + '</svg>' +
    '<div class="dn-mid" aria-live="polite"><small></small><b class="num"></b><small></small></div></div>';
}
function donatPasang(box, d, konteks) {
  if (DN.konteks !== konteks) { DN.konteks = konteks; DN.pilih = ''; }
  var svg = $('.dn svg', box), mid = $('.dn-mid', box).children;
  function lukis() {
    var x = d.seg.filter(function (s) { return s.id === DN.pilih; })[0];
    if (!x) DN.pilih = '';
    var n = x ? x.total : d.total, persen = x ? x.total / d.total * 100 : 0;
    mid[0].textContent = x ? x.nama : 'Pengeluaran';
    mid[1].textContent = n >= 1e9 ? 'Rp ' + compact(n) : rp(n);
    mid[2].textContent = x ? (persen < 1 ? '<1' : Math.round(persen)) + '% dari total' : d.seg.length ? 'Ketuk warnanya' : 'Belum ada pengeluaran';
    $$('[data-dn]', svg).forEach(function (c) {
      var on = c.getAttribute('data-dn') === DN.pilih;
      c.classList.toggle('redup', !!x && !on); c.setAttribute('aria-pressed', String(on));
    });
  }
  function pilih(id) { DN.pilih = DN.pilih === id ? '' : id; lukis(); }
  // Ketukan dihitung dari sudutnya, bukan dari garisnya, jadi area ketuk lebih lebar dari cincinnya. Ketuk tengah = kembali ke total.
  svg.addEventListener('click', function (e) {
    var k = svg.getBoundingClientRect(), x = e.clientX - k.left - k.width / 2, y = e.clientY - k.top - k.height / 2;
    var jari = Math.sqrt(x * x + y * y) / k.width * 224;
    if (jari < 70) { DN.pilih = ''; lukis(); return; }
    if (jari > 124 || !d.seg.length) return;
    var pos = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1 * d.total, i = 0;
    while (i < d.seg.length - 1 && pos >= d.seg[i].total) { pos -= d.seg[i].total; i++; }
    pilih(d.seg[i].id);
  });
  svg.addEventListener('keydown', function (e) {
    var id = e.target.getAttribute('data-dn');
    if (id && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pilih(id); }
  });
  lukis();
}
function compact(n) {
  var a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toFixed(1).replace('.', ',') + ' M';
  if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace('.', ',') + ' jt';
  if (a >= 1e3) return Math.round(n / 1e3) + ' rb';
  return fmt(n);
}
function walletsHtml(bukuSel) {
  var d = db(), saldo = (S.boot && S.boot.saldo) || {};
  var ks = d.Kantong.filter(function (k) { return C.bool(k.aktif) && (bukuSel === 'all' || k.buku === bukuSel); });
  if (!ks.length) return '<div class="list"><div class="empty">Belum ada kantong.</div></div>';
  var total = 0;
  var rows = ks.map(function (k) {
    var v = saldo[k.id] || 0; total += v;
    var sub = C.isSaldoKhusus(k) ? 'Saldo khusus' : k.jenis + (k.jenis === 'Kredit' && k.limit ? ', sisa limit ' + rp(k.limit + v) : '');
    if (bukuSel === 'all') sub = (bukuById(k.buku) || {}).nama + ', ' + sub;
    return '<button class="wallet" data-kantong="' + esc(k.id) + '"><span class="ic" style="width:10px;height:10px;border-radius:3px;background:' + bukuColor(k.buku) + '"></span><span class="main"><span class="t1" style="display:block">' + esc(k.nama) + '</span><span class="t2">' + esc(sub) + '</span></span><span class="amt num' + (v < 0 ? ' neg' : '') + '">' + rp(v) + '</span></button>';
  }).join('');
  return '<div class="list">' + rows + '</div><div class="total-row"><span>Total bersih</span><span class="num" style="color:var(--text);font-weight:700">' + rp(total) + '</span></div>';
}
function bindNav(el, render) {
  $$('[data-buku]', el).forEach(function (b) { b.addEventListener('click', function () { S.bukuView = b.getAttribute('data-buku'); render(); }); });
  $$('[data-month]', el).forEach(function (b) { b.addEventListener('click', function () { S.bulan = shiftMonth(S.bulan, +b.getAttribute('data-month')); render(); }); });
}
function readonlyNote() {
  if (S.bukuView === 'all' || canWrite(S.bukuView)) return '';
  var b = bukuById(S.bukuView);
  return '<div class="readonly-note">' + ICON.lock + '<span>Buku ' + esc(b ? b.nama : '') + ' hanya bisa kamu lihat.</span></div>';
}
// ---------- satu garis dibagi per dompet (tampilan Semua) ----------
function dompetBagian(perBuku) {
  return db().Buku.filter(function (b) { return perBuku[b.id] > 0; }).sort(function (a, b) { return perBuku[b.id] - perBuku[a.id]; })
    .map(function (b) { return { nama: b.nama, warna: bukuColor(b.id), total: perBuku[b.id] }; });
}
function meterDompet(perBuku, penuh) {   // penuh = angka yang mewakili garis 100%
  return '<span class="meter bagi" aria-hidden="true">' + dompetBagian(perBuku).map(function (x) {
    return '<i style="--c:' + x.warna + ';width:' + (penuh ? x.total / penuh * 100 : 0).toFixed(2) + '%"></i>';
  }).join('') + '</span>';
}
function ketDompet(perBuku) {
  return '<span class="bagi-ket">' + dompetBagian(perBuku).map(function (x) {
    return '<span><i style="background:' + x.warna + '"></i>' + esc(x.nama) + ' <b class="num">' + rp(x.total) + '</b></span>';
  }).join('') + '</span>';
}
// budget di tampilan Semua: hanya dibandingkan dengan belanja dompet yang punya budget kategori itu
function budgetDompet(k) {
  var pakai = 0, tanpa = 0, nama = [];
  db().Buku.forEach(function (b) { if (k.budBuku[b.id]) { pakai += k.perBuku[b.id] || 0; nama.push(b.nama); } else tanpa += k.perBuku[b.id] || 0; });
  return { budget: k.budget, sisa: k.budget - pakai, over: pakai > k.budget, semua: !tanpa, ket: 'Budget ' + rp(k.budget) + (tanpa ? ' untuk ' + nama.join(' & ') : '') };
}
var RingkasanView = {
  render: function (el) {
    if (S.sub && S.sub.type === 'cat') return CatDetail.render(el);
    var self = this;
    el.innerHTML = fiturHead(longToday()) + bukuTabs(true) + monthBar() + '<div id="rk"></div>';
    bindNav(el, function () { self.render(el); });
    this.update(el);
  },
  update: function (el) {
    if (S.sub && S.sub.type === 'cat') return CatDetail.render(el);
    var box = $('#rk', el); if (!box) return this.render(el);
    var m = ensureMonth(S.bulan);
    if (!m) { box.innerHTML = skeleton(5); return; }
    var d = db(), s = C.summarize(d, m.transaksi, m.budget, S.bukuView);
    var used = s.budgetTotal ? Math.min(1, s.pengeluaran / s.budgetTotal) : 0;
    // transfer internal (termasuk setoran ke dompet bersama) tidak masuk pengeluaran, grafik, maupun budget
    // Semua: kategori bernama sama dari tiap dompet jadi satu baris, garisnya dibagi per dompet
    var semua = S.bukuView === 'all', perKat = semua ? C.gabungKategori(s.perKategori) : s.perKategori, perMasuk = semua ? C.gabungKategori(s.perMasuk) : s.perMasuk;
    var dn = donatData(perKat, s.pengeluaran);
    var extra = [];
    if (s.transferMasuk) extra.push(['Transfer masuk (tidak dihitung)', '+' + fmt(s.transferMasuk)]);
    if (s.transferKeluar) extra.push(['Transfer keluar (tidak dihitung)', '−' + fmt(s.transferKeluar)]);
    if (s.dariSaldo) extra.push(['Dipakai dari saldo khusus (tidak dijumlah lagi)', fmt(s.dariSaldo)]);
    if (s.reimburseMenunggu) extra.push(['Menunggu reimburse (sudah dihitung)', fmt(s.reimburseMenunggu)]);
    if (s.reimburseDiganti) extra.push(['Reimburse sudah diganti (tetap dihitung)', fmt(s.reimburseDiganti)]);
    if (s.reimburse) extra.push(['Reimburse dibayar pihak luar (tidak dihitung)', fmt(s.reimburse)]);
    box.innerHTML = readonlyNote() + '<div id="rk-dep"></div><div id="rk-tal"></div><div id="rk-reim"></div>' +
      '<div class="card dn-card">' + donatHtml(dn) +
      '<dl class="dn-stats"><div><dt>Pemasukan</dt><dd class="num in">' + rp(s.pemasukan) + '</dd></div>' +
      '<div><dt>Pengeluaran</dt><dd class="num">' + rp(s.pengeluaran) + '</dd></div>' +
      '<div><dt>Selisih</dt><dd class="num' + (s.selisih < 0 ? ' over' : '') + '">' + rp(s.selisih) + '</dd></div></dl></div>' +
      (extra.length ? '<div class="list" style="margin-top:12px">' + extra.map(function (x) { return '<div class="wallet" style="min-height:44px;padding:10px 0"><span class="main muted" style="font-size:13px">' + x[0] + '</span><span class="num" style="font-size:14px;font-weight:600">' + x[1] + '</span></div>'; }).join('') + '</div>' : '') +
      '<section class="section"><div class="card"><div class="budget-head"><span class="muted">Sisa budget</span><span class="big num' + (s.sisaBudget < 0 ? ' over' : '') + '">' + (s.budgetTotal ? rp(s.sisaBudget) : '-') + '</span></div>' +
      (s.budgetTotal ? '<div class="meter' + (s.sisaBudget < 0 ? ' over' : '') + '"><i style="width:' + (used * 100).toFixed(1) + '%"></i></div><div class="budget-foot"><span>Terpakai ' + Math.round(s.pengeluaran / s.budgetTotal * 100) + '%</span><span>Budget ' + rp(s.budgetTotal) + '</span></div>'
        : '<div class="faint" style="font-size:13px">Belum ada budget untuk bulan ini. Atur di Pengaturan, Budget bulanan.</div>') + '</div></section>' +
      '<section class="section"><div class="section-h"><h2>Per kategori</h2><span class="aside">ketuk untuk rincian</span></div><div class="list">' +
      (perKat.length ? perKat.map(function (k) {
        var ratio = k.budget ? Math.min(1, k.total / k.budget) : (s.pengeluaran ? k.total / s.pengeluaran : 0);
        var over = k.budget && k.total > k.budget, bd = semua && k.budget ? budgetDompet(k) : null;
        if (bd) over = bd.over;
        return '<button class="cat" data-cat="' + esc(k.id) + '" style="--c:' + dn.warna(k.id) + '"><span class="cat-top"><span class="dot"></span><span class="name">' + esc(k.nama) + '</span><span class="pct num">' + Math.round(k.pct * 100) + '%</span><span class="val num">' + rp(k.total) + '</span></span>' +
          (semua ? meterDompet(k.perBuku, bd && bd.semua ? Math.max(k.budget, k.total) : s.pengeluaran) + ketDompet(k.perBuku) :
          '<span class="meter' + (over ? ' over' : '') + '" style="display:block"><i style="width:' + (ratio * 100).toFixed(1) + '%"></i></span>') +
          '<span class="cat-sub"><span>' + (bd ? esc(bd.ket) : k.budget ? 'Budget ' + rp(k.budget) : 'Tanpa budget') + (k.sub && k.sub.length > 1 ? ' · ' + k.sub.length + ' sub' : '') + '</span>' +
          (k.budget ? '<span class="' + (over ? 'over' : '') + '">' + (over ? 'Lewat ' + rp(-(bd || k).sisa) : 'Sisa ' + rp((bd || k).sisa)) + '</span>' : '<span></span>') + '</span></button>';
      }).join('') : '<div class="empty">Belum ada pengeluaran.</div>') + '</div></section>' +
      (perMasuk.length ? '<section class="section"><div class="section-h"><h2>Pemasukan</h2></div><div class="list">' + perMasuk.map(function (k) {
        return '<button class="cat" data-cat="' + esc(k.id) + '" style="--c:' + k.warna + '"><span class="cat-top"' + (semua ? '' : ' style="margin:0"') + '><span class="dot"></span><span class="name">' + esc(k.nama) + '</span><span class="val num" style="color:var(--in)">' + rp(k.total) + '</span></span>' +
          (semua ? meterDompet(k.perBuku, s.pemasukan) + ketDompet(k.perBuku) : '') + '</button>';
      }).join('') + '</div></section>' : '') +
      '<div id="rk-saldo"></div><section class="section"><div class="section-h"><h2>Saldo kantong</h2><span class="aside">saat ini</span></div>' + walletsHtml(S.bukuView) + '</section>';
    donatPasang(box, dn, S.bukuView + '|' + S.bulan);
    renderDeposit($('#rk-dep', box), S.bukuView);
    renderTalangan($('#rk-tal', box), S.bukuView);
    renderReimburse($('#rk-reim', box), S.bukuView);
    renderSaldoKhusus($('#rk-saldo', box), S.bukuView);
    $$('[data-cat]', box).forEach(function (b) { b.addEventListener('click', function () { goSub({ type: 'cat', id: b.getAttribute('data-cat') }); }); });
    $$('[data-kantong]', box).forEach(function (b) { b.addEventListener('click', function () { openKantongSheet(C.byId(db().Kantong)[b.getAttribute('data-kantong')]); }); });
  }
};

// rincian per sub-kategori (hanya kalau kategori ini induk & transaksinya tersebar ke sub)
function rincianSubHtml(id, list, total) {
  var per = {};
  list.forEach(function (t) { per[t.kategori] = (per[t.kategori] || 0) + t.nominal; });
  var ids = Object.keys(per);
  if (!ids.length || (ids.length === 1 && ids[0] === id)) return '';
  return '<section class="section"><div class="section-h"><h2>Per sub-kategori</h2></div><div class="list">' + ids.sort(function (a, b) { return per[b] - per[a]; }).map(function (kid) {
    var k = kategoriOf(kid) || { nama: kid, warna: '#94A3B8' };
    var pct = total ? per[kid] / total : 0;
    return '<div class="cat" style="--c:' + k.warna + '"><span class="cat-top"><span class="dot"></span><span class="name">' + esc(kid === id ? k.nama + ' (umum)' : k.nama) + '</span><span class="pct num">' + Math.round(pct * 100) + '%</span><span class="val num">' + rp(per[kid]) + '</span></span>' +
      '<span class="meter" style="display:block"><i style="width:' + (pct * 100).toFixed(1) + '%"></i></span></div>';
  }).join('') + '</div></section>';
}
var CatDetail = {
  render: function (el) {
    var id = S.sub.id, k = kategoriOf(id) || { nama: 'Tanpa kategori', warna: '#94A3B8', tipe: 'Pengeluaran' };
    el.innerHTML = pageHead('<span style="display:inline-block;width:12px;height:12px;border-radius:4px;margin-right:10px;vertical-align:middle;background:' + k.warna + '"></span>' + esc(k.nama),
      monthName(S.bulan) + ', buku ' + esc(S.bukuView === 'all' ? 'semua' : (bukuById(S.bukuView) || {}).nama), '', 'href="#" data-back aria-label="Kembali ke Ringkasan"') + '<div id="cd"></div>';
    $('[data-back]', el).addEventListener('click', function (e) { e.preventDefault(); backSub(); });
    var m = ensureMonth(S.bulan), box = $('#cd', el);
    if (!m) { box.innerHTML = skeleton(4); return; }
    var d = db();
    // induk: ikut transaksi semua sub-nya
    var kmapD = C.byId(d.Kategori);
    // tampilan Semua: ikut kategori bernama sama dari dompet lain
    var ring = S.bukuView === 'all' ? C.summarize(d, m.transaksi, m.budget, 'all') : null;
    var gab = ring && C.gabungKategori(k.tipe === 'Pemasukan' ? ring.perMasuk : ring.perKategori).filter(function (x) { return x.ids.indexOf(id) >= 0; })[0];
    var ids = gab ? gab.ids : [id];
    var semua = m.transaksi.filter(function (t) { return !C.isPenanda(t) && (t.kategori === id || ids.indexOf(C.indukDari(kmapD, t.kategori)) >= 0) && (S.bukuView === 'all' || C.bukuBiaya(d, t) === S.bukuView); });
    var dihitung = function (t) { return t.tipe === 'Pemasukan' || isCounted(t); };
    // filter per dompet: hanya dompet yang punya transaksi di kategori ini bulan ini
    var perDompet = {}, urutDompet = [];
    semua.forEach(function (t) {
      if (!perDompet.hasOwnProperty(t.kantong)) { perDompet[t.kantong] = 0; urutDompet.push(t.kantong); }
      if (dihitung(t)) perDompet[t.kantong] += t.nominal;
    });
    urutDompet.sort(function (a, b) { return perDompet[b] - perDompet[a]; });
    var fk = S.sub.kantong && perDompet.hasOwnProperty(S.sub.kantong) ? S.sub.kantong : '';
    var list = fk ? semua.filter(function (t) { return t.kantong === fk; }) : semua;
    var total = list.filter(dihitung).reduce(function (s, t) { return s + t.nominal; }, 0);
    var totalSemua = semua.filter(dihitung).reduce(function (s, t) { return s + t.nominal; }, 0);
    var bud = 0;
    // budget berlaku per kategori, bukan per dompet: meter hanya tampil tanpa filter
    if (!fk) Object.keys(m.budget || {}).forEach(function (b) { if (S.bukuView === 'all' || b === S.bukuView) bud += (m.budget[b].items || {})[id] || 0; });
    var over = bud && total > bud, bagi = {};
    list.forEach(function (t) { if (dihitung(t)) { var b = C.bukuBiaya(d, t); bagi[b] = (bagi[b] || 0) + t.nominal; } });
    var bd = gab && gab.budget && !fk ? budgetDompet(gab) : null;
    var chips = urutDompet.length > 1 ? '<div class="chips" style="margin-bottom:12px" role="group" aria-label="Filter dompet">' +
      '<button type="button" class="chip" data-fk="" aria-pressed="' + !fk + '">Semua dompet</button>' +
      urutDompet.map(function (kid) {
        return '<button type="button" class="chip" data-fk="' + esc(kid) + '" aria-pressed="' + (fk === kid) + '">' + esc(kantongLabel(kid)) + ' <span class="num" style="opacity:.7">' + compact(perDompet[kid]) + '</span></button>';
      }).join('') + '</div>' : '';
    box.innerHTML = chips + '<div class="card"><div class="budget-head"><span class="muted">' + (k.tipe === 'Pemasukan' ? 'Total masuk' : 'Total keluar') + '</span><span class="big num">' + rp(total) + '</span></div>' +
      (gab ? meterDompet(bagi, bd && bd.semua ? Math.max(bd.budget, total) : total) + ketDompet(bagi) +
        (bd ? '<div class="budget-foot"><span>' + esc(bd.ket) + '</span><span style="' + (bd.over ? 'color:var(--over)' : '') + '">' + (bd.over ? 'Lewat ' + rp(-bd.sisa) : 'Sisa ' + rp(bd.sisa)) + '</span></div>' : '')
      : bud ? '<div class="meter' + (over ? ' over' : '') + '" style="--c:' + k.warna + '"><i style="width:' + (Math.min(1, total / bud) * 100).toFixed(1) + '%"></i></div>' +
        '<div class="budget-foot"><span>Budget ' + rp(bud) + '</span><span style="' + (over ? 'color:var(--over)' : '') + '">' + (over ? 'Lewat ' + rp(total - bud) : 'Sisa ' + rp(bud - total)) + '</span></div>' : '') +
      '<div class="budget-foot"><span>' + list.length + ' transaksi' + (fk ? ' di ' + esc(kantongLabel(fk)) : '') + '</span><span>' +
        (fk && totalSemua ? Math.round(total / totalSemua * 100) + '% dari ' + rp(totalSemua) : '') + '</span></div></div>' + rincianSubHtml(id, list.filter(dihitung).map(function (t) { return ids.indexOf(t.kategori) >= 0 ? Object.assign({}, t, { kategori: id }) : t; }), total) + txGroups(list, S.bukuView);
    $$('[data-fk]', box).forEach(function (b) {
      b.addEventListener('click', function () { S.sub.kantong = b.getAttribute('data-fk'); CatDetail.render(el); });
    });
    bindTxRows(box);
  }
};

// ---------- Riwayat ----------
// Cari nominal: angka dicocokkan dari depan dalam format ribuan, jadi "50" = 50.000 / 500.000, "50.000" = 50.000 (bukan 500.000).
// "50rb", "1,5jt" = persis. Bukan nominal (mis. "bensin", "12/12") = null.
function cocokNominal(q) {
  var s = String(q || '').trim().toLowerCase().replace(/^rp\.?\s*/, ''), m = /^(\d+(?:[.,]\d+)?)\s*(rb|ribu|k|jt|juta)$/.exec(s);
  if (m) {
    var nilai = Math.round(parseFloat(m[1].replace(',', '.')) * (m[2].charAt(0) === 'j' ? 1e6 : 1e3));
    return function (n) { return n === nilai; };
  }
  if (!/^\d[\d.,\s]*$/.test(s)) return null;
  var awal = fmt(Number(s.replace(/,\d{0,2}$/, '').replace(/\D/g, '')));
  return function (n) { return fmt(n).indexOf(awal) === 0; };
}
var RiwayatView = {
  q: '', onlyWait: false,
  render: function (el) {
    var self = this;
    el.innerHTML = fiturHead(longToday()) + bukuTabs(true) + monthBar() +
      '<div><input class="input" id="q" type="search" placeholder="Cari catatan, kategori, nominal" value="' + esc(this.q) + '" aria-label="Cari keterangan, kategori, atau nominal"></div>' +
      '<div class="chips wrap" style="margin-top:10px"><button type="button" class="chip" id="rw-wait" aria-pressed="' + this.onlyWait + '">Menunggu reimburse</button></div>' +
      '<div id="rw"></div>';
    bindNav(el, function () { self.render(el); });
    $('#q', el).addEventListener('input', function (e) { self.q = e.target.value; self.update(el); });
    $('#rw-wait', el).addEventListener('click', function () { self.onlyWait = !self.onlyWait; this.setAttribute('aria-pressed', String(self.onlyWait)); self.update(el); });
    this.update(el);
  },
  update: function (el) {
    var box = $('#rw', el); if (!box) return this.render(el);
    var m = ensureMonth(S.bulan);
    if (!m) { box.innerHTML = skeleton(6); return; }
    var d = db(), q = this.q.trim().toLowerCase(), nominal = cocokNominal(q);
    var lewat = txLewatBudget(m.transaksi.filter(function (t) { return C.txInBuku(d, t, S.bukuView); }), m.budget, S.bukuView);
    var list = m.transaksi.filter(function (t) {
      if (!C.txInBuku(d, t, S.bukuView)) return false;
      if (RiwayatView.onlyWait && reimStatus(t) !== 'wait') return false;
      if (!q || (nominal && nominal(t.nominal))) return true;
      var k = kategoriOf(t.kategori);
      return (t.keterangan + ' ' + (k ? k.nama : '') + ' ' + kantongLabel(t.kantong)).toLowerCase().indexOf(q) >= 0;
    });
    box.innerHTML = readonlyNote().replace('class="readonly-note"', 'class="readonly-note" style="margin:16px 0 0"') +
      (q && !list.length ? '<div class="list" style="margin-top:16px">' + emptyIl('kosong-pencarian', 'Tidak ada "' + esc(this.q.trim()) + '" di ' + monthName(S.bulan) + '.') + '</div>' : txGroups(list, S.bukuView, lewat));
    bindTxRows(box);
  }
};
