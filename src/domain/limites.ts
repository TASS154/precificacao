// Limites espelhados de firestore.rules. Se mudar aqui, mude lá (e vice-versa).
// A nuvem grava em lote atômico: um único campo fora do limite derruba o lote
// inteiro, por isso a UI impede o excesso e salvarNuvem pula o que escapar.

export const LIMITES = {
  despesas: 20,
  materiais: 20,
  outros: 20,
  impostosExtras: 10,
  kits: 10,
  kitQuantidade: 1000,
  presets: 15,
  tipos: 30,
  materiaisLista: 200,
  nomeMaterial: 80,
  unidadeMaterial: 20,
  id: 80,
  nomeProduto: 160,
  nomeSimulacao: 160,
  descricaoCusto: 160,
  nomeDespesa: 80,
  nomeImposto: 80,
  cnpj: 14,
  valorCurto: 20,
  valorLongo: 40,
  numeroMaximo: 1_000_000_000,
} as const;

/** Tamanho máximo de cada campo de texto do formulário, como em formularioValido. */
export const TEXTO_FORMULARIO = {
  nomeProduto: LIMITES.nomeProduto,
  custoUnitario: LIMITES.valorLongo,
  quantidade: LIMITES.valorCurto,
  embalagemKit: LIMITES.valorLongo,
  descontoLoja: LIMITES.valorCurto,
  descontoPlataforma: LIMITES.valorCurto,
  precoAnuncio: LIMITES.valorLongo,
  metaLucro: LIMITES.valorLongo,
  metaMargem: LIMITES.valorCurto,
  metaRetorno: LIMITES.valorCurto,
  impostoNome: LIMITES.nomeImposto,
  impostoCnpj: LIMITES.cnpj,
  impostoAliquota: LIMITES.valorCurto,
  valorNota: LIMITES.valorLongo,
} as const;

type Dados = Record<string, unknown>;

function ehNumero(valor: unknown): boolean {
  return typeof valor === "number" && Number.isFinite(valor) && Math.abs(valor) <= LIMITES.numeroMaximo;
}

function ehNumeroOuNulo(valor: unknown): boolean {
  return valor == null || ehNumero(valor);
}

export interface ResumoSimulacao {
  precoEfetivo: number;
  precoAnuncio: number;
  lucro: number;
  margem: number | null;
  retorno: number | null;
  repasse: number;
}

/** Resumo salvo com a simulação. Margem e retorno não calculáveis viram null. */
export function resumoDaCotacao(cotacao: ResumoSimulacao): ResumoSimulacao {
  const opcional = (valor: number | null) => (valor != null && Number.isFinite(valor) ? valor : null);
  return {
    precoEfetivo: cotacao.precoEfetivo,
    precoAnuncio: cotacao.precoAnuncio,
    lucro: cotacao.lucro,
    margem: opcional(cotacao.margem),
    retorno: opcional(cotacao.retorno),
    repasse: cotacao.repasse,
  };
}

/** Resumo com números finitos onde as regras exigem número. */
export function resumoValido(resumo: Dados): boolean {
  return (
    ehNumero(resumo.precoEfetivo) &&
    ehNumero(resumo.precoAnuncio) &&
    ehNumero(resumo.lucro) &&
    ehNumeroOuNulo(resumo.margem) &&
    ehNumeroOuNulo(resumo.retorno) &&
    ehNumero(resumo.repasse)
  );
}
