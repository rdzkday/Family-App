/*
 * Tes Journal (dulu Daily Mood, public/daily-mood/app.js) di browser sungguhan (Playwright + Chromium) dengan server tiruan.
 * - Sinkron: HP tidak pernah menghapus catatan di server (bug v1.13.0) dan data hilang di HP/server dipulihkan.
 * - Satu halaman: catat susulan tanggal lalu, agenda (milikku + bersama) di kalender, rantai catat + lencana, PDF refleksi.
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
  async function jalan(lokal, server, aksi, todos) {
    const p = await b.newPage({ acceptDownloads: true }); const ops = [];
    await p.route('**/api-tiruan', async (r) => {
      const body = JSON.parse(r.request().postData());
      const results = body.payload.ops.map((o) => {
        ops.push(o.action + (o.payload ? ' ' + o.payload.id : ''));
        if (o.action === 'todo.list') return { opId: o.opId, ok: true, data: { todos: todos || [] } };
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
    const hasil = aksi ? await aksi(p) : null;
    const st = await p.evaluate(() => ({ s: JSON.parse(localStorage.getItem('ruang-catat-v2') || 'null'), y: JSON.parse(localStorage.getItem('ruang-catat-sync') || 'null') }));
    await p.close();
    return { hasil, ops, err, entries: Object.keys((st.s || {}).entries || {}).sort().join(), profile: !!(st.s || {}).profile, outbox: ((st.y || {}).outbox || []).length, server };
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
  cek('normal: hanya tarik (jurnal + agenda baca saja), tanpa kirim', r.ops.join() === 'jurnal.list,todo.list' && r.entries === DUA, JSON.stringify(r));

  // ---------- Journal satu halaman ----------
  const pad = (n) => String(n).padStart(2, '0');
  const tgl = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const H0 = tgl(0), H1 = tgl(-1), H2 = tgl(-2), H3 = tgl(-3);
  const ent = (d, m) => ({ date: d, emotions: [], tags: [], answers: [], mood: m });
  const st2 = { profile: STATE.profile, custom: [], randomToo: true, demo: false, entries: { [H2]: ent(H2, 4), [H3]: ent(H3, 3) } };
  const snap2 = { _pengaturan: PENG, [H2]: JSON.stringify(ent(H2, 4)), [H3]: JSON.stringify(ent(H3, 3)) };
  const srv2 = () => ({ 'u|_pengaturan': PENG, ['u|' + H2]: snap2[H2], ['u|' + H3]: snap2[H3] });

  // catat susulan: pilih kemarin di kalender, pilih mood -> tersimpan & terkirim untuk tanggal kemarin, rantai jadi 3 -> lencana
  r = await jalan({ state: st2, sync: { snap: snap2, outbox: [], at: 1 } }, srv2(), async (p) => {
    const awal = await p.textContent('#st-h');
    await p.click('[data-day="' + H1 + '"]');
    const judul = await p.textContent('#hari-h');
    await p.click('[data-mood="2"]'); await p.waitForTimeout(800);
    const dialog = await p.evaluate(() => { const d = document.getElementById('rayakan'); return d.open ? d.textContent : ''; });
    if (dialog) await p.click('[data-act="ry-tutup"]');
    return { awal, judul, dialog, akhir: await p.textContent('#st-h'), wajah: await p.$$eval('.day.isi', (x) => x.length) };
  });
  const sv = JSON.parse(r.server['u|' + H1] || 'null');
  cek('catat susulan: kemarin tersimpan & terkirim ke server', !!sv && sv.mood === 2 && sv.date === H1 && /^\w+, /.test(r.hasil.judul), JSON.stringify({ hasil: r.hasil, sv }));
  cek('rantai catat: putus (0) -> kemarin diisi susulan -> 3 hari beruntun', /^0 /.test(r.hasil.awal) && /^3 /.test(r.hasil.akhir), JSON.stringify(r.hasil));
  cek('lencana 3 hari dirayakan sekali', /Langkah awal/.test(r.hasil.dialog), JSON.stringify(r.hasil));

  // buka lagi: lencana yang sudah diraih tidak dirayakan ulang, rantai tetap
  const st3 = JSON.parse(JSON.stringify(st2)); st3.entries[H1] = ent(H1, 2);
  r = await jalan({ state: Object.assign(st3, { lencana: [3] }) }, srv2(), async (p) => {
    await p.click('[data-day="' + H0 + '"]');
    await p.click('[data-mood="4"]'); await p.waitForTimeout(500);
    return { dialog: await p.evaluate(() => document.getElementById('rayakan').open), st: await p.textContent('#st-h') };
  });
  cek('lencana tidak dirayakan ulang; rantai jadi 4', r.hasil.dialog === false && /4/.test(r.hasil.st), JSON.stringify(r.hasil));

  // agenda: milikku + bersama tampil di tanggal itu, milik orang lain tidak; titik agenda di kalender
  const todos = [
    { id: 'a', tipe: 'todo', judul: 'Rapat klien', pemilik: 'u', tanggal: H0, jam: '09:00' },
    { id: 'b', tipe: 'todo', judul: 'Makan malam keluarga', pemilik: 'bersama', tanggal: H0, jam: '' },
    { id: 'c', tipe: 'todo', judul: 'Agenda pasangan', pemilik: 'x', tanggal: H0, jam: '10:00' },
    { id: 'd', tipe: 'catatan', judul: 'Catatan bebas', pemilik: 'u', tanggal: '' }
  ];
  r = await jalan({ state: st2 }, srv2(), async (p) => ({
    li: await p.$$eval('#hari .ag-list li', (x) => x.map((e) => e.textContent)),
    titik: await p.$$eval('[data-day="' + H0 + '"] .ag', (x) => x.length)
  }), todos);
  cek('agenda di tanggal terpilih: milikku + bersama saja', r.hasil.li.length === 2 && /Rapat klien/.test(r.hasil.li.join()) && /Bersama/.test(r.hasil.li.join()) && !/pasangan/.test(r.hasil.li.join()) && r.hasil.titik === 1 && !r.err.length, JSON.stringify(r));

  // refleksi: kesimpulan tampil & PDF bulanan + tahunan terbuat
  r = await jalan({ state: st3 }, srv2(), async (p) => {
    await p.click('[data-act="refleksi"]');
    const simpul = await p.$$eval('.simpul li', (x) => x.length);
    const d1 = p.waitForEvent('download'); await p.click('[data-act="pdf"]'); const f1 = await d1;
    await p.click('[data-ref="tahun"]');
    const tahun = await p.$$eval('.tahun .tb', (x) => x.length);
    const d2 = p.waitForEvent('download'); await p.click('[data-act="pdf"]'); const f2 = await d2;
    const ukuran = async (f) => fs.statSync(await f.path()).size;
    return { simpul, tahun, n1: f1.suggestedFilename(), n2: f2.suggestedFilename(), s1: await ukuran(f1), s2: await ukuran(f2) };
  });
  cek('refleksi: kesimpulan + PDF bulan & tahun', r.hasil.simpul >= 2 && r.hasil.tahun === 12 && /^Journal \d{4}-\d{2}\.pdf$/.test(r.hasil.n1) && /^Journal \d{4}\.pdf$/.test(r.hasil.n2) && r.hasil.s1 > 3000 && r.hasil.s2 > r.hasil.s1 && !r.err.length, JSON.stringify(r.hasil) + r.err.join());

  await b.close(); srv.close();
  console.log(`\n${lulus} test lulus, ${gagal} gagal`);
  process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error('GAGAL:', e); process.exit(1); });
