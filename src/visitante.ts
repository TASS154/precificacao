const CHAVE = "precificar.visitante";

export function visitanteLocal(): string | null {
  try {
    const nome = localStorage.getItem(CHAVE)?.trim() ?? "";
    return nome ? nome : null;
  } catch {
    return null;
  }
}

export function guardarVisitanteLocal(nome: string) {
  try {
    localStorage.setItem(CHAVE, nome.trim());
  } catch {
    // Sem localStorage o tutorial só volta a aparecer na próxima visita.
  }
}

export function idDoNome(nome: string): string {
  const normal = nome.trim().toLocaleLowerCase("pt-BR").replace(/\s+/g, " ");
  let hash = 2166136261;
  for (let i = 0; i < normal.length; i += 1) {
    hash ^= normal.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `v${(hash >>> 0).toString(16)}`;
}

export function nomeCompleto(nome: string): boolean {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  return partes.length >= 2 && partes.every((parte) => parte.length >= 2);
}
