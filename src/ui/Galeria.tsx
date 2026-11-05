import { useEffect, useState, type ReactNode } from "react";
import { MARKETPLACES } from "../domain/types";
import { cnpjCompleto, mascaraCnpj, type ImpostoEdicao } from "../domain/imposto";
import { formatBRL, formatPercent, parseNumero } from "../domain/money";
import type { PresetImposto, Produto, SimulacaoSalva, TipoImpostoSalvo } from "../domain/types";
import { Campo } from "./Campo";
import { ImpostoEmpresa, ImpostoItem } from "./ImpostoCampos";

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
              <div className="menu-bolha-topo">
                <button type="button" className="galeria-abrir" onClick={() => onUsarProduto(produto)}>
                  <strong>{produto.nome}</strong>
                  <span className="galeria-preco">{formatBRL(produto.custoUnitario)}</span>
                  <span className="galeria-imposto">{rotuloImposto(produto)}</span>
                </button>
                <div className="menu-registro-acoes">
                  <button type="button" className="texto" onClick={() => onEditarProduto(produto)}>
                    Editar
                  </button>
                  {confirmar === produto.id ? (
                    <button type="button" className="texto perigo" onClick={() => onExcluirProduto(produto.id)}>
                      Confirmar
                    </button>
                  ) : (
                    <button type="button" className="texto" onClick={() => setConfirmar(produto.id)}>
                      Excluir
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="apoio galeria-vazia">Nenhum produto salvo.</p>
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
  tiposSalvos,
  notaNaTemu,
  partePedido = null,
  onFechar,
  onRegistrarTipo,
  onGuardar,
  onSalvarLista,
  onExcluirPreset,
}: {
  inicial: { nome: string; custo: string; imposto: ImpostoEdicao };
  presets: PresetImposto[];
  tiposSalvos: TipoImpostoSalvo[];
  notaNaTemu: boolean;
  partePedido?: "item" | "item-imposto" | "empresa" | null;
  onFechar: () => void;
  onRegistrarTipo: (tipo: TipoImpostoSalvo) => void;
  onGuardar: (dados: { nome: string; custo: number; imposto: ImpostoEdicao; tipoEmpresa: string; aliquotaEmpresa: string }) => void;
  onSalvarLista: (imposto: ImpostoEdicao) => string | null;
  onExcluirPreset?: (id: string) => void;
}) {
  const [nome, setNome] = useState(inicial.nome);
  const [custo, setCusto] = useState(inicial.custo);
  const [item, setItem] = useState<ImpostoEdicao>(() => ({
    ...inicial.imposto,
    nome: inicial.imposto.nome,
    aliquota: inicial.imposto.aliquota,
  }));
  const [empresa, setEmpresa] = useState<ImpostoEdicao>(() => ({
    ...inicial.imposto,
    extras: [],
    valorNota: "",
  }));
  const [aliquotaEmpresa, setAliquotaEmpresa] = useState(inicial.imposto.aliquota);
  const [aliquotaItem, setAliquotaItem] = useState(inicial.imposto.aliquota);
  const [erro, setErro] = useState("");
  const [parte, setParte] = useState<"item" | "item-imposto" | "empresa">(partePedido ?? "item");

  useEffect(() => {
    if (partePedido) setParte(partePedido);
  }, [partePedido]);

  function confirmar() {
    const custoNumero = parseNumero(custo);
    const aliquotaNumero = parseNumero(aliquotaItem);
    const aliquotaDaEmpresa = parseNumero(aliquotaEmpresa);
    const nota = parseNumero(item.valorNota);
    const empresaPreenchida = Boolean(empresa.nome.trim() || aliquotaEmpresa.trim() || empresa.cnpj.trim());
    if (!nome.trim()) {
      setParte("item");
      setErro("Dê um nome ao produto.");
      return;
    }
    if (custoNumero == null || custoNumero < 0) {
      setParte("item");
      setErro("Informe o custo do produto.");
      return;
    }
    if (!item.nome.trim() || aliquotaNumero == null || aliquotaNumero < 0 || aliquotaNumero >= 100) {
      setParte("item-imposto");
      setErro("Escolha o tipo e a alíquota do item. Use 0 se não houver imposto.");
      return;
    }
    if (item.base === "nota" && !notaNaTemu && (nota == null || nota < 0)) {
      setParte("item-imposto");
      setErro("Informe o valor da nota.");
      return;
    }
    if (item.extras.some((extra) => parseNumero(extra.aliquota) == null)) {
      setParte("item-imposto");
      setErro("Informe a alíquota de cada imposto extra.");
      return;
    }
    if (empresaPreenchida) {
      if (!empresa.nome.trim() || aliquotaDaEmpresa == null || aliquotaDaEmpresa < 0 || aliquotaDaEmpresa >= 100) {
        setParte("empresa");
        setErro("Para guardar a empresa, escolha o tipo e a alíquota.");
        return;
      }
      if (!cnpjCompleto(empresa.cnpj)) {
        setParte("empresa");
        setErro("O CNPJ precisa ter 14 dígitos.");
        return;
      }
    }
    onGuardar({
      nome: nome.trim(),
      custo: custoNumero,
      imposto: { ...item, aliquota: aliquotaItem },
      tipoEmpresa: empresaPreenchida ? empresa.nome : "",
      aliquotaEmpresa: empresaPreenchida ? aliquotaEmpresa : "",
    });
  }

  return (
    <Modal titulo="Guardar" onFechar={onFechar}>
      <div className="chips" role="tablist" aria-label="O que guardar">
        {(
          [
            ["item", "Item"],
            ["item-imposto", "Imposto do item"],
            ["empresa", "Imposto da empresa"],
          ] as const
        ).map(([id, rotulo]) => (
          <button key={id} type="button" role="tab" className={parte === id ? "chip ativo" : "chip"} aria-selected={parte === id} onClick={() => setParte(id)}>
            {rotulo}
          </button>
        ))}
      </div>
      <div className="painel-troca" key={parte} data-tour={`guardar-${parte}`}>
        {parte === "item" ? (
          <>
            <Campo label="Nome do produto" value={nome} onChange={setNome} inputMode="text" />
            <Campo label="Custo" value={custo} onChange={setCusto} />
          </>
        ) : null}
        {parte === "item-imposto" ? (
          <ImpostoItem
            valor={item}
            aliquota={aliquotaItem}
            tipo={item.nome}
            tiposSalvos={tiposSalvos}
            notaNaTemu={notaNaTemu}
            onAliquota={setAliquotaItem}
            onTipo={(tipo, sugerida) => {
              setItem((atual) => ({ ...atual, nome: tipo, presetId: null }));
              if (sugerida != null) setAliquotaItem(String(sugerida).replace(".", ","));
            }}
            onRegistrarTipo={onRegistrarTipo}
            onChange={(parcial) => setItem((atual) => ({ ...atual, ...parcial }))}
          />
        ) : null}
        {parte === "empresa" ? (
          <ImpostoEmpresa
            valor={empresa}
            aliquota={aliquotaEmpresa}
            presets={presets}
            tiposSalvos={tiposSalvos}
            onAliquota={setAliquotaEmpresa}
            onRegistrarTipo={onRegistrarTipo}
            onChange={(parcial) => setEmpresa((atual) => ({ ...atual, ...parcial }))}
            onSalvarLista={() => {
              const id = onSalvarLista({ ...empresa, aliquota: aliquotaEmpresa });
              if (id) setEmpresa((atual) => ({ ...atual, presetId: id }));
            }}
            onExcluirLista={
              empresa.presetId
                ? () => {
                    onExcluirPreset?.(empresa.presetId!);
                    setEmpresa((atual) => ({ ...atual, presetId: null }));
                  }
                : undefined
            }
          />
        ) : null}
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
