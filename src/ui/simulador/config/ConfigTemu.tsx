import { CampoNumero, Check } from "../../Campo";
import type { Formulario } from "../../../domain/types";

/** Taxas e logística de temu (bloco de Regras). */
export function ConfigTemu({
  formulario,
  configs,
}: {
  formulario: Formulario;
  configs: (updater: (configs: Formulario["configs"]) => Formulario["configs"]) => void;
}) {
  return (
    <>
      <Check
        checked={formulario.configs.temu.envioElegivel}
        onChange={(envioElegivel) => configs((c) => ({ ...c, temu: { ...c.temu, envioElegivel } }))}
      >
        Pedido elegível ao envio sem cobrança
      </Check>
      {!formulario.configs.temu.envioElegivel ? (
        <>
          <CampoNumero
            label="Frete (R$)"
            value={formulario.configs.temu.frete}
            onChange={(frete) => configs((c) => ({ ...c, temu: { ...c.temu, frete } }))}
          />
          <Check
            checked={formulario.configs.temu.freteZeroConfirmado}
            onChange={(freteZeroConfirmado) => configs((c) => ({ ...c, temu: { ...c.temu, freteZeroConfirmado } }))}
          >
            Confirmo que o frete é zero
          </Check>
        </>
      ) : null}
      <Check
        checked={formulario.configs.temu.notaIgualPreco}
        onChange={(notaIgualPreco) => configs((c) => ({ ...c, temu: { ...c.temu, notaIgualPreco } }))}
      >
        Nota fiscal igual ao preço-base
      </Check>
      {!formulario.configs.temu.notaIgualPreco ? (
        <CampoNumero
          label="Valor da nota fiscal"
          value={formulario.configs.temu.valorNota}
          onChange={(valorNota) => configs((c) => ({ ...c, temu: { ...c.temu, valorNota } }))}
        />
      ) : null}
      <CampoNumero
        label="Preço exibido ao consumidor"
        value={formulario.configs.temu.precoExibido}
        onChange={(precoExibido) => configs((c) => ({ ...c, temu: { ...c.temu, precoExibido } }))}
      />
    </>
  );
}
