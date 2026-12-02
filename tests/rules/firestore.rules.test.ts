import { readFileSync } from "node:fs";
import { join } from "node:path";
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc, type Firestore } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { formularioPadrao, preferenciasPadrao } from "../../src/domain/defaults";
import type { Despesa, ImpostoExtra, PresetImposto, Produto, SimulacaoSalva, TipoImpostoSalvo } from "../../src/domain/types";
import {
  comCarimboEstado,
  comCarimboProduto,
  comCarimboSimulacao,
  estadoParaNuvem,
  produtoParaNuvem,
  simulacaoParaNuvem,
} from "../../src/nuvemDados";
import { formularioCompleto } from "../../src/storage";

let ambiente: RulesTestEnvironment;
let db: Firestore;

beforeAll(async () => {
  ambiente = await initializeTestEnvironment({
    projectId: "demo-precificar",
    firestore: { rules: readFileSync(join(__dirname, "..", "..", "firestore.rules"), "utf8") },
  });
});

afterAll(async () => {
  await ambiente?.cleanup();
});

beforeEach(async () => {
  await ambiente.clearFirestore();
  db = ambiente.unauthenticatedContext().firestore() as unknown as Firestore;
});

// ---------- montagem com as funções reais do app ----------

const linhas = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `l${i}`, descricao: `Material ${i}`, valor: 1.5 }));
const extrasNumero = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `x${i}`, nome: `Imposto ${i}`, aliquota: 1 }));
const extrasTexto = (n: number): ImpostoExtra[] =>
  Array.from({ length: n }, (_, i) => ({ id: `e${i}`, nome: `Extra ${i}`, aliquota: "1,5" }));
const despesas = (n: number): Despesa[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `d${i}`,
    nome: `Despesa ${i}`,
    tipo: "percentual",
    base: "preco_efetivo",
    valor: 2,
    ativa: true,
    noRepasse: false,
  }));
const presets = (n: number): PresetImposto[] => {
  const base = preferenciasPadrao().presetsImposto[0];
  return Array.from({ length: n }, (_, i) => ({ ...base, id: `p${i}`, nome: `Empresa ${i}`, cnpj: "12345678000190" }));
};
const tipos = (n: number): TipoImpostoSalvo[] => Array.from({ length: n }, (_, i) => ({ nome: `Tipo ${i}`, aliquota: 2 }));

function produto(parcial: Partial<Produto> = {}): Produto {
  return {
    id: "produto-1",
    nome: "Caderno A5",
    modo: "ambos",
    materiais: linhas(1),
    aquisicao: 10,
    outros: [],
    perda: 5,
    embalagem: 1,
    custoUnitario: 12.6,
    atualizadoEm: new Date().toISOString(),
    ...parcial,
  };
}

function simulacao(form: Parameters<typeof formularioCompleto>[0] = {}, parcial: Partial<SimulacaoSalva> = {}): SimulacaoSalva {
  return {
    id: "sim-1",
    nome: "Caderno — Shopee",
    criadaEm: new Date().toISOString(),
    calculadora: "ideal",
    marketplace: "shopee",
    formulario: formularioCompleto({ ...formularioPadrao(), ...form }),
    resumo: { precoEfetivo: 49.9, precoAnuncio: 59.9, lucro: 10, margem: 20, retorno: 50, repasse: 35 },
    ...parcial,
  };
}

function gravarProduto(p: Produto, ajuste: (dados: Record<string, unknown>) => Record<string, unknown> = (d) => d) {
  const dados = produtoParaNuvem(p);
  if (!dados) throw new Error("produto não montado");
  return setDoc(doc(db, "precificacao/catalogo/produtos", p.id), comCarimboProduto(ajuste(dados)));
}

function gravarSimulacao(s: SimulacaoSalva, ajuste: (dados: Record<string, unknown>) => Record<string, unknown> = (d) => d) {
  const { dados, criada } = simulacaoParaNuvem(s);
  return setDoc(doc(db, "precificacao/catalogo/simulacoes", s.id), comCarimboSimulacao(ajuste(dados), criada));
}

