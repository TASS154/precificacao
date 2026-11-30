import { describe, expect, it } from "vitest";
import { assinatura, diferenca, emLotes } from "./sincronia";

const item = (id: string, nome = id) => ({ id, dados: { id, nome, valores: [1, 2] } });
const confirmados = (...itens: { id: string; dados: unknown }[]) => new Map(itens.map((i) => [i.id, assinatura(i.dados)]));

describe("assinatura", () => {
  it("é igual para o mesmo dado com chaves em outra ordem", () => {
    expect(assinatura({ a: 1, b: { c: 2, d: [1, { e: 3, f: 4 }] } })).toBe(assinatura({ b: { d: [1, { f: 4, e: 3 }], c: 2 }, a: 1 }));
  });

  it("muda quando o conteúdo muda, inclusive a ordem de uma lista", () => {
    expect(assinatura({ a: 1 })).not.toBe(assinatura({ a: 2 }));
    expect(assinatura([1, 2])).not.toBe(assinatura([2, 1]));
  });
});

describe("diferenca", () => {
  it("cria: item novo vai para gravar", () => {
    const d = diferenca(confirmados(item("a")), [item("a"), item("b")]);
    expect(d.gravar.map((i) => i.id)).toEqual(["b"]);
    expect(d.apagar).toEqual([]);
  });

  it("altera: só o item alterado vai para gravar", () => {
    const d = diferenca(confirmados(item("a"), item("b")), [item("a", "novo nome"), item("b")]);
    expect(d.gravar.map((i) => i.id)).toEqual(["a"]);
    expect(d.apagar).toEqual([]);
  });

  it("remove: item que sumiu vai para apagar", () => {
    const d = diferenca(confirmados(item("a"), item("b")), [item("a")]);
    expect(d.gravar).toEqual([]);
    expect(d.apagar).toEqual(["b"]);
  });

  it("nada mudou: nada a fazer", () => {
    const d = diferenca(confirmados(item("a"), item("b")), [item("b"), item("a")]);
    expect(d).toEqual({ gravar: [], apagar: [] });
  });

  it("item mantido (fora do limite) não é apagado nem gravado", () => {
    const d = diferenca(confirmados(item("a"), item("ruim")), [item("a")], ["ruim"]);
    expect(d).toEqual({ gravar: [], apagar: [] });
  });

  it("primeira sincronização grava tudo", () => {
    expect(diferenca(new Map(), [item("a"), item("b")]).gravar).toHaveLength(2);
  });

  it("mais de 400 itens viram vários lotes de no máximo 400", () => {
    const muitos = Array.from({ length: 1001 }, (_, i) => item(`p${i}`));
    const d = diferenca(new Map(), muitos);
    const lotes = emLotes(d.gravar);
    expect(lotes.map((l) => l.length)).toEqual([400, 400, 201]);
    expect(lotes.flat()).toHaveLength(1001);
  });
});
