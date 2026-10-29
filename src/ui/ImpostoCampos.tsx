import type { BaseTributavel, ImpostoExtra, PresetImposto } from "../domain/types";
import { digitosCnpj, mascaraCnpj, type ImpostoEdicao } from "../domain/imposto";
import { Campo } from "./Campo";

export function ImpostoEmpresa({
  valor,
  aliquota,
  presets,
  onChange,
  onAliquota,
  onSalvarLista,
}: {
  valor: ImpostoEdicao;
  aliquota: string;
  presets: PresetImposto[];
  onChange: (parcial: Partial<ImpostoEdicao>) => void;
  onAliquota: (aliquota: string) => void;
  onSalvarLista?: () => void;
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
            onAliquota(String(preset.aliquota).replace(".", ","));
          }}
        >
          <option value="">Digitar outra</option>
          {presets.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.nome}
            </option>
          ))}
        </select>
      </label>
      <div className="dupla">
        <Campo
          label="Nome"
          value={valor.nome}
          onChange={(nome) => {
            const selecionado = presets.find((item) => item.id === valor.presetId);
            onChange(selecionado && selecionado.nome !== nome ? { nome, presetId: null } : { nome });
          }}
          inputMode="text"
        />
        <Campo
          label="CNPJ"
          value={mascaraCnpj(valor.cnpj)}
          onChange={(cnpj) => onChange({ cnpj: digitosCnpj(cnpj) })}
          inputMode="numeric"
        />
      </div>
      <div className="dupla">
        <Campo
          label="Alíquota (%)"
          value={aliquota}
          onChange={onAliquota}
        />
        <label className="campo">
          <span className="rotulo">Base tributável</span>
          <select value={valor.base} onChange={(evento) => onChange({ base: evento.target.value as BaseTributavel })}>
            <option value="venda">Venda</option>
            <option value="nota">Nota fiscal</option>
          </select>
        </label>
      </div>
      {onSalvarLista ? (
        <button type="button" className="secundario" onClick={onSalvarLista}>
          Salvar na lista
        </button>
      ) : null}
    </>
  );
}

export function ImpostoItem({
  valor,
  aliquota,
  notaNaTemu,
  onAliquota,
  onChange,
}: {
  valor: ImpostoEdicao;
  aliquota: string;
  notaNaTemu: boolean;
  onAliquota: (aliquota: string) => void;
  onChange: (parcial: Partial<ImpostoEdicao>) => void;
}) {
  function extras(proximos: ImpostoExtra[]) {
    onChange({ extras: proximos });
  }

  return (
    <>
      <Campo label="Alíquota deste item (%)" value={aliquota} onChange={onAliquota} />
      {valor.base === "nota" && notaNaTemu ? (
        <p className="nota">Na Temu, use a nota das regras da plataforma.</p>
      ) : null}
      {valor.base === "nota" && !notaNaTemu ? (
        <Campo
          label="Valor da nota fiscal"
          value={valor.valorNota}
          onChange={(valorNota) => onChange({ valorNota })}
        />
      ) : null}
      {valor.extras.map((item) => (
        <div className="despesa" key={item.id}>
          <div className="dupla">
            <Campo
              label="Imposto extra"
              value={item.nome}
              inputMode="text"
              onChange={(nome) => extras(valor.extras.map((atual) => (atual.id === item.id ? { ...atual, nome } : atual)))}
            />
            <Campo
              label="Alíquota (%)"
              value={item.aliquota}
              onChange={(aliquotaExtra) => extras(valor.extras.map((atual) => (atual.id === item.id ? { ...atual, aliquota: aliquotaExtra } : atual)))}
            />
          </div>
          <button type="button" className="texto" onClick={() => extras(valor.extras.filter((atual) => atual.id !== item.id))}>
            Remover
          </button>
        </div>
      ))}
      <button type="button" className="secundario" onClick={() => extras([...valor.extras, { id: crypto.randomUUID(), nome: "", aliquota: "" }])}>
        Adicionar imposto
      </button>
    </>
  );
}
