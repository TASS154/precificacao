// Dados por usuário (Fase 3) nas duas etapas das regras.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, type Firestore } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { formularioPadrao, preferenciasPadrao } from "../../src/domain/defaults";
import type { Produto, SimulacaoSalva } from "../../src/domain/types";
import {
  comCarimboEstado,
  comCarimboProduto,
  comCarimboSimulacao,
  estadoParaNuvem,
  produtoParaNuvem,
  simulacaoParaNuvem,
} from "../../src/nuvemDados";

const raiz = join(__dirname, "..", "..");

function produto(id = "p1", parcial: Partial<Produto> = {}): Produto {
  return {
    id,
    nome: "Caderno",
    modo: "revenda",
    materiais: [],
    aquisicao: 10,
    outros: [],
    perda: 0,
    embalagem: 0,
    custoUnitario: 10,
    atualizadoEm: new Date().toISOString(),
    ...parcial,
  };
}

function simulacao(id = "s1"): SimulacaoSalva {
  return {
    id,
    nome: "Caderno — Shopee",
    criadaEm: new Date().toISOString(),
    calculadora: "ideal",
    marketplace: "shopee",
    formulario: formularioPadrao(),
    resumo: { precoEfetivo: 50, precoAnuncio: 50, lucro: 10, margem: 20, retorno: 100, repasse: 40 },
  };
}

const estado = () => comCarimboEstado(estadoParaNuvem({ formulario: formularioPadrao(), preferencias: preferenciasPadrao() }));
const dadosProduto = (p: Produto) => comCarimboProduto(produtoParaNuvem(p)!);
const dadosSimulacao = (s: SimulacaoSalva) => {
  const { dados, criada } = simulacaoParaNuvem(s);
  return comCarimboSimulacao(dados, criada);
};

