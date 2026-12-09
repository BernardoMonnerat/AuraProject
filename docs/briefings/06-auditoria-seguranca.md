Quero que você faça uma AUDITORIA DE SEGURANÇA COMPLETA e HARDENING DE PRODUÇÃO do projeto AURA antes do beta público.

IMPORTANTE:
Este não é um exercício teórico.

Quero que você:

1. leia o projeto inteiro;
2. identifique vulnerabilidades reais;
3. classifique cada risco por severidade;
4. corrija diretamente no código tudo que puder;
5. preserve as funcionalidades existentes;
6. documente tudo que depender de configuração manual;
7. rode/verifique o build;
8. entregue uma versão nova pronta para teste.

A AURA será um SaaS global de inteligência artificial com:

- Next.js 15
- TypeScript
- Supabase
- Supabase Auth
- PostgreSQL
- RLS
- OpenRouter
- múltiplos modelos de IA
- Aura Auto
- Compare
- Aura Synthesis
- histórico de chats
- usuários autenticados
- planos Free / Pro futuramente
- Vercel em produção
- Stripe futuramente
- aplicativo mobile futuramente

O produto poderá atender usuários de vários países.

A prioridade é evitar:

- roubo de API keys;
- acesso indevido a dados de outros usuários;
- abuso da API;
- consumo fraudulento de créditos;
- ataques automatizados;
- vazamento de chats;
- privilege escalation;
- SQL injection;
- XSS;
- CSRF;
- SSRF;
- prompt injection causando acesso indevido;
- exposição de logs;
- exposição de stack traces;
- enumeração de usuários;
- abuso de autenticação;
- spam;
- bots;
- scraping abusivo;
- DDoS de aplicação;
- uploads maliciosos futuramente;
- manipulação de limites Free/Pro;
- acesso direto indevido ao OpenRouter;
- vulnerabilidades em dependências;
- erros de configuração de produção.

==================================================
1. PRIMEIRO: THREAT MODEL
==================================================

Antes de alterar código, crie um threat model da AURA.

Identifique:

ASSETS:
- contas;
- sessões;
- chats;
- mensagens;
- dados pessoais;
- API keys;
- créditos OpenRouter;
- banco Supabase;
- infraestrutura;
- futuras assinaturas Stripe;
- dados administrativos.

ATTACKERS:
- usuário malicioso autenticado;
- usuário anônimo;
- bot;
- scraper;
- atacante tentando roubar créditos;
- atacante tentando acessar outro usuário;
- atacante com conta Free tentando burlar limites;
- atacante tentando explorar APIs públicas.

ATTACK SURFACES:
- landing;
- login;
- auth callback;
- middleware;
- /api/chat;
- Compare;
- Aura Synthesis;
- Supabase;
- OpenRouter;
- APIs Next.js;
- cookies;
- local/session storage;
- headers;
- URLs;
- parâmetros;
- prompts;
- futuras integrações.

Classifique cada descoberta:

CRITICAL
HIGH
MEDIUM
LOW

==================================================
2. SECRETS / API KEYS
==================================================

Audite todas as variáveis de ambiente.

OPENROUTER_API_KEY:

DEVE existir somente no servidor.

Nunca pode aparecer em:

- NEXT_PUBLIC_;
- JavaScript enviado ao navegador;
- HTML;
- source maps públicos;
- response payload;
- console do browser;
- mensagem de erro;
- logs públicos;
- localStorage;
- sessionStorage.

SUPABASE_SERVICE_ROLE_KEY:

Se existir, deve ser exclusivamente server-side.

Nunca deve chegar ao cliente.

Verifique também se nenhuma chave privada foi hardcoded no repositório.

Crie uma validação server-side de env vars.

Falhar de maneira segura quando uma variável obrigatória estiver ausente.

IMPORTANTE:

Não coloque nenhum secret real em arquivos de exemplo, documentação ou código.

.env.example deve conter SOMENTE placeholders.

Garanta que:

.env
.env.local
.env.production.local

e arquivos equivalentes contendo secrets estejam no .gitignore.

==================================================
3. SUPABASE / RLS
==================================================

Faça auditoria completa do schema e de TODAS as policies RLS.

Tabelas atuais podem incluir:

profiles
subscriptions
chats
messages
model_requests
usage
feedback
waitlist

Verifique todas.

Objetivo:

Um usuário NUNCA pode ler, alterar ou excluir dados pertencentes a outro usuário.

Teste mentalmente cenários como:

User A conhece UUID do chat de User B.

User A tenta:

SELECT
INSERT
UPDATE
DELETE

diretamente via Supabase.

Isso deve falhar.

Verifique ownership também através de relações.

Exemplo:

uma message pertence a um chat.

Não basta confiar em user_id enviado pelo frontend.

