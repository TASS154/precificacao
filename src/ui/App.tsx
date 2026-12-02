import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { impostoDaEdicao, textoAliquota, type ImpostoEdicao } from "../domain/imposto";
import type {
  BancoLocal,
  Cotacao,
  Formulario,
  KitProduto,
  Material,
  MarketplaceId,
  ModoCusto,
  PresetImposto,
  Produto,
  SimulacaoSalva,
} from "../domain/types";
import { resumoDaCotacao, resumoValido } from "../domain/limites";
import * as acoes from "../state/acoesBanco";
import * as config from "../state/acoesConfig";
import { aplicarImportacao, type ModoImportacao } from "../domain/arquivoDados";
import { atualizarLinhas, produtosQueUsam } from "../domain/materiais";
import { guardarNoBanco, type DadosGuardar } from "../state/guardar";
import { carregarBanco, formularioCompleto, persistirBanco } from "../storage";
import { tutorialVisto } from "../tutorial";
import { BarraInferior, Topo } from "./Abas";
import { Avisos, useAvisos } from "./Avisos";
import { previaDoRascunho, rascunhoDoProduto, rascunhoVazio, type RascunhoCusto } from "./rascunho";
import { textoNumero } from "./resolve";
import { Simulador } from "./Simulador";
import { useEstreito } from "./useEstreito";
import { useNuvem } from "./useNuvem";
import { usePresenca } from "./usePresenca";
import { useTrocaDeAba } from "./useTrocaDeAba";

// Telas e janelas carregadas sob demanda: não entram no JS do primeiro render.
const Custo = lazy(() => import("./Custo").then((m) => ({ default: m.Custo })));
const Galeria = lazy(() => import("./Galeria").then((m) => ({ default: m.Galeria })));
const GuardarProduto = lazy(() => import("./Galeria").then((m) => ({ default: m.GuardarProduto })));
const Simulacoes = lazy(() => import("./Galeria").then((m) => ({ default: m.Simulacoes })));
const Menu = lazy(() => import("./Menu").then((m) => ({ default: m.Menu })));

type ParteGuardar = "item" | "item-imposto" | "empresa";
type InicialGuardar = { nome: string; custo: string; imposto: ImpostoEdicao };

const IMPOSTO_VAZIO = impostoDaEdicao({
  impostoPresetId: null,
  impostoNome: "",
  impostoCnpj: "",
  impostoAliquota: "",
  impostoBase: "venda",
  valorNota: "",
  impostosExtras: [],
});

