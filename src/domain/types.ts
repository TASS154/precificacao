export const MARKETPLACES = [
  { id: "shopee", nome: "Shopee" },
  { id: "mercadolivre", nome: "Mercado Livre" },
  { id: "tiktok", nome: "TikTok Shop" },
  { id: "shein", nome: "Shein" },
  { id: "temu", nome: "Temu" },
  { id: "magalu", nome: "Magalu" },
] as const;

export type MarketplaceId = (typeof MARKETPLACES)[number]["id"];

export type MetaTipo = "lucro" | "margem" | "retorno";

export interface Meta {
  tipo: MetaTipo;
  valor: number;
}

export interface Despesa {
  id: string;
  nome: string;
  tipo: "percentual" | "fixo";
  base: "preco_efetivo" | "preco_anuncio" | "custo" | "repasse";
  valor: number;
  ativa: boolean;
  noRepasse: boolean;
}

export interface ShopeeConfig {
  campanhaDestaque: boolean;
  comissaoManual: number | null;
  tarifaManual: number | null;
}

export interface MlConfig {
  anuncio: "classico" | "premium";
  comissao: number;
  comissaoManual: boolean;
  logistica: "envios" | "full" | "coleta" | "agencia" | "flex" | "proprio";
  reputacao: "verde" | "sem" | "mercadolider" | "outra";
  pesoGramas: number;
  comprimento: number;
  largura: number;
  altura: number;
  freteManual: number | null;
  freteZeroConfirmado: boolean;
  armazenagem: number;
  envioAoFull: number;
}

export interface TikTokConfig {
  programaEnvio: boolean;
  comissaoManual: number | null;
  tarifaManual: number | null;
}

export interface SheinConfig {
  categoria: "papelaria" | "vestuario";
  novoVendedor: boolean;
  comissaoManual: number | null;
  frete: number | null;
  freteZeroConfirmado: boolean;
}

export interface TemuConfig {
  envioElegivel: boolean;
  frete: number | null;
  freteZeroConfirmado: boolean;
  notaIgualPreco: boolean;
  valorNota: number | null;
  precoExibido: number | null;
}

export interface MagaluConfig {
  promocaoNovo: boolean;
  comissao: number | null;
  custoFixo: number | null;
  frete: number | null;
  freteZeroConfirmado: boolean;
}

export interface Configs {
  shopee: ShopeeConfig;
  ml: MlConfig;
  tiktok: TikTokConfig;
  shein: SheinConfig;
  temu: TemuConfig;
  magalu: MagaluConfig;
}

export interface EntradaResolvida extends Configs {
  marketplace: MarketplaceId;
  origem: "efetivo" | "anuncio";
  precoEfetivo: number;
  precoAnuncio: number;
  descontoLoja: number;
  descontoPlataforma: number;
  custoUnitario: number;
  quantidade: number;
  embalagemKit: number;
  impostoAliquota: number;
  impostoBase: BaseTributavel;
  valorNota: number | null;
  impostosExtras: { id: string; nome: string; aliquota: number }[];
  despesas: Despesa[];
  /** Taxas ajustadas pelo usuário (só o que difere do padrão). */
  taxas?: Record<string, number>;
}

export interface Linha {
  id: string;
  rotulo: string;
  valor: number;
  grupo: "plataforma" | "imposto" | "logistica" | "produto" | "despesa";
  noRepasse: boolean;
  observacao?: string;
}

export interface AvisoFaixa {
  limite: string;
  taxaAnterior: string;
  taxaNova: string;
  efeitoLucro: number;
}

export interface Cotacao {
  ok: boolean;
  motivos: string[];
  avisos: string[];
  precoEfetivo: number;
  precoAnuncio: number;
  linhas: Linha[];
  taxasPlataforma: number;
  logistica: number;
  imposto: number;
  custoKit: number;
  outrasDespesas: number;
  repasse: number;
  lucro: number;
  margem: number | null;
  retorno: number | null;
  faixa: string;
  avisoFaixa?: AvisoFaixa;
}

