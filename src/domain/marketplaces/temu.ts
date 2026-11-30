// Taxas de temu. Separado de engine.ts (Fase 6); cotar() e calcularPrecoIdeal() continuam lá.
import type { EntradaResolvida, Linha } from "../types";
import { linha, freteInformado } from "./comum";

export function taxasTemu(
  entrada: EntradaResolvida,
  bloqueios: string[],
  avisos: string[],
): { linhas: Linha[]; faixa: string; baseImposto?: number } {
  const linhas: Linha[] = [];
  if (entrada.temu.envioElegivel) {
    avisos.push("Envio sem cobrança.");
  } else {
    const frete = freteInformado(
      entrada.temu.frete,
      entrada.temu.freteZeroConfirmado,
      bloqueios,
      avisos,
      "O envio da Temu não está elegível. Informe o frete ou confirme que ele é zero.",
    );
    if (frete != null && frete > 0) linhas.push(linha("frete", "Frete informado por você", frete, "logistica", false));
  }
  if (!entrada.temu.notaIgualPreco && entrada.temu.valorNota == null) {
    bloqueios.push("Informe o valor da nota.");
  }
  if (entrada.temu.precoExibido != null) {
    avisos.push(
      `Preço exibido ao consumidor guardado à parte: R$ ${entrada.temu.precoExibido.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.`,
    );
  }
  return {
    linhas,
    faixa: "Comissão 0%",
    baseImposto: !entrada.temu.notaIgualPreco && entrada.temu.valorNota != null ? entrada.temu.valorNota : undefined,
  };
}
