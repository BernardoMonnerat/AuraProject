/**
 * Área 6: WhatsApp. Código de 8 caracteres (aceita "K7PX-3QMA" e minúsculas), 5 erros em 15 min bloqueiam o número,
 * assinatura certa responde e errada dá 401, número sem conta e conta sem cota recebem o aviso certo.
 */
import { area, conferir, nota, sim, esperar, novaConta, pedir, json, linha, definirUso, hoje } from "./base.mjs";
import { URL_APP } from "../comum.mjs";

const t = area("whatsapp");
const ALFABETO = /^[A-HJ-NP-Z2-9]{8}$/;
const novoNumero = () => `55219${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;

/** Manda uma mensagem "recebida" e espera a resposta da Aura para aquele número (devolve o texto, ou null). */
async function mandar(de, texto, { assinatura = "certa", tipo, esperarResposta = true } = {}) {
  const antes = (await sim.mensagensWhatsapp()).filter((m) => m.para === de).length;
  const reg = await sim.receberWhatsapp({ de, texto, assinatura, tipo });
  if (!esperarResposta) return { status: reg.status, resposta: null };
  const resposta = await sim
    .esperarAte(async () => {
      const lista = (await sim.mensagensWhatsapp()).filter((m) => m.para === de);
      return lista.length > antes ? lista[lista.length - 1].texto : null;
    }, { ms: 15_000 })
    .catch(() => null);
  return { status: reg.status, resposta };
}
async function ligar(u, numero, formatar = (c) => c) {
  const r = await pedir(u, "/api/whatsapp/vincular", { metodo: "POST" });
  const j = await json(r);
  const m = await mandar(numero, `AURA ${formatar(j.codigo)}`);
  return { r, j, m };
}

// ------------------------------------------------------------------------------------------------
t.cenario("ligar com o código (com hífen e minúsculas), conversar e desligar", async () => {
  const u = await novaConta("Wesley Whats");
  const numero = novoNumero();
  const st = await json(await pedir(u, "/api/whatsapp/vincular"));
  conferir(st.disponivel === true && st.ligado === false, "GET: disponível, desligado");
  const { r, j, m } = await ligar(u, numero, (c) => `${c.slice(0, 4)}-${c.slice(4)}`.toLowerCase());
  conferir(r.status === 200 && ALFABETO.test(j.codigo) && /\d/.test(j.codigo), `código ${j.codigo} (8 caracteres, sem 0/O/1/I)`);
  conferir(j.link === `https://wa.me/5521999990000?text=${encodeURIComponent(`AURA ${j.codigo}`)}`, `link ${j.link}`);
  conferir(m.status === 200 && m.resposta?.startsWith("Pronto!"), `"AURA ${j.codigo.slice(0, 4).toLowerCase()}-${j.codigo.slice(4).toLowerCase()}" → ${m.resposta?.slice(0, 50)}`);
  const v = await linha("select telefone, codigo, verificado_em from whatsapp_vinculos where user_id = $1", [u.id]);
  conferir(v.telefone === numero && !v.codigo && v.verificado_em, "whatsapp_vinculos: telefone gravado, código apagado");
  const st2 = await json(await pedir(u, "/api/whatsapp/vincular"));
  conferir(st2.ligado && st2.final === numero.slice(-4), `GET: ligado, final ${st2.final}`);
  // O mesmo código não serve de novo (outro número).
  const reuso = await mandar(novoNumero(), `AURA ${j.codigo}`);
  conferir(/inválido ou vencido/.test(reuso.resposta ?? ""), `código já usado, de outro número → "${reuso.resposta?.slice(0, 40)}"`);
  // Conversa.
  const c = await mandar(numero, "Qual é a capital da França?");
  conferir(c.status === 200 && c.resposta?.includes("Resposta simulada") && /_— .+_$/.test(c.resposta), `resposta com o nome da IA: "${c.resposta?.slice(-30)}"`);
  const chat = await linha("select id, title from chats where user_id = $1 and title = 'WhatsApp'", [u.id]);
  const msgs = await sim.sql("select role from messages where chat_id = $1 order by created_at", [chat?.id]);
  conferir(chat && msgs.map((x) => x.role).join() === "user,assistant", "conversa \"WhatsApp\" no histórico do app com pergunta e resposta");
  const mr = await linha("select kind, status, estimated_cost::float8 custo from model_requests where user_id = $1", [u.id]);
  const uso = await linha("select requests from usage where user_id = $1 and day = $2", [u.id, hoje()]);
  conferir(mr?.kind === "whatsapp" && mr.status === "ok" && uso?.requests === 1, `model_requests ${mr?.kind}/${mr?.status}, usage.requests = ${uso?.requests}`);
  const img = await mandar(numero, null, { tipo: "imagem" });
  conferir(img.resposta?.includes("Resposta simulada"), "foto → a Aura baixa a imagem e responde (IA que enxerga imagens)");
  const obrigado = await mandar(numero, "Aura obrigado");
  conferir(obrigado.resposta?.includes("Resposta simulada"), "\"Aura obrigado\" (sem número) segue para a conversa, não conta como código");
  // Desligar.
  const d = await pedir(u, "/api/whatsapp/vincular", { metodo: "DELETE" });
  const depois = await mandar(numero, "Ainda está aí?");
  conferir(d.status === 200 && /ligue este número/.test(depois.resposta ?? ""), "desligado → número sem conta recebe o convite para ligar");
});

