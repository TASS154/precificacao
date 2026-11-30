import { describe, expect, it } from "vitest";
import { formularioPadrao, preferenciasPadrao } from "./defaults";
import { mesclarBancos } from "./mescla";
import type { BancoLocal, Produto, SimulacaoSalva } from "./types";

function produto(id: string, atualizadoEm: string, nome = id): Produto {
  return { id, nome, modo: "revenda", materiais: [], aquisicao: 1, outros: [], perda: 0, embalagem: 0, custoUnitario: 1, atualizadoEm };
}

function simulacao(id: string, criadaEm: string): SimulacaoSalva {
  return {
    id,
    nome: id,
    criadaEm,
    calculadora: "ideal",
    marketplace: "shopee",
    formulario: formularioPadrao(),
    resumo: { precoEfetivo: 1, precoAnuncio: 1, lucro: 1, margem: null, retorno: null, repasse: 1 },
  };
}

function banco(parcial: Partial<BancoLocal>): BancoLocal {
  return { produtos: [], simulacoes: [], preferencias: preferenciasPadrao(), formulario: formularioPadrao(), ...parcial };
}

const SINCRONIZADO = "2026-11-20T12:00:00.000Z";
const opcoes = { sincronizadoEm: SINCRONIZADO, manterFormulario: false, manterPreferencias: false };

describe("mesclarBancos", () => {
  it("aparelho novo e vazio recebe tudo da nuvem", () => {
    const remoto = banco({ produtos: [produto("a", SINCRONIZADO)] });
    expect(mesclarBancos(banco({}), remoto, opcoes).produtos.map((p) => p.id)).toEqual(["a"]);
  });

  it("produto criado no aparelho depois do último salvamento entra", () => {
    const local = banco({ produtos: [produto("novo", "2026-11-21T00:00:00.000Z")] });
    expect(mesclarBancos(local, banco({}), opcoes).produtos.map((p) => p.id)).toEqual(["novo"]);
  });

  it("produto antigo que sumiu da nuvem não volta", () => {
    const local = banco({ produtos: [produto("apagado", "2026-11-01T00:00:00.000Z")] });
    expect(mesclarBancos(local, banco({}), opcoes).produtos).toEqual([]);
  });

  it("edição offline mais recente ganha da nuvem", () => {
    const local = banco({ produtos: [produto("a", "2026-11-22T00:00:00.000Z", "editado")] });
    const remoto = banco({ produtos: [produto("a", SINCRONIZADO, "antigo")] });
    expect(mesclarBancos(local, remoto, opcoes).produtos[0].nome).toBe("editado");
  });

  it("nuvem mais recente ganha do aparelho", () => {
    const local = banco({ produtos: [produto("a", "2026-11-01T00:00:00.000Z", "velho")] });
    const remoto = banco({ produtos: [produto("a", SINCRONIZADO, "atual")] });
    expect(mesclarBancos(local, remoto, opcoes).produtos[0].nome).toBe("atual");
  });

  it("simulação nova do aparelho entra e a antiga não volta", () => {
    const local = banco({
      simulacoes: [simulacao("nova", "2026-11-21T00:00:00.000Z"), simulacao("velha", "2026-11-01T00:00:00.000Z")],
    });
    expect(mesclarBancos(local, banco({}), opcoes).simulacoes.map((s) => s.id)).toEqual(["nova"]);
  });

  it("mantém o formulário digitado durante a carga", () => {
    const local = banco({ formulario: { ...formularioPadrao(), custoUnitario: "9,90" } });
    const remoto = banco({ formulario: { ...formularioPadrao(), custoUnitario: "1,00" } });
    expect(mesclarBancos(local, remoto, opcoes).formulario.custoUnitario).toBe("1,00");
    expect(mesclarBancos(local, remoto, { ...opcoes, manterFormulario: true }).formulario.custoUnitario).toBe("9,90");
  });

  it("sem horário de sincronização, mantém tudo o que só existe no aparelho", () => {
    const local = banco({ produtos: [produto("a", "2020-01-01T00:00:00.000Z")] });
    expect(mesclarBancos(local, banco({}), { ...opcoes, sincronizadoEm: null }).produtos).toHaveLength(1);
  });
});
