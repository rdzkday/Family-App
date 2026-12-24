/*
 * Tes Pomodoro di to-do: durasi bawaan & diubah, musik lofi, jeda, pergantian fokus/istirahat, pindah halaman, selesai.
 * Jalankan: node kantong/tools/test_pomodoro.js   (butuh paket playwright + chromium). SHOT=<folder> untuk menyimpan screenshot.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const TIPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
let gagal = 0;
function cek(nama, ok, info) { console.log((ok ? '✓ ' : '✗ ') + nama + (ok ? '' : ' — ' + JSON.stringify(info))); if (!ok) gagal++; }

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
  const URL_AGENDA = 'http://127.0.0.1:' + srv.address().port + '/agenda/';
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'Asia/Jakarta' });
  const p = await c.newPage(), galat = [];
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => galat.push(e.message));
  await p.clock.install({ time: new Date('2026-12-24T10:00:00+07:00') });
  const nyata = (ms) => new Promise((r) => setTimeout(r, ms));
  const maju = async (ms) => { await p.clock.runFor(ms); await nyata(120); };
  const lompat = async (ms) => { await p.clock.fastForward(ms); await p.clock.runFor(600); await nyata(200); };
  const jam = () => p.locator('.pomo-jam').textContent();
  const fase = () => p.locator('.pomo-fase strong').textContent();
  const suara = () => p.evaluate(() => { const e = PomoSuara.el; return { apa: PomoSuara.kini, berkas: PomoSuara.berkas, src: e ? e.src : '', main: !!e && !e.paused, ulang: !!e && e.loop, bisu: !!e && e.muted, galat: e && e.error ? e.error.message : '' }; });
  const foto = async (nama) => {
    if (process.env.SHOT) for (const tema of ['dark', 'light']) {
      await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), tema); await maju(300);
      await p.screenshot({ path: path.join(process.env.SHOT, nama + '-' + tema + '.png') });
    }
  };

  await p.goto(URL_AGENDA);
  await p.evaluate(() => localStorage.setItem('k_conn', JSON.stringify({ mode: 'demo' })));
  await p.goto(URL_AGENDA); await maju(800); await p.waitForSelector('#td-new');

  // ---------- atur & mulai ----------
  await p.fill('#td-new', 'Tes tulis laporan'); await p.click('#td-kirim'); await maju(200);
  const baris = p.locator('.todo-row', { hasText: 'Tes tulis laporan' });
  await baris.locator('[data-tpomo]').click(); await maju(400); await p.waitForSelector('#pm-mulai');
  cek('bawaan 25-5, lofi menyala', (await p.inputValue('#pm-fokus')) === '25' && (await p.inputValue('#pm-rehat')) === '5' && (await p.getAttribute('#pm-lofi', 'aria-checked')) === 'true', 'beda');
  cek('belum ada suara sebelum dimulai', !(await suara()).main, await suara());
  await foto('pomo-atur');
  await p.click('#pm-mulai'); await nyata(500); await maju(500);
  let s = await suara();
  cek('dimulai: lofi berbunyi & berulang', s.main && s.apa === 'lofi' && s.ulang && !s.bisu && !s.galat, s);
  cek('waktu mulai dari 25 menit', /^2[45]:\d\d$/.test(await jam()) && (await fase()) === 'Fokus', [await jam(), await fase()]);
  cek('lagu bawaan: Tenang', s.berkas === 'lofi-tenang', s);
  for (const l of ['beat', 'hujan', 'tenang', 'hujan']) {
    const lama = (await suara()).src; await p.click('#pm-lagu-' + l); await nyata(350); s = await suara();
    cek('ganti lagu saat berjalan: ' + l, s.main && s.apa === 'lofi' && s.berkas === 'lofi-' + l && s.src !== lama && !s.galat && (await p.getAttribute('#pm-lagu-' + l, 'aria-pressed')) === 'true', s);
  }
  await p.click('#pm-lagu-tenang'); await p.click('#pm-lagu-beat'); await p.click('#pm-lagu-hujan'); await nyata(400); s = await suara();
  cek('ganti lagu cepat berturut: yang terakhir berbunyi', s.main && s.apa === 'lofi' && s.berkas === 'lofi-hujan', s);
  await lompat(7 * 60000);
  await foto('pomo-fokus');

  // ---------- jeda, lanjut, musik ----------
  await p.click('#pm-jeda'); const beku = await jam(); await lompat(60000);
  cek('jeda: waktu & musik berhenti', (await jam()) === beku && !(await suara()).main && (await fase()) === 'Fokus dijeda', [beku, await jam()]);
  await p.click('#pm-jeda'); await nyata(300); await maju(300);
  cek('lanjut: musik kembali', (await suara()).main && (await fase()) === 'Fokus', await suara());
  await p.click('#pm-suara'); await nyata(100);
  cek('musik bisa dimatikan, waktu tetap jalan', !(await suara()).main && (await fase()) === 'Fokus' && /Nyalakan/.test(await p.textContent('#pm-suara')), await suara());
  await p.click('#pm-suara'); await nyata(300);
  cek('musik dinyalakan lagi', (await suara()).main, await suara());

  // ---------- tutup sheet: bar tetap ada di semua tab ----------
  await p.click('.sheet [data-close]'); await maju(500);
  cek('bar berjalan di atas daftar', /^\d\d:\d\d$/.test(await p.textContent('.pomo-bar-j')) && /Tes tulis laporan/.test(await p.textContent('.pomo-bar')), await p.textContent('.pomo-slot'));
  await foto('pomo-bar');
  await p.click('[data-brgo="catatan"]'); await maju(200);
  cek('bar ikut di tab Catatan, musik tidak putus', (await p.locator('.pomo-bar').count()) === 1 && (await suara()).main, await suara());
  await p.click('[data-brgo="todo"]'); await maju(200);
  cek('tanpa geser horizontal', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'melebar');

  // ---------- pindah halaman ----------
  const sebelum = await p.evaluate(() => Pomo.p.akhir);
  await p.goto('about:blank'); await p.goto(URL_AGENDA); await maju(800); await p.waitForSelector('.pomo-bar');
  cek('halaman dibuka ulang: timer lanjut dari waktu yang sama', (await p.evaluate(() => Pomo.p.akhir)) === sebelum, sebelum);
  await p.click('.pomo-bar-m'); await nyata(400); await maju(500);
  cek('ketukan pertama menyalakan musik lagi, lagu yang sama', (await suara()).main && (await suara()).berkas === 'lofi-hujan', await suara());

  // ---------- pergantian fase ----------
  const sisa = await p.evaluate(() => Pomo.p.akhir - Date.now());
  await lompat(sisa - 2000); await maju(3000);
  s = await suara();
  cek('fokus selesai: istirahat 5 menit otomatis, lofi berhenti, bunyi selesai', (await fase()) === 'Istirahat' && /^0[45]:/.test(await jam()) && s.apa !== 'lofi', [await fase(), await jam(), s]);
  cek('sesi dihitung', /1 sesi selesai/.test(await p.textContent('.pomo-fase')), await p.textContent('.pomo-fase'));
  await foto('pomo-istirahat');
  await lompat(5 * 60000);
  cek('istirahat selesai: menunggu, tidak mulai sendiri', (await fase()) === 'Istirahat selesai' && (await p.locator('#pm-lagi').count()) === 1, await fase());
  await p.click('#pm-lagi'); await nyata(300); await maju(300);
  cek('fokus lagi: lofi kembali', (await fase()) === 'Fokus' && (await suara()).main && (await suara()).apa === 'lofi', await suara());
  await lompat(3 * 3600000);
  cek('lama terkunci: langsung ke keadaan yang benar', (await fase()) === 'Istirahat selesai' && !(await suara()).main && /2 sesi/.test(await p.textContent('.pomo-fase')), [await fase(), await suara()]);

  // ---------- selesai & durasi diingat ----------
  await p.click('#pm-selesai'); await maju(600);
  cek('To-do selesai: tercentang, pomodoro berakhir', (await p.evaluate(() => todos().find((t) => t.judul === 'Tes tulis laporan').selesai)) === true && !(await p.locator('.pomo-bar').count()) && (await p.evaluate(() => localStorage.getItem('k_pomo'))) === null, 'belum');
  cek('to-do selesai tidak punya tombol pomodoro', !(await baris.locator('[data-tpomo]').count()), 'ada');
  await p.locator('[data-tpomo]').first().click(); await maju(400);
  await p.click('[data-lk="pm-fokus"][data-d="5"]'); await p.fill('#pm-rehat', '999'); await p.press('#pm-rehat', 'Tab');
  cek('durasi: tombol +5 & batas maksimal', (await p.inputValue('#pm-fokus')) === '30' && (await p.inputValue('#pm-rehat')) === '60', [await p.inputValue('#pm-fokus'), await p.inputValue('#pm-rehat')]);
  await p.fill('#pm-fokus', '50'); await p.fill('#pm-rehat', '10'); await p.click('#pm-lofi'); await p.click('#pm-mulai'); await nyata(300); await maju(300);
  s = await suara();
  cek('tanpa lofi: tidak ada musik', !(s.main && !s.bisu), s);
  await p.click('#pm-akhiri'); await maju(500);
  await p.locator('[data-tpomo]').first().click(); await maju(400);
  cek('lofi mati: pilihan lagu disembunyikan, dinyalakan: lagu terakhir terpilih', !(await p.locator('#pm-lagu').isVisible()) && (await p.getAttribute('#pm-lagu-hujan', 'aria-pressed')) === 'true', 'beda');
  cek('durasi & pilihan lofi terakhir diingat', (await p.inputValue('#pm-fokus')) === '50' && (await p.inputValue('#pm-rehat')) === '10' && (await p.getAttribute('#pm-lofi', 'aria-checked')) === 'false', 'tidak');

  const izin = await p.evaluate(() => { const t = (o) => /data-tpomo/.test(todoRow(Object.assign({ id: 'x', tipe: 'todo', judul: 'x', isi: '', pemilik: me().id, tanggal: '', jam: '' }, o))); return [t({}), t({ pemilik: 'bersama' }), t({ pemilik: todoOrang()[1].id, oleh: me().id }), t({ tanggal: '2026-12-24' })].join(); });
  cek('tombol hanya di to-do sendiri & Bersama', izin === 'true,true,false,false', izin);
  cek('tanpa error JS', !galat.length, galat);
  await b.close(); srv.close();
  console.log(gagal ? '\n' + gagal + ' tes GAGAL' : '\nSemua tes lulus');
  process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
