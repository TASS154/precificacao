import { LIMITES } from "../../domain/limites";
import { formatPercent } from "../../domain/money";
import { CampoNumero, Check } from "../Campo";
import type { Despesa, Formulario } from "../../domain/types";

const BASES: { id: Despesa["base"]; nome: string }[] = [
  { id: "preco_efetivo", nome: "Preço efetivo" },
  { id: "preco_anuncio", nome: "Preço do anúncio" },
  { id: "custo", nome: "Custo" },
  { id: "repasse", nome: "Repasse (valor de saque)" },
];

export function Despesas({
  formulario,
  onChange,
  aberto,
  onAberto,
}: {
  formulario: Formulario;
  onChange: (updater: (form: Formulario) => Formulario) => void;
  aberto: boolean;
  onAberto: (aberto: boolean) => void;
}) {
  function definir(despesas: Despesa[]) {
    onChange((atual) => ({ ...atual, despesas }));
  }
  const cheio = formulario.despesas.length >= LIMITES.despesas;
  function adicionar(parcial: Partial<Despesa>) {
    onAberto(true);
    if (cheio) return;
    definir([
      ...formulario.despesas,
      {
        id: crypto.randomUUID(),
        nome: "Despesa",
        tipo: "percentual",
        base: "preco_efetivo",
        valor: 0,
        ativa: true,
        noRepasse: false,
        ...parcial,
      },
    ]);
  }

  return (
    <section className="bloco" data-tour="despesas">
      <details className="avancados taxas-recolhiveis" open={aberto} onToggle={(evento) => onAberto(evento.currentTarget.open)}>
        <summary>
          <span>
            <strong>Outras despesas</strong>
            <small>{formulario.despesas.length ? `${formulario.despesas.length} despesa(s)` : "Ads, afiliados e outros — fechado"}</small>
          </span>
        </summary>
        <div className="linha-acoes">
          <button
            type="button"
            className="secundario"
            disabled={cheio}
            onClick={() => adicionar({ nome: "Ads", tipo: "percentual", base: "preco_efetivo" })}
          >
            Ads
          </button>
          <button
            type="button"
            className="secundario"
            disabled={cheio}
            onClick={() => adicionar({ nome: "Afiliados", tipo: "percentual", base: "preco_efetivo" })}
          >
            Afiliados
          </button>
          <button
            type="button"
            className="secundario"
            disabled={cheio}
            onClick={() => adicionar({ nome: "Comissão da loja", tipo: "percentual", base: "repasse", valor: 10 })}
          >
            Comissão da loja
          </button>
          <button
            type="button"
            className="secundario"
            disabled={cheio}
            onClick={() => adicionar({ nome: "Antecipação", tipo: "percentual", base: "repasse", noRepasse: true })}
          >
            Antecipação
          </button>
        </div>
        {cheio ? <p className="limite-aviso">Limite de {LIMITES.despesas} despesas.</p> : null}
        {formulario.despesas.map((despesa) => (
          <div className="despesa" key={despesa.id}>
            <div className="dupla">
              <label className="campo">
                <span className="rotulo">Nome</span>
                <input
                  value={despesa.nome}
                  maxLength={LIMITES.nomeDespesa}
                  onChange={(evento) =>
                    definir(formulario.despesas.map((item) => (item.id === despesa.id ? { ...item, nome: evento.target.value } : item)))
                  }
                />
              </label>
              <CampoNumero
                label={despesa.tipo === "fixo" ? "Valor (R$)" : "Percentual"}
                value={despesa.valor}
                vazio={0}
                onChange={(valor) =>
                  definir(formulario.despesas.map((item) => (item.id === despesa.id ? { ...item, valor: valor ?? 0 } : item)))
                }
              />
            </div>
            <div className="dupla">
              <label className="campo">
                <span className="rotulo">Tipo</span>
                <select
                  value={despesa.tipo}
                  onChange={(evento) =>
                    definir(
                      formulario.despesas.map((item) =>
                        item.id === despesa.id ? { ...item, tipo: evento.target.value as Despesa["tipo"] } : item,
                      ),
                    )
                  }
                >
                  <option value="percentual">Percentual</option>
                  <option value="fixo">Valor fixo</option>
                </select>
              </label>
              <label className="campo">
                <span className="rotulo">Base</span>
                <select
                  value={despesa.base}
                  disabled={despesa.tipo === "fixo"}
                  onChange={(evento) =>
                    definir(
                      formulario.despesas.map((item) =>
                        item.id === despesa.id ? { ...item, base: evento.target.value as Despesa["base"] } : item,
                      ),
                    )
                  }
                >
                  {BASES.map((base) => (
                    <option key={base.id} value={base.id}>
                      {base.nome}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {despesa.tipo === "percentual" && despesa.base === "repasse" ? (
              <p className="apoio">
                {formatPercent(despesa.valor)} do que a plataforma repassa (preço menos comissão e taxa fixa), antes de imposto e custo.
              </p>
            ) : null}
            <div className="linha-acoes">
              <Check
                checked={despesa.noRepasse}
                onChange={(noRepasse) =>
                  definir(formulario.despesas.map((item) => (item.id === despesa.id ? { ...item, noRepasse } : item)))
                }
              >
                Descontar do repasse
              </Check>
              <button type="button" className="texto" onClick={() => definir(formulario.despesas.filter((item) => item.id !== despesa.id))}>
                Remover
              </button>
            </div>
          </div>
        ))}
      </details>
    </section>
  );
}
