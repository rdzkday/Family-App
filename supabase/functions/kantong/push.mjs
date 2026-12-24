/*
 * Push notifikasi Agenda (Web Push, standar PWA).
 *   - HP mendaftar lewat aksi push.daftar (endpoint + kunci dari PushManager.subscribe).
 *   - To-do berjam (tanpa tanggal) diingatkan sekali, tepat di jamnya: jam pertama yang tiba setelah to-do dibuat/diubah.
 *   - pg_cron memanggil Edge Function tiap menit dengan header x-push-key → jalankanCron():
 *     cari agenda yang jatuh tempo pengingatnya, "klaim" di tabel push_terkirim (anti dobel), lalu kirim.
 * Logika jadwal (agendaJatuhTempo) murni tanpa I/O supaya bisa dites di Node.
 * Pengirim (deps.push) disuntik dari index.ts (npm:web-push); di tes diganti tiruan.
 */
import KantongCore from './core.mjs';
import { rpc } from './store.mjs';

export const PUSH_MENIT_BAKU = 30;        // pengingat agenda berjam: menit sebelum mulai
export const PUSH_PAGI_BAKU = '07:00';    // pengingat agenda seharian: jam di hari-H
export const PUSH_MENIT_PILIHAN = [0, 10, 30, 60, 120];
export const PUSH_JENDELA = 20;           // menit toleransi kalau cron terlambat; lewat dari ini notif dilewati
const BERSAMA = 'bersama';

const pad = (n) => String(n).padStart(2, '0');
// 'YYYY-MM-DD' + 'HH:MM' ± menit → 'YYYY-MM-DDTHH:MM' (tanpa zona; semua waktu lokal Jakarta)
export function geserMenit(tanggal, jam, menit) {
  const p = tanggal.split('-').map(Number), q = jam.split(':').map(Number);
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2], q[0], q[1]) + menit * 60000);
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
}
const menitAntara = (a, b) => (Date.parse(b + ':00Z') - Date.parse(a + ':00Z')) / 60000;   // b - a

// to-do berjam: 'YYYY-MM-DDTHH:MM' pengingatnya, atau '' kalau tidak punya jam. Stempel dibuat/diubah = waktu Jakarta (nowIsoJakarta).
export function waktuTugas(t) {
  const ref = String(t.diubah || t.dibuat || '').slice(0, 16);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.jam || '') || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(ref)) return '';
  const w = ref.slice(0, 10) + 'T' + t.jam;
  return w >= ref ? w : geserMenit(ref.slice(0, 10), t.jam, 1440);
}

export function cleanAtur(p) {
  const menit = Math.round(Number(p && p.menit));
  const pagi = String((p && p.pagi) || '');
  if (!PUSH_MENIT_PILIHAN.includes(menit)) throw new Error('Pilih waktu pengingat yang tersedia');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(pagi)) throw new Error('Jam pengingat agenda seharian tidak valid');
  return { menit, pagi };
}
function aturUser(atur, uid) {
  const a = (atur || []).find((x) => x.id === uid);
  return { menit: a && Number.isFinite(Number(a.menit)) ? Number(a.menit) : PUSH_MENIT_BAKU, pagi: (a && a.pagi) || PUSH_PAGI_BAKU };
}
const jamTitik = (j) => String(j).replace(':', '.');
function sisaLabel(m) {
  if (m <= 0) return 'mulai sekarang';
  if (m < 60) return m + ' menit lagi';
  return (m % 60 ? Math.floor(m / 60) + ' jam ' + (m % 60) + ' menit' : (m / 60) + ' jam') + ' lagi';
}

/*
 * Agenda yang pengingatnya jatuh tempo sekarang.
 * todos: baris Todo (bentuk core). users: [{id, nama}]. atur: baris push_atur. nowLocal: 'YYYY-MM-DDTHH:MM' Jakarta.
 * Hasil: [{ kunci, user_id, todo_id, waktu, notif: { title, body, tag, url } }]
 */
