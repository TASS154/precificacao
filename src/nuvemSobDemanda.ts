// Porta de entrada da nuvem para a interface. O Firebase (SDK grande) só é
// baixado quando a primeira função daqui é chamada, então o primeiro render
// não espera por ele. Ver build.rollupOptions em vite.config.ts.

import type { BancoLocal, Produto } from "./domain/types";
import type { CargaNuvem, ItemIgnorado, ResultadoSalvar } from "./nuvem";

export type { CargaNuvem, ItemIgnorado, ResultadoSalvar };

const nuvem = () => import("./nuvem");

export async function carregarNuvem(): Promise<CargaNuvem | null> {
  return (await nuvem()).carregarNuvem();
}

export async function salvarNuvem(banco: BancoLocal): Promise<ResultadoSalvar> {
  return (await nuvem()).salvarNuvem(banco);
}

export async function lerCatalogoAntigo(): Promise<Produto[]> {
  return (await nuvem()).lerCatalogoAntigo();
}

export function textoIgnorados(ignorados: ItemIgnorado[]): string {
  if (!ignorados.length) return "";
  const [primeiro] = ignorados;
  const resto = ignorados.length > 1 ? ` e mais ${ignorados.length - 1}` : "";
  return `Não salvo na nuvem: ${primeiro.tipo} “${primeiro.nome}” (${primeiro.motivo})${resto}.`;
}
