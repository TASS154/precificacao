import type { BancoLocal } from "./types";

export interface OpcoesMescla {
  /** Horário (ISO) do último salvamento que chegou à nuvem; null se desconhecido. */
  sincronizadoEm: string | null;
  /** O usuário mexeu no formulário enquanto a nuvem carregava: manter o local. */
  manterFormulario: boolean;
  /** O usuário mexeu nas preferências enquanto a nuvem carregava: manter as locais. */
  manterPreferencias: boolean;
}

function depoisDe(data: string | undefined, limite: string | null): boolean {
  if (!data) return false;
  if (!limite) return true;
  const a = Date.parse(data);
  const b = Date.parse(limite);
  if (Number.isNaN(a)) return false;
  if (Number.isNaN(b)) return true;
  return a > b;
}

/**
 * Junta o que está no aparelho com o que veio da nuvem, sem perder edição local.
 *
 * - Produto nos dois lados: fica o de atualizadoEm mais recente (edição offline
 *   feita depois do último salvamento ganha da nuvem).
 * - Produto ou simulação só no aparelho: entra se foi criado/alterado depois do
 *   último salvamento na nuvem. Se é mais antigo, foi apagado em outro aparelho
 *   e não volta.
 * - Formulário e preferências: da nuvem, salvo se o usuário mexeu durante a carga.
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
    if (!idsRemotos.has(item.id) && depoisDe(item.atualizadoEm, opcoes.sincronizadoEm)) produtos.push(item);
  }

  const simulacoes = [...remoto.simulacoes];
  const simulacoesRemotas = new Set(remoto.simulacoes.map((item) => item.id));
  for (const item of local.simulacoes) {
    if (!simulacoesRemotas.has(item.id) && depoisDe(item.criadaEm, opcoes.sincronizadoEm)) simulacoes.push(item);
  }
  simulacoes.sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));

  return {
    produtos,
    simulacoes,
    preferencias: opcoes.manterPreferencias ? local.preferencias : remoto.preferencias,
    formulario: opcoes.manterFormulario ? local.formulario : remoto.formulario,
  };
}
