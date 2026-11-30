import { describe, expect, it } from "vitest";
import { sessaoInvalida } from "./sessao";

describe("sessaoInvalida", () => {
  it("troca de usuário só quando a credencial salva não vale mais", () => {
    expect(sessaoInvalida({ code: "auth/invalid-refresh-token" })).toBe(true);
    expect(sessaoInvalida({ code: "auth/user-not-found" })).toBe(true);
  });

  it("erro de rede ou desconhecido mantém o usuário (não perde o vínculo com os dados)", () => {
    expect(sessaoInvalida({ code: "auth/network-request-failed" })).toBe(false);
    expect(sessaoInvalida(new Error("qualquer"))).toBe(false);
    expect(sessaoInvalida(null)).toBe(false);
  });
});
