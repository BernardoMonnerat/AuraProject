-- Créditos do Studio inclusos nos planos Pro e Business (1.11.0).
-- No plano anual, os créditos do mês seguinte entram em proxima_recarga (rotina diária /api/studio/rotina).
alter table public.subscriptions add column if not exists proxima_recarga timestamptz;
create index if not exists subscriptions_recarga_idx on public.subscriptions (proxima_recarga) where proxima_recarga is not null;
