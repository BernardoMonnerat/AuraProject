-- Auditoria de segurança de 28/12/2026 (L5): o registro de uso (model_requests) é gravado só pelo servidor.
-- Antes, uma regra deixava a pessoa logada gravar linhas no próprio nome pelo navegador.
drop policy if exists "model_requests_insert_own" on public.model_requests;
