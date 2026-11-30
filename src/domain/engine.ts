import { configsPadrao } from "./defaults";
import { fromCents, roundMoney, roundPercent, toCents } from "./money";
import { linha, PRECO_MAXIMO } from "./marketplaces/comum";
import { colunaPeso, ML_TABELA, pesoCobrado, taxasMl } from "./marketplaces/mercadolivre";
import { taxasShopee } from "./marketplaces/shopee";
import { taxasTikTok } from "./marketplaces/tiktok";
import { taxasShein } from "./marketplaces/shein";
import { taxasTemu } from "./marketplaces/temu";
import { taxasMagalu } from "./marketplaces/magalu";
import type { AvisoFaixa, Cotacao, EntradaResolvida, Linha, Meta, ResultadoIdeal } from "./types";

interface Bruto {
  bloqueios: string[];
  avisos: string[];
  linhas: Linha[];
  precoEfetivo: number;
  precoAnuncio: number;
  faixa: string;
  avisoFaixa?: AvisoFaixa;
}

interface Intervalo {
  min: number;
  max: number;
}

export function entradaBase(parcial: Partial<EntradaResolvida> & Pick<EntradaResolvida, "marketplace">): EntradaResolvida {
  const configs = configsPadrao();
  return {
    origem: "efetivo",
    precoEfetivo: 0,
    precoAnuncio: 0,
    descontoLoja: 0,
    descontoPlataforma: 0,
    custoUnitario: 0,
    quantidade: 1,
    embalagemKit: 0,
    impostoAliquota: 9,
    impostoBase: "venda",
    valorNota: null,
    impostosExtras: [],
    despesas: [],
    ...configs,
    ...parcial,
  };
}

