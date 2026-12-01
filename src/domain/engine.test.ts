import { describe, expect, it } from "vitest";
import { calcularCustoUnitario } from "./cost";
import { calcularPrecoIdeal, cotar, entradaBase } from "./engine";

function linha(id: string, cotacao: ReturnType<typeof cotar>) {
  return cotacao.linhas.find((item) => item.id === id)?.valor;
}

describe("parâmetros de 27/10/2026", () => {
  it("reproduz a venda de R$ 50 na Shopee", () => {
    const cotacao = cotar(entradaBase({ marketplace: "shopee", precoEfetivo: 50, precoAnuncio: 50 }));
    expect(cotacao.ok).toBe(true);
    expect(linha("comissao", cotacao)).toBe(10);
    expect(linha("tarifa", cotacao)).toBe(4.5);
    expect(cotacao.imposto).toBe(4.5);
    expect(cotacao.taxasPlataforma + cotacao.imposto).toBe(19);
    expect(cotacao.repasse).toBe(35.5);
    expect(cotacao.lucro).toBe(31);
  });

  it("cobra 50% de tarifa abaixo de R$ 9 na Shopee", () => {
    const cotacao = cotar(entradaBase({ marketplace: "shopee", precoEfetivo: 8, precoAnuncio: 8 }));
    expect(linha("comissao", cotacao)).toBe(1.6);
    expect(linha("tarifa", cotacao)).toBe(4);
    expect(cotacao.imposto).toBe(0.72);
    expect(cotacao.lucro).toBe(1.68);
  });

  it("avisa a troca de faixa da Shopee logo acima de R$ 80", () => {
    const cotacao = cotar(entradaBase({ marketplace: "shopee", precoEfetivo: 80, precoAnuncio: 80 }));
    expect(cotacao.avisoFaixa?.limite).toBe("R$ 80,00");
    expect(cotacao.avisoFaixa?.taxaAnterior).toBe("20% + R$ 4,50");
    expect(cotacao.avisoFaixa?.taxaNova).toContain("14%");
    expect(cotacao.avisoFaixa?.efeitoLucro).toBe(-6.7);
  });

  it("reproduz a venda de R$ 100 no TikTok com programa de envio", () => {
    const cotacao = cotar(entradaBase({ marketplace: "tiktok", precoEfetivo: 100, precoAnuncio: 100 }));
    expect(linha("comissao", cotacao)).toBe(6);
    expect(linha("tarifa", cotacao)).toBe(6);
    expect(linha("programa", cotacao)).toBe(6);
    expect(cotacao.imposto).toBe(9);
    expect(cotacao.taxasPlataforma + cotacao.logistica + cotacao.imposto).toBe(27);
    expect(cotacao.repasse).toBe(82);
    expect(cotacao.lucro).toBe(73);
  });

  it("trava o programa de envio do TikTok em R$ 50", () => {
    const cotacao = cotar(entradaBase({ marketplace: "tiktok", precoEfetivo: 1000, precoAnuncio: 1000 }));
    expect(linha("programa", cotacao)).toBe(50);
    expect(linha("comissao", cotacao)).toBe(60);
    expect(linha("tarifa", cotacao)).toBe(6);
  });

  it("limita o envio do Mercado Livre à metade do preço abaixo de R$ 19", () => {
    const cotacao = cotar(entradaBase({ marketplace: "mercadolivre", precoEfetivo: 10, precoAnuncio: 10 }));
    expect(linha("envio", cotacao)).toBe(5);
    expect(linha("comissao", cotacao)).toBe(1.15);
    expect(cotacao.imposto).toBe(0.9);
    expect(cotacao.repasse).toBe(3.85);
  });

  it("usa a faixa de envio de R$ 19 a R$ 48,99 no Mercado Livre", () => {
    const cotacao = cotar(entradaBase({ marketplace: "mercadolivre", precoEfetivo: 50, precoAnuncio: 50 }));
    expect(linha("envio", cotacao)).toBe(8.15);
  });

  it("cobra 18% na Shein para papelaria e deixa o frete separado do repasse", () => {
    const cotacao = cotar(
      entradaBase({
        marketplace: "shein",
        precoEfetivo: 100,
        precoAnuncio: 100,
        shein: { ...entradaBase({ marketplace: "shein" }).shein, frete: 7 },
      }),
    );
    expect(linha("comissao", cotacao)).toBe(18);
    expect(linha("frete", cotacao)).toBe(7);
    expect(cotacao.repasse).toBe(82);
    expect(cotacao.lucro).toBe(66);
  });

  it("calcula o imposto sobre a nota quando a base do produto é a nota", () => {
    const cotacao = cotar(
      entradaBase({
        marketplace: "shopee",
        precoEfetivo: 100,
        precoAnuncio: 100,
        impostoBase: "nota",
        valorNota: 80,
      }),
    );
    expect(cotacao.ok).toBe(true);
    expect(cotacao.imposto).toBe(7.2);
    expect(linha("comissao", cotacao)).toBe(14);
  });

  it("calcula a Temu com comissão zero e imposto sobre a nota", () => {
    const base = entradaBase({ marketplace: "temu", precoEfetivo: 100, precoAnuncio: 100 });
    const cotacao = cotar({
      ...base,
      temu: { ...base.temu, notaIgualPreco: false, valorNota: 80, precoExibido: 120 },
    });
    expect(cotacao.ok).toBe(true);
    expect(cotacao.imposto).toBe(7.2);
    expect(cotacao.repasse).toBe(100);
    expect(cotacao.lucro).toBe(92.8);
  });

  it("não transforma o custo fixo desconhecido do Magalu em zero", () => {
    const cotacao = cotar(
      entradaBase({
        marketplace: "magalu",
        precoEfetivo: 100,
        precoAnuncio: 100,
        magalu: { promocaoNovo: false, comissao: 18, custoFixo: null, frete: 0, freteZeroConfirmado: false },
      }),
    );
    expect(cotacao.ok).toBe(false);
    expect(cotacao.motivos.some((motivo) => motivo.includes("custo fixo"))).toBe(true);
  });

  it("separa comissão e custo fixo do Magalu", () => {
    const cotacao = cotar(
      entradaBase({
        marketplace: "magalu",
        precoEfetivo: 100,
        precoAnuncio: 100,
        magalu: { promocaoNovo: false, comissao: 18, custoFixo: 5, frete: 0, freteZeroConfirmado: false },
      }),
    );
    expect(cotacao.ok).toBe(true);
    expect(linha("comissao", cotacao)).toBe(18);
    expect(linha("fixo", cotacao)).toBe(5);
    expect(cotacao.repasse).toBe(77);
    expect(cotacao.lucro).toBe(68);
  });
});