Garanta ownership server-side/RLS.

Nunca confiar em:

user_id
plan
role
usage
limits
subscription

enviados pelo cliente.

Verifique possíveis IDOR/BOLA.

Crie uma migration SQL separada se alguma policy precisar ser corrigida.

NÃO destrua dados existentes.

==================================================
4. AUTHENTICATION
==================================================

Audite:

- Magic Link
- Google OAuth
- callback
- middleware
- logout
- sessão
- cookies
- refresh
- redirects

Proteja contra:

- open redirect;
- callback manipulation;
- session fixation;
- token leakage;
- enumeração de contas;
- brute force;
- spam de magic links;
- redirect malicioso.

Redirects devem aceitar apenas destinos seguros.

Magic links expirados devem mostrar mensagem humana.

Nunca mostrar token na interface.

Cookies de autenticação devem seguir as configurações seguras fornecidas pelo Supabase/Next.js.

==================================================
5. AUTHORIZATION
==================================================

Autenticação NÃO é autorização.

Revise TODAS as rotas protegidas.

Cada operação deve verificar:

1. usuário autenticado;
2. propriedade do recurso;
3. permissão necessária.

Não confiar apenas na interface esconder um botão.

Um atacante pode chamar APIs manualmente.

==================================================
6. /API/CHAT
==================================================

Faça auditoria agressiva da rota /api/chat.

Ela é provavelmente a rota mais perigosa financeiramente.

Implemente/verifique:

- autenticação obrigatória;
- autorização;
- rate limiting;
- limite diário;
- limite por minuto;
- limite de tamanho do prompt;
- limite de tamanho do histórico/contexto;
- timeout;
- AbortController;
- tratamento de erros;
- validação de payload;
- lista permitida de modelos;
- bloqueio de model IDs arbitrários;
- limite de tokens;
- limite de custo;
- prevenção de requests paralelos abusivos.

O cliente NÃO pode mandar algo como:

model = qualquer modelo OpenRouter

e fazer o servidor confiar cegamente.

Use um SERVER-SIDE MODEL REGISTRY / ALLOWLIST.

Somente modelos aprovados pela AURA podem ser utilizados.

==================================================
7. PROTEÇÃO FINANCEIRA OPENROUTER
==================================================

Considere um atacante tentando destruir financeiramente a empresa usando nossos créditos.

Proteja contra:

- loops;
- bots;
- múltiplas requests paralelas;
- contas descartáveis;
- modelos caros;
- max_tokens gigantes;
- Compare abusivo;
- Aura Synthesis abusivo;
- repetição automática;
- manipulação do plano.

O plano Free nunca pode controlar seus próprios limites pelo frontend.

Limites devem ser validados server-side.

Compare deve custar corretamente múltiplas chamadas.

Synthesis também.

Defina limites razoáveis configuráveis.

Se possível, criar proteção de orçamento/custo por request.

Nunca deixar parâmetros financeiros críticos totalmente controlados pelo browser.

==================================================
8. RATE LIMITING
==================================================

Implemente uma arquitetura apropriada de rate limiting.

Considere:

- IP;
- user ID;
- endpoint;
- janela de tempo;
- limite diário;
- burst protection.

Principalmente:

/api/chat
auth
compare
synthesis
feedback
waitlist

Se uma solução externa como Vercel Firewall / WAF / Redis / Upstash for recomendada, NÃO invente credenciais.

Implemente o que puder no código e documente exatamente a configuração externa necessária.

==================================================
9. INPUT VALIDATION
==================================================

TODAS as APIs devem validar payload server-side.

Preferencialmente use schema validation, por exemplo Zod se já estiver disponível ou se fizer sentido adicioná-lo.

Validar:

- tipos;
- strings;
- tamanho;
- enums;
- UUIDs;
- arrays;
- número máximo de mensagens;
- model IDs;
- URLs;
- nomes de chats;
- feedback.

Rejeitar campos inesperados quando apropriado.

Nunca confiar na validação frontend.

==================================================
10. XSS
==================================================

Audite toda renderização de:

- mensagens;
- Markdown;
- código;
- HTML;
- nomes de chats;
- conteúdo gerado por IA;
- conteúdo de usuário.

A resposta de uma IA deve ser considerada NÃO CONFIÁVEL.

Não permitir que HTML/JS gerado por modelo execute no navegador.

Revise qualquer uso de:

dangerouslySetInnerHTML

Se existir, justificar ou remover/sanitizar.

Links gerados por IA precisam ser tratados com segurança.

==================================================
11. CSRF
==================================================

Audite endpoints mutáveis e arquitetura de cookies.

Verifique proteção adequada contra CSRF considerando Next.js + Supabase.

Especialmente:

- excluir chat;
- alterar perfil;
- configurações;
- logout;
- futura assinatura;
- exclusão de conta.

