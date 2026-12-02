// Taxas de tiktok. Separado de engine.ts (Fase 6); cotar() e calcularPrecoIdeal() continuam lá.
import { roundMoney, roundPercent, toCents } from "../money";
import type { AvisoFaixa, EntradaResolvida, Linha } from "../types";
import { taxa } from "../taxas";
import { linha } from "./comum";

export function taxasTikTok(
  entrada: EntradaResolvida,
  preco: number,
  avisos: string[],
): { linhas: Linha[]; faixa: string; avisoFaixa?: AvisoFaixa } {
  const baixo = toCents(preco) < 5000;
  const t = (chave: string) => taxa(entrada.taxas, chave);
  const personalizada = Object.keys(entrada.taxas ?? {}).some((chave) => chave.startsWith("tiktok."));
  let comissao = (baixo ? t("tiktok.baixo.comissao") : t("tiktok.alto.comissao")) / 100;
  let tarifa = baixo ? t("tiktok.baixo.tarifa") : t("tiktok.alto.tarifa");
  const manual = entrada.tiktok.comissaoManual != null || entrada.tiktok.tarifaManual != null || personalizada;
  if (entrada.tiktok.comissaoManual != null) comissao = entrada.tiktok.comissaoManual / 100;
  if (entrada.tiktok.tarifaManual != null) tarifa = entrada.tiktok.tarifaManual;
  if (entrada.tiktok.comissaoManual != null || entrada.tiktok.tarifaManual != null) {
    avisos.push("Taxa do TikTok Shop alterada manualmente.");
  } else if (personalizada) {
    avisos.push("Taxas do TikTok Shop ajustadas por você no Menu.");
  }

  const linhas = [
    linha("comissao", `Comissão ${roundPercent(comissao * 100)}%`, preco * comissao, "plataforma", true),
    linha("tarifa", "Tarifa por item", tarifa, "plataforma", true),
  ];
  let programaTexto = "sem programa de envio";
  if (entrada.tiktok.programaEnvio) {
    const percentual = t("tiktok.programa");
    const teto = t("tiktok.teto");
    const textoPercentual = String(roundPercent(percentual)).replace(".", ",");
    const textoTeto = teto.toLocaleString("pt-BR", { minimumFractionDigits: 2 });
    const bruto = preco * (percentual / 100);
    const limitado = bruto > teto;
    const valor = limitado ? teto : bruto;
    linhas.push(
      linha(
        "programa",
        limitado ? `Programa de envio no teto de R$ ${textoTeto}` : `Programa de envio ${textoPercentual}%`,
        valor,
        "logistica",
        true,
      ),
    );
    programaTexto = limitado ? "programa de envio no teto" : `programa de envio ${textoPercentual}%`;
    if (limitado) avisos.push(`O programa de envio parou em R$ ${textoTeto}. Os ${textoPercentual}% não seguem sem limite.`);
  }

  let avisoFaixa: AvisoFaixa | undefined;
  if (!manual && !baixo && preco - 50 <= 5) {
    const atual = preco * comissao + tarifa;
    const antigo = preco * 0.1 + 4;
    avisoFaixa = {
      limite: "R$ 50,00",
      taxaAnterior: "10% + R$ 4,00",
      taxaNova: "6% + R$ 6,00",
      efeitoLucro: roundMoney(antigo - atual),
    };
  }

  return {
    linhas,
    faixa: `${baixo ? "Abaixo de R$ 50,00" : "R$ 50,00 ou mais"} · ${programaTexto}`,
    ...(avisoFaixa ? { avisoFaixa } : {}),
  };
}
