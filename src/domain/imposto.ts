import { LIMITES } from "./limites";
import type { BaseTributavel, Formulario, ImpostoExtra, Preferencias, PresetImposto, Produto, TipoImpostoSalvo } from "./types";

/** Hipóteses editáveis para precificação — não substituem o contador. */
export const TIPOS_IMPOSTO = [
  { nome: "Simples Nacional", aliquota: 9, nota: "Anexo I comércio: faixa inicial 4%; 9% é hipótese de faixa intermediária." },
  {
    nome: "Lucro presumido",
    aliquota: 5.93,
    nota: "PIS 0,65% + COFINS 3% + IRPJ/CSLL sobre presunção de comércio (~2,28%). ICMS/ISS à parte.",
  },
  { nome: "Lucro real", aliquota: 9.25, nota: "PIS 1,65% + COFINS 7,6% sobre receita (não cumulativo). IRPJ/CSLL incidem sobre o lucro." },
  { nome: "MEI", aliquota: 0, nota: "MEI paga DAS fixo, não percentual sobre a venda. Use 0 e ajuste se quiser provisionar." },
  { nome: "ICMS", aliquota: 18, nota: "Alíquota interna comum em vários estados para mercadorias; varia por UF e NCM." },
  { nome: "ISS", aliquota: 5, nota: "Municipal; faixas usuais entre 2% e 5%." },
  { nome: "PIS/COFINS", aliquota: 3.65, nota: "Regime cumulativo (presumido): 0,65% + 3%. No lucro real não cumulativo soma 9,25%." },
  { nome: "IPI", aliquota: 10, nota: "Varia muito por NCM; 10% é só ponto de partida editável." },
] as const;

export type NomeTipoPadrao = (typeof TIPOS_IMPOSTO)[number]["nome"];

export function aliquotaDoTipo(nome: string, extras: TipoImpostoSalvo[] = []): number | null {
  const limpo = nome.trim().toLocaleLowerCase("pt-BR");
  const padrao = TIPOS_IMPOSTO.find((tipo) => tipo.nome.toLocaleLowerCase("pt-BR") === limpo);
  if (padrao) return padrao.aliquota;
  const salvo = extras.find((tipo) => tipo.nome.trim().toLocaleLowerCase("pt-BR") === limpo);
  return salvo ? salvo.aliquota : null;
}

export function tipoDeImposto(nome: string, extras: TipoImpostoSalvo[] = []): string | "outro" {
  const limpo = nome.trim().toLocaleLowerCase("pt-BR");
  if (!limpo) return "outro";
  if (TIPOS_IMPOSTO.some((tipo) => tipo.nome.toLocaleLowerCase("pt-BR") === limpo)) return nome.trim();
  if (extras.some((tipo) => tipo.nome.trim().toLocaleLowerCase("pt-BR") === limpo)) return nome.trim();
  return "outro";
}

export function listaTiposImposto(extras: TipoImpostoSalvo[] = []): TipoImpostoSalvo[] {
  const vistos = new Set<string>();
  const saida: TipoImpostoSalvo[] = [];
  for (const tipo of TIPOS_IMPOSTO) {
    const chave = tipo.nome.toLocaleLowerCase("pt-BR");
    vistos.add(chave);
    saida.push({ nome: tipo.nome, aliquota: tipo.aliquota });
  }
  for (const tipo of extras) {
    const nome = tipo.nome.trim();
    if (!nome) continue;
    const chave = nome.toLocaleLowerCase("pt-BR");
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    saida.push({ nome, aliquota: tipo.aliquota });
  }
  return saida;
}

export function incluirTipoImposto(lista: TipoImpostoSalvo[], tipo: TipoImpostoSalvo): TipoImpostoSalvo[] {
  const nome = tipo.nome.trim();
  if (!nome) return lista;
  if (TIPOS_IMPOSTO.some((item) => item.nome.toLocaleLowerCase("pt-BR") === nome.toLocaleLowerCase("pt-BR"))) {
    return lista;
  }
  const chave = nome.toLocaleLowerCase("pt-BR");
  const indice = lista.findIndex((item) => item.nome.trim().toLocaleLowerCase("pt-BR") === chave);
  const item = { nome, aliquota: tipo.aliquota };
  if (indice < 0) return [item, ...lista].slice(0, LIMITES.tipos);
  const copia = lista.slice();
  copia[indice] = item;
  return copia;
}

export function excluirTipoImposto(lista: TipoImpostoSalvo[], nome: string): TipoImpostoSalvo[] {
  const chave = nome.trim().toLocaleLowerCase("pt-BR");
  if (!chave) return lista;
  return lista.filter((item) => item.nome.trim().toLocaleLowerCase("pt-BR") !== chave);
}

export function excluirPreset(lista: PresetImposto[], id: string): PresetImposto[] {
  return lista.filter((item) => item.id !== id);
}

export function textoAliquota(valor: number): string {
  return String(valor).replace(".", ",");
}

export interface ImpostoEdicao {
  presetId: string | null;
  nome: string;
  cnpj: string;
  aliquota: string;
  base: BaseTributavel;
  valorNota: string;
  extras: ImpostoExtra[];
}

export function digitosCnpj(valor: string): string {
  return valor.replace(/\D/g, "").slice(0, 14);
}

export function cnpjCompleto(valor: string): boolean {
  const digitos = digitosCnpj(valor);
  return digitos.length === 0 || digitos.length === 14;
}

export function mascaraCnpj(valor: string): string {
  const digitos = digitosCnpj(valor);
  const partes = [digitos.slice(0, 2), digitos.slice(2, 5), digitos.slice(5, 8), digitos.slice(8, 12), digitos.slice(12, 14)];
  let texto = partes[0];
  if (digitos.length > 2) texto += `.${partes[1]}`;
  if (digitos.length > 5) texto += `.${partes[2]}`;
  if (digitos.length > 8) texto += `/${partes[3]}`;
  if (digitos.length > 12) texto += `-${partes[4]}`;
  return texto;
}

