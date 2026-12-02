import { FONTES, TAXAS_CONFERIDAS_EM } from "../../domain/defaults";
import { ajustesDoMarketplace, taxa, type TaxasPersonalizadas } from "../../domain/taxas";
import { MARKETPLACES } from "../../domain/types";
import type { Formulario } from "../../domain/types";
import { ConfigShopee } from "./config/ConfigShopee";
import { ConfigMercadoLivre } from "./config/ConfigMercadoLivre";
import { ConfigTikTok } from "./config/ConfigTikTok";
import { ConfigShein } from "./config/ConfigShein";
import { ConfigTemu } from "./config/ConfigTemu";
import { ConfigMagalu } from "./config/ConfigMagalu";

/** Comissão em uso: a digitada na conta ou a da tabela de taxas. */
export function comissaoMl(formulario: Formulario, taxas?: TaxasPersonalizadas): number {
  const ml = formulario.configs.ml;
  return ml.comissaoManual ? ml.comissao : taxa(taxas, ml.anuncio === "premium" ? "ml.premium" : "ml.classico");
}

function resumoTaxas(formulario: Formulario, taxas?: TaxasPersonalizadas): string {
  const mercado = MARKETPLACES.find((item) => item.id === formulario.marketplace)?.nome ?? "Marketplace";
  switch (formulario.marketplace) {
    case "shopee":
      return formulario.configs.shopee.comissaoManual != null || formulario.configs.shopee.tarifaManual != null
        ? `${mercado}: taxas manuais`
        : `${mercado}: tabela automática`;
    case "mercadolivre":
      return `${mercado}: ${formulario.configs.ml.anuncio === "premium" ? "Premium" : "Clássico"} · ${String(comissaoMl(formulario, taxas)).replace(".", ",")}%`;
    case "tiktok":
      return formulario.configs.tiktok.comissaoManual != null || formulario.configs.tiktok.tarifaManual != null
        ? `${mercado}: taxas manuais`
        : `${mercado}: tabela automática`;
    case "shein":
      return `${mercado}: ${formulario.configs.shein.categoria === "vestuario" ? "vestuário" : "papelaria"}`;
    case "temu":
      return `${mercado}: comissão 0%`;
    case "magalu":
      return `${mercado}: ${String(formulario.configs.magalu.comissao).replace(".", ",")}% contratado`;
    default:
      return `${mercado}: tabela automática`;
  }
}

export function Regras({
  formulario,
  taxas,
  onChange,
  aberto,
  onAberto,
}: {
  formulario: Formulario;
  taxas?: TaxasPersonalizadas;
  onChange: (updater: (form: Formulario) => Formulario) => void;
  aberto: boolean;
  onAberto: (aberto: boolean) => void;
}) {
  const fonte = FONTES[formulario.marketplace];
  function configs(updater: (configs: Formulario["configs"]) => Formulario["configs"]) {
    onChange((atual) => ({ ...atual, configs: updater(atual.configs) }));
  }

  return (
    <section className="bloco" data-tour="taxas">
      <details className="avancados taxas-recolhiveis" open={aberto} onToggle={(evento) => onAberto(evento.currentTarget.open)}>
        <summary>
          <span>
            <strong>Taxas e logística</strong>
            <small>{resumoTaxas(formulario, taxas)}</small>
          </span>
        </summary>
        {formulario.marketplace === "shopee" ? <ConfigShopee formulario={formulario} configs={configs} /> : null}

        {formulario.marketplace === "mercadolivre" ? <ConfigMercadoLivre formulario={formulario} taxas={taxas} configs={configs} /> : null}

        {formulario.marketplace === "tiktok" ? <ConfigTikTok formulario={formulario} configs={configs} /> : null}

        {formulario.marketplace === "shein" ? <ConfigShein formulario={formulario} configs={configs} /> : null}

        {formulario.marketplace === "temu" ? <ConfigTemu formulario={formulario} configs={configs} /> : null}

        {formulario.marketplace === "magalu" ? <ConfigMagalu formulario={formulario} configs={configs} /> : null}

        <p className="apoio">
          {fonte.status} · {fonte.vigencia}. {fonte.nota}
        </p>
        <p className="apoio">
          {ajustesDoMarketplace(taxas, formulario.marketplace)
            ? "Há taxas ajustadas por você no Menu (Taxas dos marketplaces)."
            : `Taxas conferidas em ${TAXAS_CONFERIDAS_EM}.`}
        </p>
      </details>
    </section>
  );
}
