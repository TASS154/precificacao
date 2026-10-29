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
    impostoPresetId: "padrao-9",
    impostoNome: "Operação — 9%",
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
    impostoNome: "Operação — 9%",
    impostoCnpj: "",
    impostoAliquota: "9",
    impostoBase: "venda",
    presetsImposto: [{ id: "padrao-9", nome: "Operação — 9%", cnpj: "", aliquota: 9, base: "venda" }],
  };
}

export const FONTES: Record<
  Formulario["marketplace"],
  { status: string; vigencia: string; nota: string }
> = {
  shopee: {
    status: "Referência",
    vigencia: "Tarifa de outubro de 2026, consulta em 27/10/2026",
    nota: "A página oficial não estava legível na pesquisa. Confira a tabela no painel antes de fixar o preço.",
  },
  mercadolivre: {
    status: "Referência",
    vigencia: "Papelaria e Envios, consulta em 27/10/2026",
    nota: "Comissão de papelaria e a tabela de peso são fontes secundárias. Confira subcategoria, reputação e simulador da conta.",
  },
  tiktok: {
    status: "Oficial",
    vigencia: "Comissão desde 15/07/2026",
    nota: "A base é o preço depois do desconto da loja e antes do desconto da plataforma. O programa de envio tem teto de R$ 50.",
  },
  shein: {
    status: "Oficial",
    vigencia: "Pedidos criados após 01/03/2026",
    nota: "Papelaria e demais categorias: 18%. O frete não está dentro dessa comissão.",
  },
  temu: {
    status: "Oficial",
    vigencia: "Vendedor local brasileiro, consulta em 27/10/2026",
    nota: "Comissão anunciada de 0%. O preço-base, o preço exibido e a nota fiscal podem ser diferentes.",
  },
  magalu: {
    status: "Contratual",
    vigencia: "Consulta em 27/10/2026",
    nota: "A comissão e o custo fixo dependem do contrato. 18% é referência de notícia, não uma tarifa confirmada de papelaria.",
  },
};
