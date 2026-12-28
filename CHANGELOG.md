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

## [3.1.0] - 2026-12-28

### Mudado
- Logos das IAs em todo o app (página IAs, chat, comparar, escolha de modelo) no lugar das siglas; logos também no Studio, em Imagens, na página do Studio e no globo de exemplos.
- Menu lateral em grupos (Conversar, Criar, Empresa, Mais), sem "Novo" em todos os itens e sem "Projetos (em breve)".

## [3.0.1] - 2026-12-28

### Corrigido
- Studio: as durações seguem o que cada IA aceita de verdade: Seedance 2.5 de 4 a 30 s, Seedance 2.0 de 4 a 15 s, Kling 3.0 de 3 a 15 s (antes só 5 ou 10). Régua com atalhos de 5, 10, 15 e 30 s; créditos por segundo, como antes.
- Atalho "Imagens · Nano Banana" na barra do Studio (as imagens ficam na tela própria, /app/imagens).
- Página do Studio mostra a faixa de duração de cada IA.

## [3.0.0] - 2026-12-28

Versão final para abrir ao público. MAIOR porque muda regras de acesso (franquias fechadas por padrão, Aura Dados mais fechado, senha do painel com 8 caracteres) e o banco (migração `2027-01-04`).

### Segurança
- Auditoria completa de 28/12 (`docs/AUDITORIA-SEGURANCA-2026-12-28.md`): 16 correções, nenhuma crítica pendente. Só falta o domínio separado para os sites dos clientes.

### Novo
- A coruja da Aura: no chat da home e no botão do canto (pisca, ouve, pensa e fala), e como guia da página com dicas curtas.
- Vídeo "Veja a Aura em 30 segundos" logo depois do topo, em português e inglês, sem som, só toca quando aparece na tela.
- Guia curto da marca (`docs/MARCA-AURA.md`).
- Trocar o link do relatório de um franqueado.

### Mudado
- Home reorganizada para converter: planos sobem para o meio da página, seções repetidas saíram.

(Versões 2.6.0 a 2.21.0 estão anotadas nos commits.)

## [2.5.1] - 2026-12-15

### Corrigido
- Páginas por público (marketing, advogados, programadores, estudantes e empresas): no tema claro os textos sumiam no fundo escuro. Agora usam as cores do escuro.
- Textos pequenos com cor fraca no site e no app (rodapé, preços riscados, selos, avisos) ficaram mais fortes nos dois temas.
- Página inicial perdia o tema escolhido para quem desativou animações no aparelho.

## [2.5.0] - 2026-12-15

### Mudado
- Tela de entrada nova (login, confirmar link e segunda etapa): anéis e ondas no fundo, com as logos das IAs da Aura boiando em volta e seguindo o mouse de leve. O jeito de entrar é o mesmo: código no e-mail ou Google.
- As animações usam só movimento e transparência, e param para quem pediu menos movimento no sistema.

## [2.4.0] - 2026-12-15

### Adicionado
- Programa de afiliados: 10% de cada pagamento do Pro e do Business (5% em equipes de 10 ou mais) por até 12 meses por cliente. Regras num lugar só, em lib/afiliados.ts.
- Página pública /afiliados (nos 10 idiomas), tela Afiliados no app (link, chave Pix, comissões) e painel de repasses em /app/afiliados/painel, só para os e-mails em STUDIO_ADMINS.
- A comissão entra na mesma transação do pagamento, é liberada depois de 15 dias e é desfeita se o pagamento for devolvido. O repasse é feito por Pix pelo dono e marcado no painel.
- Não vale para a própria pessoa, para quem já era cliente nem para conta com mais de 30 dias.

### Mudado
- Menu do app: em tela baixa, os itens e as conversas rolam juntos e a conta fica sempre visível.

**Antes de publicar com banco de verdade:** rodar supabase/migrations/2026-12-24_afiliados.sql.

## [2.3.0-natal] - 2026-12-15 (só na branch `natal`)

Versão natalina da Aura. A branch `main` não muda.

### Adicionado
- Site, login e app em clima de Natal, nos dois temas e nos 10 idiomas: cores, fio de luzes, neve (com botão de pausa), ramos, bolas com as IAs, paisagem no rodapé.
- Globo de neve 3D em "Abra um presente": chacoalhar sorteia um pedido pronto (components/ui/snow-globe.tsx).
- Símbolo da Aura com gorro que cai, inclina e voa, na chamada final e no login (components/ui/santa-hat-logo.tsx).
- Gorro na foto da pessoa, na bola principal da abertura e no rosto da Aura nos chats do site (components/ui/santa-hat-avatar.tsx). O gorro 3D é próprio (public/natal/gorro.webp).
- Preços de Natal até 31/12/2026, cobrados pelo servidor. Depois voltam sozinhos.

### Como mudar ou desligar a promoção
- Tudo fica em `lib/natal.ts`: datas (NATAL_INICIO, NATAL_FIM) e preços (NATAL). Para desligar já, coloque NATAL_FIM no passado e publique.
- Confira a margem com `node scripts/precificacao-planos.mjs --natal` antes de mexer nos preços.
- O visual de Natal fica enquanto esta branch estiver no ar; para tirar, volte a publicar a `main`.

### Corrigido
- Páginas de profissão no tema claro: o texto escuro sumia no fundo escuro.

## [2.3.1] - 2026-12-15

### Mudado (só desempenho, o visual é o mesmo)
- Animações param quando a seção sai da tela (EfeitosSite marca data-fora). As moedas 3D, o chaveiro do Studio, as ondas e a espiral do Code param ou desenham menos quando não há o que mostrar.
- Moedas 3D: só baixam quando estão chegando na tela e diminuem a nitidez sozinhas em aparelho fraco.
- Janela de pagamento, confete e leitor de formatação do chat só baixam quando são usados.
- Símbolo da Aura em WebP, fotos em AVIF, artes e fonte de código sem pré-carregar, e imagens guardadas por uma semana no navegador.

## [2.3.0] - 2026-12-15

### Adicionado
- Verificação em duas etapas com aplicativo autenticador (Configurações → Segurança), com 8 códigos de recuperação de uso único. Sem o código, nenhuma tela, rota ou tabela do banco entrega dados da conta.
- Entrar com o código de 6 números do e-mail, na mesma tela. O link continua valendo.
- Configurações → Segurança: últimas entradas e "Sair dos outros aparelhos".
- Apagar a conta, baixar os dados, gerar novos códigos e desligar a verificação pedem para confirmar que é a própria pessoa.

