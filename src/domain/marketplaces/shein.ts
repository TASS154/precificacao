// Taxas de shein. Separado de engine.ts (Fase 6); cotar() e calcularPrecoIdeal() continuam lá.
import { roundPercent } from "../money";
import type { EntradaResolvida, Linha } from "../types";
import { taxa } from "../taxas";
import { linha, freteInformado } from "./comum";

export function taxasShein(
  entrada: EntradaResolvida,
  preco: number,
  bloqueios: string[],
  avisos: string[],
): { linhas: Linha[]; faixa: string } {
  let comissao = taxa(entrada.taxas, entrada.shein.categoria === "vestuario" ? "shein.vestuario" : "shein.papelaria") / 100;
  if (entrada.shein.novoVendedor) {
    comissao = 0;
    avisos.push("Comissão zerada apenas nos primeiros 30 dias de vendedor novo.");
  }
  if (entrada.shein.comissaoManual != null) {
    comissao = entrada.shein.comissaoManual / 100;
    avisos.push("Comissão da Shein alterada manualmente.");
  }
  const linhas = [linha("comissao", `Comissão ${roundPercent(comissao * 100)}%`, preco * comissao, "plataforma", true)];
  const frete = freteInformado(
    entrada.shein.frete,
    entrada.shein.freteZeroConfirmado,
    bloqueios,
    avisos,
    "Informe o frete da Shein ou confirme que esta venda não tem logística.",
  );
  if (frete != null && frete > 0) linhas.push(linha("frete", "Frete informado por você", frete, "logistica", false));
  const nome = entrada.shein.categoria === "vestuario" ? "Vestuário feminino" : "Papelaria e demais";
  return { linhas, faixa: `${nome}: ${roundPercent(comissao * 100)}%` };
}
