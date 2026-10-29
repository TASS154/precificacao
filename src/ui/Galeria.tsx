import { useEffect, useState, type ReactNode } from "react";
import { MARKETPLACES } from "../domain/types";
import { cnpjCompleto, mascaraCnpj, type ImpostoEdicao } from "../domain/imposto";
import { formatBRL, formatPercent, parseNumero } from "../domain/money";
import type { PresetImposto, Produto, SimulacaoSalva } from "../domain/types";
import { Campo } from "./Campo";
import { ImpostoCampos } from "./ImpostoCampos";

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
  const base = produto.impostoBase === "nota" ? "sobre a nota" : "sobre a venda";
  const nome = produto.impostoNome ? `${produto.impostoNome} · ${percentual}` : percentual;
  const cnpj = produto.impostoCnpj ? ` · ${mascaraCnpj(produto.impostoCnpj)}` : "";
  return `${nome} ${base}${cnpj}`;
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
  presets,
  notaNaTemu,
  onFechar,
  onGuardar,
  onSalvarLista,
}: {
  inicial: { nome: string; custo: string; imposto: ImpostoEdicao };
  presets: PresetImposto[];
  notaNaTemu: boolean;
  onFechar: () => void;
  onGuardar: (dados: { nome: string; custo: number; imposto: ImpostoEdicao }) => void;
  onSalvarLista: (imposto: ImpostoEdicao) => string | null;
}) {
  const [nome, setNome] = useState(inicial.nome);
  const [custo, setCusto] = useState(inicial.custo);
  const [imposto, setImposto] = useState(inicial.imposto);
  const [erro, setErro] = useState("");
  const [produtoAberto, setProdutoAberto] = useState(true);
  const [impostoAberto, setImpostoAberto] = useState(true);

  function confirmar() {
    const custoNumero = parseNumero(custo);
    const aliquotaNumero = parseNumero(imposto.aliquota);
    const nota = parseNumero(imposto.valorNota);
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
    if (aliquotaNumero == null || aliquotaNumero < 0 || aliquotaNumero >= 100) {
      setImpostoAberto(true);
      setErro("Informe a alíquota do imposto. Use 0 se não houver.");
      return;
    }
    if (!cnpjCompleto(imposto.cnpj)) {
      setImpostoAberto(true);
      setErro("O CNPJ precisa ter 14 dígitos.");
      return;
    }
    if (imposto.base === "nota" && !notaNaTemu && (nota == null || nota < 0)) {
      setImpostoAberto(true);
      setErro("Informe o valor da nota fiscal. A base tributável deste imposto é a nota.");
      return;
    }
    if (imposto.extras.some((item) => parseNumero(item.aliquota) == null)) {
      setImpostoAberto(true);
      setErro("Informe a alíquota de cada imposto extra.");
      return;
    }
    onGuardar({ nome: nome.trim(), custo: custoNumero, imposto });
  }

  return (
    <Modal titulo="Guardar produto" onFechar={onFechar} estreito>
      <p className="intro">O item fica salvo com este custo e com o imposto da empresa: nome, CNPJ, alíquota e base.</p>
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
            <ImpostoCampos
              valor={imposto}
              presets={presets}
              notaNaTemu={notaNaTemu}
              onChange={(parcial) => setImposto((atual) => ({ ...atual, ...parcial }))}
              onSalvarLista={() => {
                const id = onSalvarLista(imposto);
                if (id) setImposto((atual) => ({ ...atual, presetId: id }));
              }}
            />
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
