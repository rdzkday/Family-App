/* Agenda — halaman /agenda/: tab To-do, Catatan, Kalender (agenda berwaktu, evaluasi bulanan, lapisan Siklus).
   Skrip biasa (bukan modul): nama top-level dipakai bersama file js/ lain. Urutan muat ada di tiap index.html halaman. */
'use strict';

// judul + tab di atas setiap view Agenda (tab didaftarkan di bawah)
// status sinkron hanya tampil di tab Kalender (agendaHead(true)); tab lain & Beranda tanpa status
// slot pomodoro: bar timer yang sedang berjalan, tampil di semua tab (pomodoro.js)
function agendaHead(denganSync) {
  if (typeof Pomo !== 'undefined') setTimeout(function () { Pomo.gambar(); }, 0);
  return fiturHead(longToday(), denganSync ? syncPill() : '') + '<div class="pomo-slot"></div>';
}
function agendaFilterSeg(attr) {
  return '<div class="seg" role="group" aria-label="Filter">' + [['untukku', 'Untukku'], ['bersama', 'Bersama'], ['semua', 'Semua']].map(function (x) {
    return '<button type="button" ' + attr + '="' + x[0] + '" aria-pressed="' + (todoFilter() === x[0]) + '">' + x[1] + '</button>';
  }).join('') + '</div>';
}

// input/tombol melayang di bawah (di atas menu): naik mengikuti keyboard HP lewat visualViewport
function agendaDockKeyboard(dock) {
  var vv = window.visualViewport; if (!vv || !dock) return;
  function atur() {
    if (!dock.isConnected) { vv.removeEventListener('resize', atur); vv.removeEventListener('scroll', atur); return; }
    var kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    dock.classList.toggle('kb', kb > 80);
    dock.style.setProperty('--kb', (kb > 80 ? kb : 0) + 'px');
  }
  vv.addEventListener('resize', atur); vv.addEventListener('scroll', atur); atur();
}

// ---------- Catatan: teks bebas, tidak masuk kalender. Satu daftar untuk berdua: cari + filter pembuat & jenis ----------
var IKON_CARI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
var IKON_FILTER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg>';
var CatatanView = {
  q: '', pembuat: '', jenis: '', buka: false,
  adaFilter: function () { return !!(this.pembuat || this.jenis); },
  cocok: function (t) {
    if (this.pembuat && catatanPembuat(t).id !== this.pembuat) return false;
    var cl = clHitung(t.isi).total > 0;
    if (this.jenis === 'checklist' && !cl || this.jenis === 'teks' && cl) return false;
    var teks = C.normCari(t.judul + ' ' + t.isi);   // semua kata harus ada, urutan bebas
    return C.normCari(this.q).split(' ').every(function (k) { return teks.indexOf(k) >= 0; });
  },
  render: function (el) {
    var self = this;
    function chips(attr, label, pil, aktif) {
      return '<div class="ct-f-g"><span class="lbl">' + label + '</span><div class="chips wrap" role="group" aria-label="' + label + '">' + pil.map(function (x) {
        return '<button type="button" class="chip" ' + attr + '="' + esc(x[0]) + '" aria-pressed="' + (aktif === x[0]) + '">' + esc(x[1]) + '</button>';
      }).join('') + '</div></div>';
    }
    el.innerHTML = agendaHead() +
      '<div class="ct-alat"><div class="ct-cari">' + IKON_CARI + '<input class="input" id="ct-q" type="search" placeholder="Cari catatan" autocomplete="off" enterkeyhint="search" aria-label="Cari catatan" value="' + esc(this.q) + '">' +
      '<button type="button" class="ct-x" id="ct-qx" aria-label="Hapus pencarian" hidden>' + ICON.x + '</button></div>' +
      '<button type="button" class="ct-filter" id="ct-f" aria-expanded="' + this.buka + '" aria-controls="ct-panel">' + IKON_FILTER + '</button></div>' +
      '<div class="ct-panel" id="ct-panel"' + (this.buka ? '' : ' hidden') + '>' +
      (todoOrang().length > 1 ? chips('data-cp', 'Dibuat oleh', [['', 'Semua']].concat(todoOrang().map(function (u) { return [u.id, u.nama]; })), this.pembuat) : '') +
      chips('data-cj', 'Jenis', [['', 'Semua'], ['teks', 'Teks'], ['checklist', 'Checklist']], this.jenis) + '</div>' +
      '<div class="ct-hasil" id="ct-hasil" role="status"></div><div id="ct-list"></div>' +
      '<button type="button" class="agenda-fab" id="ct-new">' + ICON.plus + '<span>Tulis catatan</span></button>';
    var q = $('#ct-q', el), f = $('#ct-f', el);
    q.addEventListener('input', function () { self.q = q.value; self.update(el); });
    $('#ct-qx', el).addEventListener('click', function () { q.value = self.q = ''; self.update(el); q.focus(); });
    f.addEventListener('click', function () { self.buka = !self.buka; f.setAttribute('aria-expanded', String(self.buka)); $('#ct-panel', el).hidden = !self.buka; });
    [['data-cp', 'pembuat'], ['data-cj', 'jenis']].forEach(function (x) {
      $$('[' + x[0] + ']', el).forEach(function (b) { b.addEventListener('click', function () { self[x[1]] = b.getAttribute(x[0]); self.update(el); }); });
    });
    $('#ct-new', el).addEventListener('click', function () { openTodoSheet(null, { tipe: 'catatan' }); });
    this.update(el);
  },
  update: function (el) {
    var self = this, box = $('#ct-list', el), hasil = $('#ct-hasil', el); if (!box) return this.render(el);
    [['data-cp', 'pembuat'], ['data-cj', 'jenis']].forEach(function (x) {
      $$('[' + x[0] + ']', el).forEach(function (b) { b.setAttribute('aria-pressed', String(self[x[1]] === b.getAttribute(x[0]))); });
    });
    var ada = this.adaFilter(), cari = !!this.q.trim();
    $('#ct-qx', el).hidden = !this.q;
    $('#ct-f', el).classList.toggle('aktif', ada);
    $('#ct-f', el).setAttribute('aria-label', ada ? 'Filter catatan, sedang aktif' : 'Filter catatan');
    if (S.todos === null) { hasil.innerHTML = ''; box.innerHTML = skeleton(3); return; }
    var semua = todos().filter(function (t) { return C.todoTipe(t) === 'catatan'; });
    var notes = semua.filter(function (t) { return self.cocok(t); })
      .sort(function (a, b) { return String(b.diubah || b.dibuat || '').localeCompare(String(a.diubah || a.dibuat || '')); });
    hasil.innerHTML = semua.length && (ada || cari) ? '<span>' + notes.length + ' dari ' + semua.length + ' catatan</span><button type="button" id="ct-reset">Tampilkan semua</button>' : '';
    var rs = $('#ct-reset', el); if (rs) rs.addEventListener('click', function () { self.q = self.pembuat = self.jenis = ''; $('#ct-q', el).value = ''; self.update(el); });
    box.innerHTML = notes.length ? '<div class="list todo-list">' + notes.map(catatanRow).join('') + '</div>'
      : '<div class="list">' + (semua.length ? emptyIl('kosong-pencarian', 'Tidak ada catatan yang cocok. Coba kata lain atau ubah filternya.')
        : emptyIl('kosong-catatan', 'Belum ada catatan. Tulis satu, bisa dibaca berdua.')) + '</div>';
    bindTodoRows(box);
  }
};

