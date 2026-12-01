import { describe, expect, it } from "vitest";
import { formularioPadrao, preferenciasPadrao } from "../domain/defaults";
import type { BancoLocal, Produto, SimulacaoSalva } from "../domain/types";
import * as acoes from "./acoesBanco";

const produto = (id: string, extra: Partial<Produto> = {}): Produto => ({
  id,
  nome: `Produto ${id}`,
  modo: "revenda",
  materiais: [],
  aquisicao: 10,
  outros: [],
  perda: 0,
  embalagem: 0,
  custoUnitario: 10,
  atualizadoEm: "2026-11-01T00:00:00.000Z",
  ...extra,
});

const simulacao = (id: string): SimulacaoSalva => ({
  id,
  nome: `Sim ${id}`,
  criadaEm: "2026-11-01T00:00:00.000Z",
  calculadora: "ideal",
  marketplace: "shopee",
  formulario: formularioPadrao(),
  resumo: { precoEfetivo: 1, precoAnuncio: 1, lucro: 1, margem: null, retorno: null, repasse: 1 },
});

const banco = (parcial: Partial<BancoLocal> = {}): BancoLocal => ({
  produtos: [],
  simulacoes: [],
  preferencias: preferenciasPadrao(),
  formulario: formularioPadrao(),
  ...parcial,
});

describe("produtos", () => {
  it("usarProduto leva custo e imposto para o formulário", () => {
    const b = acoes.usarProduto(banco(), produto("p", { custoUnitario: 1500, impostoAliquota: 6, impostoNome: "Simples Nacional" }));
    expect(b.formulario).toMatchObject({ produtoId: "p", custoOrigem: 1500, custoUnitario: "1.500,00", impostoAliquota: "6" });
  });

  it("salvarProduto sem imposto leva o imposto do formulário; com imposto mantém o dele", () => {
    const b = banco({ formulario: { ...formularioPadrao(), impostoNome: "ISS", impostoAliquota: "5" } });
    expect(acoes.salvarProduto(b, produto("a")).produtos[0]).toMatchObject({ impostoNome: "ISS", impostoAliquota: 5 });
    expect(acoes.salvarProduto(b, produto("a", { impostoAliquota: 9 })).produtos[0].impostoAliquota).toBe(9);
  });

  it("salvarProduto substitui pelo id em vez de duplicar", () => {
    const b = acoes.salvarProduto(banco({ produtos: [produto("a"), produto("b")] }), produto("a", { nome: "Novo" }));
    expect(b.produtos.map((p) => p.nome)).toEqual(["Novo", "Produto b"]);
  });

  it("remover e desfazer devolve o produto na mesma posição e reata o formulário", () => {
    const inicial = banco({
      produtos: [produto("a"), produto("b"), produto("c")],
      formulario: { ...formularioPadrao(), produtoId: "b", custoOrigem: 10 },
    });
    const { banco: sem, removido } = acoes.removerProduto(inicial, "b");
    expect(sem.produtos.map((p) => p.id)).toEqual(["a", "c"]);
    expect(sem.formulario.produtoId).toBeNull();
    const volta = acoes.restaurarProduto(sem, removido!);
    expect(volta.produtos.map((p) => p.id)).toEqual(["a", "b", "c"]);
    expect(volta.formulario).toMatchObject({ produtoId: "b", custoOrigem: 10 });
    expect(acoes.restaurarProduto(volta, removido!).produtos).toHaveLength(3);
    expect(acoes.removerProduto(inicial, "x").removido).toBeNull();
  });

  it("guardarProduto registra os tipos do item, da empresa e dos extras", () => {
    const b = acoes.guardarProduto(banco(), produto("a"), {
      impostoItem: { nome: "Taxa A", aliquota: 1 },
      impostoEmpresa: { nome: "Taxa B", aliquota: 2 },
      extras: [
        { nome: "Taxa C", aliquota: 3 },
        { nome: "", aliquota: 4 },
      ],
    });
    expect(b.produtos.map((p) => p.id)).toEqual(["a"]);
    expect(b.preferencias.tiposImposto.map((t) => t.nome).sort()).toEqual(["Taxa A", "Taxa B", "Taxa C"]);
  });
});

