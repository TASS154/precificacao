import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { usePresenca } from "./usePresenca";

const MINIMA = 18;
const MAXIMA = 80;
const FECHA_ABAIXO = 26;

/**
 * Coluna de resultado. No computador fica fixa à direita; no celular vira uma
 * folha que sobe acima da barra de atalhos, com alça para arrastar, e duas
 * bolhas (valor principal e "Calcular").
 */
export function FolhaResultado({
  estreito,
  aberta,
  onAberta,
  alturaPadrao = 52,
  principal,
  acao,
  onCalcular,
  compacta = false,
  tour,
  rolagem,
  children,
}: {
  estreito: boolean;
  aberta: boolean;
  onAberta: (aberta: boolean) => void;
  alturaPadrao?: number;
  principal: { rotulo: string; valor: string } | null;
  acao: string;
  onCalcular: () => void;
  compacta?: boolean;
  tour: string;
  rolagem?: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const [altura, setAltura] = useState(alturaPadrao);
  const [arrastando, setArrastando] = useState(false);
  const arrasto = useRef<{ y: number; altura: number } | null>(null);
  const { montado, saindo } = usePresenca(estreito && aberta);

  // Cada abertura volta para a altura que a conta pediu.
  useEffect(() => {
    if (aberta) setAltura(alturaPadrao);
  }, [aberta, alturaPadrao]);

  function alturaDoArrasto(y: number) {
    if (!arrasto.current) return altura;
    const delta = arrasto.current.y - y;
    return Math.min(MAXIMA, Math.max(MINIMA, arrasto.current.altura + (delta / window.innerHeight) * 100));
  }

  if (!estreito) {
    return (
      <div className={compacta ? "resultado-coluna compacta" : "resultado-coluna"} ref={rolagem} data-tour={tour}>
        {children}
      </div>
    );
  }

  const elevada = aberta && !saindo;
  return (
    <>
      <div
        className={arrastando ? "bolhas-resultado sem-transicao" : "bolhas-resultado"}
        style={{ "--elevacao": elevada ? `${altura}dvh` : "0px" } as CSSProperties}
      >
        {principal ? (
          <button type="button" className="bolha-metrica principal" onClick={() => onAberta(true)} key={principal.valor}>
            <span>{principal.rotulo}</span>
            <strong>{principal.valor}</strong>
          </button>
        ) : null}
        <button type="button" className="bolha-metrica acao" data-tour="calcular" onClick={onCalcular}>
          <span>Calcular</span>
          <strong>{acao}</strong>
        </button>
      </div>
      {montado ? (
        <div
          className={["resultado-coluna", "folha", saindo ? "saindo" : "", arrastando ? "sem-transicao" : ""].filter(Boolean).join(" ")}
          style={{ height: `${altura}dvh` }}
          ref={rolagem}
          data-tour={tour}
        >
          <div
            className="folha-pega"
            role="button"
            tabIndex={0}
            aria-label="Fechar resultado"
            onKeyDown={(evento) => {
              if (evento.key === "Enter" || evento.key === " ") onAberta(false);
            }}
            onPointerDown={(evento) => {
              arrasto.current = { y: evento.clientY, altura };
              setArrastando(true);
              (evento.target as HTMLElement).setPointerCapture(evento.pointerId);
            }}
            onPointerMove={(evento) => {
              if (arrasto.current) setAltura(alturaDoArrasto(evento.clientY));
            }}
            onPointerUp={(evento) => {
              if (!arrasto.current) return;
              const proxima = alturaDoArrasto(evento.clientY);
              const tocou = Math.abs(arrasto.current.y - evento.clientY) < 4;
              arrasto.current = null;
              setArrastando(false);
              if (tocou || proxima < FECHA_ABAIXO) onAberta(false);
              else setAltura(proxima);
            }}
          >
            <span />
          </div>
          {children}
        </div>
      ) : null}
    </>
  );
}