export function agendaJatuhTempo(todos, users, atur, nowLocal, jendela) {
  jendela = jendela === undefined ? PUSH_JENDELA : jendela;
  const out = [];
  const namaUser = (id) => ((users || []).find((u) => u.id === id) || {}).nama || id;
  for (const t of todos || []) {
    if (!t || t.dihapus || KantongCore.bool(t.selesai)) continue;
    const tipe = KantongCore.todoTipe(t);
    if (tipe === 'catatan') continue;
    const jamTugas = t.tanggal ? '' : waktuTugas(t);
    if (!t.tanggal && !jamTugas) continue;
    const penerima = t.pemilik === BERSAMA ? (users || []).map((u) => u.id) : [t.pemilik];
    for (const uid of penerima) {
      if (!(users || []).some((u) => u.id === uid)) continue;
      const a = aturUser(atur, uid);
      const waktu = jamTugas ? jamTugas : t.jam ? geserMenit(t.tanggal, t.jam, -a.menit) : t.tanggal + 'T' + a.pagi;
      const telat = menitAntara(waktu, nowLocal);          // 0 = tepat waktunya
      if (telat < 0 || telat >= jendela) continue;
      let body;
      if (jamTugas) body = 'Jam ' + jamTitik(t.jam);
      else if (t.jam) {
        const mulai = t.tanggal + 'T' + t.jam;
        const sisa = Math.round(menitAntara(nowLocal, mulai));
        body = 'Jam ' + jamTitik(t.jam) + ' · ' + sisaLabel(sisa);
      } else body = 'Hari ini · seharian';
      if (t.pemilik === BERSAMA) body += ' · Bersama';
      else if (t.oleh && t.oleh !== uid) body += ' · dari ' + namaUser(t.oleh);
      out.push({
        kunci: uid + '|' + t.id + '|' + waktu, user_id: uid, todo_id: t.id, waktu,
        notif: { title: (jamTugas ? 'To-do: ' : tipe === 'evaluasi' ? 'Evaluasi: ' : 'Agenda: ') + t.judul, body, tag: 'agenda-' + t.id, url: jamTugas ? 'agenda/' : 'agenda/#jadwal' }
      });
    }
  }
  return out;
}

export async function idLangganan(endpoint, cryptoImpl) {
  const buf = await (cryptoImpl || globalThis.crypto).subtle.digest('SHA-256', new TextEncoder().encode(String(endpoint)));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
}

