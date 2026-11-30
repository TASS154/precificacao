import { useEffect, useState } from "react";
import { aliquotaDoTipo, listaTiposImposto, textoAliquota, tipoDeImposto } from "../domain/imposto";
import { LIMITES } from "../domain/limites";
import type { TipoImpostoSalvo } from "../domain/types";
import { Campo } from "./Campo";

export function TipoImposto({
  nome,
  tiposSalvos = [],
  onChange,
}: {
  nome: string;
  tiposSalvos?: TipoImpostoSalvo[];
  onChange: (nome: string, aliquotaSugerida?: number) => void;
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
          maxLength={LIMITES.nomeImposto}
          onBlur={() => confirmarOutro(rascunho)}
        />
      ) : null}
    </>
  );
}
