import { useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import type { BancoLocal, Cotacao, Formulario, Produto, SimulacaoSalva } from "../domain/types";
import { parseNumero } from "../domain/money";
import { carregarNuvem, entrarComGoogle, mesclarBancos, observarSessao, sairDaConta, salvarNuvem } from "../nuvem";
import { carregarBanco, formularioCompleto, persistirBanco } from "../storage";
import { type Aba } from "./Abas";
import { Custo, previaDoRascunho, produtoDoRascunho, rascunhoDoProduto, rascunhoVazio, type RascunhoCusto } from "./Custo";
import { Galeria, GuardarProduto } from "./Galeria";
import { Simulador } from "./Simulador";
import { textoNumero } from "./resolve";

export function App() {
  const [aba, setAba] = useState<Aba>("ideal");
  const [banco, setBanco] = useState<BancoLocal>(() => carregarBanco());
  const [rascunho, setRascunho] = useState<RascunhoCusto>(() => rascunhoVazio());
  const [versao, setVersao] = useState(0);
  const [avisoSalvo, setAvisoSalvo] = useState("");
  const [galeriaAberta, setGaleriaAberta] = useState(false);
  const [guardarAberto, setGuardarAberto] = useState(false);
  const [guardarInicial, setGuardarInicial] = useState({ nome: "", custo: "", impostoNome: "", impostoAliquota: "" });
  const [usuario, setUsuario] = useState<User | null>(null);
  const [nuvemPronta, setNuvemPronta] = useState(false);
  const [erroNuvem, setErroNuvem] = useState("");
  const bancoRef = useRef(banco);
  bancoRef.current = banco;

  useEffect(() => {
    persistirBanco(banco);
  }, [banco]);

  useEffect(() => {
    return observarSessao(async (conta) => {
      setUsuario(conta);
      setNuvemPronta(false);
      if (!conta) {
        setNuvemPronta(true);
        return;
      }
      try {
        const remoto = await carregarNuvem(conta.uid);
        if (remoto) setBanco(mesclarBancos(bancoRef.current, remoto));
        else await salvarNuvem(conta.uid, bancoRef.current);
        setErroNuvem("");
      } catch {
        setErroNuvem("Não foi possível sincronizar a conta.");
      } finally {
        setNuvemPronta(true);
      }
    });
  }, []);

  useEffect(() => {
    if (!usuario || !nuvemPronta) return;
    const timer = window.setTimeout(() => {
      salvarNuvem(usuario.uid, banco).catch(() => setErroNuvem("Não foi possível salvar na conta."));
    }, 700);
    return () => window.clearTimeout(timer);
  }, [banco, usuario, nuvemPronta]);

  async function entrar() {
    setErroNuvem("");
    try {
      await entrarComGoogle();
    } catch (erro) {
      const codigo = erro && typeof erro === "object" && "code" in erro ? String(erro.code) : "";
      if (codigo === "auth/popup-closed-by-user" || codigo === "auth/cancelled-popup-request") return;
      setErroNuvem("Não foi possível entrar com Google.");
    }
  }

  function patchForm(updater: (form: Formulario) => Formulario) {
    setBanco((atual) => ({ ...atual, formulario: updater(atual.formulario) }));
  }

  function usarProduto(produto: Produto) {
    patchForm((form) => ({
      ...form,
      produtoId: produto.id,
      nomeProduto: produto.nome,
      custoOrigem: produto.custoUnitario,
      custoUnitario: textoNumero(produto.custoUnitario),
      ...(typeof produto.impostoAliquota === "number"
        ? {
            impostoNome: produto.impostoNome ?? "",
            impostoAliquota: String(produto.impostoAliquota).replace(".", ","),
          }
        : {}),
    }));
    setRascunho(rascunhoDoProduto(produto));
  }

  function salvarProduto(produto: Produto) {
    setBanco((atual) => {
      const aliquota = parseNumero(atual.formulario.impostoAliquota);
      const completo: Produto = {
        ...produto,
        impostoNome: produto.impostoNome ?? atual.formulario.impostoNome,
        impostoAliquota: produto.impostoAliquota ?? (aliquota == null ? undefined : aliquota),
      };
      return {
        ...atual,
        produtos: atual.produtos.some((item) => item.id === completo.id)
          ? atual.produtos.map((item) => (item.id === completo.id ? completo : item))
          : [completo, ...atual.produtos],
      };
    });
  }

  function produtoSimples(id: string, nome: string, custo: number, impostoNome: string, impostoAliquota: number): Produto {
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
      impostoNome,
      impostoAliquota,
      atualizadoEm: new Date().toISOString(),
    };
  }

  function abrirGuardar() {
    const previa = previaDoRascunho(rascunho);
    setGuardarInicial(
      aba === "custo"
        ? {
            nome: rascunho.nome,
            custo: previa.ok ? textoNumero(previa.unitario) : "",
            impostoNome: banco.formulario.impostoNome,
            impostoAliquota: banco.formulario.impostoAliquota,
          }
        : {
            nome: banco.formulario.nomeProduto,
            custo: banco.formulario.custoUnitario,
            impostoNome: banco.formulario.impostoNome,
            impostoAliquota: banco.formulario.impostoAliquota,
          },
    );
    setGuardarAberto(true);
  }

  function guardar(dados: { nome: string; custo: number; impostoNome: string; impostoAliquota: number }) {
    const idAtual = aba === "custo" ? rascunho.id : banco.formulario.produtoId;
    const existente = banco.produtos.find((item) => item.id === idAtual) ?? null;
    const rascunhoNomeado = { ...rascunho, nome: dados.nome };
    const calculado = aba === "custo" ? produtoDoRascunho(rascunhoNomeado) : null;
    let produto: Produto;
    if (calculado?.ok && Math.abs(calculado.produto.custoUnitario - dados.custo) < 0.001) {
      produto = { ...calculado.produto, impostoNome: dados.impostoNome, impostoAliquota: dados.impostoAliquota };
    } else if (existente && Math.abs(existente.custoUnitario - dados.custo) < 0.001) {
      produto = {
        ...existente,
        nome: dados.nome,
        impostoNome: dados.impostoNome,
        impostoAliquota: dados.impostoAliquota,
        atualizadoEm: new Date().toISOString(),
      };
    } else {
      produto = produtoSimples(existente?.id ?? rascunho.id ?? crypto.randomUUID(), dados.nome, dados.custo, dados.impostoNome, dados.impostoAliquota);
    }
    salvarProduto(produto);
    usarProduto(produto);
    setGuardarAberto(false);
    setAvisoSalvo(usuario ? "Produto guardado na conta." : "Produto guardado neste navegador.");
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
    setAvisoSalvo(usuario ? "Simulação salva na conta." : "Simulação salva neste navegador.");
  }

  return (
    <div className="app">
      <div className="conta">
        <span className="conta-nota">
          {erroNuvem || (usuario ? "Produtos e simulações acompanham esta conta." : "Sem entrar, os dados ficam só neste navegador.")}
        </span>
        {usuario ? (
          <>
            <span>{usuario.displayName || usuario.email}</span>
            <button type="button" className="secundario" onClick={() => sairDaConta()}>
              Sair
            </button>
          </>
        ) : (
          <button type="button" className="secundario" onClick={entrar}>
            Entrar com Google
          </button>
        )}
      </div>
      <main>
        {aba === "ideal" || aba === "lucro" ? (
          <Simulador
            key={aba}
            modo={aba}
            formulario={banco.formulario}
            onChange={patchForm}
            preferencias={banco.preferencias}
            versao={versao}
            onSalvarSimulacao={salvarSimulacao}
            onAba={setAba}
            onEscolher={() => setGaleriaAberta(true)}
            onGuardar={galeriaAberta || guardarAberto ? undefined : abrirGuardar}
          />
        ) : null}

        {aba === "custo" ? (
          <Custo
            rascunho={rascunho}
            onChange={setRascunho}
            onSalvar={salvarProduto}
            onUsar={(produto) => {
              salvarProduto(produto);
              usarProduto(produto);
              setAba("ideal");
            }}
            onAba={setAba}
            onEscolher={() => setGaleriaAberta(true)}
            onGuardar={galeriaAberta || guardarAberto ? undefined : abrirGuardar}
          />
        ) : null}
        {avisoSalvo ? <p className="toast">{avisoSalvo}</p> : null}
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
          onEditarProduto={(produto) => {
            setRascunho(rascunhoDoProduto(produto));
            setAba("custo");
            setGaleriaAberta(false);
          }}
          onExcluirProduto={(id) => {
            setBanco((atual) => ({
              ...atual,
              produtos: atual.produtos.filter((item) => item.id !== id),
              formulario: atual.formulario.produtoId === id ? { ...atual.formulario, produtoId: null, custoOrigem: null } : atual.formulario,
            }));
          }}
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

      {guardarAberto ? (
        <GuardarProduto inicial={guardarInicial} onFechar={() => setGuardarAberto(false)} onGuardar={guardar} />
      ) : null}
    </div>
  );
}
