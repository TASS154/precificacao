import type { BancoLocal, Formulario, Preferencias, PresetImposto, Produto, TipoImpostoSalvo } from "./domain/types";
import { formularioCompleto, preferenciasCompletas } from "./storage";

type Achado = { onde: string; detalhe: string };

function texto(valor: unknown, maximo: number, obrigatorio = false): boolean {
  return typeof valor === "string" && valor.length <= maximo && (!obrigatorio || valor.length > 0);
}

function numero(valor: unknown): boolean {
  return typeof valor === "number" && Number.isFinite(valor);
}

function chaveSo(obj: Record<string, unknown>, permitidas: string[]): string[] {
  return Object.keys(obj).filter((chave) => !permitidas.includes(chave));
}

function diagnosticoPreferencias(preferencias: Preferencias): Achado[] {
  const achados: Achado[] = [];
  const item = preferencias as unknown as Record<string, unknown>;
  const extras = chaveSo(item, ["configs", "impostoNome", "impostoCnpj", "impostoAliquota", "impostoBase", "presetsImposto", "tiposImposto"]);
  if (extras.length) achados.push({ onde: "preferencias.keys", detalhe: `chaves extras: ${extras.join(", ")}` });
  if (!texto(preferencias.impostoNome, 80)) achados.push({ onde: "preferencias.impostoNome", detalhe: String(preferencias.impostoNome) });
  if (!texto(preferencias.impostoCnpj, 14)) achados.push({ onde: "preferencias.impostoCnpj", detalhe: `len=${String(preferencias.impostoCnpj).length} valor=${preferencias.impostoCnpj}` });
  if (!texto(preferencias.impostoAliquota, 20)) achados.push({ onde: "preferencias.impostoAliquota", detalhe: String(preferencias.impostoAliquota) });
  if (preferencias.impostoBase !== "venda" && preferencias.impostoBase !== "nota") {
    achados.push({ onde: "preferencias.impostoBase", detalhe: String(preferencias.impostoBase) });
  }
  if (!Array.isArray(preferencias.presetsImposto) || preferencias.presetsImposto.length < 1) {
    achados.push({ onde: "preferencias.presetsImposto", detalhe: "lista vazia ou inválida" });
  } else {
    preferencias.presetsImposto.forEach((preset, indice) => diagnosticoPreset(preset, indice, achados));
  }
  if (!Array.isArray(preferencias.tiposImposto)) {
    achados.push({ onde: "preferencias.tiposImposto", detalhe: "não é lista" });
  } else {
    preferencias.tiposImposto.forEach((tipo, indice) => diagnosticoTipo(tipo, indice, achados));
  }
  const configs = preferencias.configs as unknown as Record<string, unknown>;
  const configsExtras = chaveSo(configs, ["shopee", "ml", "tiktok", "shein", "temu", "magalu"]);
  if (configsExtras.length) achados.push({ onde: "preferencias.configs.keys", detalhe: configsExtras.join(", ") });
  return achados;
}

function diagnosticoPreset(preset: PresetImposto, indice: number, achados: Achado[]) {
  const item = preset as unknown as Record<string, unknown>;
  const extras = chaveSo(item, ["id", "nome", "cnpj", "aliquota", "base"]);
  if (extras.length) achados.push({ onde: `presets[${indice}].keys`, detalhe: extras.join(", ") });
  if (!texto(preset.id, 80, true)) achados.push({ onde: `presets[${indice}].id`, detalhe: String(preset.id) });
  if (!texto(preset.nome, 80)) achados.push({ onde: `presets[${indice}].nome`, detalhe: String(preset.nome) });
  if (!texto(preset.cnpj, 14)) achados.push({ onde: `presets[${indice}].cnpj`, detalhe: `len=${String(preset.cnpj).length}` });
  if (!numero(preset.aliquota) || preset.aliquota < 0 || preset.aliquota >= 100) {
    achados.push({ onde: `presets[${indice}].aliquota`, detalhe: String(preset.aliquota) });
  }
  if (preset.base !== "venda" && preset.base !== "nota") achados.push({ onde: `presets[${indice}].base`, detalhe: String(preset.base) });
}

function diagnosticoTipo(tipo: TipoImpostoSalvo, indice: number, achados: Achado[]) {
  const item = tipo as unknown as Record<string, unknown>;
  const extras = chaveSo(item, ["nome", "aliquota"]);
  if (extras.length) achados.push({ onde: `tipos[${indice}].keys`, detalhe: extras.join(", ") });
  if (!texto(tipo.nome, 80)) achados.push({ onde: `tipos[${indice}].nome`, detalhe: String(tipo.nome) });
  if (!numero(tipo.aliquota) || tipo.aliquota < 0 || tipo.aliquota >= 100) {
    achados.push({ onde: `tipos[${indice}].aliquota`, detalhe: String(tipo.aliquota) });
  }
}

