-- Aura Atelier: vídeos, áudios e documentos dos sites (armazenamento privado "code", até 50 MB por arquivo).
-- Só o servidor lê e grava; o navegador envia com endereço de uso único e o site recebe links assinados de 1 hora.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('code', 'code', false, 52428800, array[
  'video/mp4', 'video/webm', 'video/quicktime',
  'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/ogg',
  'application/pdf', 'text/csv', 'image/gif',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'
])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
