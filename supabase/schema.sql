-- Alves Empréstimos — schema
-- Rode no SQL Editor do Supabase (ou peça ao Claude para aplicar).

create table if not exists public.loans (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,
  phone       text,
  amount      numeric(12,2) not null check (amount > 0),
  pct         numeric(7,2)  not null default 0,
  total       numeric(12,2) not null,
  paid        numeric(12,2) not null default 0,
  start_date  date,
  due_date    date,
  note        text,
  proof_path  text,
  proof_type  text,
  done        boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists loans_user_due on public.loans (user_id, due_date) where not done;

create table if not exists public.push_subscriptions (
  endpoint    text primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);

alter table public.loans enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists "own loans" on public.loans;
create policy "own loans" on public.loans
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own subs" on public.push_subscriptions;
create policy "own subs" on public.push_subscriptions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists loans_touch on public.loans;
create trigger loans_touch before update on public.loans
  for each row execute function public.touch_updated_at();

-- Comprovantes: bucket privado, cada usuário só acessa a própria pasta (<user_id>/arquivo)
insert into storage.buckets (id, name, public)
values ('comprovantes', 'comprovantes', false)
on conflict (id) do nothing;

drop policy if exists "comprovantes own" on storage.objects;
create policy "comprovantes own" on storage.objects
  for all to authenticated
  using (bucket_id = 'comprovantes' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'comprovantes' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Pagamentos só de juros (o vencimento avança 7 dias e o saldo continua o mesmo)
create table if not exists public.loan_payments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  loan_id     uuid not null references public.loans(id) on delete cascade,
  amount      numeric(12,2) not null check (amount > 0),
  kind        text not null default 'juros' check (kind in ('juros','parcial','quitacao')),
  paid_on     date not null default current_date,
  due_before  date,
  due_after   date,
  created_at  timestamptz not null default now()
);
create index if not exists loan_payments_loan on public.loan_payments (loan_id, paid_on desc);
create index if not exists loan_payments_user on public.loan_payments (user_id);
alter table public.loan_payments enable row level security;
drop policy if exists "own payments" on public.loan_payments;
create policy "own payments" on public.loan_payments
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and exists (select 1 from public.loans l where l.id = loan_id and l.user_id = (select auth.uid())));
