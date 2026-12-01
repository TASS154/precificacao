import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { aplicarImpostoNoProduto, extrasNumericos, impostoDaEdicao, textoAliquota, type ImpostoEdicao } from "../domain/imposto";
import type {
  BancoLocal,
  Cotacao,
  Formulario,
  KitProduto,
  ModoCusto,
  PresetImposto,
  Produto,
  SimulacaoSalva,
  TipoImpostoSalvo,
} from "../domain/types";
import { parseNumero } from "../domain/money";
import { resumoDaCotacao, resumoValido } from "../domain/limites";
import { mesclarBancos } from "../domain/mescla";
import * as acoes from "../state/acoesBanco";
import { carregarNuvem, salvarNuvem, textoIgnorados } from "../nuvemSobDemanda";
import { carregarBanco, formularioCompleto, persistirBanco } from "../storage";
import { tutorialVisto } from "../tutorial";
import { BarraInferior, Topo, type Aba } from "./Abas";
import { useEstreito } from "./useEstreito";
import { previaDoRascunho, produtoDoRascunho, rascunhoDoProduto, rascunhoVazio, type RascunhoCusto } from "./rascunho";
const Custo = lazy(() => import("./Custo").then((m) => ({ default: m.Custo })));
// Modais carregados sob demanda: não entram no JS do primeiro render.
const Galeria = lazy(() => import("./Galeria").then((m) => ({ default: m.Galeria })));
const GuardarProduto = lazy(() => import("./Galeria").then((m) => ({ default: m.GuardarProduto })));
const Simulacoes = lazy(() => import("./Galeria").then((m) => ({ default: m.Simulacoes })));
const Menu = lazy(() => import("./Menu").then((m) => ({ default: m.Menu })));
import { Simulador } from "./Simulador";
import { textoNumero } from "./resolve";