for (const [etapa, arquivo] of [
  ["A", "firestore.rules"],
  ["B", "firestore.rules.etapa-b"],
] as const) {
  describe(`etapa ${etapa} (${arquivo})`, () => {
    let ambiente: RulesTestEnvironment;
    let ana: Firestore;
    let bia: Firestore;
    let anonimo: Firestore;

    beforeAll(async () => {
      ambiente = await initializeTestEnvironment({
        projectId: `demo-precificar-${etapa.toLowerCase()}`,
        firestore: { rules: readFileSync(join(raiz, arquivo), "utf8") },
      });
    });
    afterAll(async () => ambiente?.cleanup());
    beforeEach(async () => {
      await ambiente.clearFirestore();
      ana = ambiente.authenticatedContext("ana").firestore() as unknown as Firestore;
      bia = ambiente.authenticatedContext("bia").firestore() as unknown as Firestore;
      anonimo = ambiente.unauthenticatedContext().firestore() as unknown as Firestore;
    });

    it("dona grava, lê e apaga os próprios dados", async () => {
      await assertSucceeds(setDoc(doc(ana, "usuarios/ana/estado/atual"), estado()));
      await assertSucceeds(setDoc(doc(ana, "usuarios/ana/produtos/p1"), dadosProduto(produto())));
      await assertSucceeds(setDoc(doc(ana, "usuarios/ana/simulacoes/s1"), dadosSimulacao(simulacao())));
      await assertSucceeds(getDoc(doc(ana, "usuarios/ana/estado/atual")));
      await assertSucceeds(getDocs(collection(ana, "usuarios/ana/produtos")));
      await assertSucceeds(getDocs(collection(ana, "usuarios/ana/simulacoes")));
      await assertSucceeds(deleteDoc(doc(ana, "usuarios/ana/produtos/p1")));
      await assertSucceeds(deleteDoc(doc(ana, "usuarios/ana/simulacoes/s1")));
    });

    it("usuária A não lê nem escreve nos dados de B", async () => {
      await ambiente.withSecurityRulesDisabled(async (ctx) => {
        const admin = ctx.firestore() as unknown as Firestore;
        await setDoc(doc(admin, "usuarios/bia/produtos/p1"), { qualquer: true });
        await setDoc(doc(admin, "usuarios/bia/estado/atual"), { qualquer: true });
      });
      await assertFails(getDoc(doc(ana, "usuarios/bia/estado/atual")));
      await assertFails(getDocs(collection(ana, "usuarios/bia/produtos")));
      await assertFails(setDoc(doc(ana, "usuarios/bia/produtos/p2"), dadosProduto(produto("p2"))));
      await assertFails(setDoc(doc(ana, "usuarios/bia/estado/atual"), estado()));
      await assertFails(deleteDoc(doc(ana, "usuarios/bia/produtos/p1")));
      await assertFails(setDoc(doc(ana, "usuarios/bia/simulacoes/s1"), dadosSimulacao(simulacao())));
      // e B continua com acesso aos próprios
      await assertSucceeds(getDoc(doc(bia, "usuarios/bia/estado/atual")));
    });

    it("sem login não lê nem escreve dados de usuário", async () => {
      await assertFails(getDoc(doc(anonimo, "usuarios/ana/estado/atual")));
      await assertFails(getDocs(collection(anonimo, "usuarios/ana/produtos")));
      await assertFails(setDoc(doc(anonimo, "usuarios/ana/produtos/p1"), dadosProduto(produto())));
    });

    it("pior caso de produto cabe no orçamento também no caminho do dono", async () => {
      const linhas = Array.from({ length: 20 }, (_, i) => ({ id: `l${i}`, descricao: "m", valor: 1 }));
      const extras = Array.from({ length: 10 }, (_, i) => ({ id: `x${i}`, nome: "ISS", aliquota: 1 }));
      await assertSucceeds(
        setDoc(
          doc(ana, "usuarios/ana/produtos/p1"),
          dadosProduto(produto("p1", { modo: "ambos", materiais: linhas, outros: linhas, impostosExtras: extras, impostoAliquota: 6 })),
        ),
      );
    });

    it("as validações valem no caminho do usuário", async () => {
      const linhas = Array.from({ length: 21 }, (_, i) => ({ id: `l${i}`, descricao: "m", valor: 1 }));
      await assertFails(setDoc(doc(ana, "usuarios/ana/produtos/p1"), dadosProduto(produto("p1", { materiais: linhas }))));
      await assertFails(setDoc(doc(ana, "usuarios/ana/produtos/p1"), dadosProduto(produto("p1", { nome: "n".repeat(161) }))));
      await assertFails(setDoc(doc(ana, "usuarios/ana/produtos/outro-id"), dadosProduto(produto("p1"))));
      await assertFails(setDoc(doc(ana, "usuarios/ana/estado/outro"), estado()));
      await assertFails(deleteDoc(doc(ana, "usuarios/ana/estado/atual")));
    });

    it("o resto do banco é negado", async () => {
      await assertFails(getDoc(doc(ana, "qualquer/coisa")));
      await assertFails(setDoc(doc(ana, "qualquer/coisa"), { a: 1 }));
      await assertFails(getDoc(doc(ana, "usuarios/ana")));
    });

    if (etapa === "A") {
      it("caminho antigo continua como antes (app publicado segue funcionando)", async () => {
        await assertSucceeds(getDoc(doc(anonimo, "precificacao/catalogo")));
        await assertSucceeds(setDoc(doc(anonimo, "precificacao/catalogo"), estado()));
        await assertSucceeds(setDoc(doc(anonimo, "precificacao/catalogo/produtos/p1"), dadosProduto(produto())));
        await assertSucceeds(deleteDoc(doc(anonimo, "precificacao/catalogo/produtos/p1")));
        await assertSucceeds(setDoc(doc(anonimo, "precificacao/catalogo/simulacoes/s1"), dadosSimulacao(simulacao())));
        await assertSucceeds(getDoc(doc(anonimo, "precificacao/catalogo/visitantes/v1")));
      });
    } else {
      it("caminho antigo fica somente leitura e visitantes some", async () => {
        await ambiente.withSecurityRulesDisabled(async (ctx) => {
          const admin = ctx.firestore() as unknown as Firestore;
          await setDoc(doc(admin, "precificacao/catalogo/produtos/p1"), dadosProduto(produto()));
          await setDoc(doc(admin, "precificacao/catalogo/visitantes/v1"), { nome: "Fulano" });
        });
        await assertSucceeds(getDoc(doc(anonimo, "precificacao/catalogo")));
        await assertSucceeds(getDocs(collection(ana, "precificacao/catalogo/produtos")));
        await assertFails(setDoc(doc(anonimo, "precificacao/catalogo"), estado()));
        await assertFails(setDoc(doc(ana, "precificacao/catalogo/produtos/p2"), dadosProduto(produto("p2"))));
        await assertFails(deleteDoc(doc(ana, "precificacao/catalogo/produtos/p1")));
        await assertFails(setDoc(doc(ana, "precificacao/catalogo/simulacoes/s1"), dadosSimulacao(simulacao())));
        await assertFails(getDoc(doc(anonimo, "precificacao/catalogo/visitantes/v1")));
        await assertFails(getDocs(collection(ana, "precificacao/catalogo/visitantes")));
      });
    }
  });
}
