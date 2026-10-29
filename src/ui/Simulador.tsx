import { useEffect, useRef, useState } from "react";
import { FONTES } from "../domain/defaults";
import { calcularPrecoIdeal, cotar } from "../domain/engine";
import { MARKETPLACES } from "../domain/types";
import type { Cotacao, Despesa, Formulario, Meta, Preferencias, ResultadoIdeal } from "../domain/types";
import { Abas, GuardarFixo, type Aba } from "./Abas";
import { Campo, CampoNumero, Check, Opcao } from "./Campo";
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
  formulario,
  onChange,
  preferencias,
  versao,
  onSalvarSimulacao,
  onAba,
  onEscolher,
  onGuardar,
}: {
  modo: "ideal" | "lucro";
  formulario: Formulario;
  onChange: (updater: (form: Formulario) => Formulario) => void;
  preferencias: Preferencias;
  versao: number;
  onSalvarSimulacao: (nome: string, calculadora: "ideal" | "lucro", resumo: Cotacao) => void;
  onAba: (aba: Aba) => void;
  onEscolher: () => void;
  onGuardar?: () => void;
}) {
  const [painel, setPainel] = useState<Painel>({ tipo: "vazio" });
  const [nomeSimulacao, setNomeSimulacao] = useState(formulario.nomeProduto);
  const [baseCalculada, setBaseCalculada] = useState("");
  const [avancados, setAvancados] = useState(formulario.referencia !== "lucro");
  const ancora = useRef<HTMLDivElement>(null);
  const formularioRef = useRef(formulario);
  const modoAnterior = useRef(modo);
  formularioRef.current = formulario;

  useEffect(() => {
    setNomeSimulacao((nome) => nome || formulario.nomeProduto);
  }, [formulario.nomeProduto]);

  useEffect(() => {
    if (modoAnterior.current === modo) return;
    modoAnterior.current = modo;
    setPainel({ tipo: "vazio" });
    setBaseCalculada("");
  }, [modo]);

  function patch(parcial: Partial<Formulario>) {
    onChange((atual) => ({ ...atual, ...parcial }));
  }

  useEffect(() => {
    if (versao === 0) return;
    const form = formularioRef.current;
    const resolvido = resolver(form, modo);
    if (!resolvido.entrada || resolvido.motivos.length || (modo === "ideal" && !resolvido.meta)) {
      setPainel({ tipo: "motivos", motivos: resolvido.motivos });
      return;
    }
    if (modo === "ideal" && resolvido.meta) {
      const resultado = calcularPrecoIdeal(resolvido.entrada, resolvido.meta);
      setPainel({ tipo: "ideal", resultado, meta: resolvido.meta });
      setBaseCalculada(JSON.stringify(form));
    } else {
      const cotacao = cotar(resolvido.entrada);
      const proximo = sincronizarMetas(form, cotacao, "lucro");
      onChange(() => proximo);
      setBaseCalculada(JSON.stringify(proximo));
      setPainel({ tipo: "lucro", cotacao, meta: resolvido.meta });
    }
    ancora.current?.scrollTo({ top: 0 });
  }, [versao]);

  function executar() {
    const form = formularioRef.current;
    const resolvido = resolver(form, modo);
    if (!resolvido.entrada || resolvido.motivos.length || (modo === "ideal" && !resolvido.meta)) {
      setPainel({ tipo: "motivos", motivos: resolvido.motivos });
      ancora.current?.scrollTo({ top: 0 });
      return;
    }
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
    ancora.current?.scrollTo({ top: 0 });
  }

  const desatualizado = painel.tipo !== "vazio" && painel.tipo !== "motivos" && baseCalculada && baseCalculada !== JSON.stringify(formulario);
  const custoNumero = Number(formulario.custoUnitario.replace(/\./g, "").replace(",", "."));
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
          <p className="intro">
            {modo === "ideal"
              ? "Informe o custo e a meta. O aplicativo devolve o preço necessário neste marketplace."
              : "Informe o preço do anúncio e veja o que sobra depois das taxas."}
          </p>
          <Abas aba={modo} onChange={onAba} />
        </section>

        {modo === "lucro" ? (
          <section className="bloco">
            <Campo hero label="Preço do anúncio" value={formulario.precoAnuncio} onChange={(precoAnuncio) => patch({ precoAnuncio })} hint="Valor publicado, antes do desconto da loja." />
            <div className="dupla">
              <Campo label="Desconto da loja (%)" value={formulario.descontoLoja} onChange={(descontoLoja) => patch({ descontoLoja })} hint="Financiado por você. Entra no preço efetivo." />
              <Campo label="Desconto da plataforma (%)" value={formulario.descontoPlataforma} onChange={(descontoPlataforma) => patch({ descontoPlataforma })} hint="Guardado à parte. Não muda a comissão." />
            </div>
          </section>
        ) : null}

        <section className="bloco">
          <div className="cabeca-secao">
            <h3>Produto</h3>
            <button type="button" className="secundario" onClick={onEscolher}>
              Escolher
            </button>
          </div>
          <div className="chips mercados" role="radiogroup" aria-label="Marketplace">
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
          <div className="dupla">
            <Campo label="Custo unitário" value={formulario.custoUnitario} onChange={(custoUnitario) => patch({ custoUnitario })} hint="Uma unidade, já com a embalagem dela." />
            <Campo label="Quantidade do kit" value={formulario.quantidade} onChange={(quantidade) => patch({ quantidade })} inputMode="numeric" hint="Peças internas. A tarifa continua sendo de um item." />
          </div>
          <Campo label="Embalagem extra do kit" value={formulario.embalagemKit} onChange={(embalagemKit) => patch({ embalagemKit })} hint="Só o gasto a mais do conjunto. Vazio significa zero." />
          {custoDiferente ? <p className="nota">Custo ajustado só nesta simulação. O cadastro do produto permanece como estava.</p> : null}
        </section>

        <Regras formulario={formulario} onChange={onChange} />

        <section className="bloco">
          <div className="cabeca-secao">
            <h3>Imposto</h3>
            <button
              type="button"
              className="secundario"
              onClick={() =>
                patch({
                  impostosExtras: [...(formulario.impostosExtras ?? []), { id: crypto.randomUUID(), nome: "", aliquota: "" }],
                })
              }
            >
              Adicionar imposto
            </button>
          </div>
          <div className="dupla">
            <Campo label="Nome" value={formulario.impostoNome} onChange={(impostoNome) => patch({ impostoNome })} inputMode="text" />
            <Campo label="Alíquota (%)" value={formulario.impostoAliquota} onChange={(impostoAliquota) => patch({ impostoAliquota })} hint="Incide sobre a venda, não sobre o repasse." />
          </div>
          <label className="campo">
            <span className="rotulo">Alíquotas salvas</span>
            <select
              value={preferencias.presetsImposto.find((item) => item.nome === formulario.impostoNome)?.id ?? ""}
              onChange={(evento) => {
                const preset = preferencias.presetsImposto.find((item) => item.id === evento.target.value);
                if (!preset) return;
                patch({ impostoNome: preset.nome, impostoAliquota: String(preset.aliquota).replace(".", ",") });
              }}
            >
              <option value="">Escolher</option>
              {preferencias.presetsImposto.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.nome}
                </option>
              ))}
            </select>
          </label>
          {(formulario.impostosExtras ?? []).map((item) => (
            <div className="despesa" key={item.id}>
              <div className="dupla">
                <Campo
                  label="Nome"
                  value={item.nome}
                  inputMode="text"
                  onChange={(nome) =>
                    patch({
                      impostosExtras: formulario.impostosExtras.map((atual) => (atual.id === item.id ? { ...atual, nome } : atual)),
                    })
                  }
                />
                <Campo
                  label="Alíquota (%)"
                  value={item.aliquota}
                  onChange={(aliquota) =>
                    patch({
                      impostosExtras: formulario.impostosExtras.map((atual) => (atual.id === item.id ? { ...atual, aliquota } : atual)),
                    })
                  }
                />
              </div>
              <button
                type="button"
                className="texto"
                onClick={() => patch({ impostosExtras: formulario.impostosExtras.filter((atual) => atual.id !== item.id) })}
              >
                Remover
              </button>
            </div>
          ))}
        </section>

        <section className="bloco">
          <h3>{modo === "ideal" ? "Meta" : "Meta, se quiser comparar"}</h3>
          <p className="intro">Lucro, margem e retorno são o mesmo resultado em bases diferentes. O último que você editar vira a referência.</p>
          <Campo
            hero={modo === "ideal"}
            label="Lucro desejado (R$)"
            value={formulario.metaLucro}
            marca={formulario.referencia === "lucro" ? "referência" : undefined}
            onChange={(metaLucro) => patch({ metaLucro, referencia: "lucro" })}
          />
          <details className="avancados" open={avancados} onToggle={(evento) => setAvancados(evento.currentTarget.open)}>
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
                hint="Não é calculável se o custo for zero."
              />
            </div>
          </details>
        </section>

        {modo === "ideal" ? (
          <section className="bloco">
            <h3>Promoção</h3>
            <div className="dupla">
              <Campo label="Desconto da loja (%)" value={formulario.descontoLoja} onChange={(descontoLoja) => patch({ descontoLoja })} hint="O preço original sobe para a meta valer depois do desconto." />
              <Campo label="Desconto da plataforma (%)" value={formulario.descontoPlataforma} onChange={(descontoPlataforma) => patch({ descontoPlataforma })} hint="Fica registrado, sem mudar a base da comissão." />
            </div>
          </section>
        ) : null}

        <Despesas formulario={formulario} onChange={onChange} />

        <button type="button" className="primario" onClick={executar}>
          {modo === "ideal" ? "Calcular preço" : "Calcular lucro"}
        </button>
      </div>
      {onGuardar ? <GuardarFixo onGuardar={onGuardar} /> : null}
      </div>

      <div className="resultado-coluna" ref={ancora}>
        {desatualizado ? <p className="nota">Os dados mudaram. Calcule de novo para atualizar o resultado.</p> : null}
        {painel.tipo === "vazio" ? (
          <section className="resultado espera">
            <p className="kicker">Resultado</p>
            <p>O cálculo aparece aqui, com repasse e lucro separados.</p>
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
    </div>
  );
}

