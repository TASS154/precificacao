import { CampoNumero, Check } from "../../Campo";
import type { Formulario } from "../../../domain/types";

/** Taxas e logística de tiktok (bloco de Regras). */
export function ConfigTikTok({
  formulario,
  configs,
}: {
  formulario: Formulario;
  configs: (updater: (configs: Formulario["configs"]) => Formulario["configs"]) => void;
}) {
  return (
    <>
      <Check
        checked={formulario.configs.tiktok.programaEnvio}
        onChange={(programaEnvio) => configs((c) => ({ ...c, tiktok: { ...c.tiktok, programaEnvio } }))}
      >
        Programa de taxas de envio ativo (6%, teto de R$ 50)
      </Check>
      <div className="dupla">
        <CampoNumero
          label="Comissão manual (%)"
          value={formulario.configs.tiktok.comissaoManual}
          onChange={(comissaoManual) => configs((c) => ({ ...c, tiktok: { ...c.tiktok, comissaoManual } }))}
        />
        <CampoNumero
          label="Tarifa manual (R$)"
          value={formulario.configs.tiktok.tarifaManual}
          onChange={(tarifaManual) => configs((c) => ({ ...c, tiktok: { ...c.tiktok, tarifaManual } }))}
        />
      </div>
    </>
  );
}
