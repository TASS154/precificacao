import { CampoNumero, Check } from "../../Campo";
import type { Formulario } from "../../../domain/types";

/** Taxas e logística de magalu (bloco de Regras). */
export function ConfigMagalu({
  formulario,
  configs,
}: {
  formulario: Formulario;
  configs: (updater: (configs: Formulario["configs"]) => Formulario["configs"]) => void;
}) {
  return (
    <>
      <Check
        checked={formulario.configs.magalu.promocaoNovo}
        onChange={(promocaoNovo) =>
          configs((c) => ({
            ...c,
            magalu: {
              ...c.magalu,
              promocaoNovo,
              comissao: promocaoNovo ? 9.9 : c.magalu.comissao === 9.9 ? 18 : c.magalu.comissao,
            },
          }))
        }
      >
        Condição de novo cadastro (9,9% de referência)
      </Check>
      <div className="dupla">
        <CampoNumero
          label="Comissão contratada (%)"
          value={formulario.configs.magalu.comissao}
          onChange={(comissao) => configs((c) => ({ ...c, magalu: { ...c.magalu, comissao } }))}
        />
        <CampoNumero
          label="Custo fixo por pedido"
          value={formulario.configs.magalu.custoFixo}
          onChange={(custoFixo) => configs((c) => ({ ...c, magalu: { ...c.magalu, custoFixo } }))}
        />
      </div>
      <CampoNumero
        label="Frete (R$)"
        value={formulario.configs.magalu.frete}
        onChange={(frete) => configs((c) => ({ ...c, magalu: { ...c.magalu, frete } }))}
      />
      <Check
        checked={formulario.configs.magalu.freteZeroConfirmado}
        onChange={(freteZeroConfirmado) => configs((c) => ({ ...c, magalu: { ...c.magalu, freteZeroConfirmado } }))}
      >
        Confirmo que esta venda não tem frete
      </Check>
    </>
  );
}
