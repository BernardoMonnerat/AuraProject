-- =====================================================================
-- Aura 2.12.0: afiliados com dois modelos de comissão (CPA e RevShare), híbrido para parceiros aprovados, cupom próprio,
-- proteção contra fraude, ranking do mês e alertas para o painel de administração.
-- Os valores ficam na tabela afiliado_regras, para o Guilherme mudar pelo painel sem mexer no código.
-- Pode rodar mais de uma vez. Rode depois da 2026-12-29.
-- =====================================================================

-- Valores por tipo de plano. "empresa" = Business com 10 pessoas ou mais (já tem desconto por pessoa).
-- cpa_centavos: valor fixo, uma vez, quando o indicado paga pela primeira vez (no Business, por pessoa).
-- revshare_pct: porcentagem de cada pagamento, durante revshare_meses.
-- hibrido_*: só para afiliados com hibrido_aprovado: uma fração do CPA no primeiro pagamento mais uma porcentagem menor.
create table if not exists public.afiliado_regras (
  plano text primary key check (plano in ('pro','business','empresa')),
  cpa_centavos integer not null check (cpa_centavos between 0 and 100000),
  revshare_pct numeric(5,2) not null check (revshare_pct between 0 and 50),
  revshare_meses integer not null default 12 check (revshare_meses between 1 and 36),
  hibrido_cpa_fracao numeric(4,3) not null default 0.5 check (hibrido_cpa_fracao between 0 and 1),
  hibrido_pct numeric(5,2) not null check (hibrido_pct between 0 and 50),
  updated_at timestamptz not null default now()
);
-- Padrão seguro: as porcentagens que cabem no lucro do pior caso (as mesmas da 2.4.0). Subir pelo painel só depois de
-- conferir a conta (node scripts/precificacao-planos.mjs).
insert into public.afiliado_regras (plano, cpa_centavos, revshare_pct, hibrido_pct) values
  ('pro', 3000, 10, 5),
  ('business', 5000, 10, 5),
  ('empresa', 5000, 5, 3)
on conflict (plano) do nothing;

alter table public.afiliados add column if not exists modelo text not null default 'revshare';
do $$ begin
  alter table public.afiliados add constraint afiliados_modelo_check check (modelo in ('revshare','cpa','hibrido'));
exception when duplicate_object then null; end $$;
-- O híbrido só vale para parceiros aprovados pelo Guilherme no painel.
alter table public.afiliados add column if not exists hibrido_aprovado boolean not null default false;
-- Valores próprios de um afiliado (vazio = usa afiliado_regras). Mudados só pelo painel.
alter table public.afiliados add column if not exists cpa_centavos integer check (cpa_centavos between 0 and 100000);
alter table public.afiliados add column if not exists revshare_pct numeric(5,2) check (revshare_pct between 0 and 50);
-- Cupom: o próprio código em maiúsculas, ou outro escolhido (ex.: GUILHERME10). Atribui a venda mesmo sem o link.
alter table public.afiliados add column if not exists cupom text;
do $$ begin
  alter table public.afiliados add constraint afiliados_cupom_check check (cupom ~ '^[A-Z0-9]{4,20}$');
exception when duplicate_object then null; end $$;
create unique index if not exists afiliados_cupom_idx on public.afiliados (cupom) where cupom is not null;
-- Aparelho de quem é o afiliado (resumo de IP + navegador, nunca o IP em si): barra autoindicação no mesmo aparelho.
alter table public.afiliados add column if not exists aparelho text;
-- Suspeita marcada pelo sistema (muitas contas do mesmo aparelho) ou pelo painel.
alter table public.afiliados add column if not exists suspeito boolean not null default false;
alter table public.afiliados add column if not exists motivo_suspeita text check (char_length(motivo_suspeita) <= 300);

alter table public.afiliado_indicacoes add column if not exists via text not null default 'link';
do $$ begin
  alter table public.afiliado_indicacoes add constraint afiliado_indicacoes_via_check check (via in ('link','cupom'));
exception when duplicate_object then null; end $$;
alter table public.afiliado_indicacoes add column if not exists aparelho text;
create index if not exists afiliado_indicacoes_aparelho_idx on public.afiliado_indicacoes (afiliado, aparelho, created_at);

