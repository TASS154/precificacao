import { describe, expect, it } from "vitest";
import { formularioPadrao, preferenciasPadrao } from "./defaults";
import { LIMITES, resumoDaCotacao, resumoValido } from "./limites";
import { problemaDaSimulacao, problemaDasPreferencias, problemaDoFormulario, problemaDoProduto } from "./validacao";

function linhas(n: number) {
  return Array.from({ length: n }, (_, i) => ({ id: `l${i}`, descricao: `Item ${i}`, valor: 1 }));
}

function produto(extra: Record<string, unknown> = {}) {
  return {
    id: "p1",
    nome: "Caderno",
    modo: "ambos",
    materiais: linhas(1),
    aquisicao: 10,
    outros: [],
    perda: 5,
    embalagem: 1,
    custoUnitario: 12,
    ...extra,
  };
}

function despesas(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    id: `d${i}`,
    nome: "Ads",
    tipo: "percentual",
    base: "preco_efetivo",
    valor: 1,
    ativa: true,
    noRepasse: false,
  }));
}

function extrasTexto(n: number) {
  return Array.from({ length: n }, (_, i) => ({ id: `e${i}`, nome: "ICMS", aliquota: "1" }));
}

const resumo = { precoEfetivo: 50, precoAnuncio: 50, lucro: 10, margem: 20, retorno: 50, repasse: 40 };

function simulacao(formulario: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) {
  return {
    id: "s1",
    nome: "Caderno — Shopee",
    calculadora: "ideal",
    marketplace: "shopee",
    formulario: { ...formularioPadrao(), ...formulario },
    resumo,
    ...extra,
  };
}

describe("limites de produto", () => {
  it("aceita o produto mínimo e o pior caso", () => {
    expect(problemaDoProduto(produto())).toBeNull();
    const extras = Array.from({ length: LIMITES.impostosExtras }, (_, i) => ({ id: `x${i}`, nome: "ISS", aliquota: 1 }));
    expect(
      problemaDoProduto(produto({ materiais: linhas(20), outros: linhas(20), impostosExtras: extras, nome: "a".repeat(160) })),
    ).toBeNull();
  });

  it("recusa o item 21 de materiais e de outros", () => {
    expect(problemaDoProduto(produto({ materiais: linhas(21) }))).toContain("materiais");
    expect(problemaDoProduto(produto({ outros: linhas(21) }))).toContain("outros");
  });

  it("recusa 11 impostos extras, nome longo, perda 100 e alíquota 100", () => {
    const extras = Array.from({ length: 11 }, (_, i) => ({ id: `x${i}`, nome: "ISS", aliquota: 1 }));
    expect(problemaDoProduto(produto({ impostosExtras: extras }))).not.toBeNull();
    expect(problemaDoProduto(produto({ nome: "a".repeat(161) }))).not.toBeNull();
    expect(problemaDoProduto(produto({ perda: 100 }))).not.toBeNull();
    expect(problemaDoProduto(produto({ impostoAliquota: 100 }))).not.toBeNull();
  });

  it("recusa descrição de linha acima de 160 e valor não finito", () => {
    expect(problemaDoProduto(produto({ materiais: [{ id: "a", descricao: "x".repeat(161), valor: 1 }] }))).not.toBeNull();
    expect(problemaDoProduto(produto({ custoUnitario: null }))).not.toBeNull();
    expect(problemaDoProduto(produto({ aquisicao: 2_000_000_000 }))).not.toBeNull();
  });
});

describe("limites de simulação", () => {
  it("aceita o pior caso de despesas e impostos extras", () => {
    expect(problemaDaSimulacao(simulacao({ despesas: despesas(20), impostosExtras: extrasTexto(10) }))).toBeNull();
  });

  it("recusa a despesa 21, o imposto extra 11 e nome de despesa acima de 80", () => {
    expect(problemaDaSimulacao(simulacao({ despesas: despesas(21) }))).toContain("despesas");
    expect(problemaDaSimulacao(simulacao({ impostosExtras: extrasTexto(11) }))).toContain("impostos extras");
    expect(problemaDaSimulacao(simulacao({ despesas: [{ ...despesas(1)[0], nome: "x".repeat(81) }] }))).not.toBeNull();
  });

  it("recusa texto de valor acima do limite", () => {
    expect(problemaDaSimulacao(simulacao({ quantidade: "1".repeat(21) }))).toContain("quantidade");
    expect(problemaDaSimulacao(simulacao({ precoAnuncio: "1".repeat(41) }))).toContain("precoAnuncio");
    expect(problemaDaSimulacao(simulacao({ precoAnuncio: "1".repeat(40) }))).toBeNull();
  });

  it("recusa resumo com null onde as regras pedem número", () => {
    expect(problemaDaSimulacao(simulacao({}, { resumo: { ...resumo, precoEfetivo: null } }))).not.toBeNull();
    expect(problemaDaSimulacao(simulacao({}, { resumo: { ...resumo, margem: null, retorno: null } }))).toBeNull();
  });
});

describe("resumo da cotação", () => {
  it("margem e retorno não finitos viram null", () => {
    const r = resumoDaCotacao({ ...resumo, margem: Number.NaN, retorno: Number.POSITIVE_INFINITY });
    expect(r.margem).toBeNull();
    expect(r.retorno).toBeNull();
    expect(resumoValido({ ...r })).toBe(true);
  });

  it("preço ou lucro NaN/infinito bloqueia", () => {
    expect(resumoValido({ ...resumoDaCotacao({ ...resumo, lucro: Number.NaN }) })).toBe(false);
    expect(resumoValido({ ...resumoDaCotacao({ ...resumo, precoEfetivo: Number.POSITIVE_INFINITY }) })).toBe(false);
  });
});

describe("estado do catálogo", () => {
  it("formulário leve só confere o tamanho das listas", () => {
    expect(problemaDoFormulario({ ...formularioPadrao(), despesas: despesas(20) }, false)).toBeNull();
    expect(problemaDoFormulario({ ...formularioPadrao(), despesas: despesas(21) }, false)).not.toBeNull();
  });

  it("preferências entre 1 e 15 empresas e até 30 tipos", () => {
    const base = preferenciasPadrao();
    const preset = base.presetsImposto[0];
    const presets = (n: number) => Array.from({ length: n }, (_, i) => ({ ...preset, id: `p${i}` }));
    const tipos = (n: number) => Array.from({ length: n }, (_, i) => ({ nome: `T${i}`, aliquota: 1 }));
    expect(problemaDasPreferencias({ ...base, presetsImposto: presets(15), tiposImposto: tipos(30) })).toBeNull();
    expect(problemaDasPreferencias({ ...base, presetsImposto: presets(16) })).not.toBeNull();
    expect(problemaDasPreferencias({ ...base, presetsImposto: [] })).not.toBeNull();
    expect(problemaDasPreferencias({ ...base, tiposImposto: tipos(31) })).not.toBeNull();
    const ruins = presets(15);
    ruins[14] = { ...ruins[14], aliquota: 100 };
    expect(problemaDasPreferencias({ ...base, presetsImposto: ruins })).toContain("empresa salva");
    expect(problemaDasPreferencias({ ...base, tiposImposto: [{ nome: "X", aliquota: 120 }] })).toContain("tipo de imposto");
  });
});
