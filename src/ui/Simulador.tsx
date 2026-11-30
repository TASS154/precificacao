import { useEffect, useRef, useState } from "react";
import { calcularPrecoIdeal, cotar } from "../domain/engine";
import { impostoDiverge, textoAliquota } from "../domain/imposto";
import { formatBRL } from "../domain/money";
import { MARKETPLACES } from "../domain/types";
import type { Cotacao, Formulario, Meta, Produto, ResultadoIdeal, TipoImpostoSalvo } from "../domain/types";
import { Abas, GuardarFixo, type Aba } from "./Abas";
import { Campo } from "./Campo";
import { TipoImposto } from "./TipoImposto";
import { ListaMotivos, ResultadoIdealPainel, ResultadoLucroPainel } from "./Resultado";
import { sincronizarMetas, resolver } from "./resolve";
import { Despesas } from "./simulador/Despesas";
import { ProdutoSalvos } from "./simulador/ProdutoSalvos";
import { Regras } from "./simulador/Regras";

type Painel =
  | { tipo: "vazio" }
  | { tipo: "motivos"; motivos: string[] }
  | { tipo: "ideal"; resultado: ResultadoIdeal; meta: Meta }
  | { tipo: "lucro"; cotacao: Cotacao; meta: Meta | null };

export function Simulador({
  modo,
  abaPedido,
  formulario,
  onChange,
  produtoAtual,
  produtos,
  versao,
  onSalvarSimulacao,
  onAba,
  onEscolher,
  onUsarProduto,
  onGuardar,
  tiposSalvos = [],
  tourAlvo = null,
}: {
  modo: "ideal" | "lucro";
  abaPedido: Aba;
  formulario: Formulario;
  onChange: (updater: (form: Formulario) => Formulario) => void;
  produtoAtual: Produto | null;
  produtos: Produto[];
  versao: number;
  onSalvarSimulacao: (nome: string, calculadora: "ideal" | "lucro", resumo: Cotacao) => void;
  onAba: (aba: Aba) => void;
  onEscolher: () => void;
  onUsarProduto: (produto: Produto) => void;
  onGuardar?: () => void;
  tiposSalvos?: TipoImpostoSalvo[];
  tourAlvo?: string | null;
}) {
  const [painel, setPainel] = useState<Painel>({ tipo: "vazio" });
  const [nomeSimulacao, setNomeSimulacao] = useState(formulario.nomeProduto);
  const [baseCalculada, setBaseCalculada] = useState("");
  const [avancados, setAvancados] = useState(formulario.referencia !== "lucro");
  const [taxasAbertas, setTaxasAbertas] = useState(false);
  const [despesasAbertas, setDespesasAbertas] = useState(false);
  const [folhaAberta, setFolhaAberta] = useState(false);
  const [alturaFolha, setAlturaFolha] = useState(52);
  const ancora = useRef<HTMLDivElement>(null);
  const formularioRef = useRef(formulario);
  const modoAnterior = useRef(modo);
  const arrasto = useRef<{ y: number; altura: number } | null>(null);
  const sincronizando = useRef(false);
  formularioRef.current = formulario;
  const estreito = useMediaEstreito();

  useEffect(() => {
    setNomeSimulacao((nome) => nome || formulario.nomeProduto);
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

  function patch(parcial: Partial<Formulario>) {
    onChange((atual) => ({ ...atual, ...parcial }));
  }

  function executar() {
    const form = formularioRef.current;
    const resolvido = resolver(form, modo);
    if (!resolvido.entrada || resolvido.motivos.length || (modo === "ideal" && !resolvido.meta)) {
      setPainel({ tipo: "motivos", motivos: resolvido.motivos });
      setBaseCalculada(JSON.stringify(form));
      setFolhaAberta(true);
      setAlturaFolha(42);
      ancora.current?.scrollTo({ top: 0 });
      return;
    }
    sincronizando.current = true;
    if (modo === "ideal" && resolvido.meta) {
      const resultado = calcularPrecoIdeal(resolvido.entrada, resolvido.meta);
      const proximo = resultado.cotacao ? sincronizarMetas(form, resultado.cotacao, "ideal") : form;
      onChange(() => proximo);
      setBaseCalculada(JSON.stringify(proximo));
      setPainel({ tipo: "ideal", resultado, meta: resolvido.meta });
    } else {
      const cotacao = cotar(resolvido.entrada);
      const proximo = sincronizarMetas(form, cotacao, "lucro");
      onChange(() => proximo);
      setBaseCalculada(JSON.stringify(proximo));
      setPainel({ tipo: "lucro", cotacao, meta: resolvido.meta });
    }
    window.setTimeout(() => {
      sincronizando.current = false;
    }, 0);
    setFolhaAberta(true);
    setAlturaFolha(52);
    ancora.current?.scrollTo({ top: 0 });
  }

  useEffect(() => {
    if (versao === 0) return;
    executar();
  }, [versao]);

  const desatualizado = painel.tipo !== "vazio" && baseCalculada !== "" && baseCalculada !== JSON.stringify(formulario);

  useEffect(() => {
    if (!desatualizado || sincronizando.current) return;
    const timer = window.setTimeout(() => executar(), 220);
    return () => window.clearTimeout(timer);
  }, [formulario, desatualizado]);

  const custoNumero = Number(formulario.custoUnitario.replace(/\./g, "").replace(",", "."));
  const bolhas = bolhasDoPainel(painel);
  const custoDiferente =
    formulario.produtoId != null &&
    formulario.custoOrigem != null &&
    Number.isFinite(custoNumero) &&
    Math.abs(custoNumero - formulario.custoOrigem) > 0.001;

  return (
    <div className="simulador">
      <div className="formulario-coluna">
        <div className="formulario">
          <section className="cabeca">
            <h2>{modo === "ideal" ? "Preço ideal" : "Lucro da venda"}</h2>
            <div data-tour="modos">
              <Abas aba={abaPedido} onChange={onAba} />
            </div>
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
            <ProdutoSalvos produtos={produtos} produtoAtual={produtoAtual} onUsar={onUsarProduto} onAbrirLista={onEscolher} />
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

          <Regras formulario={formulario} onChange={onChange} aberto={taxasAbertas} onAberto={setTaxasAbertas} />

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
        {onGuardar ? <GuardarFixo onGuardar={onGuardar} /> : null}
      </div>

      {estreito ? (
        <div className="bolhas-resultado" style={folhaAberta ? { bottom: `calc(${alturaFolha}dvh + 10px)` } : undefined}>
          {bolhas ? (
            <button type="button" className="bolha-metrica principal" onClick={() => setFolhaAberta(true)}>
              <span>{bolhas.principal.rotulo}</span>
              <strong>{bolhas.principal.valor}</strong>
            </button>
          ) : null}
          <button type="button" className="bolha-metrica acao" data-tour="calcular" onClick={executar}>
            <span>Calcular</span>
            <strong>{modo === "ideal" ? "Preço" : "Lucro"}</strong>
          </button>
        </div>
      ) : null}

      {!estreito || folhaAberta ? (
        <div
          className={["resultado-coluna", painel.tipo === "vazio" ? "compacta" : "", estreito ? "folha aberta" : ""]
            .filter(Boolean)
            .join(" ")}
          style={estreito ? { height: `${alturaFolha}dvh` } : undefined}
          ref={ancora}
          data-tour="resultado"
        >
          {estreito ? (
            <div
              className="folha-pega"
              onPointerDown={(evento) => {
                arrasto.current = { y: evento.clientY, altura: alturaFolha };
                (evento.target as HTMLElement).setPointerCapture(evento.pointerId);
              }}
              onPointerMove={(evento) => {
                if (!arrasto.current) return;
                const delta = arrasto.current.y - evento.clientY;
                const proxima = Math.min(88, Math.max(18, arrasto.current.altura + (delta / window.innerHeight) * 100));
                setAlturaFolha(proxima);
              }}
              onPointerUp={(evento) => {
                if (!arrasto.current) return;
                const delta = arrasto.current.y - evento.clientY;
                const proxima = Math.min(88, Math.max(18, arrasto.current.altura + (delta / window.innerHeight) * 100));
                arrasto.current = null;
                if (proxima < 26) {
                  setFolhaAberta(false);
                  return;
                }
                setAlturaFolha(proxima);
              }}
            >
              <span />
            </div>
          ) : null}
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
              onNome={setNomeSimulacao}
              onSalvar={() => {
                if (painel.resultado.cotacao) onSalvarSimulacao(nomeSimulacao, "ideal", painel.resultado.cotacao);
              }}
            />
          ) : null}
          {painel.tipo === "lucro" ? (
            <ResultadoLucroPainel
              cotacao={painel.cotacao}
              meta={painel.meta}
              nomeSimulacao={nomeSimulacao}
              onNome={setNomeSimulacao}
              onSalvar={() => onSalvarSimulacao(nomeSimulacao, "lucro", painel.cotacao)}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function useMediaEstreito() {
  const [estreito, setEstreito] = useState(() => (typeof window !== "undefined" ? window.matchMedia("(max-width: 979px)").matches : true));
  useEffect(() => {
    const media = window.matchMedia("(max-width: 979px)");
    function atualizar() {
      setEstreito(media.matches);
    }
    atualizar();
    media.addEventListener("change", atualizar);
    return () => media.removeEventListener("change", atualizar);
  }, []);
  return estreito;
}

function bolhasDoPainel(
  painel: Painel,
): { principal: { rotulo: string; valor: string }; secundaria: { rotulo: string; valor: string } } | null {
  if (painel.tipo === "ideal" && painel.resultado.ok && painel.resultado.cotacao) {
    return {
      principal: { rotulo: "Preço ideal efetivo", valor: formatBRL(painel.resultado.cotacao.precoEfetivo) },
      secundaria: { rotulo: "Lucro", valor: formatBRL(painel.resultado.cotacao.lucro) },
    };
  }
  if (painel.tipo === "lucro" && painel.cotacao.ok) {
    return {
      principal: { rotulo: "Lucro da venda", valor: formatBRL(painel.cotacao.lucro) },
      secundaria: { rotulo: "Repasse", valor: formatBRL(painel.cotacao.repasse) },
    };
  }
  return null;
}