function calcularBruto(entrada: EntradaResolvida): Bruto & { avisoFaixa?: AvisoFaixa } {
  const bloqueios: string[] = [];
  const avisos: string[] = [];
  const linhas: Linha[] = [];

  if (!Number.isInteger(entrada.quantidade) || entrada.quantidade < 1) {
    bloqueios.push("A quantidade do kit precisa ser um número inteiro a partir de 1.");
  }
  if (entrada.custoUnitario < 0) bloqueios.push("O custo unitário não pode ser negativo.");
  if (entrada.embalagemKit < 0) bloqueios.push("A embalagem do kit não pode ser negativa.");
  if (entrada.descontoLoja < 0 || entrada.descontoLoja > 100) {
    bloqueios.push("O desconto da loja precisa ficar entre 0% e 100%.");
  }
  if (entrada.descontoPlataforma < 0 || entrada.descontoPlataforma > 100) {
    bloqueios.push("O desconto da plataforma precisa ficar entre 0% e 100%.");
  }
  const aliquotaTotal = entrada.impostoAliquota + (entrada.impostosExtras ?? []).reduce((total, item) => total + item.aliquota, 0);
  if (entrada.impostoAliquota < 0 || (entrada.impostosExtras ?? []).some((item) => item.aliquota < 0) || aliquotaTotal >= 100) {
    bloqueios.push("A soma dos impostos precisa ser de 0% até menos de 100%.");
  }

  let precoEfetivo = entrada.precoEfetivo;
  let precoAnuncio = entrada.precoAnuncio;
  if (entrada.origem === "anuncio") {
    precoEfetivo = roundMoney(precoAnuncio * (1 - entrada.descontoLoja / 100));
  } else if (entrada.descontoLoja >= 100) {
    bloqueios.push("Um desconto de 100% ou mais não permite calcular um preço original para essa meta.");
    precoAnuncio = 0;
  } else {
    precoAnuncio = entrada.descontoLoja > 0 ? precoEfetivo / (1 - entrada.descontoLoja / 100) : precoEfetivo;
  }

  if (!(precoEfetivo >= 0)) bloqueios.push("O preço efetivo precisa ser zero ou positivo.");
  if (entrada.descontoPlataforma > 0) {
    avisos.push("Desconto da plataforma fora da comissão.");
  }

  const quantidade = Number.isInteger(entrada.quantidade) && entrada.quantidade > 0 ? entrada.quantidade : 0;
  const custoKit = entrada.custoUnitario * quantidade + Math.max(entrada.embalagemKit, 0);

  let faixa: string;
  let avisoFaixa: AvisoFaixa | undefined;
  let baseImposto: number | undefined;

  if (entrada.marketplace === "shopee") {
    const taxas = taxasShopee(entrada, precoEfetivo, avisos);
    linhas.push(...taxas.linhas);
    faixa = taxas.faixa;
    avisoFaixa = taxas.avisoFaixa;
  } else if (entrada.marketplace === "mercadolivre") {
    const taxas = taxasMl(entrada, precoEfetivo, bloqueios, avisos);
    linhas.push(...taxas.linhas);
    faixa = taxas.faixa;
  } else if (entrada.marketplace === "tiktok") {
    const taxas = taxasTikTok(entrada, precoEfetivo, avisos);
    linhas.push(...taxas.linhas);
    faixa = taxas.faixa;
    avisoFaixa = taxas.avisoFaixa;
  } else if (entrada.marketplace === "shein") {
    const taxas = taxasShein(entrada, precoEfetivo, bloqueios, avisos);
    linhas.push(...taxas.linhas);
    faixa = taxas.faixa;
  } else if (entrada.marketplace === "temu") {
    const taxas = taxasTemu(entrada, bloqueios, avisos);
    linhas.push(...taxas.linhas);
    faixa = taxas.faixa;
    baseImposto = taxas.baseImposto;
  } else {
    const taxas = taxasMagalu(entrada, precoEfetivo, bloqueios, avisos);
    linhas.push(...taxas.linhas);
    faixa = taxas.faixa;
  }

  let impostoBase = precoEfetivo;
  let obsImposto = "Sobre a venda.";
  if (entrada.impostoBase === "nota" && entrada.marketplace !== "temu") {
    if (entrada.valorNota == null || entrada.valorNota < 0) {
      bloqueios.push("Informe o valor da nota.");
    } else {
      impostoBase = entrada.valorNota;
      obsImposto = "Sobre a nota.";
    }
  } else if (baseImposto != null) {
    impostoBase = baseImposto;
    obsImposto = "Sobre a nota.";
  }
  linhas.push(
    linha(
      "imposto",
      `Imposto ${roundPercent(entrada.impostoAliquota)}%`,
      (impostoBase * entrada.impostoAliquota) / 100,
      "imposto",
      false,
      obsImposto,
    ),
  );
  for (const extra of entrada.impostosExtras ?? []) {
    linhas.push(
      linha(
        `imposto-${extra.id}`,
        `${extra.nome || "Imposto"} ${roundPercent(extra.aliquota)}%`,
        (impostoBase * extra.aliquota) / 100,
        "imposto",
        false,
        obsImposto,
      ),
    );
  }
  linhas.push(linha("custo", quantidade > 1 ? `Custo do kit (${quantidade} un.)` : "Custo do produto", custoKit, "produto", false));

  const plataforma = linhas.filter((item) => item.noRepasse && item.grupo !== "despesa").reduce((total, item) => total + item.valor, 0);
  const repasseBase = precoEfetivo - plataforma;

  for (const despesa of entrada.despesas) {
    if (!despesa.ativa) continue;
    if (despesa.valor < 0) {
      bloqueios.push(`A despesa "${despesa.nome}" não pode ser negativa.`);
      continue;
    }
    if (despesa.valor === 0) continue;
    let valor = despesa.valor;
    if (despesa.tipo === "percentual") {
      const base =
        despesa.base === "preco_anuncio"
          ? precoAnuncio
          : despesa.base === "custo"
            ? custoKit
            : despesa.base === "repasse"
              ? repasseBase
              : precoEfetivo;
      valor = (base * despesa.valor) / 100;
    }
    if (Math.abs(valor) < 0.005) continue;
    linhas.push(
      linha(
        despesa.id,
        despesa.nome || "Despesa",
        valor,
        "despesa",
        despesa.noRepasse,
        despesa.noRepasse ? "Entra no repasse" : "Pago por fora",
      ),
    );
  }

  return { bloqueios, avisos, linhas, precoEfetivo, precoAnuncio, faixa, avisoFaixa };
}

function fechar(bruto: Bruto): Cotacao {
  const motivos = [...new Set(bruto.bloqueios)];
  const precoCentavos = toCents(bruto.precoEfetivo);
  const linhas = bruto.linhas.map((item) => ({ ...item, valor: fromCents(toCents(item.valor)) }));
  const deducao = linhas.reduce((total, item) => total + toCents(item.valor), 0);
  const lucro = fromCents(precoCentavos - deducao);
  const soma = (grupo: Linha["grupo"], noRepasse?: boolean) =>
    fromCents(
      linhas
        .filter((item) => item.grupo === grupo && (noRepasse == null || item.noRepasse === noRepasse))
        .reduce((total, item) => total + toCents(item.valor), 0),
    );
  const taxasPlataforma = soma("plataforma");
  const logisticaPlataforma = soma("logistica", true);
  const logisticaVendedor = soma("logistica", false);
  const despesasRepasse = soma("despesa", true);
  const repasse = fromCents(precoCentavos - toCents(taxasPlataforma) - toCents(logisticaPlataforma) - toCents(despesasRepasse));
  const custoKit = soma("produto");
  const margem = precoCentavos > 0 ? roundPercent((lucro / bruto.precoEfetivo) * 100) : null;
  const retorno = custoKit > 0 ? roundPercent((lucro / custoKit) * 100) : null;

  return {
    ok: motivos.length === 0,
    motivos,
    avisos: [...new Set(bruto.avisos)],
    precoEfetivo: fromCents(precoCentavos),
    precoAnuncio: roundMoney(bruto.precoAnuncio),
    linhas,
    taxasPlataforma,
    logistica: fromCents(toCents(logisticaPlataforma) + toCents(logisticaVendedor)),
    imposto: soma("imposto"),
    custoKit,
    outrasDespesas: soma("despesa"),
    repasse,
    lucro,
    margem,
    retorno,
    faixa: bruto.faixa,
    avisoFaixa: bruto.avisoFaixa,
  };
}

