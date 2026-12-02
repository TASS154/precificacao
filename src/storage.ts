import { formularioPadrao, preferenciasPadrao } from "./domain/defaults";
import { normalizarPreset } from "./domain/imposto";
import { taxasCompletas } from "./domain/taxas";
import type { BancoLocal, Configs, Formulario, Material, Preferencias } from "./domain/types";

const CHAVE = "precificar.v1";

function configsCompletas(parcial?: Partial<Configs>): Configs {
  const base = preferenciasPadrao().configs;
  return {
    shopee: { ...base.shopee, ...parcial?.shopee },
    ml: { ...base.ml, ...parcial?.ml },
    tiktok: { ...base.tiktok, ...parcial?.tiktok },
    shein: { ...base.shein, ...parcial?.shein },
    temu: { ...base.temu, ...parcial?.temu },
    magalu: { ...base.magalu, ...parcial?.magalu },
  };
}

export function formularioCompleto(parcial?: Partial<Formulario>): Formulario {
  const base = formularioPadrao();
  return {
    ...base,
    ...parcial,
    despesas: parcial?.despesas ?? [],
    impostosExtras: parcial?.impostosExtras ?? [],
    impostoPresetId: parcial?.impostoPresetId ?? base.impostoPresetId,
    impostoCnpj: parcial?.impostoCnpj ?? base.impostoCnpj,
    impostoBase: parcial?.impostoBase === "nota" ? "nota" : "venda",
    valorNota: parcial?.valorNota ?? base.valorNota,
    configs: configsCompletas(parcial?.configs),
  };
}

export function preferenciasCompletas(parcial?: Partial<Preferencias>): Preferencias {
  const base = preferenciasPadrao();
  return {
    ...base,
    ...parcial,
    impostoCnpj: parcial?.impostoCnpj ?? base.impostoCnpj,
    impostoBase: parcial?.impostoBase === "nota" ? "nota" : "venda",
    presetsImposto: (parcial?.presetsImposto?.length ? parcial.presetsImposto : base.presetsImposto).map((item) => normalizarPreset(item)),
    tiposImposto: Array.isArray(parcial?.tiposImposto)
      ? parcial.tiposImposto
          .filter((item) => item && typeof item.nome === "string" && typeof item.aliquota === "number")
          .map((item) => ({ nome: item.nome.trim(), aliquota: item.aliquota }))
          .filter((item) => item.nome)
      : base.tiposImposto,
    taxas: taxasCompletas(parcial?.taxas),
    materiais: materiaisCompletos(parcial?.materiais),
    configs: configsCompletas(parcial?.configs),
  };
}

export function materiaisCompletos(bruto: unknown): Material[] {
  if (!Array.isArray(bruto)) return [];
  return bruto
    .filter(
      (item): item is Material =>
        !!item &&
        typeof item.id === "string" &&
        typeof item.nome === "string" &&
        item.nome.trim() !== "" &&
        typeof item.unidade === "string" &&
        typeof item.preco === "number" &&
        Number.isFinite(item.preco) &&
        item.preco >= 0,
    )
    .map((item) => ({ id: item.id, nome: item.nome.trim(), unidade: item.unidade.trim(), preco: item.preco }));
}

export function bancoInicial(): BancoLocal {
  return {
    produtos: [],
    simulacoes: [],
    preferencias: preferenciasPadrao(),
    formulario: formularioPadrao(),
  };
}

export function carregarBanco(): BancoLocal {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return bancoInicial();
    const dados = JSON.parse(bruto) as Partial<BancoLocal>;
    return {
      produtos: Array.isArray(dados.produtos) ? dados.produtos : [],
      simulacoes: Array.isArray(dados.simulacoes) ? dados.simulacoes : [],
      preferencias: preferenciasCompletas(dados.preferencias),
      formulario: formularioCompleto(dados.formulario),
    };
  } catch {
    return bancoInicial();
  }
}

/** Grava no aparelho. Devolve false se o localStorage recusar (modo privado, cota cheia). */
export function persistirBanco(banco: BancoLocal): boolean {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(banco));
    return true;
  } catch (erro) {
    console.warn("Não foi possível gravar no aparelho", erro);
    return false;
  }
}
