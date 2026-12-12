# Histórico de versões da Aura

Este projeto segue o [versionamento semântico](https://semver.org/lang/pt-BR/) (MAIOR.MENOR.CORREÇÃO):

- **MAIOR** (2.0.0): mudança grande, que quebra algo que já existia (banco, contas, preços).
- **MENOR** (1.4.0): recurso novo, sem quebrar nada.
- **CORREÇÃO** (1.3.2): só conserto de defeito.

Como lançar uma versão nova:

1. Escreva o que mudou numa seção nova no topo deste arquivo.
2. Rode `npm version patch` (correção), `npm version minor` (recurso) ou `npm version major`. Isso atualiza o `package.json`, faz o commit e cria a etiqueta `vX.Y.Z`.
3. Envie com `git push --follow-tags`.

---

## [1.6.0] - 2026-12-11
### Lucro protegido
- Limites do Pro e do Business recalculados (scripts/precificacao.mjs): todo plano dá lucro mesmo no pior caso (assinante do anual que usa tudo). Pro: ~400 mensagens com as IAs top e ~600 no total; Business: ~650 e ~1.000. Textos do site atualizados.
- Proteção do dólar (`lib/cambio.ts`): se o dólar passar do usado na conta (R$ 6,30), os limites do chat encolhem e os vídeos do Studio gastam mais créditos na mesma proporção.
- Teto diário de gasto somando todas as contas grátis (`AURA_TETO_GRATIS_USD`, padrão US$ 3) e teto dos visitantes reduzido para US$ 1 por dia.
- Equipe de IAs no grátis só entende e completa o pedido; revisão e reescrita ficam para os planos pagos.

## [1.5.0] - 2026-12-11
### Novo
- **Equipe de IAs** (diferencial): a pessoa escreve um pedido simples e as IAs trabalham juntas.
  - Chat: uma IA entende o pedido e completa o que faltou (público, formato, estrutura, critérios); em pedido grande, faz até 3 perguntas de um toque (dá para pular); a IA escolhida responde com esse briefing; outra IA, de outra empresa, revisa e a primeira reescreve aplicando os ajustes.
  - Na resposta, o selo "Equipe de IAs" abre o resumo: o que foi entendido, quem revisou, a nota e os ajustes aplicados.
  - Botão "Equipe de IAs" na caixa de mensagem para ligar ou desligar (fica guardado no navegador). Pedidos curtos ("oi", "obrigado") vão direto, sem equipe.
  - Studio: uma IA escreve o pedido do vídeo no jeito da IA de vídeo escolhida (Seedance, Kling, Veo, Hailuo) e outra revisa antes de enviar; no vídeo completo, uma segunda IA revisa o roteiro como editora de vídeo.
- Site: "Pedido simples, resultado caprichado" como primeiro diferencial.
### Técnico
- `lib/equipe.ts` (intérprete, revisor, reescrita); novos eventos no chat (etapa, reescrever, texto, equipe); tempo máximo do chat 300 s; roteiro do Studio 60 s.
- Visitantes sem conta ainda não usam a equipe.

## [1.4.0] - 2026-12-11
### Novo
- Política de privacidade reescrita (LGPD): controlador e encarregado, todos os dados (Studio, WhatsApp, equipe, visitantes), base legal de cada uso, fornecedores, envio de dados para fora do Brasil, tempo de guarda, direitos, cookies e menores.
- Termos de uso reescritos: idade mínima de 18 anos, uso proibido (deepfake, pessoa real sem autorização, propaganda eleitoral), direitos sobre o que a pessoa cria, regras dos créditos do Studio, suspensão, responsabilidade, aviso antes de mudanças e foro do consumidor.
- Dados da empresa no rodapé, nas páginas legais e num só arquivo para preencher (`lib/empresa.ts`).
- Registros de acesso exigidos pelo Marco Civil (IP, data e hora de cada entrada, guardados 6 meses e apagados depois). Precisa rodar `supabase/migrations/2026-12-14_registros_acesso.sql`.
### Corrigido
- Exportar dados agora inclui tudo (plano, Studio, WhatsApp, equipe, pacotes).
- Apagar a conta agora apaga também as fotos, logos e vídeos do Studio guardados nos arquivos.
- Contagem de uso de visitantes é apagada depois de 30 dias.

## [1.3.1] - 2026-12-10
### Corrigido
- Editor: com a prévia parada, textos e imagens aparecem inteiros (antes, um texto novo ficava invisível até tocar o vídeo).

## [1.3.0] - 2026-12-10
### Novo
- Studio e editor funcionando no celular: barra de ferramentas embaixo, gavetas, linha do tempo para o dedo e prévia que se ajusta à tela.
### Corrigido
- Studio no celular: caixa do pedido não fica mais por cima das opções.

## [1.2.0] - 2026-12-10
### Novo
- Editor de vídeo no navegador, no estilo do CapCut: linha do tempo, cortes, textos com animação, legendas, áudio, logo, transições, filtros e exportação em MP4 até 1080p. Não gasta créditos.

## [1.1.0] - 2026-12-10
### Novo
- Aura Studio: vídeos com IA por ocasião (Seedance, Kling, Veo, Hailuo), com créditos e planos próprios.
- Vídeo completo em cenas com roteiro, narração, música e tela final da marca.
- Comparar duas IAs, modelos por ramo, kit da marca, indicação, aviso de pronto, plano anual e combinado, painel de custos.

## [1.0.0] - 2026-12-10
### Novo
- Site novo: azul, português e inglês, tema claro e escuro, várias páginas (5 páginas por perfil, Como funciona, Preços, Comparar) e SEO por página.
- Checkout no site (Mercado Pago) e preços calculados pelo custo das IAs.
- Chat da Aura aberto para visitantes, ligado ao plano, com anexos, busca na internet com fontes, alerta de divergência e modelos prontos.
- App em português e inglês, equipes no Business, pacote extra e Aura no WhatsApp.

## [0.2.0] - 2026-12-09
### Novo
- Material de passagem para o programador (HANDOFF.md, briefings) e proteção contra robôs na lista de espera.

## [0.1.0] - 2026-09-17
### Novo
- Primeira versão (MVP): Aura Auto, Comparar e Síntese.
