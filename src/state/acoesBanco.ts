// Ações nomeadas sobre o banco (produtos, simulações, impostos e formulário).
// Funções puras: recebem o banco atual e devolvem o próximo. O App só decide
// quando chamar cada uma (setBanco((atual) => acao(atual, ...))); assim as
// regras de negócio ficam testáveis sem a interface (acoesBanco.test.ts).

import { preferenciasPadrao } from "../domain/defaults";
import {
  aplicarImpostoNoProduto,
  digitosCnpj,
  excluirPreset,
  excluirTipoImposto,
  extrasNumericos,
  formularioDoProduto,
  impostoDaEdicao,
  incluirTipoImposto,
  preferenciaDoImposto,
  textoAliquota,
  type ImpostoEdicao,
} from "../domain/imposto";
import { custoDoKit } from "../domain/cost";
import { LIMITES } from "../domain/limites";
import { parseNumero } from "../domain/money";
import type { BancoLocal, KitProduto, Preferencias, PresetImposto, Produto, SimulacaoSalva, TipoImpostoSalvo } from "../domain/types";
import { textoNumero } from "../ui/resolve";

function substituirOuIncluir(produtos: Produto[], produto: Produto): Produto[] {
  return produtos.some((item) => item.id === produto.id)
    ? produtos.map((item) => (item.id === produto.id ? produto : item))
    : [produto, ...produtos];
}

/** Coloca o produto (custo e imposto salvos nele) no formulário da calculadora. */
export function usarProduto(banco: BancoLocal, produto: Produto): BancoLocal {
  // Vindo de um kit, volta para a unidade; senão mantém o kit que a pessoa digitou.
  const anterior = banco.produtos.find((item) => item.id === banco.formulario.produtoId) ?? null;
  const saiDeKit = kitNoFormulario(banco, anterior) != null;
  return {
    ...banco,
    formulario: {
      ...formularioDoProduto(banco.formulario, produto),
      custoOrigem: produto.custoUnitario,
      custoUnitario: textoNumero(produto.custoUnitario),
      ...(saiDeKit ? { quantidade: "1", embalagemKit: "" } : {}),
    },
  };
}

/**
 * Coloca um kit do produto no formulário: custo de cada unidade do kit,
 * quantidade e embalagem do kit. O "produto atual" continua sendo o mesmo.
 */
export function usarKit(banco: BancoLocal, produto: Produto, kit: KitProduto): BancoLocal {
  const custo = custoDoKit(produto, kit);
  if (!custo.ok) return usarProduto(banco, produto);
  return {
    ...banco,
    formulario: {
      ...formularioDoProduto(banco.formulario, produto),
      nomeProduto: `${produto.nome} — kit ${custo.quantidade}`.slice(0, LIMITES.nomeProduto),
      custoOrigem: custo.unitario,
      custoUnitario: textoNumero(custo.unitario),
      quantidade: String(custo.quantidade),
      embalagemKit: textoNumero(custo.embalagem),
    },
  };
}

/** Kit do produto que o formulário está usando agora, se houver. */
export function kitNoFormulario(banco: Pick<BancoLocal, "formulario">, produto: Produto | null): KitProduto | null {
  if (!produto?.kits?.length) return null;
  const quantidade = parseNumero(banco.formulario.quantidade);
  return produto.kits.find((kit) => kit.quantidade === quantidade) ?? null;
}

/** Empresa (preset) montada a partir da edição; null se faltar tipo ou alíquota válida. */
export function presetDaEdicao(imposto: ImpostoEdicao, preferencias: Preferencias, novoId: () => string = () => crypto.randomUUID()) {
  const aliquota = parseNumero(imposto.aliquota);
  if (!imposto.nome.trim() || aliquota == null || aliquota < 0 || aliquota >= 100) return null;
  const nome = imposto.nome.trim().toLocaleLowerCase("pt-BR");
  const existente = preferencias.presetsImposto.find(
    (item) => item.id === imposto.presetId || item.nome.trim().toLocaleLowerCase("pt-BR") === nome,
  );
  const preset: PresetImposto = {
    id: existente?.id ?? imposto.presetId ?? novoId(),
    nome: imposto.nome.trim(),
    cnpj: digitosCnpj(imposto.cnpj),
    aliquota,
    base: imposto.base,
  };
  return { preset, preferencias: preferenciaDoImposto(preferencias, preset) };
}

/** Salva a empresa na lista e a seleciona no formulário. */
export function salvarPresetNaLista(banco: BancoLocal, preset: PresetImposto): BancoLocal {
  return {
    ...banco,
    preferencias: preferenciaDoImposto(banco.preferencias, preset),
    formulario: { ...banco.formulario, impostoPresetId: preset.id },
  };
}

/** Salva o produto; se ele ainda não tem imposto, leva o imposto do formulário. */
export function salvarProduto(banco: BancoLocal, produto: Produto): BancoLocal {
  const edicao = impostoDaEdicao(banco.formulario);
  const aliquota = parseNumero(edicao.aliquota);
  const extras = extrasNumericos(edicao.extras, parseNumero);
  const completo =
    produto.impostoAliquota != null || !edicao.nome.trim() || aliquota == null || extras == null
      ? produto
      : aplicarImpostoNoProduto(produto, {
          presetId: edicao.presetId,
          nome: edicao.nome,
          cnpj: edicao.cnpj,
          aliquota,
          base: edicao.base,
          valorNota: edicao.base === "nota" ? parseNumero(edicao.valorNota) : null,
          extras,
        });
  return { ...banco, produtos: substituirOuIncluir(banco.produtos, completo) };
}

export function produtoSimples(id: string, nome: string, custo: number, agora = new Date()): Produto {
  return {
    id,
    nome,
    modo: "revenda",
    materiais: [],
    aquisicao: custo,
    outros: [],
    perda: 0,
    embalagem: 0,
    custoUnitario: custo,
    atualizadoEm: agora.toISOString(),
  };
}

