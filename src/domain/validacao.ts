// Validação dos documentos contra os limites das regras, antes de gravar na
// nuvem. Fica fora de limites.ts para não entrar no JS do primeiro render
// (só a nuvem, carregada sob demanda, usa).
import { LIMITES, resumoValido, TEXTO_FORMULARIO } from "./limites";
import { MAXIMO_TAXAS, problemaDasTaxas } from "./taxas";

type Dados = Record<string, unknown>;

function ehTexto(valor: unknown, maximo: number, cheio = false): boolean {
  return typeof valor === "string" && valor.length <= maximo && (!cheio || valor.length > 0);
}

function ehNumero(valor: unknown): boolean {
  return typeof valor === "number" && Number.isFinite(valor) && Math.abs(valor) <= LIMITES.numeroMaximo;
}

function ehNaoNegativo(valor: unknown): boolean {
  return ehNumero(valor) && (valor as number) >= 0;
}

function ehNumeroOuNulo(valor: unknown): boolean {
  return valor == null || ehNumero(valor);
}

function ehPercentual(valor: unknown): boolean {
  return ehNumero(valor) && (valor as number) >= 0 && (valor as number) < 100;
}

function lista(valor: unknown): unknown[] | null {
  return Array.isArray(valor) ? valor : null;
}

function problemaItemCusto(item: unknown): string | null {
  const dados = item as Dados;
  if (!dados || typeof dados !== "object") return "linha de custo inválida";
  if (!ehTexto(dados.id, LIMITES.id, true)) return "linha de custo sem identificador";
  if (!ehTexto(dados.descricao, LIMITES.descricaoCusto)) return `descrição com mais de ${LIMITES.descricaoCusto} caracteres`;
  if (!ehNaoNegativo(dados.valor)) return "valor de custo negativo ou grande demais";
  if (dados.materialId != null && !ehTexto(dados.materialId, LIMITES.id)) return "material da linha inválido";
  if (dados.quantidade != null && !ehNaoNegativo(dados.quantidade)) return "quantidade do material inválida";
  return null;
}

function problemaLista(valor: unknown, maximo: number, rotulo: string, item: (x: unknown) => string | null): string | null {
  const itens = lista(valor);
  if (!itens) return `${rotulo} inválidos`;
  if (itens.length > maximo) return `mais de ${maximo} ${rotulo}`;
  for (const atual of itens) {
    const problema = item(atual);
    if (problema) return problema;
  }
  return null;
}

