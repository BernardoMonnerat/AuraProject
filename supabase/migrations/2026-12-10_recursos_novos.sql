-- Recursos novos (10/12/2026): alerta de divergência e fontes nas mensagens, pacotes de mensagens extras,
-- equipes do plano Business e Aura no WhatsApp.
-- Rodar no Supabase: SQL Editor → colar tudo → Run. Pode rodar mais de uma vez (idempotente).

-- 1) Dados extras de cada mensagem: anexos (só nomes), fontes da busca na web, divergência.
alter table public.messages add column if not exists meta jsonb;

-- 2) Pacotes de mensagens extras (compra avulsa). Somam ao teto de uso do mês em que foram comprados.
create table if not exists public.pacotes_extras (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  payment_id text not null unique,             -- id do pagamento no Mercado Pago (evita crédito em dobro)
  usd numeric(10,4) not null check (usd > 0),  -- orçamento extra de IA, em dólar (lib/precos.ts → PACOTE)
  mes date not null,                           -- primeiro dia do mês (UTC) em que vale
  created_at timestamptz not null default now()
);
create index if not exists pacotes_extras_user_mes_idx on public.pacotes_extras (user_id, mes);
alter table public.pacotes_extras enable row level security;
drop policy if exists "pacotes_select_own" on public.pacotes_extras;
create policy "pacotes_select_own" on public.pacotes_extras for select using (auth.uid() = user_id);
revoke insert, update, delete on public.pacotes_extras from anon, authenticated; -- só o servidor (aviso do Mercado Pago) grava

-- 3) Equipes do plano Business: o gestor compra N lugares e convida pessoas.
create table if not exists public.equipes (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null unique references auth.users(id) on delete cascade,
  nome text not null default 'Minha equipe' check (char_length(nome) between 1 and 80),
  assentos integer not null default 1 check (assentos between 1 and 500),
  created_at timestamptz not null default now()
);
create table if not exists public.equipe_membros (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid not null references public.equipes(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,   -- vazio enquanto o convite não foi aceito
  email text not null check (char_length(email) <= 200),
  papel text not null default 'membro' check (papel in ('gestor','membro')),
  status text not null default 'convidado' check (status in ('convidado','ativo')),
  convite_token text unique,                                   -- vai no link de convite; apagado ao aceitar
  created_at timestamptz not null default now(),
  unique (equipe_id, email)
);
create unique index if not exists equipe_membros_user_idx on public.equipe_membros (user_id) where user_id is not null;
alter table public.equipes enable row level security;
alter table public.equipe_membros enable row level security;
-- Leitura: o dono vê a equipe; cada membro vê a própria linha. Escrita: só o servidor (rotas /api/equipe/*).
drop policy if exists "equipes_select_dono" on public.equipes;
create policy "equipes_select_dono" on public.equipes for select using (auth.uid() = dono);
drop policy if exists "membros_select" on public.equipe_membros;
create policy "membros_select" on public.equipe_membros for select
  using (auth.uid() = user_id or exists (select 1 from public.equipes e where e.id = equipe_id and e.dono = auth.uid()));
revoke insert, update, delete on public.equipes from anon, authenticated;
revoke insert, update, delete on public.equipe_membros from anon, authenticated;

-- 4) Aura no WhatsApp: número vinculado à conta por um código que a própria pessoa envia do WhatsApp.
create table if not exists public.whatsapp_vinculos (
  user_id uuid primary key references auth.users(id) on delete cascade,
  telefone text unique,                          -- só números, com DDI (ex.: 5521999998888); vazio até confirmar
  codigo text,                                   -- 6 dígitos, vale 15 minutos
  codigo_expira timestamptz,
  chat_id uuid references public.chats(id) on delete set null, -- conversa "WhatsApp" no histórico
  verificado_em timestamptz,
  created_at timestamptz not null default now()
);
alter table public.whatsapp_vinculos enable row level security;
drop policy if exists "whatsapp_select_own" on public.whatsapp_vinculos;
create policy "whatsapp_select_own" on public.whatsapp_vinculos for select using (auth.uid() = user_id);
revoke insert, update, delete on public.whatsapp_vinculos from anon, authenticated;

-- 5) Pedidos de IA ganham o tipo "divergencia" (checagem barata depois do Comparar) e "whatsapp".
alter table public.model_requests drop constraint if exists model_requests_kind_check;
alter table public.model_requests add constraint model_requests_kind_check
  check (kind in ('chat','compare','synthesis','divergencia','whatsapp'));

-- 6) Uso de quem não tem conta (visitante). A chave é um resumo (hash) do IP: nenhum IP fica gravado.
--    A linha chave='__total__' soma o custo de todos os visitantes do dia (teto do servidor).
create table if not exists public.uso_visitantes (
  chave text not null check (char_length(chave) <= 80),
  dia date not null,
  pedidos integer not null default 0,
  custo numeric(12,6) not null default 0,
  primary key (chave, dia)
);
alter table public.uso_visitantes enable row level security;
revoke all on public.uso_visitantes from anon, authenticated; -- só o servidor (chave de serviço) lê e grava

create or replace function public.somar_uso_visitante(p_chave text, p_pedidos integer, p_custo numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.uso_visitantes (chave, dia, pedidos, custo)
  values (p_chave, (now() at time zone 'utc')::date, greatest(p_pedidos, 0), greatest(p_custo, 0))
  on conflict (chave, dia) do update set
    pedidos = greatest(public.uso_visitantes.pedidos + p_pedidos, 0), -- p_pedidos = -1 devolve uma pergunta que falhou
    custo = public.uso_visitantes.custo + greatest(p_custo, 0);
end;
$$;
revoke execute on function public.somar_uso_visitante(text, integer, numeric) from anon, authenticated, public;

-- 7) Marca os pedidos que usaram busca na internet (limite diário por plano em lib/plans.ts → webPorDia).
alter table public.model_requests add column if not exists web boolean not null default false;
create index if not exists model_requests_user_web_idx on public.model_requests (user_id, created_at) where web;
