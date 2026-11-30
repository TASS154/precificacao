// Taxas de magalu. Separado de engine.ts (Fase 6); cotar() e calcularPrecoIdeal() continuam lá.
import { roundPercent } from "../money";
import type { EntradaResolvida, Linha } from "../types";
import { linha, freteInformado } from "./comum";

export function taxasMagalu(
  entrada: EntradaResolvida,
  preco: number,
  bloqueios: string[],
  avisos: string[],
): { linhas: Linha[]; faixa: string } {
  const linhas: Linha[] = [];
  if (entrada.magalu.comissao == null) {
    bloqueios.push("Informe a comissão.");
  } else if (entrada.magalu.comissao < 0) {
    bloqueios.push("A comissão do Magalu não pode ser negativa.");
  } else {
    linhas.push(
      linha(
        "comissao",
        `Comissão contratada ${roundPercent(entrada.magalu.comissao)}%`,
        preco * (entrada.magalu.comissao / 100),
        "plataforma",
        true,
      ),
    );
  }
  if (entrada.magalu.custoFixo == null) {
    bloqueios.push("Informe o custo fixo por pedido.");
  } else if (entrada.magalu.custoFixo < 0) {
    bloqueios.push("O custo fixo do Magalu não pode ser negativo.");
  } else {
    linhas.push(linha("fixo", "Custo fixo por pedido", entrada.magalu.custoFixo, "plataforma", true));
  }
  if (entrada.magalu.promocaoNovo) {
    avisos.push("Condição de novo cadastro.");
  } else if (entrada.magalu.comissao === 18) {
    avisos.push("Confirme a comissão no contrato.");
  }
  const frete = freteInformado(
    entrada.magalu.frete,
    entrada.magalu.freteZeroConfirmado,
    bloqueios,
    avisos,
    "Informe o frete do Magalu ou confirme que esta venda não tem custo de envio.",
  );
  if (frete != null && frete > 0) linhas.push(linha("frete", "Frete informado por você", frete, "logistica", false));
  return { linhas, faixa: "Comissão contratada + custo fixo" };
}
