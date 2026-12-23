-- Central de atendimento (2.13.0): chamados abertos pela pessoa no app; a equipe responde pelo painel (service role).
create table if not exists public.chamados (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  assunto text not null check (assunto in ('cancelamento','reembolso','pagamento','problema','duvida','outro')),
  mensagem text not null check (char_length(mensagem) between 5 and 2000),
  conversa jsonb not null default '[]'::jsonb check (jsonb_typeof(conversa) = 'array' and pg_column_size(conversa) <= 16000),
  status text not null default 'aberto' check (status in ('aberto','respondido','fechado')),
  resposta text check (resposta is null or char_length(resposta) <= 4000),
  respondido_em timestamptz,
  criado_em timestamptz not null default now()
);
create index if not exists chamados_user_idx on public.chamados (user_id, criado_em desc);
create index if not exists chamados_abertos_idx on public.chamados (criado_em) where status = 'aberto';

alter table public.chamados enable row level security;
-- A pessoa vê e abre só os próprios chamados; não edita nem apaga (a resposta é só da equipe).
drop policy if exists chamados_ler_proprios on public.chamados;
create policy chamados_ler_proprios on public.chamados for select to authenticated using (user_id = auth.uid());
drop policy if exists chamados_abrir_proprios on public.chamados;
create policy chamados_abrir_proprios on public.chamados for insert to authenticated
  with check (user_id = auth.uid() and status = 'aberto' and resposta is null and respondido_em is null);
revoke all on public.chamados from anon;
revoke update, delete on public.chamados from authenticated;
