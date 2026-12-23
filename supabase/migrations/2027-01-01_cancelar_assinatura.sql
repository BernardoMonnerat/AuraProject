-- Botão de cancelar assinatura (2.14.0): a pessoa cancela a renovação e continua com o plano até o fim do período pago.
alter table public.subscriptions add column if not exists cancela_no_fim boolean not null default false;
alter table public.subscriptions add column if not exists cancelado_em timestamptz;
alter table public.studio_assinaturas add column if not exists cancela_no_fim boolean not null default false;
alter table public.studio_assinaturas add column if not exists cancelado_em timestamptz;

-- Pagamento novo ou assinatura nova no cartão desfaz o aviso de cancelamento (a pessoa voltou a assinar).
create or replace function public.reabrir_assinatura() returns trigger language plpgsql as $$
begin
  if new.cancela_no_fim and (
    new.ultimo_pagamento_id is distinct from old.ultimo_pagamento_id
    or (new.provider_subscription_id is not null and new.provider_subscription_id is distinct from old.provider_subscription_id)
  ) then
    new.cancela_no_fim := false;
    new.cancelado_em := null;
  end if;
  return new;
end $$;
drop trigger if exists subscriptions_reabrir on public.subscriptions;
create trigger subscriptions_reabrir before update on public.subscriptions for each row execute function public.reabrir_assinatura();
drop trigger if exists studio_assinaturas_reabrir on public.studio_assinaturas;
create trigger studio_assinaturas_reabrir before update on public.studio_assinaturas for each row execute function public.reabrir_assinatura();
