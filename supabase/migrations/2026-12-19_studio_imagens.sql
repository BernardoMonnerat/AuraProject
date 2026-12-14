-- Imagens do Studio (Nano Banana Pro e Nano Banana, pelo fal.ai). Rodar depois de 2026-12-11_aura_studio.sql.
-- Só o servidor (chave de serviço) grava; cada pessoa lê só as próprias. Os arquivos ficam no balde "studio",
-- em <user_id>/imagens/<id>-<n>.png, e saem por link assinado.
create table if not exists public.studio_imagens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  modelo text not null check (modelo in ('nano-banana-pro','nano-banana')),
  acao text not null default 'criar' check (acao in ('criar','editar')),
  pedido text not null check (char_length(pedido) <= 1500),
  formato text not null,
  resolucao text not null default '1K' check (resolucao in ('1K','2K','4K')),
  quantidade integer not null check (quantidade between 1 and 4),
  creditos integer not null check (creditos > 0),
  arquivos text[] not null default '{}',
  referencias text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists studio_imagens_user_idx on public.studio_imagens (user_id, created_at desc);
alter table public.studio_imagens enable row level security;
drop policy if exists "studio_imagens_select_own" on public.studio_imagens;
create policy "studio_imagens_select_own" on public.studio_imagens for select using (auth.uid() = user_id);
revoke insert, update, delete on public.studio_imagens from anon, authenticated;
