/*
 * Tes isi mode demo (public/shared/demo.js). Jalankan: node kantong/tools/test_demo.js
 * Mode demo harus langsung berisi data contoh di semua fitur, tanpa tutorial / isi data awal,
 * dan setiap langkah pengisian lolos aturan core (tidak ada aksi yang ditolak).
 */
var path = require('path'), fs = require('fs'), vm = require('vm');
var C = require(path.join(__dirname, '..', '..', 'public', 'shared', 'core.js'));

var lulus = 0, gagal = 0;
function ok(nama, syarat, info) { if (syarat) { lulus++; return; } gagal++; console.log('GAGAL: ' + nama + (info === undefined ? '' : '  -> ' + info)); }

// muat demo.js seperti di browser (skrip biasa), tangkap peringatan aksi yang gagal
var peringatan = [];
var ctx = { console: { warn: function (m) { peringatan.push(m); }, log: console.log }, window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'shared', 'demo.js'), 'utf8') + '\nthis.DemoIsi = DemoIsi; this.DEMO_FITUR = DEMO_FITUR; this.DEMO_VERSI = DEMO_VERSI;', ctx);
var D = ctx.DemoIsi;
var R = { id: 'riki', nama: 'Riki', buku: 'riki' }, F = { id: 'istri', nama: 'Febie', buku: 'istri' };
var NOW = new Date().toISOString();
function h(st, u, a, p) { return C.handle(st, u, a, p || {}, NOW); }

console.log('Kantong, Agenda, Mini, Brangkas');
var data = D.utama(C);
var st = C.memoryStore(JSON.parse(JSON.stringify(data))); st.fitur = ctx.DEMO_FITUR;
var boot = h(st, R, 'bootstrap');
ok('fitur Mini & Brangkas menyala di demo', boot.fitur && boot.fitur.kantong_mini === true && boot.fitur.brangkas === true);
ok('buku RT sudah punya manajer (layar pilih manajer dilewati)', st.all('Buku').every(function (b) { return b.tipe !== 'Bersama' || !!b.manajer; }));
ok('semua buku sudah berkategori (wizard template dilewati)', ['riki', 'istri', 'rt'].every(function (b) { return !C.bukuKosong({ Kategori: st.all('Kategori'), Transaksi: st.all('Transaksi'), Budget: st.all('Budget'), Buku: st.all('Buku') }, b); }));
var bulan = new Date(); var bl = bulan.getFullYear() + '-' + ('0' + (bulan.getMonth() + 1)).slice(-2);
ok('budget bulan ini terisi', st.all('Budget').some(function (b) { return b.bulan === bl; }));
ok('transaksi > 30', st.all('Transaksi').filter(function (t) { return !t.dihapus; }).length > 30, st.all('Transaksi').length);
ok('tidak ada transaksi di masa depan', st.all('Transaksi').every(function (t) { return t.tanggal <= new Date(Date.now() + 864e5).toISOString().slice(0, 10); }));
ok('saldo semua kantong tidak minus', Object.keys(boot.saldo).every(function (k) { return boot.saldo[k] >= 0; }), JSON.stringify(boot.saldo));
var todo = st.all('Todo');
ok('ada to-do & catatan', todo.some(function (t) { return t.tipe !== 'catatan'; }) && todo.some(function (t) { return t.tipe === 'catatan'; }));
ok('ada to-do selesai', todo.some(function (t) { return C.bool(t.selesai); }));
ok('siklus aktif & terlihat Riki', h(st, R, 'siklus.list').siklus.length >= 3);
ok('siklus terlihat Febie', h(st, F, 'siklus.list').siklus.length >= 3);
ok('2 Kantong Mini', h(st, R, 'km.list').kantong_mini.length === 2);
ok('Kantong Mini terlihat Febie (member)', h(st, F, 'km.list').kantong_mini.length === 2);
ok('Brangkas 3 aset', h(st, R, 'brangkas.list').aset.length === 3);

console.log('Komitmen');
var ks = C.memoryStore(D.komitmen(C)), kl = h(ks, R, 'komitmen.list');
ok('5 pasal berlaku', kl.pasal.filter(function (p) { return p.status === 'berlaku'; }).length === 5, kl.pasal.map(function (p) { return p.status; }));
ok('1 usulan menunggu TTD', kl.menunggu_ttd === 1, kl.menunggu_ttd);

console.log('Couple Journaling');
var cs = C.memoryStore({ Users: [{ id: 'riki', nama: 'Riki', buku: 'riki' }, { id: 'istri', nama: 'Febie', buku: 'istri' }], JurnalPasangan: D.cj(C).JurnalPasangan });
var cv = h(cs, R, 'cj.state');
ok('CJ aktif (persetujuan berdua sudah)', cv.aktif === true);
ok('fondasi terisi', !!(cv.fondasi && cv.fondasi.visi));
ok('isian harian 2 orang', (cv.isian || []).filter(function (x) { return x.pemilik === 'istri'; }).length >= 5 && cv.isian.filter(function (x) { return x.pemilik === 'riki'; }).length >= 5);
ok('ada topik untuk dibahas', (cv.topik || []).length >= 1);

console.log('Daily Mood');
var m = D.mood();
ok('profil terisi (onboarding mood dilewati)', !!(m.profile && m.profile.name));
ok('jurnal >= 14 hari', Object.keys(m.entries).length >= 14);
ok('entri hari ini ada', !!m.entries[Object.keys(m.entries).sort().pop()]);

ok('tidak ada aksi demo yang ditolak', peringatan.length === 0, peringatan.join(' | '));
console.log('\n' + lulus + ' cek lulus, ' + gagal + ' gagal.');
if (gagal) process.exit(1);
