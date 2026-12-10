-- Aura Studio, recursos novos (12/12/2026): vídeo completo em cenas, acabamento (legenda, voz, música),
-- kit da marca, indicação, plano anual, combinado com o chat, créditos que vencem em 2 meses,
-- vídeos guardados no armazenamento do próprio site e painel de custos.
-- Rodar DEPOIS de 2026-12-11_aura_studio.sql. Pode rodar mais de uma vez (idempotente).

-- 1) Extrato de créditos: novos motivos, valor pago (para o painel) e vencimento dos créditos de plano.
alter table public.studio_creditos drop constraint if exists studio_creditos_motivo_check;
alter table public.studio_creditos add constraint studio_creditos_motivo_check
  check (motivo in ('plano','pacote','teste','video','devolucao','ajuste','vencido','indicacao'));
alter table public.studio_creditos add column if not exists valor_centavos integer;
alter table public.studio_creditos add column if not exists expira_em timestamptz;
alter table public.studio_creditos add column if not exists vencimento_feito boolean not null default false;
create index if not exists studio_creditos_vence_idx on public.studio_creditos (expira_em) where expira_em is not null and not vencimento_feito;

-- 2) Assinatura: ciclo (mensal/anual), próxima entrega de créditos do anual e combinado com o chat.
alter table public.studio_assinaturas add column if not exists ciclo text not null default 'mensal';
alter table public.studio_assinaturas drop constraint if exists studio_assinaturas_ciclo_check;
alter table public.studio_assinaturas add constraint studio_assinaturas_ciclo_check check (ciclo in ('mensal','anual'));
alter table public.studio_assinaturas add column if not exists proxima_recarga timestamptz;
alter table public.studio_assinaturas add column if not exists combo boolean not null default false;

-- 3) Vídeos e trabalhos: agora a mesma tabela guarda clipes e as etapas internas (juntar, legenda, voz...).
alter table public.studio_videos drop constraint if exists studio_videos_creditos_check;
alter table public.studio_videos add constraint studio_videos_creditos_check check (creditos >= 0);
alter table public.studio_videos add column if not exists tipo text not null default 'clipe';
alter table public.studio_videos drop constraint if exists studio_videos_tipo_check;
alter table public.studio_videos add constraint studio_videos_tipo_check
  check (tipo in ('clipe','juntar','mixar','legenda','narracao','musica','cartao','reformatar'));
alter table public.studio_videos add column if not exists projeto_id uuid;
alter table public.studio_videos add column if not exists passo text;            -- etapa dentro do vídeo completo / "quadro" no continuar
alter table public.studio_videos add column if not exists grupo uuid;            -- comparar IAs: os dois clipes do mesmo pedido
alter table public.studio_videos add column if not exists origem_id uuid;        -- versão final / continuar / outro formato a partir de
alter table public.studio_videos add column if not exists imagem_path text;      -- foto enviada, guardada no armazenamento
alter table public.studio_videos add column if not exists arquivo_path text;     -- cópia do vídeo pronto no armazenamento
alter table public.studio_videos add column if not exists custo_usd numeric(10,4);
alter table public.studio_videos add column if not exists marca_aura boolean not null default false; -- vídeo de teste: tela final "Feito com Aura"
alter table public.studio_videos add column if not exists marca_id uuid;
alter table public.studio_videos add column if not exists lang text not null default 'pt';
create index if not exists studio_videos_projeto_idx on public.studio_videos (projeto_id);
create index if not exists studio_videos_pendentes_idx on public.studio_videos (status) where status in ('fila','gerando');

-- 4) Vídeo completo (projeto): roteiro em cenas + acabamento, montado em etapas.
create table if not exists public.studio_projetos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  titulo text not null check (char_length(titulo) <= 120),
  formato text not null,
  roteiro jsonb not null,           -- cenas: [{ocasiao, modelo, pedido, duracao, usaFoto, videoId}]
  extras jsonb not null,            -- {legenda, narracao, voz, musica, telaFinal}
  marca_id uuid,
  marca_aura boolean not null default false,
  lang text not null default 'pt',
  status text not null default 'gerando' check (status in ('gerando','montando','pronto','erro')),
  etapa text not null default 'cenas',
  base_url text,                    -- vídeo da etapa mais recente
  video_url text,
  arquivo_path text,
  creditos integer not null default 0,
  avisos jsonb not null default '[]'::jsonb,
  erro text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists studio_projetos_user_idx on public.studio_projetos (user_id, created_at desc);
alter table public.studio_projetos enable row level security;
drop policy if exists "studio_projetos_select_own" on public.studio_projetos;
create policy "studio_projetos_select_own" on public.studio_projetos for select using (auth.uid() = user_id);
revoke insert, update, delete on public.studio_projetos from anon, authenticated;

-- 5) Kit da marca (no plano Agência, uma marca por cliente).
create table if not exists public.studio_marcas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 60),
  contato text check (char_length(contato) <= 80),
  cor text not null default '#2563EB' check (cor ~ '^#[0-9A-Fa-f]{6}$'),
  cor2 text not null default '#0B1430' check (cor2 ~ '^#[0-9A-Fa-f]{6}$'),
  logo_path text,
  created_at timestamptz not null default now()
);
create index if not exists studio_marcas_user_idx on public.studio_marcas (user_id);
alter table public.studio_marcas enable row level security;
drop policy if exists "studio_marcas_select_own" on public.studio_marcas;
create policy "studio_marcas_select_own" on public.studio_marcas for select using (auth.uid() = user_id);
revoke insert, update, delete on public.studio_marcas from anon, authenticated;

-- 6) Perfil do Studio: código de indicação, quem indicou e aviso de vídeo pronto.
create table if not exists public.studio_perfil (
  user_id uuid primary key references auth.users(id) on delete cascade,
  codigo text not null unique check (codigo ~ '^[a-z0-9]{6,12}$'),
  indicado_por uuid references auth.users(id) on delete set null,
  indicacao_paga boolean not null default false,
  avisar boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.studio_perfil enable row level security;
drop policy if exists "studio_perfil_select_own" on public.studio_perfil;
create policy "studio_perfil_select_own" on public.studio_perfil for select using (auth.uid() = user_id);
revoke insert, update, delete on public.studio_perfil from anon, authenticated;

-- 7) Armazenamento: pasta privada "studio" (fotos enviadas, logos e cópias dos vídeos prontos).
--    Só o servidor lê e grava; o navegador recebe links assinados que valem 1 hora.
insert into storage.buckets (id, name, public, file_size_limit)
values ('studio', 'studio', false, 104857600)
on conflict (id) do nothing;
