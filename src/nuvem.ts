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
import { diagnosticarBanco, logNuvem, logNuvemErro } from "./diagnosticoNuvem";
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

export async function carregarNuvem(): Promise<BancoLocal | null> {
  const estado = await getDoc(doc(db, COLECAO, DOC));
  if (!estado.exists()) return null;
  const dados = estado.data();
  const [produtos, simulacoes] = await Promise.all([
    getDocs(collection(db, COLECAO, DOC, "produtos")),
    getDocs(collection(db, COLECAO, DOC, "simulacoes")),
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

async function espelharColecao(nome: "produtos" | "simulacoes", documentos: { id: string; dados: DocumentData }[]) {
  const referencia = collection(db, COLECAO, DOC, nome);
  const atual = await getDocs(referencia);
  const ids = new Set(documentos.map((item) => item.id));
  const apagar = atual.docs.filter((item) => !ids.has(item.id)).map((item) => item.id);
  logNuvem(`espelhar:${nome}:inicio`, { gravar: documentos.map((item) => item.id), apagar, totalOps: documentos.length + apagar.length });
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
  logNuvem(`espelhar:${nome}:ok`, { operacoes });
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
  const diag = diagnosticarBanco(banco);
  logNuvem("salvar:inicio", diag.resumo);
  if (diag.achados.length) logNuvem("salvar:achados-antes", diag.achados);

  const formulario = limpo(formularioParaNuvem(banco));
  const preferencias = limpo(preferenciasCompletas(banco.preferencias));
  const produtos = banco.produtos
    .filter((produto) => produto.id && produto.nome?.trim())
    .map((produto) => {
      const dados = limpo({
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
        atualizadoEm: serverTimestamp(),
      });
      return { id: produto.id, dados };
    });
  const simulacoes = banco.simulacoes.map((simulacao) => {
    const criada = new Date(simulacao.criadaEm);
    return {
      id: simulacao.id,
      dados: {
        ...limpo(simulacao),
        criadaEm: Timestamp.fromDate(Number.isNaN(criada.getTime()) ? new Date() : criada),
      },
    };
  });

  try {
    logNuvem("salvar:catalogo:inicio", {
      prefKeys: Object.keys(preferencias),
      formKeys: Object.keys(formulario),
      presets: preferencias.presetsImposto?.length,
      tipos: preferencias.tiposImposto?.length,
      despesas: formulario.despesas?.length,
      extras: formulario.impostosExtras?.length,
    });
    await setDoc(doc(db, COLECAO, DOC), {
      formulario,
      preferencias,
      atualizadoEm: serverTimestamp(),
    });
    logNuvem("salvar:catalogo:ok");
  } catch (erro) {
    logNuvemErro("catalogo", erro, banco);
    throw erro;
  }

  try {
    await espelharColecao("produtos", produtos);
  } catch (erro) {
    logNuvemErro("produtos", erro, banco);
    console.error(
      "[nuvem] produtos payload",
      produtos.map((item) => ({ id: item.id, keys: Object.keys(item.dados), nome: item.dados.nome, modo: item.dados.modo })),
    );
    throw erro;
  }

  try {
    await espelharColecao("simulacoes", simulacoes);
  } catch (erro) {
    logNuvemErro("simulacoes", erro, banco);
    throw erro;
  }

  logNuvem("salvar:fim-ok");
}
