// Service worker Family App (semua fitur): network-first untuk app shell (update selalu masuk saat online),
// fallback ke cache saat offline. Request API (POST ke Supabase) tidak disentuh. Satu SW untuk semua fitur (termasuk Daily Mood).
const CACHE = 'kantong-v89-versi-1-28-0-contoh';
const SHELL = ['./', 'index.html', 'manifest.webmanifest',
  'shared/env.js', 'shared/fitur.js', 'shared/core.js', 'shared/base.js', 'shared/ui.js', 'shared/shell.js', 'shared/connect.js', 'shared/demo.js', 'shared/start.js',
  'shared/tokens.css', 'shared/styles.css', 'shared/nav.css',
  'shared/ilustrasi.css', 'shared/ilustrasi.js', 'shared/onboarding.css', 'shared/onboarding.js', 'shared/push.js',
  'ilustrasi/dark/auth-masuk.svg', 'ilustrasi/dark/auth-keluar.svg', 'ilustrasi/dark/auth-sesi-berakhir.svg', 'ilustrasi/dark/kosong-transaksi.svg', 'ilustrasi/dark/kosong-todo.svg', 'ilustrasi/dark/kosong-catatan.svg', 'ilustrasi/dark/kosong-jadwal.svg', 'ilustrasi/dark/kosong-komitmen.svg', 'ilustrasi/dark/kosong-pencarian.svg', 'ilustrasi/dark/status-offline.svg', 'ilustrasi/dark/onboarding-01-selamat-datang.svg', 'ilustrasi/dark/onboarding-02-kantong.svg', 'ilustrasi/dark/onboarding-03-agenda.svg', 'ilustrasi/dark/onboarding-siklus.svg', 'ilustrasi/dark/onboarding-04-komitmen.svg', 'ilustrasi/dark/onboarding-05-daily-mood.svg', 'ilustrasi/dark/onboarding-06-offline.svg', 'ilustrasi/light/auth-masuk.svg', 'ilustrasi/light/auth-keluar.svg', 'ilustrasi/light/auth-sesi-berakhir.svg', 'ilustrasi/light/kosong-transaksi.svg', 'ilustrasi/light/kosong-todo.svg', 'ilustrasi/light/kosong-catatan.svg', 'ilustrasi/light/kosong-jadwal.svg', 'ilustrasi/light/kosong-komitmen.svg', 'ilustrasi/light/kosong-pencarian.svg', 'ilustrasi/light/status-offline.svg', 'ilustrasi/light/onboarding-01-selamat-datang.svg', 'ilustrasi/light/onboarding-02-kantong.svg', 'ilustrasi/light/onboarding-03-agenda.svg', 'ilustrasi/light/onboarding-siklus.svg', 'ilustrasi/light/onboarding-04-komitmen.svg', 'ilustrasi/light/onboarding-05-daily-mood.svg', 'ilustrasi/light/onboarding-06-offline.svg',   'beranda/beranda.js', 'beranda/pengaturan.js', 'beranda/beranda.css',
  'daily-mood/', 'daily-mood/index.html', 'daily-mood/app.js', 'daily-mood/data.js', 'daily-mood/styles.css', 'daily-mood/berdua.js', 'daily-mood/berdua.css', 'daily-mood/vendor/jspdf.umd.min.js',
  'kantong/', 'kantong/index.html', 'kantong/kantong.css', 'kantong/transaksi.js', 'kantong/saldo.js', 'kantong/talangan.js', 'kantong/deposit.js', 'kantong/laporan.js', 'kantong/mutasi-baca.js', 'kantong/mutasi.js', 'kantong/catat.js', 'kantong/atur.js', 'kantong/template.js', 'kantong/tambahan.js', 'kantong/mini.js',
  'pengaturan/', 'pengaturan/index.html',
  'agenda/', 'agenda/index.html', 'agenda/todo.js', 'agenda/pomodoro.js', 'agenda/pomodoro.css', 'agenda/libur.js', 'agenda/agenda.js', 'agenda/siklus.js',
  'komitmen/', 'komitmen/index.html', 'komitmen/komitmen.js', 'komitmen/komitmen.css',
  'fonts/jakarta.woff2', 'icons/icon.svg', 'icons/icon-animated.svg', 'icons/icon-32.png', 'icons/icon-192.png', 'icons/badge-96.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('kantong-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.headers.has('range')) return;   // potongan audio: biarkan browser yang mengatur
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/admin')) return;   // admin panel tidak di-cache
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch(req, { signal: ctrl.signal, cache: 'no-cache' });
      clearTimeout(t);
      if (res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    } catch (_) {
      return (await cache.match(req, { ignoreSearch: true })) ||
        (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
    }
  })());
});

// ---------- Push notifikasi agenda (dikirim Edge Function kantong, lihat supabase/functions/kantong/push.mjs) ----------
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  const scope = self.registration.scope;
  e.waitUntil(self.registration.showNotification(d.title || 'Family App', {
    body: d.body || '',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    icon: scope + 'icons/icon-192.png',
    badge: scope + 'icons/badge-96.png',
    data: { url: scope + (d.url || 'agenda/') },
    vibrate: [80, 40, 80]
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of tabs) {
      if (c.url.startsWith(self.registration.scope) && 'focus' in c) { await c.focus(); if ('navigate' in c) await c.navigate(url).catch(() => {}); return; }
    }
    await self.clients.openWindow(url);
  })());
});
// browser mengganti langganan (jarang): daftar ulang otomatis saat app dibuka berikutnya (shared/push.js)
self.addEventListener('pushsubscriptionchange', () => {});
