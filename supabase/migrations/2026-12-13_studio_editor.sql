-- Aura Studio: editor de vídeo (no navegador).
-- 1) Edições guardadas: o projeto do editor é um JSON (clipes, textos, legendas, áudios, logo).
create table if not exists public.studio_edicoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  titulo text not null default 'Meu vídeo' check (char_length(titulo) <= 80),
  formato text not null default '9:16' check (formato in ('9:16','16:9','1:1','4:5')),
  dados jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (pg_column_size(dados) < 1000000)
);
create index if not exists studio_edicoes_user_idx on public.studio_edicoes (user_id, updated_at desc);
alter table public.studio_edicoes enable row level security;
drop policy if exists "studio_edicoes_select_own" on public.studio_edicoes;
create policy "studio_edicoes_select_own" on public.studio_edicoes for select using (auth.uid() = user_id);
revoke insert, update, delete on public.studio_edicoes from anon, authenticated;

-- 2) Vídeo exportado do editor e guardado na galeria do Studio (não gasta créditos).
alter table public.studio_videos drop constraint if exists studio_videos_tipo_check;
alter table public.studio_videos add constraint studio_videos_tipo_check
  check (tipo in ('clipe','juntar','mixar','legenda','narracao','musica','cartao','reformatar','edicao','transcricao'));
