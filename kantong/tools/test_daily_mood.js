/*
 * Tes sinkron Daily Mood (public/daily-mood/app.js) di browser sungguhan (Playwright + Chromium) dengan server tiruan.
 * Memastikan HP tidak pernah menghapus catatan di server (bug v1.13.0) dan data hilang di HP/server dipulihkan.
 * Jalankan: node kantong/tools/test_daily_mood.js   (butuh paket playwright + chromium)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const TIPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const E = (d, m) => JSON.stringify({ date: d, emotions: [], tags: [], answers: [], mood: m });
const PENG = JSON.stringify({ profile: { name: 'Uji', age: '25–34', conditions: [], extraTags: [] }, custom: [], randomToo: true, lastBackup: '' });
const serverAwal = () => ({ 'u|_pengaturan': PENG, 'u|2026-11-17': E('2026-11-17', 3), 'u|2026-12-01': E('2026-12-01', 2) });
const SNAP = { _pengaturan: PENG, '2026-11-17': E('2026-11-17', 3), '2026-12-01': E('2026-12-01', 2) };
const STATE = { profile: JSON.parse(PENG).profile, custom: [], randomToo: true, demo: false,
  entries: { '2026-11-17': JSON.parse(E('2026-11-17', 3)), '2026-12-01': JSON.parse(E('2026-12-01', 2)) } };

let gagal = 0, lulus = 0;
function cek(nama, ok, info) { console.log((ok ? '✓ ' : '✗ ') + nama + (ok ? '' : ' — ' + info)); ok ? lulus++ : gagal++; }

const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(PUBLIC, p);
  if (!f.startsWith(PUBLIC) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPE[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const ASAL = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch();
  // lokal: { state, sync } yang ditaruh di localStorage HP sebelum Daily Mood dibuka
  async function jalan(lokal, server) {
    const p = await b.newPage(); const ops = [];
    await p.route('**/api-tiruan', async (r) => {
      const body = JSON.parse(r.request().postData());
      const results = body.payload.ops.map((o) => {
        ops.push(o.action + (o.payload ? ' ' + o.payload.id : ''));
        if (o.action === 'jurnal.list') return { opId: o.opId, ok: true, data: { jurnal: Object.keys(server).map((id) => ({ id, isi: server[id] })) } };
        if (o.action === 'jurnal.save') server[o.payload.id] = o.payload.isi;
        if (o.action === 'jurnal.delete') delete server[o.payload.id];
        return { opId: o.opId, ok: true, data: {} };
      });
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, data: { results } }) });
    });
    const err = []; p.on('pageerror', (e) => err.push(e.message));
    await p.goto(ASAL + '/daily-mood/');
    await p.evaluate(({ lokal, api }) => {
      localStorage.clear();
      localStorage.setItem('k_conn', JSON.stringify({ mode: 'remote', api, token: 'x' }));
      localStorage.setItem('k_boot', JSON.stringify({ user: { id: 'u' } }));
      if (lokal.state) localStorage.setItem('ruang-catat-v2', JSON.stringify(lokal.state));
      if (lokal.sync) localStorage.setItem('ruang-catat-sync', JSON.stringify(lokal.sync));
    }, { lokal, api: ASAL + '/api-tiruan' });
    await p.reload(); await p.waitForTimeout(1500);
    const st = await p.evaluate(() => ({ s: JSON.parse(localStorage.getItem('ruang-catat-v2') || 'null'), y: JSON.parse(localStorage.getItem('ruang-catat-sync') || 'null') }));
    await p.close();
    return { ops, err, entries: Object.keys((st.s || {}).entries || {}).sort().join(), profile: !!(st.s || {}).profile, outbox: ((st.y || {}).outbox || []).length, server };
  }
  const tanpaHapus = (r) => !r.ops.some((o) => o.startsWith('jurnal.delete'));
  const DUA = '2026-11-17,2026-12-01';

  let r = await jalan({}, serverAwal());
  cek('HP kosong: catatan diambil dari server', r.entries === DUA && r.profile && !r.err.length, JSON.stringify(r));

  r = await jalan({ sync: { snap: SNAP, outbox: [], at: 1 } }, serverAwal());
  cek('data HP hilang tapi snapshot sisa: tidak ada hapus ke server, data kembali', tanpaHapus(r) && r.entries === DUA && r.profile && Object.keys(r.server).length === 3, JSON.stringify(r));

  r = await jalan({ state: STATE, sync: { snap: SNAP, outbox: [{ k: '2026-11-17', action: 'jurnal.delete' }], at: 1 } }, serverAwal());
  cek('antrean hapus lama di HP dibuang', tanpaHapus(r) && Object.keys(r.server).length === 3 && r.outbox === 0, JSON.stringify(r));

  const s4 = serverAwal(); delete s4['u|2026-12-01'];
  r = await jalan({ state: STATE, sync: { snap: SNAP, outbox: [], at: 1 } }, s4);
  cek('server kehilangan entri: HP tetap punya & mengirim ulang', r.entries === DUA && !!r.server['u|2026-12-01'] && r.outbox === 0, JSON.stringify(r));

  r = await jalan({ state: STATE, sync: { snap: SNAP, outbox: [], at: 1 } }, serverAwal());
  cek('normal: hanya tarik, tanpa kirim', r.ops.join() === 'jurnal.list' && r.entries === DUA, JSON.stringify(r));

  await b.close(); srv.close();
  console.log(`\n${lulus} test lulus, ${gagal} gagal`);
  process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error('GAGAL:', e); process.exit(1); });
