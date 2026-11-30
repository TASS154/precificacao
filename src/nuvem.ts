import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import type { BancoLocal, Produto, SimulacaoSalva } from "./domain/types";
import { problemaDaSimulacao, problemaDasPreferencias, problemaDoFormulario, problemaDoProduto } from "./domain/limites";
import { formularioCompleto, preferenciasCompletas } from "./storage";
import { idDoNome } from "./visitante";
import { db } from "./firebase";

const COLECAO = "precificacao";
const DOC = "catalogo";

function limpo<T>(valor: T): T {
  return JSON.parse(JSON.stringify(valor)) as T;
}

function iso(valor: unknown, reserva: string): string {
  if (valor instanceof Timestamp) return valor.toDate().toISOString();
  return typeof valor === "string" && valor ? valor : reserva;
}

function produtoDe(id: string, dados: DocumentData): Produto {
  const produto = limpo({ ...dados, id }) as Produto;
  produto.atualizadoEm = iso(dados.atualizadoEm, produto.atualizadoEm);
  return produto;
}

function simulacaoDe(id: string, dados: DocumentData): SimulacaoSalva {
  const simulacao = limpo({ ...dados, id }) as SimulacaoSalva;
  simulacao.criadaEm = iso(dados.criadaEm, simulacao.criadaEm);
  simulacao.formulario = formularioCompleto(simulacao.formulario);
  return simulacao;
}

export interface CargaNuvem {
  banco: BancoLocal;
  /** atualizadoEm do documento de estado: horário do último salvamento completo. */
  sincronizadoEm: string | null;
}

/** null = não há catálogo na nuvem. Lança erro se a leitura falhar. */
export async function carregarNuvem(): Promise<CargaNuvem | null> {
  const estado = await getDoc(doc(db, COLECAO, DOC));
  if (!estado.exists()) return null;
  const dados = estado.data();
  const [produtos, simulacoes] = await Promise.all([
    getDocs(collection(db, COLECAO, DOC, "produtos")),
    getDocs(collection(db, COLECAO, DOC, "simulacoes")),
  ]);
  return {
    sincronizadoEm: dados.atualizadoEm instanceof Timestamp ? dados.atualizadoEm.toDate().toISOString() : null,
    banco: {
      formulario: formularioCompleto(dados.formulario),
      preferencias: preferenciasCompletas(dados.preferencias),
      produtos: produtos.docs.map((item) => produtoDe(item.id, item.data())),
      simulacoes: simulacoes.docs
        .map((item) => simulacaoDe(item.id, item.data()))
        .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm)),
    },
  };
}

async function espelharColecao(
  nome: "produtos" | "simulacoes",
  documentos: { id: string; dados: DocumentData }[],
  preservar: Set<string>,
) {
  const referencia = collection(db, COLECAO, DOC, nome);
  const atual = await getDocs(referencia);
  // Itens ignorados por estarem fora do limite continuam existindo no aparelho:
  // a versão antiga na nuvem não pode ser apagada por causa deles.
  const ids = new Set([...documentos.map((item) => item.id), ...preservar]);
  const lote = writeBatch(db);
  let operacoes = 0;
  for (const item of documentos) {
    lote.set(doc(referencia, item.id), item.dados);
    operacoes += 1;
  }
  atual.forEach((item) => {
    if (!ids.has(item.id)) {
      lote.delete(item.ref);
      operacoes += 1;
    }
  });
  if (operacoes) await lote.commit();
}

export async function nomeJaApresentado(nome: string): Promise<boolean> {
  const snap = await getDoc(doc(db, COLECAO, DOC, "visitantes", idDoNome(nome)));
  return snap.exists();
}

export async function registrarApresentacao(nome: string) {
  const referencia = doc(db, COLECAO, DOC, "visitantes", idDoNome(nome));
  const snap = await getDoc(referencia);
  if (snap.exists()) return;
  await setDoc(referencia, { nome: nome.trim(), criadoEm: serverTimestamp() });
}

function formularioParaNuvem(banco: BancoLocal) {
  const form = formularioCompleto(banco.formulario);
  return {
    ...form,
    despesas: form.despesas.filter((item) => item.ativa && item.valor !== 0),
    impostosExtras: form.impostosExtras.filter((item) => item.nome.trim() && item.aliquota.trim()),
  };
}

export async function salvarNuvem(banco: BancoLocal) {
  const formulario = limpo(formularioParaNuvem(banco));
  const preferencias = limpo(preferenciasCompletas(banco.preferencias));
  const produtos = banco.produtos
    .filter((produto) => produto.id && produto.nome?.trim())
    .map((produto) => {
      const resto = limpo({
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
        ...(Array.isArray(produto.impostosExtras) && produto.impostosExtras.length
          ? { impostosExtras: produto.impostosExtras }
          : {}),
      });
      return { id: produto.id, nome: produto.nome.trim(), resto };
    });
  const simulacoes = banco.simulacoes.map((simulacao) => {
    const criada = new Date(simulacao.criadaEm);
    const { criadaEm: _ignorada, ...resto } = limpo(simulacao);
    return { id: simulacao.id, nome: simulacao.nome, resto, criada };
  });

  const ignorados: ItemIgnorado[] = [];
  const produtosOk: { id: string; dados: DocumentData }[] = [];
  const produtosPreservados = new Set<string>();
  for (const item of produtos) {
    const motivo = problemaDoProduto(item.resto);
    if (motivo) {
      ignorados.push({ tipo: "produto", nome: item.nome, motivo });
      produtosPreservados.add(item.id);
    } else {
      produtosOk.push({ id: item.id, dados: { ...item.resto, atualizadoEm: serverTimestamp() } });
    }
  }
  const simulacoesOk: { id: string; dados: DocumentData }[] = [];
  const simulacoesPreservadas = new Set<string>();
  for (const item of simulacoes) {
    const motivo = problemaDaSimulacao(item.resto);
    if (motivo) {
      ignorados.push({ tipo: "simulação", nome: item.nome || "sem nome", motivo });
      simulacoesPreservadas.add(item.id);
    } else {
      simulacoesOk.push({
        id: item.id,
        dados: {
          ...item.resto,
          criadaEm: Timestamp.fromDate(Number.isNaN(item.criada.getTime()) ? new Date() : item.criada),
        },
      });
    }
  }

  const motivoEstado =
    problemaDoFormulario(formulario as unknown as Record<string, unknown>, false) ??
    problemaDasPreferencias(preferencias as unknown as Record<string, unknown>);
  if (motivoEstado) {
    ignorados.push({ tipo: "formulário", nome: "calculadora atual", motivo: motivoEstado });
  } else {
    await setDoc(doc(db, COLECAO, DOC), {
      formulario,
      preferencias,
      atualizadoEm: serverTimestamp(),
    });
  }
  await espelharColecao("produtos", produtosOk, produtosPreservados);
  await espelharColecao("simulacoes", simulacoesOk, simulacoesPreservadas);
  return { ignorados };
}

export interface ItemIgnorado {
  tipo: "produto" | "simulação" | "formulário";
  nome: string;
  motivo: string;
}

export function textoIgnorados(ignorados: ItemIgnorado[]): string {
  if (!ignorados.length) return "";
  const [primeiro] = ignorados;
  const resto = ignorados.length > 1 ? ` e mais ${ignorados.length - 1}` : "";
  return `Não salvo na nuvem: ${primeiro.tipo} “${primeiro.nome}” (${primeiro.motivo})${resto}.`;
}
