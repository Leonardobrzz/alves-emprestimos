# Alves Empréstimos (PWA)

App para controlar empréstimos: nome, valor, juros (padrão 40%), valor a receber, vencimento, comprovante e cobrança pelo WhatsApp. Ele pode ser instalado no celular e avisa às 9h da véspera, no dia do vencimento e todos os dias enquanto o pagamento estiver atrasado.

**Estrutura**

- `public/` — o app (HTML + service worker + manifest + ícones). Não precisa de build.
- `api/config.js` — passa para o app as chaves públicas.
- `api/cron.js` — roda todo dia às 12:00 UTC (9h em Natal) e envia as notificações.
- `supabase/schema.sql` — tabelas, RLS e o bucket privado `comprovantes`.

## 1. Supabase

1. Use um projeto existente ou crie um novo. No plano grátis, cada organização pode ter 2 projetos ativos.
2. No **SQL Editor**, rode o arquivo `supabase/schema.sql`.
3. Em **Authentication › Providers › Email**, você pode desligar "Confirm email" para entrar logo depois de criar a conta.
4. Depois de criar a sua conta no app, desligue **Allow new users to sign up**. Assim ninguém mais consegue se cadastrar.
5. Anote estes valores em **Project Settings › API**:
   - Project URL
   - `anon` (publishable) key
   - `service_role` (secret) key. Ela só vai para a Vercel e nunca para o app.

## 2. Chaves VAPID (push)

```bash
npm install
npx web-push generate-vapid-keys
```

## 3. Vercel

Suba a pasta para um repositório no GitHub, importe na Vercel (framework: **Other**) e cadastre estas variáveis de ambiente:

| Variável | Valor |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key |
| `VAPID_PUBLIC_KEY` | chave pública gerada |
| `VAPID_PRIVATE_KEY` | chave privada gerada |
| `VAPID_SUBJECT` | `mailto:seuemail@exemplo.com` |
| `CRON_SECRET` | qualquer texto longo e aleatório |

O cron já está no `vercel.json`. O plano Hobby permite 1 execução por dia, que é suficiente para este app.

## 4. Instalar no iPhone

1. Abra o link da Vercel no **Safari**.
2. Toque em **Compartilhar › Adicionar à Tela de Início**.
3. Abra o app **pelo ícone**, crie a sua conta e vá em **Ajustes › Avisar às 9h**.

As notificações no iPhone exigem iOS 16.4 ou mais novo e só funcionam com o app aberto pelo ícone da Tela de Início. No Android e no computador, funcionam direto no Chrome.

## Testar o envio

```bash
curl -H "Authorization: Bearer SEU_CRON_SECRET" https://SEU-APP.vercel.app/api/cron
```
