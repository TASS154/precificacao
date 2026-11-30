// Taxas de mercadolivre. Separado de engine.ts (Fase 6); cotar() e calcularPrecoIdeal() continuam lá.
import { roundMoney, roundPercent, toCents } from "../money";
import type { EntradaResolvida, Linha, MlConfig } from "../types";
import { linha, freteInformado } from "./comum";

export function pesoCobrado(ml: MlConfig): number {
  const volumetrico = ml.comprimento > 0 && ml.largura > 0 && ml.altura > 0 ? (ml.comprimento * ml.largura * ml.altura) / 6 : 0;
  return Math.max(ml.pesoGramas, volumetrico);
}

export function colunaPeso(gramas: number): 0 | 1 | 2 | null {
  if (gramas <= 0) return null;
  if (gramas <= 300) return 0;
  if (gramas <= 500) return 1;
  if (gramas <= 1000) return 2;
  return null;
}

export const ML_TABELA: { maxCent: number; valores: [number, number, number] }[] = [
  { maxCent: 1899, valores: [5.65, 5.95, 6.05] },
  { maxCent: 4899, valores: [6.85, 6.95, 7.15] },
  { maxCent: 7899, valores: [8.15, 8.25, 8.45] },
  { maxCent: 9999, valores: [12.95, 13.85, 14.45] },
  { maxCent: 11999, valores: [14.95, 16.15, 16.85] },
  { maxCent: 14999, valores: [16.95, 18.15, 19.05] },
  { maxCent: 19999, valores: [19.05, 20.45, 21.35] },
  { maxCent: Number.POSITIVE_INFINITY, valores: [21.65, 23.25, 24.45] },
];

export function freteTabela(preco: number, coluna: 0 | 1 | 2): { valor: number; limitado: boolean; tabela: number } {
  const centavos = toCents(preco);
  let tabela = ML_TABELA[ML_TABELA.length - 1].valores[coluna];
  for (const faixa of ML_TABELA) {
    if (centavos <= faixa.maxCent) {
      tabela = faixa.valores[coluna];
      break;
    }
  }
  if (centavos < 1900) {
    const metade = preco / 2;
    if (metade < tabela) return { valor: metade, limitado: true, tabela };
  }
  return { valor: tabela, limitado: false, tabela };
}

export function taxasMl(
  entrada: EntradaResolvida,
  preco: number,
  bloqueios: string[],
  avisos: string[],
): { linhas: Linha[]; faixa: string } {
  const ml = entrada.ml;
  const linhas: Linha[] = [];
  const comissao = ml.comissao / 100;
  linhas.push(linha("comissao", `Comissão ${roundPercent(ml.comissao)}%`, preco * comissao, "plataforma", true));
  if (ml.comissaoManual) avisos.push("Comissão do Mercado Livre alterada manualmente.");
  if (ml.reputacao === "outra") {
    avisos.push("Tabela de envio é uma referência.");
  }

  const peso = pesoCobrado(ml);
  const modoTabela = ml.logistica === "envios" || ml.logistica === "coleta" || ml.logistica === "agencia" || ml.logistica === "full";
  if (ml.logistica === "coleta" || ml.logistica === "agencia" || ml.logistica === "full") {
    avisos.push("Confira o frete na sua conta.");
  }

  if (modoTabela) {
    const coluna = colunaPeso(peso);
    if (ml.pesoGramas <= 0 && peso <= 0) {
      bloqueios.push("Informe o peso embalado. O Mercado Livre não calcula o envio sem peso.");
    } else if (coluna == null) {
      const frete = freteInformado(
        ml.freteManual,
        false,
        bloqueios,
        avisos,
        "A tabela de Envios desta simulação vai até 1 kg. Informe o frete deste peso.",
      );
      if (frete != null) {
        linhas.push(linha("envio", "Envio informado", frete, "logistica", true, "Peso acima de 1 kg"));
        avisos.push("Frete informado manualmente porque o peso passa de 1 kg.");
      }
    } else {
      const frete = freteTabela(preco, coluna);
      linhas.push(
        linha("envio", frete.limitado ? "Envio limitado à metade do preço" : "Envio pela tabela", frete.valor, "logistica", true),
      );
      if (frete.limitado) avisos.push("Abaixo de R$ 19,00 o envio ficou limitado à metade do preço.");
      const limites = [19, 49, 79, 100, 120, 150, 200];
      const limite = [...limites].reverse().find((valor) => preco >= valor && preco - valor <= 5);
      if (limite != null) {
        const anterior = freteTabela(limite - 0.01, coluna);
        if (roundMoney(anterior.valor) !== roundMoney(frete.valor)) {
          avisos.push(
            `Faixa de envio: a partir de R$ ${limite.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} o frete foi de ${anterior.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} para ${frete.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}. Efeito no lucro: ${(anterior.valor - frete.valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.`,
          );
        }
      }
    }
  } else {
    const frete = freteInformado(
      ml.freteManual,
      ml.freteZeroConfirmado,
      bloqueios,
      avisos,
      "Informe o frete de Flex ou envio próprio. Essa modalidade não usa a tabela de Envios.",
    );
    if (frete != null) linhas.push(linha("envio", "Frete por sua conta", frete, "logistica", false));
  }

  if (ml.logistica === "full") {
    if (ml.armazenagem > 0) linhas.push(linha("armazenagem", "Armazenagem Full", ml.armazenagem, "logistica", false));
    if (ml.envioAoFull > 0) linhas.push(linha("envio-full", "Envio ao Full", ml.envioAoFull, "logistica", false));
  }

  const faixa = `${ml.anuncio === "classico" ? "Clássico" : "Premium"} · ${roundPercent(ml.comissao)}% + envio`;
  return { linhas, faixa };
}
