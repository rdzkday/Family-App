/* Beranda (index.html): pintasan & kartu ringkasan untuk fitur yang aktif (registry di shared/fitur.js).
   Skrip biasa (bukan modul): nama top-level dipakai bersama file js/ lain. Urutan muat ada di tiap index.html halaman. */
'use strict';

// ================= Beranda (index.html) =================
// Tiap kartu milik satu fitur dan hanya digambar kalau fitur itu aktif (lihat BERANDA_KARTU).
// Ikon gear → halaman Pengaturan (/pengaturan/). Memakai state, antrean offline, dan sheet yang sama dengan Kantong.
var MOODS = [['berat', 'Berat', '#F87171', 'M8 16.5c1.2-1.6 2.5-2.3 4-2.3s2.8.7 4 2.3'], ['lelah', 'Lelah', '#FB923C', 'M8.5 15.5c1-.7 2.2-1 3.5-1s2.5.3 3.5 1'],
  ['biasa', 'Biasa', '#FCD34D', 'M8.5 15h7'], ['baik', 'Baik', '#86EFAC', 'M8.5 14.5c1 .8 2.2 1.2 3.5 1.2s2.5-.4 3.5-1.2'], ['senang', 'Senang', '#7DD3A8', 'M8 13.5c1 2 2.4 3 4 3s3-1 4-3']];
