import { CampoNumero, Check } from "../../Campo";
import type { Formulario } from "../../../domain/types";

/** Taxas e logística de shopee (bloco de Regras). */
export function ConfigShopee({
  formulario,
  configs,
}: {
  formulario: Formulario;
  configs: (updater: (configs: Formulario["configs"]) => Formulario["configs"]) => void;
}) {
  return (
    <>
      <Check
        checked={formulario.configs.shopee.campanhaDestaque}
        onChange={(campanhaDestaque) => configs((c) => ({ ...c, shopee: { ...c.shopee, campanhaDestaque } }))}
      >
        Incluir campanha de destaque (3,5%)
      </Check>
      <div className="dupla">
        <CampoNumero
          label="Comissão manual (%)"
          value={formulario.configs.shopee.comissaoManual}
          onChange={(comissaoManual) => configs((c) => ({ ...c, shopee: { ...c.shopee, comissaoManual } }))}
        />
        <CampoNumero
          label="Tarifa manual (R$)"
          value={formulario.configs.shopee.tarifaManual}
          onChange={(tarifaManual) => configs((c) => ({ ...c, shopee: { ...c.shopee, tarifaManual } }))}
        />
      </div>
    </>
  );
}
