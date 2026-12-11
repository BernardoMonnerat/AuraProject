/**
 * Dados da empresa que a lei pede no site (Código de Defesa do Consumidor, Decreto 7.962/2013 e LGPD art. 41).
 * PREENCHA com os dados do Guilherme. Enquanto um campo estiver vazio (null), o site mostra
 * "[a preencher: ...]" no lugar, para ninguém esquecer antes de lançar.
 */
export const EMPRESA = {
  /** Razão social (ou nome completo, se for pessoa física). */
  razaoSocial: null as string | null,
  /** CNPJ (ou CPF, se for pessoa física). */
  documento: null as string | null,
  /** Endereço completo, com cidade, estado e CEP. */
  endereco: null as string | null,
  /** E-mail de atendimento. Se vazio, usa NEXT_PUBLIC_CONTATO_EMAIL. */
  email: null as string | null,
  /** Encarregado de dados (LGPD, art. 41): nome e e-mail. */
  encarregadoNome: null as string | null,
  encarregadoEmail: null as string | null,
};

export const emailContato = () => EMPRESA.email ?? process.env.NEXT_PUBLIC_CONTATO_EMAIL ?? null;

/** O valor, ou um aviso visível de que falta preencher. */
export const ou = (valor: string | null | undefined, rotulo: string) => valor || `[a preencher: ${rotulo}]`;
