// Monta o produto que o diálogo "Guardar produto" grava, a partir do que está
// na tela (rascunho de custo ou formulário da calculadora). Função pura.

import { aplicarImpostoNoProduto, extrasNumericos, type ImpostoEdicao } from "../domain/imposto";
import { parseNumero } from "../domain/money";
import type { BancoLocal, Produto } from "../domain/types";
import { produtoDoRascunho, type RascunhoCusto } from "../ui/rascunho";
import * as acoes from "./acoesBanco";

export type DadosGuardar = { nome: string; custo: number; imposto: ImpostoEdicao; tipoEmpresa: string; aliquotaEmpresa: string };

export function guardarNoBanco(
  banco: BancoLocal,
  dados: DadosGuardar,
  origem: { naTelaDeCusto: boolean; rascunho: RascunhoCusto },
): { banco: BancoLocal; produto: Produto } | null {
  const extras = extrasNumericos(dados.imposto.extras, parseNumero);
  const aliquota = parseNumero(dados.imposto.aliquota);
  if (extras == null || aliquota == null) return null;
  const { naTelaDeCusto, rascunho } = origem;
  const idAtual = naTelaDeCusto ? rascunho.id : banco.formulario.produtoId;
  const existente = banco.produtos.find((item) => item.id === idAtual) ?? null;
  const calculado = naTelaDeCusto ? produtoDoRascunho({ ...rascunho, nome: dados.nome }) : null;
  const mesmoCusto = (valor: number) => Math.abs(valor - dados.custo) < 0.001;

  // Preferência: o custo montado na tela; depois o produto salvo (mantém
  // materiais e kits); por último um produto só com o custo digitado.
  let produto: Produto;
  if (calculado?.ok && mesmoCusto(calculado.produto.custoUnitario)) produto = calculado.produto;
  else if (existente && mesmoCusto(existente.custoUnitario))
    produto = { ...existente, nome: dados.nome, atualizadoEm: new Date().toISOString() };
  else produto = acoes.produtoSimples(existente?.id ?? rascunho.id ?? crypto.randomUUID(), dados.nome, dados.custo);

  const empresaPreenchida = Boolean(dados.tipoEmpresa.trim() && dados.aliquotaEmpresa.trim());
  const empresa = empresaPreenchida
    ? acoes.presetDaEdicao({ ...dados.imposto, nome: dados.tipoEmpresa, aliquota: dados.aliquotaEmpresa }, banco.preferencias)
    : null;
  produto = aplicarImpostoNoProduto(produto, {
    presetId: dados.imposto.presetId,
    nome: dados.imposto.nome,
    cnpj: dados.imposto.cnpj,
    aliquota,
    base: dados.imposto.base,
    valorNota: dados.imposto.base === "nota" ? parseNumero(dados.imposto.valorNota) : null,
    extras,
  });
  const proximo = acoes.guardarProduto(banco, produto, {
    preferencias: empresa?.preferencias,
    impostoItem: { nome: dados.imposto.nome, aliquota },
    impostoEmpresa: empresaPreenchida ? { nome: dados.tipoEmpresa, aliquota: parseNumero(dados.aliquotaEmpresa) ?? aliquota } : undefined,
    extras,
  });
  return { banco: proximo, produto };
}
