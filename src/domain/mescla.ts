import type { BancoLocal } from "./types";

export interface OpcoesMescla {
  /** O usuário mexeu no formulário desde que abriu o app: manter o local. */
  manterFormulario: boolean;
  /** O usuário mexeu nas preferências desde que abriu o app: manter as locais. */
  manterPreferencias: boolean;
}

/**
 * Junta o que está no aparelho com o que veio da nuvem, sem perder dado.
 *
 * - Produto nos dois lados: fica o de atualizadoEm mais recente (edição offline
 *   feita depois do último salvamento ganha da nuvem).
 * - Produto ou simulação só no aparelho: sempre entra. Pode ser algo que nunca
 *   chegou à nuvem (até a revisão de 11/2026 as regras negavam toda simulação
 *   e produtos com muitas linhas), e não há como distinguir isso de algo
 *   apagado em outro aparelho. Preferimos ressuscitar um item apagado a perder
 *   um item que só existe aqui. A sincronização incremental (Fase 4) resolve.
 * - Formulário e preferências: da nuvem, salvo se o usuário mexeu nesta sessão.
 */
export function mesclarBancos(local: BancoLocal, remoto: BancoLocal, opcoes: OpcoesMescla): BancoLocal {
  const locaisPorId = new Map(local.produtos.map((item) => [item.id, item]));
  const produtos = remoto.produtos.map((item) => {
    const doAparelho = locaisPorId.get(item.id);
    if (!doAparelho) return item;
    return Date.parse(doAparelho.atualizadoEm) > Date.parse(item.atualizadoEm) ? doAparelho : item;
  });
  const idsRemotos = new Set(remoto.produtos.map((item) => item.id));
  for (const item of local.produtos) {
    if (!idsRemotos.has(item.id)) produtos.push(item);
  }

  const simulacoes = [...remoto.simulacoes];
  const simulacoesRemotas = new Set(remoto.simulacoes.map((item) => item.id));
  for (const item of local.simulacoes) {
    if (!simulacoesRemotas.has(item.id)) simulacoes.push(item);
  }
  simulacoes.sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));

  return {
    produtos,
    simulacoes,
    preferencias: opcoes.manterPreferencias ? local.preferencias : remoto.preferencias,
    formulario: opcoes.manterFormulario ? local.formulario : remoto.formulario,
  };
}
