/**
 * Cliente mínimo do Postgres (protocolo 3.0, consulta estendida com parâmetros), sem dependência npm.
 * Só o que a simulação precisa: autenticação "trust" (o cluster da simulação aceita conexões locais sem senha),
 * parâmetros em texto e conversão dos tipos comuns (bool, inteiros, numeric, json/jsonb, text[]).
 */
import net from "node:net";

const TIPOS_NUMERO = new Set([20, 21, 23, 26, 700, 701, 1700]);
const TIPOS_JSON = new Set([114, 3802]);
const TIPOS_ARRAY_TEXTO = new Set([1009, 1015, 1000, 1007, 1016]);

function lerArrayTexto(s) {
  // {a,b,"c d",NULL}
  if (s === "{}") return [];
  const saida = [];
  let i = 1;
  while (i < s.length - 1) {
    let valor = "";
    if (s[i] === '"') {
      i++;
      while (s[i] !== '"') {
        if (s[i] === "\\") i++;
        valor += s[i++];
      }
      i++;
      saida.push(valor);
    } else {
      while (i < s.length - 1 && s[i] !== ",") valor += s[i++];
      saida.push(valor === "NULL" ? null : valor);
    }
    if (s[i] === ",") i++;
  }
  return saida;
}

function converter(tipo, texto) {
  if (texto === null) return null;
  if (tipo === 16) return texto === "t";
  if (TIPOS_NUMERO.has(tipo)) return Number(texto);
  if (TIPOS_JSON.has(tipo)) return JSON.parse(texto);
  if (TIPOS_ARRAY_TEXTO.has(tipo)) {
    const a = lerArrayTexto(texto);
    return tipo === 1016 || tipo === 1007 ? a.map((x) => (x === null ? null : Number(x))) : a;
  }
  return texto;
}