function Regras({ formulario, onChange }: { formulario: Formulario; onChange: (updater: (form: Formulario) => Formulario) => void }) {
  const fonte = FONTES[formulario.marketplace];
  function configs(updater: (configs: Formulario["configs"]) => Formulario["configs"]) {
    onChange((atual) => ({ ...atual, configs: updater(atual.configs) }));
  }

  return (
    <section className="bloco">
      <h3>Taxas e logística</h3>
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
              hint="Vazio usa a faixa da tabela."
            />
            <CampoNumero
              label="Tarifa manual (R$)"
              value={formulario.configs.shopee.tarifaManual}
              onChange={(tarifaManual) => configs((c) => ({ ...c, shopee: { ...c.shopee, tarifaManual } }))}
              hint="Vazio usa a tarifa da faixa."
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
              hint="Referência de papelaria: 11,5% ou 16,5%."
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
            <CampoNumero label="Comp. (cm)" value={formulario.configs.ml.comprimento} casas={1} vazio={0} onChange={(comprimento) => configs((c) => ({ ...c, ml: { ...c.ml, comprimento: comprimento ?? 0 } }))} />
            <CampoNumero label="Larg. (cm)" value={formulario.configs.ml.largura} casas={1} vazio={0} onChange={(largura) => configs((c) => ({ ...c, ml: { ...c.ml, largura: largura ?? 0 } }))} />
            <CampoNumero label="Alt. (cm)" value={formulario.configs.ml.altura} casas={1} vazio={0} onChange={(altura) => configs((c) => ({ ...c, ml: { ...c.ml, altura: altura ?? 0 } }))} />
          </div>
          {formulario.configs.ml.logistica === "flex" || formulario.configs.ml.logistica === "proprio" ? (
            <>
              <CampoNumero
                label="Frete (R$)"
                value={formulario.configs.ml.freteManual}
                onChange={(freteManual) => configs((c) => ({ ...c, ml: { ...c.ml, freteManual } }))}
              />
              <Check checked={formulario.configs.ml.freteZeroConfirmado} onChange={(freteZeroConfirmado) => configs((c) => ({ ...c, ml: { ...c.ml, freteZeroConfirmado } }))}>
                Confirmo que esta venda não tem frete
              </Check>
            </>
          ) : (
            <CampoNumero
              label="Frete manual acima de 1 kg (R$)"
              value={formulario.configs.ml.freteManual}
              onChange={(freteManual) => configs((c) => ({ ...c, ml: { ...c.ml, freteManual } }))}
              hint="A amostra da tabela vai até 1 kg."
            />
          )}
          {formulario.configs.ml.logistica === "full" ? (
            <div className="dupla">
              <CampoNumero label="Armazenagem Full" value={formulario.configs.ml.armazenagem} vazio={0} onChange={(armazenagem) => configs((c) => ({ ...c, ml: { ...c.ml, armazenagem: armazenagem ?? 0 } }))} />
              <CampoNumero label="Envio ao Full" value={formulario.configs.ml.envioAoFull} vazio={0} onChange={(envioAoFull) => configs((c) => ({ ...c, ml: { ...c.ml, envioAoFull: envioAoFull ?? 0 } }))} />
            </div>
          ) : null}
          {formulario.configs.ml.comissaoManual ? (
            <button type="button" className="texto" onClick={() => configs((c) => ({ ...c, ml: { ...c.ml, comissaoManual: false, comissao: c.ml.anuncio === "classico" ? 11.5 : 16.5 } }))}>
              Restaurar comissão de referência
            </button>
          ) : null}
        </>
      ) : null}

      {formulario.marketplace === "tiktok" ? (
        <>
          <Check checked={formulario.configs.tiktok.programaEnvio} onChange={(programaEnvio) => configs((c) => ({ ...c, tiktok: { ...c.tiktok, programaEnvio } }))}>
            Programa de taxas de envio ativo (6%, teto de R$ 50)
          </Check>
          <div className="dupla">
            <CampoNumero label="Comissão manual (%)" value={formulario.configs.tiktok.comissaoManual} onChange={(comissaoManual) => configs((c) => ({ ...c, tiktok: { ...c.tiktok, comissaoManual } }))} hint="Vazio usa 10% abaixo de R$ 50 e 6% a partir disso." />
            <CampoNumero label="Tarifa manual (R$)" value={formulario.configs.tiktok.tarifaManual} onChange={(tarifaManual) => configs((c) => ({ ...c, tiktok: { ...c.tiktok, tarifaManual } }))} hint="Vazio usa R$ 4 ou R$ 6, conforme a faixa." />
          </div>
        </>
      ) : null}

      {formulario.marketplace === "shein" ? (
        <>
          <div className="opcoes">
            <Opcao ativo={formulario.configs.shein.categoria === "papelaria"} onClick={() => configs((c) => ({ ...c, shein: { ...c.shein, categoria: "papelaria" } }))}>
              Papelaria e demais
            </Opcao>
            <Opcao ativo={formulario.configs.shein.categoria === "vestuario"} onClick={() => configs((c) => ({ ...c, shein: { ...c.shein, categoria: "vestuario" } }))}>
              Vestuário feminino
            </Opcao>
          </div>
          <Check checked={formulario.configs.shein.novoVendedor} onChange={(novoVendedor) => configs((c) => ({ ...c, shein: { ...c.shein, novoVendedor } }))}>
            Primeiros 30 dias com comissão zero
          </Check>
          <CampoNumero label="Comissão manual (%)" value={formulario.configs.shein.comissaoManual} onChange={(comissaoManual) => configs((c) => ({ ...c, shein: { ...c.shein, comissaoManual } }))} hint="Vazio usa 18% ou 20%." />
          <CampoNumero label="Frete (R$)" value={formulario.configs.shein.frete} onChange={(frete) => configs((c) => ({ ...c, shein: { ...c.shein, frete } }))} hint="A comissão não inclui logística." />
          <Check checked={formulario.configs.shein.freteZeroConfirmado} onChange={(freteZeroConfirmado) => configs((c) => ({ ...c, shein: { ...c.shein, freteZeroConfirmado } }))}>
            Confirmo que esta venda não tem frete
          </Check>
        </>
      ) : null}

      {formulario.marketplace === "temu" ? (
        <>
          <Check checked={formulario.configs.temu.envioElegivel} onChange={(envioElegivel) => configs((c) => ({ ...c, temu: { ...c.temu, envioElegivel } }))}>
            Pedido elegível ao envio sem cobrança
          </Check>
          {!formulario.configs.temu.envioElegivel ? (
            <>
              <CampoNumero label="Frete (R$)" value={formulario.configs.temu.frete} onChange={(frete) => configs((c) => ({ ...c, temu: { ...c.temu, frete } }))} />
              <Check checked={formulario.configs.temu.freteZeroConfirmado} onChange={(freteZeroConfirmado) => configs((c) => ({ ...c, temu: { ...c.temu, freteZeroConfirmado } }))}>
                Confirmo que o frete é zero
              </Check>
            </>
          ) : null}
          <Check checked={formulario.configs.temu.notaIgualPreco} onChange={(notaIgualPreco) => configs((c) => ({ ...c, temu: { ...c.temu, notaIgualPreco } }))}>
            Nota fiscal igual ao preço-base
          </Check>
          {!formulario.configs.temu.notaIgualPreco ? (
            <CampoNumero label="Valor da nota fiscal" value={formulario.configs.temu.valorNota} onChange={(valorNota) => configs((c) => ({ ...c, temu: { ...c.temu, valorNota } }))} hint="O imposto usa este valor." />
          ) : null}
          <CampoNumero label="Preço exibido ao consumidor" value={formulario.configs.temu.precoExibido} onChange={(precoExibido) => configs((c) => ({ ...c, temu: { ...c.temu, precoExibido } }))} hint="Só registro. Pode ser diferente do preço-base." />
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
            <CampoNumero label="Comissão contratada (%)" value={formulario.configs.magalu.comissao} onChange={(comissao) => configs((c) => ({ ...c, magalu: { ...c.magalu, comissao } }))} hint="Obrigatória. 18% é só uma referência de notícia." />
            <CampoNumero label="Custo fixo por pedido" value={formulario.configs.magalu.custoFixo} onChange={(custoFixo) => configs((c) => ({ ...c, magalu: { ...c.magalu, custoFixo } }))} hint="Obrigatório. Não usamos zero no escuro." />
          </div>
          <CampoNumero label="Frete (R$)" value={formulario.configs.magalu.frete} onChange={(frete) => configs((c) => ({ ...c, magalu: { ...c.magalu, frete } }))} />
          <Check checked={formulario.configs.magalu.freteZeroConfirmado} onChange={(freteZeroConfirmado) => configs((c) => ({ ...c, magalu: { ...c.magalu, freteZeroConfirmado } }))}>
            Confirmo que esta venda não tem frete
          </Check>
        </>
      ) : null}

      <p className="apoio">{fonte.nota}</p>
    </section>
  );
}

