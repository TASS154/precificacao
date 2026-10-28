import { useState } from "react";
import { MARKETPLACES } from "../domain/types";
import { formatBRL, formatPercent } from "../domain/money";
import type { Produto, SimulacaoSalva } from "../domain/types";

export function Salvos({
  produtos,
  simulacoes,
  onAbrirProduto,
  onUsarProduto,
  onExcluirProduto,
  onAbrirSimulacao,
  onDuplicarSimulacao,
  onExcluirSimulacao,
}: {
  produtos: Produto[];
  simulacoes: SimulacaoSalva[];
  onAbrirProduto: (produto: Produto) => void;
  onUsarProduto: (produto: Produto) => void;
  onExcluirProduto: (id: string) => void;
  onAbrirSimulacao: (simulacao: SimulacaoSalva) => void;
  onDuplicarSimulacao: (simulacao: SimulacaoSalva) => void;
  onExcluirSimulacao: (id: string) => void;
}) {
  const [aba, setAba] = useState<"produtos" | "simulacoes">("produtos");
  const [busca, setBusca] = useState("");
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const nomes = Object.fromEntries(MARKETPLACES.map((item) => [item.id, item.nome]));

  const produtosFiltrados = produtos.filter((item) => item.nome.toLocaleLowerCase("pt-BR").includes(termo));
  const simulacoesFiltradas = simulacoes.filter((item) => item.nome.toLocaleLowerCase("pt-BR").includes(termo));

  return (
    <div className="coluna">
      <section>
        <h2>Salvos</h2>
        <p className="intro">Produtos e simulações ficam neste navegador. Abrir uma simulação não altera o histórico até você salvar de novo.</p>
        <div className="opcoes">
          <button type="button" className={aba === "produtos" ? "opcao ativa" : "opcao"} onClick={() => setAba("produtos")}>
            Produtos
          </button>
          <button type="button" className={aba === "simulacoes" ? "opcao ativa" : "opcao"} onClick={() => setAba("simulacoes")}>
            Simulações
          </button>
        </div>
        <label className="campo">
          <span className="rotulo">Buscar</span>
          <input value={busca} onChange={(evento) => setBusca(evento.target.value)} placeholder="Nome" />
        </label>
      </section>

      {aba === "produtos" ? (
        produtosFiltrados.length ? (
          <ul className="lista">
            {produtosFiltrados.map((produto) => (
              <li key={produto.id} className="cartao">
                <div>
                  <strong>{produto.nome}</strong>
                  <p>
                    {formatBRL(produto.custoUnitario)} · {produto.modo === "fabricacao" ? "Fabricação" : produto.modo === "revenda" ? "Revenda" : "Fabricação e revenda"}
                  </p>
                </div>
                <div className="linha-acoes">
                  <button type="button" className="secundario" onClick={() => onUsarProduto(produto)}>
                    Usar
                  </button>
                  <button type="button" className="secundario" onClick={() => onAbrirProduto(produto)}>
                    Editar
                  </button>
                  {confirmar === produto.id ? (
                    <button type="button" className="texto perigo" onClick={() => onExcluirProduto(produto.id)}>
                      Confirmar exclusão
                    </button>
                  ) : (
                    <button type="button" className="texto" onClick={() => setConfirmar(produto.id)}>
                      Excluir
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="apoio">Nenhum produto salvo com esse nome.</p>
        )
      ) : simulacoesFiltradas.length ? (
        <ul className="lista">
          {simulacoesFiltradas.map((simulacao) => (
            <li key={simulacao.id} className="cartao">
              <div>
                <strong>{simulacao.nome}</strong>
                <p>
                  {simulacao.calculadora === "ideal" ? "Preço ideal" : "Lucro da venda"} · {nomes[simulacao.marketplace]} ·{" "}
                  {new Date(simulacao.criadaEm).toLocaleString("pt-BR")}
                </p>
                <p>
                  Preço {formatBRL(simulacao.resumo.precoEfetivo)} · Lucro {formatBRL(simulacao.resumo.lucro)}
                  {simulacao.resumo.margem != null ? ` · Margem ${formatPercent(simulacao.resumo.margem)}` : ""}
                </p>
              </div>
              <div className="linha-acoes">
                <button type="button" className="secundario" onClick={() => onAbrirSimulacao(simulacao)}>
                  Abrir
                </button>
                <button type="button" className="secundario" onClick={() => onDuplicarSimulacao(simulacao)}>
                  Duplicar
                </button>
                {confirmar === simulacao.id ? (
                  <button type="button" className="texto perigo" onClick={() => onExcluirSimulacao(simulacao.id)}>
                    Confirmar exclusão
                  </button>
                ) : (
                  <button type="button" className="texto" onClick={() => setConfirmar(simulacao.id)}>
                    Excluir
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="apoio">Nenhuma simulação salva com esse nome.</p>
      )}
    </div>
  );
}
