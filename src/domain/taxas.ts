// Taxas dos marketplaces que o próprio usuário pode ajustar no Menu.
//
// Os valores de fábrica ficam aqui (uma só lista, usada pelo cálculo e pela
// tela). O que o usuário muda é guardado à parte, só o que difere do padrão,
// em Preferencias.taxas: { "shopee.f1.comissao": 22 }. Assim, quando o app
// atualiza um valor de fábrica, quem nunca mexeu nele recebe o novo.
import type { MarketplaceId } from "./types";

export type UnidadeTaxa = "%" | "R$";

export interface CampoTaxa {
  chave: string;
  marketplace: MarketplaceId;
  /** Título do bloco na tela. */
  grupo: string;
  rotulo: string;
  padrao: number;
  unidade: UnidadeTaxa;
}

export type TaxasPersonalizadas = Record<string, number>;

const campo = (
  marketplace: MarketplaceId,
  chave: string,
  grupo: string,
  rotulo: string,
  padrao: number,
  unidade: UnidadeTaxa,
): CampoTaxa => ({ chave, marketplace, grupo, rotulo, padrao, unidade });

export const CAMPOS_TAXAS: CampoTaxa[] = [
  campo("shopee", "shopee.f0.comissao", "Abaixo de R$ 9,00", "Comissão", 20, "%"),
  campo("shopee", "shopee.f0.tarifa", "Abaixo de R$ 9,00", "Tarifa sobre o preço", 50, "%"),
  campo("shopee", "shopee.f1.comissao", "R$ 9,00 a R$ 79,99", "Comissão", 20, "%"),
  campo("shopee", "shopee.f1.tarifa", "R$ 9,00 a R$ 79,99", "Tarifa por item", 4.5, "R$"),
  campo("shopee", "shopee.f2.comissao", "R$ 80,00 a R$ 99,99", "Comissão", 14, "%"),
  campo("shopee", "shopee.f2.tarifa", "R$ 80,00 a R$ 99,99", "Tarifa por item", 16, "R$"),
  campo("shopee", "shopee.f3.comissao", "R$ 100,00 a R$ 199,99", "Comissão", 14, "%"),
  campo("shopee", "shopee.f3.tarifa", "R$ 100,00 a R$ 199,99", "Tarifa por item", 20, "R$"),
  campo("shopee", "shopee.f4.comissao", "R$ 200,00 ou mais", "Comissão", 14, "%"),
  campo("shopee", "shopee.f4.tarifa", "R$ 200,00 ou mais", "Tarifa por item", 26, "R$"),
  campo("shopee", "shopee.campanha", "Campanha de destaque", "Taxa da campanha", 3.5, "%"),

  campo("mercadolivre", "ml.classico", "Comissão por tipo de anúncio", "Clássico", 11.5, "%"),
  campo("mercadolivre", "ml.premium", "Comissão por tipo de anúncio", "Premium", 16.5, "%"),

  campo("tiktok", "tiktok.baixo.comissao", "Abaixo de R$ 50,00", "Comissão", 10, "%"),
  campo("tiktok", "tiktok.baixo.tarifa", "Abaixo de R$ 50,00", "Tarifa por item", 4, "R$"),
  campo("tiktok", "tiktok.alto.comissao", "R$ 50,00 ou mais", "Comissão", 6, "%"),
  campo("tiktok", "tiktok.alto.tarifa", "R$ 50,00 ou mais", "Tarifa por item", 6, "R$"),
  campo("tiktok", "tiktok.programa", "Programa de envio", "Taxa sobre o preço", 6, "%"),
  campo("tiktok", "tiktok.teto", "Programa de envio", "Teto da taxa", 50, "R$"),

  campo("shein", "shein.papelaria", "Comissão por categoria", "Papelaria e demais", 18, "%"),
  campo("shein", "shein.vestuario", "Comissão por categoria", "Vestuário feminino", 20, "%"),
];

export const TAXAS_PADRAO: Readonly<Record<string, number>> = Object.fromEntries(CAMPOS_TAXAS.map((item) => [item.chave, item.padrao]));

const UNIDADES: Readonly<Record<string, UnidadeTaxa>> = Object.fromEntries(CAMPOS_TAXAS.map((item) => [item.chave, item.unidade]));

/** Maior número de ajustes que cabe no documento (e nas regras do Firestore). */
export const MAXIMO_TAXAS = CAMPOS_TAXAS.length;

/** Valor em uso: o ajuste do usuário, ou o padrão. Aceita o resultado como porcentagem (20) ou valor (4,5). */
export function taxa(taxas: TaxasPersonalizadas | undefined, chave: string): number {
  const ajustada = taxas?.[chave];
  return typeof ajustada === "number" && Number.isFinite(ajustada) ? ajustada : TAXAS_PADRAO[chave];
}

function valorValido(chave: string, valor: unknown): valor is number {
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor < 0) return false;
  return UNIDADES[chave] === "%" ? valor < 100 : valor <= 100_000;
}

/** Descarta chaves que não existem, valores fora da faixa e ajustes iguais ao padrão. */
export function taxasCompletas(bruto: unknown): TaxasPersonalizadas {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return {};
  const saida: TaxasPersonalizadas = {};
  for (const [chave, valor] of Object.entries(bruto as Record<string, unknown>)) {
    if (chave in TAXAS_PADRAO && valorValido(chave, valor) && valor !== TAXAS_PADRAO[chave]) saida[chave] = valor;
  }
  return saida;
}

export function problemaDasTaxas(bruto: unknown): string | null {
  if (bruto == null) return null;
  if (typeof bruto !== "object" || Array.isArray(bruto)) return "taxas inválidas";
  for (const [chave, valor] of Object.entries(bruto as Record<string, unknown>)) {
    if (!(chave in TAXAS_PADRAO)) return `taxa desconhecida “${chave}”`;
    if (!valorValido(chave, valor)) return `valor inválido na taxa “${chave}”`;
  }
  return null;
}

/** Quantos ajustes do usuário existem em um marketplace. */
export function ajustesDoMarketplace(taxas: TaxasPersonalizadas | undefined, marketplace: MarketplaceId): number {
  return CAMPOS_TAXAS.filter((item) => item.marketplace === marketplace && taxas && item.chave in taxas).length;
}
