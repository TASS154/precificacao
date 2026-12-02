// Ações sobre as configurações do usuário: taxas dos marketplaces e lista de
// materiais. Funções puras: recebem o banco e devolvem o novo.
import { atualizarProdutos, soltarMaterial } from "../domain/materiais";
import { CAMPOS_TAXAS, taxasCompletas } from "../domain/taxas";
import type { BancoLocal, MarketplaceId, Material } from "../domain/types";
import { kitNoFormulario, usarKit, usarProduto } from "./acoesBanco";

/** Muda uma taxa; `null` volta ao padrão. */
export function definirTaxa(banco: BancoLocal, chave: string, valor: number | null): BancoLocal {
  const proximas = { ...banco.preferencias.taxas };
  if (valor == null) delete proximas[chave];
  else proximas[chave] = valor;
  return { ...banco, preferencias: { ...banco.preferencias, taxas: taxasCompletas(proximas) } };
}

/** Volta todas as taxas de um marketplace ao padrão. */
export function restaurarTaxas(banco: BancoLocal, marketplace: MarketplaceId): BancoLocal {
  const dele = new Set(CAMPOS_TAXAS.filter((item) => item.marketplace === marketplace).map((item) => item.chave));
  const proximas = Object.fromEntries(Object.entries(banco.preferencias.taxas).filter(([chave]) => !dele.has(chave)));
  return { ...banco, preferencias: { ...banco.preferencias, taxas: proximas } };
}

export interface ResultadoMaterial {
  banco: BancoLocal;
  /** Nomes dos produtos que tiveram o custo recalculado. */
  alterados: string[];
}

/**
 * Cria ou edita um material. Se o preço mudou, todos os produtos que usam o
 * material têm a linha e o custo recalculados; se um deles está na calculadora,
 * a calculadora recebe o custo novo.
 */
export function salvarMaterial(banco: BancoLocal, material: Material, agora = new Date()): ResultadoMaterial {
  const materiais = banco.preferencias.materiais;
  const existe = materiais.some((item) => item.id === material.id);
  const proximos = existe ? materiais.map((item) => (item.id === material.id ? material : item)) : [...materiais, material];
  let proximo: BancoLocal = { ...banco, preferencias: { ...banco.preferencias, materiais: proximos } };

  const atualizados = atualizarProdutos(banco.produtos, proximos, agora);
  if (!atualizados.alterados.length) return { banco: proximo, alterados: [] };

  const produtoAnterior = banco.produtos.find((item) => item.id === banco.formulario.produtoId) ?? null;
  const kitAnterior = kitNoFormulario(banco, produtoAnterior);
  proximo = { ...proximo, produtos: atualizados.produtos };
  const produtoAgora = atualizados.produtos.find((item) => item.id === banco.formulario.produtoId);
  if (produtoAgora && atualizados.ids.includes(produtoAgora.id)) {
    const kit = kitAnterior ? produtoAgora.kits?.find((item) => item.quantidade === kitAnterior.quantidade) : undefined;
    proximo = kit ? usarKit(proximo, produtoAgora, kit) : usarProduto(proximo, produtoAgora);
  }
  return { banco: proximo, alterados: atualizados.alterados };
}

/** Apaga o material; as linhas dos produtos ficam como linhas soltas, com o último valor. */
export function removerMaterial(banco: BancoLocal, id: string): BancoLocal {
  return {
    ...banco,
    produtos: soltarMaterial(banco.produtos, id),
    preferencias: { ...banco.preferencias, materiais: banco.preferencias.materiais.filter((item) => item.id !== id) },
  };
}
