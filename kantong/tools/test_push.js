/*
 * Tes push notifikasi agenda (supabase/functions/kantong/push.mjs + jalur api.mjs) di Node.
 * Database & pengirim Web Push tiruan. Jalankan: node kantong/tools/test_push.js
 */
const path = require('path');
const assert = require('assert');
const crypto = require('crypto');
const FN = path.join(__dirname, '..', '..', 'supabase', 'functions', 'kantong');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

let lulus = 0;
const t = async (nama, fn) => { await fn(); lulus++; console.log('✓', nama); };

const USERS = [{ id: 'riki', nama: 'Riki' }, { id: 'istri', nama: 'Febie' }];
const todo = (o) => Object.assign({ id: 'x', judul: 'X', pemilik: 'riki', tanggal: '2026-12-02', jam: '', selesai: false, tipe: 'todo', oleh: 'riki', dihapus: '' }, o);

function mockDb(awal) {
  const db = Object.assign({ todo: [], langganan: [], atur: [], terkirim: new Set(), fitur: {}, panggil: [] }, awal || {});
  const fetch = async (url, opt) => {
    const nama = url.match(/\/rpc\/(\w+)$/)[1], a = JSON.parse(opt.body || '{}');
    db.panggil.push(nama);
    let r = null;
    if (nama === 'kantong_push_muat') r = { rumah_tangga: [{ rt: 'rt_1', todo: db.todo, users: USERS, fitur: db.fitur }].concat(db.rtLain || []),
      langganan: db.langganan, atur: db.atur };
    else if (nama === 'kantong_push_klaim') r = a.p_kunci.filter((k) => !db.terkirim.has(k) && db.terkirim.add(k));
    else if (nama === 'kantong_push_hasil') { db.langganan = db.langganan.filter((s) => !a.p_hapus.includes(s.id)); db.hasil = a; }
    else if (nama === 'kantong_push_daftar') {
      db.langganan = db.langganan.filter((s) => s.id !== a.p_id).concat([{ id: a.p_id, user_id: a.p_user, endpoint: a.p_endpoint, p256dh: a.p_p256dh, auth: a.p_auth }]);
    } else if (nama === 'kantong_push_status') {
      const at = db.atur.find((x) => x.id === a.p_user);
      r = { atur: at || null, perangkat: db.langganan.filter((s) => s.user_id === a.p_user).length, terdaftar: db.langganan.some((s) => s.id === a.p_id && s.user_id === a.p_user) };
    } else if (nama === 'kantong_push_hapus') db.langganan = db.langganan.filter((s) => !(s.id === a.p_id && s.user_id === a.p_user));
    else if (nama === 'kantong_push_atur') db.atur = db.atur.filter((x) => x.id !== a.p_user).concat([{ id: a.p_user, menit: a.p_menit, pagi: a.p_pagi }]);
    else if (nama === 'kantong_push_milik') r = db.langganan.filter((s) => s.user_id === a.p_user);
    else if (nama === 'kantong_muat') { assert.strictEqual(a.p_rt, 'rt_1'); r = { users: USERS.map((u) => ({ ...u, buku: u.id })), buku: [] }; }
    else if (nama === 'kantong_sesi') r = a.p_hash === sha('r'.repeat(40)) ? { user_id: 'riki', wajib_ganti: false, rt: 'rt_1', kalender: true } : null;
    else if (nama === 'kantong_fitur') r = db.fitur;
    else throw new Error('rpc tidak dikenal ' + nama);
    return { ok: true, status: 200, text: async () => (r === null ? '' : JSON.stringify(r)) };
  };
  return { db, cfg: { url: 'https://db.test', serviceKey: 'SERVICE', fetch } };
}
function mockPush(gagalUntuk) {
  const log = [];
  return { log, publicKey: 'PUB',
    async kirim(sub, notif) { log.push({ sub, notif }); const g = (gagalUntuk || {})[sub.endpoint]; return g ? g : { ok: true }; } };
}

