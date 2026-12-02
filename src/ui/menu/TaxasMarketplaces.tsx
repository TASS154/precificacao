import { useState } from "react";
import { TAXAS_CONFERIDAS_EM } from "../../domain/defaults";
import { ajustesDoMarketplace, CAMPOS_TAXAS, taxa, TAXAS_PADRAO, type CampoTaxa, type TaxasPersonalizadas } from "../../domain/taxas";
import { MARKETPLACES, type MarketplaceId } from "../../domain/types";
import { CampoNumero } from "../Campo";

function textoValor(campo: CampoTaxa, valor: number): string {
  const numero = valor.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return campo.unidade === "%" ? `${numero}%` : `R$ ${numero}`;
}

/** Edita as taxas de cada marketplace. O que for igual ao padrão não é guardado. */
export function TaxasMarketplaces({
  taxas,
  onTaxa,
  onRestaurar,
}: {
  taxas: TaxasPersonalizadas;
  onTaxa: (chave: string, valor: number | null) => void;
  onRestaurar: (marketplace: MarketplaceId) => void;
}) {
  const [mercado, setMercado] = useState<MarketplaceId>("shopee");
  const campos = CAMPOS_TAXAS.filter((item) => item.marketplace === mercado);
  const grupos = [...new Set(campos.map((item) => item.grupo))];
  const ajustes = ajustesDoMarketplace(taxas, mercado);

  return (
    <div className="menu-conteudo">
      <p className="apoio">
        Mudou uma taxa na plataforma? Ajuste aqui e todas as contas passam a usar o valor novo. Os valores de fábrica foram conferidos em{" "}
        {TAXAS_CONFERIDAS_EM}.
      </p>
      <div className="chips mercados" role="group" aria-label="Marketplace">
        {MARKETPLACES.map((item) => {
          const n = ajustesDoMarketplace(taxas, item.id);
          return (
            <button key={item.id} type="button" className={item.id === mercado ? "chip ativo" : "chip"} onClick={() => setMercado(item.id)}>
              {item.nome}
              {n ? <span className="contador">{n}</span> : null}
            </button>
          );
        })}
      </div>

      {campos.length === 0 ? (
        <p className="nota">
          {mercado === "magalu"
            ? "A comissão e o custo fixo do Magalu vêm do seu contrato: informe-os na própria calculadora, em Taxas e logística."
            : "A Temu não cobra comissão do vendedor local. Não há taxa para ajustar."}
        </p>
      ) : (
        grupos.map((grupo) => (
          <section className="bloco taxa-grupo" key={grupo}>
            <h3>{grupo}</h3>
            <div className="dupla">
              {campos
                .filter((item) => item.grupo === grupo)
                .map((item) => {
                  const ajustada = item.chave in taxas;
                  return (
                    <div className={ajustada ? "taxa-campo ajustada" : "taxa-campo"} key={item.chave}>
                      <CampoNumero
                        label={`${item.rotulo} (${item.unidade})`}
                        value={taxa(taxas, item.chave)}
                        vazio={null}
                        onChange={(valor) => {
                          if (valor == null) return onTaxa(item.chave, null);
                          const limite = item.unidade === "%" ? valor < 100 : valor <= 100_000;
                          if (valor >= 0 && limite) onTaxa(item.chave, valor);
                        }}
                        hint={ajustada ? `Fábrica: ${textoValor(item, TAXAS_PADRAO[item.chave])}` : undefined}
                      />
                      {ajustada ? (
                        <button type="button" className="texto" onClick={() => onTaxa(item.chave, null)}>
                          Voltar ao padrão
                        </button>
                      ) : null}
                    </div>
                  );
                })}
            </div>
          </section>
        ))
      )}

      {ajustes ? (
        <button type="button" className="secundario" onClick={() => onRestaurar(mercado)}>
          Restaurar todas as taxas {MARKETPLACES.find((item) => item.id === mercado)?.nome}
        </button>
      ) : null}
      {mercado === "mercadolivre" ? (
        <p className="apoio">A tabela de frete do Mercado Livre (por peso e faixa de preço) continua a de fábrica.</p>
      ) : null}
    </div>
  );
}
