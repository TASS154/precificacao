import { describe, expect, it } from "vitest";
import { cotar } from "./engine";
import { taxa, taxasCompletas, problemaDasTaxas } from "./taxas";
import { configsPadrao } from "./defaults";
import type { EntradaResolvida } from "./types";

function entrada(marketplace: EntradaResolvida["marketplace"], preco: number, taxas?: Record<string, number>): EntradaResolvida {
  return {
    ...configsPadrao(),
    marketplace,
    origem: "anuncio",
    precoEfetivo: preco,
    precoAnuncio: preco,
    descontoLoja: 0,
    descontoPlataforma: 0,
    custoUnitario: 10,
    quantidade: 1,
    embalagemKit: 0,
    impostoAliquota: 0,
    impostoBase: "venda",
    valorNota: null,
    impostosExtras: [],
    despesas: [],
    taxas,
  };
}

describe("taxas ajustáveis", () => {
  it("usa o padrão quando não há ajuste", () => {
    expect(taxa(undefined, "shopee.f1.comissao")).toBe(20);
    expect(taxa({ "shopee.f1.comissao": 22 }, "shopee.f1.comissao")).toBe(22);
  });

  it("descarta chaves desconhecidas, valores inválidos e ajustes iguais ao padrão", () => {
    expect(
      taxasCompletas({ "shopee.f1.comissao": 20, "shopee.f2.comissao": 15, inventada: 3, "ml.classico": -1, "ml.premium": 120 }),
    ).toEqual({
      "shopee.f2.comissao": 15,
    });
    expect(taxasCompletas(null)).toEqual({});
  });

  it("recusa dados inválidos para a nuvem", () => {
    expect(problemaDasTaxas({ "shopee.f1.comissao": 22 })).toBeNull();
    expect(problemaDasTaxas({ inventada: 1 })).toMatch(/desconhecida/);
    expect(problemaDasTaxas({ "ml.classico": "7" })).toMatch(/inválido/);
  });

  it("a Shopee usa a comissão ajustada (R$ 50: 20% + R$ 4,50 → 22% + R$ 4,50)", () => {
    const padrao = cotar(entrada("shopee", 50));
    const ajustada = cotar(entrada("shopee", 50, { "shopee.f1.comissao": 22 }));
    expect(padrao.taxasPlataforma).toBeCloseTo(14.5, 2);
    expect(ajustada.taxasPlataforma).toBeCloseTo(15.5, 2);
    expect(ajustada.avisos.join(" ")).toMatch(/ajustadas por você/);
  });

  it("o TikTok usa o teto e o percentual do programa de envio ajustados", () => {
    const base = cotar(entrada("tiktok", 1000));
    const ajustada = cotar(entrada("tiktok", 1000, { "tiktok.teto": 30 }));
    expect(base.logistica).toBeCloseTo(50, 2);
    expect(ajustada.logistica).toBeCloseTo(30, 2);
  });

  it("a Shein usa a comissão da categoria ajustada", () => {
    const ajustada = cotar(entrada("shein", 100, { "shein.papelaria": 25 }));
    expect(ajustada.linhas.find((item) => item.id === "comissao")?.valor).toBeCloseTo(25, 2);
  });
});
