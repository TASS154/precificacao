// Lista de materiais: o preço de cada material mora num lugar só. As linhas
// de custo dos produtos apontam para o material (materialId) e guardam a
// quantidade; o valor da linha é sempre preço × quantidade.
import { calcularCustoUnitario } from "./cost";
import type { ItemCusto, Material, Produto } from "./types";

/** Quatro casas: material por metro ou grama tem quantidades pequenas. */
export function valorDaLinha(preco: number, quantidade: number): number {
  return Math.round((preco * quantidade + Number.EPSILON) * 10_000) / 10_000;
}

/** Recalcula as linhas ligadas a um material. Linhas soltas e materiais apagados ficam como estão. */
export function atualizarLinhas(itens: ItemCusto[], materiais: Material[]): ItemCusto[] {
  const porId = new Map(materiais.map((material) => [material.id, material]));
  return itens.map((item) => {
    const material = item.materialId ? porId.get(item.materialId) : undefined;
    if (!material || item.quantidade == null) return item;
    const valor = valorDaLinha(material.preco, item.quantidade);
    return valor === item.valor ? item : { ...item, valor };
  });
}

export interface ProdutosAtualizados {
  produtos: Produto[];
  /** Nomes dos produtos cujo custo mudou. */
  alterados: string[];
  /** Ids dos mesmos produtos. */
  ids: string[];
}

/** Aplica os preços atuais da lista a todos os produtos e recalcula o custo de quem mudou. */
export function atualizarProdutos(produtos: Produto[], materiais: Material[], agora = new Date()): ProdutosAtualizados {
  const alterados: string[] = [];
  const ids: string[] = [];
  const saida = produtos.map((produto) => {
    const materiaisNovos = atualizarLinhas(produto.materiais, materiais);
    const outrosNovos = atualizarLinhas(produto.outros, materiais);
    if (materiaisNovos.every((item, i) => item === produto.materiais[i]) && outrosNovos.every((item, i) => item === produto.outros[i])) {
      return produto;
    }
    const custo = calcularCustoUnitario({ ...produto, materiais: materiaisNovos, outros: outrosNovos });
    alterados.push(produto.nome);
    ids.push(produto.id);
    return {
      ...produto,
      materiais: materiaisNovos,
      outros: outrosNovos,
      custoUnitario: custo.ok ? custo.unitario : produto.custoUnitario,
      atualizadoEm: agora.toISOString(),
    };
  });
  return { produtos: saida, alterados, ids };
}

/** Quantos produtos usam o material (nos materiais ou nos outros custos). */
export function produtosQueUsam(produtos: Produto[], materialId: string): number {
  return produtos.filter((produto) => [...produto.materiais, ...produto.outros].some((item) => item.materialId === materialId)).length;
}

/** Linhas que usavam o material apagado passam a ser linhas soltas, com o último valor. */
export function soltarMaterial(produtos: Produto[], materialId: string): Produto[] {
  const solta = (item: ItemCusto): ItemCusto => {
    if (item.materialId !== materialId) return item;
    const { materialId: _id, quantidade: _quantidade, ...resto } = item;
    return resto;
  };
  return produtos.map((produto) =>
    produtosQueUsam([produto], materialId)
      ? { ...produto, materiais: produto.materiais.map(solta), outros: produto.outros.map(solta) }
      : produto,
  );
}

export function textoUnidade(material: Pick<Material, "unidade">): string {
  return material.unidade.trim() || "un";
}
