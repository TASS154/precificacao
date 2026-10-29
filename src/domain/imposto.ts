import type { BaseTributavel, Formulario, ImpostoExtra, Preferencias, PresetImposto, Produto } from "./types";

export const TIPOS_IMPOSTO = [
  "Simples Nacional",
  "Lucro presumido",
  "Lucro real",
  "MEI",
  "ICMS",
  "ISS",
  "PIS/COFINS",
  "IPI",
] as const;

export function tipoDeImposto(nome: string): (typeof TIPOS_IMPOSTO)[number] | "outro" {
  const limpo = nome.trim().toLocaleLowerCase("pt-BR");
  return TIPOS_IMPOSTO.find((tipo) => tipo.toLocaleLowerCase("pt-BR") === limpo) ?? "outro";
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
  const partes = [
    digitos.slice(0, 2),
    digitos.slice(2, 5),
    digitos.slice(5, 8),
    digitos.slice(8, 12),
    digitos.slice(12, 14),
  ];
  let texto = partes[0];
  if (digitos.length > 2) texto += `.${partes[1]}`;
  if (digitos.length > 5) texto += `.${partes[2]}`;
  if (digitos.length > 8) texto += `/${partes[3]}`;
  if (digitos.length > 12) texto += `-${partes[4]}`;
  return texto;
}

export function impostoDaEdicao(form: Pick<Formulario, "impostoPresetId" | "impostoNome" | "impostoCnpj" | "impostoAliquota" | "impostoBase" | "valorNota" | "impostosExtras">): ImpostoEdicao {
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
  if (indice < 0) return [preset, ...lista].slice(0, 15);
  const copia = lista.slice();
  copia[indice] = { ...preset, id: lista[indice].id };
  return copia;
}

export function extrasNumericos(extras: ImpostoExtra[], aliquotaDe: (texto: string) => number | null): { id: string; nome: string; aliquota: number }[] | null {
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
    valorNota: typeof produto.valorNota === "number" ? produto.valorNota.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "",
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
    const aliquota = Number(String(outro?.aliquota ?? "").trim().replace(/\./g, "").replace(",", "."));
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
  };
}