/** Valida o produto como ele vai para a nuvem (sem atualizadoEm). */
export function problemaDoProduto(dados: Dados): string | null {
  if (!ehTexto(dados.id, LIMITES.id, true)) return "identificador inválido";
  if (!ehTexto(dados.nome, LIMITES.nomeProduto, true)) return `nome vazio ou com mais de ${LIMITES.nomeProduto} caracteres`;
  if (!["fabricacao", "revenda", "ambos"].includes(dados.modo as string)) return "tipo de custo inválido";
  const materiais = problemaLista(dados.materiais, LIMITES.materiais, "materiais", problemaItemCusto);
  if (materiais) return materiais;
  const outros = problemaLista(dados.outros, LIMITES.outros, "outros custos", problemaItemCusto);
  if (outros) return outros;
  if (!ehNaoNegativo(dados.aquisicao)) return "valor de compra inválido";
  if (!ehPercentual(dados.perda)) return "perda precisa ficar entre 0 e 99,99%";
  if (!ehNaoNegativo(dados.embalagem)) return "embalagem inválida";
  if (!ehNaoNegativo(dados.custoUnitario)) return "custo unitário inválido";
  if ("impostoPresetId" in dados && !ehTexto(dados.impostoPresetId, LIMITES.id, true)) return "empresa do imposto inválida";
  if ("impostoNome" in dados && !ehTexto(dados.impostoNome, LIMITES.nomeImposto))
    return `tipo de imposto com mais de ${LIMITES.nomeImposto} caracteres`;
  if ("impostoCnpj" in dados && !ehTexto(dados.impostoCnpj, LIMITES.cnpj)) return "CNPJ inválido";
  if ("impostoAliquota" in dados && !ehPercentual(dados.impostoAliquota)) return "alíquota precisa ficar abaixo de 100%";
  if ("impostoBase" in dados && !["venda", "nota"].includes(dados.impostoBase as string)) return "base do imposto inválida";
  if ("valorNota" in dados && !ehNaoNegativo(dados.valorNota)) return "valor da nota inválido";
  if ("impostosExtras" in dados) {
    const extras = problemaLista(dados.impostosExtras, LIMITES.impostosExtras, "impostos extras", (item) => {
      const extra = item as Dados;
      if (!extra || !ehTexto(extra.id, LIMITES.id, true)) return "imposto extra sem identificador";
      if (!ehTexto(extra.nome, LIMITES.nomeImposto)) return `imposto extra com nome acima de ${LIMITES.nomeImposto} caracteres`;
      if (!ehPercentual(extra.aliquota)) return "imposto extra com alíquota inválida";
      return null;
    });
    if (extras) return extras;
  }
  if ("kits" in dados) {
    const kits = problemaLista(dados.kits, LIMITES.kits, "kits", (item) => {
      const kit = item as Dados;
      if (!kit || !ehTexto(kit.id, LIMITES.id, true)) return "kit sem identificador";
      const quantidade = kit.quantidade as number;
      if (!Number.isInteger(quantidade) || quantidade < 2 || quantidade > LIMITES.kitQuantidade)
        return `kit precisa ter de 2 a ${LIMITES.kitQuantidade} unidades`;
      if (!ehNaoNegativo(kit.embalagem)) return "embalagem do kit inválida";
      if (!ehPercentual(kit.perda)) return "perda do kit precisa ficar entre 0 e 99,99%";
      return null;
    });
    if (kits) return kits;
  }
  return null;
}

function problemaDespesa(item: unknown): string | null {
  const dados = item as Dados;
  if (!dados || !ehTexto(dados.id, LIMITES.id, true)) return "despesa sem identificador";
  if (!ehTexto(dados.nome, LIMITES.nomeDespesa)) return `despesa com nome acima de ${LIMITES.nomeDespesa} caracteres`;
  if (!["percentual", "fixo"].includes(dados.tipo as string)) return "tipo de despesa inválido";
  if (!["preco_efetivo", "preco_anuncio", "custo", "repasse"].includes(dados.base as string)) return "base de despesa inválida";
  if (!ehNumero(dados.valor)) return "valor de despesa grande demais";
  if (typeof dados.ativa !== "boolean" || typeof dados.noRepasse !== "boolean") return "despesa incompleta";
  return null;
}

function problemaExtraTexto(item: unknown): string | null {
  const dados = item as Dados;
  if (!dados || !ehTexto(dados.id, LIMITES.id, true)) return "imposto extra sem identificador";
  if (!ehTexto(dados.nome, LIMITES.nomeImposto)) return `imposto extra com nome acima de ${LIMITES.nomeImposto} caracteres`;
  if (!ehTexto(dados.aliquota, LIMITES.valorCurto)) return "alíquota do imposto extra longa demais";
  return null;
}

/** Valida os campos de texto e as listas do formulário (formularioLeve/formularioValido). */
export function problemaDoFormulario(form: Dados, completo: boolean): string | null {
  if (!form || typeof form !== "object") return "formulário inválido";
  for (const [campo, maximo] of Object.entries(TEXTO_FORMULARIO)) {
    if (!ehTexto(form[campo], maximo)) return `campo ${campo} com mais de ${maximo} caracteres`;
  }
  if (form.produtoId != null && !ehTexto(form.produtoId, LIMITES.id)) return "produto do formulário inválido";
  if (form.impostoPresetId != null && !ehTexto(form.impostoPresetId, LIMITES.id)) return "empresa do formulário inválida";
  if (!ehNumeroOuNulo(form.custoOrigem)) return "custo de origem inválido";
  if (completo) {
    const extras = problemaLista(form.impostosExtras, LIMITES.impostosExtras, "impostos extras", problemaExtraTexto);
    if (extras) return extras;
    const despesas = problemaLista(form.despesas, LIMITES.despesas, "despesas", problemaDespesa);
    if (despesas) return despesas;
  } else {
    const extras = lista(form.impostosExtras);
    if (!extras || extras.length > LIMITES.impostosExtras) return `mais de ${LIMITES.impostosExtras} impostos extras`;
    const despesas = lista(form.despesas);
    if (!despesas || despesas.length > LIMITES.despesas) return `mais de ${LIMITES.despesas} despesas`;
  }
  return null;
}

