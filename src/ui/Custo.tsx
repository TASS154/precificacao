import { useMemo, useState } from "react";
import { calcularCustoUnitario } from "../domain/cost";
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
  if (!rascunho.nome.trim()) return { ok: false, motivo: "Dê um nome ao produto para salvar e buscar depois." };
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
  const previa = useMemo(() => previaDoRascunho(rascunho), [rascunho]);

  function montar(): Produto | null {
    const resultado = produtoDoRascunho(rascunho);
    if (!resultado.ok) {
      setAviso(resultado.motivo);
      return null;
    }
    setAviso("");
    return resultado.produto;
  }

  return (
    <div className="simulador">
      <div className="formulario-coluna">
      <div className="formulario">
      <section className="cabeca">
        <div className="cabeca-secao">
          <h2>Custo do produto</h2>
          <button type="button" className="secundario" onClick={onEscolher}>
            Escolher
          </button>
        </div>
        <p className="intro">O preenchimento é por unidade. A perda ajusta os custos antes da embalagem.</p>
        <div data-tour="modos">
          <Abas aba={abaPedido} onChange={onAba} />
        </div>
        <Campo tour="nome-produto" label="Nome do produto" value={rascunho.nome} onChange={(nome) => onChange({ ...rascunho, nome })} inputMode="text" />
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
          <p className="nota">Materiais e aquisição entram juntos. Use os dois só se o produto tiver compra e componentes, para não contar a mesma peça duas vezes.</p>
        ) : null}
      </section>

      {rascunho.modo !== "revenda" ? (
        <Linhas
          titulo="Materiais e componentes"
          tour="materiais"
          itens={rascunho.materiais}
          onChange={(materiais) => onChange({ ...rascunho, materiais })}
        />
      ) : null}

      {rascunho.modo !== "fabricacao" ? (
        <section className="bloco" data-tour="aquisicao">
          <h3>Aquisição</h3>
          <Campo label="Valor de compra da unidade" value={rascunho.aquisicao} onChange={(aquisicaoTexto) => onChange({ ...rascunho, aquisicao: aquisicaoTexto })} />
        </section>
      ) : null}

      <Linhas titulo="Outros custos" tour="outros" itens={rascunho.outros} onChange={(outros) => onChange({ ...rascunho, outros })} vazio />

      <section className="bloco" data-tour="perda">
        <div className="dupla">
          <Campo label="Perda (%)" value={rascunho.perda} onChange={(perdaTexto) => onChange({ ...rascunho, perda: perdaTexto })} hint="De 0 até menos de 100. O padrão é zero." />
          <Campo label="Embalagem unitária" value={rascunho.embalagem} onChange={(embalagemTexto) => onChange({ ...rascunho, embalagem: embalagemTexto })} hint="Entra depois da perda." />
        </div>
      </section>

      </div>
      {onGuardar ? <GuardarFixo onGuardar={onGuardar} /> : null}
      </div>
      <div className="resultado-coluna">
      <section className="resultado" data-tour="custo-resultado">
        <p className="kicker">Custo unitário</p>
        {previa.ok ? (
          <>
            <p className="numero">{formatBRL(previa.unitario)}</p>
            <p className="apoio">
              Custos sujeitos à perda {formatBRL(previa.sujeitos)} ÷ sobra útil = {formatBRL(previa.ajustado)}, mais embalagem {formatBRL(previa.embalagem)}.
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
    </div>
  );
}

function Linhas({
  titulo,
  itens,
  onChange,
  vazio = false,
  tour,
}: {
  titulo: string;
  itens: ItemCusto[];
  onChange: (itens: ItemCusto[]) => void;
  vazio?: boolean;
  tour?: string;
}) {
  return (
    <section className="bloco" data-tour={tour}>
      <h3>{titulo}</h3>
      {itens.map((item) => (
        <div className="dupla linha-item" key={item.id}>
          <label className="campo">
            <span className="rotulo">Descrição</span>
            <input
              value={item.descricao}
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
      {!itens.length && vazio ? <p className="apoio">Nenhum custo extra. Mão de obra e serviços entram aqui, se existirem.</p> : null}
      <button type="button" className="secundario" onClick={() => onChange([...itens, { id: crypto.randomUUID(), descricao: "", valor: 0 }])}>
        Adicionar linha
      </button>
    </section>
  );
}
