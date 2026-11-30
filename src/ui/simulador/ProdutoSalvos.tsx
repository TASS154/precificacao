import { useEffect, useRef, useState } from "react";
import { formatBRL } from "../../domain/money";
import type { Produto } from "../../domain/types";

export function ProdutoSalvos({
  produtos,
  produtoAtual,
  onUsar,
  onAbrirLista,
}: {
  produtos: Produto[];
  produtoAtual: Produto | null;
  onUsar: (produto: Produto) => void;
  onAbrirLista: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState(produtoAtual?.nome ?? "");
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setBusca(produtoAtual?.nome ?? "");
  }, [produtoAtual?.id, produtoAtual?.nome]);

  useEffect(() => {
    if (!aberto) return;
    function fechar(evento: MouseEvent) {
      if (!caixa.current?.contains(evento.target as Node)) setAberto(false);
    }
    document.addEventListener("mousedown", fechar);
    return () => document.removeEventListener("mousedown", fechar);
  }, [aberto]);

  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const filtrados = produtos.filter((item) => item.nome.toLocaleLowerCase("pt-BR").includes(termo)).slice(0, 8);

  return (
    <div className="produto-salvos" ref={caixa} data-tour="produtos-salvos">
      <label className="campo">
        <span className="rotulo">Produtos salvos</span>
        <input
          value={busca}
          placeholder={produtos.length ? "Buscar ou escolher" : "Nenhum produto salvo"}
          onFocus={() => setAberto(true)}
          onChange={(evento) => {
            setBusca(evento.target.value);
            setAberto(true);
          }}
        />
      </label>
      {aberto ? (
        <ul className="produto-lista" role="listbox">
          {filtrados.length ? (
            filtrados.map((produto) => (
              <li key={produto.id}>
                <button
                  type="button"
                  className={produto.id === produtoAtual?.id ? "produto-opcao atual" : "produto-opcao"}
                  onClick={() => {
                    onUsar(produto);
                    setBusca(produto.nome);
                    setAberto(false);
                  }}
                >
                  <strong>{produto.nome}</strong>
                  <span>{formatBRL(produto.custoUnitario)}</span>
                </button>
              </li>
            ))
          ) : (
            <li className="produto-vazia">{produtos.length ? "Nenhum nome bate com a busca." : "Use + para guardar um produto."}</li>
          )}
          <li>
            <button
              type="button"
              className="produto-opcao lista"
              onClick={() => {
                setAberto(false);
                onAbrirLista();
              }}
            >
              Ver lista completa
            </button>
          </li>
        </ul>
      ) : null}
    </div>
  );
}