describe("impostos", () => {
  it("presetDaEdicao recusa sem tipo ou com alíquota inválida e reaproveita o id pelo nome", () => {
    const pref = preferenciasPadrao();
    const base = {
      presetId: null,
      nome: "Minha",
      cnpj: "12.345.678/0001-90",
      aliquota: "7",
      base: "venda" as const,
      valorNota: "",
      extras: [],
    };
    expect(acoes.presetDaEdicao({ ...base, nome: " " }, pref)).toBeNull();
    expect(acoes.presetDaEdicao({ ...base, aliquota: "100" }, pref)).toBeNull();
    const primeiro = acoes.presetDaEdicao(base, pref, () => "novo")!;
    expect(primeiro.preset).toEqual({ id: "novo", nome: "Minha", cnpj: "12345678000190", aliquota: 7, base: "venda" });
    const segundo = acoes.presetDaEdicao({ ...base, nome: "minha", aliquota: "8" }, primeiro.preferencias, () => "outro")!;
    expect(segundo.preset.id).toBe("novo");
  });

  it("removerPreset nunca deixa a lista vazia e limpa a seleção do formulário", () => {
    const unico = preferenciasPadrao().presetsImposto[0];
    const b = acoes.removerPreset(banco({ formulario: { ...formularioPadrao(), impostoPresetId: unico.id } }), unico.id);
    expect(b.preferencias.presetsImposto).toHaveLength(1);
    expect(b.formulario.impostoPresetId).toBeNull();
  });

  it("usarPreset preenche o imposto do formulário", () => {
    const b = acoes.usarPreset(banco(), { id: "e", nome: "Empresa", cnpj: "1", aliquota: 5.5, base: "nota" });
    expect(b.formulario).toMatchObject({ impostoPresetId: "e", impostoNome: "Empresa", impostoAliquota: "5,5", impostoBase: "nota" });
  });

  it("registrar e remover tipo", () => {
    const b = acoes.registrarTipo(banco(), { nome: "Taxa", aliquota: 2 });
    expect(b.preferencias.tiposImposto.some((t) => t.nome === "Taxa")).toBe(true);
    expect(acoes.removerTipo(b, "taxa").preferencias.tiposImposto.some((t) => t.nome === "Taxa")).toBe(false);
  });
});

describe("simulações", () => {
  it("adicionar, duplicar, remover e desfazer", () => {
    let b = acoes.adicionarSimulacao(banco(), simulacao("s1"));
    b = acoes.duplicarSimulacao(b, b.simulacoes[0], "s2", new Date("2026-11-30T00:00:00.000Z"));
    expect(b.simulacoes.map((s) => [s.id, s.nome])).toEqual([
      ["s2", "Cópia de Sim s1"],
      ["s1", "Sim s1"],
    ]);
    expect(b.simulacoes[0].formulario).not.toBe(b.simulacoes[1].formulario);
    const { banco: sem, removida } = acoes.removerSimulacao(b, "s2");
    expect(sem.simulacoes.map((s) => s.id)).toEqual(["s1"]);
    expect(acoes.restaurarSimulacao(sem, removida!).simulacoes.map((s) => s.id)).toEqual(["s2", "s1"]);
  });
});

describe("kits", () => {
  const caderno = produto("c", {
    modo: "fabricacao",
    materiais: [{ id: "m", descricao: "capa", valor: 10 }],
    aquisicao: 0,
    embalagem: 1,
    custoUnitario: 11,
    kits: [{ id: "k3", quantidade: 3, embalagem: 2, perda: 0 }],
  });

  it("usarKit põe unidade sem embalagem, quantidade e embalagem do kit; usarProduto volta para 1", () => {
    const b = acoes.usarKit(banco({ produtos: [caderno] }), caderno, caderno.kits![0]);
    expect(b.formulario).toMatchObject({ produtoId: "c", custoUnitario: "10,00", quantidade: "3", embalagemKit: "2,00" });
    expect(b.formulario.nomeProduto).toBe("Produto c — kit 3");
    expect(acoes.kitNoFormulario(b, caderno)?.id).toBe("k3");
    const unidade = acoes.usarProduto(b, caderno);
    expect(unidade.formulario).toMatchObject({ custoUnitario: "11,00", quantidade: "1", embalagemKit: "" });
  });

  it("rascunho com kits ida e volta, e recusa kit repetido", async () => {
    const { produtoDoRascunho, rascunhoDoProduto } = await import("../ui/rascunho");
    const rascunho = rascunhoDoProduto(caderno);
    const volta = produtoDoRascunho(rascunho);
    expect(volta.ok && volta.produto.kits).toEqual(caderno.kits);
    const repetido = produtoDoRascunho({ ...rascunho, kits: [...rascunho.kits, { ...rascunho.kits[0], id: "outro" }] });
    expect(repetido.ok).toBe(false);
  });

  it("validação da nuvem aceita kits e recusa kit de 1 unidade", async () => {
    const { problemaDoProduto } = await import("../domain/validacao");
    const { produtoParaNuvem } = await import("../nuvemDados");
    expect(problemaDoProduto(produtoParaNuvem(caderno)!)).toBeNull();
    const ruim = produtoParaNuvem({ ...caderno, kits: [{ id: "k", quantidade: 1, embalagem: 0, perda: 0 }] })!;
    expect(problemaDoProduto(ruim)).toMatch(/kit/);
  });
});
