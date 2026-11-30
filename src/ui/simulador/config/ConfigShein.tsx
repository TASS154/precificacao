import { CampoNumero, Check, Opcao } from "../../Campo";
import type { Formulario } from "../../../domain/types";

/** Taxas e logística de shein (bloco de Regras). */
export function ConfigShein({
  formulario,
  configs,
}: {
  formulario: Formulario;
  configs: (updater: (configs: Formulario["configs"]) => Formulario["configs"]) => void;
}) {
  return (
    <>
      <div className="opcoes">
        <Opcao
          ativo={formulario.configs.shein.categoria === "papelaria"}
          onClick={() => configs((c) => ({ ...c, shein: { ...c.shein, categoria: "papelaria" } }))}
        >
          Papelaria e demais
        </Opcao>
        <Opcao
          ativo={formulario.configs.shein.categoria === "vestuario"}
          onClick={() => configs((c) => ({ ...c, shein: { ...c.shein, categoria: "vestuario" } }))}
        >
          Vestuário feminino
        </Opcao>
      </div>
      <Check
        checked={formulario.configs.shein.novoVendedor}
        onChange={(novoVendedor) => configs((c) => ({ ...c, shein: { ...c.shein, novoVendedor } }))}
      >
        Primeiros 30 dias com comissão zero
      </Check>
      <CampoNumero
        label="Comissão manual (%)"
        value={formulario.configs.shein.comissaoManual}
        onChange={(comissaoManual) => configs((c) => ({ ...c, shein: { ...c.shein, comissaoManual } }))}
      />
      <CampoNumero
        label="Frete (R$)"
        value={formulario.configs.shein.frete}
        onChange={(frete) => configs((c) => ({ ...c, shein: { ...c.shein, frete } }))}
      />
      <Check
        checked={formulario.configs.shein.freteZeroConfirmado}
        onChange={(freteZeroConfirmado) => configs((c) => ({ ...c, shein: { ...c.shein, freteZeroConfirmado } }))}
      >
        Confirmo que esta venda não tem frete
      </Check>
    </>
  );
}
