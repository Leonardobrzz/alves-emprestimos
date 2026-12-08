// Roda todo dia às 9h (Fortaleza) pela Vercel Cron.
// Avisa: vencimentos de amanhã, de hoje e atrasados ainda não recebidos.
import webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';

const TZ = 'America/Fortaleza';
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const localDate = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const addDays = (iso, n) => {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
};
const diffDays = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:contato@example.com',
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
  const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const today = localDate();
  const tomorrow = addDays(today, 1);

  const { data: loans, error } = await sb
    .from('loans')
    .select('id,user_id,name,total,paid,due_date')
    .eq('done', false)
    .not('due_date', 'is', null)
    .lte('due_date', tomorrow);
  if (error) return res.status(500).json({ error: error.message });

  const byUser = new Map();
  for (const l of loans) {
    const left = Math.max(0, Number(l.total) - Number(l.paid || 0));
    if (left <= 0) continue;
    const d = diffDays(l.due_date, today);
    const first = String(l.name).split(' ')[0];
    let title, body;
    if (d === 1) { title = 'Vence amanhã'; body = `Receber ${brl.format(left)} de ${first}`; }
    else if (d === 0) { title = 'Vence hoje'; body = `Receber ${brl.format(left)} de ${first}`; }
    else { title = `${-d} dia${-d > 1 ? 's' : ''} em atraso`; body = `${first} deve ${brl.format(left)}`; }
    if (!byUser.has(l.user_id)) byUser.set(l.user_id, []);
    byUser.get(l.user_id).push({ title, body, tag: l.id, url: `/#${l.id}` });
  }

  let sent = 0, removed = 0;
  for (const [userId, msgs] of byUser) {
    const { data: subs } = await sb.from('push_subscriptions').select('*').eq('user_id', userId);
    // Mais de 4 avisos no mesmo dia viram um resumo só.
    const payloads = msgs.length > 4
      ? [{ title: `${msgs.length} cobranças pendentes`, body: msgs.slice(0, 3).map(m => m.body).join(' · ') + '…', tag: 'resumo', url: '/' }]
      : msgs;
    for (const s of subs || []) {
      for (const p of payloads) {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify(p),
            { TTL: 60 * 60 * 12 }
          );
          sent++;
        } catch (e) {
          if (e.statusCode === 404 || e.statusCode === 410) {
            await sb.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
            removed++;
            break;
          }
        }
      }
    }
  }
  res.status(200).json({ today, loans: loans.length, sent, removed });
}
