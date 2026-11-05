import { useEffect, useRef, useState } from "react";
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
import type { BancoLocal, Cotacao, Formulario, ModoCusto, Preferencias, PresetImposto, Produto, SimulacaoSalva, TipoImpostoSalvo } from "../domain/types";
import { parseNumero } from "../domain/money";
import { carregarNuvem, salvarNuvem } from "../nuvem";
import { carregarBanco, formularioCompleto, persistirBanco } from "../storage";
import { visitanteLocal } from "../visitante";
import { type Aba } from "./Abas";
import { Custo, previaDoRascunho, produtoDoRascunho, rascunhoDoProduto, rascunhoVazio, type RascunhoCusto } from "./Custo";
import { Galeria, GuardarProduto } from "./Galeria";
import { Menu } from "./Menu";
import { Simulador } from "./Simulador";
import { textoNumero } from "./resolve";

export function App() {
  const [aba, setAba] = useState<Aba>("ideal");
  const [banco, setBanco] = useState<BancoLocal>(() => carregarBanco());
  const [rascunho, setRascunho] = useState<RascunhoCusto>(() => rascunhoVazio());
  const [versao, setVersao] = useState(0);
  const [avisoSalvo, setAvisoSalvo] = useState("");
  const [avisoSaindo, setAvisoSaindo] = useState(false);
  const [menuAberto, setMenuAberto] = useState(() => visitanteLocal() == null);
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
  const [guardarInicial, setGuardarInicial] = useState({ nome: "", custo: "", imposto: impostoDaEdicao({ impostoPresetId: null, impostoNome: "", impostoCnpj: "", impostoAliquota: "", impostoBase: "venda" as const, valorNota: "", impostosExtras: [] }) });
  const [nuvemPronta, setNuvemPronta] = useState(false);
  const bancoRef = useRef(banco);
  bancoRef.current = banco;

  useEffect(() => {
    persistirBanco(banco);
  }, [banco]);

  useEffect(() => {
    let ativo = true;
    carregarNuvem()
      .then(async (remoto) => {
        if (!ativo) return;
        if (remoto) setBanco(remoto);
        else await salvarNuvem(bancoRef.current);
      })
      .catch(() => {
        if (ativo) setAvisoSalvo("Não foi possível atualizar os dados.");
      })
      .finally(() => {
        if (ativo) setNuvemPronta(true);
      });
    return () => {
      ativo = false;
    };
  }, []);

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
      salvarNuvem(banco).catch(() => setAvisoSalvo("Não foi possível salvar."));
    }, 700);
    return () => window.clearTimeout(timer);
  }, [banco, nuvemPronta]);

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

  function presetDaEdicao(imposto: ImpostoEdicao, preferencias: Preferencias): { preset: PresetImposto; preferencias: Preferencias } | null {
    const aliquota = parseNumero(imposto.aliquota);
    if (!imposto.nome.trim() || aliquota == null || aliquota < 0 || aliquota >= 100) return null;
    const existente = preferencias.presetsImposto.find(
      (item) => item.id === imposto.presetId || item.nome.trim().toLocaleLowerCase("pt-BR") === imposto.nome.trim().toLocaleLowerCase("pt-BR"),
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
      const gravado = presetDaEdicao(impostoDaEdicao(atual.formulario), atual.preferencias);
      const completo = gravado
        ? aplicarImpostoNoProduto(produto, {
            presetId: produto.impostoPresetId ?? gravado.preset.id,
            nome: produto.impostoNome ?? gravado.preset.nome,
            cnpj: produto.impostoCnpj ?? gravado.preset.cnpj,
            aliquota: produto.impostoAliquota ?? gravado.preset.aliquota,
            base: produto.impostoBase ?? gravado.preset.base,
            valorNota: produto.valorNota ?? parseNumero(atual.formulario.valorNota),
            extras: produto.impostosExtras ?? extrasNumericos(atual.formulario.impostosExtras, parseNumero) ?? [],
          })
        : produto;
      return {
        ...atual,
        preferencias: gravado?.preferencias ?? atual.preferencias,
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
    setBanco((atual) => ({
      ...atual,
      produtos: atual.produtos.filter((item) => item.id !== id),
      formulario:
        atual.formulario.produtoId === id
          ? { ...atual.formulario, produtoId: null, custoOrigem: null }
          : atual.formulario,
    }));
    setAvisoSalvo("Produto excluído.");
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
        formulario:
          atual.formulario.impostoPresetId === id
            ? { ...atual.formulario, impostoPresetId: null }
            : atual.formulario,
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
      ? presetDaEdicao({ ...dados.imposto, nome: dados.tipoEmpresa, aliquota: dados.aliquotaEmpresa, cnpj: dados.imposto.cnpj }, banco.preferencias)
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
    const simulacao: SimulacaoSalva = {
      id: crypto.randomUUID(),
      nome: nome.trim(),
      criadaEm: new Date().toISOString(),
      calculadora,
      marketplace: banco.formulario.marketplace,
      formulario: structuredClone(banco.formulario),
      resumo: {
        precoEfetivo: cotacao.precoEfetivo,
        precoAnuncio: cotacao.precoAnuncio,
        lucro: cotacao.lucro,
        margem: cotacao.margem,
        retorno: cotacao.retorno,
        repasse: cotacao.repasse,
      },
    };
    setBanco((atual) => ({ ...atual, simulacoes: [simulacao, ...atual.simulacoes] }));
    setAvisoSalvo("Simulação salva.");
  }

  return (
    <div className="app">
      <main>
        {menuAberto ? null : (
          <button type="button" className="tour-abrir" onClick={abrirMenu}>
            Menu
          </button>
        )}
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
              onRegistrarTipo={registrarTipo}
              tourAlvo={tourAlvo}
            />
          )}
        </div>
        {avisoSalvo ? <p className={avisoSaindo ? "toast saindo" : "toast"}>{avisoSalvo}</p> : null}
      </main>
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
          onExcluirSimulacao={(id) => setBanco((atual) => ({ ...atual, simulacoes: atual.simulacoes.filter((item) => item.id !== id) }))}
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
          onRegistrarTipo={registrarTipo}
          onGuardar={guardar}
          onSalvarLista={salvarLista}
          onExcluirPreset={removerPreset}
        />
      ) : null}
    </div>
  );
}