// ------------------------------------------------------------------------------------------------
t.cenario("site pelo WhatsApp (como o Mago): criar, mudar, publicar e pergunta que não vira site", async () => {
  const u = await novaConta("Site Whats");
  const numero = novoNumero();
  await ligar(u, numero);
  // Pergunta sobre site é conversa normal.
  const p = await mandar(numero, "Quanto custa um site hoje em dia?");
  conferir(p.resposta?.includes("Resposta simulada"), "\"quanto custa um site?\" → conversa normal, não cria site");
  // Pedido de site: primeiro o aviso, depois o link.
  const antes = (await sim.mensagensWhatsapp()).filter((m) => m.para === numero).length;
  await sim.receberWhatsapp({ de: numero, texto: "quero um site pra minha padaria" });
  const final = await sim.esperarAte(async () => {
    const l = (await sim.mensagensWhatsapp()).filter((m) => m.para === numero).slice(antes);
    return l.find((m) => m.texto?.includes("ficou pronto")) ? l : null;
  }, { ms: 60_000 });
  conferir(/Estou criando o seu site/.test(final[0].texto), `1ª resposta: "${final[0].texto.slice(0, 45)}"`);
  const pronto = final.find((m) => m.texto.includes("ficou pronto")).texto;
  const proj = await linha("select id, chave, nome, arquivos from code_projetos where user_id = $1", [u.id]);
  conferir(proj && pronto.includes(`/s/r_${proj.chave}/`) && pronto.includes(`/app/code?projeto=${proj.id}`), `link da prévia e do computador; projeto "${proj?.nome}"`);
  conferir(Object.keys(proj.arquivos).includes("index.html"), "site salvo no Aura Code da conta (index.html)");
  const v = await linha("select code_projeto from whatsapp_vinculos where user_id = $1", [u.id]);
  conferir(v.code_projeto === proj.id, "o vínculo guarda o site atual");
  const mr = await linha("select count(*)::int n from model_requests where user_id = $1 and kind = 'code'", [u.id]);
  conferir(mr.n === 1, "custo registrado como uso do Code");
  // Prévia abre.
  const previa = await fetch(`${URL_APP}/s/r_${proj.chave}/`);
  conferir(previa.status === 200 && (await previa.text()).includes("Padaria Teste"), "a prévia abre");
  // Mudança sem a palavra "site", logo depois: vale para o site atual.
  await new Promise((r) => setTimeout(r, 91_000)); // um pedido de site por vez (90 s)
  const m = await mandar(numero, "troca a cor pra verde", { esperarResposta: false });
  const mud = await sim.esperarAte(async () => (await sim.mensagensWhatsapp()).filter((x) => x.para === numero).find((x) => x.texto?.includes("Mudança feita")), { ms: 60_000 });
  const depois = await linha("select arquivos->>'css/estilo.css' css from code_projetos where id = $1", [proj.id]);
  const versao = await linha("select count(*)::int n from code_versoes where projeto_id = $1", [proj.id]);
  conferir(m.status === 200 && mud && depois.css.includes("#16a34a") && versao.n === 1, "\"troca a cor pra verde\" → mudou o site e guardou a versão anterior");
  // Publicar.
  const pub = await mandar(numero, "publicar");
  const pp = await linha("select slug, publicado_em from code_projetos where id = $1", [proj.id]);
  conferir(pp.slug && pp.publicado_em && pub.resposta?.includes(`/s/${pp.slug}/`), `"publicar" → no ar em /s/${pp.slug}/`);
  // Foto sem legenda logo depois de mexer no site: fica guardada no site e a Aura pergunta onde colocar.
  const f = await mandar(numero, null, { tipo: "imagem" });
  const comFoto = await linha("select arquivos from code_projetos where id = $1", [proj.id]);
  const fotos = Object.keys(comFoto.arquivos).filter((k) => /^img\/whats-.+\.jpg$/.test(k));
  conferir(/Guardei a foto/.test(f.resposta ?? "") && fotos.length === 1, `foto pelo WhatsApp → guardada no site (${fotos[0]})`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("5 códigos errados em 15 min bloqueiam o número (só ele)", async () => {
  const numero = novoNumero();
  for (let i = 0; i < 5; i++) {
    const r = await mandar(numero, `AURA ZZZZ${2345 + i}`);
    if (!/inválido ou vencido/.test(r.resposta ?? "")) throw new Error(`tentativa ${i + 1}: ${r.resposta}`);
  }
  conferir(true, "5 códigos errados → \"Código inválido ou vencido\" em cada um");
  const u = await novaConta("Whats Bloqueado");
  const { m } = await ligar(u, numero);
  conferir(/Muitas tentativas/.test(m.resposta ?? ""), `6ª, com o código certo → "${m.resposta?.slice(0, 40)}"`);
  conferir(!(await linha("select telefone from whatsapp_vinculos where user_id = $1", [u.id])).telefone, "não ligou");
  const outroNumero = novoNumero();
  const { m: m2 } = await ligar(u, outroNumero);
  conferir(m2.resposta?.startsWith("Pronto!"), "outro número com o código certo liga normalmente");
  // Outro número com 5 erros "de 16 minutos atrás" (o limite de rajada, 6 mensagens por minuto por número, fica de fora).
  const numeroB = novoNumero();
  for (let i = 0; i < 5; i++) await mandar(numeroB, `AURA ZZZZ${3345 + i}`);
  await sim.sql("update whatsapp_tentativas set created_at = now() - interval '16 minutes' where created_at > now() - interval '1 minute'");
  const v = await novaConta("Whats Depois");
  const { m: m3 } = await ligar(v, numeroB);
  conferir(m3.resposta?.startsWith("Pronto!"), "com os 5 erros de mais de 15 min atrás, o número volta a poder ligar");
  const antigo = await mandar(novoNumero(), "AURA 123456");
  conferir(/inválido ou vencido/.test(antigo.resposta ?? ""), "formato antigo (6 dígitos) conta como código errado");
  const vencido = await novaConta("Código Vencido");
  const jv = await json(await pedir(vencido, "/api/whatsapp/vincular", { metodo: "POST" }));
  await sim.sql("update whatsapp_vinculos set codigo_expira = now() - interval '1 minute' where user_id = $1", [vencido.id]);
  const rv = await mandar(novoNumero(), `AURA ${jv.codigo}`);
  conferir(/inválido ou vencido/.test(rv.resposta ?? ""), "código com mais de 15 min → inválido");
});

// ------------------------------------------------------------------------------------------------
t.cenario("assinatura do aviso da Meta: errada e sem → 401 e nada acontece", async () => {
  const numero = novoNumero();
  const errada = await mandar(numero, "Oi", { assinatura: "errada", esperarResposta: false });
  const sem = await mandar(numero, "Oi", { assinatura: "sem", esperarResposta: false });
  await esperar(1500);
  const enviadas = (await sim.mensagensWhatsapp()).filter((m) => m.para === numero);
  conferir(errada.status === 401 && sem.status === 401 && enviadas.length === 0, `errada → ${errada.status}, sem → ${sem.status}, nenhuma resposta enviada`);
  const certa = await mandar(numero, "Oi");
  conferir(certa.status === 200 && /ligue este número/.test(certa.resposta ?? ""), "certa → 200 e o número sem conta recebe o convite para ligar");
  const verif = await fetch(`${sim.URL_APP}/api/whatsapp?hub.mode=subscribe&hub.verify_token=errado&hub.challenge=123`);
  conferir(verif.status === 403, `verificação do webhook com token errado → ${verif.status}`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("sem cota: limite do dia, do mês e teto do plano grátis respondem com o aviso certo", async () => {
  const u = await novaConta("Whats Limite");
  const numero = novoNumero();
  await ligar(u, numero);
  await definirUso(u.id, { pedidos: 30, custo: 0.01 });
  const dia = await mandar(numero, "Me ajuda com uma receita?");
  conferir(/limite de hoje do plano/.test(dia.resposta ?? ""), `30 pedidos hoje → "${dia.resposta?.slice(0, 60)}"`);
  if (/plano Free/.test(dia.resposta ?? "")) nota('o aviso em português chama o plano de "Free" (PLANS.free.label), não "Grátis"');
  const v = await novaConta("Whats Mês");
  const n2 = novoNumero();
  await ligar(v, n2);
  const dia1 = `${hoje().slice(0, 8)}01`;
  await definirUso(v.id, { dia: dia1 === hoje() ? hoje() : dia1, pedidos: 2, custo: 1.0 });
  const mes = await mandar(n2, "Me ajuda com uma receita?");
  conferir(/limite (deste mês|de hoje)/.test(mes.resposta ?? ""), `US$ 1 gastos no mês → "${mes.resposta?.slice(0, 50)}"`);
  const antes = (await sim.sql("select count(*)::int n from model_requests where user_id = $1", [v.id]))[0].n;
  conferir(antes === 0, "nenhuma IA chamada");
  // Teto do plano grátis do servidor (o mesmo que o chat do app respeita).
  const w = await novaConta("Whats Teto");
  const n3 = novoNumero();
  await ligar(w, n3);
  const t0 = await linha("select pedidos, custo::float8 custo from uso_visitantes where chave = '__gratis__' and dia = $1", [hoje()]);
  await sim.sql("insert into uso_visitantes (chave, dia, pedidos, custo) values ('__gratis__', $1, 0, 3.5) on conflict (chave, dia) do update set custo = 3.5", [hoje()]);
  let teto;
  try {
    teto = await mandar(n3, "Me ajuda com uma receita?");
  } finally {
    await sim.sql("update uso_visitantes set custo = $2 where chave = '__gratis__' and dia = $1", [hoje(), t0?.custo ?? 0]);
  }
  nota(`com o teto do plano grátis estourado (US$ 3,50 de 3), a conta grátis no WhatsApp recebeu: "${teto.resposta?.slice(0, 60)}"`);
  conferir(!teto.resposta?.includes("Resposta simulada"), "o WhatsApp respeita o teto do plano grátis do servidor (o chat do app recusa)");
});

await t.rodar();
