import { describe, expect, it } from "vitest";
import { atualizarLinhas, atualizarProdutos, produtosQueUsam, soltarMaterial, valorDaLinha } from "./materiais";
import type { Material, Produto } from "./types";

const fita: Material = { id: "m1", nome: "Fita", unidade: "m", preco: 2 };

function produto(parcial: Partial<Produto> = {}): Produto {
  return {
    id: "p1",
    nome: "Caderno",
    modo: "fabricacao",
    materiais: [
      { id: "l1", descricao: "Fita", valor: 1, materialId: "m1", quantidade: 0.5 },
      { id: "l2", descricao: "Papel", valor: 3 },
    ],
    aquisicao: 0,
    outros: [],
    perda: 0,
    embalagem: 1,
    custoUnitario: 5,
    atualizadoEm: "2026-01-01T00:00:00.000Z",
    ...parcial,
  };
}

describe("materiais", () => {
  it("valor da linha é preço × quantidade, com quatro casas", () => {
    expect(valorDaLinha(2, 0.5)).toBe(1);
    expect(valorDaLinha(0.07, 0.0013)).toBe(0.0001);
  });

  it("atualiza só as linhas ligadas ao material", () => {
    const linhas = atualizarLinhas(produto().materiais, [{ ...fita, preco: 4 }]);
    expect(linhas[0].valor).toBe(2);
    expect(linhas[1].valor).toBe(3);
  });

  it("recalcula o custo do produto e marca quem mudou", () => {
    const agora = new Date("2026-12-02T10:00:00Z");
    const resultado = atualizarProdutos(
      [produto(), produto({ id: "p2", nome: "Outro", materiais: [{ id: "x", descricao: "Solto", valor: 9 }] })],
      [{ ...fita, preco: 4 }],
      agora,
    );
    expect(resultado.alterados).toEqual(["Caderno"]);
    expect(resultado.produtos[0].custoUnitario).toBe(6);
    expect(resultado.produtos[0].atualizadoEm).toBe(agora.toISOString());
    expect(resultado.produtos[1].custoUnitario).toBe(5);
  });

  it("não mexe em nada quando o preço é o mesmo", () => {
    const resultado = atualizarProdutos([produto()], [fita]);
    expect(resultado.alterados).toEqual([]);
  });

  it("conta os produtos que usam e solta as linhas ao apagar o material", () => {
    expect(produtosQueUsam([produto(), produto({ id: "p2", materiais: [] })], "m1")).toBe(1);
    const soltos = soltarMaterial([produto()], "m1");
    expect(soltos[0].materiais[0]).toEqual({ id: "l1", descricao: "Fita", valor: 1 });
  });
});
