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