export function App() {
  const [aba, setAba] = useState<Aba>("ideal");
  const [banco, setBanco] = useState<BancoLocal>(() => carregarBanco());
  const [rascunho, setRascunho] = useState<RascunhoCusto>(() => rascunhoVazio());
  const [versao, setVersao] = useState(0);
  const [avisoSalvo, setAvisoSalvo] = useState("");
  const [avisoSaindo, setAvisoSaindo] = useState(false);
  const [menuAberto, setMenuAberto] = useState(() => !tutorialVisto());
  const [tourAlvo, setTourAlvo] = useState<string | null>(null);
  const [parteTour, setParteTour] = useState<"item" | "item-imposto" | "empresa" | null>(null);
  const [tourGuardar, setTourGuardar] = useState(false);
  const tourGuardarRef = useRef(false);
  const custoAntes = useRef<ModoCusto | null>(null);
  const [visivel, setVisivel] = useState<Aba>("ideal");
  const [fase, setFase] = useState<"entra" | "sai">("entra");
  const [sentido, setSentido] = useState<"avanca" | "volta">("avanca");
  const [galeriaAberta, setGaleriaAberta] = useState(false);
  const [simulacoesAbertas, setSimulacoesAbertas] = useState(false);
  const estreito = useEstreito();
  const [guardarAberto, setGuardarAberto] = useState(false);
  const [guardarInicial, setGuardarInicial] = useState({
    nome: "",
    custo: "",
    imposto: impostoDaEdicao({
      impostoPresetId: null,
      impostoNome: "",
      impostoCnpj: "",
      impostoAliquota: "",
      impostoBase: "venda" as const,
      valorNota: "",
      impostosExtras: [],
    }),
  });
  // "pronta" só depois de uma leitura bem-sucedida da nuvem. Sem isso o
  // autosave espelharia um aparelho desatualizado e apagaria o catálogo.
  const [nuvem, setNuvem] = useState<"carregando" | "erro" | "pronta">("carregando");
  const nuvemPronta = nuvem === "pronta";
  const [sincronia, setSincronia] = useState<"salvo" | "salvando" | "offline" | null>(null);
  const [desfazer, setDesfazer] = useState<{ texto: string; acao: () => void } | null>(null);
  const bancoRef = useRef(banco);
  bancoRef.current = banco;

  const avisouAparelho = useRef(false);
  useEffect(() => {
    if (persistirBanco(banco) || avisouAparelho.current) return;
    avisouAparelho.current = true;
    setAvisoSalvo("Não deu para gravar neste aparelho. Os dados seguem só na nuvem.");
  }, [banco]);

  // Banco como estava ao abrir o app: qualquer mudança desde então (inclusive
  // durante uma falha de leitura) é do usuário e não pode ser sobrescrita.
  const bancoDaAbertura = useRef(banco);

  function carregar() {
    let ativo = true;
    const naCarga = bancoDaAbertura.current;
    setNuvem("carregando");
    carregarNuvem()
      .then(async (carga) => {
        if (!ativo) return;
        if (!carga) {
          const { ignorados } = await salvarNuvem(bancoRef.current);
          if (ignorados.length) setAvisoSalvo(textoIgnorados(ignorados));
        } else {
          setBanco((atual) =>
            mesclarBancos(atual, carga.banco, {
              manterFormulario: atual.formulario !== naCarga.formulario,
              manterPreferencias: atual.preferencias !== naCarga.preferencias,
            }),
          );
        }
        if (ativo) setNuvem("pronta");
      })
      .catch((erro) => {
        console.error("Falha ao carregar a nuvem", erro);
        if (ativo) setNuvem("erro");
      });
    return () => {
      ativo = false;
    };
  }

  useEffect(() => carregar(), []);

  useEffect(() => {
    if (!desfazer) return;
    const timer = window.setTimeout(() => setDesfazer(null), 6000);
    return () => window.clearTimeout(timer);
  }, [desfazer]);

  useEffect(() => {
    if (!avisoSalvo) return;
    setAvisoSaindo(false);
    const sair = window.setTimeout(() => setAvisoSaindo(true), 3200);
    const limpar = window.setTimeout(() => setAvisoSalvo(""), 3600);
    return () => {
      window.clearTimeout(sair);
      window.clearTimeout(limpar);
    };
  }, [avisoSalvo]);

  useEffect(() => {
    if (aba === visivel) return;
    const ordem: Aba[] = ["ideal", "lucro", "custo"];
    setSentido(ordem.indexOf(aba) >= ordem.indexOf(visivel) ? "avanca" : "volta");
    setFase("sai");
    const timer = window.setTimeout(() => {
      setVisivel(aba);
      setFase("entra");
    }, 190);
    return () => window.clearTimeout(timer);
  }, [aba, visivel]);

  useEffect(() => {
    if (!nuvemPronta) return;
    const timer = window.setTimeout(() => {
      sincronizar(banco);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [banco, nuvemPronta]);

  // Sem rede o Firestore não rejeita a escrita: ele guarda e espera a conexão
  // voltar. Por isso "sem conexão" vem do navegador ou da demora, não do erro.
  function sincronizar(atual: BancoLocal) {
    setSincronia(navigator.onLine ? "salvando" : "offline");
    const demora = window.setTimeout(() => setSincronia("offline"), 12000);
    salvarNuvem(atual)
      .then(({ ignorados }) => {
        if (ignorados.length) setAvisoSalvo(textoIgnorados(ignorados));
        // Só marca "Salvo" se nada mudou enquanto salvava.
        setSincronia(bancoRef.current === atual ? "salvo" : "salvando");
      })
      .catch((erro) => {
        console.error("Falha ao salvar na nuvem", erro);
        setSincronia("offline");
      })
      .finally(() => window.clearTimeout(demora));
  }

  useEffect(() => {
    if (!nuvemPronta) return;
    const voltar = () => sincronizar(bancoRef.current);
    window.addEventListener("online", voltar);
    return () => window.removeEventListener("online", voltar);
  }, [nuvemPronta]);

  function patchForm(updater: (form: Formulario) => Formulario) {
    setBanco((atual) => ({ ...atual, formulario: updater(atual.formulario) }));
  }

  function usarProduto(produto: Produto) {
    setBanco((atual) => acoes.usarProduto(atual, produto));
    setRascunho(rascunhoDoProduto(produto));
  }

  function usarKit(produto: Produto, kit: KitProduto) {
    setBanco((atual) => acoes.usarKit(atual, produto, kit));
    setRascunho(rascunhoDoProduto(produto));
  }

  function salvarLista(imposto: ImpostoEdicao): string | null {
    const montado = acoes.presetDaEdicao(imposto, banco.preferencias);
    if (!montado) {
      setAvisoSalvo("Escolha o tipo e a alíquota.");
      return null;
    }
    setBanco((atual) => acoes.salvarPresetNaLista(atual, montado.preset));
    setAvisoSalvo("Imposto salvo na lista.");
    return montado.preset.id;
  }

  function salvarProduto(produto: Produto) {
    setBanco((atual) => acoes.salvarProduto(atual, produto));
  }

  function mostrarCustoCompleto() {
    setRascunho((atual) => {
      if (custoAntes.current == null) custoAntes.current = atual.modo;
      return atual.modo === "ambos" ? atual : { ...atual, modo: "ambos" };
    });
  }

  function restaurarCusto() {
    const anterior = custoAntes.current;
    custoAntes.current = null;
    if (!anterior || anterior === "ambos") return;
    setRascunho((atual) => ({ ...atual, modo: anterior }));
  }

  function definirGuardarTour(parte: "item" | "item-imposto" | "empresa" | null) {
    if (parte) {
      if (!tourGuardarRef.current) abrirGuardar();
      tourGuardarRef.current = true;
      setTourGuardar(true);
      setParteTour(parte);
      return;
    }
    if (!tourGuardarRef.current) return;
    tourGuardarRef.current = false;
    setTourGuardar(false);
    setGuardarAberto(false);
    setParteTour(null);
  }

  function abrirMenu() {
    setMenuAberto(true);
  }

  function fecharMenu() {
    setMenuAberto(false);
    setTourAlvo(null);
    definirGuardarTour(null);
    restaurarCusto();
    setAba("ideal");
  }

  function registrarTipo(tipo: TipoImpostoSalvo) {
    setBanco((atual) => acoes.registrarTipo(atual, tipo));
  }

  function excluirProduto(id: string) {
    const { removido } = acoes.removerProduto(banco, id);
    if (!removido) return;
    setBanco((atual) => acoes.removerProduto(atual, id).banco);
    setDesfazer({
      texto: `Produto “${removido.produto.nome}” excluído.`,
      acao: () => setBanco((atual) => acoes.restaurarProduto(atual, removido)),
    });
  }

  function excluirSimulacao(id: string) {
    const { removida } = acoes.removerSimulacao(banco, id);
    if (!removida) return;
    setBanco((atual) => acoes.removerSimulacao(atual, id).banco);
    setDesfazer({
      texto: `Simulação “${removida.simulacao.nome}” excluída.`,
      acao: () => setBanco((atual) => acoes.restaurarSimulacao(atual, removida)),
    });
  }

  function editarProduto(produto: Produto) {
    setRascunho(rascunhoDoProduto(produto));
    setAba("custo");
    setGaleriaAberta(false);
    setMenuAberto(false);
  }

  function usarPreset(preset: PresetImposto) {
    setBanco((atual) => acoes.usarPreset(atual, preset));
  }

  function editarPreset(preset: PresetImposto) {
    setGuardarInicial({
      nome: banco.formulario.nomeProduto,
      custo: banco.formulario.custoUnitario,
      imposto: {
        presetId: preset.id,
        nome: preset.nome,
        cnpj: preset.cnpj,
        aliquota: textoAliquota(preset.aliquota),
        base: preset.base,
        valorNota: "",
        extras: [],
      },
    });
    setParteTour("empresa");
    tourGuardarRef.current = false;
    setTourGuardar(false);
    setGuardarAberto(true);
    setMenuAberto(false);
  }

  function removerPreset(id: string) {
    setBanco((atual) => acoes.removerPreset(atual, id));
    setAvisoSalvo(banco.preferencias.presetsImposto.length <= 1 ? "Mantido o imposto padrão." : "Imposto excluído da lista.");
  }

  function removerTipo(nome: string) {
    setBanco((atual) => acoes.removerTipo(atual, nome));
    setAvisoSalvo("Tipo de imposto excluído.");
  }

  const podeGuardar = !galeriaAberta && !guardarAberto && !simulacoesAbertas;

  function abrirGuardar() {
    const previa = previaDoRascunho(rascunho);
    setGuardarInicial({
      nome: aba === "custo" ? rascunho.nome : banco.formulario.nomeProduto,
      custo: aba === "custo" ? (previa.ok ? textoNumero(previa.unitario) : "") : banco.formulario.custoUnitario,
      imposto: impostoDaEdicao(banco.formulario),
    });
    setGuardarAberto(true);
  }

  function guardar(dados: { nome: string; custo: number; imposto: ImpostoEdicao; tipoEmpresa: string; aliquotaEmpresa: string }) {
    const extras = extrasNumericos(dados.imposto.extras, parseNumero);
    const aliquota = parseNumero(dados.imposto.aliquota);
    if (extras == null || aliquota == null) return;
    const idAtual = aba === "custo" ? rascunho.id : banco.formulario.produtoId;
    const existente = banco.produtos.find((item) => item.id === idAtual) ?? null;
    const rascunhoNomeado = { ...rascunho, nome: dados.nome };
    const calculado = aba === "custo" ? produtoDoRascunho(rascunhoNomeado) : null;
    let produto: Produto;
    if (calculado?.ok && Math.abs(calculado.produto.custoUnitario - dados.custo) < 0.001) {
      produto = calculado.produto;
    } else if (existente && Math.abs(existente.custoUnitario - dados.custo) < 0.001) {
      produto = { ...existente, nome: dados.nome, atualizadoEm: new Date().toISOString() };
    } else {
      produto = acoes.produtoSimples(existente?.id ?? rascunho.id ?? crypto.randomUUID(), dados.nome, dados.custo);
    }
    const empresaPreenchida = Boolean(dados.tipoEmpresa.trim() && dados.aliquotaEmpresa.trim());
    const montado = empresaPreenchida
      ? acoes.presetDaEdicao(
          { ...dados.imposto, nome: dados.tipoEmpresa, aliquota: dados.aliquotaEmpresa, cnpj: dados.imposto.cnpj },
          banco.preferencias,
        )
      : null;
    produto = aplicarImpostoNoProduto(produto, {
      presetId: dados.imposto.presetId,
      nome: dados.imposto.nome,
      cnpj: dados.imposto.cnpj,
      aliquota,
      base: dados.imposto.base,
      valorNota: dados.imposto.base === "nota" ? parseNumero(dados.imposto.valorNota) : null,
      extras,
    });
    const produtoFinal = produto;
    setBanco((atual) =>
      acoes.guardarProduto(atual, produtoFinal, {
        preferencias: montado?.preferencias,
        impostoItem: { nome: dados.imposto.nome, aliquota },
        impostoEmpresa: empresaPreenchida
          ? { nome: dados.tipoEmpresa, aliquota: parseNumero(dados.aliquotaEmpresa) ?? aliquota }
          : undefined,
        extras,
      }),
    );
    usarProduto(produto);
    setGuardarAberto(false);
    setAvisoSalvo("Produto guardado.");
  }

  function salvarSimulacao(nome: string, calculadora: "ideal" | "lucro", cotacao: Cotacao) {
    const resumo = resumoDaCotacao(cotacao);
    if (!resumoValido({ ...resumo })) {
      setAvisoSalvo("Este cálculo não deu um valor válido. Revise os campos.");
      return;
    }
    const simulacao: SimulacaoSalva = {
      id: crypto.randomUUID(),
      nome: nome.trim(),
      criadaEm: new Date().toISOString(),
      calculadora,
      marketplace: banco.formulario.marketplace,
      formulario: structuredClone(banco.formulario),
      resumo,
    };
    setBanco((atual) => acoes.adicionarSimulacao(atual, simulacao));
    setAvisoSalvo("Simulação salva.");
  }

  return (
    <div className="app">
      <main>
        <h1 className="so-leitor">Precificar — calculadora de preço para marketplaces</h1>
        <Topo
          aba={aba}
          onAba={setAba}
          estreito={estreito}
          sincronia={nuvemPronta ? sincronia : null}
          onTentarDeNovo={() => sincronizar(bancoRef.current)}
          onProdutos={() => setGaleriaAberta(true)}
          onSimulacoes={() => setSimulacoesAbertas(true)}
          onGuardar={podeGuardar ? abrirGuardar : undefined}
          onMenu={menuAberto ? undefined : abrirMenu}
          totalSimulacoes={banco.simulacoes.length}
        />
        <Suspense fallback={null}>
          <div className={`modo-palco ${fase} ${sentido}`} key={visivel}>
            {visivel === "custo" ? (
              <Custo
                rascunho={rascunho}
                onChange={setRascunho}
                onSalvar={salvarProduto}
                onUsar={(produto) => {
                  salvarProduto(produto);
                  usarProduto(produto);
                  setAba("ideal");
                }}
              />
            ) : (
              <Simulador
                modo={visivel}
                formulario={banco.formulario}
                onChange={patchForm}
                produtoAtual={banco.produtos.find((item) => item.id === banco.formulario.produtoId) ?? null}
                produtos={banco.produtos}
                versao={versao}
                onSalvarSimulacao={salvarSimulacao}
                onEscolher={() => setGaleriaAberta(true)}
                onUsarProduto={usarProduto}
                onUsarKit={usarKit}
                tiposSalvos={banco.preferencias.tiposImposto}
                tourAlvo={tourAlvo}
              />
            )}
          </div>
        </Suspense>
        {nuvem === "erro" ? (
          <div className="aviso-nuvem" role="alert">
            <p>Não foi possível ler os dados da nuvem. Suas mudanças ficam só neste aparelho até a leitura dar certo.</p>
            <button type="button" className="secundario" onClick={() => carregar()}>
              Tentar de novo
            </button>
          </div>
        ) : null}
        {desfazer ? (
          <div className="toast toast-desfazer" role="status">
            <span>{desfazer.texto}</span>
            <button
              type="button"
              className="texto"
              onClick={() => {
                desfazer.acao();
                setDesfazer(null);
              }}
            >
              Desfazer
            </button>
          </div>
        ) : avisoSalvo ? (
          <p className={avisoSaindo ? "toast saindo" : "toast"}>{avisoSalvo}</p>
        ) : null}
      </main>
      {estreito ? (
        <BarraInferior
          onProdutos={() => setGaleriaAberta(true)}
          onSimulacoes={() => setSimulacoesAbertas(true)}
          onGuardar={podeGuardar ? abrirGuardar : undefined}
          totalSimulacoes={banco.simulacoes.length}
        />
      ) : null}
      <Suspense fallback={null}>
        {galeriaAberta ? (
          <Galeria
            produtos={banco.produtos}
            produtoAtualId={banco.formulario.produtoId}
            onFechar={() => setGaleriaAberta(false)}
            onUsarProduto={(produto) => {
              usarProduto(produto);
              if (aba === "custo") setAba("ideal");
              setGaleriaAberta(false);
            }}
            onUsarKit={(produto, kit) => {
              usarKit(produto, kit);
              if (aba === "custo") setAba("ideal");
              setGaleriaAberta(false);
            }}
            onEditarProduto={editarProduto}
            onExcluirProduto={excluirProduto}
            onNovoProduto={() => {
              setRascunho(rascunhoVazio());
              setAba("custo");
              setGaleriaAberta(false);
            }}
          />
        ) : null}

        {simulacoesAbertas ? (
          <Simulacoes
            simulacoes={banco.simulacoes}
            abaInicial={aba === "lucro" ? "lucro" : "ideal"}
            onFechar={() => setSimulacoesAbertas(false)}
            onAbrir={(simulacao) => {
              setBanco((atual) => ({ ...atual, formulario: formularioCompleto(structuredClone(simulacao.formulario)) }));
              setAba(simulacao.calculadora);
              setVersao((valor) => valor + 1);
              setSimulacoesAbertas(false);
            }}
            onDuplicar={(simulacao) => setBanco((atual) => acoes.duplicarSimulacao(atual, simulacao, crypto.randomUUID()))}
            onExcluir={excluirSimulacao}
          />
        ) : null}

        {menuAberto && !galeriaAberta && (!guardarAberto || tourGuardar) ? (
          <Menu
            aberto={menuAberto}
            produtos={banco.produtos}
            presets={banco.preferencias.presetsImposto}
            tiposSalvos={banco.preferencias.tiposImposto}
            modo={visivel}
            custoModo={rascunho.modo}
            guardarParte={parteTour}
            onModo={setAba}
            onCustoCompleto={mostrarCustoCompleto}
            onGuardar={definirGuardarTour}
            onDestacar={setTourAlvo}
            onFechar={fecharMenu}
            onAbrirProdutos={() => setGaleriaAberta(true)}
            onUsarProduto={(produto) => {
              usarProduto(produto);
              if (aba === "custo") setAba("ideal");
            }}
            onEditarProduto={editarProduto}
            onExcluirProduto={excluirProduto}
            onUsarPreset={usarPreset}
            onEditarPreset={editarPreset}
            onExcluirPreset={removerPreset}
            onAtualizarTipo={registrarTipo}
            onExcluirTipo={removerTipo}
          />
        ) : null}

        {guardarAberto ? (
          <GuardarProduto
            inicial={guardarInicial}
            presets={banco.preferencias.presetsImposto}
            tiposSalvos={banco.preferencias.tiposImposto}
            notaNaTemu={banco.formulario.marketplace === "temu"}
            partePedido={parteTour}
            onFechar={() => {
              tourGuardarRef.current = false;
              setTourGuardar(false);
              setParteTour(null);
              setGuardarAberto(false);
            }}
            onGuardar={guardar}
            onSalvarLista={salvarLista}
            onExcluirPreset={removerPreset}
          />
        ) : null}
      </Suspense>
    </div>
  );
}
