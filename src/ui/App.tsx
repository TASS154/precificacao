import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { preferenciasPadrao } from "../domain/defaults";
import {
  aplicarImpostoNoProduto,
  digitosCnpj,
  excluirPreset,
  excluirTipoImposto,
  extrasNumericos,
  formularioDoProduto,
  impostoDaEdicao,
  incluirTipoImposto,
  preferenciaDoImposto,
  textoAliquota,
  type ImpostoEdicao,
} from "../domain/imposto";
import type {
  BancoLocal,
  Cotacao,
  Formulario,
  ModoCusto,
  Preferencias,
  PresetImposto,
  Produto,
  SimulacaoSalva,
  TipoImpostoSalvo,
} from "../domain/types";
import { parseNumero } from "../domain/money";
import { resumoDaCotacao, resumoValido } from "../domain/limites";
import { mesclarBancos } from "../domain/mescla";
import { IMPORTAR_CATALOGO_ANTIGO } from "../flags";
import { carregarNuvem, lerCatalogoAntigo, salvarNuvem, textoIgnorados } from "../nuvemSobDemanda";
import { carregarBanco, formularioCompleto, persistirBanco } from "../storage";
import { tutorialVisto } from "../tutorial";
import { type Aba } from "./Abas";
import { previaDoRascunho, produtoDoRascunho, rascunhoDoProduto, rascunhoVazio, type RascunhoCusto } from "./rascunho";
const Custo = lazy(() => import("./Custo").then((m) => ({ default: m.Custo })));
// Modais carregados sob demanda: não entram no JS do primeiro render.
const Galeria = lazy(() => import("./Galeria").then((m) => ({ default: m.Galeria })));
const GuardarProduto = lazy(() => import("./Galeria").then((m) => ({ default: m.GuardarProduto })));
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
    patchForm((form) => ({
      ...formularioDoProduto(form, produto),
      custoOrigem: produto.custoUnitario,
      custoUnitario: textoNumero(produto.custoUnitario),
    }));
    setRascunho(rascunhoDoProduto(produto));
  }

  function presetDaEdicao(
    imposto: ImpostoEdicao,
    preferencias: Preferencias,
  ): { preset: PresetImposto; preferencias: Preferencias } | null {
    const aliquota = parseNumero(imposto.aliquota);
    if (!imposto.nome.trim() || aliquota == null || aliquota < 0 || aliquota >= 100) return null;
    const existente = preferencias.presetsImposto.find(
      (item) =>
        item.id === imposto.presetId || item.nome.trim().toLocaleLowerCase("pt-BR") === imposto.nome.trim().toLocaleLowerCase("pt-BR"),
    );
    const preset: PresetImposto = {
      id: existente?.id ?? imposto.presetId ?? crypto.randomUUID(),
      nome: imposto.nome.trim(),
      cnpj: digitosCnpj(imposto.cnpj),
      aliquota,
      base: imposto.base,
    };
    return { preset, preferencias: preferenciaDoImposto(preferencias, preset) };
  }

  function salvarLista(imposto: ImpostoEdicao): string | null {
    const montado = presetDaEdicao(imposto, banco.preferencias);
    if (!montado) {
      setAvisoSalvo("Escolha o tipo e a alíquota.");
      return null;
    }
    setBanco((atual) => ({ ...atual, preferencias: preferenciaDoImposto(atual.preferencias, montado.preset) }));
    patchForm((form) => ({ ...form, impostoPresetId: montado.preset.id }));
    setAvisoSalvo("Imposto salvo na lista.");
    return montado.preset.id;
  }

  function salvarProduto(produto: Produto) {
    setBanco((atual) => {
      const edicao = impostoDaEdicao(atual.formulario);
      const aliquota = parseNumero(edicao.aliquota);
      const extras = extrasNumericos(edicao.extras, parseNumero);
      const completo =
        produto.impostoAliquota != null || !edicao.nome.trim() || aliquota == null || extras == null
          ? produto
          : aplicarImpostoNoProduto(produto, {
              presetId: edicao.presetId,
              nome: edicao.nome,
              cnpj: edicao.cnpj,
              aliquota,
              base: edicao.base,
              valorNota: edicao.base === "nota" ? parseNumero(edicao.valorNota) : null,
              extras,
            });
      return {
        ...atual,
        produtos: atual.produtos.some((item) => item.id === completo.id)
          ? atual.produtos.map((item) => (item.id === completo.id ? completo : item))
          : [completo, ...atual.produtos],
      };
    });
  }

  function produtoSimples(id: string, nome: string, custo: number): Produto {
    return {
      id,
      nome,
      modo: "revenda",
      materiais: [],
      aquisicao: custo,
      outros: [],
      perda: 0,
      embalagem: 0,
      custoUnitario: custo,
      atualizadoEm: new Date().toISOString(),
    };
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
    setBanco((atual) => ({
      ...atual,
      preferencias: {
        ...atual.preferencias,
        tiposImposto: incluirTipoImposto(atual.preferencias.tiposImposto, tipo),
      },
    }));
  }

  function excluirProduto(id: string) {
    const indice = banco.produtos.findIndex((item) => item.id === id);
    if (indice < 0) return;
    const removido = banco.produtos[indice];
    const eraAtual = banco.formulario.produtoId === id;
    const custoOrigem = banco.formulario.custoOrigem;
    setBanco((atual) => ({
      ...atual,
      produtos: atual.produtos.filter((item) => item.id !== id),
      formulario: atual.formulario.produtoId === id ? { ...atual.formulario, produtoId: null, custoOrigem: null } : atual.formulario,
    }));
    setDesfazer({
      texto: `Produto “${removido.nome}” excluído.`,
      acao: () =>
        setBanco((atual) => {
          if (atual.produtos.some((item) => item.id === id)) return atual;
          const produtos = atual.produtos.slice();
          produtos.splice(Math.min(indice, produtos.length), 0, removido);
          return {
            ...atual,
            produtos,
            formulario:
              eraAtual && atual.formulario.produtoId == null ? { ...atual.formulario, produtoId: id, custoOrigem } : atual.formulario,
          };
        }),
    });
  }

  function excluirSimulacao(id: string) {
    const indice = banco.simulacoes.findIndex((item) => item.id === id);
    if (indice < 0) return;
    const removida = banco.simulacoes[indice];
    setBanco((atual) => ({ ...atual, simulacoes: atual.simulacoes.filter((item) => item.id !== id) }));
    setDesfazer({
      texto: `Simulação “${removida.nome}” excluída.`,
      acao: () =>
        setBanco((atual) => {
          if (atual.simulacoes.some((item) => item.id === id)) return atual;
          const simulacoes = atual.simulacoes.slice();
          simulacoes.splice(Math.min(indice, simulacoes.length), 0, removida);
          return { ...atual, simulacoes };
        }),
    });
  }

  // IMPORTAR_CATALOGO_ANTIGO
  async function importarCatalogoAntigo(): Promise<string> {
    const antigos = await lerCatalogoAntigo();
    const existentes = new Set(bancoRef.current.produtos.map((item) => item.id));
    const novos = antigos.filter((item) => !existentes.has(item.id));
    if (!novos.length) return antigos.length ? "Você já tem todos os produtos do catálogo antigo." : "O catálogo antigo está vazio.";
    setBanco((atual) => {
      const ids = new Set(atual.produtos.map((item) => item.id));
      return { ...atual, produtos: [...atual.produtos, ...novos.filter((item) => !ids.has(item.id))] };
    });
    return `${novos.length} produto(s) importado(s).`;
  }

  function editarProduto(produto: Produto) {
    setRascunho(rascunhoDoProduto(produto));
    setAba("custo");
    setGaleriaAberta(false);
    setMenuAberto(false);
  }

  function usarPreset(preset: PresetImposto) {
    patchForm((form) => ({
      ...form,
      impostoPresetId: preset.id,
      impostoNome: preset.nome,
      impostoCnpj: preset.cnpj,
      impostoAliquota: textoAliquota(preset.aliquota),
      impostoBase: preset.base,
    }));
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
    setBanco((atual) => {
      const restantes = excluirPreset(atual.preferencias.presetsImposto, id);
      const presets = restantes.length ? restantes : preferenciasPadrao().presetsImposto;
      return {
        ...atual,
        preferencias: { ...atual.preferencias, presetsImposto: presets },
        formulario: atual.formulario.impostoPresetId === id ? { ...atual.formulario, impostoPresetId: null } : atual.formulario,
      };
    });
    setAvisoSalvo(banco.preferencias.presetsImposto.length <= 1 ? "Mantido o imposto padrão." : "Imposto excluído da lista.");
  }

  function removerTipo(nome: string) {
    setBanco((atual) => ({
      ...atual,
      preferencias: {
        ...atual.preferencias,
        tiposImposto: excluirTipoImposto(atual.preferencias.tiposImposto, nome),
      },
    }));
    setAvisoSalvo("Tipo de imposto excluído.");
  }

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
      produto = produtoSimples(existente?.id ?? rascunho.id ?? crypto.randomUUID(), dados.nome, dados.custo);
    }
    const empresaPreenchida = Boolean(dados.tipoEmpresa.trim() && dados.aliquotaEmpresa.trim());
    const montado = empresaPreenchida
      ? presetDaEdicao(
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
    setBanco((atual) => {
      let preferencias = montado?.preferencias ?? atual.preferencias;
      preferencias = {
        ...preferencias,
        tiposImposto: incluirTipoImposto(preferencias.tiposImposto, { nome: dados.imposto.nome, aliquota }),
      };
      if (empresaPreenchida) {
        preferencias = {
          ...preferencias,
          tiposImposto: incluirTipoImposto(preferencias.tiposImposto, {
            nome: dados.tipoEmpresa,
            aliquota: parseNumero(dados.aliquotaEmpresa) ?? aliquota,
          }),
        };
      }
      for (const extra of extras) {
        if (extra.nome) preferencias = { ...preferencias, tiposImposto: incluirTipoImposto(preferencias.tiposImposto, extra) };
      }
      return {
        ...atual,
        preferencias,
        produtos: atual.produtos.some((item) => item.id === produto.id)
          ? atual.produtos.map((item) => (item.id === produto.id ? produto : item))
          : [produto, ...atual.produtos],
      };
    });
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
    setBanco((atual) => ({ ...atual, simulacoes: [simulacao, ...atual.simulacoes] }));
    setAvisoSalvo("Simulação salva.");
  }

  return (
    <div className="app">
      <main>
        <h1 className="so-leitor">Precificar — calculadora de preço para marketplaces</h1>
        {menuAberto ? null : (
          <button type="button" className="tour-abrir" onClick={abrirMenu}>
            Menu
          </button>
        )}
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
                abaPedido={aba}
                onAba={setAba}
                onEscolher={() => setGaleriaAberta(true)}
                onGuardar={galeriaAberta || guardarAberto ? undefined : abrirGuardar}
              />
            ) : (
              <Simulador
                modo={visivel}
                abaPedido={aba}
                formulario={banco.formulario}
                onChange={patchForm}
                produtoAtual={banco.produtos.find((item) => item.id === banco.formulario.produtoId) ?? null}
                produtos={banco.produtos}
                versao={versao}
                onSalvarSimulacao={salvarSimulacao}
                onAba={setAba}
                onEscolher={() => setGaleriaAberta(true)}
                onUsarProduto={(produto) => {
                  usarProduto(produto);
                }}
                onGuardar={galeriaAberta || guardarAberto ? undefined : abrirGuardar}
                tiposSalvos={banco.preferencias.tiposImposto}
                tourAlvo={tourAlvo}
              />
            )}
          </div>
        </Suspense>
        {nuvemPronta && sincronia ? (
          <p className={`sincronia sincronia-${sincronia}`} role="status" aria-live="polite">
            {sincronia === "salvo" ? "Salvo" : sincronia === "salvando" ? "Salvando…" : "Sem conexão — salvo no aparelho"}
            {sincronia === "offline" ? (
              <button type="button" className="texto" onClick={() => sincronizar(bancoRef.current)}>
                Tentar de novo
              </button>
            ) : null}
          </p>
        ) : null}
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
      <Suspense fallback={null}>
        {galeriaAberta ? (
          <Galeria
            produtos={banco.produtos}
            simulacoes={banco.simulacoes}
            produtoAtualId={banco.formulario.produtoId}
            onFechar={() => setGaleriaAberta(false)}
            onUsarProduto={(produto) => {
              usarProduto(produto);
              if (aba === "custo") setAba("ideal");
              setGaleriaAberta(false);
            }}
            onEditarProduto={editarProduto}
            onExcluirProduto={excluirProduto}
            onAbrirSimulacao={(simulacao) => {
              setBanco((atual) => ({ ...atual, formulario: formularioCompleto(structuredClone(simulacao.formulario)) }));
              setAba(simulacao.calculadora);
              setVersao((valor) => valor + 1);
              setGaleriaAberta(false);
            }}
            onDuplicarSimulacao={(simulacao) => {
              const copia: SimulacaoSalva = {
                ...structuredClone(simulacao),
                id: crypto.randomUUID(),
                nome: `Cópia de ${simulacao.nome}`,
                criadaEm: new Date().toISOString(),
              };
              setBanco((atual) => ({ ...atual, simulacoes: [copia, ...atual.simulacoes] }));
            }}
            onExcluirSimulacao={excluirSimulacao}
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
            onImportarAntigo={IMPORTAR_CATALOGO_ANTIGO ? importarCatalogoAntigo : undefined}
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
