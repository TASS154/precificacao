// Montagem dos documentos que vão para o Firestore, sem acesso ao banco.
// Usada por nuvem.ts e pelos testes das regras (tests/rules), para que os
// testes validem exatamente o formato que o app grava.

import { serverTimestamp, Timestamp, type DocumentData } from "firebase/firestore";
import type { BancoLocal, Formulario, Preferencias, Produto, SimulacaoSalva } from "./domain/types";
import { formularioCompleto, preferenciasCompletas } from "./storage";

export function limpo<T>(valor: T): T {
  return JSON.parse(JSON.stringify(valor)) as T;
}

export function formularioParaNuvem(formulario: Partial<Formulario>) {
  const form = formularioCompleto(formulario);
  return limpo({
    ...form,
    despesas: form.despesas.filter((item) => item.ativa && item.valor !== 0),
    impostosExtras: form.impostosExtras.filter((item) => item.nome.trim() && item.aliquota.trim()),
  });
}

/** Taxas e materiais só vão quando existem: documentos antigos e as regras antigas seguem valendo. */
export function preferenciasParaNuvem(preferencias: Preferencias) {
  const { taxas, materiais, ...resto } = preferenciasCompletas(preferencias);
  return limpo({
    ...resto,
    ...(Object.keys(taxas).length ? { taxas } : {}),
    ...(materiais.length ? { materiais } : {}),
  });
}

/** Campos do documento de estado, sem o carimbo de horário. */
export function estadoParaNuvem(banco: Pick<BancoLocal, "formulario" | "preferencias">) {
  return {
    formulario: formularioParaNuvem(banco.formulario),
    preferencias: preferenciasParaNuvem(banco.preferencias),
  };
}

export function comCarimboEstado(estado: ReturnType<typeof estadoParaNuvem>): DocumentData {
  return { ...estado, atualizadoEm: serverTimestamp() };
}

/** Produto sem nome ou sem id não vai para a nuvem (null). */
export function produtoParaNuvem(produto: Produto): Record<string, unknown> | null {
  if (!produto.id || !produto.nome?.trim()) return null;
  return limpo({
    id: produto.id,
    nome: produto.nome.trim(),
    modo: produto.modo === "fabricacao" || produto.modo === "ambos" ? produto.modo : "revenda",
    materiais: Array.isArray(produto.materiais) ? produto.materiais : [],
    aquisicao: typeof produto.aquisicao === "number" ? produto.aquisicao : 0,
    outros: Array.isArray(produto.outros) ? produto.outros : [],
    perda: typeof produto.perda === "number" ? produto.perda : 0,
    embalagem: typeof produto.embalagem === "number" ? produto.embalagem : 0,
    custoUnitario: typeof produto.custoUnitario === "number" ? produto.custoUnitario : 0,
    ...(produto.impostoPresetId ? { impostoPresetId: produto.impostoPresetId } : {}),
    ...(produto.impostoNome != null ? { impostoNome: produto.impostoNome } : {}),
    ...(produto.impostoCnpj != null ? { impostoCnpj: produto.impostoCnpj } : {}),
    ...(typeof produto.impostoAliquota === "number" ? { impostoAliquota: produto.impostoAliquota } : {}),
    ...(produto.impostoBase === "nota" || produto.impostoBase === "venda" ? { impostoBase: produto.impostoBase } : {}),
    ...(typeof produto.valorNota === "number" ? { valorNota: produto.valorNota } : {}),
    ...(Array.isArray(produto.impostosExtras) && produto.impostosExtras.length ? { impostosExtras: produto.impostosExtras } : {}),
    ...(Array.isArray(produto.kits) && produto.kits.length ? { kits: produto.kits } : {}),
  });
}

export function comCarimboProduto(dados: Record<string, unknown>): DocumentData {
  return { ...dados, atualizadoEm: serverTimestamp() };
}

/** Simulação sem criadaEm (que vira Timestamp em comCarimboSimulacao). */
export function simulacaoParaNuvem(simulacao: SimulacaoSalva): { dados: Record<string, unknown>; criada: Date } {
  const criada = new Date(simulacao.criadaEm);
  const { criadaEm: _ignorada, ...resto } = limpo(simulacao);
  return { dados: resto as unknown as Record<string, unknown>, criada };
}

export function comCarimboSimulacao(dados: Record<string, unknown>, criada: Date): DocumentData {
  return { ...dados, criadaEm: Timestamp.fromDate(Number.isNaN(criada.getTime()) ? new Date() : criada) };
}
