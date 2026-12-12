-- =====================================================================
-- AURA — segurança em pagamentos (Mercado Pago), exclusão de conta e WhatsApp (revisão de 2026-12-12)
-- Não apaga tabela nem linha. Pode rodar de novo sem problema.
-- Tabelas novas: só o servidor (chave de serviço) lê e grava; anon/authenticated não têm acesso.
-- =====================================================================

-- 1. Pagamentos do MP já processados pelo aviso (app/api/pagamentos/aviso).
--    Chave (payment_id, status): o mesmo aviso repetido não refaz nada; "approved" e depois "refunded"
--    são dois eventos diferentes. payer_id (cliente no MP) serve para barrar a autoindicação.
--    premiou_indicacao: este pagamento pagou o bônus de indicação (no estorno, o bônus é debitado).
create table if not exists public.pagamentos_mp (
  payment_id text not null check (char_length(payment_id) <= 64),
  status text not null check (char_length(status) <= 40),
  user_id uuid not null references auth.users(id) on delete cascade,
  produto text not null check (char_length(produto) <= 40),
  payer_id text check (char_length(payer_id) <= 64),
  premiou_indicacao boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (payment_id, status)
);
create index if not exists pagamentos_mp_user_idx on public.pagamentos_mp (user_id);
create index if not exists pagamentos_mp_payer_idx on public.pagamentos_mp (payer_id) where payer_id is not null;
alter table public.pagamentos_mp enable row level security;
revoke all on public.pagamentos_mp from anon, authenticated;

-- 2. Toda assinatura no cartão (preapproval) criada para a conta, inclusive as que ainda não foram autorizadas.
--    Ao excluir a conta, todas as que não estão canceladas são canceladas no MP antes (app/api/account/delete).
create table if not exists public.assinaturas_mp (
  preapproval_id text primary key check (char_length(preapproval_id) <= 64),
  user_id uuid not null references auth.users(id) on delete cascade,
  produto text not null check (char_length(produto) <= 40),
  status text not null default 'pending' check (char_length(status) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists assinaturas_mp_user_idx on public.assinaturas_mp (user_id);
alter table public.assinaturas_mp enable row level security;
revoke all on public.assinaturas_mp from anon, authenticated;

-- 3. Qual pagamento ativou o plano atual: no estorno/chargeback, só esse pagamento derruba o plano.
alter table public.subscriptions add column if not exists ultimo_pagamento_id text;
alter table public.studio_assinaturas add column if not exists ultimo_pagamento_id text;

-- 4. Tentativas erradas de código do WhatsApp ("AURA XXXXXXXX"), contadas no banco (vale para todas as instâncias).
--    chave = HMAC do número de origem (o número não fica gravado aqui). Linhas com mais de 1 dia são apagadas pelo próprio aviso.
create table if not exists public.whatsapp_tentativas (
  id bigint generated always as identity primary key,
  chave text not null check (char_length(chave) <= 80),
  created_at timestamptz not null default now()
);
create index if not exists whatsapp_tentativas_chave_idx on public.whatsapp_tentativas (chave, created_at);
create index if not exists whatsapp_tentativas_quando_idx on public.whatsapp_tentativas (created_at);
alter table public.whatsapp_tentativas enable row level security;
revoke all on public.whatsapp_tentativas from anon, authenticated;

-- O código do WhatsApp agora tem 8 caracteres (letras e números, sem 0/O/1/I).
comment on column public.whatsapp_vinculos.codigo is 'Código de 8 caracteres (A-Z e 2-9, sem 0/O/1/I), vale 15 minutos';
