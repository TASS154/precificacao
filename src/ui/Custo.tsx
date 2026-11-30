import { useEffect, useMemo, useRef, useState } from "react";
import { calcularCustoUnitario } from "../domain/cost";
import { LIMITES } from "../domain/limites";
import { formatBRL, parseNumero } from "../domain/money";
import type { ItemCusto, ModoCusto, Produto } from "../domain/types";
import { Abas, GuardarFixo, type Aba } from "./Abas";
import { Campo, CampoNumero, Opcao } from "./Campo";

export interface RascunhoCusto {
  id: string | null;
  nome: string;
  modo: ModoCusto;
  materiais: ItemCusto[];
  aquisicao: string;
  outros: ItemCusto[];
  perda: string;
  embalagem: string;
}

export function rascunhoVazio(): RascunhoCusto {
  return {
    id: null,
    nome: "",
    modo: "fabricacao",
    materiais: [{ id: crypto.randomUUID(), descricao: "", valor: 0 }],
    aquisicao: "",
    outros: [],
    perda: "0",
    embalagem: "",
  };
}

export function previaDoRascunho(rascunho: RascunhoCusto) {
  return calcularCustoUnitario({
    modo: rascunho.modo,
    materiais: rascunho.materiais,
    aquisicao: parseNumero(rascunho.aquisicao) ?? 0,
    outros: rascunho.outros,
    perda: parseNumero(rascunho.perda) ?? 0,
    embalagem: parseNumero(rascunho.embalagem) ?? 0,
  });
}

export function produtoDoRascunho(rascunho: RascunhoCusto): { ok: true; produto: Produto } | { ok: false; motivo: string } {
  if (!rascunho.nome.trim()) return { ok: false, motivo: "Dê um nome ao produto." };
  const previa = previaDoRascunho(rascunho);
  if (!previa.ok) return { ok: false, motivo: previa.motivo ?? "Não foi possível calcular o custo." };
  return {
    ok: true,
    produto: {
      id: rascunho.id ?? crypto.randomUUID(),
      nome: rascunho.nome.trim(),
      modo: rascunho.modo,
      materiais: rascunho.materiais.filter((item) => item.descricao.trim() || item.valor > 0),
      aquisicao: parseNumero(rascunho.aquisicao) ?? 0,
      outros: rascunho.outros.filter((item) => item.descricao.trim() || item.valor > 0),
      perda: parseNumero(rascunho.perda) ?? 0,
      embalagem: parseNumero(rascunho.embalagem) ?? 0,
      custoUnitario: previa.unitario,
      atualizadoEm: new Date().toISOString(),
    },
  };
}

export function rascunhoDoProduto(produto: Produto): RascunhoCusto {
  return {
    id: produto.id,
    nome: produto.nome,
    modo: produto.modo,
    materiais: produto.materiais.length ? produto.materiais : [{ id: crypto.randomUUID(), descricao: "", valor: 0 }],
    aquisicao: produto.aquisicao ? produto.aquisicao.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "",
    outros: produto.outros,
    perda: String(produto.perda).replace(".", ","),
    embalagem: produto.embalagem ? produto.embalagem.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "",
  };
}

