// Funções usadas pelas taxas de todos os marketplaces.
import type { Linha } from "../types";

export const PRECO_MAXIMO = 20000;

export function linha(id: string, rotulo: string, valor: number, grupo: Linha["grupo"], noRepasse: boolean, observacao?: string): Linha {
  return { id, rotulo, valor, grupo, noRepasse, observacao };
}

export function freteInformado(
  valor: number | null,
  confirmado: boolean,
  bloqueios: string[],
  avisos: string[],
  mensagem: string,
): number | null {
  if (valor == null) {
    if (!confirmado) {
      bloqueios.push(mensagem);
      return null;
    }
    avisos.push("Frete confirmado como zero nesta simulação.");
    return 0;
  }
  if (valor < 0) {
    bloqueios.push("O frete não pode ser negativo.");
    return null;
  }
  return valor;
}