Não adicionar proteção aleatória que quebre Supabase.

Use abordagem compatível com a arquitetura atual.

==================================================
12. SSRF
==================================================

Procure qualquer funcionalidade que aceite URL do usuário e faça fetch server-side.

Se existir:

- bloquear localhost;
- bloquear 127.0.0.1;
- bloquear redes privadas;
- bloquear metadata endpoints;
- validar protocolo;
- usar allowlist quando possível.

Mesmo que web browsing ainda não exista, deixe documentado para implementação futura.

==================================================
13. PROMPT INJECTION
==================================================

Não trate prompt injection como se fosse possível “resolver” apenas com um system prompt.

Garanta arquiteturalmente que modelos NÃO tenham acesso direto a:

- API keys;
- database credentials;
- service_role;
- variáveis de ambiente;
- ferramentas administrativas;
- dados de outros usuários.

Se futuramente houver tools/actions, implementar permissões explícitas e isolamento.

Documente isso.

==================================================
14. SECURITY HEADERS
==================================================

Revise headers.

Considere:

- Content-Security-Policy
- Strict-Transport-Security em produção
- X-Content-Type-Options
- Referrer-Policy
- Permissions-Policy
- frame-ancestors
- proteção contra clickjacking

Não crie uma CSP que quebre Supabase ou funcionalidades atuais.

Documente domínios necessários.

==================================================
15. CORS
==================================================

Audite CORS.

Não usar:

Access-Control-Allow-Origin: *

em endpoints autenticados sem necessidade.

Permitir apenas origins necessárias.

localhost em desenvolvimento.

Domínio oficial em produção.

==================================================
16. ERROR HANDLING
==================================================

Nenhum usuário deve receber:

- stack trace;
- erro SQL;
- segredo;
- nome de variável;
- path interno;
- mensagem crua OpenRouter;
- detalhes Supabase;
- erro Next.js interno.

Criar mensagens humanas.

Logs do servidor podem ter detalhes técnicos, mas NUNCA secrets.

==================================================
17. LOGGING
==================================================

Crie estratégia segura de logging.

Logar:

- falhas relevantes;
- rate limits;
- erros OpenRouter;
- eventos suspeitos.

NÃO logar:

- API keys;
- access tokens;
- refresh tokens;
- cookies;
- passwords;
- magic link tokens;
- conteúdo privado completo desnecessariamente.

Criar função de redaction se necessário.

==================================================
18. DEPENDENCIES
==================================================

Audite package.json e package-lock.json.

Identifique:

- dependências desatualizadas;
- vulnerabilidades;
- pacotes desnecessários;
- pacotes suspeitos.

Rode:

npm audit

NÃO use automaticamente:

npm audit fix --force

Isso pode quebrar o projeto.

Explique cada vulnerabilidade relevante antes de fazer breaking changes.

==================================================
19. NEXT.JS
==================================================

Revise práticas de segurança específicas do Next.js 15.

Verifique:

- server/client boundaries;
- server-only modules;
- route handlers;
- middleware;
- caching;
- environment variables;
- source maps;
- redirects;
- error boundaries.

Adicionar:

import "server-only"

onde for útil para impedir import acidental de código sensível no client.

==================================================
20. SUPPLY CHAIN / GITHUB
==================================================

Prepare recomendações para quando subir ao GitHub.

Garantir:

- repositório privado inicialmente;
- nenhum .env commitado;
- secrets scanning;
- Dependabot;
- branch protection futuramente;
- 2FA;
- permissões mínimas.

Crie SECURITY.md se fizer sentido.

==================================================
21. VERCEL
==================================================

Crie checklist específico para Vercel.

Incluir:

- secrets somente em Environment Variables;
- Production/Preview/Development separados;
- logs;
- firewall;
- bot protection;
- rate limiting;
- domínio;
- HTTPS;
- redirects;
- deployment protection para previews quando apropriado.

==================================================
22. ADMIN ACCOUNTS
==================================================

Administração da AURA deve ter segurança superior.

Recomendar:

- MFA/2FA;
- contas individuais;
- nada de compartilhar senha;
- princípio do menor privilégio.

Principalmente:

- GitHub;
- Vercel;
- Supabase;
- OpenRouter;
- Stripe;
- domínio;
- e-mail administrativo.

==================================================
23. ACCOUNT DELETION / LGPD / PRIVACY
==================================================

Revise exclusão de conta.

Um usuário não deve conseguir excluir outro usuário.

service_role só pode ser usado server-side.

Verifique cascades e retenção de dados.

Prepare arquitetura compatível com:

- LGPD;
- GDPR;
- privacy policy;
- terms;
- data deletion;
- export de dados.

Não escreva aconselhamento jurídico como certeza.

