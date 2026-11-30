// Marca, só neste aparelho, que o tutorial da primeira visita já foi visto.
// Não guarda nome nem nenhum dado pessoal.

const CHAVE = "precificar.tutorialVisto";
// Versões antigas guardavam aqui o nome do visitante. Ao ler, migramos para o
// marcador e apagamos o nome.
const CHAVE_ANTIGA = "precificar.visitante";

export function tutorialVisto(): boolean {
  try {
    if (localStorage.getItem(CHAVE) === "1") return true;
    if (localStorage.getItem(CHAVE_ANTIGA)?.trim()) {
      localStorage.setItem(CHAVE, "1");
      localStorage.removeItem(CHAVE_ANTIGA);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function marcarTutorialVisto() {
  try {
    localStorage.setItem(CHAVE, "1");
    localStorage.removeItem(CHAVE_ANTIGA);
  } catch {
    // Sem localStorage o tutorial só volta a aparecer na próxima visita.
  }
}
