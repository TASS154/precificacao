import { useEffect, useState } from "react";
import type { BancoLocal, Cotacao, Formulario, Produto, SimulacaoSalva } from "../domain/types";
import { carregarBanco, formularioCompleto, persistirBanco } from "../storage";
import { Custo, rascunhoDoProduto, rascunhoVazio, type RascunhoCusto } from "./Custo";
import { Salvos } from "./Salvos";
import { Simulador } from "./Simulador";
import { textoNumero } from "./resolve";

type Aba = "ideal" | "lucro" | "custo" | "salvos";

const ABAS: { id: Aba; nome: string }[] = [
  { id: "ideal", nome: "Preço" },
  { id: "lucro", nome: "Lucro" },
  { id: "custo", nome: "Custo" },
  { id: "salvos", nome: "Salvos" },
];

export function App() {
  const [aba, setAba] = useState<Aba>("ideal");
  const [banco, setBanco] = useState<BancoLocal>(() => carregarBanco());
  const [rascunho, setRascunho] = useState<RascunhoCusto>(() => rascunhoVazio());
  const [versao, setVersao] = useState(0);
  const [avisoSalvo, setAvisoSalvo] = useState("");

  useEffect(() => {
    persistirBanco(banco);
  }, [banco]);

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
    }));
    setAba("ideal");
  }

  function salvarProduto(produto: Produto) {
    setBanco((atual) => ({
      ...atual,
      produtos: atual.produtos.some((item) => item.id === produto.id)
        ? atual.produtos.map((item) => (item.id === produto.id ? produto : item))
        : [produto, ...atual.produtos],
    }));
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
    setAvisoSalvo("Simulação salva neste navegador.");
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="marca">
          <span className="selo-madeira" aria-hidden="true" />
          <div>
            <p className="wordmark">Precificar</p>
            <p className="subtitulo">Custos, preços e lucro</p>
          </div>
        </div>
        <nav className="nav-topo" aria-label="Seções">
          {ABAS.map((item) => (
            <button key={item.id} type="button" className={aba === item.id ? "nav ativo" : "nav"} aria-current={aba === item.id ? "page" : undefined} onClick={() => setAba(item.id)}>
              {item.nome}
            </button>
          ))}
        </nav>
      </header>

      <main>
        {aba === "ideal" || aba === "lucro" ? (
          <Simulador
            key={aba}
            modo={aba}
            formulario={banco.formulario}
            onChange={patchForm}
            produtos={banco.produtos}
            preferencias={banco.preferencias}
            versao={versao}
            onSalvarSimulacao={salvarSimulacao}
            onGuardarPadrao={() => {
              setBanco((atual) => ({
                ...atual,
                preferencias: {
                  ...atual.preferencias,
                  configs: structuredClone(atual.formulario.configs),
                  impostoNome: atual.formulario.impostoNome,
                  impostoAliquota: atual.formulario.impostoAliquota,
                },
              }));
              setAvisoSalvo("Estas taxas ficaram como padrão neste navegador.");
            }}
            onGuardarImposto={(nome) => {
              const aliquota = Number(banco.formulario.impostoAliquota.replace(/\./g, "").replace(",", "."));
              if (!Number.isFinite(aliquota)) return;
              setBanco((atual) => ({
                ...atual,
                preferencias: {
                  ...atual.preferencias,
                  presetsImposto: [
                    { id: crypto.randomUUID(), nome, aliquota },
                    ...atual.preferencias.presetsImposto.filter((item) => item.nome !== nome),
                  ],
                },
                formulario: { ...atual.formulario, impostoNome: nome },
              }));
            }}
            onAplicarAtuais={() => {
              patchForm((form) =>
                formularioCompleto({
                  ...form,
                  impostoNome: banco.preferencias.impostoNome,
                  impostoAliquota: banco.preferencias.impostoAliquota,
                  configs: structuredClone(banco.preferencias.configs),
                }),
              );
              setVersao((valor) => valor + 1);
              setAvisoSalvo("Taxas atuais aplicadas. O custo e os preços digitados foram mantidos.");
            }}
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
            }}
          />
        ) : null}

        {aba === "salvos" ? (
          <Salvos
            produtos={banco.produtos}
            simulacoes={banco.simulacoes}
            onAbrirProduto={(produto) => {
              setRascunho(rascunhoDoProduto(produto));
              setAba("custo");
            }}
            onUsarProduto={usarProduto}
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
        {avisoSalvo ? <p className="toast">{avisoSalvo}</p> : null}
      </main>

      <nav className="dock" aria-label="Seções">
        {ABAS.map((item) => (
          <button key={item.id} type="button" className={aba === item.id ? "dock-item ativo" : "dock-item"} aria-current={aba === item.id ? "page" : undefined} onClick={() => setAba(item.id)}>
            {item.nome}
          </button>
        ))}
      </nav>
    </div>
  );
}
