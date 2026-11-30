// As duas etapas das regras têm que ser iguais em tudo, menos no bloco do
// caminho antigo. Roda no npm test (sem emulador).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const MARCADOR = "    // ---------- CAMINHO ANTIGO ----------";

function corpo(arquivo: string): string {
  const texto = readFileSync(join(__dirname, "..", arquivo), "utf8").replace(/\r\n/g, "\n");
  const inicio = texto.indexOf("service cloud.firestore {");
  const fim = texto.indexOf(MARCADOR);
  expect(inicio, `${arquivo}: sem "service cloud.firestore"`).toBeGreaterThan(0);
  expect(fim, `${arquivo}: sem o marcador do caminho antigo`).toBeGreaterThan(inicio);
  return texto.slice(inicio, fim);
}

describe("etapas das regras", () => {
  it("etapa B é igual à etapa A fora do caminho antigo", () => {
    expect(corpo("firestore.rules.etapa-b")).toBe(corpo("firestore.rules"));
  });

  it("etapa B não menciona visitantes", () => {
    const b = readFileSync(join(__dirname, "..", "firestore.rules.etapa-b"), "utf8");
    expect(b.slice(b.indexOf(MARCADOR))).not.toContain("visitantes");
  });
});
