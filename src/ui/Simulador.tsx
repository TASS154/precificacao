import { useEffect, useRef, useState } from "react";
import { calcularPrecoIdeal, cotar } from "../domain/engine";
import { impostoDiverge, textoAliquota } from "../domain/imposto";
import { formatBRL, parseNumero } from "../domain/money";
import { MARKETPLACES } from "../domain/types";
import type { TaxasPersonalizadas } from "../domain/taxas";
import type { Cotacao, Formulario, Meta, Produto, ResultadoIdeal, TipoImpostoSalvo } from "../domain/types";
import { Compartilhar, type PedidoCompartilhar } from "./Compartilhar";
import { FolhaResultado } from "./FolhaResultado";
import { useEstreito } from "./useEstreito";
import { Campo } from "./Campo";
import { TipoImposto } from "./TipoImposto";
import { ListaMotivos, ResultadoIdealPainel, ResultadoLucroPainel } from "./Resultado";
import { sincronizarMetas, resolver } from "./resolve";
import { Despesas } from "./simulador/Despesas";
import { Regras } from "./simulador/Regras";

type Painel =
  | { tipo: "vazio" }
  | { tipo: "motivos"; motivos: string[] }
  | { tipo: "ideal"; resultado: ResultadoIdeal; meta: Meta }
  | { tipo: "lucro"; cotacao: Cotacao; meta: Meta | null };

