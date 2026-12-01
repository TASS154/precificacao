import { useEffect, useState, type CSSProperties } from "react";
import { MARKETPLACES } from "../domain/types";
import { cnpjCompleto, mascaraCnpj, type ImpostoEdicao } from "../domain/imposto";
import { LIMITES } from "../domain/limites";
import { formatBRL, formatPercent, parseNumero } from "../domain/money";
import { custoDoKit } from "../domain/cost";
import type { KitProduto, PresetImposto, Produto, SimulacaoSalva, TipoImpostoSalvo } from "../domain/types";
import { Campo } from "./Campo";
import { ImpostoEmpresa, ImpostoItem } from "./ImpostoCampos";
import { Modal } from "./Modal";
import { Segmentos } from "./Segmentos";

function rotuloImposto(produto: Produto): string {
  if (produto.impostoAliquota == null && !produto.impostoNome) return "Sem imposto";
  const percentual = formatPercent(produto.impostoAliquota ?? 0);
  const base = produto.impostoBase === "nota" ? "sobre a nota" : "sobre a venda";
  const nome = produto.impostoNome ? `${produto.impostoNome} · ${percentual}` : percentual;
  const cnpj = produto.impostoCnpj ? ` · ${mascaraCnpj(produto.impostoCnpj)}` : "";
  return `${nome} ${base}${cnpj}`;
}

type Visao = "lista" | "grade";
const CHAVE_VISAO = "precificar.visaoProdutos";

function visaoSalva(): Visao {
  try {
    return localStorage.getItem(CHAVE_VISAO) === "grade" ? "grade" : "lista";
  } catch {
    return "lista";
  }
}

function Busca({ valor, onChange, rotulo }: { valor: string; onChange: (valor: string) => void; rotulo: string }) {
  return (
    <label className="campo busca">
      <span className="so-leitor">{rotulo}</span>
      <input type="search" value={valor} onChange={(evento) => onChange(evento.target.value)} placeholder={rotulo} />
    </label>
  );
}

function Excluir({ confirmando, onPedir, onConfirmar }: { confirmando: boolean; onPedir: () => void; onConfirmar: () => void }) {
  return confirmando ? (
    <button type="button" className="texto perigo" onClick={onConfirmar}>
      Confirmar exclusão
    </button>
  ) : (
    <button type="button" className="texto" onClick={onPedir}>
      Excluir
    </button>
  );
}