/** Valida a simulação como ela vai para a nuvem (sem criadaEm). */
export function problemaDaSimulacao(dados: Dados): string | null {
  if (!ehTexto(dados.id, LIMITES.id, true)) return "identificador inválido";
  if (!ehTexto(dados.nome, LIMITES.nomeSimulacao, true)) return `nome vazio ou com mais de ${LIMITES.nomeSimulacao} caracteres`;
  const formulario = problemaDoFormulario(dados.formulario as Dados, true);
  if (formulario) return formulario;
  const resumo = dados.resumo as Dados;
  if (!resumo || typeof resumo !== "object") return "resumo ausente";
  if (!resumoValido(resumo)) return "resultado do cálculo inválido";
  return null;
}

/** Preferências: tamanho das listas de empresas e de tipos. */
export function problemaDasPreferencias(dados: Dados): string | null {
  const presets = lista(dados.presetsImposto);
  if (!presets || !presets.length || presets.length > LIMITES.presets) return `entre 1 e ${LIMITES.presets} empresas salvas`;
  for (const item of presets) {
    const preset = item as Dados;
    if (
      !preset ||
      !ehTexto(preset.id, LIMITES.id, true) ||
      !ehTexto(preset.nome, LIMITES.nomeImposto) ||
      !ehTexto(preset.cnpj, LIMITES.cnpj) ||
      !ehPercentual(preset.aliquota) ||
      !["venda", "nota"].includes(preset.base as string)
    ) {
      return `empresa salva “${String(preset?.nome ?? "")}” inválida`;
    }
  }
  const tipos = lista(dados.tiposImposto);
  if (!tipos || tipos.length > LIMITES.tipos) return `até ${LIMITES.tipos} tipos de imposto`;
  for (const item of tipos) {
    const tipo = item as Dados;
    if (!tipo || !ehTexto(tipo.nome, LIMITES.nomeImposto, true) || !ehPercentual(tipo.aliquota)) {
      return `tipo de imposto “${String(tipo?.nome ?? "")}” inválido`;
    }
  }
  if (
    !ehTexto(dados.impostoNome, LIMITES.nomeImposto) ||
    !ehTexto(dados.impostoCnpj, LIMITES.cnpj) ||
    !ehTexto(dados.impostoAliquota, LIMITES.valorCurto)
  ) {
    return "imposto padrão inválido";
  }
  const taxas = dados.taxas;
  if (taxas != null) {
    if (typeof taxas !== "object" || Array.isArray(taxas) || Object.keys(taxas as Dados).length > MAXIMO_TAXAS) return "taxas inválidas";
    const problema = problemaDasTaxas(taxas);
    if (problema) return problema;
  }
  if (dados.materiais != null) {
    const materiais = lista(dados.materiais);
    if (!materiais || materiais.length > LIMITES.materiaisLista) return `até ${LIMITES.materiaisLista} materiais`;
    for (const item of materiais) {
      const material = item as Dados;
      if (
        !material ||
        !ehTexto(material.id, LIMITES.id, true) ||
        !ehTexto(material.nome, LIMITES.nomeMaterial, true) ||
        !ehTexto(material.unidade, LIMITES.unidadeMaterial) ||
        !ehNaoNegativo(material.preco)
      ) {
        return `material “${String(material?.nome ?? "")}” inválido`;
      }
    }
  }
  return null;
}
