/* Kantong — Tab Catat (halaman awal Kantong).
   Skrip biasa (bukan modul): nama top-level dipakai bersama file js/ lain. Urutan muat ada di tiap index.html halaman. */
'use strict';

// ---------- Catat (home) ----------
var HomeView = {
  render: function (el) {
    if (S.sub && S.sub.type === 'mutasi') return MutasiView.render(el);   // cocokkan mutasi bank (kantong/mutasi.js)
    // belum ada manajer keuangan / buku masih kosong: tampilkan onboarding dulu (kantong/template.js)
    var g = kantongGate();
    this.gate = g ? g.kind : '';
    if (g) {
      el.innerHTML = fiturHead(longToday()) + menungguTemplateHtml() + '<div id="tpl-box">' + g.html + '</div>';
      g.bind($('#tpl-box', el));
      return;
    }
    el.innerHTML = fiturHead(longToday()) + menungguTemplateHtml() +
      '<div id="home-budget"></div><div id="home-topup"></div>' + tambahanHtml() +
      '<section class="section"><div class="entry" id="entry"></div></section>' + mutasiPintuHtml() +
      '<div id="home-saldo"></div><div id="home-deposit"></div><div id="home-utang"></div><div id="home-reim"></div>' +
      '<section class="section"><div class="section-h"><h2>Catatan hari ini</h2><span class="aside" id="today-total"></span></div><div id="today"></div></section>';
    txForm($('#entry', el), null, { allowAdd: true });
    this.update(el);
  },
  update: function (el) {
    if (S.sub && S.sub.type === 'mutasi') return MutasiView.update(el);
    var g = kantongGate();
    if ((g ? g.kind : '') !== (this.gate || '')) return this.render(el);
    if (g) return;   // jangan gambar ulang wizard saat sinkron (isian bisa hilang)
    var m = ensureMonth(thisMonth());
    var budgetEl = $('#home-budget', el), todayEl = $('#today', el);
    if (!m) { budgetEl.innerHTML = '<div class="skeleton"></div>'; todayEl.innerHTML = skeleton(2); return; }
    var d = db(), user = me();
    var mine = C.writableBuku(d, user);
    budgetEl.innerHTML = '<div class="hero"><div class="section-h" style="margin:0 0 14px"><h2>Jatah ' + BULAN[new Date().getMonth()] + ' tinggal segini</h2></div>' +
      mine.map(function (b, i) {
        var s = C.summarize(d, m.transaksi, m.budget, b.id);
        var used = s.budgetTotal ? Math.min(1, s.pengeluaran / s.budgetTotal) : 0;
        return '<div style="' + (i ? 'margin-top:16px' : '') + '"><div class="budget-head"><span class="muted" style="display:flex;align-items:center;gap:8px"><span class="dot" style="width:8px;height:8px;border-radius:50%;background:' + bukuColor(b.id) + '"></span>' + (b.tipe === 'Bersama' ? esc(b.nama) : 'Pribadi') + '</span>' +
          '<span class="big num' + (s.sisaBudget < 0 ? ' over' : '') + '" style="font-size:18px">' + (s.budgetTotal ? rp(s.sisaBudget) : '<span class="faint" style="font-size:13px;font-weight:500">Budget belum diatur</span>') + '</span></div>' +
          (s.budgetTotal ? '<div class="meter' + (s.sisaBudget < 0 ? ' over' : '') + '" style="--c:' + bukuColor(b.id) + '"><i style="width:' + (used * 100).toFixed(1) + '%"></i></div>' +
          '<div class="budget-foot"><span>Terpakai ' + rp(s.pengeluaran) + '</span><span>dari ' + rp(s.budgetTotal) + '</span></div>' : '') + '</div>';
      }).join('') + '</div>';
    var t = todayISO();
    var list = m.transaksi.filter(function (x) { return x.tanggal === t && mine.some(function (b) { return C.txInBuku(d, x, b.id); }); });
    var out = list.reduce(function (s, x) { return s + (isCounted(x) ? x.nominal : 0); }, 0);
    $('#today-total', el).textContent = out ? 'Keluar ' + rp(out) : '';
    todayEl.innerHTML = list.length ? '<div class="list">' + list.sort(function (a, b) { return String(b.dibuat || '9').localeCompare(String(a.dibuat || '9')); })
      .map(function (x) { return txRow(x, null); }).join('') + '</div>' : '<div class="list">' + emptyIl('kosong-transaksi', 'Hari ini masih bersih. Catat jajan pertamamu di atas.', { size: 'sm' }) + '</div>';
    bindTxRows(todayEl);
    renderTopupIngat($('#home-topup', el));
    renderSaldoKhusus($('#home-saldo', el));
    renderDeposit($('#home-deposit', el), null);
    renderTalangan($('#home-utang', el), null);
    var waits = reimTunggu().filter(function (x) { return canWrite(x.buku); });   // semua bulan, bukan hanya yang sudah dimuat
    var re = $('#home-reim', el);
    re.innerHTML = waits.length ? '<section class="section"><div class="section-h"><h2>Menunggu reimburse</h2><span class="aside">' + rp(waits.reduce(function (s, x) { return s + x.nominal; }, 0)) + '</span></div><div class="list">' +
      waits.slice(0, 5).map(function (x) { return txRow(x, null); }).join('') + '</div>' + (waits.length > 5 ? '<p class="faint" style="font-size:12px;text-align:center">+' + (waits.length - 5) + ' lainnya, lihat di Riwayat</p>' : '') + '</section>' : '';
    bindTxRows(re);
  }
};

