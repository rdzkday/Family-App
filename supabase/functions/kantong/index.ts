// Edge Function "kantong": API untuk PWA. Deploy: supabase functions deploy kantong --no-verify-jwt
// Keamanan: setiap request wajib membawa kode akses user (hash-nya ada di tabel akses). Tanpa kode, ditolak.
// Env otomatis: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY. Secret opsional untuk to-do -> Google Calendar:
//   GOOGLE_SA_JSON  = isi file JSON kunci service account (utuh)
//   TODO_CAL_ID     = (opsional) id kalender buatan sendiri. Kosongkan: robot membuat "Rumah Kita" sendiri,
//                     lalu kalender dibagikan ke email yang dimasukkan di Pengaturan > Agenda.
// Secret untuk push notifikasi agenda (Web Push):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY = pasangan kunci VAPID (base64url)
//   VAPID_SUBJECT   = mailto:/https: kontak pemilik app (wajib menurut standar Web Push)
//   PUSH_CRON_KEY   = kunci acak; pg_cron mengirimnya di header x-push-key (lihat migrasi 20261202000000_push.sql)
import webpush from 'npm:web-push@3.6.7';
import { handleRequest, handlePushCron, corsHeaders } from './api.mjs';
import { createCalendarAdapter } from './calendar.mjs';

const calendar = createCalendarAdapter({
  saJson: Deno.env.get('GOOGLE_SA_JSON') || '',
  calendarId: Deno.env.get('TODO_CAL_ID') || '',
  fetch: fetch
});

const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY') || '';
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY') || '';
const PUSH_CRON_KEY = Deno.env.get('PUSH_CRON_KEY') || '';
let push: null | { publicKey: string, kirim: (sub: unknown, notif: unknown) => Promise<{ ok: boolean, gone?: boolean, error?: string }> } = null;
if (VAPID_PUBLIC && VAPID_PRIVATE) {
  try {
    webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@example.com', VAPID_PUBLIC, VAPID_PRIVATE);
    push = {
      publicKey: VAPID_PUBLIC,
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
  } catch (e) { console.error('VAPID tidak valid:', e); }
}

// bandingkan kunci tanpa bocor lewat waktu
function samaAman(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

Deno.serve(async (req: Request) => {
  const headers = { ...corsHeaders(req.headers.get('origin') || '*'), 'Content-Type': 'application/json' };
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method === 'GET') return new Response(JSON.stringify({ ok: true, app: 'Kantong API', backend: 'supabase' }), { headers });
  if (req.method !== 'POST') return new Response(JSON.stringify({ ok: false, error: 'Method tidak didukung' }), { status: 405, headers });
  const deps = {
    url: Deno.env.get('SUPABASE_URL') || '',
    serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
    fetch: fetch,
    calendar,
    push
  };
  const kunciCron = req.headers.get('x-push-key');
  if (kunciCron !== null) {
    if (!samaAman(kunciCron, PUSH_CRON_KEY)) return new Response(JSON.stringify({ ok: false, error: 'Kunci salah' }), { status: 401, headers });
    return new Response(JSON.stringify(await handlePushCron(deps)), { headers });
  }
  const body = await req.text();
  const res = await handleRequest(body, deps);
  return new Response(JSON.stringify(res), { headers });
});
