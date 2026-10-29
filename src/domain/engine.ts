import { configsPadrao } from "./defaults";
import { fromCents, roundMoney, roundPercent, toCents } from "./money";
import type {
  AvisoFaixa,
  Cotacao,
  EntradaResolvida,
  Linha,
  Meta,
  MlConfig,
  ResultadoIdeal,
} from "./types";

const PRECO_MAXIMO = 20000;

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

function pesoCobrado(ml: MlConfig): number {
  const volumetrico =
    ml.comprimento > 0 && ml.largura > 0 && ml.altura > 0 ? (ml.comprimento * ml.largura * ml.altura) / 6 : 0;
  return Math.max(ml.pesoGramas, volumetrico);
}

function colunaPeso(gramas: number): 0 | 1 | 2 | null {
  if (gramas <= 0) return null;
  if (gramas <= 300) return 0;
  if (gramas <= 500) return 1;
  if (gramas <= 1000) return 2;
  return null;
}

const ML_TABELA: { maxCent: number; valores: [number, number, number] }[] = [
  { maxCent: 1899, valores: [5.65, 5.95, 6.05] },
  { maxCent: 4899, valores: [6.85, 6.95, 7.15] },
  { maxCent: 7899, valores: [8.15, 8.25, 8.45] },
  { maxCent: 9999, valores: [12.95, 13.85, 14.45] },
  { maxCent: 11999, valores: [14.95, 16.15, 16.85] },
  { maxCent: 14999, valores: [16.95, 18.15, 19.05] },
  { maxCent: 19999, valores: [19.05, 20.45, 21.35] },
  { maxCent: Number.POSITIVE_INFINITY, valores: [21.65, 23.25, 24.45] },
];

