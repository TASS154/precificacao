import { useEffect, useRef, useState } from "react";
import { custoDoKit } from "../../domain/cost";
import { formatBRL, parseNumero } from "../../domain/money";
import type { KitProduto, Produto } from "../../domain/types";

const VISIVEIS = 12;

export function ProdutoSalvos({
  produtos,
  produtoAtual,
  quantidade,
  onUsar,
  onUsarKit,
  onAbrirLista,
}: {
  produtos: Produto[];
  produtoAtual: Produto | null;
  quantidade: string;
  onUsar: (produto: Produto) => void;
  onUsarKit: (produto: Produto, kit: KitProduto) => void;
  onAbrirLista: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState(produtoAtual?.nome ?? "");
  const caixa = useRef<HTMLDivElement>(null);
  const qtd = parseNumero(quantidade);
  const kitAtual = produtoAtual?.kits?.find((kit) => kit.quantidade === qtd) ?? null;

  useEffect(() => {
    setBusca(produtoAtual?.nome ?? "");
  }, [produtoAtual?.id, produtoAtual?.nome]);

  useEffect(() => {
    if (!aberto) return;
    function fechar(evento: MouseEvent) {
      if (!caixa.current?.contains(evento.target as Node)) setAberto(false);
    }
    function esc(evento: KeyboardEvent) {
      if (evento.key === "Escape") setAberto(false);
    }
    document.addEventListener("mousedown", fechar);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fechar);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto]);

  // Ao abrir com o nome do produto atual no campo, mostra a lista toda.
  const termo = busca.trim() === produtoAtual?.nome ? "" : busca.trim().toLocaleLowerCase("pt-BR");
  const filtrados = produtos.filter((item) => item.nome.toLocaleLowerCase("pt-BR").includes(termo));
  const visiveis = filtrados.slice(0, VISIVEIS);

  function escolher(acao: () => void, nome: string) {
    acao();
    setBusca(nome);
    setAberto(false);
  }

  return (
    <div className="produto-salvos" ref={caixa} data-tour="produtos-salvos">
      <label className="campo">
        <span className="rotulo">
          Produto salvo
          {kitAtual ? <em>kit {kitAtual.quantidade}</em> : null}
        </span>
        <input
          value={busca}
          role="combobox"
          aria-expanded={aberto}
          aria-autocomplete="list"
          placeholder={produtos.length ? "Buscar ou escolher" : "Nenhum produto salvo"}
          onFocus={(evento) => {
            evento.target.select();
            setAberto(true);
          }}
          onChange={(evento) => {
            setBusca(evento.target.value);
            setAberto(true);
          }}
        />
      </label>
      {aberto ? (
        <ul className="produto-lista" role="listbox">
          {visiveis.length ? (
            visiveis.map((produto) => (
              <li key={produto.id} className="produto-grupo">
                <button
                  type="button"
                  role="option"
                  aria-selected={produto.id === produtoAtual?.id && !kitAtual}
                  className={produto.id === produtoAtual?.id && !kitAtual ? "produto-opcao atual" : "produto-opcao"}
                  onClick={() => escolher(() => onUsar(produto), produto.nome)}
                >
                  <strong>{produto.nome}</strong>
                  <span>{formatBRL(produto.custoUnitario)}</span>
                </button>
                {produto.kits?.length ? (
                  <div className="produto-kits">
                    {produto.kits.map((kit) => {
                      const custo = custoDoKit(produto, kit);
                      if (!custo.ok) return null;
                      const atual = produto.id === produtoAtual?.id && kitAtual?.id === kit.id;
                      return (
                        <button
                          key={kit.id}
                          type="button"
                          role="option"
                          aria-selected={atual}
                          className={atual ? "kit-opcao atual" : "kit-opcao"}
                          onClick={() => escolher(() => onUsarKit(produto, kit), produto.nome)}
                        >
                          Kit {kit.quantidade} · {formatBRL(custo.total)}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </li>
            ))
          ) : (
            <li className="produto-vazia">{produtos.length ? "Nenhum nome bate com a busca." : "Use Guardar para salvar um produto."}</li>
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
              {filtrados.length > VISIVEIS ? `Ver todos os ${filtrados.length}` : "Ver lista completa"}
            </button>
          </li>
        </ul>
      ) : null}
    </div>
  );
}
