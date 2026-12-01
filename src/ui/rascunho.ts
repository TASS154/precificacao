// Rascunho da tela de custo, separado do componente para que o App use estas
// funções sem carregar a tela Custo (que é carregada sob demanda).
import { calcularCustoUnitario, custoDoKit, type CustoKit } from "../domain/cost";
import { LIMITES } from "../domain/limites";
import { parseNumero } from "../domain/money";
import type { ItemCusto, KitProduto, ModoCusto, Produto } from "../domain/types";

export interface RascunhoKit {
  id: string;
  quantidade: string;
  embalagem: string;
  perda: string;
}

export interface RascunhoCusto {
  id: string | null;
  nome: string;
  modo: ModoCusto;
  materiais: ItemCusto[];
  aquisicao: string;
  outros: ItemCusto[];
  perda: string;
  embalagem: string;
  kits: RascunhoKit[];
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
    kits: [],
  };
}

export function kitVazio(quantidade = ""): RascunhoKit {
  return { id: crypto.randomUUID(), quantidade, embalagem: "", perda: "0" };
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

function kitNumerico(kit: RascunhoKit): KitProduto {
  return {
    id: kit.id,
    quantidade: parseNumero(kit.quantidade) ?? Number.NaN,
    embalagem: parseNumero(kit.embalagem) ?? 0,
    perda: parseNumero(kit.perda) ?? 0,
  };
}

/** Custo de cada kit do rascunho, na mesma ordem. */
export function previaDosKits(rascunho: RascunhoCusto): CustoKit[] {
  const base = {
    modo: rascunho.modo,
    materiais: rascunho.materiais,
    aquisicao: parseNumero(rascunho.aquisicao) ?? 0,
    outros: rascunho.outros,
  };
  return rascunho.kits.map((kit) => custoDoKit(base, kitNumerico(kit)));
}

export function produtoDoRascunho(rascunho: RascunhoCusto): { ok: true; produto: Produto } | { ok: false; motivo: string } {
  if (!rascunho.nome.trim()) return { ok: false, motivo: "Dê um nome ao produto." };
  const previa = previaDoRascunho(rascunho);
  if (!previa.ok) return { ok: false, motivo: previa.motivo ?? "Não foi possível calcular o custo." };
  const kits = rascunho.kits.filter((kit) => kit.quantidade.trim()).map(kitNumerico);
  if (kits.length > LIMITES.kits) return { ok: false, motivo: `Limite de ${LIMITES.kits} kits por produto.` };
  for (const kit of kits) {
    if (kit.quantidade > LIMITES.kitQuantidade) return { ok: false, motivo: `Kit de até ${LIMITES.kitQuantidade} unidades.` };
    const custo = custoDoKit({ ...rascunho, aquisicao: 0 }, kit);
    if (!custo.ok) return { ok: false, motivo: custo.motivo };
  }
  const repetido = kits.find((kit, indice) => kits.findIndex((outro) => outro.quantidade === kit.quantidade) !== indice);
  if (repetido) return { ok: false, motivo: `Já existe um kit de ${repetido.quantidade} unidades.` };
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
      ...(kits.length ? { kits: [...kits].sort((a, b) => a.quantidade - b.quantidade) } : {}),
      atualizadoEm: new Date().toISOString(),
    },
  };
}

function textoDinheiro(valor: number): string {
  return valor ? valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "";
}

export function rascunhoDoProduto(produto: Produto): RascunhoCusto {
  return {
    id: produto.id,
    nome: produto.nome,
    modo: produto.modo,
    materiais: produto.materiais.length ? produto.materiais : [{ id: crypto.randomUUID(), descricao: "", valor: 0 }],
    aquisicao: textoDinheiro(produto.aquisicao),
    outros: produto.outros,
    perda: String(produto.perda).replace(".", ","),
    embalagem: textoDinheiro(produto.embalagem),
    kits: (produto.kits ?? []).map((kit) => ({
      id: kit.id,
      quantidade: String(kit.quantidade),
      embalagem: textoDinheiro(kit.embalagem),
      perda: String(kit.perda).replace(".", ","),
    })),
  };
}
