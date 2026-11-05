import { useEffect, useState } from "react";
import type { BaseTributavel, ImpostoExtra, PresetImposto, TipoImpostoSalvo } from "../domain/types";
import {
  aliquotaDoTipo,
  digitosCnpj,
  listaTiposImposto,
  mascaraCnpj,
  textoAliquota,
  tipoDeImposto,
  type ImpostoEdicao,
} from "../domain/imposto";
import { Campo } from "./Campo";

export function TipoImposto({
  nome,
  tiposSalvos = [],
  onChange,
  onRegistrar,
}: {
  nome: string;
  tiposSalvos?: TipoImpostoSalvo[];
  onChange: (nome: string, aliquotaSugerida?: number) => void;
  onRegistrar?: (tipo: TipoImpostoSalvo) => void;
}) {
  const opcoes = listaTiposImposto(tiposSalvos);
  const selecionado = tipoDeImposto(nome, tiposSalvos);
  const [outro, setOutro] = useState(() => selecionado === "outro");
  const [rascunho, setRascunho] = useState(() => (selecionado === "outro" ? nome : ""));

  useEffect(() => {
    const atual = tipoDeImposto(nome, tiposSalvos);
    setOutro(atual === "outro");
    if (atual === "outro") setRascunho(nome);
  }, [nome, tiposSalvos]);

  function confirmarOutro(texto: string) {
    const limpo = texto.trim();
    if (!limpo) {
      onChange("");
      return;
    }
    const sugerida = aliquotaDoTipo(limpo, tiposSalvos);
    onChange(limpo, sugerida ?? undefined);
    if (sugerida != null) onRegistrar?.({ nome: limpo, aliquota: sugerida });
    setOutro(false);
  }

  return (
    <>
      <label className="campo">
        <span className="rotulo">Tipo de imposto</span>
        <select
          value={outro ? "outro" : nome}
          onChange={(evento) => {
            if (evento.target.value === "outro") {
              setOutro(true);
              setRascunho("");
              onChange("");
              return;
            }
            setOutro(false);
            const escolhido = evento.target.value;
            const sugerida = aliquotaDoTipo(escolhido, tiposSalvos);
            onChange(escolhido, sugerida ?? undefined);
          }}
        >
          {opcoes.map((tipo) => (
            <option key={tipo.nome} value={tipo.nome}>
              {tipo.nome} · {textoAliquota(tipo.aliquota)}%
            </option>
          ))}
          <option value="outro">Outro (criar tipo)</option>
        </select>
      </label>
      {outro ? (
        <Campo
          label="Nome do novo tipo"
          value={rascunho}
          onChange={setRascunho}
          inputMode="text"
          onBlur={() => confirmarOutro(rascunho)}
        />
      ) : null}
    </>
  );
}

