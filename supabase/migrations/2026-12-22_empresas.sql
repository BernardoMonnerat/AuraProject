-- Recursos para empresas (1.18.0): instruções da empresa, quadro de tarefas e IA que transforma texto em tarefas.
-- Tudo é lido e gravado só pelo servidor (chave de serviço), como a equipe.

-- Instruções da empresa: tom de voz e regras que valem em todas as conversas de quem está na equipe.
alter table public.equipes add column if not exists instrucoes text check (instrucoes is null or char_length(instrucoes) <= 4000);

-- Quadro de tarefas. Com equipe: equipe_id preenchido e todos da equipe veem. Sem equipe: só o dono vê.
create table if not exists public.tarefas (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid references public.equipes(id) on delete cascade,
  dono uuid not null references auth.users(id) on delete cascade,      -- quem criou
  titulo text not null check (char_length(titulo) between 1 and 200),
  descricao text check (descricao is null or char_length(descricao) <= 2000),
  responsavel text check (responsavel is null or char_length(responsavel) <= 200),
  status text not null default 'a_fazer' check (status in ('a_fazer','fazendo','feito')),
  prioridade text not null default 'media' check (prioridade in ('baixa','media','alta')),
  area text check (area is null or char_length(area) <= 40),             -- ex.: tráfego pago, conteúdo, comercial
  prazo date,
  origem text not null default 'manual' check (origem in ('manual','ia')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tarefas_equipe_idx on public.tarefas (equipe_id, status, created_at desc);
create index if not exists tarefas_dono_idx on public.tarefas (dono, created_at desc) where equipe_id is null;
alter table public.tarefas enable row level security;
revoke select, insert, update, delete on public.tarefas from anon, authenticated;

-- Custo da IA que lê um texto e sugere tarefas entra na mesma cota do chat.
alter table public.model_requests drop constraint if exists model_requests_kind_check;
alter table public.model_requests add constraint model_requests_kind_check
  check (kind in ('chat','compare','synthesis','divergencia','whatsapp','code','tarefas'));
