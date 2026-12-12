-- Aura Studio, correções de segurança (16/12/2026).
-- Rodar DEPOIS das migrações do Studio (2026-12-11, 2026-12-12, 2026-12-13). Pode rodar mais de uma vez (idempotente).

-- 1) Armazenamento "studio": só os tipos de arquivo que o Studio usa e no máximo 100 MB por arquivo.
--    O envio direto do navegador (editor/envio) declara tipo e tamanho; aqui o próprio armazenamento confere.
update storage.buckets
set allowed_mime_types = array[
      'video/mp4', 'video/quicktime', 'video/webm',
      'image/png', 'image/jpeg', 'image/jpg', 'image/webp',
      'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm'
    ],
    file_size_limit = 104857600
where id = 'studio';

-- 2) Vencimento de créditos de plano dentro da mesma trava da conta que o débito de vídeo usa
--    (gastar_creditos_studio): a conta do que sobrou e o débito "vencido" acontecem juntos, sem um vídeo no meio.
--    Conta como se os créditos mais antigos fossem gastos primeiro; pacote, teste, indicação e devolução nunca vencem.
--    Devolve quantos créditos venceram (0 se nada, ou se esta entrega já tinha sido vencida).
create or replace function public.vencer_creditos_studio(p_id bigint)
returns integer language plpgsql security definer set search_path = public as $$
declare
  g record;
  saldo integer;
  protegido integer;
  sobra integer;
begin
  select id, user_id, delta, created_at into g
    from public.studio_creditos
   where id = p_id and motivo = 'plano' and not vencimento_feito;
  if not found then return 0; end if;
  perform pg_advisory_xact_lock(hashtext('studio:' || g.user_id::text));
  -- Relê depois da trava: outra rotina pode ter vencido esta entrega enquanto esperava.
  perform 1 from public.studio_creditos where id = p_id and not vencimento_feito for update;
  if not found then return 0; end if;
  select coalesce(sum(delta), 0) into saldo from public.studio_creditos where user_id = g.user_id;
  select coalesce(sum(delta), 0) into protegido
    from public.studio_creditos
   where user_id = g.user_id and delta > 0
     and (created_at > g.created_at or motivo in ('pacote', 'teste', 'indicacao', 'devolucao'));
  sobra := greatest(0, least(g.delta, saldo - protegido));
  if sobra > 0 then
    insert into public.studio_creditos (user_id, delta, motivo, ref)
    values (g.user_id, -sobra, 'vencido', 'vencido:' || g.id)
    on conflict (ref) do nothing;
  end if;
  update public.studio_creditos set vencimento_feito = true where id = p_id;
  return sobra;
end;
$$;
revoke execute on function public.vencer_creditos_studio(bigint) from public, anon, authenticated;

-- 3) Vídeos: a conta logada lê os próprios vídeos, mas não as colunas internas
--    (custo em dólar, texto final mandado à IA, endereços e id da fila do fal, endpoint).
--    O servidor do Studio lê com a chave de serviço e não é afetado.
revoke select on public.studio_videos from anon, authenticated;
grant select (
  id, user_id, tipo, modelo, pedido, com_imagem, duracao, formato, som, creditos, status, video_url, erro,
  projeto_id, passo, grupo, origem_id, imagem_path, arquivo_path, marca_aura, marca_id, lang, created_at, updated_at
) on public.studio_videos to authenticated;
