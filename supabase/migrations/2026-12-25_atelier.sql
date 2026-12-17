-- Aura Atelier (criador de sites dentro do Aura Code)
--  - painel_hash: senha da área do dono no site publicado (scrypt; nunca volta para o navegador)
--  - code_versoes: histórico do projeto, para voltar a qualquer momento. Só o servidor lê e grava.
alter table public.code_projetos add column if not exists painel_hash text;

create table if not exists public.code_versoes (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references public.code_projetos(id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 140),
  arquivos jsonb not null,
  favorita boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists code_versoes_projeto_idx on public.code_versoes (projeto_id, created_at desc);
alter table public.code_versoes enable row level security;
revoke select, insert, update, delete on public.code_versoes from anon, authenticated;
