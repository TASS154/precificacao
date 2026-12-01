import { roundMoney } from "./money";
import type { CustoCalculado, ItemCusto, KitProduto, ModoCusto } from "./types";

function soma(itens: ItemCusto[]): number {
  return itens.reduce((total, item) => total + (Number.isFinite(item.valor) ? item.valor : 0), 0);
}

type BaseDeCusto = { modo: ModoCusto; materiais: ItemCusto[]; aquisicao: number; outros: ItemCusto[] };

export type CustoKit = { ok: true; quantidade: number; unitario: number; embalagem: number; total: number } | { ok: false; motivo: string };

/**
 * Custo de um kit do produto: cada unidade sem a embalagem unitária (o kit tem
 * a própria) e com a perda do kit, que costuma ser 0.
 * total = quantidade × unitário + embalagem do kit.
 */
export function custoDoKit(base: BaseDeCusto, kit: Pick<KitProduto, "quantidade" | "embalagem" | "perda">): CustoKit {
  if (!Number.isInteger(kit.quantidade) || kit.quantidade < 2) return { ok: false, motivo: "O kit precisa ter 2 unidades ou mais." };
  if (!(kit.perda >= 0 && kit.perda < 100)) return { ok: false, motivo: "A perda do kit precisa ser de 0% até menos de 100%." };
  if (!(kit.embalagem >= 0)) return { ok: false, motivo: "A embalagem do kit não pode ser negativa." };
  const calculado = calcularCustoUnitario({ ...base, perda: kit.perda, embalagem: 0 });
  if (!calculado.ok) return { ok: false, motivo: calculado.motivo ?? "Não foi possível calcular o kit." };
  const unitario = roundMoney(calculado.ajustado);
  return {
    ok: true,
    quantidade: kit.quantidade,
    unitario,
    embalagem: roundMoney(kit.embalagem),
    total: roundMoney(unitario * kit.quantidade + kit.embalagem),
  };
}

export function calcularCustoUnitario(input: {
  modo: ModoCusto;
  materiais: ItemCusto[];
  aquisicao: number;
  outros: ItemCusto[];
  perda: number;
  embalagem: number;
}): CustoCalculado {
  if (input.perda < 0 || input.perda >= 100) {
    return {
      ok: false,
      motivo: "A perda precisa ser de 0% até menos de 100%.",
      sujeitos: 0,
      ajustado: 0,
      embalagem: 0,
      unitario: 0,
    };
  }
  if (input.embalagem < 0 || input.aquisicao < 0) {
    return {
      ok: false,
      motivo: "Aquisição e embalagem não podem ser negativas.",
      sujeitos: 0,
      ajustado: 0,
      embalagem: 0,
      unitario: 0,
    };
  }

  let sujeitos = soma(input.outros);
  if (input.modo === "fabricacao" || input.modo === "ambos") sujeitos += soma(input.materiais);
  if (input.modo === "revenda" || input.modo === "ambos") sujeitos += input.aquisicao;

  const fator = 1 - input.perda / 100;
  const ajustado = sujeitos / fator;
  const unitario = roundMoney(ajustado + input.embalagem);

  return {
    ok: true,
    sujeitos: roundMoney(sujeitos),
    ajustado: roundMoney(ajustado),
    embalagem: roundMoney(input.embalagem),
    unitario,
  };
}
