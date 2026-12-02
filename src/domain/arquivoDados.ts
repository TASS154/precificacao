// Exportar e importar os dados do app em um arquivo JSON.
//
// O arquivo leva produtos, simulações, preferências (impostos, taxas e
// materiais) e a calculadora atual. Na importação tudo passa pelas mesmas
// validações que protegem a nuvem, então um arquivo editado à mão ou de outra
// versão é recusado com uma mensagem, sem estragar o que já existe.
import { formularioCompleto, preferenciasCompletas } from "../storage";
import { problemaDaSimulacao, problemaDasPreferencias, problemaDoProduto } from "./validacao";
import type { BancoLocal, Produto, SimulacaoSalva } from "./types";

export const FORMATO_ARQUIVO = 1;
const IDENTIFICADOR = "precificar";

export interface ArquivoDados {
  app: typeof IDENTIFICADOR;
  formato: number;
  exportadoEm: string;
  produtos: Produto[];
  simulacoes: SimulacaoSalva[];
  preferencias: BancoLocal["preferencias"];
  formulario: BancoLocal["formulario"];
}

export function exportarDados(banco: BancoLocal, agora = new Date()): ArquivoDados {
  return JSON.parse(
    JSON.stringify({
      app: IDENTIFICADOR,
      formato: FORMATO_ARQUIVO,
      exportadoEm: agora.toISOString(),
      produtos: banco.produtos,
      simulacoes: banco.simulacoes,
      preferencias: banco.preferencias,
      formulario: banco.formulario,
    }),
  ) as ArquivoDados;
}

export function nomeDoArquivo(agora = new Date()): string {
  const dia = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
  return `precificar-${dia}.json`;
}

export type LeituraArquivo = { ok: true; dados: BancoLocal; resumo: ResumoImportacao } | { ok: false; motivo: string };

export interface ResumoImportacao {
  produtos: number;
  simulacoes: number;
  materiais: number;
  empresas: number;
  taxas: number;
  exportadoEm: string | null;
}

/** Lê e valida o texto de um arquivo exportado. Nada é gravado aqui. */
export function lerArquivoDados(texto: string): LeituraArquivo {
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return { ok: false, motivo: "Este arquivo não é um JSON válido." };
  }
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto))
    return { ok: false, motivo: "Este arquivo não parece ser do Precificar." };
  const arquivo = bruto as Record<string, unknown>;
  if (arquivo.app !== IDENTIFICADOR) return { ok: false, motivo: "Este arquivo não parece ser do Precificar." };
  if (typeof arquivo.formato !== "number" || arquivo.formato > FORMATO_ARQUIVO) {
    return { ok: false, motivo: "Este arquivo foi gerado por uma versão mais nova do app. Atualize o app e tente de novo." };
  }
  if (!Array.isArray(arquivo.produtos) || !Array.isArray(arquivo.simulacoes)) {
    return { ok: false, motivo: "O arquivo está incompleto: faltam produtos ou simulações." };
  }

  const produtos: Produto[] = [];
  for (const item of arquivo.produtos as Record<string, unknown>[]) {
    const motivo = problemaDoProduto(item);
    if (motivo) return { ok: false, motivo: `Produto “${String(item?.nome ?? "")}” inválido: ${motivo}.` };
    produtos.push({ ...(item as unknown as Produto), atualizadoEm: textoData(item.atualizadoEm) });
  }
  const simulacoes: SimulacaoSalva[] = [];
  for (const item of arquivo.simulacoes as Record<string, unknown>[]) {
    const { criadaEm: _criada, ...semData } = item ?? {};
    const motivo = problemaDaSimulacao(semData);
    if (motivo) return { ok: false, motivo: `Simulação “${String(item?.nome ?? "")}” inválida: ${motivo}.` };
    simulacoes.push({
      ...(item as unknown as SimulacaoSalva),
      criadaEm: textoData(item.criadaEm),
      formulario: formularioCompleto((item as { formulario?: never }).formulario),
    });
  }
  const preferenciasBrutas = arquivo.preferencias as Record<string, unknown> | undefined;
  if (!preferenciasBrutas || typeof preferenciasBrutas !== "object") return { ok: false, motivo: "O arquivo está sem as preferências." };
  const preferencias = preferenciasCompletas(preferenciasBrutas as never);
  const problemaPreferencias = problemaDasPreferencias(preferencias as unknown as Record<string, unknown>);
  if (problemaPreferencias) return { ok: false, motivo: `Preferências inválidas: ${problemaPreferencias}.` };

  const dados: BancoLocal = {
    produtos,
    simulacoes,
    preferencias,
    formulario: formularioCompleto(arquivo.formulario as never),
  };
  return {
    ok: true,
    dados,
    resumo: {
      produtos: produtos.length,
      simulacoes: simulacoes.length,
      materiais: preferencias.materiais.length,
      empresas: preferencias.presetsImposto.length,
      taxas: Object.keys(preferencias.taxas).length,
      exportadoEm: typeof arquivo.exportadoEm === "string" ? arquivo.exportadoEm : null,
    },
  };
}

function textoData(valor: unknown): string {
  return typeof valor === "string" && !Number.isNaN(Date.parse(valor)) ? valor : new Date().toISOString();
}

export type ModoImportacao = "mesclar" | "substituir";

/**
 * Substituir: o arquivo vira o banco. Mesclar: soma ao que existe, sem apagar
 * nada; no mesmo id vale o mais recente. Preferências e calculadora atual
 * ficam como estão, exceto o que não existia (empresas, tipos e materiais novos entram).
 */
export function aplicarImportacao(atual: BancoLocal, importado: BancoLocal, modo: ModoImportacao): BancoLocal {
  if (modo === "substituir") return importado;

  const produtos = new Map(atual.produtos.map((item) => [item.id, item]));
  for (const item of importado.produtos) {
    const existente = produtos.get(item.id);
    if (!existente || Date.parse(item.atualizadoEm) > Date.parse(existente.atualizadoEm)) produtos.set(item.id, item);
  }
  const simulacoes = new Map(atual.simulacoes.map((item) => [item.id, item]));
  for (const item of importado.simulacoes) if (!simulacoes.has(item.id)) simulacoes.set(item.id, item);

  const idsEmpresas = new Set(atual.preferencias.presetsImposto.map((item) => item.id));
  const nomesTipos = new Set(atual.preferencias.tiposImposto.map((item) => item.nome.toLowerCase()));
  const idsMateriais = new Set(atual.preferencias.materiais.map((item) => item.id));
  return {
    ...atual,
    produtos: [...produtos.values()],
    simulacoes: [...simulacoes.values()].sort((a, b) => b.criadaEm.localeCompare(a.criadaEm)),
    preferencias: {
      ...atual.preferencias,
      presetsImposto: [
        ...atual.preferencias.presetsImposto,
        ...importado.preferencias.presetsImposto.filter((item) => !idsEmpresas.has(item.id)),
      ],
      tiposImposto: [
        ...atual.preferencias.tiposImposto,
        ...importado.preferencias.tiposImposto.filter((item) => !nomesTipos.has(item.nome.toLowerCase())),
      ],
      materiais: [...atual.preferencias.materiais, ...importado.preferencias.materiais.filter((item) => !idsMateriais.has(item.id))],
      taxas: { ...importado.preferencias.taxas, ...atual.preferencias.taxas },
    },
  };
}