export function App() {
  const [banco, setBanco] = useState<BancoLocal>(() => carregarBanco());
  const [rascunho, setRascunho] = useState<RascunhoCusto>(() => rascunhoVazio());
  const [versao, setVersao] = useState(0);
  const estreito = useEstreito();
  const { aba, setAba, visivel, classe: classePalco } = useTrocaDeAba("ideal");
  const { aviso, desfazer, avisar, oferecerDesfazer, fecharDesfazer } = useAvisos();
  const { nuvem, sincronia, carregar, sincronizar } = useNuvem(banco, setBanco, avisar);

  // Janelas
  const [galeriaAberta, setGaleriaAberta] = useState(false);
  const [simulacoesAbertas, setSimulacoesAbertas] = useState(false);
  const [guardarAberto, setGuardarAberto] = useState(false);
  const [guardarInicial, setGuardarInicial] = useState<InicialGuardar>({ nome: "", custo: "", imposto: IMPOSTO_VAZIO });
  const [menuAberto, setMenuAberto] = useState(() => !tutorialVisto());

  // Tour guiado
  const [tourAlvo, setTourAlvo] = useState<string | null>(null);
  const [parteTour, setParteTour] = useState<ParteGuardar | null>(null);
  const [tourGuardar, setTourGuardar] = useState(false);
  const tourGuardarRef = useRef(false);
  const custoAntes = useRef<ModoCusto | null>(null);

  const galeria = usePresenca(galeriaAberta);
  const simulacoes = usePresenca(simulacoesAbertas);
  const guardarJanela = usePresenca(guardarAberto);
  const menu = usePresenca(menuAberto && !galeriaAberta && (!guardarAberto || tourGuardar));

  const avisouAparelho = useRef(false);
  useEffect(() => {
    if (persistirBanco(banco) || avisouAparelho.current) return;
    avisouAparelho.current = true;
    avisar("Não deu para gravar neste aparelho. Os dados seguem só na nuvem.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [banco]);

  const produtoAtual = banco.produtos.find((item) => item.id === banco.formulario.produtoId) ?? null;

  // ---------- produtos ----------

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

  /** Escolha feita numa lista: fecha a lista e, se estava no Custo, vai para o Preço. */
  function escolherDaLista(acao: () => void) {
    acao();
    if (aba === "custo") setAba("ideal");
    setGaleriaAberta(false);
  }

  function salvarProduto(produto: Produto) {
    setBanco((atual) => acoes.salvarProduto(atual, produto));
  }

  function editarProduto(produto: Produto) {
    setRascunho(rascunhoDoProduto(produto));
    setAba("custo");
    setGaleriaAberta(false);
    setMenuAberto(false);
  }

  function excluirProduto(id: string) {
    const { removido } = acoes.removerProduto(banco, id);
    if (!removido) return;
    setBanco((atual) => acoes.removerProduto(atual, id).banco);
    oferecerDesfazer({
      texto: `Produto “${removido.produto.nome}” excluído.`,
      acao: () => setBanco((atual) => acoes.restaurarProduto(atual, removido)),
    });
  }

  // ---------- guardar ----------

  function abrirGuardar() {
    if (guardarAberto) return;
    const previa = previaDoRascunho(rascunho);
    // Com um kit em uso, o formulário tem o custo do kit; o produto guardado
    // continua sendo a unidade (com materiais e kits).
    const kit = acoes.kitNoFormulario(banco, produtoAtual);
    setGuardarInicial({
      nome: aba === "custo" ? rascunho.nome : kit && produtoAtual ? produtoAtual.nome : banco.formulario.nomeProduto,
      custo:
        aba === "custo"
          ? previa.ok
            ? textoNumero(previa.unitario)
            : ""
          : kit && produtoAtual
            ? textoNumero(produtoAtual.custoUnitario)
            : banco.formulario.custoUnitario,
      imposto: impostoDaEdicao(banco.formulario),
    });
    setParteTour(null);
    setGuardarAberto(true);
  }

  function fecharGuardar() {
    tourGuardarRef.current = false;
    setTourGuardar(false);
    setParteTour(null);
    setGuardarAberto(false);
  }

  function guardar(dados: DadosGuardar) {
    const resultado = guardarNoBanco(banco, dados, { naTelaDeCusto: aba === "custo", rascunho });
    if (!resultado) return;
    setBanco(resultado.banco);
    usarProduto(resultado.produto);
    setGuardarAberto(false);
    avisar("Produto guardado.");
  }

  // ---------- impostos ----------

  function salvarLista(imposto: ImpostoEdicao): string | null {
    const montado = acoes.presetDaEdicao(imposto, banco.preferencias);
    if (!montado) {
      avisar("Escolha o tipo e a alíquota.");
      return null;
    }
    setBanco((atual) => acoes.salvarPresetNaLista(atual, montado.preset));
    avisar("Imposto salvo na lista.");
    return montado.preset.id;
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
    avisar(banco.preferencias.presetsImposto.length <= 1 ? "Mantido o imposto padrão." : "Imposto excluído da lista.");
  }

  // ---------- taxas, materiais e dados ----------

  function salvarMaterial(material: Material) {
    const antes = banco;
    const resultado = config.salvarMaterial(banco, material);
    setBanco(resultado.banco);
    // A tela de custo também usa os preços novos.
    setRascunho((atual) => ({
      ...atual,
      materiais: atualizarLinhas(atual.materiais, resultado.banco.preferencias.materiais),
      outros: atualizarLinhas(atual.outros, resultado.banco.preferencias.materiais),
    }));
    if (!resultado.alterados.length) {
      avisar("Material salvo.");
      return;
    }
    oferecerDesfazer({
      texto: `Material salvo. Custo recalculado em ${resultado.alterados.length} produto(s).`,
      acao: () => setBanco(antes),
    });
  }

  function excluirMaterial(id: string) {
    const antes = banco;
    setBanco((atual) => config.removerMaterial(atual, id));
    oferecerDesfazer({ texto: "Material excluído.", acao: () => setBanco(antes) });
  }

  function importarDados(dados: BancoLocal, modo: ModoImportacao) {
    const antes = banco;
    setBanco((atual) => aplicarImportacao(atual, dados, modo));
    setRascunho(rascunhoVazio());
    oferecerDesfazer({
      texto: modo === "mesclar" ? "Dados mesclados." : "Dados substituídos pelo arquivo.",
      acao: () => setBanco(antes),
    });
  }

  // ---------- simulações ----------

  function salvarSimulacao(nome: string, calculadora: "ideal" | "lucro", cotacao: Cotacao) {
    const resumo = resumoDaCotacao(cotacao);
    if (!resumoValido({ ...resumo })) {
      avisar("Este cálculo não deu um valor válido. Revise os campos.");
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
    avisar("Simulação salva.");
  }

  function abrirSimulacao(simulacao: SimulacaoSalva) {
    setBanco((atual) => ({ ...atual, formulario: formularioCompleto(structuredClone(simulacao.formulario)) }));
    setAba(simulacao.calculadora);
    setVersao((valor) => valor + 1);
    setSimulacoesAbertas(false);
  }

  function excluirSimulacao(id: string) {
    const { removida } = acoes.removerSimulacao(banco, id);
    if (!removida) return;
    setBanco((atual) => acoes.removerSimulacao(atual, id).banco);
    oferecerDesfazer({
      texto: `Simulação “${removida.simulacao.nome}” excluída.`,
      acao: () => setBanco((atual) => acoes.restaurarSimulacao(atual, removida)),
    });
  }

  // ---------- tour ----------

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

  function definirGuardarTour(parte: ParteGuardar | null) {
    if (parte) {
      if (!tourGuardarRef.current) abrirGuardar();
      tourGuardarRef.current = true;
      setTourGuardar(true);
      setParteTour(parte);
      return;
    }
    if (!tourGuardarRef.current) return;
    fecharGuardar();
  }

  function fecharMenu() {
    const estavaNoTour = tourAlvo != null;
    setMenuAberto(false);
    setTourAlvo(null);
    definirGuardarTour(null);
    restaurarCusto();
    if (estavaNoTour) setAba("ideal");
  }

  return (
    <div className="app">
      <main>
        <h1 className="so-leitor">Precificar — calculadora de preço para marketplaces</h1>
        <Topo
          aba={aba}
          onAba={setAba}
          estreito={estreito}
          sincronia={sincronia}
          onTentarDeNovo={() => sincronizar()}
          onProdutos={() => setGaleriaAberta(true)}
          onSimulacoes={() => setSimulacoesAbertas(true)}
          onGuardar={abrirGuardar}
          onMenu={() => setMenuAberto(true)}
          totalSimulacoes={banco.simulacoes.length}
        />
        <Suspense fallback={<div className="modo-palco" />}>
          <div className={classePalco} key={visivel}>
            {visivel === "custo" ? (
              <Custo
                materiaisLista={banco.preferencias.materiais}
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
                produtoAtual={produtoAtual}
                versao={versao}
                onSalvarSimulacao={salvarSimulacao}
                onEscolher={() => setGaleriaAberta(true)}
                tiposSalvos={banco.preferencias.tiposImposto}
                taxas={banco.preferencias.taxas}
                onAviso={avisar}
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
        <Avisos
          aviso={aviso}
          desfazer={desfazer}
          onDesfazer={() => {
            desfazer?.acao();
            fecharDesfazer();
          }}
        />
      </main>
      {estreito ? (
        <BarraInferior
          onProdutos={() => setGaleriaAberta(true)}
          onSimulacoes={() => setSimulacoesAbertas(true)}
          onGuardar={abrirGuardar}
          totalSimulacoes={banco.simulacoes.length}
        />
      ) : null}
      <Suspense fallback={null}>
        {galeria.montado ? (
          <Galeria
            saindo={galeria.saindo}
            produtos={banco.produtos}
            produtoAtualId={banco.formulario.produtoId}
            onFechar={() => setGaleriaAberta(false)}
            onUsarProduto={(produto) => escolherDaLista(() => usarProduto(produto))}
            onUsarKit={(produto, kit) => escolherDaLista(() => usarKit(produto, kit))}
            onEditarProduto={editarProduto}
            onExcluirProduto={excluirProduto}
            onNovoProduto={() => {
              setRascunho(rascunhoVazio());
              setAba("custo");
              setGaleriaAberta(false);
            }}
          />
        ) : null}

        {simulacoes.montado ? (
          <Simulacoes
            saindo={simulacoes.saindo}
            simulacoes={banco.simulacoes}
            abaInicial={aba === "lucro" ? "lucro" : "ideal"}
            onFechar={() => setSimulacoesAbertas(false)}
            onAbrir={abrirSimulacao}
            onDuplicar={(simulacao) => setBanco((atual) => acoes.duplicarSimulacao(atual, simulacao, crypto.randomUUID()))}
            onExcluir={excluirSimulacao}
          />
        ) : null}

        {menu.montado ? (
          <Menu
            aberto
            saindo={menu.saindo}
            presets={banco.preferencias.presetsImposto}
            tiposSalvos={banco.preferencias.tiposImposto}
            totalProdutos={banco.produtos.length}
            banco={banco}
            usosMateriais={Object.fromEntries(
              banco.preferencias.materiais.map((item) => [item.id, produtosQueUsam(banco.produtos, item.id)]),
            )}
            onTaxa={(chave, valor) => setBanco((atual) => config.definirTaxa(atual, chave, valor))}
            onRestaurarTaxas={(marketplace: MarketplaceId) => {
              setBanco((atual) => config.restaurarTaxas(atual, marketplace));
              avisar("Taxas voltaram ao padrão.");
            }}
            onSalvarMaterial={salvarMaterial}
            onExcluirMaterial={excluirMaterial}
            onAplicarImportacao={importarDados}
            modo={visivel}
            custoModo={rascunho.modo}
            guardarParte={parteTour}
            onModo={setAba}
            onCustoCompleto={mostrarCustoCompleto}
            onGuardar={definirGuardarTour}
            onDestacar={setTourAlvo}
            onFechar={fecharMenu}
            onAbrirProdutos={() => {
              setMenuAberto(false);
              setGaleriaAberta(true);
            }}
            onUsarPreset={(preset) => setBanco((atual) => acoes.usarPreset(atual, preset))}
            onEditarPreset={editarPreset}
            onExcluirPreset={removerPreset}
            onAtualizarTipo={(tipo) => setBanco((atual) => acoes.registrarTipo(atual, tipo))}
            onExcluirTipo={(nome) => {
              setBanco((atual) => acoes.removerTipo(atual, nome));
              avisar("Tipo de imposto excluído.");
            }}
          />
        ) : null}

        {guardarJanela.montado ? (
          <GuardarProduto
            saindo={guardarJanela.saindo}
            inicial={guardarInicial}
            presets={banco.preferencias.presetsImposto}
            tiposSalvos={banco.preferencias.tiposImposto}
            notaNaTemu={banco.formulario.marketplace === "temu"}
            partePedido={parteTour}
            onFechar={fecharGuardar}
            onGuardar={guardar}
            onSalvarLista={salvarLista}
            onExcluirPreset={removerPreset}
          />
        ) : null}
      </Suspense>
    </div>
  );
}
