# Alves Empréstimos (PWA)

Site estático, sem build e sem variáveis de ambiente. Tudo do servidor já está configurado no Supabase (projeto **banco-horas**):

- Tabelas `loans` e `push_subscriptions`, com RLS: cada usuário só vê os próprios dados.
- Bucket privado `comprovantes`.
- Edge Function `alves-push`, que envia os avisos de cobrança.
- pg_cron `alves-push-diario`, que roda todo dia às 12:00 UTC (9h em Natal).
- Chaves VAPID e o segredo do cron guardados no Supabase Vault.

## Publicar

Publique a pasta `public/` em qualquer hospedagem estática com HTTPS:

- **Netlify**: arraste a pasta em app.netlify.com/drop. O `netlify.toml` já está pronto.
- **Vercel**: importe o repositório. O `vercel.json` já aponta para `public/`.
- **Railway**: crie um serviço estático apontando para `public/`.

## Instalar no iPhone

1. Abra o link no Safari.
2. Toque em **Compartilhar › Adicionar à Tela de Início**.
3. Abra o app pelo ícone, crie a conta e ative **Ajustes › Avisar às 9h**.

As notificações exigem iOS 16.4 ou mais novo.
