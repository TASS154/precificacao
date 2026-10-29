import { useEffect, useState, type ReactNode } from "react";
import { MARKETPLACES } from "../domain/types";
import { formatBRL, formatPercent, parseNumero } from "../domain/money";
import type { Produto, SimulacaoSalva } from "../domain/types";
import { Campo } from "./Campo";

function Modal({
  titulo,
  onFechar,
  children,
  estreito = false,
}: {
  titulo: string;
  onFechar: () => void;
  children: ReactNode;
  estreito?: boolean;
}) {
  useEffect(() => {
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === "Escape") onFechar();
    }
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [onFechar]);

  return (
    <div className="cortina" onClick={onFechar}>
      <div
        className={estreito ? "painel-modal estreito" : "painel-modal"}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal"
        onClick={(evento) => evento.stopPropagation()}
      >
        <div className="modal-topo">
          <h2 id="titulo-modal">{titulo}</h2>
          <button type="button" className="texto" onClick={onFechar}>
            Fechar
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function rotuloImposto(produto: Produto): string {
  if (produto.impostoAliquota == null && !produto.impostoNome) return "Sem imposto";
  const percentual = formatPercent(produto.impostoAliquota ?? 0);
  return produto.impostoNome ? `${produto.impostoNome} · ${percentual}` : percentual;
}

export function Galeria({
  produtos,
  simulacoes,
  produtoAtualId,
  onFechar,
  onUsarProduto,
  onEditarProduto,
  onExcluirProduto,
  onAbrirSimulacao,
  onDuplicarSimulacao,
  onExcluirSimulacao,
}: {
  produtos: Produto[];
  simulacoes: SimulacaoSalva[];
  produtoAtualId: string | null;
  onFechar: () => void;
  onUsarProduto: (produto: Produto) => void;
  onEditarProduto: (produto: Produto) => void;
  onExcluirProduto: (id: string) => void;
  onAbrirSimulacao: (simulacao: SimulacaoSalva) => void;
  onDuplicarSimulacao: (simulacao: SimulacaoSalva) => void;
  onExcluirSimulacao: (id: string) => void;
}) {
  const [busca, setBusca] = useState("");
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const nomes = Object.fromEntries(MARKETPLACES.map((item) => [item.id, item.nome]));
  const produtosFiltrados = produtos.filter((item) => item.nome.toLocaleLowerCase("pt-BR").includes(termo));
  const simulacoesFiltradas = simulacoes.filter((item) => item.nome.toLocaleLowerCase("pt-BR").includes(termo));

  return (
    <Modal titulo="Produtos salvos" onFechar={onFechar}>
      <label className="campo">
        <span className="rotulo">Buscar</span>
        <input value={busca} onChange={(evento) => setBusca(evento.target.value)} placeholder="Nome" autoFocus />
      </label>
      {produtosFiltrados.length ? (
        <div className="galeria">
          {produtosFiltrados.map((produto) => (
            <article key={produto.id} className={produto.id === produtoAtualId ? "galeria-card atual" : "galeria-card"}>
              <button type="button" className="galeria-abrir" onClick={() => onUsarProduto(produto)}>
                <strong>{produto.nome}</strong>
                <span className="galeria-preco">{formatBRL(produto.custoUnitario)}</span>
                <span className="galeria-imposto">{rotuloImposto(produto)}</span>
              </button>
              <div className="linha-acoes">
                <button type="button" className="texto" onClick={() => onEditarProduto(produto)}>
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
            </article>
          ))}
        </div>
      ) : (
        <p className="apoio galeria-vazia">Nenhum produto salvo. Use + para guardar o custo e o imposto.</p>
      )}

      {simulacoes.length ? (
        <section className="galeria-simulacoes">
          <h3>Simulações</h3>
          {simulacoesFiltradas.length ? (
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
        </section>
      ) : null}
    </Modal>
  );
}

export function GuardarProduto({
  inicial,
  onFechar,
  onGuardar,
}: {
  inicial: { nome: string; custo: string; impostoNome: string; impostoAliquota: string };
  onFechar: () => void;
  onGuardar: (dados: { nome: string; custo: number; impostoNome: string; impostoAliquota: number }) => void;
}) {
  const [nome, setNome] = useState(inicial.nome);
  const [custo, setCusto] = useState(inicial.custo);
  const [impostoNome, setImpostoNome] = useState(inicial.impostoNome);
  const [aliquota, setAliquota] = useState(inicial.impostoAliquota);
  const [erro, setErro] = useState("");
  const [produtoAberto, setProdutoAberto] = useState(true);
  const [impostoAberto, setImpostoAberto] = useState(true);

  function confirmar() {
    const custoNumero = parseNumero(custo);
    const aliquotaNumero = parseNumero(aliquota);
    if (!nome.trim()) {
      setProdutoAberto(true);
      setErro("Dê um nome ao produto.");
      return;
    }
    if (custoNumero == null || custoNumero < 0) {
      setProdutoAberto(true);
      setErro("Informe o custo do produto.");
      return;
    }
    if (aliquotaNumero == null || aliquotaNumero < 0) {
      setImpostoAberto(true);
      setErro("Informe a alíquota do imposto. Use 0 se não houver.");
      return;
    }
    onGuardar({
      nome: nome.trim(),
      custo: custoNumero,
      impostoNome: impostoNome.trim(),
      impostoAliquota: aliquotaNumero,
    });
  }

  return (
    <Modal titulo="Guardar produto" onFechar={onFechar} estreito>
      <p className="intro">O item fica salvo com este custo e com o imposto, nome e percentual.</p>
      <div className="guardar-secoes">
        <section className={produtoAberto ? "guardar-secao aberta" : "guardar-secao"}>
          <button
            type="button"
            className="guardar-aba"
            aria-expanded={produtoAberto}
            onClick={() => setProdutoAberto((aberto) => !aberto)}
          >
            Produto
            <span>{produtoAberto ? "Fechar" : "Abrir"}</span>
          </button>
          {produtoAberto ? (
            <>
              <Campo label="Nome do produto" value={nome} onChange={setNome} inputMode="text" />
              <Campo label="Custo" value={custo} onChange={setCusto} hint="Custo unitário, já com a embalagem dele." />
            </>
          ) : null}
        </section>
        <section className={impostoAberto ? "guardar-secao aberta" : "guardar-secao"}>
          <button
            type="button"
            className="guardar-aba"
            aria-expanded={impostoAberto}
            onClick={() => setImpostoAberto((aberto) => !aberto)}
          >
            Imposto
            <span>{impostoAberto ? "Fechar" : "Abrir"}</span>
          </button>
          {impostoAberto ? (
            <div className="dupla">
              <Campo label="Nome do imposto" value={impostoNome} onChange={setImpostoNome} inputMode="text" />
              <Campo label="Alíquota (%)" value={aliquota} onChange={setAliquota} />
            </div>
          ) : null}
        </section>
      </div>
      {erro ? <p className="nota">{erro}</p> : null}
      <div className="linha-acoes modal-acoes">
        <button type="button" className="secundario" onClick={onFechar}>
          Cancelar
        </button>
        <button type="button" className="primario modal-primario" onClick={confirmar}>
          Guardar
        </button>
      </div>
    </Modal>
  );
}