function diagnosticoFormulario(formulario: Formulario): Achado[] {
  const achados: Achado[] = [];
  const item = formulario as unknown as Record<string, unknown>;
  const extras = chaveSo(item, [
    "marketplace",
    "nomeProduto",
    "produtoId",
    "custoOrigem",
    "custoUnitario",
    "quantidade",
    "embalagemKit",
    "descontoLoja",
    "descontoPlataforma",
    "precoAnuncio",
    "metaLucro",
    "metaMargem",
    "metaRetorno",
    "referencia",
    "impostoPresetId",
    "impostoNome",
    "impostoCnpj",
    "impostoAliquota",
    "impostoBase",
    "valorNota",
    "impostosExtras",
    "despesas",
    "configs",
  ]);
  if (extras.length) achados.push({ onde: "formulario.keys", detalhe: extras.join(", ") });
  if (!texto(formulario.impostoNome, 80)) achados.push({ onde: "formulario.impostoNome", detalhe: String(formulario.impostoNome) });
  if (!texto(formulario.impostoCnpj, 14)) achados.push({ onde: "formulario.impostoCnpj", detalhe: `len=${String(formulario.impostoCnpj).length} valor=${formulario.impostoCnpj}` });
  if (!texto(formulario.impostoAliquota, 20)) achados.push({ onde: "formulario.impostoAliquota", detalhe: String(formulario.impostoAliquota) });
  if (formulario.impostoCnpj.length > 14) achados.push({ onde: "formulario.impostoCnpj", detalhe: "mais de 14 caracteres (máscara?)" });
  if (!Array.isArray(formulario.despesas)) achados.push({ onde: "formulario.despesas", detalhe: "não é lista" });
  else if (formulario.despesas.length > 20) achados.push({ onde: "formulario.despesas", detalhe: `size=${formulario.despesas.length}` });
  if (!Array.isArray(formulario.impostosExtras)) achados.push({ onde: "formulario.impostosExtras", detalhe: "não é lista" });
  else if (formulario.impostosExtras.length > 10) achados.push({ onde: "formulario.impostosExtras", detalhe: `size=${formulario.impostosExtras.length}` });
  return achados;
}

function diagnosticoProduto(produto: Produto, indice: number): Achado[] {
  const achados: Achado[] = [];
  const prefixo = `produtos[${indice}:${produto.id}]`;
  if (!texto(produto.id, 80, true)) achados.push({ onde: `${prefixo}.id`, detalhe: String(produto.id) });
  if (!texto(produto.nome, 160, true)) achados.push({ onde: `${prefixo}.nome`, detalhe: String(produto.nome) });
  if (!["fabricacao", "revenda", "ambos"].includes(produto.modo)) achados.push({ onde: `${prefixo}.modo`, detalhe: String(produto.modo) });
  if (!Array.isArray(produto.materiais)) achados.push({ onde: `${prefixo}.materiais`, detalhe: "não é lista" });
  if (!Array.isArray(produto.outros)) achados.push({ onde: `${prefixo}.outros`, detalhe: "não é lista" });
  if (typeof produto.aquisicao !== "number") achados.push({ onde: `${prefixo}.aquisicao`, detalhe: String(produto.aquisicao) });
  if (typeof produto.perda !== "number") achados.push({ onde: `${prefixo}.perda`, detalhe: String(produto.perda) });
  if (typeof produto.embalagem !== "number") achados.push({ onde: `${prefixo}.embalagem`, detalhe: String(produto.embalagem) });
  if (typeof produto.custoUnitario !== "number") achados.push({ onde: `${prefixo}.custoUnitario`, detalhe: String(produto.custoUnitario) });
  if (produto.impostoCnpj != null && !texto(produto.impostoCnpj, 14)) {
    achados.push({ onde: `${prefixo}.impostoCnpj`, detalhe: `len=${String(produto.impostoCnpj).length}` });
  }
  return achados;
}

export function diagnosticarBanco(banco: BancoLocal) {
  const preferencias = preferenciasCompletas(banco.preferencias);
  const formulario = formularioCompleto(banco.formulario);
  const achados = [
    ...diagnosticoPreferencias(preferencias),
    ...diagnosticoFormulario(formulario),
    ...banco.produtos.flatMap((produto, indice) => diagnosticoProduto(produto, indice)),
  ];
  return {
    achados,
    resumo: {
      produtos: banco.produtos.map((p) => ({ id: p.id, nome: p.nome, modo: p.modo, impostoNome: p.impostoNome, impostoAliquota: p.impostoAliquota })),
      presets: preferencias.presetsImposto.map((p) => ({ id: p.id, nome: p.nome, aliquota: p.aliquota, cnpjLen: p.cnpj.length })),
      tipos: preferencias.tiposImposto,
      form: {
        impostoNome: formulario.impostoNome,
        impostoAliquota: formulario.impostoAliquota,
        impostoCnpjLen: formulario.impostoCnpj.length,
        despesas: formulario.despesas.length,
        extras: formulario.impostosExtras.length,
        marketplace: formulario.marketplace,
      },
      simulacoes: banco.simulacoes.length,
    },
  };
}

export function logNuvem(etapa: string, dados?: unknown) {
  const marca = `[nuvem ${new Date().toISOString()}] ${etapa}`;
  if (dados !== undefined) console.info(marca, dados);
  else console.info(marca);
}

export function logNuvemErro(etapa: string, erro: unknown, banco?: BancoLocal) {
  const firebase = erro as { code?: string; message?: string; name?: string };
  console.error(`[nuvem ${new Date().toISOString()}] FALHA ${etapa}`, {
    code: firebase?.code,
    message: firebase?.message,
    name: firebase?.name,
    erro,
  });
  if (banco) {
    const diag = diagnosticarBanco(banco);
    console.error("[nuvem] diagnóstico local (regras aproximadas)", diag.achados);
    console.error("[nuvem] resumo do payload", diag.resumo);
    try {
      console.error("[nuvem] preferencias JSON", JSON.stringify(preferenciasCompletas(banco.preferencias)));
      console.error(
        "[nuvem] formulario imposto/despesas/extras",
        JSON.stringify({
          impostoNome: banco.formulario.impostoNome,
          impostoAliquota: banco.formulario.impostoAliquota,
          impostoCnpj: banco.formulario.impostoCnpj,
          despesas: banco.formulario.despesas,
          impostosExtras: banco.formulario.impostosExtras,
        }),
      );
    } catch (serializar) {
      console.error("[nuvem] não deu para serializar payload", serializar);
    }
  }
}