// kartu pintu masuk: [kelas (kantong.css), keterangan, ilustrasi 96x72 satu warna aksen berlapis opacity]
var PINTU = {
  // pouch serut dengan uang kertas & koin yang menyembul
  kantong_mini: ['mini', 'Trip & acara',
    '<ellipse cx="50" cy="68" rx="38" ry="3" opacity=".18"/>' +
    '<rect x="32" y="3" width="20" height="26" rx="2.5" opacity=".45" transform="rotate(-14 42 16)"/><path d="M37 8l8-2" stroke="var(--br-agenda-bg)" stroke-width="2" stroke-linecap="round"/>' +
    '<circle cx="58" cy="12" r="11" fill="var(--br-agenda-bg)"/><circle cx="58" cy="12" r="10" opacity=".8"/><path d="M58 7.5v9" stroke="var(--br-agenda-bg)" stroke-width="2.5" stroke-linecap="round"/>' +
    '<path d="M33 17q17 7 34 0l-4 12H37z" fill="var(--br-agenda-bg)"/><path d="M33 17q17 7 34 0l-4 12H37z" opacity=".55"/>' +
    '<path d="M37 30h26c13 8 20 19 18 30-1 6-5 8-11 8H30c-6 0-10-2-11-8-2-11 5-22 18-30z" fill="var(--br-agenda-bg)"/>' +
    '<path d="M37 30h26c13 8 20 19 18 30-1 6-5 8-11 8H30c-6 0-10-2-11-8-2-11 5-22 18-30z" opacity=".75"/>' +
    '<rect x="33" y="26" width="34" height="6" rx="3"/>' +
    '<path d="M66 29c8-1 12 3 11 10" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><circle cx="77" cy="42" r="3"/>' +
    '<path d="M36 46h28v8c0 5-6 8-14 8s-14-3-14-8z" fill="none" stroke="var(--br-agenda-bg)" stroke-width="2" stroke-dasharray="4 3" stroke-linejoin="round"/>'],
  // brankas dengan roda kunci + batang emas & koin di sampingnya
  brangkas: ['brangkas', 'Investasi',
    '<ellipse cx="48" cy="69" rx="44" ry="2.6" opacity=".18"/>' +
    '<rect x="36" y="62" width="9" height="7" rx="2"/><rect x="77" y="62" width="9" height="7" rx="2"/>' +
    '<rect x="30" y="4" width="62" height="60" rx="8" fill="var(--br-komit-bg)"/><rect x="30" y="4" width="62" height="60" rx="8" opacity=".75"/>' +
    '<rect x="37" y="11" width="48" height="46" rx="4" fill="none" stroke="var(--br-komit-bg)" stroke-width="2"/>' +
    '<circle cx="61" cy="34" r="14" fill="var(--br-komit-bg)"/><circle cx="61" cy="34" r="9.5" fill="none" stroke="currentColor" stroke-width="2.5"/>' +
    '<path d="M61 21v26M48 34h26M52 25l18 18M70 25L52 43" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><circle cx="61" cy="34" r="4.5"/>' +
    '<path d="M8 58h20l4 11H4z" fill="var(--br-komit-bg)"/><path d="M8 58h20l4 11H4z" opacity=".9"/>' +
    '<path d="M13 46h20l4 11H9z" fill="var(--br-komit-bg)"/><path d="M13 46h20l4 11H9z"/><path d="M17 50h12" stroke="var(--br-komit-bg)" stroke-width="2" stroke-linecap="round"/>']
};
// Pintu masuk fitur tambahan (Kantong Mini, Brangkas). Kosong kalau keduanya mati (bawaan), tampilan Catat tidak berubah.
function tambahanHtml() {
  var f = S.boot && S.boot.fitur, on = (Fitur.TAMBAHAN || []).filter(function (x) { return C.fiturAktif(f || null, x.id); });
  if (!on.length) return '';
  return '<section class="section"><div class="pintu-row">' + on.map(function (x) {
    var p = PINTU[x.id] || ['', '', ''];
    return '<a class="pintu ' + p[0] + '" href="' + esc(x.path.replace(/^kantong\//, '')) + '"><b>' + esc(x.nama) + '</b><small>' + p[1] + '</small>' +
      '<svg viewBox="0 0 96 72" fill="currentColor" aria-hidden="true" focusable="false">' + p[2] + '</svg></a>';
  }).join('') + '</div></section>';
}

// ---------- daftar halaman Kantong (shared/shell.js) ----------
daftarHalaman('kantong', [['home', 'Catat', HomeView], ['ringkasan', 'Ringkasan', RingkasanView], ['riwayat', 'Riwayat', RiwayatView]]);
