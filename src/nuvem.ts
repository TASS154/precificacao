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
import {
  comCarimboEstado,
  comCarimboProduto,
  comCarimboSimulacao,
  estadoParaNuvem,
  limpo,
  produtoParaNuvem,
  simulacaoParaNuvem,
} from "./nuvemDados";

const COLECAO = "precificacao";
const DOC = "catalogo";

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

export async function salvarNuvem(banco: BancoLocal) {
  const estado = estadoParaNuvem(banco);
  const produtos = banco.produtos.flatMap((produto) => {
    const dados = produtoParaNuvem(produto);
    return dados ? [{ id: produto.id, nome: produto.nome.trim(), dados }] : [];
  });
  const simulacoes = banco.simulacoes.map((simulacao) => ({ id: simulacao.id, nome: simulacao.nome, ...simulacaoParaNuvem(simulacao) }));

  const ignorados: ItemIgnorado[] = [];
  const produtosOk: { id: string; dados: DocumentData }[] = [];
  const produtosPreservados = new Set<string>();
  for (const item of produtos) {
    const motivo = problemaDoProduto(item.dados);
    if (motivo) {
      ignorados.push({ tipo: "produto", nome: item.nome, motivo });
      produtosPreservados.add(item.id);
    } else {
      produtosOk.push({ id: item.id, dados: comCarimboProduto(item.dados) });
    }
  }
  const simulacoesOk: { id: string; dados: DocumentData }[] = [];
  const simulacoesPreservadas = new Set<string>();
  for (const item of simulacoes) {
    const motivo = problemaDaSimulacao(item.dados);
    if (motivo) {
      ignorados.push({ tipo: "simulação", nome: item.nome || "sem nome", motivo });
      simulacoesPreservadas.add(item.id);
    } else {
      simulacoesOk.push({ id: item.id, dados: comCarimboSimulacao(item.dados, item.criada) });
    }
  }

  const motivoEstado =
    problemaDoFormulario(estado.formulario as unknown as Record<string, unknown>, false) ??
    problemaDasPreferencias(estado.preferencias as unknown as Record<string, unknown>);
  if (motivoEstado) {
    ignorados.push({ tipo: "formulário", nome: "calculadora atual", motivo: motivoEstado });
  } else {
    await setDoc(doc(db, COLECAO, DOC), comCarimboEstado(estado));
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
