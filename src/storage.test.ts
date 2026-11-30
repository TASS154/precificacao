import { beforeEach, describe, expect, it, vi } from "vitest";
import { formularioPadrao, preferenciasPadrao } from "./domain/defaults";
import { carregarBanco, formularioCompleto, persistirBanco, preferenciasCompletas } from "./storage";

const CHAVE = "precificar.v1";

function localStorageFalso() {
  const dados = new Map<string, string>();
  return {
    getItem: (k: string) => dados.get(k) ?? null,
    setItem: (k: string, v: string) => void dados.set(k, String(v)),
    removeItem: (k: string) => void dados.delete(k),
    clear: () => dados.clear(),
  };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", localStorageFalso());
});

describe("carregarBanco", () => {
  it("sem nada salvo, começa com o padrão", () => {
    const banco = carregarBanco();
    expect(banco.produtos).toEqual([]);
    expect(banco.formulario).toEqual(formularioPadrao());
  });

  it("JSON corrompido não derruba o app", () => {
    localStorage.setItem(CHAVE, "{isto não é json");
    expect(carregarBanco().produtos).toEqual([]);
  });

  it("dados antigos sem campos novos são completados", () => {
    const antigo = {
      produtos: [{ id: "p", nome: "Velho" }],
      formulario: { marketplace: "shopee", custoUnitario: "10" },
      preferencias: { impostoNome: "Simples", presetsImposto: [{ id: "a", nome: "A", aliquota: 6 }] },
    };
    localStorage.setItem(CHAVE, JSON.stringify(antigo));
    const banco = carregarBanco();
    expect(banco.produtos).toHaveLength(1);
    expect(banco.simulacoes).toEqual([]);
    expect(banco.formulario.custoUnitario).toBe("10");
    expect(banco.formulario.despesas).toEqual([]);
    expect(banco.formulario.impostosExtras).toEqual([]);
    expect(banco.formulario.configs.ml).toEqual(formularioPadrao().configs.ml);
    expect(banco.preferencias.presetsImposto[0]).toEqual({ id: "a", nome: "A", cnpj: "", aliquota: 6, base: "venda" });
    expect(banco.preferencias.tiposImposto).toEqual(preferenciasPadrao().tiposImposto);
  });

  it("listas que não são lista viram vazias", () => {
    localStorage.setItem(CHAVE, JSON.stringify({ produtos: "x", simulacoes: 3 }));
    const banco = carregarBanco();
    expect(banco.produtos).toEqual([]);
    expect(banco.simulacoes).toEqual([]);
  });
});

describe("completar dados", () => {
  it("tipos de imposto inválidos são descartados", () => {
    const pref = preferenciasCompletas({
      tiposImposto: [{ nome: " ok ", aliquota: 2 }, { nome: "", aliquota: 1 }, { nome: 3, aliquota: "x" } as never],
    });
    expect(pref.tiposImposto).toEqual([{ nome: "ok", aliquota: 2 }]);
  });

  it("base tributável desconhecida vira venda", () => {
    expect(formularioCompleto({ impostoBase: "outra" as never }).impostoBase).toBe("venda");
  });
});

describe("persistirBanco", () => {
  it("grava e devolve true", () => {
    expect(persistirBanco(carregarBanco())).toBe(true);
    expect(localStorage.getItem(CHAVE)).toContain("formulario");
  });

  it("cota cheia ou modo privado: devolve false em vez de quebrar", () => {
    vi.stubGlobal("localStorage", {
      ...localStorageFalso(),
      setItem: () => {
        throw new DOMException("cheio", "QuotaExceededError");
      },
    });
    expect(persistirBanco(carregarBanco())).toBe(false);
  });
});
