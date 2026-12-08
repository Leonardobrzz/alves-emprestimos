// Entrega ao app só as chaves públicas (URL, chave anon e chave VAPID pública).
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).json({
    supabaseUrl: process.env.SUPABASE_URL,
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY,
    vapidPublicKey: process.env.VAPID_PUBLIC_KEY,
  });
}
