-- Aura Code: projetos de sites e sistemas criados conversando com a IA. Rodar depois de 2026-12-20_creditos_no_plano.sql.
-- Só o servidor (chave de serviço) grava; cada pessoa lê só os próprios projetos.
--  - arquivos: rascunho atual { "index.html": "...", "css/estilo.css": "..." }
--  - conversa: últimas mensagens (pedido, resposta, arquivos mudados) para a IA lembrar do projeto
--  - chave: segredo da prévia (/s/r_<chave>/), nunca listado em lugar público
--  - slug + publicado: cópia congelada no momento de publicar (/s/<slug>/); editar o rascunho não muda o site no ar
create table if not exists public.code_projetos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 80),
  arquivos jsonb not null default '{}'::jsonb,
  conversa jsonb not null default '[]'::jsonb,
  chave text not null unique,
  slug text unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,40}$'),
  publicado jsonb,
  publicado_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists code_projetos_user_idx on public.code_projetos (user_id, updated_at desc);
alter table public.code_projetos enable row level security;
drop policy if exists "code_projetos_select_own" on public.code_projetos;
create policy "code_projetos_select_own" on public.code_projetos for select using (auth.uid() = user_id);
revoke insert, update, delete on public.code_projetos from anon, authenticated;

-- "Servidor" dos sistemas: coleções de registros de cada projeto (agenda, pedidos, tarefas, contatos...).
-- Os sites publicados leem e gravam por /api/code/dados/<token>/<coleção>, sempre pelo servidor, com limites.
create table if not exists public.code_dados (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references public.code_projetos(id) on delete cascade,
  colecao text not null check (colecao ~ '^[a-z0-9_-]{1,40}$'),
  dados jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists code_dados_colecao_idx on public.code_dados (projeto_id, colecao, created_at desc);
alter table public.code_dados enable row level security;
revoke select, insert, update, delete on public.code_dados from anon, authenticated;

-- O custo da IA do Aura Code entra no mesmo registro do chat (e na mesma cota do plano).
alter table public.model_requests drop constraint if exists model_requests_kind_check;
alter table public.model_requests add constraint model_requests_kind_check
  check (kind in ('chat','compare','synthesis','divergencia','whatsapp','code'));