function gravarEstado(
  preferencias: Partial<ReturnType<typeof preferenciasPadrao>> = {},
  form: Parameters<typeof formularioCompleto>[0] = {},
  ajuste: (estado: ReturnType<typeof estadoParaNuvem>) => ReturnType<typeof estadoParaNuvem> = (e) => e,
) {
  const estado = estadoParaNuvem({
    formulario: formularioCompleto({ ...formularioPadrao(), ...form }),
    preferencias: { ...preferenciasPadrao(), ...preferencias },
  });
  return setDoc(doc(db, "precificacao/catalogo"), comCarimboEstado(ajuste(estado)));
}

// ---------- produtos ----------

describe("produtos", () => {
  it("aceita o produto mínimo", async () => {
    await assertSucceeds(gravarProduto(produto({ materiais: [], modo: "revenda" })));
  });

  it("aceita até 10 kits e recusa 11", async () => {
    const kits = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `k${i}`, quantidade: i + 2, embalagem: 1, perda: 0 }));
    await assertSucceeds(gravarProduto(produto({ kits: kits(10) })));
    await assertFails(gravarProduto(produto({ kits: kits(10) }), (d) => ({ ...d, kits: kits(11) })));
  });

  it("aceita o pior caso: 20 materiais + 20 outros + 10 impostos extras", async () => {
    await assertSucceeds(
      gravarProduto(
        produto({
          nome: "n".repeat(160),
          materiais: linhas(20),
          outros: linhas(20),
          impostoPresetId: "p0",
          impostoNome: "Simples Nacional",
          impostoCnpj: "12345678000190",
          impostoAliquota: 6,
          impostoBase: "nota",
          valorNota: 30,
          impostosExtras: extrasNumero(10),
        }),
      ),
    );
  });

  it("nega o item 21 de materiais e de outros", async () => {
    await assertFails(gravarProduto(produto({ materiais: linhas(21) })));
    await assertFails(gravarProduto(produto({ outros: linhas(21) })));
  });

  it("nega 11 impostos extras", async () => {
    await assertFails(gravarProduto(produto({ impostosExtras: extrasNumero(11) })));
  });

  it("nega nome com 161 caracteres", async () => {
    await assertFails(gravarProduto(produto({ nome: "n".repeat(161) })));
  });

  it("nega alíquota 100 e perda 100", async () => {
    await assertFails(gravarProduto(produto({ impostoAliquota: 100 })));
    await assertFails(gravarProduto(produto({ perda: 100 })));
  });

  it("nega imposto extra com alíquota 100 em qualquer posição", async () => {
    const extras = extrasNumero(10);
    extras[9] = { ...extras[9], aliquota: 100 };
    await assertFails(gravarProduto(produto({ impostosExtras: extras })));
  });

  // Decisão de orçamento (ver o topo de firestore.rules): materiais e outros
  // são limitados pelo tamanho; o formato de cada linha é conferido no app
  // (problemaDoProduto). Se este teste começar a falhar, as regras voltaram
  // a validar as linhas — confira o orçamento do pior caso.
  it("formato das linhas de custo fica com o app, não com as regras", async () => {
    const itens = linhas(20);
    itens[19] = { ...itens[19], valor: -1 };
    await assertSucceeds(gravarProduto(produto({ materiais: itens })));
  });
});

// ---------- simulações ----------

