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
  const normalizado = texto.includes(",") ? texto.replace(/\./g, "").replace(",", ".") : texto;
  const valor = Number(normalizado);
  return Number.isFinite(valor) ? valor : null;
}