describe("preço ideal, kits e metas", () => {
  it("encontra o preço da Shopee para R$ 2 de lucro e confirma nos centavos", () => {
    const resultado = calcularPrecoIdeal(entradaBase({ marketplace: "shopee", custoUnitario: 10 }), { tipo: "lucro", valor: 2 });
    expect(resultado.ok).toBe(true);
    expect(resultado.cotacao?.precoEfetivo).toBe(23.24);
    expect(resultado.cotacao?.lucro).toBeGreaterThanOrEqual(2);
    expect(resultado.cotacao?.retorno).toBe(20);
    const abaixo = cotar(entradaBase({ marketplace: "shopee", precoEfetivo: 23.23, precoAnuncio: 23.23, custoUnitario: 10 }));
    expect(abaixo.lucro).toBeLessThan(2);
  });

  it("sobe o preço de anúncio para a meta sobreviver ao desconto da loja", () => {
    const resultado = calcularPrecoIdeal(entradaBase({ marketplace: "shopee", custoUnitario: 10, descontoLoja: 10 }), {
      tipo: "lucro",
      valor: 2,
    });
    expect(resultado.ok).toBe(true);
    expect(resultado.cotacao?.precoAnuncio).toBe(25.82);
    expect(resultado.cotacao?.precoEfetivo).toBe(23.24);
    expect(resultado.cotacao?.lucro).toBeGreaterThanOrEqual(2);
  });

  it("recusa desconto de 100% na busca do preço original", () => {
    const resultado = calcularPrecoIdeal(entradaBase({ marketplace: "shopee", custoUnitario: 10, descontoLoja: 100 }), {
      tipo: "lucro",
      valor: 2,
    });
    expect(resultado.ok).toBe(false);
    expect(resultado.motivos[0]).toMatch(/100%/);
  });

  it("não calcula retorno sobre custo zero", () => {
    const resultado = calcularPrecoIdeal(entradaBase({ marketplace: "shopee", custoUnitario: 0 }), { tipo: "retorno", valor: 20 });
    expect(resultado.ok).toBe(false);
    expect(resultado.motivos[0]).toMatch(/custo/);
  });

  it("cobra uma tarifa só, mesmo com 20 peças no kit", () => {
    const cotacao = cotar(entradaBase({ marketplace: "shopee", precoEfetivo: 50, precoAnuncio: 50, custoUnitario: 1, quantidade: 20 }));
    expect(linha("tarifa", cotacao)).toBe(4.5);
    expect(cotacao.custoKit).toBe(20);
    expect(cotacao.lucro).toBe(11);
  });

  it("calcula o preço mínimo sem prejuízo", () => {
    const resultado = calcularPrecoIdeal(entradaBase({ marketplace: "shopee", custoUnitario: 10 }), { tipo: "lucro", valor: 2 });
    expect(resultado.precoMinimo?.lucro).toBeGreaterThanOrEqual(0);
    expect(resultado.precoMinimo?.precoEfetivo).toBeLessThan(resultado.cotacao?.precoEfetivo ?? 0);
  });

  it("encontra o preço no Mercado Livre respeitando a faixa de envio", () => {
    const resultado = calcularPrecoIdeal(entradaBase({ marketplace: "mercadolivre", custoUnitario: 10 }), { tipo: "lucro", valor: 2 });
    expect(resultado.ok).toBe(true);
    expect(resultado.cotacao?.precoEfetivo).toBe(23.71);
    expect(linha("envio", resultado.cotacao!)).toBe(6.85);
    expect(resultado.cotacao?.lucro).toBeGreaterThanOrEqual(2);
  });
});