export interface ResultadoIdeal {
  ok: boolean;
  motivos: string[];
  cotacao?: Cotacao;
  precoMinimo?: Cotacao;
  precoOriginalMinimo: number | null;
}

export type ModoCusto = "fabricacao" | "revenda" | "ambos";

export interface ItemCusto {
  id: string;
  descricao: string;
  /** Custo desta linha por unidade do produto. Com material da lista: preço × quantidade. */
  valor: number;
  /** Material da lista de materiais que originou a linha. */
  materialId?: string;
  /** Quanto do material vai em cada unidade do produto. */
  quantidade?: number;
}

export interface Material {
  id: string;
  nome: string;
  /** Unidade de compra: "un", "m", "kg", "folha"... */
  unidade: string;
  /** Preço de uma unidade. */
  preco: number;
}

export interface Produto {
  id: string;
  nome: string;
  modo: ModoCusto;
  materiais: ItemCusto[];
  aquisicao: number;
  outros: ItemCusto[];
  perda: number;
  embalagem: number;
  custoUnitario: number;
  impostoPresetId?: string;
  impostoNome?: string;
  impostoCnpj?: string;
  impostoAliquota?: number;
  impostoBase?: BaseTributavel;
  valorNota?: number;
  impostosExtras?: { id: string; nome: string; aliquota: number }[];
  /** Kits do mesmo produto (3, 5, 10 un.), cada um com a própria embalagem e perda. */
  kits?: KitProduto[];
  atualizadoEm: string;
}

export interface KitProduto {
  id: string;
  quantidade: number;
  /** Embalagem do kit inteiro; substitui a embalagem unitária. */
  embalagem: number;
  /** Perda em % (quase sempre 0 em kit). */
  perda: number;
}

export interface SimulacaoSalva {
  id: string;
  nome: string;
  criadaEm: string;
  calculadora: "ideal" | "lucro";
  marketplace: MarketplaceId;
  formulario: Formulario;
  resumo: {
    precoEfetivo: number;
    precoAnuncio: number;
    lucro: number;
    margem: number | null;
    retorno: number | null;
    repasse: number;
  };
}

export type BaseTributavel = "venda" | "nota";

export interface PresetImposto {
  id: string;
  nome: string;
  cnpj: string;
  aliquota: number;
  base: BaseTributavel;
}

export interface ImpostoExtra {
  id: string;
  nome: string;
  aliquota: string;
}

export interface Formulario {
  marketplace: MarketplaceId;
  nomeProduto: string;
  produtoId: string | null;
  custoOrigem: number | null;
  custoUnitario: string;
  quantidade: string;
  embalagemKit: string;
  descontoLoja: string;
  descontoPlataforma: string;
  precoAnuncio: string;
  metaLucro: string;
  metaMargem: string;
  metaRetorno: string;
  referencia: MetaTipo;
  impostoPresetId: string | null;
  impostoNome: string;
  impostoCnpj: string;
  impostoAliquota: string;
  impostoBase: BaseTributavel;
  valorNota: string;
  impostosExtras: ImpostoExtra[];
  despesas: Despesa[];
  configs: Configs;
}

export interface TipoImpostoSalvo {
  nome: string;
  aliquota: number;
}

export interface Preferencias {
  configs: Configs;
  impostoNome: string;
  impostoCnpj: string;
  impostoAliquota: string;
  impostoBase: BaseTributavel;
  presetsImposto: PresetImposto[];
  tiposImposto: TipoImpostoSalvo[];
  /** Taxas dos marketplaces que o usuário alterou (só o que difere do padrão). */
  taxas: Record<string, number>;
  /** Lista de materiais reutilizáveis nos produtos. */
  materiais: Material[];
}

export interface BancoLocal {
  produtos: Produto[];
  simulacoes: SimulacaoSalva[];
  preferencias: Preferencias;
  formulario: Formulario;
}

export interface CustoCalculado {
  ok: boolean;
  motivo?: string;
  sujeitos: number;
  ajustado: number;
  embalagem: number;
  unitario: number;
}
