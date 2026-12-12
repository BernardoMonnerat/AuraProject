/**
 * Apaga do navegador o que é da conta (rascunho do editor com textos e links dos vídeos, nome e e-mail da compra do Studio).
 * Chamado ao sair e ao apagar a conta: num computador compartilhado, a próxima pessoa não vê nada disso.
 * Preferências do aparelho (tema, idioma, equipe de IAs ligada) ficam.
 */
const CHAVES_DA_CONTA = ["aura_editor_rascunho", "aura_compra"];

export function limparDadosLocais() {
  try {
    for (const k of CHAVES_DA_CONTA) localStorage.removeItem(k);
  } catch {
    /* navegador sem localStorage: nada a limpar */
  }
}