export function cotar(entrada: EntradaResolvida): Cotacao {
  return fechar(calcularBruto(entrada));
}

function lucroInterno(entrada: EntradaResolvida, preco: number): number {
  const bruto = calcularBruto({ ...entrada, origem: "efetivo", precoEfetivo: preco, precoAnuncio: preco });
  return bruto.precoEfetivo - bruto.linhas.reduce((total, item) => total + item.valor, 0);
}

function intervalos(entrada: EntradaResolvida): Intervalo[] {
  if (entrada.marketplace === "shopee" && entrada.shopee.tarifaManual == null && entrada.shopee.comissaoManual == null) {
    return [
      { min: 0, max: 8.99 },
      { min: 9, max: 79.99 },
      { min: 80, max: 99.99 },
      { min: 100, max: 199.99 },
      { min: 200, max: PRECO_MAXIMO },
    ];
  }
  if (entrada.marketplace === "tiktok" && entrada.tiktok.comissaoManual == null && entrada.tiktok.tarifaManual == null) {
    const faixas = [
      { min: 0, max: 49.99 },
      { min: 50, max: entrada.tiktok.programaEnvio ? 833.33 : PRECO_MAXIMO },
    ];
    if (entrada.tiktok.programaEnvio) faixas.push({ min: 833.34, max: PRECO_MAXIMO });
    return faixas;
  }
  if (entrada.marketplace === "mercadolivre") {
    const ml = entrada.ml;
    const usaTabela =
      (ml.logistica === "envios" || ml.logistica === "full" || ml.logistica === "coleta" || ml.logistica === "agencia") &&
      colunaPeso(pesoCobrado(ml)) != null;
    if (usaTabela) {
      const coluna = colunaPeso(pesoCobrado(ml)) as 0 | 1 | 2;
      const t0 = ML_TABELA[0].valores[coluna];
      const cap = roundMoney(t0 * 2);
      return [
        { min: 0, max: roundMoney(cap - 0.01) },
        { min: cap, max: 18.99 },
        { min: 19, max: 48.99 },
        { min: 49, max: 78.99 },
        { min: 79, max: 99.99 },
        { min: 100, max: 119.99 },
        { min: 120, max: 149.99 },
        { min: 150, max: 199.99 },
        { min: 200, max: PRECO_MAXIMO },
      ];
    }
  }
  return [{ min: 0, max: PRECO_MAXIMO }];
}

function atende(cotacao: Cotacao, meta: Meta): boolean {
  if (!cotacao.ok) return false;
  if (meta.tipo === "lucro") return cotacao.lucro >= meta.valor - 0.001;
  if (meta.tipo === "margem") return cotacao.margem != null && cotacao.margem >= meta.valor - 0.0001;
  return cotacao.retorno != null && cotacao.retorno >= meta.valor - 0.0001;
}

function menorPreco(entrada: EntradaResolvida, meta: Meta): number | null {
  let escolhido: number | null = null;
  for (const intervalo of intervalos(entrada)) {
    const inicio = toCents(intervalo.min);
    const fim = toCents(intervalo.max);
    if (fim < inicio) continue;
    const amostra = fromCents(inicio);
    const passo = fromCents(Math.min(fim, inicio + 1));
    const y1 = lucroInterno(entrada, amostra);
    const y2 = lucroInterno(entrada, passo === amostra ? amostra + 0.01 : passo);
    const delta = (passo === amostra ? amostra + 0.01 : passo) - amostra;
    const slope = (y2 - y1) / delta;
    const cotarCentavos = (centavos: number) =>
      cotar({ ...entrada, origem: "efetivo", precoEfetivo: fromCents(centavos), precoAnuncio: fromCents(centavos) });

    let candidato: number | null = null;
    if (slope <= 1e-6) {
      const noInicio = cotarCentavos(inicio);
      if (atende(noInicio, meta)) candidato = inicio;
    } else if (atende(cotarCentavos(fim), meta)) {
      if (atende(cotarCentavos(inicio), meta)) candidato = inicio;
      else {
        let baixo = inicio;
        let alto = fim;
        while (baixo + 1 < alto) {
          const meio = Math.floor((baixo + alto) / 2);
          if (atende(cotarCentavos(meio), meta)) alto = meio;
          else baixo = meio;
        }
        candidato = alto;
      }
    }
    if (candidato != null && (escolhido == null || candidato < escolhido)) escolhido = candidato;
  }
  return escolhido == null ? null : fromCents(escolhido);
}

