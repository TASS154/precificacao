import { roundMoney } from "./money";
import type { CustoCalculado, ItemCusto, ModoCusto } from "./types";

function soma(itens: ItemCusto[]): number {
  return itens.reduce((total, item) => total + (Number.isFinite(item.valor) ? item.valor : 0), 0);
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
