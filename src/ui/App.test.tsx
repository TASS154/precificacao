// @vitest-environment jsdom
// Regressão de interface: depois de calcular, mudar um parâmetro atualiza o
// resultado sozinho (sem clicar em calcular de novo).
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../nuvemSobDemanda", () => ({
  carregarNuvem: vi.fn(async () => null),
  salvarNuvem: vi.fn(async () => ({ ignorados: [], escritas: 0 })),
  lerCatalogoAntigo: vi.fn(async () => []),
  textoIgnorados: () => "",
}));

import { App } from "./App";

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("precificar.tutorialVisto", "1");
  // Layout de computador (resultado sempre visível).
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollTo = () => {};
});

afterEach(() => cleanup());

function campo(rotulo: string): HTMLInputElement {
  const texto = screen.getAllByText(rotulo, { selector: ".rotulo, .rotulo *" })[0];
  const input = texto.closest("label")?.querySelector("input");
  if (!input) throw new Error(`campo "${rotulo}" não encontrado`);
  return input;
}

function precoIdeal(): string {
  const kicker = screen.getByText("Preço ideal efetivo");
  return kicker.parentElement?.querySelector(".numero")?.textContent ?? "";
}

describe("App", () => {
  it("mudo um parâmetro depois de calcular e o resultado atualiza", async () => {
    render(<App />);
    await act(async () => {});

    fireEvent.change(campo("Custo unitário"), { target: { value: "10" } });
    fireEvent.change(campo("Lucro desejado (R$)"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Calcular preço" }));

    await waitFor(() => expect(screen.getByText("Preço ideal efetivo")).toBeTruthy());
    const primeiro = precoIdeal();
    expect(primeiro).toMatch(/R\$/);

    fireEvent.change(campo("Custo unitário"), { target: { value: "20" } });

    await waitFor(() => expect(precoIdeal()).not.toBe(primeiro), { timeout: 2000 });
    const valor = (texto: string) => Number(texto.replace(/[^\d,]/g, "").replace(",", "."));
    expect(valor(precoIdeal())).toBeGreaterThan(valor(primeiro));
  });
});
