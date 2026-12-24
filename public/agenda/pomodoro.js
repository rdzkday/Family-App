/* Agenda — Pomodoro untuk to-do: fokus lalu istirahat (bawaan 25-5, bisa diubah) dengan musik lofi selama fokus.
   Waktu dihitung dari jam selesai (bukan hitungan detik), jadi tetap benar walau layar terkunci atau pindah halaman.
   Skrip biasa (bukan modul): nama top-level dipakai bersama file js/ lain. Asal & lisensi suara: kantong/tools/make_suara.py. */
'use strict';

var IKON_TIMER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5M12 2.5V6"/></svg>';
var IKON_JEDA = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4.2" height="14" rx="1.4"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.4"/></svg>';
var IKON_MULAI = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.6c0-1 1-1.6 1.9-1.1l9 5.9c.8.5.8 1.7 0 2.2l-9 5.9c-.9.5-1.9-.1-1.9-1.1z"/></svg>';
var IKON_SUARA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg>';

// ---------- waktu ----------
// Keadaan (localStorage k_pomo): { user, id, judul, fase: fokus|istirahat|siap, akhir (ms) | sisa (ms, saat dijeda), fokus, rehat (menit), sesi, suara }
function pomoMaju(p, kini) {
  var pindah = '';
  if (p.sisa === undefined && p.fase === 'fokus' && kini >= p.akhir) { p.fase = 'istirahat'; p.sesi++; p.akhir += p.rehat * 60000; pindah = 'istirahat'; }
  if (p.sisa === undefined && p.fase === 'istirahat' && kini >= p.akhir) { p.fase = 'siap'; pindah = 'siap'; }
  return pindah;
}
function pomoSisa(p, kini) { return p.fase === 'siap' ? 0 : Math.max(0, p.sisa !== undefined ? p.sisa : p.akhir - kini); }
function pomoJam(ms) { var d = Math.ceil(ms / 1000), j = Math.floor(d / 3600); return (j ? j + ':' : '') + pad(Math.floor(d / 60) % 60) + ':' + pad(d % 60); }
function pomoMenit(v, maks, baku) { var n = Math.round(Number(v)); return n >= 1 ? Math.min(n, maks) : baku; }

// ---------- lagu ----------
var POMO_LAGU = [['tenang', 'Tenang'], ['beat', 'Beat'], ['hujan', 'Hujan']];   // suara/lofi-<id>.mp3
function pomoLagu(v) { return POMO_LAGU.some(function (l) { return l[0] === v; }) ? v : 'tenang'; }
function pomoLaguSeg(v) {
  return '<div class="seg pomo-lagu" role="group" aria-label="Pilih lagu">' + POMO_LAGU.map(function (l) {
    return '<button type="button" id="pm-lagu-' + l[0] + '" data-lagu="' + l[0] + '" aria-pressed="' + (l[0] === v) + '">' + l[1] + '</button>'; }).join('') + '</div>';
}

// ---------- suara: satu elemen <audio> supaya tetap boleh berbunyi saat layar terkunci ----------
var PomoSuara = {
  el: null, url: {}, kini: '', berkas: '', ke: 0,
  muat: function (lagu) {   // hanya lagu yang dipilih (hemat kuota); ambil utuh lebih dulu: diputar dari memori, jadi jalan juga saat offline
    var self = this;
    ['lofi-' + pomoLagu(lagu), 'selesai'].forEach(function (n) {
      if (self.url[n]) return;
      self.url[n] = ROOT + 'agenda/suara/' + n + '.mp3';
      fetch(self.url[n]).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); })
        .then(function (b) { self.url[n] = URL.createObjectURL(b); }).catch(function () { delete self.url[n]; });
    });
  },
  putar: function (n) {   // n: 'lofi' (lagu yang dipilih) | 'selesai'
    var self = this, ke = ++this.ke, f = n === 'lofi' ? 'lofi-' + pomoLagu(Pomo.p && Pomo.p.lagu) : n;
    if (!this.el) {
      this.el = new Audio(); this.el.preload = 'auto';
      this.el.addEventListener('timeupdate', function () { Pomo.detak(); });   // tetap berdetak saat timer browser dibekukan
      this.el.addEventListener('pause', function () { Pomo.gambar(); });       // mis. ada telepon masuk
      this.el.addEventListener('playing', function () { Pomo.gambar(); });
    }
    if (this.kini !== n || this.berkas !== f || this.el.ended) { this.el.src = this.url[f] || ROOT + 'agenda/suara/' + f + '.mp3'; this.berkas = f; }
    this.kini = n;
    this.el.loop = n === 'lofi'; this.el.muted = false;
    return Promise.resolve(this.el.play()).then(function () { return true; }, function () { if (ke === self.ke) self.kini = ''; return false; });
  },
  // tanpa musik: elemen tetap "dibuka" di dalam ketukan supaya bunyi selesai diizinkan browser
  siapkan: function () { var self = this; this.putar('selesai').then(function () { if (self.kini === 'selesai') self.henti(); }); this.el.muted = true; },
  henti: function () { if (this.el) { this.el.pause(); if (this.kini !== 'lofi') this.kini = ''; } },
  main: function () { return !!this.el && !this.el.paused && this.kini === 'lofi'; }
};

