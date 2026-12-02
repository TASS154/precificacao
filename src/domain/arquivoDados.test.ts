import { describe, expect, it } from "vitest";
import { aplicarImportacao, exportarDados, lerArquivoDados, nomeDoArquivo } from "./arquivoDados";
import { montarResumo, textoDoResumo } from "./compartilhar";
import { cotar } from "./engine";
import { configsPadrao } from "./defaults";
import { bancoInicial } from "../storage";
import type { BancoLocal, EntradaResolvida, Produto } from "./types";

function produto(id: string, nome: string, atualizadoEm = "2026-01-01T00:00:00.000Z"): Produto {
  return {
    id,
    nome,
    modo: "revenda",
    materiais: [],
    aquisicao: 10,
    outros: [],
    perda: 0,
    embalagem: 0,
    custoUnitario: 10,
    atualizadoEm,
  };
}

function bancoCom(produtos: Produto[]): BancoLocal {
  const banco = bancoInicial();
  return {
    ...banco,
    produtos,
    preferencias: {
      ...banco.preferencias,
      taxas: { "ml.classico": 13 },
      materiais: [{ id: "m1", nome: "Fita", unidade: "m", preco: 2 }],
    },
  };
}

describe("exportar e importar", () => {
  it("ida e volta mantém produtos, taxas e materiais", () => {
    const original = bancoCom([produto("a", "Caderno")]);
    const texto = JSON.stringify(exportarDados(original));
    const lido = lerArquivoDados(texto);
    expect(lido.ok).toBe(true);
    if (!lido.ok) return;
    expect(lido.dados.produtos).toEqual(original.produtos);
    expect(lido.dados.preferencias.taxas).toEqual({ "ml.classico": 13 });
    expect(lido.dados.preferencias.materiais).toHaveLength(1);
    expect(lido.resumo).toMatchObject({ produtos: 1, materiais: 1, taxas: 1 });
  });

  it("recusa arquivo que não é do app, de versão futura ou com dado inválido", () => {
    expect(lerArquivoDados("não é json")).toMatchObject({ ok: false });
    expect(lerArquivoDados(JSON.stringify({ qualquer: 1 }))).toMatchObject({ ok: false });
    const futuro = { ...exportarDados(bancoCom([])), formato: 99 };
    expect(lerArquivoDados(JSON.stringify(futuro))).toMatchObject({ ok: false, motivo: expect.stringContaining("mais nova") });
    const ruim = exportarDados(bancoCom([produto("a", "Ok")]));
    (ruim.produtos[0] as { nome: string }).nome = "";
    expect(lerArquivoDados(JSON.stringify(ruim))).toMatchObject({ ok: false });
  });

  it("mesclar soma sem apagar e vale o mais recente; substituir troca tudo", () => {
    const atual = bancoCom([produto("a", "Antigo", "2026-01-01T00:00:00.000Z"), produto("b", "Só aqui")]);
    const importado = bancoCom([produto("a", "Novo", "2026-06-01T00:00:00.000Z"), produto("c", "Só no arquivo")]);
    const mesclado = aplicarImportacao(atual, importado, "mesclar");
    expect(mesclado.produtos.map((item) => item.nome).sort()).toEqual(["Novo", "Só aqui", "Só no arquivo"]);
    expect(aplicarImportacao(atual, importado, "substituir").produtos.map((item) => item.id)).toEqual(["a", "c"]);
  });

  it("nome do arquivo leva a data", () => {
    expect(nomeDoArquivo(new Date(2026, 11, 2))).toBe("precificar-2026-12-02.json");
  });
});

describe("compartilhar", () => {
  const entrada: EntradaResolvida = {
    ...configsPadrao(),
    marketplace: "shopee",
    origem: "anuncio",
    precoEfetivo: 50,
    precoAnuncio: 50,
    descontoLoja: 0,
    descontoPlataforma: 0,
    custoUnitario: 10,
    quantidade: 1,
    embalagemKit: 0,
    impostoAliquota: 9,
    impostoBase: "venda",
    valorNota: null,
    impostosExtras: [],
    despesas: [{ id: "d", nome: "Comissão da loja", tipo: "percentual", base: "repasse", valor: 10, ativa: true, noRepasse: false }],
  };

  it("por padrão não mostra custo do produto nem despesas internas", () => {
    const cotacao = cotar(entrada);
    const texto = textoDoResumo(
      montarResumo(cotacao, { nomeProduto: "Caderno", marketplace: "shopee", calculadora: "lucro", incluirCustos: false }),
    );
    expect(texto).toContain("*Caderno* · Shopee");
    expect(texto).toContain("Preço do anúncio: *R$");
    expect(texto).toContain("Comissão 20%");
    expect(texto).not.toMatch(/Custo do produto|Comissão da loja/);
  });

  it("com a opção marcada inclui custo e despesas", () => {
    const cotacao = cotar(entrada);
    const texto = textoDoResumo(
      montarResumo(cotacao, { nomeProduto: "Caderno", marketplace: "shopee", calculadora: "lucro", incluirCustos: true }),
    );
    expect(texto).toMatch(/Comissão da loja/);
  });
});
