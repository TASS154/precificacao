import { useState } from "react";
import { LIMITES } from "../../domain/limites";
import { formatBRL, parseNumero } from "../../domain/money";
import { textoUnidade } from "../../domain/materiais";
import type { Material } from "../../domain/types";
import { Campo } from "../Campo";

const UNIDADES = ["un", "m", "cm", "kg", "g", "folha", "L"];

interface Edicao {
  id: string | null;
  nome: string;
  unidade: string;
  preco: string;
}

const VAZIA: Edicao = { id: null, nome: "", unidade: "un", preco: "" };

function textoPreco(valor: number): string {
  return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
}

/** Lista de materiais: o preço mora aqui e os produtos que o usam acompanham. */
export function Materiais({
  materiais,
  usos,
  onSalvar,
  onExcluir,
}: {
  materiais: Material[];
  usos: Record<string, number>;
  onSalvar: (material: Material) => void;
  onExcluir: (id: string) => void;
}) {
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const cheio = materiais.length >= LIMITES.materiaisLista;
  const preco = edicao ? parseNumero(edicao.preco) : null;
  const valido = !!edicao && edicao.nome.trim() !== "" && preco != null && preco >= 0;

  function salvar() {
    if (!edicao || !valido || preco == null) return;
    onSalvar({ id: edicao.id ?? crypto.randomUUID(), nome: edicao.nome.trim(), unidade: edicao.unidade.trim() || "un", preco });
    setEdicao(null);
  }

  return (
    <div className="menu-conteudo">
      <p className="apoio">
        Cadastre cada material uma vez, com o preço de uma unidade. Nos produtos, escolha o material e a quantidade usada: quando o preço
        mudar aqui, o custo dos produtos é recalculado.
      </p>

      {materiais.length ? (
        <ul className="menu-registros">
          {materiais.map((material) => (
            <li key={material.id} className="menu-bolha">
              <div className="menu-bolha-topo">
                <div className="menu-bolha-abrir">
                  <strong>{material.nome}</strong>
                  <span>
                    {formatBRL(material.preco)} por {textoUnidade(material)}
                    {usos[material.id] ? ` · em ${usos[material.id]} produto(s)` : ""}
                  </span>
                </div>
                <div className="menu-registro-acoes">
                  <button
                    type="button"
                    className="texto"
                    onClick={() =>
                      setEdicao({ id: material.id, nome: material.nome, unidade: material.unidade, preco: textoPreco(material.preco) })
                    }
                  >
                    Editar
                  </button>
                  {confirmar === material.id ? (
                    <button
                      type="button"
                      className="texto perigo"
                      onClick={() => {
                        onExcluir(material.id);
                        setConfirmar(null);
                      }}
                    >
                      Confirmar
                    </button>
                  ) : (
                    <button type="button" className="texto" onClick={() => setConfirmar(material.id)}>
                      Excluir
                    </button>
                  )}
                </div>
              </div>
              {confirmar === material.id && usos[material.id] ? (
                <p className="apoio">As linhas dos produtos ficam com o último valor, sem ligação com a lista.</p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="nota">Nenhum material cadastrado ainda.</p>
      )}

      {edicao ? (
        <section className="bloco material-form">
          <h3>{edicao.id ? "Editar material" : "Novo material"}</h3>
          <Campo
            label="Nome"
            inputMode="text"
            maxLength={LIMITES.nomeMaterial}
            value={edicao.nome}
            onChange={(nome) => setEdicao({ ...edicao, nome })}
          />
          <div className="dupla">
            <Campo
              label="Preço de 1 unidade (R$)"
              value={edicao.preco}
              maxLength={LIMITES.valorCurto}
              onChange={(valor) => setEdicao({ ...edicao, preco: valor })}
              hint="Aceita até 4 casas, ex.: 0,0356 por grama."
            />
            <Campo
              label="Unidade"
              inputMode="text"
              maxLength={LIMITES.unidadeMaterial}
              value={edicao.unidade}
              onChange={(unidade) => setEdicao({ ...edicao, unidade })}
            />
          </div>
          <div className="chips">
            {UNIDADES.map((unidade) => (
              <button
                key={unidade}
                type="button"
                className={edicao.unidade === unidade ? "chip ativo" : "chip"}
                onClick={() => setEdicao({ ...edicao, unidade })}
              >
                {unidade}
              </button>
            ))}
          </div>
          <div className="linha-acoes">
            <button type="button" className="secundario" onClick={() => setEdicao(null)}>
              Cancelar
            </button>
            <button type="button" className="primario" disabled={!valido} onClick={salvar}>
              Salvar material
            </button>
          </div>
        </section>
      ) : (
        <button type="button" className="secundario" disabled={cheio} onClick={() => setEdicao(VAZIA)}>
          Novo material
        </button>
      )}
      {cheio ? <p className="limite-aviso">Limite de {LIMITES.materiaisLista} materiais.</p> : null}
    </div>
  );
}