describe("custo do produto", () => {
  it("aplica perda de 5% antes da embalagem", () => {
    const custo = calcularCustoUnitario({
      modo: "fabricacao",
      materiais: [{ id: "1", descricao: "Papel", valor: 10 }],
      aquisicao: 99,
      outros: [],
      perda: 5,
      embalagem: 1,
    });
    expect(custo.ok).toBe(true);
    expect(custo.ajustado).toBe(10.53);
    expect(custo.unitario).toBe(11.53);
  });

  it("não soma aquisição no modo fabricação", () => {
    const custo = calcularCustoUnitario({
      modo: "fabricacao",
      materiais: [{ id: "1", descricao: "Papel", valor: 4 }],
      aquisicao: 10,
      outros: [{ id: "2", descricao: "Mão de obra", valor: 1 }],
      perda: 0,
      embalagem: 0.5,
    });
    expect(custo.unitario).toBe(5.5);
  });

  it("recusa perda de 100%", () => {
    const custo = calcularCustoUnitario({
      modo: "revenda",
      materiais: [],
      aquisicao: 10,
      outros: [],
      perda: 100,
      embalagem: 0,
    });
    expect(custo.ok).toBe(false);
  });
});

describe("comissão da loja sobre o repasse", () => {
  const comissao = {
    id: "loja",
    nome: "Comissão da loja",
    tipo: "percentual" as const,
    base: "repasse" as const,
    valor: 10,
    ativa: true,
    noRepasse: false,
  };

  it("Shopee R$ 50: 10% de (50 − 20% − R$ 4,50), antes do imposto e do custo", () => {
    const cotacao = cotar(entradaBase({ marketplace: "shopee", precoEfetivo: 50, precoAnuncio: 50, despesas: [comissao] }));
    // valor de saque = 50 − 10 − 4,50 = 35,50 → comissão 3,55
    expect(linha("loja", cotacao)).toBe(3.55);
    expect(cotacao.repasse).toBe(35.5);
    expect(cotacao.lucro).toBe(31 - 3.55);
  });

  it("TikTok R$ 100: 10% do repasse de R$ 82", () => {
    const cotacao = cotar(entradaBase({ marketplace: "tiktok", precoEfetivo: 100, precoAnuncio: 100, despesas: [comissao] }));
    expect(linha("loja", cotacao)).toBe(8.2);
  });

  it("preço ideal cobre a comissão e ainda entrega o lucro pedido", () => {
    const entrada = entradaBase({ marketplace: "shopee", despesas: [comissao] });
    const resultado = calcularPrecoIdeal(entrada, { tipo: "lucro", valor: 20 });
    expect(resultado.cotacao?.lucro).toBeGreaterThanOrEqual(20);
    expect(resultado.cotacao?.lucro).toBeLessThan(20.05);
  });
});

describe("custo de kit", () => {
  const base = { modo: "fabricacao" as const, materiais: [{ id: "a", descricao: "capa", valor: 10 }], aquisicao: 0, outros: [] };

  it("soma as unidades sem a embalagem unitária e com a embalagem do kit", async () => {
    const { custoDoKit } = await import("./cost");
    expect(custoDoKit(base, { quantidade: 3, embalagem: 2, perda: 0 })).toEqual({
      ok: true,
      quantidade: 3,
      unitario: 10,
      embalagem: 2,
      total: 32,
    });
  });

  it("aplica a perda do kit e recusa kit de 1 unidade", async () => {
    const { custoDoKit } = await import("./cost");
    const comPerda = custoDoKit(base, { quantidade: 5, embalagem: 0, perda: 20 });
    expect(comPerda.ok && comPerda.total).toBe(62.5);
    expect(custoDoKit(base, { quantidade: 1, embalagem: 0, perda: 0 }).ok).toBe(false);
  });
});
