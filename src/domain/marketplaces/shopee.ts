// Taxas de shopee. Separado de engine.ts (Fase 6); cotar() e calcularPrecoIdeal() continuam lá.
import { roundMoney, roundPercent, toCents } from "../money";
import type { AvisoFaixa, EntradaResolvida, Linha } from "../types";
import { taxa } from "../taxas";
import { linha } from "./comum";

export function taxasShopee(
  entrada: EntradaResolvida,
  preco: number,
  avisos: string[],
): { linhas: Linha[]; faixa: string; avisoFaixa?: AvisoFaixa } {
  const centavos = toCents(preco);
  const t = (chave: string) => taxa(entrada.taxas, chave);
  const personalizada = Object.keys(entrada.taxas ?? {}).some((chave) => chave.startsWith("shopee."));
  let nome = "R$ 200,00 ou mais";
  let comissao = t("shopee.f4.comissao") / 100;
  let tarifa = t("shopee.f4.tarifa");
  let tarifaPercentual = false;
  let limite: number | null = 200;
  let anterior: { taxa: string; comissao: number; tarifa: number; percentual: boolean } | null = {
    taxa: "14% + R$ 20,00",
    comissao: 0.14,
    tarifa: 20,
    percentual: false,
  };

  if (centavos < 900) {
    nome = "Abaixo de R$ 9,00";
    comissao = t("shopee.f0.comissao") / 100;
    tarifa = t("shopee.f0.tarifa") / 100;
    tarifaPercentual = true;
    limite = null;
    anterior = null;
    avisos.push("Confira a tarifa abaixo de R$ 9 na Shopee.");
  } else if (centavos <= 7999) {
    nome = "R$ 9,00 a R$ 79,99";
    comissao = t("shopee.f1.comissao") / 100;
    tarifa = t("shopee.f1.tarifa");
    limite = 9;
    anterior = { taxa: "20% + 50% do preço", comissao: 0.2, tarifa: 0.5, percentual: true };
  } else if (centavos <= 9999) {
    nome = "R$ 80,00 a R$ 99,99";
    comissao = t("shopee.f2.comissao") / 100;
    tarifa = t("shopee.f2.tarifa");
    limite = 80;
    anterior = { taxa: "20% + R$ 4,50", comissao: 0.2, tarifa: 4.5, percentual: false };
  } else if (centavos <= 19999) {
    nome = "R$ 100,00 a R$ 199,99";
    comissao = t("shopee.f3.comissao") / 100;
    tarifa = t("shopee.f3.tarifa");
    limite = 100;
    anterior = { taxa: "14% + R$ 16,00", comissao: 0.14, tarifa: 16, percentual: false };
  }

  const manual = entrada.shopee.comissaoManual != null || entrada.shopee.tarifaManual != null || personalizada;
  if (entrada.shopee.comissaoManual != null) comissao = entrada.shopee.comissaoManual / 100;
  if (entrada.shopee.tarifaManual != null) {
    tarifa = entrada.shopee.tarifaManual;
    tarifaPercentual = false;
  }
  if (entrada.shopee.comissaoManual != null || entrada.shopee.tarifaManual != null) {
    avisos.push("Taxa da Shopee alterada manualmente.");
  } else if (personalizada) {
    avisos.push("Taxas da Shopee ajustadas por você no Menu.");
  }

  const linhas: Linha[] = [
    linha("comissao", `Comissão ${roundPercent(comissao * 100)}%`, preco * comissao, "plataforma", true),
    linha(
      "tarifa",
      tarifaPercentual ? "Tarifa de 50% do preço" : "Tarifa por item",
      tarifaPercentual ? preco * tarifa : tarifa,
      "plataforma",
      true,
    ),
  ];
  if (entrada.shopee.campanhaDestaque) {
    const campanha = t("shopee.campanha");
    const rotulo = String(roundPercent(campanha)).replace(".", ",");
    linhas.push(linha("campanha", `Campanha de destaque ${rotulo}%`, preco * (campanha / 100), "plataforma", true));
    avisos.push(`Campanha de destaque: ${rotulo}%.`);
  }

  const taxaNova = tarifaPercentual
    ? `${roundPercent(comissao * 100)}% + 50% do preço`
    : `${roundPercent(comissao * 100)}% + R$ ${tarifa.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

  let avisoFaixa: AvisoFaixa | undefined;
  if (anterior && limite != null && preco - limite <= 5 && preco >= limite && !manual) {
    const encargoAtual = preco * comissao + (tarifaPercentual ? preco * tarifa : tarifa);
    const encargoAnterior = preco * anterior.comissao + (anterior.percentual ? preco * anterior.tarifa : anterior.tarifa);
    avisoFaixa = {
      limite: `R$ ${limite.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
      taxaAnterior: anterior.taxa,
      taxaNova,
      efeitoLucro: roundMoney(encargoAnterior - encargoAtual),
    };
  }

  return { linhas, faixa: `${nome}: ${taxaNova}`, ...(avisoFaixa ? { avisoFaixa } : {}) };
}
