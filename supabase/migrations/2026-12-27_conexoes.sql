-- Aura: conexões com serviços de fora (Brevo, Notion, Canva...). Segredos (tokens e chaves) ficam cifrados pelo
-- servidor (AES-256-GCM); a tabela só é lida e gravada pelo servidor (chave de serviço), nunca pelo navegador.
create table if not exists public.conexoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  servico text not null check (servico ~ '^[a-z0-9-]{2,30}$'),
  nome text not null default '' check (length(nome) <= 120),
  url text check (url is null or length(url) <= 500),
  segredo text check (segredo is null or length(segredo) <= 60000),
  estado text not null default 'pendente' check (estado in ('pendente', 'ok', 'erro')),
  estado_login text unique,
  criado timestamptz not null default now(),
  atualizado timestamptz not null default now()
);
create index if not exists conexoes_user_idx on public.conexoes (user_id);
alter table public.conexoes enable row level security;
revoke all on public.conexoes from anon, authenticated;
