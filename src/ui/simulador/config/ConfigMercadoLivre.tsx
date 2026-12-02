import { CampoNumero, Check, Opcao } from "../../Campo";
import { taxa, type TaxasPersonalizadas } from "../../../domain/taxas";
import type { Formulario } from "../../../domain/types";

/** Taxas e logística de mercadolivre (bloco de Regras). */
export function ConfigMercadoLivre({
  formulario,
  taxas,
  configs,
}: {
  formulario: Formulario;
  taxas?: TaxasPersonalizadas;
  configs: (updater: (configs: Formulario["configs"]) => Formulario["configs"]) => void;
}) {
  return (
    <>
      <div className="opcoes" role="group" aria-label="Tipo de anúncio">
        <Opcao
          ativo={formulario.configs.ml.anuncio === "classico"}
          onClick={() =>
            configs((c) => ({
              ...c,
              ml: { ...c.ml, anuncio: "classico", comissao: c.ml.comissaoManual ? c.ml.comissao : taxa(taxas, "ml.classico") },
            }))
          }
        >
          Clássico
        </Opcao>
        <Opcao
          ativo={formulario.configs.ml.anuncio === "premium"}
          onClick={() =>
            configs((c) => ({
              ...c,
              ml: { ...c.ml, anuncio: "premium", comissao: c.ml.comissaoManual ? c.ml.comissao : taxa(taxas, "ml.premium") },
            }))
          }
        >
          Premium
        </Opcao>
      </div>
      <div className="dupla">
        <CampoNumero
          label="Comissão (%)"
          value={
            formulario.configs.ml.comissaoManual
              ? formulario.configs.ml.comissao
              : taxa(taxas, formulario.configs.ml.anuncio === "premium" ? "ml.premium" : "ml.classico")
          }
          vazio={taxa(taxas, "ml.classico")}
          onChange={(comissao) => configs((c) => ({ ...c, ml: { ...c.ml, comissao: comissao ?? c.ml.comissao, comissaoManual: true } }))}
        />
        <label className="campo">
          <span className="rotulo">Logística</span>
          <select
            value={formulario.configs.ml.logistica}
            onChange={(evento) =>
              configs((c) => ({
                ...c,
                ml: { ...c.ml, logistica: evento.target.value as Formulario["configs"]["ml"]["logistica"] },
              }))
            }
          >
            <option value="envios">Envios</option>
            <option value="full">Full</option>
            <option value="coleta">Coleta</option>
            <option value="agencia">Agência</option>
            <option value="flex">Flex</option>
            <option value="proprio">Envio próprio</option>
          </select>
        </label>
      </div>
      <div className="dupla">
        <label className="campo">
          <span className="rotulo">Reputação</span>
          <select
            value={formulario.configs.ml.reputacao}
            onChange={(evento) =>
              configs((c) => ({
                ...c,
                ml: { ...c.ml, reputacao: evento.target.value as Formulario["configs"]["ml"]["reputacao"] },
              }))
            }
          >
            <option value="verde">Verde</option>
            <option value="sem">Sem reputação</option>
            <option value="mercadolider">MercadoLíder</option>
            <option value="outra">Outra</option>
          </select>
        </label>
        <CampoNumero
          label="Peso embalado (g)"
          value={formulario.configs.ml.pesoGramas}
          casas={0}
          vazio={0}
          onChange={(pesoGramas) => configs((c) => ({ ...c, ml: { ...c.ml, pesoGramas: pesoGramas ?? 0 } }))}
        />
      </div>
      <div className="trio">
        <CampoNumero
          label="Comp. (cm)"
          value={formulario.configs.ml.comprimento}
          casas={1}
          vazio={0}
          onChange={(comprimento) => configs((c) => ({ ...c, ml: { ...c.ml, comprimento: comprimento ?? 0 } }))}
        />
        <CampoNumero
          label="Larg. (cm)"
          value={formulario.configs.ml.largura}
          casas={1}
          vazio={0}
          onChange={(largura) => configs((c) => ({ ...c, ml: { ...c.ml, largura: largura ?? 0 } }))}
        />
        <CampoNumero
          label="Alt. (cm)"
          value={formulario.configs.ml.altura}
          casas={1}
          vazio={0}
          onChange={(altura) => configs((c) => ({ ...c, ml: { ...c.ml, altura: altura ?? 0 } }))}
        />
      </div>
      {formulario.configs.ml.logistica === "flex" || formulario.configs.ml.logistica === "proprio" ? (
        <>
          <CampoNumero
            label="Frete (R$)"
            value={formulario.configs.ml.freteManual}
            onChange={(freteManual) => configs((c) => ({ ...c, ml: { ...c.ml, freteManual } }))}
          />
          <Check
            checked={formulario.configs.ml.freteZeroConfirmado}
            onChange={(freteZeroConfirmado) => configs((c) => ({ ...c, ml: { ...c.ml, freteZeroConfirmado } }))}
          >
            Confirmo que esta venda não tem frete
          </Check>
        </>
      ) : (
        <CampoNumero
          label="Frete manual acima de 1 kg (R$)"
          value={formulario.configs.ml.freteManual}
          onChange={(freteManual) => configs((c) => ({ ...c, ml: { ...c.ml, freteManual } }))}
        />
      )}
      {formulario.configs.ml.logistica === "full" ? (
        <div className="dupla">
          <CampoNumero
            label="Armazenagem Full"
            value={formulario.configs.ml.armazenagem}
            vazio={0}
            onChange={(armazenagem) => configs((c) => ({ ...c, ml: { ...c.ml, armazenagem: armazenagem ?? 0 } }))}
          />
          <CampoNumero
            label="Envio ao Full"
            value={formulario.configs.ml.envioAoFull}
            vazio={0}
            onChange={(envioAoFull) => configs((c) => ({ ...c, ml: { ...c.ml, envioAoFull: envioAoFull ?? 0 } }))}
          />
        </div>
      ) : null}
      {formulario.configs.ml.comissaoManual ? (
        <button
          type="button"
          className="texto"
          onClick={() =>
            configs((c) => ({
              ...c,
              ml: { ...c.ml, comissaoManual: false, comissao: taxa(taxas, c.ml.anuncio === "classico" ? "ml.classico" : "ml.premium") },
            }))
          }
        >
          Restaurar comissão de referência
        </button>
      ) : null}
    </>
  );
}