(async () => {
  const P = await import(path.join(FN, 'push.mjs'));
  const api = await import(path.join(FN, 'api.mjs'));

  await t('geserMenit lintas hari', () => {
    assert.strictEqual(P.geserMenit('2026-12-02', '00:10', -30), '2026-12-01T23:40');
    assert.strictEqual(P.geserMenit('2026-12-31', '23:50', 30), '2027-01-01T00:20');
  });

  await t('agenda berjam: 30 menit sebelum (bawaan), hanya dalam jendela', () => {
    const td = [todo({ id: 'a', judul: 'Dokter gigi', jam: '10:00' })];
    assert.strictEqual(P.agendaJatuhTempo(td, USERS, [], '2026-12-02T09:29').length, 0, 'belum waktunya');
    const r = P.agendaJatuhTempo(td, USERS, [], '2026-12-02T09:30');
    assert.strictEqual(r.length, 1);
    assert.strictEqual(r[0].user_id, 'riki');
    assert.strictEqual(r[0].kunci, 'riki|a|2026-12-02T09:30');
    assert.strictEqual(r[0].notif.title, 'Agenda: Dokter gigi');
    assert.strictEqual(r[0].notif.body, 'Jam 10.00 · 30 menit lagi');
    assert.strictEqual(P.agendaJatuhTempo(td, USERS, [], '2026-12-02T09:49').length, 1, 'cron telat masih dikirim');
    assert.strictEqual(P.agendaJatuhTempo(td, USERS, [], '2026-12-02T09:50').length, 0, 'lewat jendela 20 menit');
  });

  await t('pilihan per user: menit & jam pagi', () => {
    const atur = [{ id: 'riki', menit: 0, pagi: '06:30' }];
    const r = P.agendaJatuhTempo([todo({ id: 'a', jam: '10:00' })], USERS, atur, '2026-12-02T10:00');
    assert.strictEqual(r[0].notif.body, 'Jam 10.00 · mulai sekarang');
    const s = P.agendaJatuhTempo([todo({ id: 'b', judul: 'Arisan' })], USERS, atur, '2026-12-02T06:30');
    assert.strictEqual(s.length, 1);
    assert.strictEqual(s[0].notif.body, 'Hari ini · seharian');
    assert.strictEqual(P.agendaJatuhTempo([todo({ id: 'b' })], USERS, [], '2026-12-02T06:30').length, 0, 'bawaan 07:00');
    assert.strictEqual(P.agendaJatuhTempo([todo({ id: 'c', jam: '09:00' })], USERS, [{ id: 'riki', menit: 120, pagi: '07:00' }], '2026-12-02T07:00')[0].notif.body, 'Jam 09.00 · 2 jam lagi');
  });

  await t('bersama → dua orang, masing-masing dengan pilihannya; evaluasi diberi judul', () => {
    const atur = [{ id: 'istri', menit: 60, pagi: '07:00' }];
    const td = [todo({ id: 'e', tipe: 'evaluasi', judul: 'Evaluasi bulanan', pemilik: 'bersama', jam: '19:00' })];
    const riki = P.agendaJatuhTempo(td, USERS, atur, '2026-12-02T18:30');
    const febie = P.agendaJatuhTempo(td, USERS, atur, '2026-12-02T18:00');
    assert.deepStrictEqual(riki.map((x) => x.user_id), ['riki']);
    assert.deepStrictEqual(febie.map((x) => x.user_id), ['istri']);
    assert.strictEqual(febie[0].notif.title, 'Evaluasi: Evaluasi bulanan');
    assert.strictEqual(febie[0].notif.body, 'Jam 19.00 · 1 jam lagi · Bersama');
  });

  await t('dilewati: selesai, dihapus, catatan, to-do tanpa tanggal, user tak dikenal', () => {
    const td = [todo({ id: '1', jam: '10:00', selesai: true }), todo({ id: '2', jam: '10:00', dihapus: 'x' }),
      todo({ id: '3', tipe: 'catatan', jam: '10:00' }), todo({ id: '4', tanggal: '', jam: '10:00' }), todo({ id: '5', pemilik: 'tamu', jam: '10:00' })];
    assert.strictEqual(P.agendaJatuhTempo(td, USERS, [], '2026-12-02T09:30').length, 0);
  });

  await t('to-do berjam: sekali tepat di jamnya, ke pemiliknya saja, tanpa menit pengingat agenda', () => {
    const td = (o) => [todo(Object.assign({ id: 'j', judul: 'Beli galon', tanggal: null, jam: '09:00', pemilik: 'istri', oleh: 'riki', dibuat: '2026-12-02T08:10:00+07:00' }, o))];
    const di = (o, kini) => P.agendaJatuhTempo(td(o), USERS, [], kini);
    assert.strictEqual(di({}, '2026-12-02T08:30').length, 0, 'tidak 30 menit sebelum');
    const r = di({}, '2026-12-02T09:00');
    assert.strictEqual(r.length, 1);
    assert.strictEqual(r[0].kunci, 'istri|j|2026-12-02T09:00');
    assert.deepStrictEqual([r[0].notif.title, r[0].notif.body, r[0].notif.url], ['To-do: Beli galon', 'Jam 09.00 · dari Riki', 'agenda/']);
    assert.strictEqual(di({}, '2026-12-03T09:00').length, 0, 'tidak berulang tiap hari');
    assert.strictEqual(di({ dibuat: '2026-12-02T10:00:00+07:00' }, '2026-12-02T10:00').length, 0, 'jam sudah lewat: bukan hari ini');
    assert.strictEqual(di({ dibuat: '2026-12-31T10:00:00+07:00' }, '2027-01-01T09:00').length, 1, 'jam sudah lewat: besok');
    assert.strictEqual(di({ diubah: '2026-12-04T07:00:00+07:00' }, '2026-12-04T09:00').length, 1, 'jam diubah: dihitung dari perubahan');
    assert.strictEqual(di({ selesai: true }, '2026-12-02T09:00').length, 0);
    assert.strictEqual(di({ jam: '' }, '2026-12-02T09:00').length, 0);
    assert.strictEqual(di({ pemilik: 'bersama' }, '2026-12-02T09:00').length, 2, 'to-do lama milik Bersama: dua orang');
  });

  await t('agenda milik pasangan dibuat oleh orang lain diberi keterangan', () => {
    const r = P.agendaJatuhTempo([todo({ id: 'a', pemilik: 'istri', oleh: 'riki', jam: '10:00' })], USERS, [], '2026-12-02T09:30');
    assert.strictEqual(r[0].notif.body, 'Jam 10.00 · 30 menit lagi · dari Riki');
  });

  await t('cron: kirim sekali ke semua HP pemilik, klaim mencegah dobel, endpoint mati dihapus', async () => {
    const { db, cfg } = mockDb({ todo: [todo({ id: 'a', judul: 'Dokter', jam: '10:00' })],
      langganan: [{ id: 'h1', user_id: 'riki', endpoint: 'https://push/1', p256dh: 'p', auth: 'a' },
        { id: 'h2', user_id: 'riki', endpoint: 'https://push/mati', p256dh: 'p', auth: 'a' },
        { id: 'h3', user_id: 'istri', endpoint: 'https://push/3', p256dh: 'p', auth: 'a' }] });
    const push = mockPush({ 'https://push/mati': { ok: false, gone: true } });
    const r1 = await P.jalankanCron(cfg, push, '2026-12-02T09:31');
    assert.deepStrictEqual(r1, { ok: true, dikirim: 1 });
    assert.deepStrictEqual(push.log.map((k) => k.sub.endpoint), ['https://push/1', 'https://push/mati']);
    assert.ok(!db.langganan.some((s) => s.id === 'h2'), 'endpoint 410 dihapus');
    const r2 = await P.jalankanCron(cfg, push, '2026-12-02T09:32');
    assert.strictEqual(r2.dikirim, 0, 'tidak dobel');
    assert.strictEqual(push.log.length, 2);
  });

  await t('cron: tanpa langganan tidak mengklaim apa pun; Agenda nonaktif tidak mengirim; tanpa VAPID ditolak', async () => {
    const a = mockDb({ todo: [todo({ id: 'a', jam: '10:00' })] });
    await P.jalankanCron(a.cfg, mockPush(), '2026-12-02T09:30');
    assert.ok(!a.db.panggil.includes('kantong_push_klaim'));
    const b = mockDb({ todo: [todo({ id: 'a', jam: '10:00' })], fitur: { agenda: false }, langganan: [{ id: 'h1', user_id: 'riki', endpoint: 'https://p/1', p256dh: 'p', auth: 'a' }] });
    const pb = mockPush();
    assert.strictEqual((await P.jalankanCron(b.cfg, pb, '2026-12-02T09:30')).dikirim, 0);
    assert.strictEqual(pb.log.length, 0);
    assert.strictEqual((await P.jalankanCron(b.cfg, null, '2026-12-02T09:30')).ok, false);
  });

  await t('cron multi rumah tangga: agenda Bersama hanya ke anggota rumah tangganya; Agenda mati per rumah tangga', async () => {
    const lain = { rt: 'rt_2', todo: [todo({ id: 'a', judul: 'Arisan', pemilik: 'bersama', oleh: 'budi', jam: '10:00' })],
      users: [{ id: 'budi', nama: 'Budi' }, { id: 'ani', nama: 'Ani' }], fitur: {} };
    const subs = ['riki', 'istri', 'budi', 'ani'].map((u) => ({ id: 'h-' + u, user_id: u, endpoint: 'https://push/' + u, p256dh: 'p', auth: 'a' }));
    const { cfg } = mockDb({ todo: [todo({ id: 'a', judul: 'Dokter', pemilik: 'bersama', jam: '10:00' })], langganan: subs, rtLain: [lain] });
    const push = mockPush();
    assert.strictEqual((await P.jalankanCron(cfg, push, '2026-12-02T09:30')).dikirim, 4);
    const ke = (judul) => push.log.filter((k) => k.notif.title.endsWith(judul)).map((k) => k.sub.endpoint).sort();
    assert.deepStrictEqual(ke('Dokter'), ['https://push/istri', 'https://push/riki']);
    assert.deepStrictEqual(ke('Arisan'), ['https://push/ani', 'https://push/budi']);
    const m = mockDb({ todo: [todo({ id: 'a', pemilik: 'bersama', jam: '10:00' })], langganan: subs, rtLain: [{ ...lain, fitur: { agenda: false } }] });
    const p2 = mockPush();
    assert.strictEqual((await P.jalankanCron(m.cfg, p2, '2026-12-02T09:30')).dikirim, 2, 'rumah tangga dengan Agenda mati dilewati');
  });

  await t('aksi app lewat handleRequest: status → daftar → atur → tes → hapus', async () => {
    const { db, cfg } = mockDb();
    const push = mockPush();
    const deps = { ...cfg, push, calendar: null, crypto: crypto.webcrypto };
    const call = (action, payload) => api.handleRequest(JSON.stringify({ token: 'r'.repeat(40), action, payload }), deps);
    let r = await call('push.status', {});
    assert.ok(r.ok, r.error);
    assert.deepStrictEqual([r.data.siap, r.data.publicKey, r.data.menit, r.data.pagi, r.data.terdaftar], [true, 'PUB', 30, '07:00', false]);
    const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'BPK', auth: 'AU' }, perangkat: 'Android · Chrome' };
    r = await call('push.daftar', sub);
    assert.ok(r.ok && r.data.terdaftar && r.data.perangkat === 1, JSON.stringify(r));
    assert.strictEqual(db.langganan[0].user_id, 'riki');
    assert.strictEqual((await call('push.atur', { menit: 7, pagi: '07:00' })).ok, false, 'menit di luar pilihan');
    assert.strictEqual((await call('push.atur', { menit: 10, pagi: '24:00' })).ok, false, 'jam pagi tidak valid');
    r = await call('push.atur', { menit: 10, pagi: '06:00' });
    assert.ok(r.ok);
    assert.strictEqual((await call('push.status', { endpoint: sub.endpoint })).data.menit, 10);
    r = await call('push.tes', { endpoint: sub.endpoint });
    assert.ok(r.ok, r.error);
    assert.strictEqual(push.log[0].notif.title, 'Notifikasi Agenda aktif');
    assert.strictEqual((await call('push.daftar', { endpoint: 'http://tidak-aman', keys: { p256dh: 'a', auth: 'b' } })).ok, false);
    await call('push.hapus', { endpoint: sub.endpoint });
    assert.strictEqual(db.langganan.length, 0);
    assert.strictEqual((await call('push.tes', {})).ok, false, 'tidak ada HP terdaftar');
  });

  await t('aksi push ditolak kalau fitur Agenda nonaktif atau token salah', async () => {
    const { cfg } = mockDb({ fitur: { agenda: false } });
    const deps = { ...cfg, push: mockPush(), calendar: null, crypto: crypto.webcrypto };
    let r = await api.handleRequest(JSON.stringify({ token: 'r'.repeat(40), action: 'push.status', payload: {} }), deps);
    assert.strictEqual(r.ok, false);
    assert.match(r.error, /Agenda tidak aktif/);
    r = await api.handleRequest(JSON.stringify({ token: 'z'.repeat(40), action: 'push.status', payload: {} }), { ...mockDb().cfg, push: mockPush() });
    assert.strictEqual(r.code, 'AUTH');
  });

  await t('handlePushCron memakai waktu Jakarta', async () => {
    const { cfg } = mockDb({ todo: [todo({ id: 'a', jam: '10:00' })], langganan: [{ id: 'h1', user_id: 'riki', endpoint: 'https://p/1', p256dh: 'p', auth: 'a' }] });
    const push = mockPush();
    const r = await api.handlePushCron({ ...cfg, push, now: Date.parse('2026-12-02T02:30:00Z') });   // 09:30 WIB
    assert.deepStrictEqual(r, { ok: true, dikirim: 1 });
  });

  console.log('\n' + lulus + ' test lulus');
})().catch((e) => { console.error('✗', e); process.exit(1); });
