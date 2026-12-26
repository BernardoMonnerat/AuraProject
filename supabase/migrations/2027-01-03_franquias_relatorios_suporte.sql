-- Central da empresa 2.21.0 (pedido do Gui em 26/12): setores novos, relatório automático de tráfego para cada
-- franqueado (link próprio, só a unidade dele) e link de suporte da rede (a Aura responde pela base da franqueadora).
-- Tudo passa pelo servidor com a chave de serviço; o navegador não lê nem grava direto. Pode rodar de novo (idempotente).

alter table public.empresa_registros drop constraint if exists empresa_registros_setor_check;
alter table public.empresa_registros add constraint empresa_registros_setor_check
  check (setor in ('estoque','vendas','financeiro','unidades','agencia','atendimento','pessoas',
                   'trafego','pre_vendas','pos_vendas','suporte_rede','engenharia','desenvolvimento','diretoria'));

-- Relatório do mês fechado gerado sozinho no dia 1 (rotina diária) e link de suporte da rede.
alter table public.empresa_config add column if not exists relatorio_auto boolean not null default false;
alter table public.empresa_config add column if not exists suporte_token text unique
  check (suporte_token is null or suporte_token ~ '^[A-Za-z0-9_-]{24,64}$');

create table if not exists public.empresa_relatorios (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid references public.equipes(id) on delete cascade,
  dono uuid not null references auth.users(id) on delete cascade,
  unidade text not null check (char_length(unidade) between 1 and 120),
  mes text not null check (mes ~ '^\d{4}-\d{2}$'),
  -- Só os números desta unidade, a mediana e a posição na rede (nunca os números de outra unidade).
  dados jsonb not null check (pg_column_size(dados) <= 30000),
  token text not null unique check (token ~ '^[A-Za-z0-9_-]{24,64}$'),
  automatico boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists empresa_relatorios_equipe_idx on public.empresa_relatorios (equipe_id, unidade, mes) where equipe_id is not null;
create unique index if not exists empresa_relatorios_pessoal_idx on public.empresa_relatorios (dono, unidade, mes) where equipe_id is null;
alter table public.empresa_relatorios enable row level security;
revoke all on public.empresa_relatorios from anon, authenticated;
