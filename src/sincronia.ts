// Sincronização incremental: compara o que vai para a nuvem com a última
// versão que a nuvem confirmou e devolve só o que mudou. Sem acesso ao banco.

/** JSON com as chaves em ordem, para que o mesmo dado tenha sempre o mesmo texto. */
function jsonEstavel(valor: unknown): string {
  if (valor === null || typeof valor !== "object") return JSON.stringify(valor) ?? "null";
  if (Array.isArray(valor)) return `[${valor.map(jsonEstavel).join(",")}]`;
  const chaves = Object.keys(valor as Record<string, unknown>)
    .filter((chave) => (valor as Record<string, unknown>)[chave] !== undefined)
    .sort();
  return `{${chaves.map((chave) => `${JSON.stringify(chave)}:${jsonEstavel((valor as Record<string, unknown>)[chave])}`).join(",")}}`;
}

/** Hash de 53 bits (cyrb53) do conteúdo. Igual para dados iguais, em qualquer ordem de chaves. */
export function assinatura(valor: unknown): string {
  const texto = jsonEstavel(valor);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export interface Item<T> {
  id: string;
  dados: T;
}

export interface Diferenca<T> {
  /** Criados ou alterados desde a última versão confirmada. */
  gravar: Item<T>[];
  /** Existiam na última versão confirmada e não existem mais. */
  apagar: string[];
}

/**
 * @param confirmados  id → assinatura da última versão que a nuvem confirmou
 * @param atuais       itens válidos como vão para a nuvem
 * @param manter       ids que continuam existindo no aparelho mas não serão
 *                     gravados agora (por exemplo, fora do limite das regras):
 *                     não podem ser apagados da nuvem
 */
export function diferenca<T>(confirmados: ReadonlyMap<string, string>, atuais: Item<T>[], manter: Iterable<string> = []): Diferenca<T> {
  const presentes = new Set<string>(manter);
  const gravar: Item<T>[] = [];
  for (const item of atuais) {
    presentes.add(item.id);
    if (confirmados.get(item.id) !== assinatura(item.dados)) gravar.push(item);
  }
  const apagar = [...confirmados.keys()].filter((id) => !presentes.has(id));
  return { gravar, apagar };
}

/** Divide em lotes de no máximo `tamanho` (o Firestore aceita 500 por lote). */
export function emLotes<T>(itens: T[], tamanho = 400): T[][] {
  const lotes: T[][] = [];
  for (let i = 0; i < itens.length; i += tamanho) lotes.push(itens.slice(i, i + tamanho));
  return lotes;
}
