-- Central da empresa (2.17.0): setores por tipo de empresa (estoque, vendas, financeiro, unidades, agência, atendimento, pessoas).
-- Um motor só: cada setor guarda registros com os campos em jsonb (lib/empresa-setores.ts diz quais campos cada um tem).
-- Com equipe (Business/Empresa) todos da equipe usam a mesma central; sem equipe, é só da pessoa.
-- Tudo passa pelo servidor com a chave de serviço; o navegador não lê nem grava direto. Pode rodar de novo (idempotente).

create table if not exists public.empresa_config (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid unique references public.equipes(id) on delete cascade,
  dono uuid not null references auth.users(id) on delete cascade,
  perfil text not null default 'outro' check (perfil in ('franquias','agencia','comercio','servicos','industria','outro')),
  setores text[] not null default array['vendas','financeiro','atendimento'],
  -- Pessoas da equipe que só veem e mexem nos registros da própria unidade (e-mail → nome da unidade).
  restricoes jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create unique index if not exists empresa_config_pessoal_idx on public.empresa_config (dono) where equipe_id is null;
alter table public.empresa_config enable row level security;
revoke all on public.empresa_config from anon, authenticated;

create table if not exists public.empresa_registros (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid references public.equipes(id) on delete cascade,
  dono uuid not null references auth.users(id) on delete cascade,
  setor text not null check (setor in ('estoque','vendas','financeiro','unidades','agencia','atendimento','pessoas')),
  tipo text not null check (char_length(tipo) between 1 and 30),
  dados jsonb not null default '{}'::jsonb check (pg_column_size(dados) <= 16000),
  unidade text check (unidade is null or char_length(unidade) <= 120),
  criado_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists empresa_registros_equipe_idx on public.empresa_registros (equipe_id, setor, updated_at desc);
create index if not exists empresa_registros_dono_idx on public.empresa_registros (dono, setor, updated_at desc) where equipe_id is null;
alter table public.empresa_registros enable row level security;
revoke all on public.empresa_registros from anon, authenticated;

-- O assistente de cada setor entra na mesma cota do chat.
alter table public.model_requests drop constraint if exists model_requests_kind_check;
alter table public.model_requests add constraint model_requests_kind_check
  check (kind in ('chat','compare','synthesis','divergencia','whatsapp','code','tarefas','empresa'));