// ---------- Kalender: grid bulan berisi agenda (to-do berwaktu & evaluasi) + lapisan Siklus, lalu agenda terdekat ----------
var HARI_KAL = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];   // minggu dimulai Senin
// Libur nasional & cuti bersama (data di agenda/libur.js). Tampil/sembunyi per perangkat, default tampil.
function liburAda() { return typeof liburBulan === 'function'; }
function liburTampil() { return liburAda() && S.prefs.liburTampil !== false; }
function agendaList(f) { return todos().filter(function (t) { return isAgenda(t) && todoMatch(t, f || todoFilter()); }); }
function kalHariLabel(d) { var o = dateObj(d); return HARI_P[o.getDay()] + ', ' + o.getDate() + ' ' + BULAN[o.getMonth()] + (o.getFullYear() !== new Date().getFullYear() ? ' ' + o.getFullYear() : ''); }
function agendaGrup(list, today) {
  var html = '', hari = null, buka = false;
  list.forEach(function (t) {
    if (t.tanggal !== hari) {
      if (buka) html += '</div>';
      hari = t.tanggal; buka = true;
      html += '<div class="br-day' + (t.tanggal === today ? ' today' : '') + '">' + (t.tanggal < today ? 'Terlewat · ' : '') + esc(todoWaktuLabel({ tanggal: t.tanggal, jam: '' }).replace(' · seharian', '')) + '</div><div class="list todo-list">';
    }
    html += todoRow(t);
  });
  return html + (buka ? '</div>' : '');
}
var KalenderView = {
  render: function (el) {
    var self = this, today = todayISO();
    if (!S.kalBulan) S.kalBulan = thisMonth();
    if (!S.kalPilih) S.kalPilih = today;
    el.innerHTML = agendaHead(true) + agendaFilterSeg('data-kf') +
      '<div id="kal-sk"></div>' +
      '<section class="kal" aria-label="Kalender"><div id="kal-grid"></div></section>' +
      '<section class="kal-hari" id="kal-hari" aria-live="polite"></section>' +
      '<section class="section"><div class="section-h"><h2>Agenda terdekat</h2><button type="button" class="aside lnk" id="ag-new2">' + ICON.plus + 'Tambah</button></div>' +
      '<div id="kal-dekat"></div><p class="br-help" style="margin-top:8px">Agenda masuk Google Calendar "Rumah Kita" kalau opsinya dinyalakan di form agenda. Siklus tidak pernah masuk Google Calendar.</p></section>';
    $$('[data-kf]', el).forEach(function (b) { b.addEventListener('click', function () { S.prefs.todoFilter = b.getAttribute('data-kf'); persist(); self.render(el); }); });
    $('#ag-new2', el).addEventListener('click', function () { openTodoSheet(null, { agenda: true, tanggal: S.kalPilih >= today ? S.kalPilih : today }); });
    this.update(el);
  },
  update: function (el) {
    if (!$('#kal-grid', el)) return this.render(el);
    var self = this;
    var sk = $('#kal-sk', el);
    sk.innerHTML = typeof siklusKartuHtml === 'function' ? siklusKartuHtml(false) : '';
    if (sk.innerHTML) bindSiklusKartu(sk, function () { self.update(el); });
    this.grid(el); this.hari(el); this.dekat(el);
  },
  grid: function (el) {
    var self = this, b = S.kalBulan, today = todayISO(), p = b.split('-');
    var n = new Date(+p[0], +p[1], 0).getDate(), awal = (new Date(+p[0], +p[1] - 1, 1).getDay() + 6) % 7;
    var per = {};
    agendaList().forEach(function (t) { if (t.tanggal.slice(0, 7) === b) (per[t.tanggal] = per[t.tanggal] || []).push(t); });
    var sk = typeof siklusTandaBulan === 'function' ? siklusTandaBulan(b) : {};
    var adaKira = Object.keys(sk).some(function (k) { return sk[k] === 'kira'; });
    var lapis = typeof skAktif === 'function' && skAktif();
    var lb = liburTampil() ? liburBulan(b) : {};
    var sel = '';
    for (var i = 0; i < awal; i++) sel += '<span class="kal-d kosong" aria-hidden="true"></span>';
    for (var d = 1; d <= n; d++) {
      var iso = b + '-' + pad(d), ag = per[iso] || [];
      var bukaAg = ag.filter(function (t) { return !C.bool(t.selesai); });
      var lbl = kalHariLabel(iso) + (ag.length ? ', ' + ag.length + ' agenda' : '') + (sk[iso] === 'catat' ? ', siklus tercatat' : sk[iso] === 'kira' ? ', perkiraan siklus' : '') +
        (lb[iso] ? ', ' + (lb[iso].jenis === 'libur' ? 'libur nasional ' : 'cuti bersama ') + lb[iso].nama : '');
      var dots = '';
      if (ag.length) dots += '<i class="ag' + (bukaAg.length ? '' : ' beres') + '"></i>';
      if (ag.length > 1) dots += '<i class="ag' + (bukaAg.length > 1 ? '' : ' beres') + '"></i>';
      sel += '<button type="button" class="kal-d' + (iso === today ? ' hari-ini' : '') + (iso === S.kalPilih ? ' pilih' : '') + (sk[iso] ? ' sk-' + sk[iso] : '') + (lb[iso] ? ' lb' : '') +
        '" data-kd="' + iso + '" aria-label="' + esc(lbl) + '" aria-pressed="' + (iso === S.kalPilih) + '"><span class="n">' + d + '</span><span class="dots">' + dots + '</span></button>';
    }
    $('#kal-grid', el).innerHTML = '<div class="kal-nav"><button type="button" class="iconbtn" data-km="-1" aria-label="Bulan sebelumnya">' + ICON.left + '</button>' +
      '<strong>' + monthName(b) + '</strong>' +
      (b !== thisMonth() ? '<button type="button" class="kal-today" data-km="0">Hari ini</button>' : '') +
      '<button type="button" class="iconbtn" data-km="1" aria-label="Bulan berikutnya">' + ICON.right + '</button></div>' +
      '<div class="kal-w" aria-hidden="true">' + HARI_KAL.map(function (h) { return '<span>' + h + '</span>'; }).join('') + '</div>' +
      '<div class="kal-g">' + sel + '</div>' +
      '<div class="kal-leg"><span><i class="ag"></i>Agenda</span>' +
      (liburAda() ? '<button type="button" class="kal-chip lb" id="kal-lb-tg" role="switch" aria-checked="' + liburTampil() + '" aria-label="Tampilkan libur nasional di kalender"><i class="lbc"></i>Libur nasional</button>' : '') +
      (lapis ? '<button type="button" class="kal-chip" id="kal-sk-tg" role="switch" aria-checked="' + skTampil() + '" aria-label="Tampilkan Siklus di kalender"><i class="skc"></i>Siklus' + (skPemilik() ? '' : ' ' + esc(skNamaPemilik())) + '</button>' +
        (skTampil() && adaKira ? '<span><i class="skk"></i>Perkiraan</span>' : '') : '') + '</div>';
    $$('[data-km]', el).forEach(function (x) { x.addEventListener('click', function () {
      var m = +x.getAttribute('data-km');
      S.kalBulan = m === 0 ? thisMonth() : shiftMonth(S.kalBulan, m);
      if (m === 0) S.kalPilih = todayISO();
      self.grid(el); self.hari(el);
    }); });
    $$('[data-kd]', el).forEach(function (x) { x.addEventListener('click', function () {
      S.kalPilih = x.getAttribute('data-kd');
      $$('[data-kd]', el).forEach(function (y) { var on = y === x; y.classList.toggle('pilih', on); y.setAttribute('aria-pressed', String(on)); });
      self.hari(el);
    }); });
    var lt = $('#kal-lb-tg', el);
    if (lt) lt.addEventListener('click', function () {
      var on = !liburTampil();
      S.prefs.liburTampil = on; persist();
      toast(on ? 'Libur nasional ditampilkan' : 'Libur nasional disembunyikan');
      self.grid(el); self.hari(el);
      var t2 = $('#kal-lb-tg', el); if (t2) t2.focus();
    });
    var tg = $('#kal-sk-tg', el);
    if (tg) tg.addEventListener('click', function () {
      var on = !skTampil();
      skKirim('siklus.atur', { tampil: on }, on ? 'Siklus ditampilkan' : 'Siklus disembunyikan. Nyalakan lagi lewat chip ini atau Pengaturan.');
      self.update(el);
    });
  },
  hari: function (el) {
    var self = this, d = S.kalPilih, today = todayISO(), box = $('#kal-hari', el);
    if (d.slice(0, 7) !== S.kalBulan) { box.innerHTML = ''; return; }
    var list = todoSorted(agendaList().filter(function (t) { return t.tanggal === d; }));
    var skH = typeof siklusPanelHari === 'function' ? siklusPanelHari(d) : '';
    var lbH = liburTampil() ? liburHari(d) : null;
    box.innerHTML = '<div class="kal-hari-h"><h2>' + esc(d === today ? 'Hari ini · ' + kalHariLabel(d) : kalHariLabel(d)) + '</h2>' +
      (d >= today ? '<button type="button" class="br-pill blue" id="kal-add">' + ICON.plus + 'Agenda</button>' : '') + '</div>' +
      (lbH ? '<p class="kal-libur"><i class="lbc" aria-hidden="true"></i><span><strong>' + (lbH.jenis === 'libur' ? 'Libur nasional' : 'Cuti bersama') + '</strong> · ' + esc(lbH.nama) + '</span></p>' : '') + skH +
      (S.todos === null ? skeleton(1) : list.length ? '<div class="list todo-list">' + list.map(todoRow).join('') + '</div>'
        : '<p class="br-empty" style="margin:0">Tidak ada agenda' + (d >= today ? '. Tambah lewat tombol Agenda.' : '.') + '</p>');
    bindTodoRows(box);
    if (skH) bindSiklusHari(box, d, function () { self.update(el); });
    var add = $('#kal-add', box);
    if (add) add.addEventListener('click', function () { openTodoSheet(null, { agenda: true, tanggal: d }); });
  },
  dekat: function (el) {
    var box = $('#kal-dekat', el), today = todayISO();
    if (S.todos === null) { box.innerHTML = skeleton(3); return; }
    var buka = todoSorted(agendaList().filter(function (t) { return !C.bool(t.selesai) && t.tanggal >= C.addDays(today, -7); }));
    var lewat = buka.filter(function (t) { return t.tanggal < today; });
    var datang = buka.filter(function (t) { return t.tanggal >= today; }).slice(0, 8);
    box.innerHTML = lewat.length || datang.length ? agendaGrup(lewat.concat(datang), today)
      : '<div class="list">' + emptyIl('kosong-jadwal', 'Belum ada agenda mendatang. Tap tanggal di kalender, lalu tambah agenda.') + '</div>';
    bindTodoRows(box);
  }
};
var JadwalView = KalenderView;   // nama lama

// ---------- daftar halaman (shared/shell.js) ----------
// id tab 'jadwal' dipertahankan; #kalender & #siklus (link lama/baru) diarahkan ke sana
daftarHalaman('agenda', [['todo', 'To-do', TodoView], ['catatan', 'Catatan', CatatanView], ['jadwal', 'Kalender', KalenderView]], { kalender: 'jadwal', siklus: 'jadwal' });
if (typeof Pomo !== 'undefined') Pomo.pulihkan();   // file ini juga dimuat di halaman lain tanpa pomodoro.js