Liste pontos que precisam de revisão jurídica antes de operação global.

==================================================
24. FUTUROS UPLOADS
==================================================

Mesmo que uploads ainda sejam Coming Soon, documente requisitos futuros:

- MIME allowlist;
- tamanho máximo;
- extensão;
- storage privado;
- signed URLs;
- malware scanning quando apropriado;
- nunca executar arquivo enviado;
- nomes de arquivos não confiáveis.

==================================================
25. FUTURO STRIPE
==================================================

Prepare recomendações, mas NÃO implemente Stripe se ainda não existe.

Quando for implementado:

- nunca confiar no frontend para plano;
- validar webhook;
- verificar assinatura do webhook;
- idempotência;
- preço server-side;
- subscription status vindo do Stripe/server;
- impedir upgrade falso alterando request.

==================================================
26. ABUSE TESTS
==================================================

Depois das correções, tente quebrar conceitualmente a AURA.

Simule:

A) usuário A tentando abrir chat de usuário B;

B) usuário Free alterando request para dizer que é Pro;

C) 100 requests simultâneas para /api/chat;

D) model ID alterado manualmente para modelo caro;

E) max_tokens gigantes;

F) prompt de vários megabytes;

G) Markdown contendo <script>;

H) callback com redirect externo;

I) request sem autenticação;

J) UUID de chat inexistente;

K) API retornando erro com segredo;

L) OpenRouter offline;

M) Supabase offline;

N) rate limit atingido;

O) sessão expirada;

P) magic link expirado;

Q) Compare disparado repetidamente;

R) tentativa de acessar service_role pelo browser.

Documente resultado esperado para cada ataque.

==================================================
27. NÃO QUEBRAR O PRODUTO
==================================================

CRÍTICO:

Não refaça a AURA do zero.

Não altere o redesign visual sem necessidade.

Não remova:

- Aura Auto;
- provider/mind registry;
- Compare;
- Aura Synthesis;
- histórico;
- landing;
- login;
- Supabase;
- OpenRouter.

Não mude schema destrutivamente.

Não exponha secrets.

Faça mudanças pequenas, auditáveis e justificadas.

==================================================
28. BUILD
==================================================

Depois das alterações:

npm install
npm run build
npm audit

Corrija erros de TypeScript/build.

Se seu ambiente não permitir instalar dependências ou acessar internet, NÃO diga que o build passou.

Nesse caso:

- faça análise estática;
- diga explicitamente o que não conseguiu executar;
- entregue os comandos para eu rodar localmente.

==================================================
29. ENTREGÁVEIS
==================================================

Quero:

1. projeto corrigido;
2. SECURITY-AUDIT.md;
3. SECURITY-CHECKLIST.md;
4. THREAT-MODEL.md;
5. migrations SQL necessárias;
6. .env.example seguro;
7. lista de arquivos alterados;
8. lista de riscos corrigidos;
9. lista de riscos restantes;
10. configurações manuais Supabase;
11. configurações manuais Vercel;
12. configurações manuais OpenRouter;
13. configurações recomendadas GitHub;
14. checklist de lançamento.

==================================================
30. SECURITY GATE
==================================================

No final, dê um resultado:

SECURITY GATE:

PASS
PASS WITH REQUIRED ACTIONS
FAIL

E explique objetivamente o motivo.

AURA NÃO deve ser considerada pronta para beta público se existir vulnerabilidade CRITICAL ou HIGH conhecida sem mitigação.

==================================================
31. IMPORTANTE SOBRE UMA CHAVE JÁ EXPOSTA
==================================================

Uma OPENROUTER_API_KEY usada durante desenvolvimento já foi exibida fora do ambiente seguro.

Portanto:

NÃO confie nessa chave para produção.

Não tente escondê-la novamente e considerar o problema resolvido.

Inclua como ação obrigatória antes do beta:

1. revogar a chave antiga no OpenRouter;
2. criar uma nova chave;
3. colocar a nova chave somente nas Environment Variables da Vercel e no ambiente local seguro;
4. nunca commitá-la;
5. configurar limites de gasto/crédito no OpenRouter;
6. verificar logs/uso da chave antiga antes de revogá-la.

==================================================
32. REGRA FINAL
==================================================

Não quero segurança “de aparência”.

Não adicione apenas comentários e documentação.

CORRIJA vulnerabilidades reais no código.

Ao mesmo tempo, não invente problemas e não faça mudanças perigosas sem necessidade.

Para cada mudança importante informe:

- vulnerabilidade;
- impacto;
- exploração possível;
- correção aplicada;
- arquivo alterado;
- risco residual.

Objetivo final:

AURA deve estar tecnicamente preparada para um beta público com usuários reais e dinheiro real envolvido, seguindo princípios de defense-in-depth e least privilege.