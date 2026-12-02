import { useMemo, useState } from "react";
import { montarResumo, textoDoResumo } from "../domain/compartilhar";
import type { Cotacao, MarketplaceId } from "../domain/types";
import { desenharCartao } from "./cartaoImagem";
import { Check } from "./Campo";
import { Modal } from "./Modal";
import { usePresenca } from "./usePresenca";

/** Ícone clássico de compartilhar: três pontos ligados por dois traços. */
export function IconeCompartilhar() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="18" cy="5" r="2.6" />
      <circle cx="6" cy="12" r="2.6" />
      <circle cx="18" cy="19" r="2.6" />
      <path d="M8.3 10.8 15.7 6.2M8.3 13.2l7.4 4.6" />
    </svg>
  );
}

export function BotaoCompartilhar({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="icone-botao" aria-label="Compartilhar resultado" title="Compartilhar" onClick={onClick}>
      <IconeCompartilhar />
    </button>
  );
}

export interface PedidoCompartilhar {
  cotacao: Cotacao;
  calculadora: "ideal" | "lucro";
  aberto: boolean;
}

/** Janela com o resumo do resultado, para copiar como texto ou enviar como imagem. */
export function Compartilhar({
  pedido,
  nomeProduto,
  marketplace,
  onFechar,
  onAviso,
}: {
  pedido: PedidoCompartilhar;
  nomeProduto: string;
  marketplace: MarketplaceId;
  onFechar: () => void;
  onAviso: (texto: string) => void;
}) {
  const [incluirCustos, setIncluirCustos] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const { montado, saindo } = usePresenca(pedido.aberto);
  const resumo = useMemo(
    () => montarResumo(pedido.cotacao, { nomeProduto, marketplace, calculadora: pedido.calculadora, incluirCustos }),
    [pedido.cotacao, pedido.calculadora, nomeProduto, marketplace, incluirCustos],
  );
  const texto = textoDoResumo(resumo);
  if (!montado) return null;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      onAviso("Resumo copiado.");
    } catch {
      onAviso("Não deu para copiar. Selecione o texto e copie.");
    }
  }

  async function enviarImagem() {
    setOcupado(true);
    try {
      const blob = await desenharCartao(resumo);
      const arquivo = new File([blob], "preco.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [arquivo] })) {
        await navigator.share({ files: [arquivo], title: resumo.titulo });
      } else {
        const endereco = URL.createObjectURL(blob);
        const ancora = document.createElement("a");
        ancora.href = endereco;
        ancora.download = "preco.png";
        ancora.click();
        URL.revokeObjectURL(endereco);
        onAviso("Imagem baixada.");
      }
    } catch (erro) {
      if ((erro as Error).name !== "AbortError") onAviso("Não foi possível gerar a imagem.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Modal titulo="Compartilhar" saindo={saindo} largura="estreita" onFechar={onFechar} tituloId="titulo-compartilhar">
      <pre className="resumo-texto" aria-label="Prévia do resumo">
        {texto}
      </pre>
      <Check checked={incluirCustos} onChange={setIncluirCustos}>
        Incluir custo do produto e despesas internas
      </Check>
      <div className="linha-acoes">
        <button type="button" className="secundario" onClick={copiar}>
          Copiar texto
        </button>
        <button type="button" className="primario" disabled={ocupado} onClick={enviarImagem}>
          {ocupado ? "Gerando..." : "Enviar imagem"}
        </button>
      </div>
    </Modal>
  );
}
