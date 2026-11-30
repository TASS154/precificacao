// Quando a sessão anônima salva no navegador deixou de valer.

const CODIGOS_SESSAO_INVALIDA = new Set([
  "auth/invalid-refresh-token",
  "auth/user-token-expired",
  "auth/user-not-found",
  "auth/user-disabled",
  "auth/invalid-user-token",
]);

/** Só estes códigos trocam de usuário; erro de rede nunca (perderia o vínculo com os dados). */
export function sessaoInvalida(erro: unknown): boolean {
  const codigo = (erro as { code?: unknown } | null)?.code;
  return typeof codigo === "string" && CODIGOS_SESSAO_INVALIDA.has(codigo);
}