function comDesconto(entrada: EntradaResolvida, efetivo: number, meta: Meta): Cotacao | null {
  if (entrada.descontoLoja <= 0) {
    const cotacao = cotar({ ...entrada, origem: "efetivo", precoEfetivo: efetivo, precoAnuncio: efetivo });
    return atende(cotacao, meta) ? cotacao : null;
  }
  if (entrada.descontoLoja >= 100) return null;
  let centavos = Math.floor((efetivo / (1 - entrada.descontoLoja / 100)) * 100 + 1e-8);
  for (let tentativa = 0; tentativa < 80; tentativa += 1) {
    const anuncio = fromCents(centavos);
    const cotacao = cotar({ ...entrada, origem: "anuncio", precoAnuncio: anuncio, precoEfetivo: anuncio });
    if (atende(cotacao, meta)) return cotacao;
    centavos += 1;
  }
  return null;
}

export function calcularPrecoIdeal(entrada: EntradaResolvida, meta: Meta): ResultadoIdeal {
  const sonda = cotar({ ...entrada, origem: "efetivo", precoEfetivo: 30, precoAnuncio: 30 });
  if (!sonda.ok) return { ok: false, motivos: sonda.motivos, precoOriginalMinimo: null };

  if (meta.tipo === "retorno" && entrada.custoUnitario * entrada.quantidade + entrada.embalagemKit <= 0) {
    return {
      ok: false,
      motivos: [
        "O retorno sobre o custo não pode ser calculado quando o custo do produto é zero. Use o lucro em reais ou a margem sobre a venda.",
      ],
      precoOriginalMinimo: null,
    };
  }
  if (meta.tipo === "margem" && meta.valor >= 100) {
    return {
      ok: false,
      motivos: ["A margem precisa ser menor que 100% do preço."],
      precoOriginalMinimo: null,
    };
  }
  if (entrada.descontoLoja >= 100 && meta.tipo === "lucro" && meta.valor > 0) {
    return {
      ok: false,
      motivos: ["Um desconto de 100% ou mais não permite calcular um preço original para essa meta."],
      precoOriginalMinimo: null,
    };
  }

  const base = { ...entrada, origem: "efetivo" as const };
  const efetivo = menorPreco(base, meta);
  const minimo = menorPreco(base, { tipo: "lucro", valor: 0 });
  const cotacaoMinimo = minimo == null ? undefined : (comDesconto(entrada, minimo, { tipo: "lucro", valor: 0 }) ?? undefined);

  if (efetivo == null) {
    return {
      ok: false,
      motivos: [
        "Não há preço até R$ 20.000 que alcance essa meta com as taxas e os custos informados. As porcentagens podem estar consumindo o preço inteiro.",
      ],
      precoMinimo: cotacaoMinimo,
      precoOriginalMinimo: cotacaoMinimo?.precoAnuncio ?? null,
    };
  }

  const cotacao = comDesconto(entrada, efetivo, meta);
  if (!cotacao) {
    return {
      ok: false,
      motivos: ["O desconto da loja impediu um preço de anúncio que sustente a meta depois do arredondamento."],
      precoMinimo: cotacaoMinimo,
      precoOriginalMinimo: cotacaoMinimo?.precoAnuncio ?? null,
    };
  }

  return {
    ok: true,
    motivos: [],
    cotacao,
    precoMinimo: cotacaoMinimo,
    precoOriginalMinimo: cotacaoMinimo?.precoAnuncio ?? null,
  };
}

export function rotuloMeta(meta: Meta): string {
  if (meta.tipo === "lucro") return `lucro de R$ ${meta.valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
  if (meta.tipo === "margem") return `margem de ${meta.valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}% sobre a venda`;
  return `retorno de ${meta.valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}% sobre o custo`;
}

export type StatusResultado = "prejuizo" | "equilibrio" | "abaixo" | "atingida" | "lucro";

export function statusDoResultado(lucro: number, meta: Meta | null, cotacao: Cotacao): { status: StatusResultado; texto: string } {
  if (lucro < -0.001) return { status: "prejuizo", texto: "Prejuízo" };
  if (Math.abs(lucro) <= 0.001) return { status: "equilibrio", texto: "Equilíbrio" };
  if (!meta) return { status: "lucro", texto: "Lucro" };
  if (atende(cotacao, meta)) return { status: "atingida", texto: "Meta atingida" };
  return { status: "abaixo", texto: "Abaixo da meta" };
}