export function ImpostoEmpresa({
  valor,
  aliquota,
  presets,
  tiposSalvos,
  onChange,
  onAliquota,
  onRegistrarTipo,
  onSalvarLista,
  onExcluirLista,
}: {
  valor: ImpostoEdicao;
  aliquota: string;
  presets: PresetImposto[];
  tiposSalvos: TipoImpostoSalvo[];
  onChange: (parcial: Partial<ImpostoEdicao>) => void;
  onAliquota: (aliquota: string) => void;
  onRegistrarTipo?: (tipo: TipoImpostoSalvo) => void;
  onSalvarLista?: () => void;
  onExcluirLista?: () => void;
}) {
  return (
    <>
      <label className="campo">
        <span className="rotulo">Empresas salvas</span>
        <select
          value={valor.presetId ?? ""}
          onChange={(evento) => {
            const preset = presets.find((item) => item.id === evento.target.value);
            if (!preset) {
              onChange({ presetId: null });
              return;
            }
            onChange({
              presetId: preset.id,
              nome: preset.nome,
              cnpj: preset.cnpj,
              base: preset.base,
            });
            onAliquota(textoAliquota(preset.aliquota));
          }}
        >
          <option value="">Digitar outra</option>
          {presets.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.nome} · {textoAliquota(preset.aliquota)}%
            </option>
          ))}
        </select>
      </label>
      <TipoImposto
        nome={valor.nome}
        tiposSalvos={tiposSalvos}
        onRegistrar={onRegistrarTipo}
        onChange={(nome, sugerida) => {
          const selecionado = presets.find((item) => item.id === valor.presetId);
          onChange(selecionado && selecionado.nome !== nome ? { nome, presetId: null } : { nome });
          if (sugerida != null) onAliquota(textoAliquota(sugerida));
        }}
      />
      <Campo label="CNPJ" value={mascaraCnpj(valor.cnpj)} onChange={(cnpj) => onChange({ cnpj: digitosCnpj(cnpj) })} inputMode="numeric" />
      <div className="dupla">
        <Campo
          label="Alíquota da empresa (%)"
          value={aliquota}
          onChange={(texto) => {
            onAliquota(texto);
            const numero = Number(String(texto).trim().replace(/\./g, "").replace(",", "."));
            if (valor.nome.trim() && Number.isFinite(numero) && numero >= 0 && numero < 100) {
              onRegistrarTipo?.({ nome: valor.nome, aliquota: numero });
            }
          }}
        />
        <label className="campo">
          <span className="rotulo">Base tributável</span>
          <select value={valor.base} onChange={(evento) => onChange({ base: evento.target.value as BaseTributavel })}>
            <option value="venda">Venda</option>
            <option value="nota">Nota fiscal</option>
          </select>
        </label>
      </div>
      {onSalvarLista || onExcluirLista ? (
        <div className="linha-acoes">
          {onSalvarLista ? (
            <button type="button" className="secundario" onClick={onSalvarLista}>
              Salvar na lista
            </button>
          ) : null}
          {onExcluirLista && valor.presetId ? (
            <button type="button" className="texto perigo" onClick={onExcluirLista}>
              Excluir da lista
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

export function ImpostoItem({
  valor,
  aliquota,
  tipo,
  tiposSalvos,
  notaNaTemu,
  onAliquota,
  onTipo,
  onRegistrarTipo,
  onChange,
}: {
  valor: ImpostoEdicao;
  aliquota: string;
  tipo: string;
  tiposSalvos: TipoImpostoSalvo[];
  notaNaTemu: boolean;
  onAliquota: (aliquota: string) => void;
  onTipo: (tipo: string, aliquotaSugerida?: number) => void;
  onRegistrarTipo?: (tipo: TipoImpostoSalvo) => void;
  onChange: (parcial: Partial<ImpostoEdicao>) => void;
}) {
  function extras(proximos: ImpostoExtra[]) {
    onChange({ extras: proximos });
  }

  return (
    <>
      <TipoImposto
        nome={tipo}
        tiposSalvos={tiposSalvos}
        onRegistrar={onRegistrarTipo}
        onChange={(nome, sugerida) => {
          onTipo(nome, sugerida);
          if (sugerida != null) onAliquota(textoAliquota(sugerida));
        }}
      />
      <Campo
        label="Alíquota deste item (%)"
        value={aliquota}
        onChange={(texto) => {
          onAliquota(texto);
          const numero = Number(String(texto).trim().replace(/\./g, "").replace(",", "."));
          if (valor.nome.trim() && Number.isFinite(numero) && numero >= 0 && numero < 100) {
            onRegistrarTipo?.({ nome: valor.nome, aliquota: numero });
          }
        }}
      />
      {valor.base === "nota" && notaNaTemu ? <p className="nota">Na Temu, use a nota das regras da plataforma.</p> : null}
      {valor.base === "nota" && !notaNaTemu ? (
        <Campo label="Valor da nota fiscal" value={valor.valorNota} onChange={(valorNota) => onChange({ valorNota })} />
      ) : null}
      {valor.extras.map((item) => (
        <div className="despesa" key={item.id}>
          <p className="kicker">Imposto extra</p>
          <div className="dupla">
            <Campo
              label="Nome do imposto extra"
              value={item.nome}
              inputMode="text"
              onChange={(nome) => {
                extras(valor.extras.map((atual) => (atual.id === item.id ? { ...atual, nome } : atual)));
                const limpo = nome.trim();
                const aliquotaExtra = Number(String(item.aliquota).trim().replace(/\./g, "").replace(",", "."));
                if (limpo && Number.isFinite(aliquotaExtra)) onRegistrarTipo?.({ nome: limpo, aliquota: aliquotaExtra });
              }}
            />
            <Campo
              label="Alíquota do imposto extra (%)"
              value={item.aliquota}
              onChange={(aliquotaExtra) => {
                extras(valor.extras.map((atual) => (atual.id === item.id ? { ...atual, aliquota: aliquotaExtra } : atual)));
                const limpo = item.nome.trim();
                const numero = Number(String(aliquotaExtra).trim().replace(/\./g, "").replace(",", "."));
                if (limpo && Number.isFinite(numero)) onRegistrarTipo?.({ nome: limpo, aliquota: numero });
              }}
            />
          </div>
          <button type="button" className="texto" onClick={() => extras(valor.extras.filter((atual) => atual.id !== item.id))}>
            Remover imposto extra
          </button>
        </div>
      ))}
      <button
        type="button"
        className="secundario"
        onClick={() => extras([...valor.extras, { id: crypto.randomUUID(), nome: "", aliquota: "" }])}
      >
        Adicionar imposto extra
      </button>
    </>
  );
}
