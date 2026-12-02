import type { Configs, Formulario, Preferencias } from "./types";

export function configsPadrao(): Configs {
  return {
    shopee: { campanhaDestaque: false, comissaoManual: null, tarifaManual: null },
    ml: {
      anuncio: "classico",
      comissao: 11.5,
      comissaoManual: false,
      logistica: "envios",
      reputacao: "verde",
      pesoGramas: 300,
      comprimento: 0,
      largura: 0,
      altura: 0,
      freteManual: null,
      freteZeroConfirmado: false,
      armazenagem: 0,
      envioAoFull: 0,
    },
    tiktok: { programaEnvio: true, comissaoManual: null, tarifaManual: null },
    shein: {
      categoria: "papelaria",
      novoVendedor: false,
      comissaoManual: null,
      frete: null,
      freteZeroConfirmado: false,
    },
    temu: {
      envioElegivel: true,
      frete: null,
      freteZeroConfirmado: false,
      notaIgualPreco: true,
      valorNota: null,
      precoExibido: null,
    },
    magalu: { promocaoNovo: false, comissao: 18, custoFixo: null, frete: null, freteZeroConfirmado: false },
  };
}

export function formularioPadrao(): Formulario {
  return {
    marketplace: "shopee",
    nomeProduto: "",
    produtoId: null,
    custoOrigem: null,
    custoUnitario: "",
    quantidade: "1",
    embalagemKit: "",
    descontoLoja: "",
    descontoPlataforma: "",
    precoAnuncio: "",
    metaLucro: "",
    metaMargem: "",
    metaRetorno: "",
    referencia: "lucro",
    impostoPresetId: "padrao-simples",
    impostoNome: "Simples Nacional",
    impostoCnpj: "",
    impostoAliquota: "9",
    impostoBase: "venda",
    valorNota: "",
    impostosExtras: [],
    despesas: [],
    configs: configsPadrao(),
  };
}

export function preferenciasPadrao(): Preferencias {
  return {
    configs: configsPadrao(),
    impostoNome: "Simples Nacional",
    impostoCnpj: "",
    impostoAliquota: "9",
    impostoBase: "venda",
    presetsImposto: [{ id: "padrao-simples", nome: "Simples Nacional", cnpj: "", aliquota: 9, base: "venda" }],
    tiposImposto: [],
    taxas: {},
    materiais: [],
  };
}

/**
 * Data da última conferência das taxas dos seis marketplaces contra as páginas
 * oficiais (rotina mensal em docs/manutencao.md). Aparece na tela, no bloco
 * "Taxas e logística". Ao atualizar, mude também o nome do bloco de testes em
 * src/domain/engine.test.ts ("parâmetros de ...").
 */
export const TAXAS_CONFERIDAS_EM = "27/10/2026";

export const FONTES: Record<Formulario["marketplace"], { status: string; vigencia: string; nota: string }> = {
  shopee: {
    status: "Referência",
    vigencia: "Tarifa de outubro de 2026, consulta em 27/10/2026",
    nota: "Confira a tabela da sua conta.",
  },
  mercadolivre: {
    status: "Referência",
    vigencia: "Papelaria e Envios, consulta em 27/10/2026",
    nota: "Confira comissão e frete na sua conta.",
  },
  tiktok: {
    status: "Oficial",
    vigencia: "Comissão desde 15/07/2026",
    nota: "Envio com teto de R$ 50.",
  },
  shein: {
    status: "Oficial",
    vigencia: "Pedidos criados após 01/03/2026",
    nota: "Frete à parte da comissão.",
  },
  temu: {
    status: "Oficial",
    vigencia: "Vendedor local brasileiro, consulta em 27/10/2026",
    nota: "Preço, nota e preço exibido podem ser diferentes.",
  },
  magalu: {
    status: "Contratual",
    vigencia: "Consulta em 27/10/2026",
    nota: "Comissão e custo fixo vêm do contrato.",
  },
};
