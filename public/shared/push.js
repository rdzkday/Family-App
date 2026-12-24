/* Push notifikasi Agenda (Web Push) — sisi app: aktifkan/matikan per HP, pilihan waktu, kirim tes.
   Server: supabase/functions/kantong/push.mjs. Pengingat dikirim pg_cron tiap menit; service worker (sw.js) menampilkannya.
   Skrip biasa (bukan modul): nama top-level dipakai bersama file js/ lain. Urutan muat ada di tiap index.html halaman. */
'use strict';

var Push = {
  didukung: function () { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; },
  ios: function () { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); },
  standalone: function () { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; },
  remote: function () { return !!(S.conn && S.conn.mode === 'remote' && me()); },
  // registrasi service worker (sw.js di akar app); daftar dulu kalau belum
  reg: function () {
    if (!('serviceWorker' in navigator)) return Promise.reject(new Error('Browser tidak mendukung'));
    return navigator.serviceWorker.getRegistration().then(function (r) {
      return r || navigator.serviceWorker.register(ROOT + 'sw.js');
    }).then(function () { return navigator.serviceWorker.ready; });
  },
  langganan: function () {
    if (!this.didukung()) return Promise.resolve(null);
    return navigator.serviceWorker.getRegistration().then(function (r) { return r ? r.pushManager.getSubscription() : null; }).catch(function () { return null; });
  },
  perangkat: function () {
    var ua = navigator.userAgent, os = /android/i.test(ua) ? 'Android' : Push.ios() ? 'iPhone' : /windows/i.test(ua) ? 'Windows' : /mac/i.test(ua) ? 'Mac' : 'Perangkat';
    var br = /samsungbrowser/i.test(ua) ? 'Samsung Internet' : /edg\//i.test(ua) ? 'Edge' : /firefox|fxios/i.test(ua) ? 'Firefox' : /chrome|crios/i.test(ua) ? 'Chrome' : /safari/i.test(ua) ? 'Safari' : 'Browser';
    return os + ' · ' + br;
  },
  kunci: function (b64) {
    var pad = '='.repeat((4 - b64.length % 4) % 4), raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  },
  kirimDaftar: function (sub) {
    var j = sub.toJSON();
    return rpc('push.daftar', { endpoint: j.endpoint, keys: j.keys, perangkat: Push.perangkat() }).then(function (st) {
      LS.set('k_push_seg', Date.now()); S.push = st; return st;
    });
  },
  // Wajib dipanggil langsung dari tap (iPhone menolak izin tanpa gesture)
  aktifkan: function () {
    var izin = Notification.requestPermission();
    return Promise.resolve(izin).then(function (p) {
      if (p !== 'granted') { var e = new Error(p === 'denied' ? 'Notifikasi diblokir di HP ini' : 'Izin notifikasi belum diberikan'); e.izin = p; throw e; }
      return Promise.all([rpc('push.status', {}), Push.reg()]);
    }).then(function (x) {
      var st = x[0], reg = x[1];
      if (!st.siap || !st.publicKey) { var e2 = new Error('Server belum disiapkan untuk notifikasi (kunci VAPID)'); e2.server = true; throw e2; }
      var opsi = { userVisibleOnly: true, applicationServerKey: Push.kunci(st.publicKey) };
      return reg.pushManager.subscribe(opsi).catch(function () {
        // langganan lama dengan kunci server berbeda: lepas dulu, lalu ulangi
        return reg.pushManager.getSubscription().then(function (s) { return s ? s.unsubscribe() : null; })
          .then(function () { return reg.pushManager.subscribe(opsi); });
      });
    }).then(function (sub) { return Push.kirimDaftar(sub); }, function (e) {
      if (e && (e.izin || e.server || e.offline)) throw e;
      throw new Error('HP ini gagal terdaftar ke layanan notifikasi browser. Pastikan notifikasi diizinkan, lalu coba lagi.' + (e && e.message ? ' (' + e.message + ')' : ''));
    });
  },
  matikan: function () {
    return this.langganan().then(function (sub) {
      if (!sub) return null;
      var ep = sub.endpoint;
      return sub.unsubscribe().catch(function () {}).then(function () { return Push.remote() ? rpc('push.hapus', { endpoint: ep }) : null; });
    }).then(function () { LS.del('k_push_seg'); });
  },
  // dipanggil saat app dibuka: langganan yang masih ada di HP didaftarkan ulang tiap 3 hari (server bisa saja menghapusnya)
  segarkan: function () {
    if (!this.remote() || !this.didukung() || Notification.permission !== 'granted') return;
    if (Date.now() - (LS.get('k_push_seg', 0) || 0) < 3 * 86400000) return;
    this.langganan().then(function (sub) { if (sub && Push.remote()) return Push.kirimDaftar(sub); }).catch(function () {});
  }
};
setTimeout(function () { Push.segarkan(); }, 5000);

