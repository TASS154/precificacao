import { useEffect, useRef, useState } from "react";
import { FONTES, TAXAS_CONFERIDAS_EM } from "../domain/defaults";
import { calcularPrecoIdeal, cotar } from "../domain/engine";
import { impostoDiverge, textoAliquota } from "../domain/imposto";
import { LIMITES } from "../domain/limites";
import { formatBRL } from "../domain/money";
import { MARKETPLACES } from "../domain/types";
import type { Cotacao, Despesa, Formulario, Meta, Produto, ResultadoIdeal, TipoImpostoSalvo } from "../domain/types";
import { Abas, GuardarFixo, type Aba } from "./Abas";
import { Campo, CampoNumero, Check, Opcao } from "./Campo";
import { TipoImposto } from "./TipoImposto";
import { ListaMotivos, ResultadoIdealPainel, ResultadoLucroPainel } from "./Resultado";
import { sincronizarMetas, resolver } from "./resolve";

type Painel =
  | { tipo: "vazio" }
  | { tipo: "motivos"; motivos: string[] }
  | { tipo: "ideal"; resultado: ResultadoIdeal; meta: Meta }
  | { tipo: "lucro"; cotacao: Cotacao; meta: Meta | null };

const BASES: { id: Despesa["base"]; nome: string }[] = [
  { id: "preco_efetivo", nome: "Preço efetivo" },
  { id: "preco_anuncio", nome: "Preço do anúncio" },
  { id: "custo", nome: "Custo" },
  { id: "repasse", nome: "Repasse" },
];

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

function resumoTaxas(formulario: Formulario): string {
  const mercado = MARKETPLACES.find((item) => item.id === formulario.marketplace)?.nome ?? "Marketplace";
  switch (formulario.marketplace) {
    case "shopee":
      return formulario.configs.shopee.comissaoManual != null || formulario.configs.shopee.tarifaManual != null
        ? `${mercado}: taxas manuais`
        : `${mercado}: tabela automática`;
    case "mercadolivre":
      return `${mercado}: ${formulario.configs.ml.anuncio === "premium" ? "Premium" : "Clássico"} · ${String(formulario.configs.ml.comissao).replace(".", ",")}%`;
    case "tiktok":
      return formulario.configs.tiktok.comissaoManual != null || formulario.configs.tiktok.tarifaManual != null
        ? `${mercado}: taxas manuais`
        : `${mercado}: tabela automática`;
    case "shein":
      return `${mercado}: ${formulario.configs.shein.categoria === "vestuario" ? "vestuário" : "papelaria"}`;
    case "temu":
      return `${mercado}: comissão 0%`;
    case "magalu":
      return `${mercado}: ${String(formulario.configs.magalu.comissao).replace(".", ",")}% contratado`;
    default:
      return `${mercado}: tabela automática`;
  }
}

