export type Aba = "ideal" | "lucro" | "custo";

const ITENS: { id: Aba; nome: string }[] = [
  { id: "ideal", nome: "Preço" },
  { id: "lucro", nome: "Lucro" },
  { id: "custo", nome: "Custo" },
];

export function Abas({ aba, onChange }: { aba: Aba; onChange: (aba: Aba) => void }) {
  return (
    <div className="segmentos" role="tablist" aria-label="Calculadoras" data-tour="modos">
      {ITENS.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          className={aba === item.id ? "segmento ativo" : "segmento"}
          aria-selected={aba === item.id}
          onClick={() => onChange(item.id)}
        >
          {item.nome}
        </button>
      ))}
    </div>
  );
}

type Sincronia = "salvo" | "salvando" | "offline" | null;

function Icone({ nome }: { nome: "produtos" | "simulacoes" | "guardar" | "menu" }) {
  const caminhos = {
    produtos: "M4 7l8-4 8 4v10l-8 4-8-4V7zm0 0l8 4 8-4M12 11v10",
    simulacoes: "M5 4h14v16H5zM8 8h8M8 12h8M8 16h5",
    guardar: "M12 5v14M5 12h14",
    menu: "M4 7h16M4 12h16M4 17h16",
  } as const;
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
      <path d={caminhos[nome]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Cabeçalho do app: marca, calculadoras, atalhos (no computador) e estado do salvamento. */
export function Topo({
  aba,
  onAba,
  estreito,
  sincronia,
  onTentarDeNovo,
  onProdutos,
  onSimulacoes,
  onGuardar,
  onMenu,
  totalSimulacoes,
}: {
  aba: Aba;
  onAba: (aba: Aba) => void;
  estreito: boolean;
  sincronia: Sincronia;
  onTentarDeNovo: () => void;
  onProdutos: () => void;
  onSimulacoes: () => void;
  onGuardar?: () => void;
  onMenu?: () => void;
  totalSimulacoes: number;
}) {
  return (
    <header className="topo">
      <div className="topo-linha">
        <p className="marca" aria-hidden="true">
          Precificar
        </p>
        <EstadoSalvo sincronia={sincronia} onTentarDeNovo={onTentarDeNovo} />
        {!estreito ? (
          <div className="topo-acoes">
            <button type="button" className="acao-topo" onClick={onProdutos} data-tour="produtos-salvos-lista">
              <Icone nome="produtos" />
              Produtos
            </button>
            <button type="button" className="acao-topo" onClick={onSimulacoes}>
              <Icone nome="simulacoes" />
              Simulações{totalSimulacoes ? <span className="contador">{totalSimulacoes}</span> : null}
            </button>
            {onGuardar ? (
              <button type="button" className="acao-topo destaque" onClick={onGuardar} data-tour="guardar">
                <Icone nome="guardar" />
                Guardar produto
              </button>
            ) : null}
          </div>
        ) : null}
        {onMenu ? (
          <button type="button" className="acao-topo menu" onClick={onMenu} aria-label="Menu e ajuda">
            <Icone nome="menu" />
            {estreito ? null : "Menu"}
          </button>
        ) : null}
      </div>
      <Abas aba={aba} onChange={onAba} />
    </header>
  );
}

function EstadoSalvo({ sincronia, onTentarDeNovo }: { sincronia: Sincronia; onTentarDeNovo: () => void }) {
  return (
    <p className={sincronia ? `sincronia sincronia-${sincronia}` : "sincronia"} role="status" aria-live="polite">
      {sincronia ? <span className="sincronia-ponto" aria-hidden="true" /> : null}
      {sincronia === "salvo" ? "Salvo" : sincronia === "salvando" ? "Salvando…" : sincronia === "offline" ? "Sem conexão" : ""}
      {sincronia === "offline" ? (
        <button type="button" className="texto" onClick={onTentarDeNovo}>
          Tentar de novo
        </button>
      ) : null}
    </p>
  );
}

/** Barra de ações do celular: sempre visível, cabe em 280px. */
export function BarraInferior({
  onProdutos,
  onSimulacoes,
  onGuardar,
  totalSimulacoes,
}: {
  onProdutos: () => void;
  onSimulacoes: () => void;
  onGuardar?: () => void;
  totalSimulacoes: number;
}) {
  return (
    <nav className="barra-inferior" aria-label="Atalhos">
      <button type="button" onClick={onProdutos} data-tour="produtos-salvos-lista">
        <Icone nome="produtos" />
        <span>Produtos</span>
      </button>
      <button type="button" onClick={onSimulacoes}>
        <Icone nome="simulacoes" />
        <span>Simulações</span>
        {totalSimulacoes ? <span className="contador">{totalSimulacoes}</span> : null}
      </button>
      <button type="button" onClick={onGuardar} disabled={!onGuardar} data-tour="guardar">
        <Icone nome="guardar" />
        <span>Guardar</span>
      </button>
    </nav>
  );
}
