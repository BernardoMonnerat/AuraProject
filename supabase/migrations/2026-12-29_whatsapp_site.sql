-- Site pelo WhatsApp (2.11.0): o vínculo guarda o site em que a pessoa está mexendo por mensagem ou áudio.
alter table public.whatsapp_vinculos add column if not exists code_projeto uuid references public.code_projetos(id) on delete set null;
alter table public.whatsapp_vinculos add column if not exists code_projeto_em timestamptz;