// ---------- kendali ----------
var Pomo = {
  p: null, sig: '', sheet: null, timer: null,
  aktif: function () { return !!this.p; },
  simpan: function () { if (this.p) LS.set('k_pomo', this.p); else LS.del('k_pomo'); },
  atur: function () { var a = S.prefs.pomo || {}; return { fokus: pomoMenit(a.fokus, 180, 25), rehat: pomoMenit(a.rehat, 60, 5), suara: a.suara !== false, lagu: pomoLagu(a.lagu) }; },
  // dipanggil sekali saat halaman dibuka: lanjutkan yang sedang berjalan
  pulihkan: function () {
    var p = LS.get('k_pomo', null), self = this;
    if (!p || !p.id || !(p.akhir || p.sisa !== undefined)) return;
    this.p = p; this.jalan();
    if (p.fase !== 'fokus' || p.sisa !== undefined || !p.suara) return;
    PomoSuara.muat(p.lagu);
    // browser menahan suara sampai layar disentuh: nyala lagi di ketukan pertama
    document.addEventListener('click', function sekali() {
      document.removeEventListener('click', sekali, true);
      var q = self.p; if (q && q.fase === 'fokus' && q.sisa === undefined && q.suara && !PomoSuara.main()) PomoSuara.putar('lofi');
    }, true);
  },
  jalan: function () { var self = this; clearInterval(this.timer); this.timer = setInterval(function () { self.detak(); }, 500); this.detak(); this.gambar(); },
  mulai: function (t, a) {
    this.p = { user: me().id, id: t.id, judul: t.judul, fase: 'fokus', akhir: Date.now() + a.fokus * 60000, fokus: a.fokus, rehat: a.rehat, sesi: 0, suara: a.suara, lagu: a.lagu };
    this.bunyi(); this.simpan(); this.jalan();
  },
  fokusLagi: function () { var p = this.p; p.fase = 'fokus'; delete p.sisa; p.akhir = Date.now() + p.fokus * 60000; this.bunyi(); this.simpan(); this.gambar(); },
  // nyalakan / matikan sesuai keadaan; harus dari ketukan
  bunyi: function () {
    var p = this.p;
    if (p && p.fase === 'fokus' && p.sisa === undefined && p.suara) { PomoSuara.putar('lofi'); this.media(); } else if (p && p.fase === 'fokus' && p.sisa === undefined) PomoSuara.siapkan(); else PomoSuara.henti();
  },
  jeda: function () { var p = this.p; if (!p || p.sisa !== undefined || p.fase === 'siap') return; p.sisa = pomoSisa(p, Date.now()); PomoSuara.henti(); this.simpan(); this.gambar(); },
  lanjut: function () { var p = this.p; if (!p || p.sisa === undefined) return; p.akhir = Date.now() + p.sisa; delete p.sisa; this.bunyi(); this.simpan(); this.gambar(); },
  tukar: function () { if (this.p && this.p.sisa !== undefined) this.lanjut(); else this.jeda(); },
  suara: function () {
    var p = this.p; if (!p) return;
    if (p.suara && (PomoSuara.main() || p.sisa !== undefined)) { p.suara = false; PomoSuara.henti(); } else { p.suara = true; if (p.sisa === undefined) this.bunyi(); }
    S.prefs.pomo = Object.assign({}, S.prefs.pomo, { suara: p.suara }); persist(); this.simpan(); this.gambar();
  },
  gantiLagu: function (v) {
    var p = this.p; if (!p) return;
    p.lagu = pomoLagu(v); PomoSuara.muat(p.lagu); S.prefs.pomo = Object.assign({}, S.prefs.pomo, { lagu: p.lagu }); persist();
    if (p.sisa === undefined) this.bunyi();
    this.simpan(); this.gambar();
  },
  akhiri: function () {
    this.p = null; clearInterval(this.timer); PomoSuara.henti(); this.simpan();
    if ('mediaSession' in navigator) { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; }
    if (this.sheet && !this.sheet.closed) this.sheet.close();
    this.gambar();
  },
  detak: function () {
    var p = this.p; if (!p) return;
    if (!me() || me().id !== p.user) { this.akhiri(); return; }   // ganti akun / keluar
    var kini = Date.now(), jatuh = p.akhir, pindah = pomoMaju(p, kini);
    if (pindah) {
      this.simpan();
      var teks = pindah === 'istirahat' ? 'Fokus selesai. Istirahat ' + p.rehat + ' menit.' : 'Istirahat selesai. Siap fokus lagi?';
      if (kini - jatuh < 60000) { PomoSuara.putar('selesai'); this.kabari(teks); } else PomoSuara.henti();   // baru ketahuan setelah lama: tidak perlu bunyi
      toast(teks); this.gambar();
    }
    this.angka();
  },
  kabari: function (teks) {
    if (document.visibilityState === 'visible' || !('Notification' in window) || Notification.permission !== 'granted' || !navigator.serviceWorker) return;
    var j = this.p.judul;
    navigator.serviceWorker.getRegistration().then(function (r) { if (r) return r.showNotification(teks, { body: j, tag: 'pomodoro', renotify: true, icon: ROOT + 'icons/icon-192.png', badge: ROOT + 'icons/badge-96.png', data: { url: r.scope + 'agenda/' } }); }).catch(function () {});
  },
  media: function () {   // kendali di layar kunci
    if (!('mediaSession' in navigator) || !window.MediaMetadata) return;
    var ms = navigator.mediaSession, self = this;
    ms.metadata = new MediaMetadata({ title: this.p.judul, artist: 'Fokus ' + this.p.fokus + ' menit', album: 'Family App', artwork: [{ src: ROOT + 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
    try { ms.setActionHandler('pause', function () { self.jeda(); }); ms.setActionHandler('play', function () { if (self.p && self.p.sisa !== undefined) self.lanjut(); else self.bunyi(); }); } catch (e) { /* tidak didukung */ }
  },
  fase: function () { var p = this.p; return p.fase === 'siap' ? 'Istirahat selesai' : (p.fase === 'fokus' ? 'Fokus' : 'Istirahat') + (p.sisa !== undefined ? ' dijeda' : ''); },
  angka: function () {
    var p = this.p; if (!p) return;
    var s = pomoSisa(p, Date.now()), total = (p.fase === 'fokus' ? p.fokus : p.rehat) * 60000;
    $$('[data-pomo-jam]').forEach(function (e) { var v = pomoJam(s); if (e.textContent !== v) e.textContent = v; });
    $$('[data-pomo-isi]').forEach(function (e) { e.style.transform = 'scaleX(' + (p.fase === 'siap' ? 1 : Math.min(1, 1 - s / total)) + ')'; });
  },
  // bar di atas daftar + isi sheet; dipanggil setiap keadaan berubah dan setiap halaman Agenda digambar ulang
  gambar: function () {
    var self = this, p = this.p, slot = $('.pomo-slot');
    if (slot) {
      slot.innerHTML = !p ? '' : '<div class="pomo-bar ' + p.fase + '"><button type="button" class="pomo-bar-m" aria-label="Buka pomodoro: ' + esc(p.judul) + '">' +
        '<span class="pomo-bar-j" data-pomo-jam></span><span class="pomo-bar-t"><strong>' + esc(this.fase()) + '</strong><span>' + esc(p.judul) + '</span></span></button>' +
        '<button type="button" class="pomo-bar-a" aria-label="' + (p.fase === 'siap' ? 'Mulai fokus lagi' : p.sisa !== undefined ? 'Lanjutkan' : 'Jeda') + '">' + (p.fase === 'siap' || p.sisa !== undefined ? IKON_MULAI : IKON_JEDA) + '</button></div>';
      if (p) {
        $('.pomo-bar-m', slot).addEventListener('click', function () { openPomoSheet(); });
        $('.pomo-bar-a', slot).addEventListener('click', function () { if (self.p.fase === 'siap') self.fokusLagi(); else self.tukar(); });
      }
    }
    $$('[data-tpomo]').forEach(function (b) { b.classList.toggle('aktif', !!p && b.getAttribute('data-tpomo') === p.id); });
    if (p && this.sheet && !this.sheet.closed) this.gambarSheet();
    this.angka();
  },
  gambarSheet: function () {
    var self = this, p = this.p, el = this.sheet.el, t = findTodo(p.id), main = PomoSuara.main(), jeda = p.sisa !== undefined;
    var fokusId = el.contains(document.activeElement) ? document.activeElement.id : '';
    el.innerHTML = '<div class="pomo ' + p.fase + '"><p class="pomo-judul">' + esc(p.judul) + '</p>' +
      '<div class="pomo-jam" role="timer" data-pomo-jam></div>' +
      '<div class="pomo-prog" aria-hidden="true"><i data-pomo-isi></i></div>' +
      '<p class="pomo-fase"><strong>' + esc(this.fase()) + '</strong>' + (p.sesi ? '<span>' + p.sesi + ' sesi selesai</span>' : '') + '</p>' +
      (p.fase === 'siap' ? '<button type="button" class="btn" id="pm-lagi">' + IKON_MULAI + 'Fokus lagi ' + p.fokus + ' menit</button>'
        : '<button type="button" class="btn" id="pm-jeda">' + (jeda ? IKON_MULAI + 'Lanjutkan' : IKON_JEDA + 'Jeda') + '</button>') +
      (p.fase === 'istirahat' ? '<button type="button" class="btn ghost" id="pm-lewati">Lewati istirahat</button>' : '') +
      (p.fase === 'fokus' ? '<button type="button" class="btn ghost" id="pm-suara" aria-pressed="' + (p.suara && (main || jeda)) + '">' + IKON_SUARA +
        (!p.suara ? 'Nyalakan lofi' : main || jeda ? 'Matikan lofi' : 'Lanjutkan lofi') + '</button>' + (p.suara ? pomoLaguSeg(pomoLagu(p.lagu)) : '') : '') +
      (t && canWriteTodo(t) && !C.bool(t.selesai) ? '<button type="button" class="btn ghost" id="pm-selesai">' + ICON.check + 'To-do selesai</button>' : '') +
      '<button type="button" class="btn danger" id="pm-akhiri">Akhiri pomodoro</button></div>';
    var on = function (id, fn) { var b = $('#' + id, el); if (b) b.addEventListener('click', fn); };
    on('pm-lagi', function () { self.fokusLagi(); }); on('pm-lewati', function () { self.fokusLagi(); });
    on('pm-jeda', function () { self.tukar(); }); on('pm-suara', function () { self.suara(); });
    on('pm-akhiri', function () { self.akhiri(); });
    on('pm-selesai', function () { var x = findTodo(p.id); self.akhiri(); if (x && !C.bool(x.selesai)) toggleTodoDone(x); refresh(); });
    $$('[data-lagu]', el).forEach(function (b) { b.addEventListener('click', function () { self.gantiLagu(b.getAttribute('data-lagu')); }); });
    var f = fokusId && $('#' + fokusId, el); if (f) f.focus({ preventScroll: true });
  }
};
// tanpa t (atau to-do yang sedang berjalan) = lihat timer; selain itu = atur durasi lalu mulai
function openPomoSheet(t) {
  PomoSuara.muat(t && !(Pomo.p && t.id === Pomo.p.id) ? Pomo.atur().lagu : Pomo.p && Pomo.p.lagu);
  openSheet('Pomodoro', function (sh) {
    Pomo.sheet = sh;
    if (Pomo.p && (!t || t.id === Pomo.p.id)) { Pomo.gambarSheet(); Pomo.angka(); return; }
    Pomo.sheet = null;   // selama mengatur, timer lain yang masih berjalan tidak menimpa isi sheet
    var a = Pomo.atur();
    function langkah(id, label, v) {
      return '<div class="field"><label for="' + id + '">' + label + '</label><div class="pomo-lk"><button type="button" class="iconbtn" data-lk="' + id + '" data-d="-5" aria-label="Kurangi ' + label.toLowerCase() + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg></button>' +
        '<span class="pomo-lk-n"><input id="' + id + '" class="input" type="number" inputmode="numeric" min="1" value="' + v + '"><span>menit</span></span>' +
        '<button type="button" class="iconbtn" data-lk="' + id + '" data-d="5" aria-label="Tambah ' + label.toLowerCase() + '">' + ICON.plus + '</button></div></div>';
    }
    sh.el.innerHTML = '<p class="pomo-judul">' + esc(t.judul) + '</p>' + langkah('pm-fokus', 'Fokus', a.fokus) + langkah('pm-rehat', 'Istirahat', a.rehat) +
      toggleHtml('pm-lofi', 'Musik lofi saat fokus', 'Berhenti otomatis saat istirahat', a.suara) + '<div id="pm-lagu"' + (a.suara ? '' : ' hidden') + '>' + pomoLaguSeg(a.lagu) + '</div>' +
      (Pomo.p ? '<div class="hint">Pomodoro "' + esc(Pomo.p.judul) + '" masih berjalan dan akan diganti.</div>' : '') +
      '<button type="button" class="btn" id="pm-mulai">' + IKON_MULAI + 'Mulai fokus</button>';
    var maks = { 'pm-fokus': 180, 'pm-rehat': 60 }, baku = { 'pm-fokus': 25, 'pm-rehat': 5 };
    var nilai = function (id) { return pomoMenit($('#' + id, sh.el).value, maks[id], baku[id]); };
    $$('[data-lk]', sh.el).forEach(function (b) { b.addEventListener('click', function () {
      var id = b.getAttribute('data-lk'), d = +b.getAttribute('data-d'), v = nilai(id);
      v = d > 0 ? Math.floor(v / 5) * 5 + 5 : Math.ceil(v / 5) * 5 - 5;   // lompat ke kelipatan 5
      $('#' + id, sh.el).value = Math.max(1, Math.min(maks[id], v));
    }); });
    Object.keys(maks).forEach(function (id) { $('#' + id, sh.el).addEventListener('change', function () { this.value = nilai(id); }); });
    $('#pm-lofi', sh.el).addEventListener('click', function () { a.suara = !a.suara; this.setAttribute('aria-checked', String(a.suara)); $('#pm-lagu', sh.el).hidden = !a.suara; });
    $$('[data-lagu]', sh.el).forEach(function (b) { b.addEventListener('click', function () {
      a.lagu = b.getAttribute('data-lagu'); PomoSuara.muat(a.lagu);
      $$('[data-lagu]', sh.el).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    }); });
    $('#pm-mulai', sh.el).addEventListener('click', function () {
      a.fokus = nilai('pm-fokus'); a.rehat = nilai('pm-rehat');
      S.prefs.pomo = { fokus: a.fokus, rehat: a.rehat, suara: a.suara, lagu: a.lagu }; persist();
      Pomo.sheet = sh; Pomo.mulai(t, a);
    });
  });
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-tpomo]'); if (!b) return;
  var t = findTodo(b.getAttribute('data-tpomo')); if (t) openPomoSheet(t);
});
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') Pomo.detak(); });