function moodSvg(m) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 9.8v.4M15 9.8v.4"/><path d="' + m[3] + '"/></svg>';
}
function sapaan() { var h = new Date().getHours(); return h < 11 ? 'Pagi' : h < 15 ? 'Siang' : h < 18 ? 'Sore' : 'Malam'; }
function nowLocal() { return todayISO() + 'T' + nowHM(); }
function bukuRT() { return db().Buku.filter(function (b) { return b.tipe === 'Bersama'; })[0] || null; }
// khusus: false = uang yang bebas dipakai (tanpa saldo khusus), true = hanya saldo khusus
function saldoBuku(bukuId, khusus) {
  var saldo = (S.boot && S.boot.saldo) || {};
  return db().Kantong.filter(function (k) { return C.bool(k.aktif) && k.buku === bukuId && C.isSaldoKhusus(k) === !!khusus; })
    .reduce(function (s, k) { return s + (saldo[k.id] || 0); }, 0);
}
// Tombol muat ulang di header Beranda: kirim antrean & ambil data terbaru, cek versi web baru (service worker), lalu reload.
// sw.js network-first, jadi reload online selalu memuat file terbaru dari server.
var IKON_MUAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4.5h-4.5"/></svg>';
function muatUlang(btn) {
  if (btn.disabled) return;
  if (navigator.onLine === false) { toast('Sedang offline. Muat ulang saat sudah tersambung.', true); return; }
  btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.classList.add('muat');
  var swBaru = ('serviceWorker' in navigator) ? navigator.serviceWorker.getRegistration()
    .then(function (r) { return r && r.update(); }).catch(function () {}) : Promise.resolve();
  var batas = new Promise(function (ok) { setTimeout(ok, 8000); });
  Promise.race([Promise.all([swBaru, sync()]), batas]).then(function () { location.reload(); });
}
function brSisa(menit) {
  if (menit <= 0) return 'Sedang berlangsung';
  if (menit < 60) return menit + ' menit lagi';
  var j = Math.floor(menit / 60), m = menit % 60;
  return j + ' jam' + (m >= 10 ? ' ' + m + ' mnt' : '') + ' lagi';
}
function brTanggal(t) {
  var d = dateObj(t.tanggal);
  return HARI_P[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN[d.getMonth()].slice(0, 3) + (t.jam ? ' · ' + t.jam.replace(':', '.') : ' · seharian');
}
function openTxBaru() {
  openSheet('Catat transaksi', function (sh) { txForm(sh.el, null, { onDone: function () { sh.close(); } }); });
}

var BerandaView = {
  add: { tipe: 'todo', pemilik: '' },
  mood: '',
  render: function (el) {
    var self = this, user = me();
    var cari = function (id) { return $('#' + id, el); };
    var aktif = Fitur.daftar();
    var kartu = function (kolom) {
      return BERANDA_KARTU.filter(function (k) { return k.kolom === kolom && Fitur.aktif(k.fitur); }).map(function (k) { return k.html; }).join('');
    };
    var main = kartu('main'), side = kartu('side');
    el.innerHTML = '<div class="br-wrap">' +
      '<header class="br-head"><div><div class="br-date">' + esc(longToday()) + ' ' + new Date().getFullYear() + '</div><h1>' + sapaan() + ', ' + esc(user.nama) + '</h1></div>' +
      (S.conn.mode === 'demo' ? '<div class="br-who" role="group" aria-label="Lihat sebagai (mode demo)">' + db().Users.map(function (u) {
        return '<button type="button" data-who="' + esc(u.id) + '" aria-pressed="' + (u.id === user.id) + '" aria-label="Lihat sebagai ' + esc(u.nama) + '">' + esc(u.nama.charAt(0)) + '</button>';
      }).join('') + '</div>' : '') + '<div class="br-aksi"><button type="button" class="br-gear br-muat" id="br-muat" aria-label="Muat ulang ke versi terbaru" title="Muat ulang">' + IKON_MUAT + '</button>' +
      '<a class="br-gear" href="' + ROOT + 'pengaturan/" aria-label="Pengaturan">' + ICON.gear + '</a></div></header>' +
      (aktif.length > 1 ? '<nav class="br-short" aria-label="Pintasan" style="--n:' + aktif.length + '">' + aktif.map(function (f) {
        return '<a href="' + Fitur.url(f.id) + '" style="--c:var(' + f.warna + ');--cb:var(' + f.bg + ')"><span class="ic">' + Fitur.IKON[f.id] + '</span><span>' + f.nama + '</span></a>';
      }).join('') + '</nav>' : '') +
      (main || side ? '<div class="br-grid' + (side && main ? '' : ' satu') + '"><div class="br-col main">' + main + '</div>' + (side ? '<div class="br-col side">' + side + '</div>' : '') + '</div>'
        : '<section class="br-card"><p class="br-empty">Belum ada fitur yang aktif. Minta admin menyalakan fitur di Panel Admin.</p></section>') +
      '</div>';
    $$('[data-who]', el).forEach(function (b) { b.addEventListener('click', function () {
      if (b.getAttribute('data-who') === user.id) return;
      S.prefs.demoUser = b.getAttribute('data-who'); self.add.pemilik = ''; persist(); S.boot = null; S.todos = null; S.siklus = null; renderView(); sync();
    }); });
    if (cari('br-muat')) cari('br-muat').addEventListener('click', function () { muatUlang(this); });
    if (cari('br-add')) this.renderAdd(cari('br-add'));
    if (cari('br-mood')) this.renderMood(cari('br-mood'));
    this.update(el);
  },
  update: function (el) {
    if (!$('.br-wrap', el)) return this.render(el);
    if ($('#br-kantong', el)) this.renderKantong($('#br-kantong', el));
    if ($('#br-km', el)) this.renderKm($('#br-km', el));
    if ($('#br-todo', el)) {
      var ev = this.evalHtml(), slot = window.matchMedia && matchMedia('(min-width: 900px)').matches ? 'd' : 'm';
      var em = $('#br-eval-m', el), ed = $('#br-eval-d', el);
      if (em) em.innerHTML = slot === 'm' || !ed ? ev : '';
      if (ed) ed.innerHTML = slot === 'd' ? ev : '';
      this.bindEval(el);
      this.renderAgenda($('#br-agenda', el));
      this.renderTodo($('#br-todo', el));
    }
    if ($('#br-siklus', el) && typeof siklusBerandaRender === 'function') siklusBerandaRender($('#br-siklus', el));
  },
  renderKantong: function (box) {
    var user = me(), rt = bukuRT(), m = ensureMonth(thisMonth());
    var head = '<div class="br-card-h"><h2 id="br-kantong-h">' + Fitur.ikonHtml('kantong') + 'Kantong</h2><a class="br-lnk" href="' + Fitur.url('kantong') + '">Buka</a></div>';
    if (!m) { box.innerHTML = head + '<div class="br-skel-line"></div><div class="br-skel-line"></div>'; return; }
    var d = db(), s = rt ? C.summarize(d, m.transaksi, m.budget, rt.id) : null;
    var used = s && s.budgetTotal ? s.pengeluaran / s.budgetTotal : 0;
    var pct = Math.round(used * 100);
    var rtHtml = rt ? '<div class="br-rt"><div class="br-lbl">Saldo dompet ' + esc(rt.nama) + '</div>' +
      '<div class="br-big num">' + rp(saldoBuku(rt.id)) + '</div>' +
      (saldoKhususList(rt.id).length ? '<div class="br-foot br-sk"><span>Belum termasuk saldo khusus <span class="num">' + rp(saldoBuku(rt.id, true)) + '</span></span></div>' : '') +
      (s.budgetTotal ? '<div class="br-bar' + (used > 1 ? ' over' : '') + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.min(pct, 100) + '" aria-label="Budget rumah tangga terpakai ' + pct + ' persen"><i style="width:' + Math.min(100, pct) + '%"></i></div>' +
        '<div class="br-foot"><span>Terpakai ' + pct + '%</span><span>dari budget ' + rp(s.budgetTotal) + '</span></div>'
        : '<div class="br-foot"><span>Budget bulan ini belum diatur</span></div>') + '</div>' : '';
    var pribadi = '<div class="br-inset br-pribadi"><span class="br-lbl">Saldo pribadi ' + esc(user.nama) + '</span><span class="num">' + rp(saldoBuku(user.buku)) + '</span></div>';
    // transaksi terakhir: buku RT + buku pribadi user, urut terbaru
    var bukuSaya = [user.buku].concat(rt ? [rt.id] : []);
    var semua = [];
    Object.keys(S.months).sort().reverse().slice(0, 2).forEach(function (b) { semua = semua.concat(S.months[b].transaksi || []); });
    var last = semua.filter(function (t) { return bukuSaya.some(function (bk) { return C.txInBuku(d, t, bk); }); })
      .sort(function (a, b) { return (String(b.tanggal) + String(b.dibuat || '9')).localeCompare(String(a.tanggal) + String(a.dibuat || '9')); }).slice(0, 3);
    var rows = last.length ? last.map(function (t) {
      var k = kategoriOf(t.kategori), keluar = t.tipe === 'Pengeluaran', masuk = t.tipe === 'Pemasukan';
      var bk = bukuById(t.buku), label = bk && bk.tipe === 'Bersama' ? 'RT' : 'Pribadi';
      return '<button type="button" class="br-tx" data-tx="' + esc(t.id) + '"><span class="dot" style="background:' + esc(k ? k.warna : '#9AA3B2') + '"></span>' +
        '<span class="main"><span class="t1">' + esc(t.keterangan || (k ? k.nama : t.tipe)) + '</span><span class="t2">' + esc(dayLabel(t.tanggal)) + ' · ' + label + (k ? ' · ' + esc(k.nama) : '') + '</span></span>' +
        '<span class="amt num' + (masuk ? ' in' : '') + '">' + (keluar ? '−' : masuk ? '+' : '') + rp(t.nominal).replace('−', '') + '</span></button>';
    }).join('') : '<div class="br-empty">Belum ada transaksi bulan ini.</div>';
    box.innerHTML = head + '<div class="br-kantong-cols"><div>' + rtHtml + pribadi + '</div>' +
      '<div><div class="br-sub">Transaksi terakhir</div><div class="br-txs">' + rows + '</div></div></div>' +
      '<button type="button" class="br-btn primary" id="br-catat">' + ICON.plus + 'Catat transaksi</button>';
    $('#br-catat', box).addEventListener('click', openTxBaru);
    $$('[data-tx]', box).forEach(function (b) { b.addEventListener('click', function () { openTxSheet(findTx(b.getAttribute('data-tx'))); }); });
  },
  // Kantong Mini yang belum ditutup (status bukan "selesai") tampil sebagai kartu akses cepat.
  // Data dari server (km.list, perlu online), disimpan di HP supaya kartu langsung muncul saat dibuka lagi.
  renderKm: function (box) {
    if (!kmBerandaAktif()) { box.hidden = true; box.innerHTML = ''; return; }
    kmBerandaMuat(false);
    var list = kmBerandaList().filter(function (k) { return k.status !== 'selesai'; });
    box.hidden = !list.length;
    if (!list.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="br-card-h"><h2 id="br-km-h">' + Fitur.ikonHtml('kantong') + 'Kantong Mini</h2><a class="br-lnk" href="' + ROOT + 'kantong/mini/">Semua</a></div>' +
      '<div class="br-km-row' + (list.length > 1 ? ' banyak' : '') + '">' + list.map(kmBerandaKartu).join('') + '</div>';
    $$('[data-kmcatat]', box).forEach(function (b) { b.addEventListener('click', function () { kmBerandaCatat(b); }); });
  },
  evalHtml: function () {
    var p = C.evaluasiPengingat(todos(), nowLocal());
    if (!p) return '';
    var tunda = LS.get('k_eval_tunda', null);
    if (tunda && tunda.id === p.todo.id && tunda.sampai > Date.now()) return '';
    var komit = Fitur.aktif('komitmen'), kc = komit && LS.get('k_komitmen', null), kd = kc && kc.data;
    var info = kd ? ' · ' + kd.berlaku + ' kesepakatan aktif' + (kd.menunggu_ttd ? ' · ' + kd.menunggu_ttd + ' menunggu tanda tanganmu' : '') : '';
    return '<section class="br-card br-eval" aria-labelledby="br-eval-h"><div class="br-eval-top">' + Fitur.ikonHtml('komitmen') +
      '<div><h2 id="br-eval-h">' + esc(p.todo.judul) + ' · ' + esc(brSisa(p.menit)) + '</h2><div class="br-eval-d">' + esc(brTanggal(p.todo)) + info + '</div></div></div>' +
      '<p>Siapkan catatan: mana kesepakatan yang jalan, mana yang perlu dibahas ulang.</p>' +
      '<div class="br-eval-act">' + (komit ? '<a class="br-btn amber" href="' + Fitur.url('komitmen') + '">Lihat kesepakatan</a>' : '') +
      '<button type="button" class="br-btn ghost" data-eval-tunda="' + esc(p.todo.id) + '">Ingatkan nanti</button></div></section>';
  },
  bindEval: function (el) {
    $$('[data-eval-tunda]', el).forEach(function (b) { b.addEventListener('click', function () {
      LS.set('k_eval_tunda', { id: b.getAttribute('data-eval-tunda'), sampai: Date.now() + 60 * 60000 });
      toast('Diingatkan lagi 1 jam lagi'); BerandaView.update($('#view'));
    }); });
  },
  renderTodo: function (box) {
    var untuk = todoUntuk(), today = todayISO();
    var head = '<div class="br-card-h"><h2 id="br-todo-h">' + Fitur.ikonHtml('agenda') + 'To-do</h2>';
    if (S.todos === null) { box.innerHTML = head + '</div><div class="br-skel-line"></div><div class="br-skel-line"></div>'; return; }
    var tugas = tugasUntuk(untuk);
    var buka = todoSorted(tugas.filter(function (t) { return !C.bool(t.selesai); }));
    var beres = tugas.filter(function (t) { return C.bool(t.selesai) && String(t.diubah || '').slice(0, 10) === today; });
    var notes = todos().filter(function (t) { return C.todoTipe(t) === 'catatan'; })
      .sort(function (a, b) { return String(b.diubah || b.dibuat || '').localeCompare(String(a.diubah || a.dibuat || '')); });
    var tampil = buka.slice(0, 6).concat(beres.slice(0, 2));
    box.innerHTML = head + '<span class="br-count">' + beres.length + ' dari ' + (buka.length + beres.length) + ' selesai</span></div>' +
      (todoOrang().length > 1 ? '<div class="br-chips" role="group" aria-label="To-do untuk siapa">' + todoOrang().map(function (u) {
        return '<button type="button" data-brtf="' + esc(u.id) + '" aria-pressed="' + (untuk === u.id) + '">' + esc(todoUntukNama(u.id)) + '</button>';
      }).join('') + '</div>' : '') +
      (tampil.length ? '<div class="br-todos">' + tampil.map(brTodoRow).join('') + '</div>' : '<div class="br-empty">' + (buka.length + beres.length ? '' : 'Belum ada to-do. Tulis satu di bawah.') + '</div>') +
      (buka.length > 6 ? '<a class="br-more" href="' + Fitur.url('agenda') + '">+' + (buka.length - 6) + ' to-do lainnya</a>' : '') +
      (notes.length ? '<div class="br-sub" style="margin-top:6px">Catatan</div><div class="br-todos">' + notes.slice(0, 3).map(brNoteRow).join('') + '</div>' +
        (notes.length > 3 ? '<a class="br-more" href="' + Fitur.url('agenda') + '#catatan">Semua catatan (' + notes.length + ')</a>' : '') : '');
    $$('[data-brtf]', box).forEach(function (b) { b.addEventListener('click', function () {
      S.prefs.todoUntuk = b.getAttribute('data-brtf'); persist(); BerandaView.renderTodo(box);
    }); });
    $$('[data-tdone]', box).forEach(function (b) { b.addEventListener('click', function () { toggleTodoDone(findTodo(b.getAttribute('data-tdone'))); }); });
    $$('[data-todo]', box).forEach(function (b) { b.addEventListener('click', function () { var t = findTodo(b.getAttribute('data-todo')); if (t) openTodoSheet(t); }); });
  },
  // agenda terdekat: hari ini & mendatang (plus yang terlewat 7 hari terakhir), maksimal 4
  renderAgenda: function (box) {
    var today = todayISO(), f = 'untukku';   // milikku + Bersama; filter lengkap ada di Kalender
    var head = '<div class="br-card-h"><h2 id="br-agenda-h">' + Fitur.ikonHtml('agenda') + 'Agenda terdekat</h2><a class="br-lnk" href="' + Fitur.url('agenda') + '#kalender">Kalender</a></div>';
    if (S.todos === null) { box.innerHTML = head + '<div class="br-skel-line"></div>'; return; }
    var list = todoSorted(todos().filter(function (t) { return isAgenda(t) && todoMatch(t, f) && !C.bool(t.selesai) && t.tanggal >= C.addDays(today, -7); }));
    var tampil = list.filter(function (t) { return t.tanggal < today; }).concat(list.filter(function (t) { return t.tanggal >= today; })).slice(0, 4);
    box.innerHTML = head + (tampil.length ? '<div class="br-todos">' + tampil.map(brTodoRow).join('') + '</div>'
      : '<div class="br-empty">Belum ada agenda mendatang.</div>') +
      (list.length > 4 ? '<a class="br-more" href="' + Fitur.url('agenda') + '#kalender">+' + (list.length - 4) + ' agenda lainnya</a>' : '') +
      '<button type="button" class="br-btn" id="br-agenda-add">' + ICON.plus + 'Tambah agenda</button>';
    $$('[data-tdone]', box).forEach(function (b) { b.addEventListener('click', function () { toggleTodoDone(findTodo(b.getAttribute('data-tdone'))); }); });
    $$('[data-todo]', box).forEach(function (b) { b.addEventListener('click', function () { var t = findTodo(b.getAttribute('data-todo')); if (t) openTodoSheet(t); }); });
    $('#br-agenda-add', box).addEventListener('click', function () { openTodoSheet(null, { agenda: true }); });
  },
  renderAdd: function (box) {
    var self = this, a = this.add, user = me();
    if (!a.pemilik || a.pemilik === C.TODO_BERSAMA) a.pemilik = user.id;
    var p = todoPemilikInfo(a.pemilik), isTodo = a.tipe === 'todo';
    box.innerHTML = '<div class="br-seg" role="group" aria-label="Jenis">' + [['todo', 'To-do'], ['catatan', 'Catatan']].map(function (x) {
        return '<button type="button" data-addt="' + x[0] + '" aria-pressed="' + (a.tipe === x[0]) + '">' + x[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="br-add-row">' + (isTodo
        ? '<input id="br-add-in" class="br-input" type="text" maxlength="120" autocomplete="off" enterkeyhint="done" placeholder="Tambah to-do…" aria-label="To-do baru">'
        : '<textarea id="br-add-in" class="br-input" rows="3" maxlength="2000" placeholder="Tulis catatan…" aria-label="Catatan baru"></textarea>') +
      '</div><div class="br-add-opts">' +
        (isTodo ? '<button type="button" class="br-pill blue" id="br-add-time" aria-label="Jadikan agenda (dengan tanggal & jam)">' + ICON.cal + 'Agenda</button>' : '') +
        (!isTodo || todoOrang().length < 2 ? '' : '<button type="button" class="br-pill" id="br-add-who" aria-label="Untuk ' + esc(p.nama) + '. Ketuk untuk ganti">' + ICON.user + 'Untuk: ' + esc(p.id === user.id ? user.nama : p.nama) + '</button>') +
        '<button type="button" class="br-btn primary small" id="br-add-save">Simpan</button>' +
      '</div><p class="br-help">' + (isTodo ? 'To-do tanpa waktu, tercatat tanggal dibuatnya. Butuh tanggal & jam? Pakai Agenda → masuk Google Calendar.' : 'Catatan bisa dibaca dan diubah berdua.') + '</p>';
    var inp = $('#br-add-in', box);
    function simpan() {
      var v = inp.value.trim(); if (!v) { inp.focus(); return; }
      var ok = simpanTodo(isTodo ? { tipe: 'todo', judul: v, pemilik: a.pemilik, aturWaktu: false, durasi: C.TODO_DURASI }
        : { tipe: 'catatan', isi: v, pemilik: C.TODO_BERSAMA, aturWaktu: false, durasi: C.TODO_DURASI }, null);
      if (ok) { inp.value = ''; inp.focus(); }
    }
    $$('[data-addt]', box).forEach(function (b) { b.addEventListener('click', function () { a.tipe = b.getAttribute('data-addt'); var v = inp.value; self.renderAdd(box); $('#br-add-in', box).value = v; }); });
    inp.addEventListener('keydown', function (e) { if (isTodo && e.key === 'Enter') { e.preventDefault(); simpan(); } });
    $('#br-add-save', box).addEventListener('click', simpan);
    var who = $('#br-add-who', box);
    if (who) who.addEventListener('click', function () {
      var list = todoOrang().map(function (x) { return x.id; });
      a.pemilik = list[(list.indexOf(a.pemilik) + 1) % list.length];
      var v = inp.value; self.renderAdd(box); var ni = $('#br-add-in', box); ni.value = v;
    });
    var tm = $('#br-add-time', box);
    if (tm) tm.addEventListener('click', function () { openTodoSheet(null, { tipe: 'todo', judul: inp.value.trim(), pemilik: a.pemilik, agenda: true }); inp.value = ''; });
  },
  renderMood: function (box) {
    var self = this, cur = this.mood;
    box.innerHTML = '<div class="br-card-h"><h2 id="br-mood-h">' + Fitur.ikonHtml('mood') + 'Journal</h2><a class="br-lnk" href="' + Fitur.url('mood') + '">Buka</a></div>' +
      '<p class="br-q">Gimana rasanya hari ini?</p>' +
      '<div class="br-moods" role="radiogroup" aria-label="Mood hari ini">' + MOODS.map(function (m) {
        return '<button type="button" role="radio" aria-checked="' + (cur === m[0]) + '" data-mood="' + m[0] + '" style="--c:' + m[2] + '"><span class="face">' + moodSvg(m) + '</span><span>' + m[1] + '</span></button>';
      }).join('') + '</div>' +
      (cur ? '<a class="br-btn violet" href="' + Fitur.url('mood') + '?mood=' + cur + '">Simpan & lanjut tulis di Journal</a>'
        : '<p class="br-help">Pilih satu, lalu lanjut di Journal. Hanya kamu yang bisa membaca, pasangan tidak.</p>');
    $$('[data-mood]', box).forEach(function (b) { b.addEventListener('click', function () {
      var m = b.getAttribute('data-mood'); self.mood = self.mood === m ? '' : m; self.renderMood(box);
      var nb = $('[data-mood="' + m + '"]', box); if (nb) nb.focus();
    }); });
  }
};
// Kartu Beranda per fitur. kolom: main (kiri / atas di HP) atau side (kanan di desktop). Urutan = urutan tampil.
var BERANDA_KARTU = [
  { fitur: 'kantong', kolom: 'main', html: '<section class="br-card br-kantong" id="br-kantong" aria-labelledby="br-kantong-h"></section>' },
  // Kantong Mini (fitur tambahan Kantong): disembunyikan sendiri kalau fitur mati / belum ada yang berjalan
  { fitur: 'kantong', kolom: 'main', html: '<section class="br-km" id="br-km" aria-labelledby="br-km-h" hidden></section>' },
  { fitur: 'agenda', kolom: 'main', html: '<div id="br-eval-m" class="br-eval-slot m"></div>' +
      '<section class="br-card" id="br-agenda" aria-labelledby="br-agenda-h"></section>' },
  // To-do & tambah cepat di kolom kanan desktop supaya dua kolom seimbang; di HP urutannya tetap (main lalu side)
  { fitur: 'agenda', kolom: 'side', html: '<div id="br-eval-d" class="br-eval-slot d"></div>' +
      '<section class="br-card" id="br-todo" aria-labelledby="br-todo-h"></section>' +
      '<section class="br-card br-add" id="br-add" aria-label="Tambah cepat"></section>' },
  { fitur: 'mood', kolom: 'side', html: '<section class="br-card br-mood" id="br-mood" aria-labelledby="br-mood-h"></section>' },
  // Siklus bagian dari Agenda (lapisan di Kalender); kartu disembunyikan sendiri kalau belum aktif/dibagikan
  { fitur: 'agenda', kolom: 'side', html: '<section class="br-card br-siklus" id="br-siklus" aria-labelledby="br-siklus-h" hidden></section>' }
];
function brTodoRow(t) {
  var bisa = canWriteTodo(t), selesai = C.bool(t.selesai), p = todoPemilikInfo(t.pemilik), ev = C.todoTipe(t) === 'evaluasi';
  var meta;
  if (t.tanggal) {
    var gagal = !t._pending && t.gcal_status === 'gagal';
    meta = '<span class="br-when' + (gagal || todoTerlewat(t) ? ' bad' : '') + '">' + (gagal ? ICON.calx : ICON.cal) + esc(todoWaktuLabel(t)) + '</span>' +
      (t.pemilik !== me().id ? '<span class="br-owner">' + esc(p.nama) + '</span>' : '');
  } else meta = '<span class="br-owner">' + esc(p.id === me().id ? me().nama : p.nama) + '</span>' +
    (todoJamLabel(t) ? '<span class="br-when">' + ICON.clock + esc(todoJamLabel(t)) + '</span>' : '') +
    (todoDibuatLabel(t) ? '<span class="br-when">' + esc(todoDibuatLabel(t)) + '</span>' : '');
  if (String(t.isi || '').trim()) {
    var hc = clHitung(t.isi);
    meta += '<span class="br-when">' + (hc.total ? ICON.check + hc.done + '/' + hc.total : ICON.note + 'Deskripsi') + '</span>';
  }
  if (ev) meta = '<span class="br-owner amber">' + ICON.heart + 'Evaluasi</span>' + meta;
  return '<div class="br-todo' + (selesai ? ' done' : '') + '">' +
    '<button type="button" class="br-chk" role="checkbox" aria-checked="' + selesai + '" data-tdone="' + esc(t.id) + '" aria-label="' + (selesai ? 'Batalkan selesai' : 'Tandai selesai') + ': ' + esc(t.judul) + '"' + (bisa ? '' : ' disabled') + '><i>' + ICON_CHECK + '</i></button>' +
    '<button type="button" class="br-todo-main" data-todo="' + esc(t.id) + '"><span class="t1">' + esc(t.judul) + '</span><span class="t2">' + meta + '</span></button></div>';
}
function brNoteRow(t) {
  return '<div class="br-todo note"><span class="br-note-ic">' + ICON.note + '</span>' +
    '<button type="button" class="br-todo-main" data-todo="' + esc(t.id) + '"><span class="t1">' + esc(catatanJudul(t)) + '</span><span class="t2"><span class="br-owner">' + esc(catatanPembuat(t).nama) + '</span>' +
    (clHitung(t.isi).total ? '<span class="br-when">' + ICON.check + clHitung(t.isi).done + '/' + clHitung(t.isi).total + '</span>' : '') + '</span></button></div>';
}
var ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';

// ================= Kantong Mini di Beranda =================
// Kartu per Kantong Mini yang belum ditutup. Form catat memakai sheet dari kantong/mini.js (dimuat di index.html).
var KMB = { muat: false, at: 0 };
function kmBerandaAktif() { return !!S.boot && C.fiturAktif(S.boot.fitur || null, 'kantong_mini') && typeof kmTxSheet === 'function'; }
function kmBerandaList() { var c = LS.get('k_km_beranda', null); return c && c.user === me().id ? c.list || [] : []; }
// paksa = langsung ambil (setelah mencatat); biasa = paling sering 1x per menit, ikut sync Beranda
function kmBerandaMuat(paksa) {
  if (KMB.muat || (!paksa && Date.now() - KMB.at < 60000)) return;
  KMB.muat = true; KMB.at = Date.now();
  var uid0 = me().id;
  rpc('km.list', {}).then(function (d) {
    if (me().id === uid0) LS.set('k_km_beranda', { user: uid0, list: d.kantong_mini || [] });
  }, function () { /* offline: pakai simpanan */ }).then(function () {
    KMB.muat = false;
    var box = $('#br-km'); if (box && view === BerandaView) BerandaView.renderKm(box);
  });
}
// setelah mencatat lewat sheet Kantong Mini (mini.js), kartu Beranda ikut diperbarui
if (typeof KM !== 'undefined') KM.onUbah = function () { kmBerandaMuat(true); };

function kmBerandaTanggal(k) {
  var a = k.mulai, b = k.jenis === 'panjang' ? '' : k.sampai;
  if (!a && !b) return k.jenis === 'panjang' ? 'Jangka panjang' : 'Tanggal belum diatur';
  if (!b) return (k.jenis === 'panjang' ? 'Mulai ' : '') + tbTanggal(a);
  if (!a) return 'Sampai ' + tbTanggal(b);
  if (a === b) return tbTanggal(a);
  var pa = a.split('-'), pb = b.split('-');
  if (pa[0] === pb[0] && pa[1] === pb[1]) return (+pa[2]) + '–' + tbTanggal(b);
  if (pa[0] === pb[0]) return tbTanggal(a).replace(' ' + pa[0], '') + ' – ' + tbTanggal(b);
  return tbTanggal(a) + ' – ' + tbTanggal(b);
}
// tema ilustrasi dari nama (liburan, rumah, acara, alam); selain itu tetap per id supaya tidak berganti-ganti
var KMB_TEMA = [
  ['pantai', /liburan|libur|trip|bali|lombok|pantai|pulau|laut|mudik|travel|jalan|wisata|staycation|holiday/i, '--br-agenda', '--br-agenda-bg'],
  ['rumah', /rumah|bangun|renov|kos|kontrak|apartemen|dapur|kamar|furnitur|perabot/i, '--br-kantong', '--br-kantong-bg'],
  ['pesta', /nikah|kawin|acara|pesta|ultah|ulang tahun|arisan|lebaran|syukuran|aqiqah|kado|hadiah|reuni|party|natal|ramadan/i, '--br-catat', '--br-catat-bg'],
  ['gunung', /gunung|camping|kemah|hiking|naik|alam|outbound|piknik/i, '--br-komit', '--br-komit-bg']
];
function kmBerandaTema(k) {
  var t = KMB_TEMA.filter(function (x) { return x[1].test(k.nama || ''); })[0];
  if (t) return t;
  var h = 0; String(k.id).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) % 997; });
  return KMB_TEMA[h % KMB_TEMA.length];
}
// ilustrasi flat 160x120, satu warna (currentColor = aksen tema) dengan lapisan opacity: aman di tema gelap & terang
var KMB_IL = {
  pantai: '<circle cx="122" cy="30" r="15" opacity=".5"/><circle cx="122" cy="30" r="24" opacity=".12"/>' +
    '<path d="M86 22c5-3 10-3 15 0M96 16c4-2 8-2 12 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".35"/>' +
    '<path d="M54 104c1-20 5-38 15-52" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" opacity=".5"/>' +
    '<path d="M69 52c-10-8-24-8-32 0 10-2 20 0 32 0zM69 52c4-12 16-18 28-14-10 2-20 6-28 14zM69 52c10-6 24-2 30 8-10-6-20-8-30-8zM69 52c-6-10-4-22 6-28-4 10-6 18-6 28z" opacity=".55"/>' +
    '<path d="M0 98c13-7 27-7 40 0s27 7 40 0 27-7 40 0 27 7 40 0v22H0z" opacity=".28"/>' +
    '<path d="M0 108c13-6 27-6 40 0s27 6 40 0 27-6 40 0 27 6 40 0v12H0z" opacity=".5"/>',
  rumah: '<circle cx="34" cy="28" r="12" opacity=".4"/>' +
    '<path d="M0 104c26-16 52-18 80-8s52 6 80-6v30H0z" opacity=".25"/>' +
    '<path d="M70 62l30-24 30 24v42H70z" opacity=".55"/><path d="M64 64l36-30 36 30" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/>' +
    '<rect x="116" y="38" width="8" height="16" rx="1" opacity=".55"/>' +
    '<rect x="92" y="78" width="16" height="26" rx="2" fill="var(--kb)" opacity=".9"/><rect x="77" y="68" width="10" height="10" rx="2" fill="var(--kb)" opacity=".9"/><rect x="113" y="68" width="10" height="10" rx="2" fill="var(--kb)" opacity=".9"/>' +
    '<g opacity=".7"><ellipse cx="146" cy="104" rx="10" ry="3.5"/><ellipse cx="146" cy="99" rx="10" ry="3.5" opacity=".8"/><ellipse cx="146" cy="94" rx="10" ry="3.5" opacity=".6"/></g>',
  pesta: '<path d="M0 10q80 34 160 0" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".5"/>' +
    '<path d="M18 15l7 14 6-12zM46 22l6 14 7-12zM74 25l6 14 7-13zM104 23l5 14 8-12zM132 16l5 14 8-11z" opacity=".55"/>' +
    '<g opacity=".45"><rect x="30" y="52" width="5" height="9" rx="1" transform="rotate(25 32 56)"/><rect x="58" y="70" width="5" height="9" rx="1" transform="rotate(-30 60 74)"/><circle cx="48" cy="90" r="3"/><circle cx="20" cy="76" r="2.5"/><rect x="146" y="46" width="5" height="9" rx="1" transform="rotate(40 148 50)"/><circle cx="150" cy="70" r="2.5"/></g>' +
    '<rect x="88" y="66" width="46" height="38" rx="4" opacity=".55"/><rect x="84" y="56" width="54" height="13" rx="3" opacity=".75"/>' +
    '<rect x="107" y="56" width="8" height="48" fill="var(--kb)" opacity=".75"/><path d="M111 56c-10-14-22-8-14 0zM111 56c10-14 22-8 14 0z" opacity=".8"/>',
  gunung: '<circle cx="118" cy="26" r="13" opacity=".5"/>' +
    '<path d="M22 32h22a7 7 0 0 0-11-6 8 8 0 0 0-11 6z" opacity=".3"/>' +
    '<path d="M6 108L58 40l52 68z" opacity=".45"/><path d="M58 40l-13 17 8-3 5 6 6-6 7 3z" fill="var(--kb)" opacity=".8"/>' +
    '<path d="M64 108l40-46 56 46z" opacity=".65"/>' +
    '<path d="M0 104c30-6 60-4 90 2s50 4 70-2v16H0z" opacity=".35"/>'
};
function kmBerandaKartu(k) {
  var t = kmBerandaTema(k), hitung = k.status === 'hitung';
  var pct = k.budget ? Math.round(k.keluar / k.budget * 100) : 0;
  // segmen meta tidak dipotong di tengah; status "dihitung" sudah terbaca dari tombol
  var meta = '<span>' + esc(kmBerandaTanggal(k)) + ' ·</span> <span>' + k.member + ' orang</span>';
  return '<article class="br-kmc" aria-labelledby="kmc-' + esc(k.id) + '" style="--kc:var(' + t[2] + ');--kb:var(' + t[3] + ')">' +
    '<svg class="br-kmc-il" viewBox="0 0 160 120" fill="currentColor" aria-hidden="true" focusable="false">' + KMB_IL[t[0]] + '</svg>' +
    '<a class="br-kmc-top" href="' + ROOT + 'kantong/mini/?km=' + encodeURIComponent(k.id) + '">' +
      '<h3 id="kmc-' + esc(k.id) + '">' + esc(k.nama) + '</h3>' +
      '<span class="br-kmc-meta">' + ICON.cal + '<span>' + meta + '</span></span></a>' +
    '<div class="br-kmc-saldo"><span class="br-kmc-lbl">Saldo</span><span class="num">' + rp(k.saldo) + '</span></div>' +
    '<dl class="br-kmc-flow">' +
      '<div><dt class="br-kmc-lbl">Pemasukan</dt><dd class="num">+' + rp(k.masuk || 0) + '</dd></div>' +
      '<div><dt class="br-kmc-lbl">Pengeluaran</dt><dd class="num">−' + rp(k.keluar).replace('−', '') + '</dd></div></dl>' +
    (k.budget ? '<div class="br-kmc-budget"><div class="br-bar' + (k.keluar > k.budget ? ' over' : '') + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.min(pct, 100) + '" aria-label="Budget terpakai ' + pct + ' persen"><i style="width:' + Math.min(pct, 100) + '%"></i></div>' +
      '<span class="br-kmc-lbl">' + pct + '% dari budget ' + rp(k.budget) + '</span></div>' : '') +
    '<button type="button" class="br-btn primary" data-kmcatat="' + esc(k.id) + '"' + (hitung ? ' disabled' : '') + '>' + (hitung ? ICON.lock + 'Sedang dihitung' : ICON.plus + 'Tambah catatan') + '</button>' +
  '</article>';
}
// buka form catat Kantong Mini (sheet yang sama dengan halaman Kantong Mini) langsung dari Beranda
function kmBerandaCatat(btn) {
  var id = btn.getAttribute('data-kmcatat'), teks = btn.innerHTML;
  btn.disabled = true; btn.textContent = 'Membuka…';
  rpc('km.get', { id: id }).then(function (v) {
    btn.disabled = false; btn.innerHTML = teks;
    if (!kmSaya(v)) { toast('Kamu bukan member Kantong Mini ini', true); return; }
    if (v.km.status !== 'berjalan') { toast('Kantong Mini sedang dihitung, input dikunci', true); kmBerandaMuat(true); return; }
    kmTxSheet(v, { tipe: 'keluar' });
  }, function (e) { btn.disabled = false; btn.innerHTML = teks; toast(tbErr(e), true); });
}
