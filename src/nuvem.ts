import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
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
import { formularioCompleto, preferenciasCompletas } from "./storage";
import { auth, db } from "./firebase";

const RAIZ = "precificacaoUsuarios";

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

export function observarSessao(aoMudar: (usuario: User | null) => void) {
  return onAuthStateChanged(auth, aoMudar);
}

export async function entrarComGoogle() {
  const provedor = new GoogleAuthProvider();
  await signInWithPopup(auth, provedor);
}

export async function sairDaConta() {
  await signOut(auth);
}

export function mesclarBancos(local: BancoLocal, remoto: BancoLocal): BancoLocal {
  const produtos = [...remoto.produtos];
  for (const item of local.produtos) {
    if (!produtos.some((atual) => atual.id === item.id)) produtos.push(item);
  }
  const simulacoes = [...remoto.simulacoes];
  for (const item of local.simulacoes) {
    if (!simulacoes.some((atual) => atual.id === item.id)) simulacoes.push(item);
  }
  return {
    produtos,
    simulacoes,
    preferencias: remoto.preferencias,
    formulario: remoto.formulario,
  };
}

export async function carregarNuvem(uid: string): Promise<BancoLocal | null> {
  const estado = await getDoc(doc(db, RAIZ, uid));
  if (!estado.exists()) return null;
  const dados = estado.data();
  const [produtos, simulacoes] = await Promise.all([
    getDocs(collection(db, RAIZ, uid, "produtos")),
    getDocs(collection(db, RAIZ, uid, "simulacoes")),
  ]);
  return {
    formulario: formularioCompleto(dados.formulario),
    preferencias: preferenciasCompletas(dados.preferencias),
    produtos: produtos.docs.map((item) => produtoDe(item.id, item.data())),
    simulacoes: simulacoes.docs
      .map((item) => simulacaoDe(item.id, item.data()))
      .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm)),
  };
}

async function espelharColecao(uid: string, nome: "produtos" | "simulacoes", documentos: { id: string; dados: DocumentData }[]) {
  const referencia = collection(db, RAIZ, uid, nome);
  const atual = await getDocs(referencia);
  const ids = new Set(documentos.map((item) => item.id));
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

export async function salvarNuvem(uid: string, banco: BancoLocal) {
  await setDoc(doc(db, RAIZ, uid), {
    formulario: limpo(banco.formulario),
    preferencias: limpo(banco.preferencias),
    atualizadoEm: serverTimestamp(),
  });
  await espelharColecao(
    uid,
    "produtos",
    banco.produtos.map((produto) => {
      const { atualizadoEm: _ignorado, ...resto } = produto;
      return { id: produto.id, dados: { ...limpo(resto), atualizadoEm: serverTimestamp() } };
    }),
  );
  await espelharColecao(
    uid,
    "simulacoes",
    banco.simulacoes.map((simulacao) => {
      const criada = new Date(simulacao.criadaEm);
      return {
        id: simulacao.id,
        dados: {
          ...limpo(simulacao),
          criadaEm: Timestamp.fromDate(Number.isNaN(criada.getTime()) ? new Date() : criada),
        },
      };
    }),
  );
}