/**
 * Guarda o produto vindo do botão "+" e registra na lista de tipos o imposto
 * do item, o da empresa (se preenchido) e os impostos extras.
 */
export function guardarProduto(
  banco: BancoLocal,
  produto: Produto,
  tipos: { preferencias?: Preferencias; impostoItem: TipoImpostoSalvo; impostoEmpresa?: TipoImpostoSalvo; extras: TipoImpostoSalvo[] },
): BancoLocal {
  let lista = (tipos.preferencias ?? banco.preferencias).tiposImposto;
  lista = incluirTipoImposto(lista, tipos.impostoItem);
  if (tipos.impostoEmpresa) lista = incluirTipoImposto(lista, tipos.impostoEmpresa);
  for (const extra of tipos.extras) if (extra.nome) lista = incluirTipoImposto(lista, extra);
  return {
    ...banco,
    preferencias: { ...(tipos.preferencias ?? banco.preferencias), tiposImposto: lista },
    produtos: substituirOuIncluir(banco.produtos, produto),
  };
}

export function registrarTipo(banco: BancoLocal, tipo: TipoImpostoSalvo): BancoLocal {
  return { ...banco, preferencias: { ...banco.preferencias, tiposImposto: incluirTipoImposto(banco.preferencias.tiposImposto, tipo) } };
}

export function removerTipo(banco: BancoLocal, nome: string): BancoLocal {
  return { ...banco, preferencias: { ...banco.preferencias, tiposImposto: excluirTipoImposto(banco.preferencias.tiposImposto, nome) } };
}

/** Seleciona a empresa salva no formulário. */
export function usarPreset(banco: BancoLocal, preset: PresetImposto): BancoLocal {
  return {
    ...banco,
    formulario: {
      ...banco.formulario,
      impostoPresetId: preset.id,
      impostoNome: preset.nome,
      impostoCnpj: preset.cnpj,
      impostoAliquota: textoAliquota(preset.aliquota),
      impostoBase: preset.base,
    },
  };
}

/** Remove a empresa; se era a última, volta a empresa padrão (a lista nunca fica vazia). */
export function removerPreset(banco: BancoLocal, id: string): BancoLocal {
  const restantes = excluirPreset(banco.preferencias.presetsImposto, id);
  return {
    ...banco,
    preferencias: { ...banco.preferencias, presetsImposto: restantes.length ? restantes : preferenciasPadrao().presetsImposto },
    formulario: banco.formulario.impostoPresetId === id ? { ...banco.formulario, impostoPresetId: null } : banco.formulario,
  };
}

export interface ProdutoRemovido {
  produto: Produto;
  indice: number;
  eraAtual: boolean;
  custoOrigem: number | null;
}

/** Remove o produto e devolve o que é preciso para desfazer. */
export function removerProduto(banco: BancoLocal, id: string): { banco: BancoLocal; removido: ProdutoRemovido | null } {
  const indice = banco.produtos.findIndex((item) => item.id === id);
  if (indice < 0) return { banco, removido: null };
  const eraAtual = banco.formulario.produtoId === id;
  return {
    banco: {
      ...banco,
      produtos: banco.produtos.filter((item) => item.id !== id),
      formulario: eraAtual ? { ...banco.formulario, produtoId: null, custoOrigem: null } : banco.formulario,
    },
    removido: { produto: banco.produtos[indice], indice, eraAtual, custoOrigem: banco.formulario.custoOrigem },
  };
}

/** Desfaz removerProduto (na mesma posição; não duplica se já voltou). */
export function restaurarProduto(banco: BancoLocal, removido: ProdutoRemovido): BancoLocal {
  const { produto, indice, eraAtual, custoOrigem } = removido;
  if (banco.produtos.some((item) => item.id === produto.id)) return banco;
  const produtos = banco.produtos.slice();
  produtos.splice(Math.min(indice, produtos.length), 0, produto);
  return {
    ...banco,
    produtos,
    formulario:
      eraAtual && banco.formulario.produtoId == null ? { ...banco.formulario, produtoId: produto.id, custoOrigem } : banco.formulario,
  };
}

export function removerSimulacao(
  banco: BancoLocal,
  id: string,
): { banco: BancoLocal; removida: { simulacao: SimulacaoSalva; indice: number } | null } {
  const indice = banco.simulacoes.findIndex((item) => item.id === id);
  if (indice < 0) return { banco, removida: null };
  return {
    banco: { ...banco, simulacoes: banco.simulacoes.filter((item) => item.id !== id) },
    removida: { simulacao: banco.simulacoes[indice], indice },
  };
}

export function restaurarSimulacao(banco: BancoLocal, removida: { simulacao: SimulacaoSalva; indice: number }): BancoLocal {
  if (banco.simulacoes.some((item) => item.id === removida.simulacao.id)) return banco;
  const simulacoes = banco.simulacoes.slice();
  simulacoes.splice(Math.min(removida.indice, simulacoes.length), 0, removida.simulacao);
  return { ...banco, simulacoes };
}

export function adicionarSimulacao(banco: BancoLocal, simulacao: SimulacaoSalva): BancoLocal {
  return { ...banco, simulacoes: [simulacao, ...banco.simulacoes] };
}

export function duplicarSimulacao(banco: BancoLocal, simulacao: SimulacaoSalva, novoId: string, agora = new Date()): BancoLocal {
  const copia: SimulacaoSalva = {
    ...structuredClone(simulacao),
    id: novoId,
    nome: `Cópia de ${simulacao.nome}`,
    criadaEm: agora.toISOString(),
  };
  return adicionarSimulacao(banco, copia);
}