function freteTabela(preco: number, coluna: 0 | 1 | 2): { valor: number; limitado: boolean; tabela: number } {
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

function linha(
  id: string,
  rotulo: string,
  valor: number,
  grupo: Linha["grupo"],
  noRepasse: boolean,
  observacao?: string,
): Linha {
  return { id, rotulo, valor, grupo, noRepasse, observacao };
}

function freteInformado(
  valor: number | null,
  confirmado: boolean,
  bloqueios: string[],
  avisos: string[],
  mensagem: string,
): number | null {
  if (valor == null) {
    if (!confirmado) {
      bloqueios.push(mensagem);
      return null;
    }
    avisos.push("Frete confirmado como zero nesta simulação.");
    return 0;
  }
  if (valor < 0) {
    bloqueios.push("O frete não pode ser negativo.");
    return null;
  }
  return valor;
}

function taxasShopee(
  entrada: EntradaResolvida,
  preco: number,
  avisos: string[],
): { linhas: Linha[]; faixa: string; avisoFaixa?: AvisoFaixa } {
  const centavos = toCents(preco);
  let nome = "R$ 200,00 ou mais";
  let comissao = 0.14;
  let tarifa = 26;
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
    comissao = 0.2;
    tarifa = 0.5;
    tarifaPercentual = true;
    limite = null;
    anterior = null;
    avisos.push("A tarifa abaixo de R$ 9,00 é uma exceção. Confira no painel da Shopee.");
  } else if (centavos <= 7999) {
    nome = "R$ 9,00 a R$ 79,99";
    comissao = 0.2;
    tarifa = 4.5;
    limite = 9;
    anterior = { taxa: "20% + 50% do preço", comissao: 0.2, tarifa: 0.5, percentual: true };
  } else if (centavos <= 9999) {
    nome = "R$ 80,00 a R$ 99,99";
    comissao = 0.14;
    tarifa = 16;
    limite = 80;
    anterior = { taxa: "20% + R$ 4,50", comissao: 0.2, tarifa: 4.5, percentual: false };
  } else if (centavos <= 19999) {
    nome = "R$ 100,00 a R$ 199,99";
    comissao = 0.14;
    tarifa = 20;
    limite = 100;
    anterior = { taxa: "14% + R$ 16,00", comissao: 0.14, tarifa: 16, percentual: false };
  }

  const manual = entrada.shopee.comissaoManual != null || entrada.shopee.tarifaManual != null;
  if (entrada.shopee.comissaoManual != null) comissao = entrada.shopee.comissaoManual / 100;
  if (entrada.shopee.tarifaManual != null) {
    tarifa = entrada.shopee.tarifaManual;
    tarifaPercentual = false;
  }
  if (manual) avisos.push("Taxa da Shopee alterada manualmente.");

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
    linhas.push(linha("campanha", "Campanha de destaque 3,5%", preco * 0.035, "plataforma", true));
    avisos.push("Campanha de destaque incluída: 3,5% sobre o preço efetivo.");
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

function taxasMl(entrada: EntradaResolvida, preco: number, bloqueios: string[], avisos: string[]): { linhas: Linha[]; faixa: string } {
  const ml = entrada.ml;
  const linhas: Linha[] = [];
  const comissao = ml.comissao / 100;
  linhas.push(linha("comissao", `Comissão ${roundPercent(ml.comissao)}%`, preco * comissao, "plataforma", true));
  if (ml.comissaoManual) avisos.push("Comissão do Mercado Livre alterada manualmente.");
  if (ml.reputacao === "outra") {
    avisos.push("A tabela de Envios é referência para reputação verde, sem reputação ou MercadoLíder.");
  }

  const peso = pesoCobrado(ml);
  const modoTabela = ml.logistica === "envios" || ml.logistica === "coleta" || ml.logistica === "agencia" || ml.logistica === "full";
  if (ml.logistica === "coleta" || ml.logistica === "agencia" || ml.logistica === "full") {
    avisos.push("Coleta, Agência e Full usam a tabela de Envios como referência. Confira no simulador da conta.");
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
        linha(
          "envio",
          frete.limitado ? "Envio limitado à metade do preço" : "Envio pela tabela",
          frete.valor,
          "logistica",
          true,
        ),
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

function taxasTikTok(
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
    linhas.push(
      linha(
        "programa",
        limitado ? "Programa de envio no teto de R$ 50,00" : "Programa de envio 6%",
        valor,
        "logistica",
        true,
      ),
    );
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

function taxasShein(entrada: EntradaResolvida, preco: number, bloqueios: string[], avisos: string[]): { linhas: Linha[]; faixa: string } {
  let comissao = entrada.shein.categoria === "vestuario" ? 0.2 : 0.18;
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

function taxasTemu(entrada: EntradaResolvida, bloqueios: string[], avisos: string[]): { linhas: Linha[]; faixa: string; baseImposto?: number } {
  const linhas: Linha[] = [];
  if (entrada.temu.envioElegivel) {
    avisos.push("Envio considerado sem cobrança para pedido elegível ao Temu Intelligent Shipping.");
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
    bloqueios.push("Informe o valor da nota fiscal. Na Temu ele pode ser diferente do preço-base.");
  }
  if (entrada.temu.precoExibido != null) {
    avisos.push(`Preço exibido ao consumidor guardado à parte: R$ ${entrada.temu.precoExibido.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.`);
  }
  return {
    linhas,
    faixa: "Comissão 0%",
    baseImposto: !entrada.temu.notaIgualPreco && entrada.temu.valorNota != null ? entrada.temu.valorNota : undefined,
  };
}

function taxasMagalu(entrada: EntradaResolvida, preco: number, bloqueios: string[], avisos: string[]): { linhas: Linha[]; faixa: string } {
  const linhas: Linha[] = [];
  if (entrada.magalu.comissao == null) {
    bloqueios.push("Informe a comissão contratada do Magalu. Ela não entra como zero automaticamente.");
  } else if (entrada.magalu.comissao < 0) {
    bloqueios.push("A comissão do Magalu não pode ser negativa.");
  } else {
    linhas.push(
      linha("comissao", `Comissão contratada ${roundPercent(entrada.magalu.comissao)}%`, preco * (entrada.magalu.comissao / 100), "plataforma", true),
    );
  }
  if (entrada.magalu.custoFixo == null) {
    bloqueios.push("Informe o custo fixo por pedido do Magalu. O valor público não foi localizado.");
  } else if (entrada.magalu.custoFixo < 0) {
    bloqueios.push("O custo fixo do Magalu não pode ser negativo.");
  } else {
    linhas.push(linha("fixo", "Custo fixo por pedido", entrada.magalu.custoFixo, "plataforma", true));
  }
  if (entrada.magalu.promocaoNovo) {
    avisos.push("Promoção de novo cadastro: vale por 3 meses ou até R$ 100 mil em vendas.");
  } else if (entrada.magalu.comissao === 18) {
    avisos.push("Os 18% do Magalu são referência de notícia. Confirme a comissão no contrato.");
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
    avisos.push("O desconto da plataforma fica fora da comissão e do preço efetivo.");
  }

  const quantidade = Number.isInteger(entrada.quantidade) && entrada.quantidade > 0 ? entrada.quantidade : 0;
  const custoKit = entrada.custoUnitario * quantidade + Math.max(entrada.embalagemKit, 0);

  let faixa = "";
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
  let obsImposto = "Sobre o preço efetivo, não sobre o repasse";
  if (entrada.impostoBase === "nota" && entrada.marketplace !== "temu") {
    if (entrada.valorNota == null || entrada.valorNota < 0) {
      bloqueios.push("Informe o valor da nota fiscal. A base tributável deste imposto é a nota.");
    } else {
      impostoBase = entrada.valorNota;
      obsImposto = "Sobre o valor da nota, não sobre o repasse";
    }
  } else if (baseImposto != null) {
    impostoBase = baseImposto;
    obsImposto = "Sobre o valor da nota, não sobre o repasse";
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
  linhas.push(
    linha(
      "custo",
      quantidade > 1 ? `Custo do kit (${quantidade} un.)` : "Custo do produto",
      custoKit,
      "produto",
      false,
    ),
  );

  const plataforma = linhas.filter((item) => item.noRepasse && item.grupo !== "despesa").reduce((total, item) => total + item.valor, 0);
  const repasseBase = precoEfetivo - plataforma;

  for (const despesa of entrada.despesas) {
    if (!despesa.ativa) continue;
    if (despesa.valor < 0) {
      bloqueios.push(`A despesa "${despesa.nome}" não pode ser negativa.`);
      continue;
    }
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
      motivos: ["O retorno sobre o custo não pode ser calculado quando o custo do produto é zero. Use o lucro em reais ou a margem sobre a venda."],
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
  const cotacaoMinimo = minimo == null ? undefined : comDesconto(entrada, minimo, { tipo: "lucro", valor: 0 }) ?? undefined;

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
