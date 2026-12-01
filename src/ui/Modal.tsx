import type { ReactNode } from "react";
import { useDialogo } from "./useDialogo";

/**
 * Janela modal: fundo escurecido + painel. No celular sobe da base; no
 * computador aparece no centro. `saindo` toca a animação de saída (o App
 * mantém o componente montado por usePresenca).
 */
export function Modal({
  titulo,
  onFechar,
  children,
  saindo = false,
  largura = "normal",
  tituloId = "titulo-modal",
  cabecalho,
}: {
  titulo: string;
  onFechar: () => void;
  children: ReactNode;
  saindo?: boolean;
  largura?: "normal" | "estreita";
  tituloId?: string;
  /** Conteúdo extra à esquerda do "Fechar" (ex.: Voltar). */
  cabecalho?: ReactNode;
}) {
  const dialogo = useDialogo<HTMLDivElement>(onFechar, !saindo);
  return (
    <div className={saindo ? "cortina saindo" : "cortina"} onClick={onFechar}>
      <div
        ref={dialogo}
        tabIndex={-1}
        className={largura === "estreita" ? "painel-modal estreito" : "painel-modal"}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        onClick={(evento) => evento.stopPropagation()}
      >
        <div className="modal-topo">
          {cabecalho}
          <h2 id={tituloId}>{titulo}</h2>
          <button type="button" className="texto" onClick={onFechar}>
            Fechar
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
