import { describe, expect, it } from "vitest";
import { parseNumero } from "./money";

describe("parseNumero", () => {
  it.each([
    ["1.500", 1500],
    ["1.500,50", 1500.5],
    ["12.5", 12.5],
    ["9.99", 9.99],
    ["R$ 1.234,56", 1234.56],
    ["r$1.234,56", 1234.56],
    ["1.234.567", 1234567],
    ["1.234.567,89", 1234567.89],
    ["12,5", 12.5],
    ["1500", 1500],
    ["0.500", 0.5],
    ["-1.500", -1500],
    [" 3 ", 3],
  ])("%s → %d", (texto, esperado) => {
    expect(parseNumero(texto)).toBe(esperado);
  });

  it.each(["", "   ", "abc", "1,2,3", "R$"])("'%s' não é número", (texto) => {
    expect(parseNumero(texto)).toBeNull();
  });
});
