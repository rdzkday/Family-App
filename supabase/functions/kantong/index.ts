// Edge Function "kantong": API untuk PWA. Deploy: supabase functions deploy kantong --no-verify-jwt
// Keamanan: setiap request wajib membawa kode akses user (hash-nya ada di tabel akses). Tanpa kode, ditolak.
// Env otomatis: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY. Secret opsional untuk to-do -> Google Calendar:
//   GOOGLE_SA_JSON  = isi file JSON kunci service account (utuh)
//   TODO_CAL_ID     = (opsional) id kalender buatan sendiri. Kosongkan: robot membuat "Rumah Kita" sendiri,
//                     lalu kalender dibagikan ke email yang dimasukkan di Pengaturan > Agenda.
// Push notifikasi agenda (Web Push): kunci VAPID & kunci cron ada di Supabase Vault (migrasi 20261202010000_push_kunci.sql).
//   Pasangan VAPID dibuat otomatis saat pertama dipakai; kontak (kantong_vapid_subject) diisi sekali lewat SQL.
//   Secret opsional yang didahulukan: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, PUSH_CRON_KEY.
import webpush from 'npm:web-push@3.6.7';
import { handleRequest, handlePushCron, corsHeaders } from './api.mjs';
import { createCalendarAdapter } from './calendar.mjs';
import { rpc } from './store.mjs';

const calendar = createCalendarAdapter({
  saJson: Deno.env.get('GOOGLE_SA_JSON') || '',
  calendarId: Deno.env.get('TODO_CAL_ID') || '',
  fetch: fetch
});
const cfgDb = { url: Deno.env.get('SUPABASE_URL') || '', serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '', fetch };

type Pengirim = { publicKey: string, kirim: (sub: unknown, notif: unknown) => Promise<{ ok: boolean, gone?: boolean, error?: string }> };
let pengirim: Pengirim | null = null;
let menyiapkan: Promise<Pengirim> | null = null;
// kunci VAPID: secret env kalau ada; kalau tidak, dari Vault (dibuat sekali di sini kalau belum ada)
function siapkanPush(): Promise<Pengirim> {
  if (pengirim) return Promise.resolve(pengirim);
  if (!menyiapkan) menyiapkan = (async () => {
    let pub = Deno.env.get('VAPID_PUBLIC_KEY') || '', priv = Deno.env.get('VAPID_PRIVATE_KEY') || '', subjek = Deno.env.get('VAPID_SUBJECT') || '';
    if (!pub || !priv) {
      let k = (await rpc(cfgDb, 'kantong_push_kunci', {})) || {};
      if (!k.priv) {
        const v = webpush.generateVAPIDKeys();
        k = (await rpc(cfgDb, 'kantong_push_simpan_kunci', { p_pub: v.publicKey, p_priv: v.privateKey })) || {};
      }
      pub = k.pub || ''; priv = k.priv || ''; subjek = subjek || k.subjek || '';
    }
    if (!pub || !priv) throw new Error('kunci VAPID belum ada');
    if (!subjek) throw new Error('kontak VAPID (kantong_vapid_subject) belum diisi');
    webpush.setVapidDetails(subjek, pub, priv);
    pengirim = {
      publicKey: pub,
      async kirim(sub, notif) {
        try {
          // deno-lint-ignore no-explicit-any
          await webpush.sendNotification(sub as any, JSON.stringify(notif), { TTL: 3600, urgency: 'high' });
          return { ok: true };
        } catch (e) {
          // deno-lint-ignore no-explicit-any
          const code = (e as any)?.statusCode || 0;
          return { ok: false, gone: code === 404 || code === 410, error: code + ' ' + String((e as Error)?.message || e) };
        }
      }
    };
    return pengirim;
  })().finally(() => { menyiapkan = null; });
  return menyiapkan;
}

// bandingkan kunci tanpa bocor lewat waktu
function samaAman(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
async function kunciCronSah(k: string) {
  const env = Deno.env.get('PUSH_CRON_KEY') || '';
  if (env) return samaAman(k, env);
  try { return (await rpc(cfgDb, 'kantong_push_cek_cron', { p_kunci: k })) === true; } catch (_) { return false; }
}

// Kode yang sama di-deploy dua kali: "kantong" (production) dan "kantong-staging" (staging, lihat api.mjs cocokLingkungan).
function lingkunganStaging(req: Request) {
  return new URL(req.url).pathname.split('/').includes('kantong-staging');
}

Deno.serve(async (req: Request) => {
  const headers = { ...corsHeaders(req.headers.get('origin') || '*'), 'Content-Type': 'application/json' };
  const staging = lingkunganStaging(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method === 'GET') return new Response(JSON.stringify({ ok: true, app: 'Kantong API', backend: 'supabase', lingkungan: staging ? 'staging' : 'production' }), { headers });
  if (req.method !== 'POST') return new Response(JSON.stringify({ ok: false, error: 'Method tidak didukung' }), { status: 405, headers });
  const deps = { ...cfgDb, calendar, getPush: siapkanPush, staging };
  const kunciCron = req.headers.get('x-push-key');
  if (kunciCron !== null) {
    if (staging) return new Response(JSON.stringify({ ok: false, error: 'Cron hanya di production' }), { status: 403, headers });
    if (!(await kunciCronSah(kunciCron))) return new Response(JSON.stringify({ ok: false, error: 'Kunci salah' }), { status: 401, headers });
    const r = await handlePushCron(deps);
    if (!r.ok || r.dikirim) console.log('push cron', JSON.stringify(r));
    return new Response(JSON.stringify(r), { headers });
  }
  const body = await req.text();
  const res = await handleRequest(body, deps);
  return new Response(JSON.stringify(res), { headers });
});