// kirim ke semua perangkat user; perangkat yang sudah mati (404/410) dihapus
export async function kirimKe(cfg, push, subs, notif) {
  const ok = [], gagal = [], hapus = [], err = [];
  for (const s of subs) {
    const r = await push.kirim({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, notif);
    if (r && r.ok) ok.push(s.id);
    else if (r && r.gone) hapus.push(s.id);
    else { gagal.push(s.id); err.push(String((r && r.error) || 'gagal').slice(0, 160)); }
  }
  if (ok.length || gagal.length || hapus.length) await rpc(cfg, 'kantong_push_hasil', { p_ok: ok, p_gagal: gagal, p_hapus: hapus });
  return { ok: ok.length, gagal: gagal.length, hapus: hapus.length, error: err[0] || '' };
}

// Dipanggil pg_cron tiap menit. nowLocal dari nowIsoJakarta().
export async function jalankanCron(cfg, push, nowLocal) {
  if (!push) return { ok: false, error: 'VAPID belum diisi' };
  const tgl = nowLocal.slice(0, 10);
  const d = (await rpc(cfg, 'kantong_push_muat', { p_dari: KantongCore.addDays(tgl, -1), p_sampai: KantongCore.addDays(tgl, 1) })) || {};
  const subs = d.langganan || [];
  if (!subs.length) return { ok: true, dikirim: 0 };
  // per rumah tangga: agenda "Bersama" hanya ke anggota rumah tangga itu; Agenda nonaktif = rumah tangga itu dilewati
  const daftarRt = Array.isArray(d.rumah_tangga) ? d.rumah_tangga : [d];
  let due = [];
  for (const r of daftarRt) {
    if (r.fitur && r.fitur.agenda === false) continue;
    due = due.concat(agendaJatuhTempo(r.todo || [], r.users || [], d.atur || [], nowLocal));
  }
  due = due.filter((x) => subs.some((s) => s.user_id === x.user_id));
  if (!due.length) return daftarRt.every((r) => r.fitur && r.fitur.agenda === false) ? { ok: true, dikirim: 0, alasan: 'Agenda nonaktif' } : { ok: true, dikirim: 0 };
  // klaim dulu: kunci yang sudah pernah diklaim (cron dobel / request diulang) tidak dikirim lagi
  const klaim = (await rpc(cfg, 'kantong_push_klaim', { p_kunci: due.map((x) => x.kunci) })) || [];
  let n = 0;
  for (const x of due.filter((y) => klaim.includes(y.kunci))) {
    const r = await kirimKe(cfg, push, subs.filter((s) => s.user_id === x.user_id), x.notif);
    n += r.ok;
  }
  return { ok: true, dikirim: n };
}

// Aksi dari app (user sudah login): status, daftar, hapus, atur, tes
export async function aksiPush(cfg, push, user, action, p, cryptoImpl) {
  p = p || {};
  const endpoint = typeof p.endpoint === 'string' ? p.endpoint : '';
  if (endpoint && (endpoint.length > 1000 || !/^https:\/\//.test(endpoint))) return { ok: false, error: 'Alamat langganan tidak valid' };
  const id = endpoint ? await idLangganan(endpoint, cryptoImpl) : '';
  try {
    if (action === 'push.status') {
      const st = (await rpc(cfg, 'kantong_push_status', { p_user: user.id, p_id: id })) || {};
      const a = aturUser(st.atur ? [st.atur] : [], user.id);
      return { ok: true, data: { siap: !!push, publicKey: push ? push.publicKey : '', menit: a.menit, pagi: a.pagi,
        terdaftar: !!st.terdaftar, perangkat: Number(st.perangkat) || 0, pilihan: PUSH_MENIT_PILIHAN } };
    }
    if (action === 'push.daftar') {
      if (!push) return { ok: false, error: 'Notifikasi belum disiapkan di server (VAPID)' };
      const k = p.keys || {};
      if (!id || typeof k.p256dh !== 'string' || typeof k.auth !== 'string' || k.p256dh.length > 200 || k.auth.length > 100)
        return { ok: false, error: 'Data langganan tidak lengkap' };
      await rpc(cfg, 'kantong_push_daftar', { p_id: id, p_user: user.id, p_endpoint: endpoint, p_p256dh: k.p256dh, p_auth: k.auth,
        p_perangkat: String(p.perangkat || '').slice(0, 60) });
      return aksiPush(cfg, push, user, 'push.status', { endpoint }, cryptoImpl);
    }
    if (action === 'push.hapus') {
      if (id) await rpc(cfg, 'kantong_push_hapus', { p_id: id, p_user: user.id });
      return { ok: true, data: {} };
    }
    if (action === 'push.atur') {
      let a;
      try { a = cleanAtur(p); } catch (e) { return { ok: false, error: e.message }; }
      await rpc(cfg, 'kantong_push_atur', { p_user: user.id, p_menit: a.menit, p_pagi: a.pagi });
      return { ok: true, data: a };
    }
    if (action === 'push.tes') {
      if (!push) return { ok: false, error: 'Notifikasi belum disiapkan di server (VAPID)' };
      const subs = ((await rpc(cfg, 'kantong_push_milik', { p_user: user.id })) || []).filter((s) => !id || s.id === id);
      if (!subs.length) return { ok: false, error: 'HP ini belum terdaftar. Aktifkan notifikasi dulu.' };
      const r = await kirimKe(cfg, push, subs, { title: 'Notifikasi Agenda aktif', body: 'Pengingat agenda akan muncul seperti ini.', tag: 'agenda-tes', url: 'agenda/#jadwal' });
      if (!r.ok) return { ok: false, error: r.hapus ? 'Langganan HP ini sudah tidak berlaku. Aktifkan ulang.' : 'Gagal mengirim: ' + r.error };
      return { ok: true, data: { dikirim: r.ok } };
    }
  } catch (e) { return { ok: false, error: 'Kesalahan server: ' + String(e && e.message ? e.message : e).slice(0, 200) }; }
  return { ok: false, error: 'Aksi tidak dikenal' };
}
