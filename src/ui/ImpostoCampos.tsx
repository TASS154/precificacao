import type { BaseTributavel, ImpostoExtra, PresetImposto } from "../domain/types";
import { digitosCnpj, mascaraCnpj, type ImpostoEdicao } from "../domain/imposto";
import { Campo } from "./Campo";

export function ImpostoCampos({
  valor,
  presets,
  notaNaTemu,
  onChange,
  onSalvarLista,
}: {
  valor: ImpostoEdicao;
  presets: PresetImposto[];
  notaNaTemu: boolean;
  onChange: (parcial: Partial<ImpostoEdicao>) => void;
  onSalvarLista?: () => void;
}) {
  function extras(proximos: ImpostoExtra[]) {
    onChange({ extras: proximos });
  }

  return (
    <>
      <label className="campo">
        <span className="rotulo">Impostos salvos</span>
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
              aliquota: String(preset.aliquota).replace(".", ","),
              base: preset.base,
            });
          }}
        >
          <option value="">Digitar outro</option>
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
          hint="Ex.: Empresa A — 9%"
        />
        <Campo label="CNPJ" value={mascaraCnpj(valor.cnpj)} onChange={(cnpj) => onChange({ cnpj: digitosCnpj(cnpj) })} inputMode="numeric" hint="Da empresa deste imposto. Vazio se ainda não houver." />
      </div>
      <div className="dupla">
        <Campo
          label="Alíquota (%)"
          value={valor.aliquota}
          onChange={(aliquota) => onChange({ aliquota })}
          hint={valor.base === "nota" ? "Incide sobre a nota, não sobre o repasse." : "Incide sobre a venda, não sobre o repasse."}
        />
        <label className="campo">
          <span className="rotulo">Base tributável</span>
          <select value={valor.base} onChange={(evento) => onChange({ base: evento.target.value as BaseTributavel })}>
            <option value="venda">Venda</option>
            <option value="nota">Nota fiscal</option>
          </select>
          <small>{valor.base === "nota" ? "O percentual usa o valor da nota." : "O percentual usa o preço efetivo da venda."}</small>
        </label>
      </div>
      {valor.base === "nota" && notaNaTemu ? (
        <p className="nota">Na Temu, este imposto usa o valor da nota fiscal informado nas regras da plataforma.</p>
      ) : null}
      {valor.base === "nota" && !notaNaTemu ? (
        <Campo label="Valor da nota fiscal" value={valor.valorNota} onChange={(valorNota) => onChange({ valorNota })} hint="Base do imposto. Pode ser diferente do preço do anúncio." />
      ) : null}
      {onSalvarLista ? (
        <button type="button" className="secundario" onClick={onSalvarLista}>
          Salvar na lista
        </button>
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
              onChange={(aliquota) => extras(valor.extras.map((atual) => (atual.id === item.id ? { ...atual, aliquota } : atual)))}
            />
          </div>
          <button type="button" className="texto" onClick={() => extras(valor.extras.filter((atual) => atual.id !== item.id))}>
            Remover
          </button>
        </div>
      ))}
      <button
        type="button"
        className="secundario"
        onClick={() => extras([...valor.extras, { id: crypto.randomUUID(), nome: "", aliquota: "" }])}
      >
        Adicionar imposto
      </button>
    </>
  );
}
