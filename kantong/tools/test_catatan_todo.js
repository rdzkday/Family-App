/*
 * Tes tab Catatan (cari + filter, tag pembuat) dan To-do untuk diri sendiri / pasangan (Agenda & Beranda).
 * Jalankan: node kantong/tools/test_catatan_todo.js   (butuh paket playwright + chromium). SHOT=<folder> untuk menyimpan screenshot.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const TIPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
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
  const ASAL = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'Asia/Jakarta' });
  const p = await c.newPage(), galat = [];
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => galat.push(e.message));
  await p.clock.install({ time: new Date('2026-12-24T10:00:00+07:00') });   // jam tetap: "hari ini" / "besok" bisa diuji
  const jeda = async (ms) => { await p.clock.runFor(ms); await new Promise((r) => setTimeout(r, 60)); };
  const buka = async (u) => { await p.goto('about:blank'); await p.goto(ASAL + u); await jeda(800); };
  const foto = async (nama) => {
    if (process.env.SHOT) for (const tema of ['dark', 'light']) {
      await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), tema); await jeda(300);
      await p.screenshot({ path: path.join(process.env.SHOT, nama + '-' + tema + '.png') });
    }
  };
  await p.goto(ASAL + '/agenda/');
  await p.evaluate(() => localStorage.setItem('k_conn', JSON.stringify({ mode: 'demo' })));

  // ---------- Catatan ----------
  await buka('/agenda/#catatan'); await p.waitForSelector('#ct-q');
  const judul = () => p.locator('#ct-list .t1').allTextContents();
  const tag = () => p.locator('#ct-list .tag').allTextContents();
  const semua = await judul(), info = await p.evaluate(() => ({ aku: me().nama, lain: todoOrang()[1].nama, lainId: todoOrang()[1].id }));
  cek('catatan: tanpa tab Untukku/Bersama/Semua', !(await p.locator('#view .seg button', { hasText: /Untukku|Bersama|Semua/ }).count()), 'masih ada');
  cek('catatan: semua catatan tampil, tag = pembuatnya saja', semua.length >= 3 && (await tag()).length === semua.length && (await tag()).every((x) => x === info.aku || x === info.lain), await tag());
  await foto('catatan');
  await p.fill('#ct-q', 'SAYUR ibu');
  cek('cari: judul & isi, huruf besar/kecil dan urutan bebas', (await judul()).length === 1 && /sayur asem/i.test((await judul())[0]), await judul());
  await p.fill('#ct-q', 'melinjo');
  cek('cari di isi catatan', (await judul()).length === 1, await judul());
  await p.evaluate(() => refresh());
  cek('sinkron tidak menghapus kata yang sedang dicari', (await p.inputValue('#ct-q')) === 'melinjo' && await p.evaluate(() => document.activeElement.id === 'ct-q'), 'hilang');
  await p.fill('#ct-q', 'zzz');
  cek('tidak ketemu: pesan kosong', /Tidak ada catatan yang cocok/.test(await p.textContent('#ct-list')), await p.textContent('#ct-list'));
  await p.click('#ct-qx');
  await p.click('#ct-f'); await p.click('[data-cp="' + info.lainId + '"]');
  cek('filter pembuat', (await tag()).length > 0 && (await tag()).every((x) => x === info.lain), await tag());
  await foto('catatan-filter');
  await p.click('#ct-reset');
  cek('Tampilkan semua mengembalikan daftar', (await judul()).length === semua.length, await judul());
  await p.click('#ct-new'); await p.waitForSelector('#td-isi');
  cek('form catatan tanpa pilihan "Untuk"', !(await p.locator('[data-tp]').count()), 'masih ada');
  await p.fill('#td-isi', '[ ] Telur\n[ ] Susu'); await p.click('#td-save'); await jeda(600);
  await p.click('[data-cj="checklist"]');
  const cl = await p.evaluate(() => { const t = todos().find((x) => /Telur/.test(x.isi) && /Susu/.test(x.isi)); return { pemilik: t.pemilik, oleh: t.oleh === me().id }; });
  cek('catatan baru: bisa diubah berdua, tercatat pembuatnya, masuk filter Checklist', cl.pemilik === 'bersama' && cl.oleh && (await judul()).some((x) => /Telur/.test(x)), [cl, await judul()]);

  // ---------- To-do ----------
  await buka('/agenda/'); await p.waitForSelector('#td-new');
  cek('to-do: pilihan hanya Untukku & Untuk pasangan', (await p.locator('[data-tf]').allTextContents()).join() === 'Untukku,Untuk ' + info.lain, await p.locator('[data-tf]').allTextContents());
  await p.click('[data-tf="' + info.lainId + '"]');
  await p.click('#td-jam-tg'); await p.fill('#td-jam-new', '09:00');
  await p.fill('#td-new', 'Tes titip paket'); await p.click('#td-kirim'); await jeda(200);
  cek('toast: siapa & kapan diingatkan (jam sudah lewat = besok)', (await p.textContent('#toast')) === 'Tersimpan. ' + info.lain + ' diingatkan besok jam 09.00', await p.textContent('#toast'));
  const titip = p.locator('.todo-row', { hasText: 'Tes titip paket' });
  cek('masuk daftar pasangan, berlabel jam & pengirim', /Besok 09\.00/.test(await titip.textContent()) && (await titip.textContent()).includes('dari ' + info.aku), await titip.textContent());
  await foto('todo-untuk');
  await titip.locator('.todo-main').click(); await p.waitForSelector('#td-save');
  await p.fill('#td-judul', 'Tes titip paket besar'); await p.click('#td-save'); await jeda(600);
  cek('pembuat bisa mengubah to-do untuk pasangan', /paket besar/.test(await titip.textContent()), await titip.textContent());
  await titip.locator('[data-tdel]').click(); await jeda(200);
  cek('pembuat bisa menghapusnya', !(await titip.count()), 'masih ada');
  await p.click('.toast-aksi'); await jeda(200);
  await p.click('[data-tf]:first-child');
  cek('tidak muncul di daftar Untukku', !(await titip.count()), 'muncul');
  await p.click('#td-jam-tg'); await p.fill('#td-jam-new', '11:30');
  await p.fill('#td-new', 'Tes minum obat'); await p.click('#td-kirim'); await jeda(200);
  cek('jam belum lewat = hari ini', (await p.textContent('#toast')) === 'Tersimpan. Kamu diingatkan hari ini jam 11.30', await p.textContent('#toast'));
  await p.locator('.todo-row', { hasText: 'Tes minum obat' }).locator('.todo-main').click(); await p.waitForSelector('[data-tp]');
  cek('form to-do: tanpa pilihan Bersama', (await p.locator('[data-tp]').count()) === 2, await p.locator('[data-tp]').allTextContents());
  await foto('todo-form');
  await p.click('#td-jenis');
  cek('dijadikan agenda: Bersama tersedia lagi', (await p.locator('[data-tp]').count()) === 3, await p.locator('[data-tp]').allTextContents());
  const lama = await p.evaluate(() => { const t = todos().find((x) => isTugas(x) && x.pemilik === 'bersama'); return t && [me().id, todoOrang()[1].id].every((id) => tugasUntuk(id).includes(t)); });
  cek('to-do lama milik Bersama tetap ada di dua daftar', lama, lama);

  // ---------- Beranda ----------
  await buka('/'); await p.waitForSelector('[data-brtf]');
  cek('Beranda: pilihan to-do sama', (await p.locator('[data-brtf]').allTextContents()).join() === 'Untukku,Untuk ' + info.lain, await p.locator('[data-brtf]').allTextContents());
  await p.click('#br-add-who');
  cek('Beranda: tambah cepat berganti ke pasangan', (await p.textContent('#br-add-who')).includes(info.lain), await p.textContent('#br-add-who'));
  await p.click('#br-add-who');
  cek('Beranda: lalu kembali ke diri sendiri (tanpa Bersama)', (await p.textContent('#br-add-who')).includes(info.aku), await p.textContent('#br-add-who'));
  await p.click('[data-addt="catatan"]');
  cek('Beranda: catatan tanpa pilihan "Untuk"', !(await p.locator('#br-add-who').count()), 'masih ada');
  await p.fill('#br-add-in', 'Catatan dari beranda'); await p.click('#br-add-save'); await jeda(300);
  cek('Beranda: catatan tersimpan & tampil dengan nama pembuat', (await p.locator('.br-todo.note', { hasText: 'Catatan dari beranda' }).textContent()).includes(info.aku), 'tidak ada');
  cek('tanpa geser horizontal', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'melebar');
  cek('tanpa error JS', !galat.length, galat);
  await b.close(); srv.close();
  console.log(gagal ? '\n' + gagal + ' tes GAGAL' : '\nSemua tes lulus');
  process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