function pushRingkas() {
  if (!S.conn || S.conn.mode === 'demo') return 'Tidak tersedia di mode demo';
  if (!Push.didukung()) return Push.ios() && !Push.standalone() ? 'Tambahkan app ke Layar Utama dulu' : 'Browser ini belum mendukung';
  if (Notification.permission === 'denied') return 'Diblokir di HP ini';
  if (S.pushAktif === true) return 'Aktif di HP ini' + (S.push ? ' · ' + (S.push.menit ? S.push.menit + ' mnt sebelum' : 'saat mulai') : '');
  if (S.pushAktif === false) return 'Belum aktif di HP ini';
  return 'Pengingat agenda ke HP';
}
function cekPushAktif() {
  return Push.langganan().then(function (sub) { S.pushAktif = !!sub && Notification.permission === 'granted'; return S.pushAktif; });
}

var PUSH_MENIT_LABEL = { 0: 'Saat mulai', 10: '10 mnt', 30: '30 mnt', 60: '1 jam', 120: '2 jam' };
function openPushSheet(onBerubah) {
  openSheet('Notifikasi agenda', function (sh) {
    var st = S.push || null, sibuk = false, aktif = false, pesan = '';
    function selesai(teks, buruk) { sibuk = false; pesan = teks || ''; gambar(buruk); if (onBerubah) onBerubah(); }
    function gambar(buruk) {
      var h = '<p class="br-help" style="margin:0 0 12px">Pengingat di HP untuk agenda milikmu, agenda Bersama, dan to-do yang diberi jam (tepat di jamnya), walau app sedang ditutup. Aktifkan di tiap HP yang mau menerima.</p>';
      var blok = '';
      if (!S.conn || S.conn.mode === 'demo') blok = 'Notifikasi hanya untuk akun asli, tidak di mode demo.';
      else if (!Push.didukung()) blok = Push.ios() && !Push.standalone()
        ? 'Di iPhone (iOS 16.4 ke atas), notifikasi hanya jalan dari app di Layar Utama: buka di Safari › tombol Bagikan › <b>Tambah ke Layar Utama</b>, lalu buka Family App dari ikonnya dan aktifkan di sini.'
        : 'Browser ini belum mendukung notifikasi. Di Android pakai Chrome; di iPhone pasang app ke Layar Utama.';
      else if (Notification.permission === 'denied') blok = 'Notifikasi diblokir. Buka pengaturan HP › Notifikasi (atau ikon gembok di browser), izinkan untuk Family App, lalu buka lagi menu ini.';
      else if (st && !st.siap) blok = 'Server belum disiapkan untuk notifikasi (kunci VAPID belum diisi).';
      if (blok) { sh.el.innerHTML = h + '<div class="readonly-note">' + ICON.lock + '<span>' + blok + '</span></div>'; return; }
      h += toggleHtml('ps-on', 'Notifikasi di HP ini', sibuk ? 'Memproses…' : aktif ? 'Aktif · ' + esc(Push.perangkat()) : 'Mati', aktif)
        .replace('<button ', '<button' + (sibuk ? ' disabled' : '') + ' ');
      if (aktif && st) {
        var pil = st.pilihan || [0, 10, 30, 60, 120];
        h += '<div class="field"><span class="lbl">Ingatkan sebelum agenda berjam</span><div class="chips wrap" role="group" aria-label="Waktu pengingat">' + pil.map(function (m) {
          return '<button type="button" class="chip" data-pm="' + m + '" aria-pressed="' + (st.menit === m) + '"' + (sibuk ? ' disabled' : '') + '>' + (PUSH_MENIT_LABEL[m] || m + ' mnt') + '</button>';
        }).join('') + '</div></div>' +
          '<div class="field"><label for="ps-pagi">Agenda seharian diingatkan jam</label><input id="ps-pagi" class="input" type="time" step="300" value="' + esc(st.pagi || '07:00') + '"' + (sibuk ? ' disabled' : '') + '></div>' +
          '<div class="hint">Pilihan ini berlaku untuk semua HP milikmu' + (st.perangkat > 1 ? ' (' + st.perangkat + ' HP terdaftar)' : '') + '.</div>' +
          '<button type="button" class="btn ghost" id="ps-tes"' + (sibuk ? ' disabled' : '') + '>Kirim notifikasi tes</button>';
      }
      if (pesan) h += '<div class="hint" role="status" style="margin-top:10px' + (buruk ? ';color:var(--todo-bad)' : '') + '">' + esc(pesan) + '</div>';
      sh.el.innerHTML = h;
      var on = $('#ps-on', sh.el);
      on.addEventListener('click', function () {
        if (sibuk) return;
        sibuk = true; pesan = '';
        if (!aktif) {
          var jalan = Push.aktifkan();   // izin diminta langsung di dalam tap
          gambar();
          jalan.then(function (d) { st = d; aktif = true; S.pushAktif = true; selesai('Notifikasi aktif. Coba "Kirim notifikasi tes".'); },
            function (e) { aktif = false; selesai(e.message || 'Gagal mengaktifkan', true); });
        } else {
          gambar();
          Push.matikan().then(function () { aktif = false; S.pushAktif = false; selesai('Notifikasi dimatikan di HP ini.'); },
            function (e) { selesai(e.message || 'Gagal', true); });
        }
      });
      $$('[data-pm]', sh.el).forEach(function (b) { b.addEventListener('click', function () { simpanAtur(+b.getAttribute('data-pm'), st.pagi); }); });
      var pagi = $('#ps-pagi', sh.el);
      if (pagi) pagi.addEventListener('change', function () { if (pagi.value) simpanAtur(st.menit, pagi.value.slice(0, 5)); });
      var tes = $('#ps-tes', sh.el);
      if (tes) tes.addEventListener('click', function () {
        sibuk = true; pesan = ''; gambar();
        Push.langganan().then(function (sub) { return rpc('push.tes', { endpoint: sub ? sub.endpoint : '' }); })
          .then(function () { selesai('Terkirim. Notifikasi muncul dalam beberapa detik.'); }, function (e) { selesai(e.message || 'Gagal mengirim', true); });
      });
    }
    function simpanAtur(menit, pagi) {
      sibuk = true; pesan = ''; gambar();
      rpc('push.atur', { menit: menit, pagi: pagi }).then(function (a) {
        st.menit = a.menit; st.pagi = a.pagi; S.push = st;
        selesai(a.menit ? 'Diingatkan ' + (PUSH_MENIT_LABEL[a.menit] || a.menit + ' mnt').replace('mnt', 'menit') + ' sebelum agenda.' : 'Diingatkan saat agenda mulai.');
      }, function (e) { selesai(e.message || 'Gagal menyimpan', true); });
    }
    gambar();
    if (!S.conn || S.conn.mode === 'demo' || !Push.didukung()) return;
    Push.langganan().then(function (sub) {
      return rpc('push.status', { endpoint: sub ? sub.endpoint : '' }).then(function (d) {
        st = d; S.push = d;
        aktif = !!sub && d.terdaftar && Notification.permission === 'granted';
        // HP masih berlangganan tapi server sudah lupa (mis. dihapus setelah gagal kirim): daftarkan ulang diam-diam
        if (sub && !d.terdaftar && Notification.permission === 'granted' && d.siap) return Push.kirimDaftar(sub).then(function (d2) { st = d2; aktif = true; });
      });
    }).then(function () { S.pushAktif = aktif; if (!sh.closed) gambar(); if (onBerubah) onBerubah(); },
      function (e) { if (!sh.closed) { pesan = e.message || 'Gagal memuat status'; gambar(true); } });
  });
}
