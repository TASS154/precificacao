import { useEffect, useState } from "react";
import { formatBRL, formatPercent, parseNumero } from "../domain/money";
import { TIPOS_IMPOSTO, mascaraCnpj, textoAliquota } from "../domain/imposto";
import type { ModoCusto, PresetImposto, Produto, TipoImpostoSalvo } from "../domain/types";
import type { Aba } from "./Abas";
import { Campo } from "./Campo";
import { Tutorial } from "./Tutorial";
import { useDialogo } from "./useDialogo";

type Vista = "inicio" | "tour" | "docs" | "produtos" | "impostos";

export function Menu({
  aberto,
  produtos,
  presets,
  tiposSalvos,
  modo,
  custoModo,
  guardarParte,
  onModo,
  onCustoCompleto,
  onGuardar,
  onDestacar,
  onFechar,
  onAbrirProdutos,
  onUsarProduto,
  onEditarProduto,
  onExcluirProduto,
  onUsarPreset,
  onEditarPreset,
  onExcluirPreset,
  onAtualizarTipo,
  onExcluirTipo,
  onImportarAntigo,
}: {
  aberto: boolean;
  produtos: Produto[];
  presets: PresetImposto[];
  tiposSalvos: TipoImpostoSalvo[];
  modo: Aba;
  custoModo: ModoCusto;
  guardarParte: "item" | "item-imposto" | "empresa" | null;
  onModo: (aba: Aba) => void;
  onCustoCompleto: () => void;
  onGuardar: (parte: "item" | "item-imposto" | "empresa" | null) => void;
  onDestacar: (alvo: string | null) => void;
  onFechar: () => void;
  onAbrirProdutos: () => void;
  onUsarProduto: (produto: Produto) => void;
  onEditarProduto: (produto: Produto) => void;
  onExcluirProduto: (id: string) => void;
  onUsarPreset: (preset: PresetImposto) => void;
  onEditarPreset: (preset: PresetImposto) => void;
  onExcluirPreset: (id: string) => void;
  onAtualizarTipo: (tipo: TipoImpostoSalvo) => void;
  onExcluirTipo: (nome: string) => void;
  /** IMPORTAR_CATALOGO_ANTIGO: some do menu quando não é passado. */
  onImportarAntigo?: () => Promise<string>;
}) {
  const [importando, setImportando] = useState(false);
  const [resultadoImportacao, setResultadoImportacao] = useState("");
  const [vista, setVista] = useState<Vista>("inicio");
  // O tour substitui o painel do menu: o diálogo do menu só vale fora dele.
  const dialogo = useDialogo<HTMLDivElement>(onFechar, aberto && vista !== "tour");
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [editandoTipo, setEditandoTipo] = useState<string | null>(null);
  const [aliquotaTipo, setAliquotaTipo] = useState("");

  useEffect(() => {
    if (aberto) {
      setVista("inicio");
      setConfirmar(null);
      setEditandoTipo(null);
    }
  }, [aberto]);

  if (!aberto) return null;

  if (vista === "tour") {
    return (
      <Tutorial
        modo={modo}
        custoModo={custoModo}
        guardarParte={guardarParte}
        onModo={onModo}
        onCustoCompleto={onCustoCompleto}
        onGuardar={onGuardar}
        onDestacar={onDestacar}
        onFechar={onFechar}
      />
    );
  }

  return (
    <div className="cortina" onClick={onFechar}>
      <div
        ref={dialogo}
        tabIndex={-1}
        className="painel-modal menu-painel"
        onClick={(evento) => evento.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="menu-titulo"
      >
        <div className="modal-topo">
          <h2 id="menu-titulo">{tituloVista(vista)}</h2>
          <button type="button" className="texto" onClick={onFechar}>
            Fechar
          </button>
        </div>

        {vista === "inicio" ? (
          <div className="menu-lista">
            <button type="button" className="menu-item" onClick={() => setVista("tour")}>
              <strong>Tour guiado</strong>
              <span>Percorre os campos da calculadora com destaque.</span>
            </button>
            <button type="button" className="menu-item" onClick={() => setVista("produtos")}>
              <strong>Itens salvos</strong>
              <span>{produtos.length ? `${produtos.length} produto(s)` : "Nenhum produto guardado ainda"}</span>
            </button>
            <button type="button" className="menu-item" onClick={() => setVista("impostos")}>
              <strong>Impostos salvos</strong>
              <span>
                {presets.length || tiposSalvos.length
                  ? `${presets.length} empresa(s) · ${tiposSalvos.length} tipo(s) próprio(s)`
                  : "Nenhum imposto na lista"}
              </span>
            </button>
            <button type="button" className="menu-item" onClick={() => setVista("docs")}>
              <strong>Como funciona</strong>
              <span>Documentação completa da calculadora.</span>
            </button>
          </div>
        ) : null}

        {vista === "produtos" ? (
          <div className="menu-conteudo">
            <button type="button" className="secundario" onClick={() => setVista("inicio")}>
              Voltar
            </button>
            {produtos.length ? (
              <ul className="menu-registros">
                {produtos.map((produto) => (
                  <li key={produto.id} className="menu-bolha">
                    <div className="menu-bolha-topo">
                      <button
                        type="button"
                        className="menu-bolha-abrir"
                        onClick={() => {
                          onUsarProduto(produto);
                          onFechar();
                        }}
                      >
                        <strong>{produto.nome}</strong>
                        <span>
                          {formatBRL(produto.custoUnitario)}
                          {produto.impostoNome ? ` · ${produto.impostoNome}` : ""}
                        </span>
                      </button>
                      <div className="menu-registro-acoes">
                        <button
                          type="button"
                          className="texto"
                          onClick={() => {
                            onEditarProduto(produto);
                            onFechar();
                          }}
                        >
                          Editar
                        </button>
                        {confirmar === `produto:${produto.id}` ? (
                          <button
                            type="button"
                            className="texto perigo"
                            onClick={() => {
                              onExcluirProduto(produto.id);
                              setConfirmar(null);
                            }}
                          >
                            Confirmar
                          </button>
                        ) : (
                          <button type="button" className="texto" onClick={() => setConfirmar(`produto:${produto.id}`)}>
                            Excluir
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="nota">Use o + para guardar um item.</p>
            )}
            <button
              type="button"
              className="secundario"
              onClick={() => {
                onAbrirProdutos();
                onFechar();
              }}
            >
              Abrir lista completa
            </button>
            {onImportarAntigo ? (
              <div className="menu-importar">
                <button
                  type="button"
                  className="secundario"
                  disabled={importando}
                  onClick={async () => {
                    setImportando(true);
                    setResultadoImportacao("");
                    try {
                      setResultadoImportacao(await onImportarAntigo());
                    } catch {
                      setResultadoImportacao("Não foi possível ler o catálogo antigo. Tente de novo.");
                    } finally {
                      setImportando(false);
                    }
                  }}
                >
                  {importando ? "Importando…" : "Importar catálogo antigo"}
                </button>
                <p className="nota">
                  Traz para a sua conta os produtos da lista que era compartilhada por todos. Produtos com o mesmo identificador que você já
                  tem não são substituídos.
                </p>
                {resultadoImportacao ? (
                  <p className="apoio" role="status">
                    {resultadoImportacao}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {vista === "impostos" ? (
          <div className="menu-conteudo">
            <button type="button" className="secundario" onClick={() => setVista("inicio")}>
              Voltar
            </button>
            <h3>Empresas salvas</h3>
            {presets.length ? (
              <ul className="menu-registros">
                {presets.map((preset) => (
                  <li key={preset.id} className="menu-bolha">
                    <div className="menu-bolha-topo">
                      <button
                        type="button"
                        className="menu-bolha-abrir"
                        onClick={() => {
                          onUsarPreset(preset);
                          onFechar();
                        }}
                      >
                        <strong>
                          {preset.nome} · {formatPercent(preset.aliquota)}
                        </strong>
                        <span>
                          Base {preset.base === "nota" ? "da nota" : "da venda"}
                          {preset.cnpj ? ` · CNPJ ${mascaraCnpj(preset.cnpj)}` : ""}
                        </span>
                      </button>
                      <div className="menu-registro-acoes">
                        <button
                          type="button"
                          className="texto"
                          onClick={() => {
                            onEditarPreset(preset);
                            onFechar();
                          }}
                        >
                          Editar
                        </button>
                        {confirmar === `preset:${preset.id}` ? (
                          <button
                            type="button"
                            className="texto perigo"
                            onClick={() => {
                              onExcluirPreset(preset.id);
                              setConfirmar(null);
                            }}
                          >
                            Confirmar
                          </button>
                        ) : (
                          <button type="button" className="texto" onClick={() => setConfirmar(`preset:${preset.id}`)}>
                            Excluir
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="nota">Salve um imposto da empresa no + para reutilizar.</p>
            )}

            <h3>Tipos que você criou</h3>
            {tiposSalvos.length ? (
              <ul className="menu-registros">
                {tiposSalvos.map((tipo) => (
                  <li key={tipo.nome} className="menu-bolha">
                    {editandoTipo === tipo.nome ? (
                      <>
                        <div className="menu-bolha-topo">
                          <strong>{tipo.nome}</strong>
                          <div className="menu-registro-acoes">
                            <button
                              type="button"
                              className="texto"
                              onClick={() => {
                                const aliquota = parseNumero(aliquotaTipo);
                                if (aliquota == null || aliquota < 0 || aliquota >= 100) return;
                                onAtualizarTipo({ nome: tipo.nome, aliquota });
                                setEditandoTipo(null);
                              }}
                            >
                              Salvar
                            </button>
                            <button type="button" className="texto" onClick={() => setEditandoTipo(null)}>
                              Cancelar
                            </button>
                          </div>
                        </div>
                        <Campo label="Alíquota (%)" value={aliquotaTipo} onChange={setAliquotaTipo} />
                      </>
                    ) : (
                      <div className="menu-bolha-topo">
                        <div className="menu-bolha-abrir estatico">
                          <strong>
                            {tipo.nome} · {textoAliquota(tipo.aliquota)}%
                          </strong>
                          <span>Aparece no menu de tipo de imposto.</span>
                        </div>
                        <div className="menu-registro-acoes">
                          <button
                            type="button"
                            className="texto"
                            onClick={() => {
                              setEditandoTipo(tipo.nome);
                              setAliquotaTipo(textoAliquota(tipo.aliquota));
                              setConfirmar(null);
                            }}
                          >
                            Editar
                          </button>
                          {confirmar === `tipo:${tipo.nome}` ? (
                            <button
                              type="button"
                              className="texto perigo"
                              onClick={() => {
                                onExcluirTipo(tipo.nome);
                                setConfirmar(null);
                              }}
                            >
                              Confirmar
                            </button>
                          ) : (
                            <button type="button" className="texto" onClick={() => setConfirmar(`tipo:${tipo.nome}`)}>
                              Excluir
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="nota">Crie um tipo em “Outro” ou um imposto extra para aparecer aqui.</p>
            )}

            <h3>Tipos com alíquota sugerida</h3>
            <ul className="menu-registros">
              {TIPOS_IMPOSTO.map((tipo) => (
                <li key={tipo.nome} className="menu-registro-texto">
                  <strong>
                    {tipo.nome} · {textoAliquota(tipo.aliquota)}%
                  </strong>
                  <span>{tipo.nota}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {vista === "docs" ? (
          <div className="menu-conteudo docs">
            <button type="button" className="secundario" onClick={() => setVista("inicio")}>
              Voltar
            </button>
            <Documentacao />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function tituloVista(vista: Vista) {
  switch (vista) {
    case "produtos":
      return "Itens salvos";
    case "impostos":
      return "Impostos salvos";
    case "docs":
      return "Como funciona";
    default:
      return "Menu";
  }
}

function Documentacao() {
  return (
    <article className="docs-artigo">
      <section>
        <h3>O que é esta calculadora</h3>
        <p>
          Ela ajuda a precificar e a medir lucro em marketplaces (Shopee, Mercado Livre, TikTok Shop, Shein, Temu e Magalu). Há três modos:{" "}
          <strong>Preço</strong> (quanto cobrar para atingir uma meta), <strong>Lucro</strong> (o que sobra de um preço já publicado) e{" "}
          <strong>Custo</strong> (gasto de uma unidade).
        </p>
      </section>
      <section>
        <h3>Imposto do item e imposto da empresa</h3>
        <p>
          São escolhas <strong>independentes</strong>. O imposto do item entra no cálculo daquele produto. O imposto da empresa fica na
          lista de empresas (CNPJ, tipo, alíquota e base) para reaproveitar em outros itens. Mudar um não altera o outro automaticamente.
        </p>
        <p>
          No formulário da conta você ajusta o tipo e a alíquota usados neste cálculo. No botão <strong>+</strong> você separa Item, Imposto
          do item e Imposto da empresa. No menu dá para editar ou excluir produtos e impostos salvos.
        </p>
      </section>
      <section>
        <h3>Tipos e alíquotas sugeridas</h3>
        <p>
          Cada tipo traz uma porcentagem inicial editável (hipótese para precificar, não parecer contábil). Exemplos: Simples Nacional 9%,
          Lucro presumido ~5,93% federal, Lucro real 9,25% (PIS/COFINS não cumulativo), MEI 0%, ICMS 18%, ISS 5%, PIS/COFINS 3,65%
          cumulativo, IPI 10%. Sempre confira com o seu contador.
        </p>
        <p>Se criar um tipo em Outro ou um imposto extra, o nome entra no dropdown para a próxima vez — não fica preso em “Outro”.</p>
      </section>
      <section>
        <h3>Taxas do marketplace</h3>
        <p>
          A tabela da plataforma já entra sozinha. O bloco “Taxas e logística” fica recolhido; abra só para sobrescrever comissão, tarifa ou
          frete da sua conta.
        </p>
      </section>
      <section>
        <h3>Outras despesas</h3>
        <p>
          Ads, afiliados, gestor e antecipação também ficam em um bloco recolhível. Cada despesa pode ser percentual ou valor fixo, com base
          no preço efetivo, anúncio, custo ou repasse.
        </p>
      </section>
      <section>
        <h3>Resultado no celular</h3>
        <p>
          O painel de resultado só abre depois de tocar em Calcular. Ele sobe como folha: segure a borda superior e arraste para ajustar a
          altura ou fechar. Acima ficam bolhas com o valor principal (preço ideal efetivo, lucro da venda ou custo unitário) e um segundo
          resumo.
        </p>
      </section>
      <section>
        <h3>Produtos e simulações</h3>
        <p>
          Guarde produtos pelo + ou pela aba Custo. Em Preço/Lucro, o campo “Produtos salvos” busca por nome. Simulações gravadas ficam na
          lista completa.
        </p>
      </section>
      <section>
        <h3>Recalcular</h3>
        <p>Depois de mudar um campo, toque de novo em Calcular. Não há recálculo automático nem aviso “calcule de novo”.</p>
      </section>
    </article>
  );
}