export function Galeria({
  produtos,
  produtoAtualId,
  onFechar,
  onUsarProduto,
  onUsarKit,
  onEditarProduto,
  onExcluirProduto,
  onNovoProduto,
  saindo = false,
}: {
  produtos: Produto[];
  produtoAtualId: string | null;
  onFechar: () => void;
  onUsarProduto: (produto: Produto) => void;
  onUsarKit: (produto: Produto, kit: KitProduto) => void;
  onEditarProduto: (produto: Produto) => void;
  onExcluirProduto: (id: string) => void;
  onNovoProduto: () => void;
  saindo?: boolean;
}) {
  const [busca, setBusca] = useState("");
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [visao, setVisao] = useState<Visao>(visaoSalva);
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const filtrados = produtos
    .filter((item) => item.nome.toLocaleLowerCase("pt-BR").includes(termo))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  function trocarVisao(proxima: Visao) {
    setVisao(proxima);
    try {
      localStorage.setItem(CHAVE_VISAO, proxima);
    } catch {
      // Sem armazenamento: vale só nesta sessão.
    }
  }

  return (
    <Modal titulo={`Produtos salvos${produtos.length ? ` (${produtos.length})` : ""}`} onFechar={onFechar} saindo={saindo}>
      <div className="galeria-barra">
        <Busca valor={busca} onChange={setBusca} rotulo="Buscar produto" />
        <Segmentos
          rotulo="Exibição"
          pequeno
          valor={visao}
          opcoes={[
            { id: "lista", nome: "Lista" },
            { id: "grade", nome: "Grade" },
          ]}
          onChange={trocarVisao}
        />
      </div>
      {filtrados.length ? (
        <ul className={visao === "lista" ? "registros" : "registros grade-cartoes"}>
          {filtrados.map((produto, indice) => (
            <li
              key={produto.id}
              className={produto.id === produtoAtualId ? "registro atual" : "registro"}
              style={{ "--i": Math.min(indice, 12) } as CSSProperties}
            >
              <button type="button" className="registro-abrir" onClick={() => onUsarProduto(produto)}>
                <strong>{produto.nome}</strong>
                <span className="registro-detalhe">{rotuloImposto(produto)}</span>
              </button>
              <span className="registro-valor">{formatBRL(produto.custoUnitario)}</span>
              {produto.kits?.length ? (
                <div className="registro-kits" aria-label="Kits">
                  {produto.kits.map((kit) => {
                    const custo = custoDoKit(produto, kit);
                    return custo.ok ? (
                      <button key={kit.id} type="button" className="kit-opcao" onClick={() => onUsarKit(produto, kit)}>
                        Kit {kit.quantidade} · {formatBRL(custo.total)}
                      </button>
                    ) : null;
                  })}
                </div>
              ) : null}
              <div className="registro-acoes">
                <button type="button" className="texto" onClick={() => onEditarProduto(produto)}>
                  Editar
                </button>
                <Excluir
                  confirmando={confirmar === produto.id}
                  onPedir={() => setConfirmar(produto.id)}
                  onConfirmar={() => onExcluirProduto(produto.id)}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="vazio">
          <p>{produtos.length ? "Nenhum produto com esse nome." : "Nenhum produto salvo ainda."}</p>
          <button type="button" className="secundario" onClick={onNovoProduto}>
            Montar custo de um produto
          </button>
        </div>
      )}
    </Modal>
  );
}

export function Simulacoes({
  simulacoes,
  abaInicial,
  onFechar,
  onAbrir,
  onDuplicar,
  onExcluir,
  saindo = false,
}: {
  simulacoes: SimulacaoSalva[];
  abaInicial: "ideal" | "lucro";
  onFechar: () => void;
  onAbrir: (simulacao: SimulacaoSalva) => void;
  onDuplicar: (simulacao: SimulacaoSalva) => void;
  onExcluir: (id: string) => void;
  saindo?: boolean;
}) {
  const [busca, setBusca] = useState("");
  const [aba, setAba] = useState<"ideal" | "lucro">(abaInicial);
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const nomes = Object.fromEntries(MARKETPLACES.map((item) => [item.id, item.nome]));
  const daAba = (calculadora: "ideal" | "lucro") => simulacoes.filter((item) => item.calculadora === calculadora);
  const filtradas = daAba(aba)
    .filter((item) => item.nome.toLocaleLowerCase("pt-BR").includes(termo))
    .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));

  return (
    <Modal titulo="Simulações salvas" onFechar={onFechar} saindo={saindo}>
      <Segmentos
        rotulo="Calculadora"
        abas
        valor={aba}
        opcoes={[
          { id: "ideal", nome: "Preço", extra: daAba("ideal").length },
          { id: "lucro", nome: "Lucro", extra: daAba("lucro").length },
        ]}
        onChange={setAba}
      />
      <Busca valor={busca} onChange={setBusca} rotulo="Buscar simulação" />
      {filtradas.length ? (
        <ul className="registros">
          {filtradas.map((simulacao, indice) => (
            <li key={simulacao.id} className="registro" style={{ "--i": Math.min(indice, 12) } as CSSProperties}>
              <button type="button" className="registro-abrir" onClick={() => onAbrir(simulacao)}>
                <strong>{simulacao.nome}</strong>
                <span className="registro-detalhe">
                  {nomes[simulacao.marketplace]} · {new Date(simulacao.criadaEm).toLocaleDateString("pt-BR")}
                  {simulacao.resumo.margem != null ? ` · margem ${formatPercent(simulacao.resumo.margem)}` : ""}
                </span>
              </button>
              <span className="registro-valor">
                {formatBRL(simulacao.resumo.precoAnuncio)}
                <small className={simulacao.resumo.lucro < 0 ? "negativo" : undefined}>lucro {formatBRL(simulacao.resumo.lucro)}</small>
              </span>
              <div className="registro-acoes">
                <button type="button" className="texto" onClick={() => onDuplicar(simulacao)}>
                  Duplicar
                </button>
                <Excluir
                  confirmando={confirmar === simulacao.id}
                  onPedir={() => setConfirmar(simulacao.id)}
                  onConfirmar={() => onExcluir(simulacao.id)}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="vazio">
          <p>
            {daAba(aba).length
              ? "Nenhuma simulação com esse nome."
              : `Nenhuma simulação de ${aba === "ideal" ? "preço ideal" : "lucro"} salva. Calcule e use “Salvar simulação” no resultado.`}
          </p>
        </div>
      )}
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
  onGuardar,
  onSalvarLista,
  onExcluirPreset,
  saindo = false,
}: {
  inicial: { nome: string; custo: string; imposto: ImpostoEdicao };
  presets: PresetImposto[];
  tiposSalvos: TipoImpostoSalvo[];
  notaNaTemu: boolean;
  partePedido?: "item" | "item-imposto" | "empresa" | null;
  onFechar: () => void;
  onGuardar: (dados: { nome: string; custo: number; imposto: ImpostoEdicao; tipoEmpresa: string; aliquotaEmpresa: string }) => void;
  onSalvarLista: (imposto: ImpostoEdicao) => string | null;
  onExcluirPreset?: (id: string) => void;
  saindo?: boolean;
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
    <Modal titulo="Guardar produto" onFechar={onFechar} saindo={saindo}>
      <Segmentos
        rotulo="O que guardar"
        abas
        valor={parte}
        opcoes={[
          { id: "item", nome: "Item" },
          { id: "item-imposto", nome: "Imposto do item" },
          { id: "empresa", nome: "Empresa" },
        ]}
        onChange={setParte}
      />
      <div className="painel-troca" key={parte} data-tour={`guardar-${parte}`}>
        {parte === "item" ? (
          <>
            <Campo label="Nome do produto" value={nome} onChange={setNome} inputMode="text" maxLength={LIMITES.nomeProduto} />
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