export function impostoDaEdicao(
  form: Pick<
    Formulario,
    "impostoPresetId" | "impostoNome" | "impostoCnpj" | "impostoAliquota" | "impostoBase" | "valorNota" | "impostosExtras"
  >,
): ImpostoEdicao {
  return {
    presetId: form.impostoPresetId,
    nome: form.impostoNome,
    cnpj: form.impostoCnpj,
    aliquota: form.impostoAliquota,
    base: form.impostoBase,
    valorNota: form.valorNota,
    extras: form.impostosExtras,
  };
}

export function normalizarPreset(parcial: Partial<PresetImposto> & Pick<PresetImposto, "id" | "nome" | "aliquota">): PresetImposto {
  return {
    id: parcial.id,
    nome: parcial.nome,
    cnpj: digitosCnpj(parcial.cnpj ?? ""),
    aliquota: parcial.aliquota,
    base: parcial.base === "nota" ? "nota" : "venda",
  };
}

export function incluirPreset(lista: PresetImposto[], preset: PresetImposto): PresetImposto[] {
  const nome = preset.nome.trim().toLocaleLowerCase("pt-BR");
  const indice = lista.findIndex((item) => item.id === preset.id || item.nome.trim().toLocaleLowerCase("pt-BR") === nome);
  if (indice < 0) return [preset, ...lista].slice(0, LIMITES.presets);
  const copia = lista.slice();
  copia[indice] = { ...preset, id: lista[indice].id };
  return copia;
}

export function extrasNumericos(
  extras: ImpostoExtra[],
  aliquotaDe: (texto: string) => number | null,
): { id: string; nome: string; aliquota: number }[] | null {
  const saida: { id: string; nome: string; aliquota: number }[] = [];
  for (const item of extras) {
    const aliquota = aliquotaDe(item.aliquota);
    if (aliquota == null || aliquota < 0 || aliquota >= 100) return null;
    saida.push({ id: item.id, nome: item.nome.trim(), aliquota });
  }
  return saida;
}

export function aplicarImpostoNoProduto(
  produto: Produto,
  imposto: {
    presetId: string | null;
    nome: string;
    cnpj: string;
    aliquota: number;
    base: BaseTributavel;
    valorNota: number | null;
    extras: { id: string; nome: string; aliquota: number }[];
  },
): Produto {
  return {
    ...produto,
    impostoNome: imposto.nome.trim(),
    impostoCnpj: digitosCnpj(imposto.cnpj),
    impostoAliquota: imposto.aliquota,
    impostoBase: imposto.base,
    impostosExtras: imposto.extras,
    ...(imposto.presetId ? { impostoPresetId: imposto.presetId } : { impostoPresetId: undefined }),
    ...(imposto.valorNota == null ? { valorNota: undefined } : { valorNota: imposto.valorNota }),
  };
}

export function formularioDoProduto(form: Formulario, produto: Produto): Formulario {
  if (typeof produto.impostoAliquota !== "number") return { ...form, produtoId: produto.id, nomeProduto: produto.nome };
  return {
    ...form,
    produtoId: produto.id,
    nomeProduto: produto.nome,
    impostoPresetId: produto.impostoPresetId ?? null,
    impostoNome: produto.impostoNome ?? "",
    impostoCnpj: produto.impostoCnpj ?? "",
    impostoAliquota: String(produto.impostoAliquota).replace(".", ","),
    impostoBase: produto.impostoBase === "nota" ? "nota" : "venda",
    valorNota:
      typeof produto.valorNota === "number"
        ? produto.valorNota.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : "",
    impostosExtras: Array.isArray(produto.impostosExtras)
      ? produto.impostosExtras.map((item) => ({
          id: item.id,
          nome: item.nome,
          aliquota: String(item.aliquota).replace(".", ","),
        }))
      : form.impostosExtras,
  };
}

export function impostoDiverge(form: Formulario, produto: Produto | null): boolean {
  if (!produto || typeof produto.impostoAliquota !== "number") return false;
  const atual = Number(String(form.impostoAliquota).trim().replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(atual) || Math.abs(atual - produto.impostoAliquota) > 0.001) return true;
  if ((produto.impostoNome ?? "") !== form.impostoNome.trim()) return true;
  if (digitosCnpj(produto.impostoCnpj ?? "") !== digitosCnpj(form.impostoCnpj)) return true;
  if ((produto.impostoBase ?? "venda") !== form.impostoBase) return true;
  const extras = produto.impostosExtras ?? [];
  if (!Array.isArray(produto.impostosExtras)) return false;
  if (extras.length !== form.impostosExtras.length) return true;
  return extras.some((item, indice) => {
    const outro = form.impostosExtras[indice];
    const aliquota = Number(
      String(outro?.aliquota ?? "")
        .trim()
        .replace(/\./g, "")
        .replace(",", "."),
    );
    return item.nome !== (outro?.nome ?? "").trim() || !Number.isFinite(aliquota) || Math.abs(item.aliquota - aliquota) > 0.001;
  });
}

export function preferenciaDoImposto(preferencias: Preferencias, preset: PresetImposto): Preferencias {
  return {
    ...preferencias,
    impostoNome: preset.nome,
    impostoCnpj: preset.cnpj,
    impostoAliquota: String(preset.aliquota).replace(".", ","),
    impostoBase: preset.base,
    presetsImposto: incluirPreset(preferencias.presetsImposto, preset),
    tiposImposto: incluirTipoImposto(preferencias.tiposImposto, { nome: preset.nome, aliquota: preset.aliquota }),
  };
}
