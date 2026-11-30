import { useEffect, useRef } from "react";

const FOCAVEIS = 'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/**
 * Comportamento de diálogo modal: foco entra no diálogo, Tab e Shift+Tab
 * ficam presos dentro dele, Esc fecha e, ao fechar, o foco volta para onde
 * estava. Use o ref no elemento com role="dialog" (com tabIndex={-1}).
 */
export function useDialogo<T extends HTMLElement>(onFechar: () => void, ativo = true) {
  const ref = useRef<T>(null);
  const fechar = useRef(onFechar);
  fechar.current = onFechar;
  // Guardado já na renderização: um autoFocus dentro do diálogo muda o foco
  // antes do efeito rodar, e aí não daria para voltar ao botão que o abriu.
  const anteriorRef = useRef<HTMLElement | null>(null);
  if (ativo && !anteriorRef.current && typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
    anteriorRef.current = document.activeElement;
  }

  useEffect(() => {
    const caixa = ref.current;
    if (!ativo || !caixa) return;
    const anterior = anteriorRef.current;
    const focaveis = () =>
      [...caixa.querySelectorAll<HTMLElement>(FOCAVEIS)].filter((el) => el.getClientRects().length > 0);

    if (!caixa.contains(document.activeElement)) (focaveis()[0] ?? caixa).focus();

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === "Escape") {
        evento.preventDefault();
        fechar.current();
        return;
      }
      if (evento.key !== "Tab" || !caixa) return;
      const lista = focaveis();
      if (!lista.length) {
        evento.preventDefault();
        caixa.focus();
        return;
      }
      const primeiro = lista[0];
      const ultimo = lista[lista.length - 1];
      const dentro = caixa.contains(document.activeElement);
      if (evento.shiftKey && (!dentro || document.activeElement === primeiro)) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && (!dentro || document.activeElement === ultimo)) {
        evento.preventDefault();
        primeiro.focus();
      }
    }

    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      anteriorRef.current = null;
      if (anterior && anterior !== document.body && document.contains(anterior)) anterior.focus();
    };
  }, [ativo]);

  return ref;
}
