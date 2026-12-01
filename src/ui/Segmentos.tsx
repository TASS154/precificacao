import type { CSSProperties } from "react";

/**
 * Controle segmentado com indicador que desliza até a opção ativa.
 * `abas` usa a semântica de abas (tablist); sem ela, botões alternáveis.
 */
export function Segmentos<T extends string>({
  rotulo,
  valor,
  opcoes,
  onChange,
  abas = false,
  pequeno = false,
  tour,
}: {
  rotulo: string;
  valor: T;
  opcoes: { id: T; nome: string; extra?: number }[];
  onChange: (valor: T) => void;
  abas?: boolean;
  pequeno?: boolean;
  tour?: string;
}) {
  const indice = Math.max(
    0,
    opcoes.findIndex((opcao) => opcao.id === valor),
  );
  const estilo = { "--n": opcoes.length, "--i": indice } as CSSProperties;
  return (
    <div
      className={pequeno ? "segmentos pequeno" : "segmentos"}
      role={abas ? "tablist" : "group"}
      aria-label={rotulo}
      style={estilo}
      data-tour={tour}
    >
      <span className="segmento-indicador" aria-hidden="true" />
      {opcoes.map((opcao) => {
        const ativo = opcao.id === valor;
        return (
          <button
            key={opcao.id}
            type="button"
            className={ativo ? "segmento ativo" : "segmento"}
            {...(abas ? { role: "tab", "aria-selected": ativo } : { "aria-pressed": ativo })}
            onClick={() => onChange(opcao.id)}
          >
            {opcao.nome}
            {opcao.extra != null ? <span className="contador">{opcao.extra}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
