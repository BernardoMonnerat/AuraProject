# Auditoria de segurança — 28/12/2026 (versão 2.21.0 → 3.0.0)

Leitura de todo o servidor por um revisor independente, mais `npm audit` (0 falhas), busca de segredos nos arquivos e em todo o histórico do git (nada encontrado) e conferência dos cabeçalhos do site no ar (CSP, HSTS, X-Frame-Options, nosniff, referrer-policy, permissions-policy). Nenhum achado crítico. Testes da simulação depois das correções: empresa 4/4, Aura Code 5/5, pagamentos 17/17.

## Achados e correções

| # | Sev. | Problema | Correção |
|---|---|---|---|
| H1 | Alta | Franqueado travado na unidade pelo e-mail da conta, e aberto quando não havia regra | Trava pelo e-mail do convite (só o servidor grava); rede de franquias fechada por padrão até o gestor liberar (`unidadeTravada()` em `lib/equipe-espaco.ts`) |
| H2 | Alta | Site publicado: qualquer um lia, mudava e apagava coleções do Aura Dados que não começassem com `privado-` | Mudar e apagar pedem a senha do dono em qualquer coleção; ler pede senha nas coleções com cara de dado pessoal; publicar trava se houver coleção pessoal aberta |
| M1 | Média | Suporte automático gastava a cota do dono sem plano pago, teto do dia não era atômico, unidade livre e dentro das instruções da IA | Só responde com plano pago; teto contado no banco; só unidades cadastradas; unidade vai na mensagem, não nas instruções; base só com artigos da franqueadora |
| M2 | Média | Franqueado gravava artigos do suporte e indicadores da diretoria; quadro de tarefas mostrava a rede inteira e os e-mails | Só gestor grava esses; franqueado vê só as próprias tarefas e o próprio e-mail |
| M3 | Média | Administrador e aceite de convite pelo e-mail sem confirmação | Exigem e-mail confirmado; administrador também por id (`STUDIO_ADMIN_IDS`) |
| M4 | Média | Renovação no cartão conferida pela tabela de hoje (aumento de preço derrubaria quem já assinava) | Vale o valor combinado na assinatura |
| M5 | Média | Modo "sem banco" do Aura Code podia ligar em produção por erro de configuração | Com Supabase real e sem a chave de serviço, as rotas respondem 503 |
| M6 | Média | Sites dos clientes no mesmo domínio da Aura | **Pendente:** precisa de um domínio só para os sites (ex.: `aura-sites.com`) e um link "denunciar este site" |
| M7 | Média | Formulário de site podia inundar a central de clientes | Teto de 150 contatos por site por dia e campo-armadilha contra robôs |
| L1 | Baixa | Tentativas de senha contadas só na memória de cada servidor; mínimo de 6 | Erros contados no banco (100 por dia por site); mínimo de 8 |
| L2 | Baixa | Login de conexão começava por link de outro site | Só da própria Aura ou digitado |
| L3 | Baixa | Conexão personalizada (MCP digitado) podia se dizer "só leitura" | Toda ferramenta dela pede confirmação |
| L4 | Baixa | Link de relatório sem como revogar | Botão "trocar link" (o antigo para de abrir) |
| L5 | Baixa | Regra deixava a pessoa gravar o próprio registro de uso | Removida (migração `2027-01-04_seguranca_auditoria.sql`) |
| L6 | Baixa | Cookie da sessão sem `secure`/`sameSite` fixos; barra da Vercel liberada em produção | Cookie seguro e `lax`; `vercel.live` só nas prévias |
| L7 | Baixa | Aviso da Stripe lia o corpo inteiro; token do WhatsApp comparado direto; `%` quebrado derrubava a página do site; resumo de aparelho com segredo fixo | Corpo limitado a 512 KB; comparação segura; 404; sem segredo não usa resumo; estorno parcial da Stripe fica anotado |

## O que o Guilherme precisa fazer nas contas (antes de abrir para clientes)

**Supabase (no nome dele)**
- Rodar `supabase/schema.sql` e todas as migrações, inclusive `2027-01-03` e `2027-01-04`.
- Autenticação: exigir confirmação de e-mail; senha mínima 8; limitar envio de e-mails; ativar proteção contra senhas vazadas; desligar cadastro anônimo.
- Ativar duas etapas na conta do Supabase e guardar as chaves só na Vercel.

**Vercel (no nome dele)**
- Variáveis: `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `STUDIO_ADMIN_IDS` (id da conta dele), `WHATSAPP_VERIFY_TOKEN`, chaves de OpenRouter, fal, Mercado Pago e Stripe.
- Ativar a proteção contra ataques (Firewall/Attack Challenge) e duas etapas na conta.

**Mercado Pago e Stripe (no nome dele)**
- Aviso automático (webhook) com segredo; na Stripe, os eventos listados em `app/api/pagamentos/stripe/route.ts`.
- Duas etapas nas contas; chaves de produção só na Vercel.

**OpenRouter e fal**
- Limite de gasto mensal na conta, para um ataque não gerar conta alta.

**Domínio**
- Domínio próprio da Aura e um segundo domínio só para os sites dos clientes (item M6).