describe("simulações", () => {
  it("aceita a simulação padrão", async () => {
    await assertSucceeds(gravarSimulacao(simulacao()));
  });

  it("aceita o pior caso: 20 despesas + 10 impostos extras", async () => {
    await assertSucceeds(gravarSimulacao(simulacao({ despesas: despesas(20), impostosExtras: extrasTexto(10) })));
  });

  it("nega a despesa 21 e o imposto extra 11", async () => {
    await assertFails(gravarSimulacao(simulacao({ despesas: despesas(21) })));
    await assertFails(gravarSimulacao(simulacao({ impostosExtras: extrasTexto(11) })));
  });

  it("nega resumo com null em precoEfetivo", async () => {
    await assertFails(gravarSimulacao(simulacao({}, {}), (d) => ({ ...d, resumo: { ...(d.resumo as object), precoEfetivo: null } })));
  });

  it("aceita margem e retorno null", async () => {
    await assertSucceeds(gravarSimulacao(simulacao(), (d) => ({ ...d, resumo: { ...(d.resumo as object), margem: null, retorno: null } })));
  });

  it("nega nome com 161 caracteres", async () => {
    await assertFails(gravarSimulacao(simulacao({}, { nome: "n".repeat(161) })));
  });
});

// ---------- estado do catálogo ----------

describe("estado do catálogo", () => {
  it.each([1, 3, 15])("aceita %i preset(s) com 30 tipos", async (n) => {
    await assertSucceeds(gravarEstado({ presetsImposto: presets(n), tiposImposto: tipos(30) }));
  });

  it("aceita o formulário com 20 despesas e 10 impostos extras", async () => {
    await assertSucceeds(gravarEstado({}, { despesas: despesas(20), impostosExtras: extrasTexto(10) }));
  });

  it("aceita taxas ajustadas e uma lista de 200 materiais", async () => {
    const materiais = Array.from({ length: 200 }, (_, i) => ({ id: `m${i}`, nome: `Material ${i}`, unidade: "un", preco: 1.5 }));
    await assertSucceeds(gravarEstado({ taxas: { "shopee.f1.comissao": 22, "ml.classico": 13 }, materiais }));
  });

  it("nega 201 materiais e taxas que não são um mapa", async () => {
    const materiais = Array.from({ length: 201 }, (_, i) => ({ id: `m${i}`, nome: `Material ${i}`, unidade: "un", preco: 1.5 }));
    await assertFails(gravarEstado({ materiais }));
    await assertFails(
      gravarEstado({}, {}, (estado) => ({ ...estado, preferencias: { ...estado.preferencias, taxas: [1, 2] as never } })),
    );
  });

  it("nega 16 presets e 31 tipos", async () => {
    await assertFails(gravarEstado({ presetsImposto: presets(16) }));
    await assertFails(gravarEstado({ tiposImposto: tipos(31) }));
  });

  it("aceita o pior caso combinado: 15 presets, 30 tipos, 20 despesas e 10 impostos extras", async () => {
    await assertSucceeds(
      gravarEstado({ presetsImposto: presets(15), tiposImposto: tipos(30) }, { despesas: despesas(20), impostosExtras: extrasTexto(10) }),
    );
  });

  it("nega o primeiro preset com formato inválido", async () => {
    const lista = presets(15);
    lista[0] = { ...lista[0], aliquota: 100 };
    await assertFails(gravarEstado({ presetsImposto: lista }));
  });

  // Decisão de orçamento: só o primeiro preset é conferido item a item (validar
  // os 15 não cabe junto com o formulário). Os demais são conferidos no app
  // (problemaDasPreferencias).
  it("presets além do primeiro e tipos ficam com o app, não com as regras", async () => {
    const lista = presets(15);
    lista[14] = { ...lista[14], aliquota: 100 };
    await assertSucceeds(gravarEstado({ presetsImposto: lista }));
    // preferenciasCompletas já descarta tipos inválidos; aqui o dado chega cru, como de um cliente antigo.
    await assertSucceeds(
      gravarEstado({ tiposImposto: tipos(30) }, {}, (estado) => {
        const lista = estado.preferencias.tiposImposto.slice() as unknown as Record<string, unknown>[];
        lista[29] = { nome: 123, aliquota: "x" };
        return { ...estado, preferencias: { ...estado.preferencias, tiposImposto: lista as unknown as TipoImpostoSalvo[] } };
      }),
    );
  });
});