function paraTexto(v) {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v.toISOString();
  if (Buffer.isBuffer(v)) return "\\x" + v.toString("hex");
  if (Array.isArray(v)) return "{" + v.map((x) => (x === null ? "NULL" : `"${String(x).replace(/(["\\])/g, "\\$1")}"`)).join(",") + "}";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

class ErroPg extends Error {
  constructor(campos) {
    super(campos.M || "erro do postgres");
    this.name = "ErroPg";
    this.code = campos.C;
    this.detail = campos.D;
    this.hint = campos.H;
  }
}

class Conexao {
  constructor(opcoes) {
    this.opcoes = opcoes;
    this.fila = Promise.resolve();
    this.pendentes = 0;
    this.buffer = Buffer.alloc(0);
    this.atual = null; // { resolve, reject, linhas, campos, erro, comando }
    this.pronta = null;
  }

  conectar() {
    if (this.pronta) return this.pronta;
    this.pronta = new Promise((resolve, reject) => {
      const s = net.connect({ host: this.opcoes.host, port: this.opcoes.port });
      this.socket = s;
      s.setNoDelay(true);
      this.atual = { resolve, reject, inicio: true, linhas: [], campos: [] };
      s.on("data", (d) => this.receber(d));
      s.on("error", (err) => this.falhar(err));
      s.on("close", () => this.falhar(new Error("conexão com o postgres fechada")));
      s.on("connect", () => {
        const pares = ["user", this.opcoes.user, "database", this.opcoes.database, "client_encoding", "UTF8", "application_name", "simulacao-aura"];
        const corpo = Buffer.concat([...pares.map((p) => Buffer.from(p + "\0")), Buffer.from("\0")]);
        const cab = Buffer.alloc(8);
        cab.writeInt32BE(8 + corpo.length, 0);
        cab.writeInt32BE(196608, 4);
        s.write(Buffer.concat([cab, corpo]));
      });
    });
    return this.pronta;
  }

  falhar(err) {
    this.morta = true;
    if (this.atual) {
      const a = this.atual;
      this.atual = null;
      a.reject(err);
    }
  }

  receber(d) {
    this.buffer = Buffer.concat([this.buffer, d]);
    while (this.buffer.length >= 5) {
      const tipo = String.fromCharCode(this.buffer[0]);
      const tam = this.buffer.readInt32BE(1);
      if (this.buffer.length < 1 + tam) break;
      const msg = this.buffer.subarray(5, 1 + tam);
      this.buffer = this.buffer.subarray(1 + tam);
      this.tratar(tipo, msg);
    }
  }

  tratar(tipo, msg) {
    const a = this.atual;
    if (!a) return;
    switch (tipo) {
      case "R": {
        const codigo = msg.readInt32BE(0);
        if (codigo !== 0) a.erro = new Error(`o postgres pediu senha (método ${codigo}); a simulação usa só "trust"`);
        break;
      }
      case "T": {
        const n = msg.readInt16BE(0);
        let p = 2;
        a.campos = [];
        for (let i = 0; i < n; i++) {
          const fim = msg.indexOf(0, p);
          const nome = msg.toString("utf8", p, fim);
          p = fim + 1;
          const tipoOid = msg.readInt32BE(p + 6);
          p += 18;
          a.campos.push({ nome, tipo: tipoOid });
        }
        break;
      }
      case "D": {
        const n = msg.readInt16BE(0);
        let p = 2;
        const linha = {};
        for (let i = 0; i < n; i++) {
          const len = msg.readInt32BE(p);
          p += 4;
          let texto = null;
          if (len >= 0) {
            texto = msg.toString("utf8", p, p + len);
            p += len;
          }
          const c = a.campos[i];
          linha[c.nome] = converter(c.tipo, texto);
        }
        a.linhas.push(linha);
        break;
      }
      case "C":
        a.comando = msg.toString("utf8", 0, msg.length - 1);
        break;
      case "E": {
        const campos = {};
        let p = 0;
        while (p < msg.length && msg[p] !== 0) {
          const codigo = String.fromCharCode(msg[p]);
          const fim = msg.indexOf(0, p + 1);
          campos[codigo] = msg.toString("utf8", p + 1, fim);
          p = fim + 1;
        }
        a.erro = new ErroPg(campos);
        break;
      }
      case "Z": {
        this.atual = null;
        if (a.erro) a.reject(a.erro);
        else a.resolve(a.inicio ? undefined : { rows: a.linhas, comando: a.comando, rowCount: Number((a.comando ?? "").split(" ").pop()) || a.linhas.length });
        break;
      }
      default:
        break; // S, K, 1, 2, n, N, I, ...
    }
  }

  mensagem(tipo, corpo) {
    const cab = Buffer.alloc(5);
    cab.write(tipo, 0, "latin1");
    cab.writeInt32BE(4 + corpo.length, 1);
    return Buffer.concat([cab, corpo]);
  }

  executar(sql, params) {
    return new Promise((resolve, reject) => {
      this.atual = { resolve, reject, linhas: [], campos: [] };
      const textos = params.map(paraTexto);
      const parse = Buffer.concat([Buffer.from("\0" + sql + "\0"), Buffer.from([0, 0])]);
      const partesBind = [Buffer.from("\0\0"), Buffer.from([0, 0])];
      const nParams = Buffer.alloc(2);
      nParams.writeInt16BE(textos.length);
      partesBind.push(nParams);
      for (const t of textos) {
        const len = Buffer.alloc(4);
        if (t === null) {
          len.writeInt32BE(-1);
          partesBind.push(len);
        } else {
          const b = Buffer.from(t, "utf8");
          len.writeInt32BE(b.length);
          partesBind.push(len, b);
        }
      }
      partesBind.push(Buffer.from([0, 0]));
      const exec = Buffer.alloc(5);
      exec.writeInt32BE(0, 1);
      this.socket.write(
        Buffer.concat([
          this.mensagem("P", parse),
          this.mensagem("B", Buffer.concat(partesBind)),
          this.mensagem("D", Buffer.from("P\0")),
          this.mensagem("E", exec),
          this.mensagem("S", Buffer.alloc(0)),
        ]),
      );
    });
  }

  consultar(sql, params = []) {
    this.pendentes++;
    const p = this.fila.then(async () => {
      await this.conectar();
      return this.executar(sql, params);
    });
    this.fila = p.catch(() => undefined).finally(() => {
      this.pendentes--;
    });
    return p;
  }

  fechar() {
    try {
      this.socket?.end(this.mensagem("X", Buffer.alloc(0)));
    } catch {
      /* já fechada */
    }
  }
}

/** Pequeno pool: cada consulta vai para a conexão com menos coisa na fila. */
export function criarPool(opcoes, tamanho = 4) {
  let conexoes = [];
  const obter = () => {
    conexoes = conexoes.filter((c) => !c.morta);
    while (conexoes.length < tamanho) conexoes.push(new Conexao(opcoes));
    return conexoes.reduce((a, b) => (b.pendentes < a.pendentes ? b : a));
  };
  return {
    /** query(sql, [params]) → { rows, rowCount } */
    query: (sql, params = []) => obter().consultar(sql, params),
    fechar: () => conexoes.forEach((c) => c.fechar()),
  };
}
