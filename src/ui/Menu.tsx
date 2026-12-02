import { useEffect, useState } from "react";
import { formatPercent, parseNumero } from "../domain/money";
import { TIPOS_IMPOSTO, mascaraCnpj, textoAliquota } from "../domain/imposto";
import type { ModoImportacao } from "../domain/arquivoDados";
import type { BancoLocal, MarketplaceId, Material, ModoCusto, PresetImposto, TipoImpostoSalvo } from "../domain/types";
import { DadosArquivo } from "./menu/DadosArquivo";
import { Materiais } from "./menu/Materiais";
import { TaxasMarketplaces } from "./menu/TaxasMarketplaces";
import type { Aba } from "./Abas";
import { Campo } from "./Campo";
import { Tutorial } from "./Tutorial";
import { Modal } from "./Modal";

type Vista = "inicio" | "tour" | "docs" | "impostos" | "taxas" | "materiais" | "dados";

export function Menu({
  aberto,
  saindo = false,
  presets,
  tiposSalvos,
  totalProdutos,
  banco,
  usosMateriais,
  onTaxa,
  onRestaurarTaxas,
  onSalvarMaterial,
  onExcluirMaterial,
  onAplicarImportacao,
  modo,
  custoModo,
  guardarParte,
  onModo,
  onCustoCompleto,
  onGuardar,
  onDestacar,
  onFechar,
  onAbrirProdutos,
  onUsarPreset,
  onEditarPreset,
  onExcluirPreset,
  onAtualizarTipo,
  onExcluirTipo,
}: {
  aberto: boolean;
  saindo?: boolean;
  presets: PresetImposto[];
  tiposSalvos: TipoImpostoSalvo[];
  totalProdutos: number;
  banco: BancoLocal;
  usosMateriais: Record<string, number>;
  onTaxa: (chave: string, valor: number | null) => void;
  onRestaurarTaxas: (marketplace: MarketplaceId) => void;
  onSalvarMaterial: (material: Material) => void;
  onExcluirMaterial: (id: string) => void;
  onAplicarImportacao: (dados: BancoLocal, modo: ModoImportacao) => void;
  modo: Aba;
  custoModo: ModoCusto;
  guardarParte: "item" | "item-imposto" | "empresa" | null;
  onModo: (aba: Aba) => void;
  onCustoCompleto: () => void;
  onGuardar: (parte: "item" | "item-imposto" | "empresa" | null) => void;
  onDestacar: (alvo: string | null) => void;
  onFechar: () => void;
  onAbrirProdutos: () => void;
  onUsarPreset: (preset: PresetImposto) => void;
  onEditarPreset: (preset: PresetImposto) => void;
  onExcluirPreset: (id: string) => void;
  onAtualizarTipo: (tipo: TipoImpostoSalvo) => void;
  onExcluirTipo: (nome: string) => void;
}) {
  const [vista, setVista] = useState<Vista>("inicio");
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
    <Modal
      titulo={tituloVista(vista)}
      tituloId="menu-titulo"
      largura="estreita"
      saindo={saindo}
      onFechar={onFechar}
      cabecalho={
        vista !== "inicio" ? (
          <button type="button" className="texto voltar" onClick={() => setVista("inicio")} aria-label="Voltar ao menu">
            ‹
          </button>
        ) : null
      }
    >
      <div className="painel-troca" key={vista}>
        {vista === "inicio" ? (
          <div className="menu-lista">
            <button type="button" className="menu-item" onClick={() => setVista("tour")}>
              <strong>Tour guiado</strong>
              <span>Percorre os campos da calculadora com destaque.</span>
            </button>
            <button type="button" className="menu-item" onClick={onAbrirProdutos}>
              <strong>Produtos salvos</strong>
              <span>{totalProdutos ? `${totalProdutos} produto(s)` : "Nenhum produto guardado ainda"}</span>
            </button>
            <button type="button" className="menu-item" onClick={() => setVista("impostos")}>
              <strong>Impostos salvos</strong>
              <span>
                {presets.length || tiposSalvos.length
                  ? `${presets.length} empresa(s) · ${tiposSalvos.length} tipo(s) próprio(s)`
                  : "Nenhum imposto na lista"}
              </span>
            </button>
            <button type="button" className="menu-item" onClick={() => setVista("taxas")}>
              <strong>Taxas dos marketplaces</strong>
              <span>
                {Object.keys(banco.preferencias.taxas).length
                  ? `${Object.keys(banco.preferencias.taxas).length} taxa(s) ajustada(s) por você`
                  : "Comissões, tarifas e tetos. Ajuste quando a plataforma mudar."}
              </span>
            </button>
            <button type="button" className="menu-item" onClick={() => setVista("materiais")}>
              <strong>Materiais</strong>
              <span>
                {banco.preferencias.materiais.length
                  ? `${banco.preferencias.materiais.length} material(is) com preço único`
                  : "Cadastre o preço de cada material uma vez."}
              </span>
            </button>
            <button type="button" className="menu-item" onClick={() => setVista("dados")}>
              <strong>Exportar e importar</strong>
              <span>Copia de segurança em arquivo, ou levar os dados para outro aparelho.</span>
            </button>
            <button type="button" className="menu-item" onClick={() => setVista("docs")}>
              <strong>Como funciona</strong>
              <span>Documentação completa da calculadora.</span>
            </button>
          </div>
        ) : null}

        {vista === "taxas" ? <TaxasMarketplaces taxas={banco.preferencias.taxas} onTaxa={onTaxa} onRestaurar={onRestaurarTaxas} /> : null}
        {vista === "materiais" ? (
          <Materiais
            materiais={banco.preferencias.materiais}
            usos={usosMateriais}
            onSalvar={onSalvarMaterial}
            onExcluir={onExcluirMaterial}
          />
        ) : null}
        {vista === "dados" ? <DadosArquivo banco={banco} onAplicar={onAplicarImportacao} /> : null}

        {vista === "impostos" ? (
          <div className="menu-conteudo">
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
            <Documentacao />
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

function tituloVista(vista: Vista) {
  switch (vista) {
    case "impostos":
      return "Impostos salvos";
    case "docs":
      return "Como funciona";
    case "taxas":
      return "Taxas";
    case "materiais":
      return "Materiais";
    case "dados":
      return "Exportar e importar";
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
          <strong>Custo</strong> (gasto de uma unidade e dos kits).
        </p>
      </section>
      <section>
        <h3>Produtos e kits</h3>
        <p>
          Monte o custo na aba Custo e salve. Na seção Kits, crie kits de 3, 5, 10 unidades: cada kit usa o custo da unidade sem a embalagem
          unitária e soma a embalagem do kit inteiro. Em <strong>Produtos</strong>, toque no produto ou num kit para levar o custo para o
          Preço e o Lucro.
        </p>
      </section>
      <section>
        <h3>Imposto do item e imposto da empresa</h3>
        <p>
          São escolhas <strong>independentes</strong>. O imposto do item entra no cálculo daquele produto. O imposto da empresa fica na
          lista de empresas (CNPJ, tipo, alíquota e base) para reaproveitar em outros itens. Os dois ficam em <strong>Guardar</strong>.
        </p>
      </section>
      <section>
        <h3>Tipos e alíquotas sugeridas</h3>
        <p>
          Cada tipo traz uma porcentagem inicial editável (hipótese para precificar, não parecer contábil). Exemplos: Simples Nacional 9%,
          Lucro presumido ~5,93% federal, Lucro real 9,25% (PIS/COFINS não cumulativo), MEI 0%, ICMS 18%, ISS 5%, PIS/COFINS 3,65%
          cumulativo, IPI 10%. Sempre confira com o seu contador.
        </p>
      </section>
      <section>
        <h3>Taxas do marketplace</h3>
        <p>
          A tabela da plataforma já entra sozinha. O bloco “Taxas e logística” fica recolhido; abra só para sobrescrever comissão, tarifa ou
          frete da sua conta nesta simulação.
        </p>
        <p>
          Quando a própria plataforma muda uma taxa (por exemplo, a comissão do Mercado Livre), vá em Menu → <strong>Taxas</strong> e ajuste
          o valor: todas as contas passam a usar o novo, e dá para voltar ao padrão a qualquer momento.
        </p>
      </section>
      <section>
        <h3>Materiais</h3>
        <p>
          Em Menu → <strong>Materiais</strong>, cadastre cada material uma vez, com o preço de uma unidade. No custo do produto, escolha o
          material e a quantidade usada. Quando o preço mudar na lista, o custo dos produtos que usam o material é recalculado.
        </p>
      </section>
      <section>
        <h3>Compartilhar e copiar dados</h3>
        <p>
          O ícone de compartilhar no resultado gera um texto (para o WhatsApp) ou uma imagem, sem mostrar seu custo, a menos que você
          marque. Em Menu → <strong>Exportar e importar</strong>, baixe uma cópia de todos os dados ou traga um arquivo para outro aparelho.
        </p>
      </section>
      <section>
        <h3>Outras despesas e comissão da loja</h3>
        <p>
          Ads, afiliados, comissão da loja e antecipação ficam em um bloco recolhível. A <strong>comissão da loja</strong> é um percentual
          sobre o repasse (o valor de saque: preço menos comissão e taxa fixa da plataforma), antes de imposto e custo.
        </p>
      </section>
      <section>
        <h3>Resultado</h3>
        <p>
          Depois do primeiro Calcular, o resultado se atualiza sozinho a cada mudança. No celular ele sobe como folha: arraste a alça para
          ajustar a altura, ou toque nela para fechar.
        </p>
      </section>
      <section>
        <h3>Simulações</h3>
        <p>Salve um cálculo pelo resultado. Em Simulações, elas ficam separadas entre Preço e Lucro, com abrir, duplicar e excluir.</p>
      </section>
    </article>
  );
}
