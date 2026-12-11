-- Registros de acesso (Marco Civil da Internet, art. 15): IP, data e hora de cada entrada na conta,
-- guardados em sigilo por 6 meses e apagados depois pela rotina diária (/api/studio/rotina).
-- Sem "on delete cascade" de propósito: a lei manda guardar mesmo se a pessoa apagar a conta (LGPD, art. 16, I).
-- Só o servidor (chave de serviço) lê e grava; ninguém acessa pelo navegador.
create table if not exists public.registros_acesso (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  ip text not null check (char_length(ip) <= 64),
  navegador text check (char_length(navegador) <= 300),
  em timestamptz not null default now()
);
create index if not exists registros_acesso_em_idx on public.registros_acesso (em);
create index if not exists registros_acesso_user_idx on public.registros_acesso (user_id, em desc);
alter table public.registros_acesso enable row level security;
revoke all on public.registros_acesso from anon, authenticated;
