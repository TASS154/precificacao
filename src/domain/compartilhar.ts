// Resumo de um resultado para mandar a outra pessoa (texto e imagem).
//
// Por padrão só entra o que o cliente final ou um parceiro pode ver: preço,
// taxas da plataforma, frete, imposto e o resultado. O custo do produto e as
// despesas internas (incluindo a comissão da loja) só vão se pedido.
import { formatBRL, formatPercent } from "./money";
import { MARKETPLACES, type Cotacao } from "./types";

export interface LinhaResumo {
  rotulo: string;
  valor: string;
}

export interface ResumoCompartilhar {
  titulo: string;
  subtitulo: string;
  destaque: LinhaResumo;
  metricas: LinhaResumo[];
  linhas: LinhaResumo[];
}

export interface OpcoesResumo {
  nomeProduto: string;
  marketplace: (typeof MARKETPLACES)[number]["id"];
  calculadora: "ideal" | "lucro";
  incluirCustos: boolean;
}

export function montarResumo(cotacao: Cotacao, opcoes: OpcoesResumo): ResumoCompartilhar {
  const marketplace = MARKETPLACES.find((item) => item.id === opcoes.marketplace)?.nome ?? "";
  const grupos = new Set<string>(["plataforma", "logistica", "imposto"]);
  if (opcoes.incluirCustos) {
    grupos.add("produto");
    grupos.add("despesa");
  }
  const metricas: LinhaResumo[] = [
    { rotulo: "Você recebe", valor: formatBRL(cotacao.repasse) },
    { rotulo: "Lucro", valor: formatBRL(cotacao.lucro) },
  ];
  if (cotacao.margem != null) metricas.push({ rotulo: "Margem", valor: formatPercent(cotacao.margem) });
  if (cotacao.retorno != null) metricas.push({ rotulo: "Retorno", valor: formatPercent(cotacao.retorno) });

  return {
    titulo: opcoes.nomeProduto.trim() || "Produto sem nome",
    subtitulo: marketplace,
    destaque: {
      rotulo: opcoes.calculadora === "ideal" ? "Preço de venda" : "Preço do anúncio",
      valor: formatBRL(opcoes.calculadora === "ideal" ? cotacao.precoEfetivo : cotacao.precoAnuncio),
    },
    metricas,
    linhas: cotacao.linhas
      .filter((item) => grupos.has(item.grupo) && item.valor !== 0)
      .map((item) => ({ rotulo: item.rotulo, valor: formatBRL(item.valor) })),
  };
}

/** Texto pronto para colar no WhatsApp (asteriscos viram negrito lá). */
export function textoDoResumo(resumo: ResumoCompartilhar): string {
  const linhas = [
    `*${resumo.titulo}*${resumo.subtitulo ? ` · ${resumo.subtitulo}` : ""}`,
    `${resumo.destaque.rotulo}: *${resumo.destaque.valor}*`,
    "",
  ];
  for (const item of resumo.metricas) linhas.push(`${item.rotulo}: ${item.valor}`);
  if (resumo.linhas.length) {
    linhas.push("", "Descontos da venda:");
    for (const item of resumo.linhas) linhas.push(`• ${item.rotulo}: ${item.valor}`);
  }
  return linhas.join("\n");
}