function ProdutoSalvos({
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

function Regras({
  formulario,
  onChange,
  aberto,
  onAberto,
}: {
  formulario: Formulario;
  onChange: (updater: (form: Formulario) => Formulario) => void;
  aberto: boolean;
  onAberto: (aberto: boolean) => void;
}) {
  const fonte = FONTES[formulario.marketplace];
  function configs(updater: (configs: Formulario["configs"]) => Formulario["configs"]) {
    onChange((atual) => ({ ...atual, configs: updater(atual.configs) }));
  }

  return (
    <section className="bloco" data-tour="taxas">
      <details className="avancados taxas-recolhiveis" open={aberto} onToggle={(evento) => onAberto(evento.currentTarget.open)}>
        <summary>
          <span>
            <strong>Taxas e logística</strong>
            <small>{resumoTaxas(formulario)}</small>
          </span>
        </summary>
        {formulario.marketplace === "shopee" ? (
          <>
            <Check
              checked={formulario.configs.shopee.campanhaDestaque}
              onChange={(campanhaDestaque) => configs((c) => ({ ...c, shopee: { ...c.shopee, campanhaDestaque } }))}
            >
              Incluir campanha de destaque (3,5%)
            </Check>
            <div className="dupla">
              <CampoNumero
                label="Comissão manual (%)"
                value={formulario.configs.shopee.comissaoManual}
                onChange={(comissaoManual) => configs((c) => ({ ...c, shopee: { ...c.shopee, comissaoManual } }))}
              />
              <CampoNumero
                label="Tarifa manual (R$)"
                value={formulario.configs.shopee.tarifaManual}
                onChange={(tarifaManual) => configs((c) => ({ ...c, shopee: { ...c.shopee, tarifaManual } }))}
              />
            </div>
          </>
        ) : null}

        {formulario.marketplace === "mercadolivre" ? (
          <>
            <div className="opcoes" role="group" aria-label="Tipo de anúncio">
              <Opcao
                ativo={formulario.configs.ml.anuncio === "classico"}
                onClick={() =>
                  configs((c) => ({
                    ...c,
                    ml: { ...c.ml, anuncio: "classico", comissao: c.ml.comissaoManual ? c.ml.comissao : 11.5 },
                  }))
                }
              >
                Clássico
              </Opcao>
              <Opcao
                ativo={formulario.configs.ml.anuncio === "premium"}
                onClick={() =>
                  configs((c) => ({
                    ...c,
                    ml: { ...c.ml, anuncio: "premium", comissao: c.ml.comissaoManual ? c.ml.comissao : 16.5 },
                  }))
                }
              >
                Premium
              </Opcao>
            </div>
            <div className="dupla">
              <CampoNumero
                label="Comissão (%)"
                value={formulario.configs.ml.comissao}
                vazio={11.5}
                onChange={(comissao) =>
                  configs((c) => ({ ...c, ml: { ...c.ml, comissao: comissao ?? c.ml.comissao, comissaoManual: true } }))
                }
              />
              <label className="campo">
                <span className="rotulo">Logística</span>
                <select
                  value={formulario.configs.ml.logistica}
                  onChange={(evento) =>
                    configs((c) => ({
                      ...c,
                      ml: { ...c.ml, logistica: evento.target.value as Formulario["configs"]["ml"]["logistica"] },
                    }))
                  }
                >
                  <option value="envios">Envios</option>
                  <option value="full">Full</option>
                  <option value="coleta">Coleta</option>
                  <option value="agencia">Agência</option>
                  <option value="flex">Flex</option>
                  <option value="proprio">Envio próprio</option>
                </select>
              </label>
            </div>
            <div className="dupla">
              <label className="campo">
                <span className="rotulo">Reputação</span>
                <select
                  value={formulario.configs.ml.reputacao}
                  onChange={(evento) =>
                    configs((c) => ({
                      ...c,
                      ml: { ...c.ml, reputacao: evento.target.value as Formulario["configs"]["ml"]["reputacao"] },
                    }))
                  }
                >
                  <option value="verde">Verde</option>
                  <option value="sem">Sem reputação</option>
                  <option value="mercadolider">MercadoLíder</option>
                  <option value="outra">Outra</option>
                </select>
              </label>
              <CampoNumero
                label="Peso embalado (g)"
                value={formulario.configs.ml.pesoGramas}
                casas={0}
                vazio={0}
                onChange={(pesoGramas) => configs((c) => ({ ...c, ml: { ...c.ml, pesoGramas: pesoGramas ?? 0 } }))}
              />
            </div>
            <div className="trio">
              <CampoNumero
                label="Comp. (cm)"
                value={formulario.configs.ml.comprimento}
                casas={1}
                vazio={0}
                onChange={(comprimento) => configs((c) => ({ ...c, ml: { ...c.ml, comprimento: comprimento ?? 0 } }))}
              />
              <CampoNumero
                label="Larg. (cm)"
                value={formulario.configs.ml.largura}
                casas={1}
                vazio={0}
                onChange={(largura) => configs((c) => ({ ...c, ml: { ...c.ml, largura: largura ?? 0 } }))}
              />
              <CampoNumero
                label="Alt. (cm)"
                value={formulario.configs.ml.altura}
                casas={1}
                vazio={0}
                onChange={(altura) => configs((c) => ({ ...c, ml: { ...c.ml, altura: altura ?? 0 } }))}
              />
            </div>
            {formulario.configs.ml.logistica === "flex" || formulario.configs.ml.logistica === "proprio" ? (
              <>
                <CampoNumero
                  label="Frete (R$)"
                  value={formulario.configs.ml.freteManual}
                  onChange={(freteManual) => configs((c) => ({ ...c, ml: { ...c.ml, freteManual } }))}
                />
                <Check
                  checked={formulario.configs.ml.freteZeroConfirmado}
                  onChange={(freteZeroConfirmado) => configs((c) => ({ ...c, ml: { ...c.ml, freteZeroConfirmado } }))}
                >
                  Confirmo que esta venda não tem frete
                </Check>
              </>
            ) : (
              <CampoNumero
                label="Frete manual acima de 1 kg (R$)"
                value={formulario.configs.ml.freteManual}
                onChange={(freteManual) => configs((c) => ({ ...c, ml: { ...c.ml, freteManual } }))}
              />
            )}
            {formulario.configs.ml.logistica === "full" ? (
              <div className="dupla">
                <CampoNumero
                  label="Armazenagem Full"
                  value={formulario.configs.ml.armazenagem}
                  vazio={0}
                  onChange={(armazenagem) => configs((c) => ({ ...c, ml: { ...c.ml, armazenagem: armazenagem ?? 0 } }))}
                />
                <CampoNumero
                  label="Envio ao Full"
                  value={formulario.configs.ml.envioAoFull}
                  vazio={0}
                  onChange={(envioAoFull) => configs((c) => ({ ...c, ml: { ...c.ml, envioAoFull: envioAoFull ?? 0 } }))}
                />
              </div>
            ) : null}
            {formulario.configs.ml.comissaoManual ? (
              <button
                type="button"
                className="texto"
                onClick={() =>
                  configs((c) => ({ ...c, ml: { ...c.ml, comissaoManual: false, comissao: c.ml.anuncio === "classico" ? 11.5 : 16.5 } }))
                }
              >
                Restaurar comissão de referência
              </button>
            ) : null}
          </>
        ) : null}

        {formulario.marketplace === "tiktok" ? (
          <>
            <Check
              checked={formulario.configs.tiktok.programaEnvio}
              onChange={(programaEnvio) => configs((c) => ({ ...c, tiktok: { ...c.tiktok, programaEnvio } }))}
            >
              Programa de taxas de envio ativo (6%, teto de R$ 50)
            </Check>
            <div className="dupla">
              <CampoNumero
                label="Comissão manual (%)"
                value={formulario.configs.tiktok.comissaoManual}
                onChange={(comissaoManual) => configs((c) => ({ ...c, tiktok: { ...c.tiktok, comissaoManual } }))}
              />
              <CampoNumero
                label="Tarifa manual (R$)"
                value={formulario.configs.tiktok.tarifaManual}
                onChange={(tarifaManual) => configs((c) => ({ ...c, tiktok: { ...c.tiktok, tarifaManual } }))}
              />
            </div>
          </>
        ) : null}

        {formulario.marketplace === "shein" ? (
          <>
            <div className="opcoes">
              <Opcao
                ativo={formulario.configs.shein.categoria === "papelaria"}
                onClick={() => configs((c) => ({ ...c, shein: { ...c.shein, categoria: "papelaria" } }))}
              >
                Papelaria e demais
              </Opcao>
              <Opcao
                ativo={formulario.configs.shein.categoria === "vestuario"}
                onClick={() => configs((c) => ({ ...c, shein: { ...c.shein, categoria: "vestuario" } }))}
              >
                Vestuário feminino
              </Opcao>
            </div>
            <Check
              checked={formulario.configs.shein.novoVendedor}
              onChange={(novoVendedor) => configs((c) => ({ ...c, shein: { ...c.shein, novoVendedor } }))}
            >
              Primeiros 30 dias com comissão zero
            </Check>
            <CampoNumero
              label="Comissão manual (%)"
              value={formulario.configs.shein.comissaoManual}
              onChange={(comissaoManual) => configs((c) => ({ ...c, shein: { ...c.shein, comissaoManual } }))}
            />
            <CampoNumero
              label="Frete (R$)"
              value={formulario.configs.shein.frete}
              onChange={(frete) => configs((c) => ({ ...c, shein: { ...c.shein, frete } }))}
            />
            <Check
              checked={formulario.configs.shein.freteZeroConfirmado}
              onChange={(freteZeroConfirmado) => configs((c) => ({ ...c, shein: { ...c.shein, freteZeroConfirmado } }))}
            >
              Confirmo que esta venda não tem frete
            </Check>
          </>
        ) : null}

        {formulario.marketplace === "temu" ? (
          <>
            <Check
              checked={formulario.configs.temu.envioElegivel}
              onChange={(envioElegivel) => configs((c) => ({ ...c, temu: { ...c.temu, envioElegivel } }))}
            >
              Pedido elegível ao envio sem cobrança
            </Check>
            {!formulario.configs.temu.envioElegivel ? (
              <>
                <CampoNumero
                  label="Frete (R$)"
                  value={formulario.configs.temu.frete}
                  onChange={(frete) => configs((c) => ({ ...c, temu: { ...c.temu, frete } }))}
                />
                <Check
                  checked={formulario.configs.temu.freteZeroConfirmado}
                  onChange={(freteZeroConfirmado) => configs((c) => ({ ...c, temu: { ...c.temu, freteZeroConfirmado } }))}
                >
                  Confirmo que o frete é zero
                </Check>
              </>
            ) : null}
            <Check
              checked={formulario.configs.temu.notaIgualPreco}
              onChange={(notaIgualPreco) => configs((c) => ({ ...c, temu: { ...c.temu, notaIgualPreco } }))}
            >
              Nota fiscal igual ao preço-base
            </Check>
            {!formulario.configs.temu.notaIgualPreco ? (
              <CampoNumero
                label="Valor da nota fiscal"
                value={formulario.configs.temu.valorNota}
                onChange={(valorNota) => configs((c) => ({ ...c, temu: { ...c.temu, valorNota } }))}
              />
            ) : null}
            <CampoNumero
              label="Preço exibido ao consumidor"
              value={formulario.configs.temu.precoExibido}
              onChange={(precoExibido) => configs((c) => ({ ...c, temu: { ...c.temu, precoExibido } }))}
            />
          </>
        ) : null}

        {formulario.marketplace === "magalu" ? (
          <>
            <Check
              checked={formulario.configs.magalu.promocaoNovo}
              onChange={(promocaoNovo) =>
                configs((c) => ({
                  ...c,
                  magalu: {
                    ...c.magalu,
                    promocaoNovo,
                    comissao: promocaoNovo ? 9.9 : c.magalu.comissao === 9.9 ? 18 : c.magalu.comissao,
                  },
                }))
              }
            >
              Condição de novo cadastro (9,9% de referência)
            </Check>
            <div className="dupla">
              <CampoNumero
                label="Comissão contratada (%)"
                value={formulario.configs.magalu.comissao}
                onChange={(comissao) => configs((c) => ({ ...c, magalu: { ...c.magalu, comissao } }))}
              />
              <CampoNumero
                label="Custo fixo por pedido"
                value={formulario.configs.magalu.custoFixo}
                onChange={(custoFixo) => configs((c) => ({ ...c, magalu: { ...c.magalu, custoFixo } }))}
              />
            </div>
            <CampoNumero
              label="Frete (R$)"
              value={formulario.configs.magalu.frete}
              onChange={(frete) => configs((c) => ({ ...c, magalu: { ...c.magalu, frete } }))}
            />
            <Check
              checked={formulario.configs.magalu.freteZeroConfirmado}
              onChange={(freteZeroConfirmado) => configs((c) => ({ ...c, magalu: { ...c.magalu, freteZeroConfirmado } }))}
            >
              Confirmo que esta venda não tem frete
            </Check>
          </>
        ) : null}

        <p className="apoio">
          {fonte.status} · {fonte.vigencia}. {fonte.nota}
        </p>
        <p className="apoio">Taxas conferidas em {TAXAS_CONFERIDAS_EM}.</p>
      </details>
    </section>
  );
}

function Despesas({
  formulario,
  onChange,
  aberto,
  onAberto,
}: {
  formulario: Formulario;
  onChange: (updater: (form: Formulario) => Formulario) => void;
  aberto: boolean;
  onAberto: (aberto: boolean) => void;
}) {
  function definir(despesas: Despesa[]) {
    onChange((atual) => ({ ...atual, despesas }));
  }
  const cheio = formulario.despesas.length >= LIMITES.despesas;
  function adicionar(parcial: Partial<Despesa>) {
    onAberto(true);
    if (cheio) return;
    definir([
      ...formulario.despesas,
      {
        id: crypto.randomUUID(),
        nome: "Despesa",
        tipo: "percentual",
        base: "preco_efetivo",
        valor: 0,
        ativa: true,
        noRepasse: false,
        ...parcial,
      },
    ]);
  }

  return (
    <section className="bloco" data-tour="despesas">
      <details className="avancados taxas-recolhiveis" open={aberto} onToggle={(evento) => onAberto(evento.currentTarget.open)}>
        <summary>
          <span>
            <strong>Outras despesas</strong>
            <small>{formulario.despesas.length ? `${formulario.despesas.length} despesa(s)` : "Ads, afiliados e outros — fechado"}</small>
          </span>
        </summary>
        <div className="linha-acoes">
          <button
            type="button"
            className="secundario"
            disabled={cheio}
            onClick={() => adicionar({ nome: "Ads", tipo: "percentual", base: "preco_efetivo" })}
          >
            Ads
          </button>
          <button
            type="button"
            className="secundario"
            disabled={cheio}
            onClick={() => adicionar({ nome: "Afiliados", tipo: "percentual", base: "preco_efetivo" })}
          >
            Afiliados
          </button>
          <button
            type="button"
            className="secundario"
            disabled={cheio}
            onClick={() => adicionar({ nome: "Gestor", tipo: "percentual", base: "preco_efetivo" })}
          >
            Gestor
          </button>
          <button
            type="button"
            className="secundario"
            disabled={cheio}
            onClick={() => adicionar({ nome: "Antecipação", tipo: "percentual", base: "repasse", noRepasse: true })}
          >
            Antecipação
          </button>
        </div>
        {cheio ? <p className="limite-aviso">Limite de {LIMITES.despesas} despesas.</p> : null}
        {formulario.despesas.map((despesa) => (
          <div className="despesa" key={despesa.id}>
            <div className="dupla">
              <label className="campo">
                <span className="rotulo">Nome</span>
                <input
                  value={despesa.nome}
                  maxLength={LIMITES.nomeDespesa}
                  onChange={(evento) =>
                    definir(formulario.despesas.map((item) => (item.id === despesa.id ? { ...item, nome: evento.target.value } : item)))
                  }
                />
              </label>
              <CampoNumero
                label={despesa.tipo === "fixo" ? "Valor (R$)" : "Percentual"}
                value={despesa.valor}
                vazio={0}
                onChange={(valor) =>
                  definir(formulario.despesas.map((item) => (item.id === despesa.id ? { ...item, valor: valor ?? 0 } : item)))
                }
              />
            </div>
            <div className="dupla">
              <label className="campo">
                <span className="rotulo">Tipo</span>
                <select
                  value={despesa.tipo}
                  onChange={(evento) =>
                    definir(
                      formulario.despesas.map((item) =>
                        item.id === despesa.id ? { ...item, tipo: evento.target.value as Despesa["tipo"] } : item,
                      ),
                    )
                  }
                >
                  <option value="percentual">Percentual</option>
                  <option value="fixo">Valor fixo</option>
                </select>
              </label>
              <label className="campo">
                <span className="rotulo">Base</span>
                <select
                  value={despesa.base}
                  disabled={despesa.tipo === "fixo"}
                  onChange={(evento) =>
                    definir(
                      formulario.despesas.map((item) =>
                        item.id === despesa.id ? { ...item, base: evento.target.value as Despesa["base"] } : item,
                      ),
                    )
                  }
                >
                  {BASES.map((base) => (
                    <option key={base.id} value={base.id}>
                      {base.nome}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="linha-acoes">
              <Check
                checked={despesa.noRepasse}
                onChange={(noRepasse) =>
                  definir(formulario.despesas.map((item) => (item.id === despesa.id ? { ...item, noRepasse } : item)))
                }
              >
                Descontar do repasse
              </Check>
              <button type="button" className="texto" onClick={() => definir(formulario.despesas.filter((item) => item.id !== despesa.id))}>
                Remover
              </button>
            </div>
          </div>
        ))}
      </details>
    </section>
  );
}