function Despesas({ formulario, onChange }: { formulario: Formulario; onChange: (updater: (form: Formulario) => Formulario) => void }) {
  function definir(despesas: Despesa[]) {
    onChange((atual) => ({ ...atual, despesas }));
  }
  function adicionar(parcial: Partial<Despesa>) {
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
    <section className="bloco">
      <h3>Outras despesas</h3>
      <p className="intro">Ads, afiliados, antecipação e comissão de gestor ficam separados. Cada uma guarda a própria base.</p>
      <div className="linha-acoes">
        <button type="button" className="secundario" onClick={() => adicionar({ nome: "Ads", tipo: "percentual", base: "preco_efetivo" })}>
          Ads
        </button>
        <button type="button" className="secundario" onClick={() => adicionar({ nome: "Afiliados", tipo: "percentual", base: "preco_efetivo" })}>
          Afiliados
        </button>
        <button type="button" className="secundario" onClick={() => adicionar({ nome: "Gestor", tipo: "percentual", base: "preco_efetivo" })}>
          Gestor
        </button>
        <button type="button" className="secundario" onClick={() => adicionar({ nome: "Antecipação", tipo: "percentual", base: "repasse", noRepasse: true })}>
          Antecipação
        </button>
      </div>
      {formulario.despesas.map((despesa) => (
        <div className="despesa" key={despesa.id}>
          <div className="dupla">
            <label className="campo">
              <span className="rotulo">Nome</span>
              <input
                value={despesa.nome}
                onChange={(evento) => definir(formulario.despesas.map((item) => (item.id === despesa.id ? { ...item, nome: evento.target.value } : item)))}
              />
            </label>
            <CampoNumero
              label={despesa.tipo === "fixo" ? "Valor (R$)" : "Percentual"}
              value={despesa.valor}
              vazio={0}
              onChange={(valor) => definir(formulario.despesas.map((item) => (item.id === despesa.id ? { ...item, valor: valor ?? 0 } : item)))}
            />
          </div>
          <div className="dupla">
            <label className="campo">
              <span className="rotulo">Tipo</span>
              <select
                value={despesa.tipo}
                onChange={(evento) =>
                  definir(formulario.despesas.map((item) => (item.id === despesa.id ? { ...item, tipo: evento.target.value as Despesa["tipo"] } : item)))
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
                  definir(formulario.despesas.map((item) => (item.id === despesa.id ? { ...item, base: evento.target.value as Despesa["base"] } : item)))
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
              onChange={(noRepasse) => definir(formulario.despesas.map((item) => (item.id === despesa.id ? { ...item, noRepasse } : item)))}
            >
              Descontar do repasse
            </Check>
            <button type="button" className="texto" onClick={() => definir(formulario.despesas.filter((item) => item.id !== despesa.id))}>
              Remover
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}