-- Que tipo de comissão gerou cada linha (as antigas são todas revshare).
alter table public.afiliado_comissoes add column if not exists tipo text not null default 'revshare';
do $$ begin
  alter table public.afiliado_comissoes add constraint afiliado_comissoes_tipo_check check (tipo in ('revshare','cpa','hibrido','desconto'));
exception when duplicate_object then null; end $$;

alter table public.afiliado_regras enable row level security;
revoke all on public.afiliado_regras from anon, authenticated;

-- Desconto de devolução (valor negativo, criado por estornar_pagamento) ganha o tipo certo sozinho.
create or replace function public.tipo_comissao_desconto()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.centavos < 0 then new.tipo := 'desconto'; end if;
  return new;
end;
$$;
drop trigger if exists afiliado_comissoes_desconto on public.afiliado_comissoes;
create trigger afiliado_comissoes_desconto before insert on public.afiliado_comissoes
  for each row execute function public.tipo_comissao_desconto();

-- O tipo (revshare, cpa, hibrido) é só um rótulo para o painel: aplicar_pagamento grava a comissão com o valor certo e,
-- logo depois, lib/pagamentos.ts chama marcar_tipo_comissao. Assim a função grande de pagamento não precisa ser reescrita.
create or replace function public.marcar_tipo_comissao(p_payment text, p_tipo text)
returns void language sql security definer set search_path = public as $$
  update public.afiliado_comissoes set tipo = p_tipo where payment_id = p_payment and p_tipo in ('revshare','cpa','hibrido');
$$;
revoke all on function public.marcar_tipo_comissao(text, text) from public, anon, authenticated;

-- Ranking do mês: quem trouxe mais assinantes (comissões não canceladas criadas no mês). Só o código aparece.
create or replace function public.afiliado_ranking(p_inicio timestamptz, p_fim timestamptz, p_limite integer default 10)
returns table (codigo text, assinantes bigint)
language sql stable security definer set search_path = public as $$
  select a.codigo, count(distinct c.indicado) as assinantes
    from public.afiliado_comissoes c join public.afiliados a on a.user_id = c.afiliado
   where c.created_at >= p_inicio and c.created_at < p_fim and c.status <> 'cancelada' and c.centavos > 0 and a.status = 'ativo'
   group by a.codigo
   order by assinantes desc, min(c.created_at)
   limit least(greatest(p_limite, 1), 50);
$$;
revoke all on function public.afiliado_ranking(timestamptz, timestamptz, integer) from public, anon, authenticated;

-- Alertas para o painel: muita devolução ou cancelamento nos últimos 90 dias, ou suspeita marcada.
create or replace view public.afiliado_alertas with (security_invoker = true) as
select a.user_id, a.codigo, a.suspeito, a.motivo_suspeita,
       count(c.*) filter (where c.centavos > 0) as comissoes_90d,
       count(c.*) filter (where c.centavos > 0 and c.status = 'cancelada') as canceladas_90d,
       round(100.0 * count(c.*) filter (where c.centavos > 0 and c.status = 'cancelada') / nullif(count(c.*) filter (where c.centavos > 0), 0)) as pct_canceladas
  from public.afiliados a
  left join public.afiliado_comissoes c on c.afiliado = a.user_id and c.created_at > now() - interval '90 days'
 group by a.user_id
having a.suspeito
    or (count(c.*) filter (where c.centavos > 0 and c.status = 'cancelada') >= 3
        and count(c.*) filter (where c.centavos > 0 and c.status = 'cancelada') * 100 >= 30 * count(c.*) filter (where c.centavos > 0));
revoke all on public.afiliado_alertas from anon, authenticated;

-- Lista de espera do pré-lançamento: guarda o código do afiliado do link, quando houver.
alter table public.waitlist add column if not exists afiliado_codigo text check (afiliado_codigo ~ '^[a-z0-9]{4,20}$');
create index if not exists waitlist_afiliado_idx on public.waitlist (afiliado_codigo) where afiliado_codigo is not null;
