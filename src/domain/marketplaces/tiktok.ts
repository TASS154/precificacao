// Taxas de tiktok. Separado de engine.ts (Fase 6); cotar() e calcularPrecoIdeal() continuam lá.
import { roundMoney, roundPercent, toCents } from "../money";
import type { AvisoFaixa, EntradaResolvida, Linha } from "../types";
import { linha } from "./comum";

export function taxasTikTok(
  entrada: EntradaResolvida,
  preco: number,
  avisos: string[],
): { linhas: Linha[]; faixa: string; avisoFaixa?: AvisoFaixa } {
  const baixo = toCents(preco) < 5000;
  let comissao = baixo ? 0.1 : 0.06;
  let tarifa = baixo ? 4 : 6;
  const manual = entrada.tiktok.comissaoManual != null || entrada.tiktok.tarifaManual != null;
  if (entrada.tiktok.comissaoManual != null) comissao = entrada.tiktok.comissaoManual / 100;
  if (entrada.tiktok.tarifaManual != null) tarifa = entrada.tiktok.tarifaManual;
  if (manual) avisos.push("Taxa do TikTok Shop alterada manualmente.");

  const linhas = [
    linha("comissao", `Comissão ${roundPercent(comissao * 100)}%`, preco * comissao, "plataforma", true),
    linha("tarifa", "Tarifa por item", tarifa, "plataforma", true),
  ];
  let programaTexto = "sem programa de envio";
  if (entrada.tiktok.programaEnvio) {
    const bruto = preco * 0.06;
    const limitado = bruto > 50;
    const valor = limitado ? 50 : bruto;
    linhas.push(linha("programa", limitado ? "Programa de envio no teto de R$ 50,00" : "Programa de envio 6%", valor, "logistica", true));
    programaTexto = limitado ? "programa de envio no teto" : "programa de envio 6%";
    if (limitado) avisos.push("O programa de envio parou em R$ 50,00. Os 6% não seguem sem limite.");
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
