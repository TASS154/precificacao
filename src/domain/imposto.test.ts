import { describe, expect, it } from "vitest";
import { formularioPadrao, preferenciasPadrao } from "./defaults";
import {
  aliquotaDoTipo,
  aplicarImpostoNoProduto,
  cnpjCompleto,
  digitosCnpj,
  excluirTipoImposto,
  extrasNumericos,
  formularioDoProduto,
  impostoDiverge,
  incluirPreset,
  incluirTipoImposto,
  listaTiposImposto,
  mascaraCnpj,
  preferenciaDoImposto,
  textoAliquota,
  tipoDeImposto,
  TIPOS_IMPOSTO,
} from "./imposto";
import { LIMITES } from "./limites";
import { parseNumero } from "./money";
import type { PresetImposto, Produto } from "./types";

const produto: Produto = {
  id: "p1",
  nome: "Caderno",
  modo: "revenda",
  materiais: [],
  aquisicao: 10,
  outros: [],
  perda: 0,
  embalagem: 0,
  custoUnitario: 10,
  atualizadoEm: "2026-11-01T00:00:00.000Z",
};

const preset = (id: string, nome: string, aliquota = 6): PresetImposto => ({ id, nome, cnpj: "", aliquota, base: "venda" });

describe("tipos de imposto", () => {
  it("tipo padrão tem alíquota sugerida e é reconhecido sem diferenciar maiúsculas", () => {
    const simples = TIPOS_IMPOSTO[0];
    expect(aliquotaDoTipo(simples.nome.toUpperCase())).toBe(simples.aliquota);
    expect(tipoDeImposto(` ${simples.nome} `)).toBe(simples.nome);
  });

  it("tipo criado pelo usuário entra na lista sem duplicar os padrões", () => {
    const salvos = incluirTipoImposto([], { nome: "Taxa municipal", aliquota: 2 });
    expect(tipoDeImposto("taxa municipal", salvos)).toBe("taxa municipal");
    expect(aliquotaDoTipo("Taxa municipal", salvos)).toBe(2);
    expect(listaTiposImposto(salvos).filter((t) => t.nome === "Taxa municipal")).toHaveLength(1);
    expect(incluirTipoImposto([], { nome: TIPOS_IMPOSTO[0].nome, aliquota: 99 })).toEqual([]);
  });

  it("atualiza a alíquota de um tipo já salvo e remove pelo nome", () => {
    let salvos = incluirTipoImposto([], { nome: "Taxa", aliquota: 2 });
    salvos = incluirTipoImposto(salvos, { nome: "taxa", aliquota: 3 });
    expect(salvos).toEqual([{ nome: "taxa", aliquota: 3 }]);
    expect(excluirTipoImposto(salvos, " TAXA ")).toEqual([]);
  });

  it("nome desconhecido ou vazio vira 'outro'", () => {
    expect(tipoDeImposto("")).toBe("outro");
    expect(tipoDeImposto("Inexistente")).toBe("outro");
    expect(aliquotaDoTipo("Inexistente")).toBeNull();
  });

  it("lista de tipos para no limite das regras", () => {
    let salvos: { nome: string; aliquota: number }[] = [];
    for (let i = 0; i < LIMITES.tipos + 5; i++) salvos = incluirTipoImposto(salvos, { nome: `T${i}`, aliquota: 1 });
    expect(salvos).toHaveLength(LIMITES.tipos);
  });
});

describe("presets (empresas salvas)", () => {
  it("inclui, substitui pelo mesmo nome mantendo o id e para no limite", () => {
    let lista = incluirPreset([], preset("a", "Empresa A"));
    lista = incluirPreset(lista, preset("b", "empresa a", 8));
    expect(lista).toEqual([{ ...preset("a", "empresa a", 8) }]);
    for (let i = 0; i < LIMITES.presets + 3; i++) lista = incluirPreset(lista, preset(`x${i}`, `E${i}`));
    expect(lista).toHaveLength(LIMITES.presets);
  });

  it("preferenciaDoImposto vira o padrão e registra o tipo", () => {
    const pref = preferenciaDoImposto(preferenciasPadrao(), preset("z", "Minha empresa", 7.5));
    expect(pref.impostoNome).toBe("Minha empresa");
    expect(pref.impostoAliquota).toBe("7,5");
    expect(pref.presetsImposto[0].id).toBe("z");
    expect(pref.tiposImposto.some((t) => t.nome === "Minha empresa")).toBe(true);
  });
});

describe("CNPJ e textos", () => {
  it("guarda só dígitos, completa com 14 e mascara", () => {
    expect(digitosCnpj("12.345.678/0001-90 extra 99")).toBe("12345678000190");
    expect(cnpjCompleto("12.345.678/0001-90")).toBe(true);
    expect(cnpjCompleto("123")).toBe(false);
    expect(mascaraCnpj("12345678000190")).toBe("12.345.678/0001-90");
    expect(textoAliquota(9.25)).toBe("9,25");
  });
});

describe("aplicação no produto", () => {
  it("extras numéricos recusam alíquota inválida", () => {
    expect(extrasNumericos([{ id: "1", nome: " ISS ", aliquota: "5" }], parseNumero)).toEqual([{ id: "1", nome: "ISS", aliquota: 5 }]);
    expect(extrasNumericos([{ id: "1", nome: "ISS", aliquota: "100" }], parseNumero)).toBeNull();
    expect(extrasNumericos([{ id: "1", nome: "ISS", aliquota: "abc" }], parseNumero)).toBeNull();
  });

  it("aplica o imposto no produto e o formulário recebe de volta", () => {
    const comImposto = aplicarImpostoNoProduto(produto, {
      presetId: "emp",
      nome: " Simples Nacional ",
      cnpj: "12.345.678/0001-90",
      aliquota: 6.5,
      base: "nota",
      valorNota: 30,
      extras: [{ id: "x", nome: "ISS", aliquota: 2 }],
    });
    expect(comImposto).toMatchObject({
      impostoPresetId: "emp",
      impostoNome: "Simples Nacional",
      impostoCnpj: "12345678000190",
      impostoAliquota: 6.5,
      impostoBase: "nota",
      valorNota: 30,
    });
    const form = formularioDoProduto(formularioPadrao(), comImposto);
    expect(form).toMatchObject({
      produtoId: "p1",
      nomeProduto: "Caderno",
      impostoAliquota: "6,5",
      impostoBase: "nota",
      valorNota: "30,00",
      impostosExtras: [{ id: "x", nome: "ISS", aliquota: "2" }],
    });
    expect(impostoDiverge(form, comImposto)).toBe(false);
    expect(impostoDiverge({ ...form, impostoAliquota: "9" }, comImposto)).toBe(true);
  });

  it("produto sem imposto só troca nome e id no formulário", () => {
    const antes = formularioPadrao();
    const form = formularioDoProduto(antes, produto);
    expect(form.impostoAliquota).toBe(antes.impostoAliquota);
    expect(form.produtoId).toBe("p1");
  });
});
