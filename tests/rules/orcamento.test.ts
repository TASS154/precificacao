// Mede a folga do orçamento de expressões (limite: 1000 por requisição) no
// pior caso de cada documento. As regras não informam quantas expressões uma
// requisição gastou, então somamos blocos de 10 comparações ao pior caso até
// a requisição ser negada e calibramos o custo do bloco numa regra vazia.
// Precisão: um bloco (~60 expressões). Atualize o topo de firestore.rules
// com os números impressos aqui quando as regras mudarem.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc, type Firestore } from "firebase/firestore";
import { afterAll, beforeAll, expect, it } from "vitest";
import { formularioPadrao, preferenciasPadrao } from "../../src/domain/defaults";
import {
  comCarimboEstado,
  comCarimboProduto,
  comCarimboSimulacao,
  estadoParaNuvem,
  produtoParaNuvem,
  simulacaoParaNuvem,
} from "../../src/nuvemDados";
import { formularioCompleto } from "../../src/storage";

const MAX = 60;
const ALVOS: Record<string, string> = {
  vazio: "true",
  produto: "produtoValido(id)",
  simulacao: "simulacaoValida(id)",
  estado: "estadoValido()",
};

let ambiente: RulesTestEnvironment;
beforeAll(async () => {
  let regras = readFileSync(join(__dirname, "..", "..", "firestore.rules"), "utf8").replace(/\r\n/g, "\n");
  const linhas = [`    function pad10() { return ${Array.from({ length: 10 }, () => "request.method == 'create'").join(" && ")}; }`];
  for (const [nome, expr] of Object.entries(ALVOS)) {
    for (let k = 0; k <= MAX; k++) {
      linhas.push(`    match /pad_${nome}_${k}/{id} { allow create: if ${expr}${" && pad10()".repeat(k)}; }`);
    }
  }
  const fim = regras.lastIndexOf("  }\n}");
  regras = regras.slice(0, fim) + linhas.join("\n") + "\n" + regras.slice(fim);
  ambiente = await initializeTestEnvironment({ projectId: "demo-precificar", firestore: { rules: regras } });
});
afterAll(() => ambiente?.cleanup());

it("pior caso de produto, simulação e estado cabe no orçamento com folga", async () => {
  const db = ambiente.unauthenticatedContext().firestore() as unknown as Firestore;
  let n = 0;
  async function maiorK(nome: string, dados: (id: string) => Record<string, unknown>) {
    let lo = 0;
    let hi = MAX;
    let ok = -1;
    while (lo <= hi) {
      const k = (lo + hi) >> 1;
      const id = `d${n++}`;
      try {
        await setDoc(doc(db, `pad_${nome}_${k}`, id), dados(id));
        ok = k;
        lo = k + 1;
      } catch {
        hi = k - 1;
      }
    }
    return ok;
  }

  const linhas = (q: number) => Array.from({ length: q }, (_, i) => ({ id: `l${i}`, descricao: "m", valor: 1 }));
  const produto = (id: string) =>
    comCarimboProduto(
      produtoParaNuvem({
        id,
        nome: "n".repeat(160),
        modo: "ambos",
        materiais: linhas(20),
        outros: linhas(20),
        aquisicao: 1,
        perda: 0,
        embalagem: 0,
        custoUnitario: 1,
        impostoPresetId: "x",
        impostoNome: "n",
        impostoCnpj: "1",
        impostoAliquota: 1,
        impostoBase: "nota",
        valorNota: 1,
        impostosExtras: Array.from({ length: 10 }, (_, i) => ({ id: `x${i}`, nome: "i", aliquota: 1 })),
        kits: Array.from({ length: 10 }, (_, i) => ({ id: `k${i}`, quantidade: i + 2, embalagem: 1, perda: 0 })),
        atualizadoEm: "",
      })!,
    );
  const despesas = Array.from({ length: 20 }, (_, i) => ({
    id: `d${i}`,
    nome: "d",
    tipo: "percentual" as const,
    base: "custo" as const,
    valor: 1,
    ativa: true,
    noRepasse: false,
  }));
  const extras = Array.from({ length: 10 }, (_, i) => ({ id: `e${i}`, nome: "e", aliquota: "1" }));
  const formulario = formularioCompleto({ ...formularioPadrao(), despesas, impostosExtras: extras });
  const simulacao = (id: string) => {
    const s = simulacaoParaNuvem({
      id,
      nome: "x",
      criadaEm: new Date().toISOString(),
      calculadora: "ideal",
      marketplace: "shopee",
      formulario,
      resumo: { precoEfetivo: 1, precoAnuncio: 1, lucro: 1, margem: 1, retorno: 1, repasse: 1 },
    });
    return comCarimboSimulacao(s.dados, s.criada);
  };
  const base = preferenciasPadrao();
  const estado = () =>
    comCarimboEstado(
      estadoParaNuvem({
        formulario,
        preferencias: {
          ...base,
          presetsImposto: Array.from({ length: 15 }, (_, i) => ({ ...base.presetsImposto[0], id: `p${i}` })),
          tiposImposto: Array.from({ length: 30 }, (_, i) => ({ nome: `t${i}`, aliquota: 1 })),
        },
      }),
    );

  const vazio = await maiorK("vazio", () => ({ a: 1 }));
  const custoBloco = 1000 / (vazio + 1);
  const saida = [`blocos sem nada: ${vazio} → cada bloco ≈ ${custoBloco.toFixed(1)} expressões`];
  const folgas: Record<string, number> = {};
  for (const [nome, dados] of [
    ["produto", produto],
    ["simulacao", simulacao],
    ["estado", estado],
  ] as const) {
    const k = await maiorK(nome, dados);
    const folga = (k + 1) * custoBloco;
    saida.push(`${nome} pior caso: cabem mais ${k} blocos → custo ≈ ${Math.round(1000 - folga)} (folga ≈ ${Math.round(folga)})`);
    folgas[nome] = k;
  }
  console.log("\n" + saida.join("\n"));
  // Pelo menos um bloco (~60 expressões) livre em cada pior caso.
  expect(Object.keys(folgas)).toEqual(["produto", "simulacao", "estado"]);
  for (const k of Object.values(folgas)) expect(k).toBeGreaterThanOrEqual(1);
}, 120000);