export function Simulador({
  modo,
  formulario,
  onChange,
  produtoAtual,
  versao,
  onSalvarSimulacao,
  onEscolher,
  tiposSalvos = [],
  taxas,
  onAviso,
  tourAlvo = null,
}: {
  modo: "ideal" | "lucro";
  formulario: Formulario;
  onChange: (updater: (form: Formulario) => Formulario) => void;
  produtoAtual: Produto | null;
  versao: number;
  onSalvarSimulacao: (nome: string, calculadora: "ideal" | "lucro", resumo: Cotacao) => void;
  onEscolher: () => void;
  tiposSalvos?: TipoImpostoSalvo[];
  taxas?: TaxasPersonalizadas;
  onAviso: (texto: string) => void;
  tourAlvo?: string | null;
}) {
  const [compartilhar, setCompartilhar] = useState<PedidoCompartilhar | null>(null);
  const [painel, setPainel] = useState<Painel>({ tipo: "vazio" });
  const [nomeSimulacao, setNomeSimulacao] = useState(formulario.nomeProduto);
  // Enquanto a pessoa não digita um nome próprio, ele acompanha o produto.
  const nomeEditado = useRef(false);
  const [baseCalculada, setBaseCalculada] = useState("");
  const [avancados, setAvancados] = useState(formulario.referencia !== "lucro");
  const [taxasAbertas, setTaxasAbertas] = useState(false);
  const [despesasAbertas, setDespesasAbertas] = useState(false);
  const [folhaAberta, setFolhaAberta] = useState(false);
  const ancora = useRef<HTMLDivElement>(null);
  const formularioRef = useRef(formulario);
  const modoAnterior = useRef(modo);
  const sincronizando = useRef(false);
  formularioRef.current = formulario;
  const estreito = useEstreito();

  useEffect(() => {
    if (!nomeEditado.current) setNomeSimulacao(formulario.nomeProduto);
  }, [formulario.nomeProduto]);

  useEffect(() => {
    if (tourAlvo === "meta-avancada") setAvancados(true);
    if (tourAlvo === "taxas") setTaxasAbertas(true);
    if (tourAlvo === "despesas") setDespesasAbertas(true);
  }, [tourAlvo]);

  useEffect(() => {
    if (modoAnterior.current === modo) return;
    modoAnterior.current = modo;
    setPainel({ tipo: "vazio" });
    setBaseCalculada("");
    setFolhaAberta(false);
  }, [modo]);

  function mudarNome(nome: string) {
    nomeEditado.current = nome.trim() !== "";
    setNomeSimulacao(nome);
  }

  /** Foto do que entra na conta: mudar o formulário ou uma taxa pede novo cálculo. */
  function assinar(form: Formulario): string {
    return JSON.stringify([form, taxas ?? null]);
  }

  function patch(parcial: Partial<Formulario>) {
    onChange((atual) => ({ ...atual, ...parcial }));
  }

  function executar() {
    const form = formularioRef.current;
    const resolvido = resolver(form, modo, taxas);
    if (!resolvido.entrada || resolvido.motivos.length || (modo === "ideal" && !resolvido.meta)) {
      setPainel({ tipo: "motivos", motivos: resolvido.motivos });
      setBaseCalculada(assinar(form));
      setFolhaAberta(true);
      ancora.current?.scrollTo({ top: 0 });
      return;
    }
    sincronizando.current = true;
    if (modo === "ideal" && resolvido.meta) {
      const resultado = calcularPrecoIdeal(resolvido.entrada, resolvido.meta);
      const proximo = resultado.cotacao ? sincronizarMetas(form, resultado.cotacao, "ideal") : form;
      onChange(() => proximo);
      setBaseCalculada(assinar(proximo));
      setPainel({ tipo: "ideal", resultado, meta: resolvido.meta });
    } else {
      const cotacao = cotar(resolvido.entrada);
      const proximo = sincronizarMetas(form, cotacao, "lucro");
      onChange(() => proximo);
      setBaseCalculada(assinar(proximo));
      setPainel({ tipo: "lucro", cotacao, meta: resolvido.meta });
    }
    window.setTimeout(() => {
      sincronizando.current = false;
    }, 0);
    setFolhaAberta(true);
    ancora.current?.scrollTo({ top: 0 });
  }

  useEffect(() => {
    if (versao === 0) return;
    executar();
  }, [versao]);

  const desatualizado = painel.tipo !== "vazio" && baseCalculada !== "" && baseCalculada !== assinar(formulario);

  useEffect(() => {
    if (!desatualizado || sincronizando.current) return;
    const timer = window.setTimeout(() => executar(), 220);
    return () => window.clearTimeout(timer);
  }, [formulario, taxas, desatualizado]);

  const custoNumero = parseNumero(formulario.custoUnitario);
  const bolhas = bolhasDoPainel(painel);
  const custoDiferente =
    formulario.produtoId != null &&
    formulario.custoOrigem != null &&
    custoNumero != null &&
    Math.abs(custoNumero - formulario.custoOrigem) > 0.001;

  return (
    <div className="simulador">
      <div className="formulario-coluna">
        <div className="formulario">
          <section className="cabeca">
            <h2>{modo === "ideal" ? "Preço ideal" : "Lucro da venda"}</h2>
            {produtoAtual ? (
              <p className="produto-atual">
                <span>
                  <small>Produto</small>
                  <strong>{formulario.nomeProduto || produtoAtual.nome}</strong>
                </span>
                <button type="button" className="texto" onClick={onEscolher}>
                  Trocar
                </button>
              </p>
            ) : (
              <p className="intro">
                {modo === "ideal" ? "Quanto cobrar para chegar no lucro que você quer." : "Quanto sobra de um preço que você já tem."}{" "}
                <button type="button" className="texto embutido" onClick={onEscolher}>
                  Usar um produto salvo
                </button>
              </p>
            )}
          </section>

          {modo === "lucro" ? (
            <section className="bloco" data-tour="anuncio">
              <Campo hero label="Preço do anúncio" value={formulario.precoAnuncio} onChange={(precoAnuncio) => patch({ precoAnuncio })} />
              <div className="dupla">
                <Campo label="Desconto da loja (%)" value={formulario.descontoLoja} onChange={(descontoLoja) => patch({ descontoLoja })} />
                <Campo
                  label="Desconto da plataforma (%)"
                  value={formulario.descontoPlataforma}
                  onChange={(descontoPlataforma) => patch({ descontoPlataforma })}
                />
              </div>
            </section>
          ) : null}

          <section className="bloco">
            <h3>Marketplace</h3>
            <div className="chips mercados" role="radiogroup" aria-label="Marketplace" data-tour="mercados">
              {MARKETPLACES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={formulario.marketplace === item.id ? "chip ativo" : "chip"}
                  aria-checked={formulario.marketplace === item.id}
                  role="radio"
                  onClick={() => patch({ marketplace: item.id })}
                >
                  {item.nome}
                </button>
              ))}
            </div>
            <div className="dupla" data-tour="custo">
              <Campo label="Custo unitário" value={formulario.custoUnitario} onChange={(custoUnitario) => patch({ custoUnitario })} />
              <Campo
                label="Quantidade do kit"
                value={formulario.quantidade}
                onChange={(quantidade) => patch({ quantidade })}
                inputMode="numeric"
              />
            </div>
            <Campo
              tour="embalagem"
              label="Embalagem extra do kit"
              value={formulario.embalagemKit}
              onChange={(embalagemKit) => patch({ embalagemKit })}
            />
            {custoDiferente ? <p className="nota">Hipótese só nesta conta — o produto salvo não muda.</p> : null}
            <div data-tour="imposto">
              <TipoImposto
                nome={formulario.impostoNome}
                tiposSalvos={tiposSalvos}
                onChange={(impostoNome, sugerida) =>
                  patch({
                    impostoNome,
                    impostoPresetId: null,
                    ...(sugerida != null ? { impostoAliquota: textoAliquota(sugerida) } : {}),
                  })
                }
              />
              <div className="dupla">
                <Campo label="Alíquota (%)" value={formulario.impostoAliquota} onChange={(impostoAliquota) => patch({ impostoAliquota })} />
                <label className="campo">
                  <span className="rotulo">Base</span>
                  <select
                    value={formulario.impostoBase}
                    onChange={(evento) => patch({ impostoBase: evento.target.value as Formulario["impostoBase"] })}
                  >
                    <option value="venda">Sobre a venda</option>
                    <option value="nota">Sobre a nota</option>
                  </select>
                </label>
              </div>
            </div>
            {impostoDiverge(formulario, produtoAtual) ? <p className="nota">Hipótese só nesta conta — o imposto salvo não muda.</p> : null}
          </section>

          <Regras formulario={formulario} taxas={taxas} onChange={onChange} aberto={taxasAbertas} onAberto={setTaxasAbertas} />

          <section className="bloco">
            <h3>{modo === "ideal" ? "Meta" : "Meta, se quiser comparar"}</h3>
            <Campo
              tour="meta-lucro"
              hero={modo === "ideal"}
              label="Lucro desejado (R$)"
              value={formulario.metaLucro}
              marca={formulario.referencia === "lucro" ? "referência" : undefined}
              onChange={(metaLucro) => patch({ metaLucro, referencia: "lucro" })}
            />
            <details
              className="avancados"
              data-tour="meta-avancada"
              open={avancados}
              onToggle={(evento) => setAvancados(evento.currentTarget.open)}
            >
              <summary>Avançados</summary>
              <div className="dupla">
                <Campo
                  label="Margem sobre a venda (%)"
                  value={formulario.metaMargem}
                  marca={formulario.referencia === "margem" ? "referência" : undefined}
                  onChange={(metaMargem) => patch({ metaMargem, referencia: "margem" })}
                />
                <Campo
                  label="Retorno sobre o custo (%)"
                  value={formulario.metaRetorno}
                  marca={formulario.referencia === "retorno" ? "referência" : undefined}
                  onChange={(metaRetorno) => patch({ metaRetorno, referencia: "retorno" })}
                />
              </div>
            </details>
          </section>

          {modo === "ideal" ? (
            <section className="bloco" data-tour="promocao">
              <h3>Promoção</h3>
              <div className="dupla">
                <Campo label="Desconto da loja (%)" value={formulario.descontoLoja} onChange={(descontoLoja) => patch({ descontoLoja })} />
                <Campo
                  label="Desconto da plataforma (%)"
                  value={formulario.descontoPlataforma}
                  onChange={(descontoPlataforma) => patch({ descontoPlataforma })}
                />
              </div>
            </section>
          ) : null}

          <Despesas formulario={formulario} onChange={onChange} aberto={despesasAbertas} onAberto={setDespesasAbertas} />

          {!estreito ? (
            <button type="button" className="primario" data-tour="calcular" onClick={executar}>
              {modo === "ideal" ? "Calcular preço" : "Calcular lucro"}
            </button>
          ) : null}
        </div>
      </div>

      <FolhaResultado
        estreito={estreito}
        aberta={folhaAberta}
        onAberta={setFolhaAberta}
        alturaPadrao={painel.tipo === "motivos" ? 42 : 52}
        principal={bolhas}
        acao={modo === "ideal" ? "Preço" : "Lucro"}
        onCalcular={executar}
        compacta={painel.tipo === "vazio"}
        tour="resultado"
        rolagem={ancora}
      >
        {!estreito && painel.tipo === "vazio" ? (
          <section className="resultado espera">
            <p className="kicker">Resultado</p>
            <p>O cálculo aparece aqui.</p>
          </section>
        ) : null}
        {painel.tipo === "motivos" ? <ListaMotivos motivos={painel.motivos} /> : null}
        {painel.tipo === "ideal" ? (
          <ResultadoIdealPainel
            resultado={painel.resultado}
            meta={painel.meta}
            nomeSimulacao={nomeSimulacao}
            onNome={mudarNome}
            onSalvar={() => {
              if (painel.resultado.cotacao) onSalvarSimulacao(nomeSimulacao, "ideal", painel.resultado.cotacao);
            }}
            onCompartilhar={
              painel.resultado.cotacao
                ? () => setCompartilhar({ cotacao: painel.resultado.cotacao as Cotacao, calculadora: "ideal", aberto: true })
                : undefined
            }
          />
        ) : null}
        {painel.tipo === "lucro" ? (
          <ResultadoLucroPainel
            cotacao={painel.cotacao}
            meta={painel.meta}
            nomeSimulacao={nomeSimulacao}
            onNome={mudarNome}
            onSalvar={() => onSalvarSimulacao(nomeSimulacao, "lucro", painel.cotacao)}
            onCompartilhar={() => setCompartilhar({ cotacao: painel.cotacao, calculadora: "lucro", aberto: true })}
          />
        ) : null}
      </FolhaResultado>
      {compartilhar ? (
        <Compartilhar
          pedido={compartilhar}
          nomeProduto={nomeSimulacao || formulario.nomeProduto}
          marketplace={formulario.marketplace}
          onFechar={() => setCompartilhar((atual) => (atual ? { ...atual, aberto: false } : atual))}
          onAviso={onAviso}
        />
      ) : null}
    </div>
  );
}

function bolhasDoPainel(painel: Painel): { rotulo: string; valor: string } | null {
  if (painel.tipo === "ideal" && painel.resultado.ok && painel.resultado.cotacao) {
    return { rotulo: "Preço ideal", valor: formatBRL(painel.resultado.cotacao.precoEfetivo) };
  }
  if (painel.tipo === "lucro" && painel.cotacao.ok) {
    return { rotulo: "Lucro da venda", valor: formatBRL(painel.cotacao.lucro) };
  }
  return null;
}
