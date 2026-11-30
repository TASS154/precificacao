// Rascunho da tela de custo, separado do componente para que o App use estas
// funções sem carregar a tela Custo (que é carregada sob demanda).
import { calcularCustoUnitario } from "../domain/cost";
import { parseNumero } from "../domain/money";
import type { ItemCusto, ModoCusto, Produto } from "../domain/types";

export interface RascunhoCusto {
  id: string | null;
  nome: string;
  modo: ModoCusto;
  materiais: ItemCusto[];
  aquisicao: string;
  outros: ItemCusto[];
  perda: string;
  embalagem: string;
}

export function rascunhoVazio(): RascunhoCusto {
  return {
    id: null,
    nome: "",
    modo: "fabricacao",
    materiais: [{ id: crypto.randomUUID(), descricao: "", valor: 0 }],
    aquisicao: "",
    outros: [],
    perda: "0",
    embalagem: "",
  };
}

export function previaDoRascunho(rascunho: RascunhoCusto) {
  return calcularCustoUnitario({
    modo: rascunho.modo,
    materiais: rascunho.materiais,
    aquisicao: parseNumero(rascunho.aquisicao) ?? 0,
    outros: rascunho.outros,
    perda: parseNumero(rascunho.perda) ?? 0,
    embalagem: parseNumero(rascunho.embalagem) ?? 0,
  });
}

export function produtoDoRascunho(rascunho: RascunhoCusto): { ok: true; produto: Produto } | { ok: false; motivo: string } {
  if (!rascunho.nome.trim()) return { ok: false, motivo: "Dê um nome ao produto." };
  const previa = previaDoRascunho(rascunho);
  if (!previa.ok) return { ok: false, motivo: previa.motivo ?? "Não foi possível calcular o custo." };
  return {
    ok: true,
    produto: {
      id: rascunho.id ?? crypto.randomUUID(),
      nome: rascunho.nome.trim(),
      modo: rascunho.modo,
      materiais: rascunho.materiais.filter((item) => item.descricao.trim() || item.valor > 0),
      aquisicao: parseNumero(rascunho.aquisicao) ?? 0,
      outros: rascunho.outros.filter((item) => item.descricao.trim() || item.valor > 0),
      perda: parseNumero(rascunho.perda) ?? 0,
      embalagem: parseNumero(rascunho.embalagem) ?? 0,
      custoUnitario: previa.unitario,
      atualizadoEm: new Date().toISOString(),
    },
  };
}

export function rascunhoDoProduto(produto: Produto): RascunhoCusto {
  return {
    id: produto.id,
    nome: produto.nome,
    modo: produto.modo,
    materiais: produto.materiais.length ? produto.materiais : [{ id: crypto.randomUUID(), descricao: "", valor: 0 }],
    aquisicao: produto.aquisicao ? produto.aquisicao.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "",
    outros: produto.outros,
    perda: String(produto.perda).replace(".", ","),
    embalagem: produto.embalagem ? produto.embalagem.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "",
  };
}