export function Custo({
  rascunho,
  onChange,
  onSalvar,
  onUsar,
  abaPedido,
  onAba,
  onEscolher,
  onGuardar,
}: {
  rascunho: RascunhoCusto;
  onChange: (rascunho: RascunhoCusto) => void;
  onSalvar: (produto: Produto) => void;
  onUsar: (produto: Produto) => void;
  abaPedido: Aba;
  onAba: (aba: Aba) => void;
  onEscolher: () => void;
  onGuardar?: () => void;
}) {
  const [aviso, setAviso] = useState("");
  const [folhaAberta, setFolhaAberta] = useState(false);
  const [alturaFolha, setAlturaFolha] = useState(42);
  const [calculado, setCalculado] = useState(false);
  const arrasto = useRef<{ y: number; altura: number } | null>(null);
  const previa = useMemo(() => previaDoRascunho(rascunho), [rascunho]);
  const estreito = useMediaEstreito();

  function montar(): Produto | null {
    const resultado = produtoDoRascunho(rascunho);
    if (!resultado.ok) {
      setAviso(resultado.motivo);
      return null;
    }
    setAviso("");
    return resultado.produto;
  }

  function calcularCusto() {
    if (!previa.ok) {
      setAviso(previa.motivo ?? "Não foi possível calcular o custo.");
      return;
    }
    setAviso("");
    setCalculado(true);
    setFolhaAberta(true);
    setAlturaFolha(42);
  }

  return (
    <div className="simulador">
      <div className="formulario-coluna">
      <div className="formulario">
      <section className="cabeca">
        <div className="cabeca-secao">
          <h2>Custo do produto</h2>
          <button type="button" className="secundario" onClick={onEscolher}>
            Produtos salvos
          </button>
        </div>
        <div data-tour="modos">
          <Abas aba={abaPedido} onChange={onAba} />
        </div>
        <Campo tour="nome-produto" label="Nome do produto" value={rascunho.nome} onChange={(nome) => onChange({ ...rascunho, nome })} inputMode="text" maxLength={LIMITES.nomeProduto} />
        <div className="opcoes" role="group" aria-label="Composição do custo" data-tour="composicao">
          <Opcao ativo={rascunho.modo === "fabricacao"} onClick={() => onChange({ ...rascunho, modo: "fabricacao" })}>
            Fabricação
          </Opcao>
          <Opcao ativo={rascunho.modo === "revenda"} onClick={() => onChange({ ...rascunho, modo: "revenda" })}>
            Revenda
          </Opcao>
          <Opcao ativo={rascunho.modo === "ambos"} onClick={() => onChange({ ...rascunho, modo: "ambos" })}>
            Os dois
          </Opcao>
        </div>
        {rascunho.modo === "ambos" ? (
          <p className="nota">Não conte a mesma peça nos dois.</p>
        ) : null}
      </section>

      {rascunho.modo !== "revenda" ? (
        <Linhas
          titulo="Materiais e componentes"
          tour="materiais"
          itens={rascunho.materiais}
          maximo={LIMITES.materiais}
          onChange={(materiais) => onChange({ ...rascunho, materiais })}
        />
      ) : null}

      {rascunho.modo !== "fabricacao" ? (
        <section className="bloco" data-tour="aquisicao">
          <h3>Aquisição</h3>
          <Campo label="Valor de compra da unidade" value={rascunho.aquisicao} onChange={(aquisicaoTexto) => onChange({ ...rascunho, aquisicao: aquisicaoTexto })} />
        </section>
      ) : null}

      <Linhas titulo="Outros custos" tour="outros" itens={rascunho.outros} maximo={LIMITES.outros} onChange={(outros) => onChange({ ...rascunho, outros })} vazio />

      <section className="bloco" data-tour="perda">
        <div className="dupla">
          <Campo label="Perda (%)" value={rascunho.perda} onChange={(perdaTexto) => onChange({ ...rascunho, perda: perdaTexto })} />
          <Campo label="Embalagem unitária" value={rascunho.embalagem} onChange={(embalagemTexto) => onChange({ ...rascunho, embalagem: embalagemTexto })} />
        </div>
      </section>

        {!estreito ? (
          <button type="button" className="primario" data-tour="calcular" onClick={calcularCusto}>
            Calcular custo
          </button>
        ) : null}
        {aviso && !folhaAberta ? <p className="nota">{aviso}</p> : null}
      </div>
      {onGuardar ? <GuardarFixo onGuardar={onGuardar} /> : null}
      </div>

      {estreito ? (
        <div className="bolhas-resultado" style={folhaAberta ? { bottom: `calc(${alturaFolha}dvh + 10px)` } : undefined}>
          {calculado && previa.ok ? (
            <button type="button" className="bolha-metrica principal" onClick={() => setFolhaAberta(true)}>
              <span>Custo unitário</span>
              <strong>{formatBRL(previa.unitario)}</strong>
            </button>
          ) : null}
          <button type="button" className="bolha-metrica acao" data-tour="calcular" onClick={calcularCusto}>
            <span>Calcular</span>
            <strong>Custo</strong>
          </button>
        </div>
      ) : null}

      {!estreito || folhaAberta ? (
        <div
          className={["resultado-coluna", estreito ? "folha aberta" : ""].filter(Boolean).join(" ")}
          style={estreito ? { height: `${alturaFolha}dvh` } : undefined}
          data-tour="custo-resultado"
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
                setAlturaFolha(Math.min(88, Math.max(18, arrasto.current.altura + (delta / window.innerHeight) * 100)));
              }}
              onPointerUp={(evento) => {
                if (!arrasto.current) return;
                const delta = arrasto.current.y - evento.clientY;
                const proxima = Math.min(88, Math.max(18, arrasto.current.altura + (delta / window.innerHeight) * 100));
                arrasto.current = null;
                if (proxima < 26) setFolhaAberta(false);
                else setAlturaFolha(proxima);
              }}
            >
              <span />
            </div>
          ) : null}
          <section className="resultado">
            <p className="kicker">Custo unitário</p>
            {previa.ok ? (
              <>
                <p className="numero">{formatBRL(previa.unitario)}</p>
                <p className="apoio">
                  Com perda {formatBRL(previa.ajustado)}. Embalagem {formatBRL(previa.embalagem)}.
                </p>
              </>
            ) : (
              <p className="nota">{previa.motivo}</p>
            )}
            {aviso ? <p className="nota">{aviso}</p> : null}
            <div className="linha-acoes">
              <button
                type="button"
                className="primario"
                onClick={() => {
                  const produto = montar();
                  if (produto) {
                    onChange({ ...rascunho, id: produto.id });
                    onSalvar(produto);
                    setAviso("Produto salvo.");
                  }
                }}
              >
                Salvar produto
              </button>
              <button
                type="button"
                className="secundario"
                onClick={() => {
                  const produto = montar();
                  if (produto) {
                    onChange({ ...rascunho, id: produto.id });
                    onSalvar(produto);
                    onUsar(produto);
                  }
                }}
              >
                Usar nas calculadoras
              </button>
            </div>
          </section>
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