### Mudado
- Pagamentos assíncronos: o aviso do Mercado Pago é guardado numa fila e respondido na hora; se algo falha, é tentado de novo sozinho.
- Pagamentos atômicos: plano, créditos, equipe, bônus e registro entram juntos ou não entram (aplicar_pagamento, estornar_pagamento, entregar_recarga e falhar_video no banco).
- Se o aviso do Pix se perder, a própria tela do Pix ativa o plano.

### Corrigido
- Clique duplo ou conexão que caiu não cria dois Pix nem duas assinaturas.
- Créditos debitados quando o servidor cai antes de entregar o vídeo ou a imagem são devolvidos pela rotina diária.
- supabase/schema.sql (instalação do zero) não tinha as migrações de imagens, créditos no plano e tarefas: numa instalação nova, os pagamentos falhariam.
- Renovação da sessão se perdia em alguns redirecionamentos.
- Endereço de retorno do login com caracteres invisíveis podia levar a outro site.

### Banco
- Rodar supabase/migrations/2026-12-23_seguranca_2fa_pagamentos.sql antes de publicar.

## [2.2.0] - 2026-12-14

### Adicionado
- Site inteiro traduzido para espanhol, francês, alemão, italiano, russo, árabe, chinês e japonês. As seções que antes apareciam em inglês nesses idiomas agora estão traduzidas:
  - coruja da Aura, Aura no WhatsApp, roteador ao vivo, painel do "Como funciona", arena de comparação;
  - páginas Studio e Aura Code (exemplos de sites, perguntas, modelos de vídeo, compra de créditos);
  - quebra-cabeça e painel de Empresas, páginas por profissão (advogados, marketing, programadores, estudantes, empresas);
  - textos de equipe e garantia no checkout.
