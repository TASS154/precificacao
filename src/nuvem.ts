import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  Timestamp,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import type { BancoLocal, Produto, SimulacaoSalva } from "./domain/types";
import { problemaDaSimulacao, problemaDasPreferencias, problemaDoFormulario, problemaDoProduto } from "./domain/limites";
import { formularioCompleto, preferenciasCompletas } from "./storage";
import { db, garantirUsuario } from "./firebase";
import {
  comCarimboEstado,
  comCarimboProduto,
  comCarimboSimulacao,
  estadoParaNuvem,
  limpo,
  produtoParaNuvem,
  simulacaoParaNuvem,
} from "./nuvemDados";

// Cada pessoa (usuário anônimo do Firebase Auth) tem os próprios dados:
//   usuarios/{uid}/estado/atual       formulário e preferências
//   usuarios/{uid}/produtos/{id}
//   usuarios/{uid}/simulacoes/{id}
// O catálogo antigo, compartilhado, fica em precificacao/catalogo e só é lido
// pelo botão "Importar catálogo antigo" (src/flags.ts).
const USUARIOS = "usuarios";
const CATALOGO_ANTIGO = ["precificacao", "catalogo"] as const;

function refEstado(uid: string) {
  return doc(db, USUARIOS, uid, "estado", "atual");
}

function refColecao(uid: string, nome: "produtos" | "simulacoes") {
  return collection(db, USUARIOS, uid, nome);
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
}

/** null = não há catálogo na nuvem. Lança erro se a leitura falhar. */
export async function carregarNuvem(): Promise<CargaNuvem | null> {
  const uid = await garantirUsuario();
  const estado = await getDoc(refEstado(uid));
  if (!estado.exists()) return null;
  const dados = estado.data();
  const [produtos, simulacoes] = await Promise.all([getDocs(refColecao(uid, "produtos")), getDocs(refColecao(uid, "simulacoes"))]);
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
  uid: string,
  nome: "produtos" | "simulacoes",
  documentos: { id: string; dados: DocumentData }[],
  preservar: Set<string>,
) {
  const referencia = refColecao(uid, nome);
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

/**
 * Produtos do catálogo antigo, compartilhado entre todos (precificacao/catalogo).
 * Só leitura: quem decide trazer é o usuário, pelo botão de importação.
 */
export async function lerCatalogoAntigo(): Promise<Produto[]> {
  await garantirUsuario();
  const snap = await getDocs(collection(db, ...CATALOGO_ANTIGO, "produtos"));
  return snap.docs.map((item) => produtoDe(item.id, item.data()));
}

export async function salvarNuvem(banco: BancoLocal) {
  const uid = await garantirUsuario();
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
    await setDoc(refEstado(uid), comCarimboEstado(estado));
  }
  await espelharColecao(uid, "produtos", produtosOk, produtosPreservados);
  await espelharColecao(uid, "simulacoes", simulacoesOk, simulacoesPreservadas);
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
