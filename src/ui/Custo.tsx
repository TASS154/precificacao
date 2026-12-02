import { useMemo, useState } from "react";
import { LIMITES } from "../domain/limites";
import { formatBRL } from "../domain/money";
import { textoUnidade, valorDaLinha } from "../domain/materiais";
import type { ItemCusto, Material, Produto } from "../domain/types";
import { Campo, CampoNumero, Opcao } from "./Campo";
import {
  kitVazio,
  rascunhoVazio,
  previaDoRascunho,
  previaDosKits,
  produtoDoRascunho,
  type RascunhoCusto,
  type RascunhoKit,
} from "./rascunho";
import { FolhaResultado } from "./FolhaResultado";
import { useEstreito } from "./useEstreito";

export function Custo({
  rascunho,
  onChange,
  onSalvar,
  onUsar,
  materiaisLista = [],
}: {
  materiaisLista?: Material[];
  rascunho: RascunhoCusto;
  onChange: (rascunho: RascunhoCusto) => void;
  onSalvar: (produto: Produto) => void;
  onUsar: (produto: Produto) => void;
}) {
  const [aviso, setAviso] = useState("");
  const [folhaAberta, setFolhaAberta] = useState(false);
  const [calculado, setCalculado] = useState(false);
  const previa = useMemo(() => previaDoRascunho(rascunho), [rascunho]);
  const kitsCalculados = useMemo(() => previaDosKits(rascunho).flatMap((kit) => (kit.ok ? [kit] : [])), [rascunho]);
  const estreito = useEstreito();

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
  }

  return (
    <div className="simulador">
      <div className="formulario-coluna">
        <div className="formulario">
          <section className="cabeca">
            <div className="cabeca-secao">
              <h2>{rascunho.id ? "Editar custo" : "Custo do produto"}</h2>
              {rascunho.id || rascunho.nome ? (
                <button
                  type="button"
                  className="texto"
                  onClick={() => {
                    setCalculado(false);
                    setFolhaAberta(false);
                    setAviso("");
                    onChange(rascunhoVazio());
                  }}
                >
                  Novo produto
                </button>
              ) : null}
            </div>
            <p className="intro">Monte o custo de uma unidade e, se vender em kit, de cada kit.</p>
          </section>
          <section className="bloco">
            <Campo
              tour="nome-produto"
              label="Nome do produto"
              value={rascunho.nome}
              onChange={(nome) => onChange({ ...rascunho, nome })}
              inputMode="text"
              maxLength={LIMITES.nomeProduto}
            />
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
            {rascunho.modo === "ambos" ? <p className="nota">Não conte a mesma peça nos dois.</p> : null}
          </section>

          {rascunho.modo !== "revenda" ? (
            <Linhas
              titulo="Materiais e componentes"
              tour="materiais"
              lista={materiaisLista}
              itens={rascunho.materiais}
              maximo={LIMITES.materiais}
              onChange={(materiais) => onChange({ ...rascunho, materiais })}
            />
          ) : null}

          {rascunho.modo !== "fabricacao" ? (
            <section className="bloco" data-tour="aquisicao">
              <h3>Aquisição</h3>
              <Campo
                label="Valor de compra da unidade"
                value={rascunho.aquisicao}
                onChange={(aquisicaoTexto) => onChange({ ...rascunho, aquisicao: aquisicaoTexto })}
              />
            </section>
          ) : null}

          <Linhas
            titulo="Outros custos"
            tour="outros"
            itens={rascunho.outros}
            maximo={LIMITES.outros}
            onChange={(outros) => onChange({ ...rascunho, outros })}
            vazio
          />

          <section className="bloco" data-tour="perda">
            <div className="dupla">
              <Campo label="Perda (%)" value={rascunho.perda} onChange={(perdaTexto) => onChange({ ...rascunho, perda: perdaTexto })} />
              <Campo
                label="Embalagem unitária"
                value={rascunho.embalagem}
                onChange={(embalagemTexto) => onChange({ ...rascunho, embalagem: embalagemTexto })}
              />
            </div>
          </section>

          <Kits kits={rascunho.kits} previas={previaDosKits(rascunho)} onChange={(kits) => onChange({ ...rascunho, kits })} />

          {!estreito ? (
            <button type="button" className="primario" data-tour="calcular" onClick={calcularCusto}>
              Calcular custo
            </button>
          ) : null}
          {aviso && !folhaAberta ? <p className="nota">{aviso}</p> : null}
        </div>
      </div>

      <FolhaResultado
        estreito={estreito}
        aberta={folhaAberta}
        onAberta={setFolhaAberta}
        alturaPadrao={42}
        principal={calculado && previa.ok ? { rotulo: "Custo unitário", valor: formatBRL(previa.unitario) } : null}
        acao="Custo"
        onCalcular={calcularCusto}
        tour="custo-resultado"
      >
        <section className="resultado">
          <p className="kicker">Custo unitário</p>
          {previa.ok ? (
            <>
              <p className="numero">{formatBRL(previa.unitario)}</p>
              <p className="apoio">
                Com perda {formatBRL(previa.ajustado)}. Embalagem {formatBRL(previa.embalagem)}.
              </p>
              {kitsCalculados.length ? (
                <ul className="deducoes">
                  {kitsCalculados.map((kit) => (
                    <li key={kit.quantidade}>
                      <span>
                        Kit com {kit.quantidade}
                        <small>
                          {kit.quantidade} × {formatBRL(kit.unitario)} + embalagem {formatBRL(kit.embalagem)}
                        </small>
                      </span>
                      <strong>{formatBRL(kit.total)}</strong>
                    </li>
                  ))}
                </ul>
              ) : null}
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
      </FolhaResultado>
    </div>
  );
}

function Linhas({
  titulo,
  itens,
  onChange,
  vazio = false,
  tour,
  maximo,
  lista = [],
}: {
  lista?: Material[];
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
      {itens.map((item) => {
        const material = item.materialId ? lista.find((atual) => atual.id === item.materialId) : undefined;
        const mudar = (parcial: Partial<ItemCusto>) =>
          onChange(itens.map((atual) => (atual.id === item.id ? { ...atual, ...parcial } : atual)));
        function escolherMaterial(id: string) {
          const escolhido = lista.find((atual) => atual.id === id);
          if (!escolhido) {
            // Volta a ser uma linha digitada, com o último valor.
            onChange(
              itens.map((atual) => (atual.id === item.id ? { id: atual.id, descricao: atual.descricao, valor: atual.valor } : atual)),
            );
            return;
          }
          const quantidade = item.quantidade ?? 1;
          mudar({
            materialId: escolhido.id,
            quantidade,
            descricao: item.descricao.trim() ? item.descricao : escolhido.nome,
            valor: valorDaLinha(escolhido.preco, quantidade),
          });
        }
        return (
          <div className="linha-bloco" key={item.id}>
            {lista.length ? (
              <label className="campo">
                <span className="rotulo">Material da lista</span>
                <select value={material ? material.id : ""} onChange={(evento) => escolherMaterial(evento.target.value)}>
                  <option value="">Digitar o valor</option>
                  {lista.map((atual) => (
                    <option key={atual.id} value={atual.id}>
                      {atual.nome} · {formatBRL(atual.preco)}/{textoUnidade(atual)}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <div className="dupla linha-item">
              <label className="campo">
                <span className="rotulo">Descrição</span>
                <input
                  value={item.descricao}
                  maxLength={LIMITES.descricaoCusto}
                  onChange={(evento) => mudar({ descricao: evento.target.value })}
                />
              </label>
              {material ? (
                <CampoNumero
                  label={`Quantidade (${textoUnidade(material)})`}
                  value={item.quantidade ?? 1}
                  vazio={0}
                  casas={3}
                  hint={`= ${formatBRL(item.valor)} por unidade do produto`}
                  onChange={(quantidade) => mudar({ quantidade: quantidade ?? 0, valor: valorDaLinha(material.preco, quantidade ?? 0) })}
                />
              ) : (
                <CampoNumero label="Valor por unidade" value={item.valor} vazio={0} onChange={(valor) => mudar({ valor: valor ?? 0 })} />
              )}
              <button type="button" className="texto" onClick={() => onChange(itens.filter((atual) => atual.id !== item.id))}>
                Remover
              </button>
            </div>
          </div>
        );
      })}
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

function Kits({
  kits,
  previas,
  onChange,
}: {
  kits: RascunhoKit[];
  previas: ReturnType<typeof previaDosKits>;
  onChange: (kits: RascunhoKit[]) => void;
}) {
  const cheio = kits.length >= LIMITES.kits;
  const usadas = new Set(kits.map((kit) => kit.quantidade.trim()));
  function mudar(id: string, parcial: Partial<RascunhoKit>) {
    onChange(kits.map((kit) => (kit.id === id ? { ...kit, ...parcial } : kit)));
  }
  return (
    <section className="bloco" data-tour="kits">
      <div className="cabeca-secao">
        <h3>Kits</h3>
        <small>Opcional</small>
      </div>
      <p className="apoio">
        Cada kit usa o custo da unidade sem a embalagem unitária: entra a embalagem do kit inteiro. A perda do kit costuma ser 0.
      </p>
      {kits.map((kit, indice) => {
        const previa = previas[indice];
        return (
          <div className="kit-linha" key={kit.id}>
            <div className="trio">
              <Campo
                label="Unidades no kit"
                value={kit.quantidade}
                inputMode="numeric"
                maxLength={4}
                onChange={(quantidade) => mudar(kit.id, { quantidade: quantidade.replace(/\D/g, "") })}
              />
              <Campo label="Embalagem do kit" value={kit.embalagem} onChange={(embalagem) => mudar(kit.id, { embalagem })} />
              <Campo label="Perda (%)" value={kit.perda} onChange={(perda) => mudar(kit.id, { perda })} />
            </div>
            <div className="kit-rodape">
              <span className={previa?.ok ? "kit-total" : "kit-total vazio"}>
                {previa?.ok ? `Custo do kit ${formatBRL(previa.total)}` : kit.quantidade.trim() ? previa?.motivo : "Informe as unidades"}
              </span>
              <button type="button" className="texto" onClick={() => onChange(kits.filter((atual) => atual.id !== kit.id))}>
                Remover
              </button>
            </div>
          </div>
        );
      })}
      <div className="chips">
        {["3", "5", "10"]
          .filter((quantidade) => !usadas.has(quantidade))
          .map((quantidade) => (
            <button
              key={quantidade}
              type="button"
              className="chip"
              disabled={cheio}
              onClick={() => onChange([...kits, kitVazio(quantidade)])}
            >
              + Kit {quantidade}
            </button>
          ))}
        <button type="button" className="chip" disabled={cheio} onClick={() => onChange([...kits, kitVazio()])}>
          + Outro
        </button>
      </div>
      {cheio ? <p className="limite-aviso">Limite de {LIMITES.kits} kits.</p> : null}
    </section>
  );
}
