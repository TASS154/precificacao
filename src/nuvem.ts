import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  Timestamp,
  writeBatch,
  type DocumentData,
  type WriteBatch,
} from "firebase/firestore";
import { assinatura, diferenca, emLotes, type Item } from "./sincronia";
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

// ---------- última versão confirmada pela nuvem ----------
// Guardada em memória (assinatura por item). Cada salvamento grava só o que
// mudou em relação a ela, sem ler a nuvem de novo. A leitura completa só
// acontece na abertura (carregarNuvem).

interface Confirmado {
  uid: string;
  estado: string | null;
  produtos: Map<string, string>;
  simulacoes: Map<string, string>;
}

let confirmado: Confirmado | null = null;

interface Preparado {
  estado: ReturnType<typeof estadoParaNuvem>;
  produtos: Item<Record<string, unknown>>[];
  simulacoes: Item<{ dados: Record<string, unknown>; criada: Date }>[];
  produtosMantidos: string[];
  simulacoesMantidas: string[];
  motivoEstado: string | null;
  ignorados: ItemIgnorado[];
}

/** Monta os documentos e separa os que estão fora dos limites das regras. */
function preparar(banco: BancoLocal): Preparado {
  const estado = estadoParaNuvem(banco);
  const ignorados: ItemIgnorado[] = [];
  const produtos: Preparado["produtos"] = [];
  const produtosMantidos: string[] = [];
  for (const produto of banco.produtos) {
    const dados = produtoParaNuvem(produto);
    if (!dados) continue; // sem nome: não vai para a nuvem
    const motivo = problemaDoProduto(dados);
    if (motivo) {
      ignorados.push({ tipo: "produto", nome: produto.nome.trim(), motivo });
      produtosMantidos.push(produto.id);
    } else {
      produtos.push({ id: produto.id, dados });
    }
  }
  const simulacoes: Preparado["simulacoes"] = [];
  const simulacoesMantidas: string[] = [];
  for (const simulacao of banco.simulacoes) {
    const preparada = simulacaoParaNuvem(simulacao);
    const motivo = problemaDaSimulacao(preparada.dados);
    if (motivo) {
      ignorados.push({ tipo: "simulação", nome: simulacao.nome || "sem nome", motivo });
      simulacoesMantidas.push(simulacao.id);
    } else {
      simulacoes.push({ id: simulacao.id, dados: preparada });
    }
  }
  const motivoEstado =
    problemaDoFormulario(estado.formulario as unknown as Record<string, unknown>, false) ??
    problemaDasPreferencias(estado.preferencias as unknown as Record<string, unknown>);
  if (motivoEstado) ignorados.push({ tipo: "formulário", nome: "calculadora atual", motivo: motivoEstado });
  return { estado, produtos, simulacoes, produtosMantidos, simulacoesMantidas, motivoEstado, ignorados };
}

// A assinatura da simulação ignora criadaEm (fixo depois de criada).
const conteudoSimulacao = (item: Item<{ dados: Record<string, unknown> }>) => ({ id: item.id, dados: item.dados.dados });

function confirmarTudo(uid: string, banco: BancoLocal | null) {
  const novo: Confirmado = { uid, estado: null, produtos: new Map(), simulacoes: new Map() };
  if (banco) {
    const p = preparar(banco);
    novo.estado = assinatura(p.estado);
    for (const item of p.produtos) novo.produtos.set(item.id, assinatura(item.dados));
    for (const item of p.simulacoes) novo.simulacoes.set(item.id, assinatura(item.dados.dados));
  }
  confirmado = novo;
}

/** null = não há catálogo na nuvem. Lança erro se a leitura falhar. */
export async function carregarNuvem(): Promise<CargaNuvem | null> {
  const uid = await garantirUsuario();
  const estado = await getDoc(refEstado(uid));
  if (!estado.exists()) {
    confirmarTudo(uid, null);
    return null;
  }
  const dados = estado.data();
  const [produtos, simulacoes] = await Promise.all([getDocs(refColecao(uid, "produtos")), getDocs(refColecao(uid, "simulacoes"))]);
  const banco: BancoLocal = {
    formulario: formularioCompleto(dados.formulario),
    preferencias: preferenciasCompletas(dados.preferencias),
    produtos: produtos.docs.map((item) => produtoDe(item.id, item.data())),
    simulacoes: simulacoes.docs
      .map((item) => simulacaoDe(item.id, item.data()))
      .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm)),
  };
  confirmarTudo(uid, banco);
  return { banco };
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

/** Contagem do último salvamento (para conferir que só o que mudou foi gravado). */
export interface ResultadoSalvar {
  ignorados: ItemIgnorado[];
  escritas: number;
}

let fila: Promise<unknown> = Promise.resolve();

/** Salvamentos rodam um de cada vez, na ordem em que foram pedidos. */
export function salvarNuvem(banco: BancoLocal): Promise<ResultadoSalvar> {
  const vez = fila.then(() => salvarAgora(banco));
  fila = vez.catch(() => undefined);
  return vez;
}

async function salvarAgora(banco: BancoLocal): Promise<ResultadoSalvar> {
  const uid = await garantirUsuario();
  if (!confirmado || confirmado.uid !== uid) confirmado = { uid, estado: null, produtos: new Map(), simulacoes: new Map() };
  const base = confirmado;
  const p = preparar(banco);
  let escritas = 0;

  if (!p.motivoEstado) {
    const assinaturaEstado = assinatura(p.estado);
    if (assinaturaEstado !== base.estado) {
      await setDoc(refEstado(uid), comCarimboEstado(p.estado));
      base.estado = assinaturaEstado;
      escritas += 1;
    }
  }

  const produtos = diferenca(base.produtos, p.produtos, p.produtosMantidos);
  const simulacoes = diferenca(
    base.simulacoes,
    p.simulacoes.map(conteudoSimulacao),
    p.simulacoesMantidas,
  );
  const criadas = new Map(p.simulacoes.map((item) => [item.id, item.dados.criada]));

  type Operacao = { aplicar: (lote: WriteBatch) => void; confirmar: () => void };
  const operacoes: Operacao[] = [
    ...produtos.gravar.map((item) => ({
      aplicar: (lote: WriteBatch) => lote.set(doc(refColecao(uid, "produtos"), item.id), comCarimboProduto(item.dados)),
      confirmar: () => base.produtos.set(item.id, assinatura(item.dados)),
    })),
    ...produtos.apagar.map((id) => ({
      aplicar: (lote: WriteBatch) => lote.delete(doc(refColecao(uid, "produtos"), id)),
      confirmar: () => base.produtos.delete(id),
    })),
    ...simulacoes.gravar.map((item) => ({
      aplicar: (lote: WriteBatch) =>
        lote.set(doc(refColecao(uid, "simulacoes"), item.id), comCarimboSimulacao(item.dados, criadas.get(item.id) ?? new Date())),
      confirmar: () => base.simulacoes.set(item.id, assinatura(item.dados)),
    })),
    ...simulacoes.apagar.map((id) => ({
      aplicar: (lote: WriteBatch) => lote.delete(doc(refColecao(uid, "simulacoes"), id)),
      confirmar: () => base.simulacoes.delete(id),
    })),
  ];

  for (const parte of emLotes(operacoes, 400)) {
    const lote = writeBatch(db);
    for (const operacao of parte) operacao.aplicar(lote);
    await lote.commit();
    for (const operacao of parte) operacao.confirmar();
    escritas += parte.length;
  }

  if (import.meta.env.DEV) console.debug(`[nuvem] salvamento: ${escritas} escrita(s), 0 leitura(s)`);
  return { ignorados: p.ignorados, escritas };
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