function Linhas({
  titulo,
  itens,
  onChange,
  vazio = false,
  tour,
  maximo,
}: {
  titulo: string;
  itens: ItemCusto[];
  onChange: (itens: ItemCusto[]) => void;
  vazio?: boolean;
  tour?: string;
  maximo: number;
}) {
  const cheio = itens.length >= maximo;
  return (
    <section className="bloco" data-tour={tour}>
      <h3>{titulo}</h3>
      {itens.map((item) => (
        <div className="dupla linha-item" key={item.id}>
          <label className="campo">
            <span className="rotulo">Descrição</span>
            <input
              value={item.descricao}
              maxLength={LIMITES.descricaoCusto}
              onChange={(evento) => onChange(itens.map((atual) => (atual.id === item.id ? { ...atual, descricao: evento.target.value } : atual)))}
            />
          </label>
          <CampoNumero
            label="Valor por unidade"
            value={item.valor}
            vazio={0}
            onChange={(valor) => onChange(itens.map((atual) => (atual.id === item.id ? { ...atual, valor: valor ?? 0 } : atual)))}
          />
          <button type="button" className="texto" onClick={() => onChange(itens.filter((atual) => atual.id !== item.id))}>
            Remover
          </button>
        </div>
      ))}
      {!itens.length && vazio ? <p className="apoio">Nenhum custo extra.</p> : null}
      <button
        type="button"
        className="secundario"
        disabled={cheio}
        onClick={() => {
          if (!cheio) onChange([...itens, { id: crypto.randomUUID(), descricao: "", valor: 0 }]);
        }}
      >
        Adicionar linha
      </button>
      {cheio ? <p className="limite-aviso">Limite de {maximo} linhas.</p> : null}
    </section>
  );
}
