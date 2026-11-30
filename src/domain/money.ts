export function toCents(reais: number): number {
  const sign = reais < 0 ? -1 : 1;
  return sign * Math.round(Math.abs(reais) * 100 + 1e-8);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function roundMoney(reais: number): number {
  return fromCents(toCents(reais));
}

export function roundPercent(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatBRL(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatPercent(value: number): string {
  return `${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

export function parseNumero(raw: string): number | null {
  const texto = raw.trim().replace(/\s/g, "").replace(/^R\$/i, "");
  if (!texto) return null;
  // Padrão brasileiro: com vírgula, os pontos são milhar ("1.234,56").
  // Sem vírgula, ponto seguido de exatamente 3 dígitos é milhar ("1.500",
  // "1.234.567"); com 1 ou 2 dígitos é decimal ("12.5", "9.99").
  const normalizado = texto.includes(",")
    ? texto.replace(/\./g, "").replace(",", ".")
    : /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(texto)
      ? texto.replace(/\./g, "")
      : texto;
  const valor = Number(normalizado);
  return Number.isFinite(valor) ? valor : null;
}
