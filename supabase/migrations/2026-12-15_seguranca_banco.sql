-- =====================================================================
-- AURA 1.6.1 — correções de segurança no banco (revisão de 2026-12-12)
-- Não apaga tabela nem linha. Pode rodar de novo sem problema.
-- =====================================================================

-- 1. Lista de espera: só o servidor grava (app/api/waitlist usa a chave de serviço).
--    Antes, a chave pública (anon) gravava direto em /rest/v1/waitlist: passava por cima do limite por IP,
--    do honeypot e da validação, e o erro de e-mail repetido (23505) dizia quem já estava na lista.
drop policy if exists "waitlist_insert_public" on public.waitlist;
revoke all on public.waitlist from anon, authenticated;

-- 2. Mensagens: o app nunca altera uma mensagem pelo navegador. Antes, a policy de update só conferia
--    user_id, e a pessoa conseguia mover a própria mensagem para a conversa de outra (trocando chat_id).
drop policy if exists "messages_update_own" on public.messages;
revoke update on public.messages from anon, authenticated;

-- 3. Feedback: o upsert do 👍/👎 faz update; o update agora também exige que a mensagem seja da pessoa
--    (antes dava para apontar message_id para a mensagem de outra conta).
drop policy if exists "feedback_update_own" on public.feedback;
create policy "feedback_update_own" on public.feedback for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.messages m where m.id = message_id and m.user_id = auth.uid())
  );