- Dicionário de frases (lib/i18n/frases/*.json): o texto em inglês é a chave; no navegador só vão as frases usadas lá.

### Corrigido
- Link "Ver planos" do Studio levava sempre ao /en/pricing; agora vai para o idioma da página.
- Título "Aura no WhatsApp" quebrava a frase em idiomas sem ". " no meio.

## [2.1.1] - 2026-12-14

### Corrigido
- Textos encaixados nos botões, selos e menus em todos os idiomas (conferido em 12 páginas × 10 idiomas, no celular e no computador):
  - menu do topo não quebra mais linha nem passa da tela entre 1024 e 1280 px (francês, alemão, espanhol);
  - botão "Ver planos" da barra fixa do celular numa linha só;
  - selo redondo da página de estudantes cabe palavras longas ("Kostenlos", "Бесплатно");
  - selo do tipo de tarefa em "Como funciona" e sugestões do Aura Code não ficam mais espremidos;
  - a página do Aura Code não rola mais para o lado no celular;
  - palavras longas de alemão, russo, francês etc. quebram com hífen em vez de estourar cartões estreitos.

## [2.1.0] - 2026-12-14

### Mudado
- Llama 4 Maverick e Mistral Large 4 voltam ao site e ao app: a Aura mostra o melhor modelo de cada empresa (GPT-6.3, Claude Fable 5.2, Gemini 4, Grok 4.7, Llama 4 Maverick e Mistral Large 4), e não só as quatro de ponta da 2.0.0.
- As IAs rápidas (GPT Luna, Claude Haiku 5.5, Gemini Flash) continuam trabalhando por trás (Aura Auto, plano grátis e depois da cota) e só aparecem nos seletores para quem ainda não tem as IAs top.
- O site abre no tema claro por padrão. Quem já escolheu o escuro continua no escuro.

## [2.0.0] - 2026-12-14

### Mudado
- As IAs passaram para os modelos mais novos de cada empresa:
  - IAs top: GPT-6.3 Astra (OpenAI), Claude Fable 5.2 (Anthropic) e Gemini 4 Argon (Google);
  - Grok 4.7 e Mistral Large 4 no lugar das versões anteriores;
  - as rápidas ficaram melhores e mais baratas: Claude Haiku 5.5, GPT-6 Luna e Gemini 3.5 Flash Lite.
- Novos preços, ainda abaixo do ChatGPT Plus sozinho:
  - Pro: R$ 109,90 por mês ou R$ 99,90 por mês no anual (antes R$ 99,90 e R$ 89,90), com cerca de 240 mensagens por mês com as IAs top;
  - Business: R$ 169,90 por pessoa ou R$ 149,90 no anual (antes R$ 159,90 e R$ 139,90), com cerca de 380 mensagens top;
  - Empresa (10 lugares ou mais): R$ 159,90 ou R$ 139,90 no anual (antes R$ 149,90 e R$ 129,90).
- As IAs top custam cerca de 2,7 vezes mais por mensagem, por isso a cota de mensagens top caiu (antes cerca de 400 no Pro e 650 no Business). Depois da cota, a Aura segue com as IAs rápidas.
- Pacote de mensagens extras (R$ 29,90): cerca de 75 mensagens com as IAs top ou 2.000 com as rápidas.
- Textos de preço e de modelos atualizados em todos os idiomas.
- O site e o app mostram só as IAs de ponta: GPT-6.3, Claude Fable 5.2, Gemini 4 e Grok 4.7.
  - Llama e Mistral saíram (o Llama não tinha versão nova); textos, faixa de logos, constelação, moedas e o leque da abertura agora têm quatro IAs.
  - As IAs rápidas continuam trabalhando por trás (Aura Auto, plano grátis e depois da cota) e só aparecem nas listas para quem ainda não tem as IAs top.
- O site abre no tema claro por padrão. Quem já escolheu o escuro continua no escuro.

## [1.32.0] - 2026-12-14

### Novo
- Abertura mais envolvente na página inicial:
  - os ícones das IAs chegam voando de vários lados e se encaixam no leque, das pontas para o meio;
  - quando o último chega, o símbolo da Aura nasce no centro girando, com três ondas de luz e um halo que fica girando atrás;
  - o título aparece palavra por palavra saindo do desfoque, e a linha em degradê chega em seguida com uma luz passando pelas letras;
  - selos, texto e botão entram na sequência.
- Quem pede menos movimento no sistema vê tudo parado, já no lugar.

## [1.31.0] - 2026-12-14

### Mudado
- Site mais enxuto no celular (a página inicial caiu de cerca de 34 para 25 telas de rolagem):
  - menos espaço em branco entre as seções abaixo de 640px (no computador nada muda);
  - planos viram cartões que se arrastam para o lado, com o Pro primeiro;
  - seções que repetiam o que já foi dito ficam só no computador: "O que acontece entre a sua pergunta e a resposta", a chamada do Studio e "Por que a Aura e não uma IA só?";
  - diferenciais e cartões da coruja em duas colunas, com texto menor;
  - Aura no WhatsApp: lista mais curta (o exemplo aparece no celular desenhado);
  - Como funciona sem a lista de exemplos no fim;
  - Segurança em linhas compactas, com o ícone ao lado do texto.

## [1.30.0] - 2026-12-14

### Novo
- Página de Empresas e equipes com desenho próprio (tema sala de operações: verde-azulado escuro, turquesa e azul):
  - topo com grade viva e um fluxo animado equipe → Aura → IAs (Atendimento, Financeiro, Marketing e Diretoria ligados a Claude, GPT e Gemini);
  - dores lado a lado com a solução ("Hoje" × "Com a Aura");
  - exemplos por setor (Atendimento, Compras, Diretoria);
  - números com brilho correndo na borda.
- Componentes da Magic UI só desta página: AnimatedBeam, AnimatedGridPattern e ShineBorder.
- Com isso, as 5 páginas de segmento têm desenho, tema e componentes próprios, sem repetir nenhum entre elas.

## [1.29.0] - 2026-12-14

### Novo
- Página de Estudantes e concurseiros com desenho próprio (tema caderno à noite: roxo profundo, âmbar de luminária, linhas de caderno):
  - título com brilhos e um painel da semana de estudos com o anel do plano enchendo e avisos chegando um a um ("Exemplo ilustrativo");
  - as pegadinhas de estudar com IA em post-its colados com fita;
  - exemplos como agenda da semana (segunda, quarta, sexta) ao lado da foto da mesa de estudos (Canva, "Imagem ilustrativa");
  - números em fichas com carimbo.
- Componentes da Magic UI só desta página: SparklesText, AnimatedList e AnimatedCircularProgressBar.

## [1.28.0] - 2026-12-14

### Novo
- Página de Programadores com desenho próprio (tema terminal: preto esverdeado, verde e ciano, letra mono):
  - topo com chão retrô em perspectiva e um terminal mostrando o pedido passando pela Aura (IA escolhida, Raio-X e o resultado em diff);
  - título com letras que embaralham ao aparecer;
  - dores como avisos de compilação (warn[01]…);
  - exemplos como um git log de uma tarde, ao lado da foto da mesa de programação (Canva, "Imagem ilustrativa");
  - números como um arquivo de configuração.
- Componentes da Magic UI só desta página: Terminal, RetroGrid e HyperText.

## [1.27.0] - 2026-12-14

### Novo
- Página de Marketing e agências com desenho próprio (tema estúdio de criação: roxo escuro, rosa, coral e azul elétrico):
  - topo com três versões do mesmo post em leque, uma de cada IA, e a palavra que gira ("Para legendas, roteiros de Reels, anúncios…");
  - faixa rolando com uma parede de ideias de IAs diferentes;
  - dores em cartões com luz que segue o mouse;
  - foto da mesa de criação (Canva, "Imagem ilustrativa") e os exemplos como esteira briefing → IA → entrega;
  - números em formato de adesivo.
- Componentes da Magic UI só desta página: WordRotate, Marquee e MagicCard.

### Corrigido
- FAQ de Marketing dizia que a Aura "é focada em texto"; agora explica que o Studio cria imagens e vídeos com os créditos do plano.

## [1.26.0] - 2026-12-14

### Novo
- Página de Advogados com desenho próprio (tema escritório: azul-marinho e dourado):
  - topo com um contrato sendo revisado: as cláusulas de risco vão sendo marcadas uma a uma e aparece o aviso de divergência entre as IAs;
  - foto do escritório (gerada no Canva, com selo "Imagem ilustrativa") ao lado das três travas, em formato de folhas dos autos;
  - os exemplos viram a agenda de um dia de escritório (09h, 11h30, 16h);
  - números com contador animado.
- Componentes da Magic UI (os mesmos do 21st.dev, licença MIT) em components/ui/magicui, cada um usado em uma só página. Nesta: marca-texto (Highlighter), feixe na borda (BorderBeam) e contador (NumberTicker).
- Base para as outras páginas de segmento terem desenho próprio (components/site/segmentos).

## [1.25.0] - 2026-12-14

### Novo
- Aura no WhatsApp entende mais que texto:
  - áudio vira texto (Gemini Flash). Áudio encaminhado é resumido; áudio gravado pela pessoa vale como pedido;
  - documentos (PDF, Word, Excel, texto) são lidos com as mesmas regras dos anexos do app;
  - fotos vão para uma IA que enxerga imagens (recibos, prints, documentos fotografados);
  - "coloque na minha agenda": a Aura lê o compromisso (inclusive de uma mensagem encaminhada antes), grava como tarefa e manda um arquivo .ics que abre na agenda do celular, com aviso 30 min antes. Horário de Brasília.
- Download seguro das mídias: só do servidor de arquivos da Meta, até 10 MB, sem seguir redirecionamento.
- Página inicial: seção "Aura no WhatsApp" com 5 pedidos e um celular que mostra a conversa de cada um (exemplo ilustrativo).
- Simulação: a imitação do WhatsApp agora serve mídia e aceita subida de arquivo; a da OpenRouter aceita mensagens com imagem ou áudio.

## [1.24.0] - 2026-12-14

### Mudou
- Letras em destaque no site todo: degradê verde-água → turquesa → azul (#adffe4 → #68f3e7 → #6fb2ff; no tema claro, verde-escuro → azul) e uma segunda fonte, Instrument Serif em itálico, que contrasta com a Geist dos títulos.
- Títulos que eram um texto só ganharam as últimas palavras em destaque (components/ui/Destaque.tsx, função destacar), nas páginas Como funciona, Code, Studio, Empresas, Preços, Comparar, segmentos e na página inicial.

## [1.23.0] - 2026-12-14

### Novo
- Página inicial: seção do mascote, a coruja maga da Aura (imagem gerada no Canva, public/marca/mascote-coruja.jpg, com selo "Imagem ilustrativa"). "Você pede. A Aura escolhe, faz e entrega.", com balões flutuando em volta da imagem (só coisas que o app faz) e quatro cartões embaixo. No celular os balões ficam empilhados.

## [1.22.0] - 2026-12-14

### Novo
- Tela "Conectores e skills" (/app/plugins, no menu lateral), no formato da tela de plugins do Claude: filtro, abas Todos/Conectores/Skills, seções Ativos, Disponíveis e Em breve, interruptor para ligar e desligar.
- Skills: 8 prontas (Redator de anúncios, Analista de tráfego pago, Atendimento ao cliente, Revisor de textos, Planejador de conteúdo, Ata de reunião, Planilhas e fórmulas, E-mail profissional) e skills criadas pela pessoa (nome, para que serve, instruções; com ditado por voz). Até 5 ligadas; entram nas instruções de cada conversa do chat (com conta ou visitante).
- Conectores que funcionam: Planilha Google (link compartilhado, lida como CSV) e Página da internet (texto de página pública). No chat, botão "Conectores" ao lado de Anexar: cola o link e o conteúdo entra como anexo. Precisa de conta.
- Conectores "Em breve" (Drive, Gmail, Agenda, Meta Ads, Google Ads, WhatsApp Business, Notion, Slack, HubSpot, RD Station e conector personalizado): aparecem marcados, sem ligar.

### Segurança
- /api/conector: só http/https nas portas 80/443; IP conferido na conexão (bloqueia rede interna, localhost, metadados da nuvem e DNS que aponta para dentro); redirecionamentos conferidos um a um; até 3 MB e 12 s; precisa de conta; limite por IP e por pessoa.

### Observação
- As escolhas de plugins ficam no navegador (localStorage); ainda não sincronizam entre aparelhos.

## [1.21.0] - 2026-12-14

### Novo
- Empresas: seção "A sua empresa é um quebra-cabeça. A Aura tem as peças." com o componente interactive-tech-stack-builder (21st.dev) adaptado. As peças (Todas as IAs, Marketing, Tráfego, Tarefas, Code, Studio, Equipe) pulam e encaixam na base "Sua empresa", cada uma mostra o problema que resolve; botões "Encaixar tudo" e "Recomeçar"; leva aos planos.

## [1.20.0] - 2026-12-14

### Novo
- Como funciona: topo com o roteador ao vivo. A pessoa escreve um pedido e vê qual IA a Aura escolheria e por quê (mesmas regras de lib/router.ts, rodando no navegador).
- Comparar: topo com a mesma pergunta indo para três IAs, as respostas chegando, a divergência e a síntese (exemplo ilustrativo, com botão "Ver de novo").
- Empresas: topo com quadro de tarefas animado e campanha analisada pela Aura (exemplo ilustrativo).
- Preços: abre com as moedas 3D das IAs e ganhou o bloco "quanto você economiza" logo depois dos planos.
- Todas as páginas do site: seções e cartões surgem ao rolar, cartões com brilho azul que segue o mouse, fundo do topo com manchas azuis em movimento e títulos em degradê com brilho. Quem pediu menos movimento no sistema não vê as animações.

## [1.19.0] - 2026-12-14

### Novo
- Voz em todos os modos: botão de microfone no chat, Comparar, Imagens, Studio (pedido, janelas e editor), Aura Code e Tarefas. Abre a bola de voz (componente voice-orb do 21st.dev, em azul), que reage ao volume real do microfone, mostra o texto enquanto a pessoa fala e coloca o resultado na caixa em "Usar o texto".
- A transcrição é feita pelo próprio navegador (Chrome, Edge e Safari), sem gastar cota. No Firefox o botão avisa que o navegador não tem reconhecimento de voz.

### Mudou
- Permissions-Policy agora libera o microfone para o próprio site (microphone=(self)).

## [1.18.0] - 2026-12-14

### Novo
- Página "Aura para Empresas" (/empresas, /<idioma>/business) com planos Equipe (2 a 9 pessoas), Empresa (10 a 50, preço menor por pessoa) e Corporativo (sob consulta), compra no site e textos em 10 idiomas. Link "Empresas" no menu.
- Preço Empresa em lib/precos.ts (R$ 149,90 mensal / R$ 129,90 anual por pessoa a partir de 10 lugares); o checkout mostra o preço menor sozinho.
- Central de marketing e tráfego pago (/app/marketing): calculadora de campanha, projeção de verba e pedidos prontos.
- Quadro de tarefas da equipe (/app/tarefas), com a Aura separando tarefas de um texto colado.
- Instruções da empresa (o gestor escreve, a Aura segue nas conversas da equipe) e relatório de uso em planilha no painel da equipe.
- Carrossel 3D de exemplos de sites na página do Aura Code, com fotos ilustrativas (Unsplash) e pedidos de exemplo.

### Mudou
- Fundo do site mais azul: azul-marinho no lugar do quase preto, com brilhos azuis nas páginas e na seção das moedas.

### Atenção
- Rodar a migração supabase/migrations/2026-12-22_empresas.sql antes de usar Tarefas e Instruções da empresa.

## [1.17.0] - 2026-12-14

### Mudou
- Página inicial: a seção "As mentes que trabalham para você" virou uma prateleira de moedas 3D (componente coin-rack-selector do 21st.dev, em components/ui/coin-rack-selector.tsx), com o símbolo de cada IA (GPT, Claude, Gemini, Grok, Llama, Mistral) na moeda. A moeda em destaque sobe sozinha a cada 3 s; arrastar, clicar ou usar as setas troca; embaixo aparece o que aquela IA faz de melhor. O three.js só carrega depois que a página abre. Substitui o carrossel de cartões (ModelosCarrossel, removido). Logos em branco em public/providers/moeda/.

## [1.16.0] - 2026-12-14

### Novo
- Página do Aura Code no site (/code, e /<idioma>/code), com link "Aura Code" no menu: promessa com a prévia do site de exemplo rodando, como funciona em 4 passos, recursos, ideias de pedido, "vem no plano sem assinatura à parte" (comparando com o Bolt Pro), planos com compra no site, dúvidas e chamada final. Textos em português e inglês (components/site/PaginaCode.tsx, lib/code-site-texto.ts).

### Mudou (vender mais, sem inventar nada)
- Preço com valor riscado de verdade: em cada plano pago aparece riscado quanto custariam as assinaturas separadas da calculadora (R$ 631 por mês) e um selo "economize R$ X/mês"; no anual, o preço mensal aparece riscado ao lado. Também no topo da página inicial e na faixa de preço presa no rodapé. Não usamos "preço antigo" inventado (seria propaganda enganosa pelo CDC).
- Textos de venda: topo ("por menos do que custa o ChatGPT sozinho", e ainda cria imagens, vídeos e sites), título dos planos ("Todas as IAs pelo preço de menos de uma"), chamada final e duas linhas novas na tabela de comparação (imagens e vídeos no mesmo plano; Aura Code).
- Páginas "Para quem": preço riscado no topo, bloco "E tudo isso vem no mesmo plano" (IAs, Studio, Aura Code, WhatsApp, com links) e a tabela de comparação antes dos planos.
- Tudo traduzido nos 10 idiomas.

## [1.15.0] - 2026-12-14

### Mudou
- "A Aura em uso" (página inicial), cena Code: no lugar do site da pizzaria, a pessoa pede o site de uma casa de temporada em que o vídeo do drone avança com a rolagem. A prévia mostra esse site de verdade (/exemplos/casa-de-pedra, components/ui/stone-house-scroll-hero.tsx, base do 21st.dev adaptada) e a demonstração rola a página sozinha, então o filme anda junto. Selo "Exemplo ilustrativo". Textos da cena nos 10 idiomas; o site de exemplo em português ou inglês.

### Detalhes
- O filme e as fotos do exemplo vêm do CDN do 21st.dev: liberado na CSP só em /exemplos/, que também pode abrir num iframe da própria Aura (frame-ancestors 'self'). O resto do site continua sem poder ser emoldurado.
- Sem som e sem Google Fonts no navegador (Albert Sans e Instrument Serif pelo next/font). Página fora do Google (noindex).

## [1.14.0] - 2026-12-14

### Novo
- Página do Studio (/studio) com abertura nova: um chaveiro em 3D, com física de verdade, cujas plaquinhas trazem os símbolos das IAs que trabalham no Studio (Seedance, Kling, Veo, Hailuo e Nano Banana). Mexe com o mouse. Logo abaixo, uma faixa com essas IAs e uma linha do tempo cujos clipes "voam" para dentro da frase que explica o Studio quando a pessoa rola a página (components/ui/glaze-motion-landing.tsx, base do 21st.dev adaptada).
- Página inicial: a janela do app em "A Aura em uso" chega inclinada e se endireita ao rolar (components/ui/container-scroll-animation.tsx).

### Detalhes
- Novas bibliotecas: three, gsap e @dimforge/rapier3d-compat, baixadas só no navegador e só na página do Studio.
- CSP: script-src ganhou 'wasm-unsafe-eval' (a física roda em WebAssembly).
- Símbolos das IAs do Studio em public/providers/studio (ícones MIT do @lobehub/icons). Sem marcas inventadas e sem vídeo ou fonte de outros sites.
- Com "reduzir movimento" ligado, nada gira nem voa.

## [1.13.2] - 2026-12-14

### Mudado
- Fotos de exemplo das seções "Imagens" e "A Aura em uso": no lugar dos quadros coloridos com ícone, 4 fotos de verdade com produtos de pequenos negócios brasileiros (brigadeiro gourmet, tênis de corrida, cachaça artesanal e açaí), cada uma com um clima próprio. Foram feitas com a IA do Canva, sem custo, e por isso levam o selo "Imagem ilustrativa" (não são do Nano Banana da Aura). Textos do pedido atualizados nos 10 idiomas.
- scripts/gerar-exemplos-imagem.mjs com os mesmos 4 produtos, para trocar pelas fotos do Nano Banana quando houver a chave do fal.ai.

## [1.13.1] - 2026-12-13

### Corrigido
- Aura Code na vitrine (sem banco): a Vercel roda vários servidores e cada um tem a própria memória, então o projeto "sumia" e a prévia mostrava "Site não encontrado". Sem banco, os projetos e os registros do Aura Dados agora ficam no navegador e a prévia é montada na hora (/s/previa_local, que não guarda nada e só aceita envio da própria Aura). Publicar fica desligado nesse modo, com aviso.
- O site de exemplo não usa mais fotos aleatórias (mostravam coisas sem relação); a IA usa artes próprias e deixa um espaço marcado para a foto real.

## [1.13.0] - 2026-12-13

### Novo
- **Aura Code** (/app/code): tela no estilo do VS Code em que, no lugar do editor, fica a conversa com a IA. A pessoa descreve o site ou sistema e a Aura escreve os arquivos (HTML, CSS e JavaScript), mostrando os passos e o arquivo sendo escrito ao vivo.
  - Explorador de arquivos, prévia ao vivo (computador e celular, várias páginas), visor de código com edição à mão, baixar .zip.
  - "Voltar para antes desta mudança" em cada resposta, e vários projetos por conta (3 no grátis, 50 nos pagos).
  - **Aura Dados**: o "servidor" dos sistemas. O código usa `Aura.dados("pedidos").adicionar/listar/atualizar/apagar` e os registros ficam no banco da Aura; a aba Dados mostra e apaga registros.
  - **Publicar** com um clique em /s/<endereço>/ (com o selo "Feito com Aura"), atualizar o site no ar ou tirar do ar.
  - Os sites rodam isolados (sem acesso aos cookies e à conta da Aura). Usa a mesma cota de IA do plano (Sonnet nos pagos enquanto houver cota premium, Haiku depois).
  - Sem chave de IA configurada, entra no modo de demonstração com um site pronto.
- Site traduzido para 10 idiomas: português, inglês, espanhol, francês, alemão, italiano, russo, árabe (da direita para a esquerda), chinês e japonês. As outras bandeiras foram retiradas.

### Banco
- Rodar `supabase/migrations/2026-12-21_aura_code.sql` (tabelas `code_projetos` e `code_dados`).

## [1.12.0] - 2026-12-13

- **Seção "Integrações"** na página inicial (no visual da Inner AI): ícones flutuando dos dois lados do título e a caixa de conversa digitando sozinha com uma planilha anexada. Mostra só o que a Aura já faz: PDF, Word, Excel, CSV, código, fotos, busca na internet e WhatsApp. Gmail, Drive, HubSpot e afins ficaram de fora porque ainda não existem.

## [1.11.0] - 2026-12-13

Studio dentro dos planos e comparação de preços.

- **Planos com Studio junto**: Pro passa a R$ 99,90 (R$ 89,90 no anual) com 30 créditos do Studio por mês; Business passa a R$ 159,90 por pessoa (R$ 139,90 no anual) com 40 créditos por pessoa. Os créditos entram no pagamento (`mp:<id>`) e, no plano anual, a rotina recarrega todo mês (`proxima_recarga`). Valem 60 dias.
- Planos só do Studio e o combinado saíram de venda (`VENDE_PLANOS_STUDIO = false`); quem já assinou continua. O pacote avulso (R$ 39,90 por 30 créditos) continua.
- Kits de marca do Studio agora vêm do plano do chat: 3 no Pro, 20 no Business (`MARCAS_PLANO`).
- **Comparação de preços** (no estilo das vitrines de IA): embaixo dos planos e dentro da compra, cada assinatura separada riscada contra o preço da Aura, com a economia do mês. Entrou o Bolt Pro (sites com IA). A economia do título "Economize" agora é calculada.
- Textos com os preços novos no site, nas perguntas frequentes, nas páginas por profissão e no `llms.txt`.
- `scripts/precificacao-planos.mjs`: conta do pior caso (sobra R$ 19,20 no Pro mensal e R$ 10,30 no anual).
- **Banco**: rodar `supabase/migrations/2026-12-20_creditos_no_plano.sql`.

## [1.10.0] - 2026-12-13

### A Aura em uso
- Nova seção na página inicial: uma janela do app que se usa sozinha, como um vídeo, em três cenas: conversa com contrato anexado (a Aura escolhe o Claude e mostra cada passo), fotos de produto com o Nano Banana Pro e um site de pizzaria feito pelo Aura Code. Dá para trocar de cena e pausar; só anda quando aparece na tela e respeita "reduzir movimento".

### Imagens com Nano Banana (Google)
- Nova seção "Qualquer imagem. É só descrever." com o gerador se usando sozinho.
- Nova tela no app: /app/imagens. Cria imagens (Nano Banana Pro ou Nano Banana), em 6 formatos, 1K/2K/4K no Pro e até 4 por pedido; e edita fotos enviadas (até 3), com "editar esta" em qualquer imagem gerada.
- Créditos por imagem: Pro 2 (4K: 3), Nano Banana 1. Cobra antes e devolve se o fal.ai falhar.
- Banco: rodar supabase/migrations/2026-12-19_studio_imagens.sql.
- scripts/gerar-exemplos-imagem.mjs gera as 4 fotos de exemplo do site com o Nano Banana Pro de verdade (US$ 0,60). Até lá, o site mostra quadros coloridos com ícones, nunca uma foto que a Aura não fez.

### Ajustes
- Títulos em degradê 100% azuis (sem o tom violeta).
- A janela de idiomas abre por cima da página toda (no celular ficava presa no menu).

## [1.9.0] - 2026-12-13

### Tudo em tons de azul
- As cores voltaram para a paleta azul (fundo azul-noite, botões e destaques em azul e azul-céu), no tema escuro e no claro. Os tons violeta e magenta saíram do site, do app, das imagens de compartilhamento e do ícone.

### Idiomas com bandeiras
- O botão PT/EN virou um seletor com bandeiras: 46 idiomas e as bandeiras de 132 países, com busca por idioma ou país (ex.: "México" acha o espanhol).
- Cada idioma tem o seu endereço (/es, /fr, /ja, /ar…), com a direção da escrita certa no árabe, hebraico, persa e urdu.
- Os textos de outros idiomas ficam em lib/i18n/<código>.json. Enquanto um idioma não é traduzido, ele mostra o inglês, aparece marcado "Em inglês por enquanto" e fica fora do Google (para não contar como conteúdo repetido).
- O chat de demonstração responde no idioma da página.
- Preços aparecem no formato de cada idioma (sempre em reais).

## [1.8.0] - 2026-12-13

### Página inicial em formato de vitrine
- Novo topo: ícones das seis IAs em leque com o símbolo da Aura no meio, três selos verdadeiros (6 famílias de IA, Pix em reais, 7 dias de garantia), título centralizado, botão grande e o chat da Aura dentro de uma janela de app.
- Faixa de preço presa no rodapé da tela ("A partir de R$ 69,90"), que aparece depois do topo e some nos planos.
- Novas seções: "Economize mais de R$ 4.800 por ano" (assinaturas separadas x Aura Pro), carrossel em leque dos modelos, chamada do Aura Studio, selo de 7 dias de garantia, tabela "Por que a Aura e não uma IA só?" e "Seus dados continuam seus".
- Textos novos em lib/vitrine-copy.ts (pt e en); seções em components/landing/vitrine/. Hero, faixa de modelos que corre e globo de exemplos continuam no projeto, fora da página inicial.
- Sem números de usuários, notas ou depoimentos: a Aura ainda não tem.

## [1.7.3] - 2026-12-13

### Alterado
- Na faixa "As mentes que trabalham para você", a bolinha antes de cada nome mostra o símbolo da IA (GPT, Claude, Gemini, Grok, Meta e Mistral) em vez das letras. Os símbolos ficam numa bolinha branca, para o GPT e o Grok (pretos) aparecerem no tema escuro. Arquivos em `public/providers/` (origem no `README.txt` de lá). O resto do app continua com os monogramas; `officialLogo: true` em `lib/providers.ts` liga os símbolos em todo lugar.

## [1.7.2] - 2026-12-13

### Corrigido
- Faixa "As mentes que trabalham para você" agora corre sem fim. Antes, ao terminar a lista de IAs ela dava um pulo e voltava do início: o espaço entre as duas cópias da lista ficava fora da conta da volta, e em telas largas sobrava um vazio antes de recomeçar. Agora são dois blocos idênticos, com o espaçamento dentro de cada item, e cada bloco repete a lista 4 vezes para cobrir telas até 4K. A velocidade é a mesma de antes.

## [1.7.1] - 2026-12-13

### Seção "Por dentro da Aura" refeita
- As artes agora contam uma história: passo a passo em formato de stories (a arte troca sozinha, com barrinhas de progresso e um texto curto do que a Aura faz em cada passo; clicar no passo troca a arte; para quando o mouse está em cima).
- Bloco "Sem a Aura" x "Com a Aura", com as artes GPT/Claude/Gemini em leque e a arte "Uma IA. Múltiplas mentes." com o botão "Pergunte uma vez".
- Artes com texto em inglês (2327 e 2328) só aparecem na versão em inglês.

## [1.7.0] - 2026-12-13

### Identidade visual nova (artes do designer do Guilherme)
- Logo novo: o símbolo "A" com brilho e o nome AURA (public/marca) no menu, rodapé, chat, ícone do navegador, ícone do app no celular e imagem de compartilhamento.
- Cores do site trocadas para o azul, roxo e magenta das artes (tema escuro e claro).
- Nova seção "A Aura por dentro" na página inicial, com as artes dos posts (public/posts) em duas trilhas que correm para o lado: "Como a Aura escolhe" e "Uma IA. Múltiplas mentes.".
- Primeira dobra com o símbolo grande atrás do chat; faixa final noturna com o notebook com a marca.

## [1.6.2] - 2026-12-12
Sem migração nova: só código. (Se a 1.6.1 ainda não subiu, as migrações dela continuam valendo antes do código.)

### Simulação local (testes de ponta a ponta)
- Nova pasta `simulacao/`: sobe o app de produção (`next build` + `next start -p 3200`) com imitações locais de Supabase (Postgres próprio na porta 55433, PostgREST 12 de verdade, Auth, Storage e caixa de e-mail falsa), OpenRouter, Mercado Pago, fal, WhatsApp e Resend. Sem chaves reais e sem Docker. Comandos, portas, variáveis e endereços de controle em `simulacao/README.md`.
- Bateria de 59 cenários em `simulacao/testes/` (`node simulacao/testes/rodar.mjs`): conta, chat e limites, pagamentos, Studio, equipe, WhatsApp, RLS direto no PostgREST e todas as páginas no Chrome (claro/escuro, pt/en). Mais a prova de vida (`node simulacao/prova-de-vida.mjs`). Tudo passa.
- Ganchos no app (`lib/simulacao.ts`): com `AURA_SIMULACAO=1` e fora da Vercel (nem prévia), os endereços dos serviços vêm das variáveis `AURA_SIM_*`, o aviso do fal e a tela final aceitam site em http e o `/auth/callback` usa a origem real do pedido. Sem essa variável, nada muda.

### Corrigido (achado pela simulação)
- Login por link mágico não terminava no Chrome: a página `/login/confirmar` usa `referrer: "no-referrer"`, o Chrome manda `Origin: null` no POST e o `/auth/callback` recusava (`/login?error=invalid`). Agora `Origin` ausente ou `null` passa quando o navegador marca o pedido como `Sec-Fetch-Site: same-origin`; formulário de outro site continua recusado.
- Pedidos simultâneos passavam do limite de pedidos do dia (com 29 de 30, quatro perguntas ao mesmo tempo respondiam todas): o `usage` só conta pedido fechado. Agora a conferência soma os pedidos ainda rodando, na ordem em que foram abertos; numa rajada só o primeiro fica com a última vaga.
- Visitante: perguntas simultâneas na última da cota passavam juntas (com 14 de 15, até 5 respondiam). A cota agora é gasta de forma atômica no banco (`consumir_uso_visitante`).
- Assinatura no cartão em dobro: com uma assinatura ativa, um segundo checkout no cartão do mesmo plano (chat ou Studio) criava outra assinatura e o cartão era cobrado duas vezes por mês. O checkout recusa (409, "Você já tem … numa assinatura no cartão, que renova sozinha") olhando o estado real em `assinaturas_mp`. Se mesmo assim duas forem autorizadas (duas abas), o aviso cancela a antiga no Mercado Pago (`assinatura_antiga_cancelada` no log; se falhar, `assinatura_antiga_nao_cancelada` para o suporte).
- WhatsApp ignorava o teto diário do plano grátis inteiro (`AURA_TETO_GRATIS_USD`) e não somava o gasto nele. Agora segue a mesma regra do chat do app. O aviso de limite em português chama o plano de "Grátis" (antes "Free").
- Gestor com o Business vencido conseguia convidar pessoas (que entravam sem ganhar nada). Agora o convite pede o Business valendo; o painel mostra "O plano Business da equipe não está valendo…".
- Envio de arquivo no chat perto de 10 MB chegava cortado e dava "não consegui ler": o middleware do Next corta o corpo em 10 MB. `/api/arquivo` saiu do `matcher` (a rota confere a conta sozinha). Arquivo grande demais volta a dar 413.
- Tema claro virava escuro, às vezes, ao abrir uma página do app (cerca de 0,5% das aberturas na simulação, com erro #418 do React no console). O conteúdo da página chega em streaming e, de vez em quando, o React do Next 15.5 desiste de hidratá-lo e redesenha a partir da fronteira mais próxima, que era a do Next acima do `<html>`: o `<html>` voltava à classe `dark` do servidor. Não vem do código da Aura (acontece mesmo sem nenhuma atualização de estado). Agora o `AppShell` tem uma fronteira `<Suspense>` própria em volta da página: em 624 aberturas depois, nenhum erro e nenhum tema perdido.

## [1.6.1] - 2026-12-12
### Segurança (revisão completa em `docs/AUDITORIA-SEGURANCA-2026-12.md`)
**Antes de subir este código, rode no Supabase as migrações `2026-12-15_seguranca_banco.sql`, `2026-12-16_seguranca_studio.sql`, `2026-12-17_seguranca_pagamentos.sql` e `2026-12-18_seguranca_chat.sql`, nessa ordem.** Projeto novo: só o `supabase/schema.sql`, que agora inclui todas as migrações.

Planos e pagamentos
- Plano pago do chat agora vence. Antes, um Pix de um mês dava Pro ou Business para sempre (e a equipe do Business herdava). Vale com status ativo até o vencimento, com tolerância de 3 dias (10 dias na assinatura no cartão, que o Mercado Pago pode cobrar de novo por alguns dias).
- Pagar o mesmo plano antes do vencimento soma ao que falta, em vez de recomeçar a contagem. Com um plano valendo, o checkout recusa a compra de **outro** plano (ou de outro número de lugares no Business) com a mensagem "Você já tem o Aura … valendo até …; para trocar de plano antes do fim, fale com a gente": ainda não há cálculo proporcional, e antes o pagamento novo apagava o tempo já pago. Quem tem assinatura no cartão ativa também não paga o mesmo plano de novo. Se mesmo assim chegar um pagamento de outro plano, o plano atual é mantido e o log registra `plano_mantido` para o suporte devolver.
- Assinatura no cartão vale até a próxima cobrança e é renovada a cada cobrança (aviso `subscription_authorized_payment`). **Ative no painel do Mercado Pago os eventos "Pagamentos" e "Planos e assinaturas".**
- Cobranças da assinatura no cartão não somam meses; aviso da assinatura sem data da próxima cobrança mantém o vencimento que já existia.
- Estorno, chargeback ou cancelamento depois de aprovado desfazem o que o pagamento deu: créditos do Studio, bônus de indicação, plano, combo, assinatura do Studio e pacote extra. No chargeback, a assinatura no cartão também é cancelada.
- Aviso de pagamento repetido não refaz nada (registro em `pagamentos_mp`); o vencimento conta da data de aprovação. Assinatura pendente não mexe no plano, e uma assinatura antiga não derruba outro pagamento válido. Falha ao processar (e pagamento que ainda não aparece na API, 404) responde 500 para o Mercado Pago tentar de novo.
- Indicação de si mesmo (mesmo e-mail, mesmo pagador) não ganha bônus.
- Excluir a conta cancela antes todas as assinaturas no cartão; se não conseguir, a conta não é apagada (a pessoa seria cobrada sem conta). Também apaga todos os arquivos da pessoa no Studio (antes ficavam fotos, vídeos do editor e exportados).
- A exportação de dados inclui os pagamentos e as assinaturas do Mercado Pago.

Chat e limites
- Parar a resposta no meio conta como pedido, com custo estimado (antes não contava e dava uso ilimitado das IAs top). Erro antes de vir qualquer texto continua sem contar. O registro fecha mesmo se a aba for fechada (`after()`).
- As perguntas da Equipe de IAs contam como pedido; a divergência entra no limite do plano.
- Os limites são reservados antes de chamar a IA (pedidos simultâneos não passam juntos do teto).
- Limites por IP não zeram mais quando enchem, e IPv6 conta por rede /64. O limite diário do demo do site fica no banco.
- O IP do visitante é guardado como HMAC com sal secreto (antes, sal fixo "aura" quando faltava a variável).
- Corpo das requisições lido com limite real em todas as rotas (antes só o cabeçalho Content-Length era conferido).
- .docx e .xlsx que passem de 50 MB descompactados são recusados (arquivo "bomba").
- Imagens dentro das respostas da IA não carregam mais (mostram só o texto): uma instrução escondida num PDF não consegue mais vazar a conversa por uma imagem.

Login, conta e equipe
- O link de acesso por e-mail pede um clique de confirmação ("Confirmar entrada na Aura") e avisa se vai trocar de conta. Antes, abrir o link de outra pessoa entrava na conta dela sem perguntar. Leitores de e-mail que abrem links sozinhos deixam de queimar o acesso.
- Convite de equipe vence em 7 dias (convites antigos: 7 dias contados da criação; **convites com mais de 7 dias vencem na hora da migração**, avise os gestores); convite sem data conta como vencido. O painel mostra "Convite vencido" e o mesmo e-mail pode ser convidado de novo. Lugares contados de forma atômica.
- Código do WhatsApp com 8 caracteres (aceita `K7PX-3QMA` e minúsculas) e limite de 5 tentativas erradas por número a cada 15 min, no banco (muitos erros no total só geram alerta no log); o histórico usado pela IA no WhatsApp é sempre o da própria conta.
- Sair da conta apaga do navegador o rascunho do editor e os dados da compra do Studio.

Studio
- Uma edição guardada só renova links de arquivos da própria conta (antes dava para ver vídeos de outra pessoa).
- A duração do vídeo exportado é medida no arquivo, não informada pelo navegador (antes dava para converter um vídeo de 10 min pelo preço de 1 s). O acabamento vale para vídeos de até 3 min.
- Moderação: o título do vídeo exportado e o texto que vai à IA de vídeo em "versão" e "continuar" passam pela moderação; o texto reescrito pela Equipe de IAs também. Se a moderação falhar, o pedido é bloqueado ("tente de novo"); antes, passava.
- Cada etapa do vídeo é enviada ao fal uma vez só e o aviso de "pronto" sai uma vez só (antes, consultas simultâneas geravam vários vídeos pagos com uma cobrança). Consultas de andamento com limite por minuto.
- Envio do editor: cota de 2 GB e 500 arquivos por conta; o armazenamento aceita só os tipos de mídia do Studio, até 100 MB.
- Novo: botão "Apagar" no vídeo pronto (ou com erro) do Studio (`DELETE /api/studio/[id]`). Libera a cota, não devolve créditos; não apaga vídeo em andamento nem clipe de um vídeo completo.
- `mediabunny` (medição da duração) fica fora do bundle do servidor (`serverExternalPackages`).
- O vencimento de créditos do plano roda no banco, com a mesma trava do gasto.
- A conta não lê mais as colunas internas dos vídeos (custo, prompt final, endereços da fila do fal).
- Sem `FAL_KEY`, o cartão da tela final e o aviso do fal não respondem.

Banco
- Lista de espera: só o servidor grava (a chave pública gravava direto, sem limite, e revelava quem já estava na lista).
- Mensagens não podem mais ser alteradas pelo navegador (dava para mover uma mensagem para a conversa de outra pessoa); o feedback só aponta para mensagem da própria conta.
- `supabase/schema.sql` agora inclui todas as migrações (antes faltavam 12 tabelas, 3 funções e 4 limites de tamanho).

### Corrigido
- Barra lateral da área logada ilegível no tema claro.
- Aviso do painel de custos do Studio seguia em português com a interface em inglês.
- `postcss` vulnerável dentro do Next forçado para 8.5.35 (`overrides` no `package.json`); `npm audit` sem vulnerabilidades.
- `.env.example`: padrão do teto dos visitantes (US$ 1) e variáveis novas.

### Configuração
- `SUPABASE_SERVICE_ROLE_KEY` passa a ser obrigatória em produção (lista de espera, exclusão de conta, limites, Studio, pagamentos).
- `NEXT_PUBLIC_SUPABASE_URL` precisa existir no `next build`: a CSP só libera esse projeto Supabase.
- Novas: `AURA_SAL_VISITANTE` (recomendada) e `AURA_CONFIAR_PROXY=1` (só fora da Vercel, com proxy confiável).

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
