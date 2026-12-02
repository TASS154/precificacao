import { cnpjCompleto } from "../domain/imposto";
import { parseNumero, roundMoney, roundPercent } from "../domain/money";
import { taxa, type TaxasPersonalizadas } from "../domain/taxas";
import type { Cotacao, EntradaResolvida, Formulario, Meta } from "../domain/types";

export interface Resolvido {
  motivos: string[];
  entrada?: EntradaResolvida;
  meta: Meta | null;
}

function numeroOpcional(texto: string): number {
  return parseNumero(texto) ?? 0;
}

export function resolver(form: Formulario, modo: "ideal" | "lucro", taxas?: TaxasPersonalizadas): Resolvido {
  const motivos: string[] = [];
  const custo = parseNumero(form.custoUnitario);
  if (custo == null) motivos.push("Informe o custo.");
  const quantidade = parseNumero(form.quantidade);
  if (quantidade == null || !Number.isInteger(quantidade) || quantidade < 1) {
    motivos.push("A quantidade do kit precisa ser um número inteiro a partir de 1.");
  }
  const imposto = parseNumero(form.impostoAliquota);
  if (imposto == null) motivos.push("Informe a alíquota do imposto.");
  if (!cnpjCompleto(form.impostoCnpj)) motivos.push("O CNPJ precisa ter 14 dígitos.");
  const impostosExtras = (form.impostosExtras ?? []).flatMap((item) => {
    const aliquota = parseNumero(item.aliquota);
    if (aliquota == null) {
      motivos.push(`Informe a alíquota de ${item.nome || "o imposto adicional"}.`);
      return [];
    }
    return [{ id: item.id, nome: item.nome, aliquota }];
  });

  let precoAnuncio = 0;
  if (modo === "lucro") {
    const preco = parseNumero(form.precoAnuncio);
    if (preco == null) motivos.push("Informe o preço do anúncio.");
    else precoAnuncio = preco;
  }

  const meta = lerMeta(form);
  if (modo === "ideal" && !meta) {
    motivos.push("Preencha o lucro, a margem ou o retorno. O último campo editado é a meta.");
  }

  if (motivos.length || custo == null || quantidade == null || imposto == null) {
    return { motivos, meta };
  }
  if (imposto + impostosExtras.reduce((total, item) => total + item.aliquota, 0) >= 100) {
    return { motivos: ["A soma dos impostos precisa ficar abaixo de 100%."], meta };
  }
  if (form.impostoBase === "nota" && form.marketplace !== "temu" && parseNumero(form.valorNota) == null) {
    return { motivos: ["Informe o valor da nota."], meta };
  }

  const ml = form.configs.ml.comissaoManual
    ? form.configs.ml
    : { ...form.configs.ml, comissao: taxa(taxas, form.configs.ml.anuncio === "premium" ? "ml.premium" : "ml.classico") };
  const entrada: EntradaResolvida = {
    ...form.configs,
    ml,
    taxas,
    marketplace: form.marketplace,
    origem: modo === "lucro" ? "anuncio" : "efetivo",
    precoEfetivo: precoAnuncio,
    precoAnuncio,
    descontoLoja: numeroOpcional(form.descontoLoja),
    descontoPlataforma: numeroOpcional(form.descontoPlataforma),
    custoUnitario: custo,
    quantidade,
    embalagemKit: numeroOpcional(form.embalagemKit),
    impostoAliquota: imposto,
    impostoBase: form.impostoBase,
    valorNota: form.impostoBase === "nota" && form.marketplace !== "temu" ? parseNumero(form.valorNota) : null,
    impostosExtras,
    despesas: form.despesas.filter((item) => item.ativa),
  };
  return { motivos: [], entrada, meta: modo === "ideal" ? meta : meta };
}

function lerMeta(form: Formulario): Meta | null {
  const texto = form.referencia === "lucro" ? form.metaLucro : form.referencia === "margem" ? form.metaMargem : form.metaRetorno;
  const valor = parseNumero(texto);
  if (valor == null) return null;
  return { tipo: form.referencia, valor };
}

export function textoNumero(valor: number): string {
  return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function sincronizarMetas(form: Formulario, cotacao: Cotacao, modo: "ideal" | "lucro"): Formulario {
  if (modo === "lucro" && !lerMeta(form)) return form;
  const equivalentes = equivalentesDaMeta(form, cotacao, modo);
  return {
    ...form,
    metaLucro: form.referencia === "lucro" ? form.metaLucro : campo(equivalentes.lucro),
    metaMargem: form.referencia === "margem" ? form.metaMargem : campo(equivalentes.margem),
    metaRetorno: form.referencia === "retorno" ? form.metaRetorno : campo(equivalentes.retorno),
  };
}

function campo(valor: number | null): string {
  return valor == null ? "" : textoNumero(valor);
}

function equivalentesDaMeta(
  form: Formulario,
  cotacao: Cotacao,
  modo: "ideal" | "lucro",
): { lucro: number | null; margem: number | null; retorno: number | null } {
  if (modo === "ideal") {
    return { lucro: cotacao.lucro, margem: cotacao.margem, retorno: cotacao.retorno };
  }
  const meta = lerMeta(form);
  if (!meta) return { lucro: null, margem: null, retorno: null };
  const preco = cotacao.precoEfetivo;
  const custo = cotacao.custoKit;
  if (meta.tipo === "lucro") {
    return {
      lucro: meta.valor,
      margem: preco > 0 ? roundPercent((meta.valor / preco) * 100) : null,
      retorno: custo > 0 ? roundPercent((meta.valor / custo) * 100) : null,
    };
  }
  if (meta.tipo === "margem") {
    const lucro = roundMoney((meta.valor / 100) * preco);
    return {
      lucro,
      margem: meta.valor,
      retorno: custo > 0 ? roundPercent((lucro / custo) * 100) : null,
    };
  }
  const lucro = roundMoney((meta.valor / 100) * custo);
  return {
    lucro,
    margem: preco > 0 ? roundPercent((lucro / preco) * 100) : null,
    retorno: meta.valor,
  };
}
