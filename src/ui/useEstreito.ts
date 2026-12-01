import { useEffect, useState } from "react";

const CONSULTA = "(max-width: 979px)";

/** true no layout de celular/tablet (resultado em folha, barra de ações embaixo). */
export function useEstreito() {
  const [estreito, setEstreito] = useState(() => (typeof window !== "undefined" ? window.matchMedia(CONSULTA).matches : true));
  useEffect(() => {
    const media = window.matchMedia(CONSULTA);
    const atualizar = () => setEstreito(media.matches);
    atualizar();
    media.addEventListener("change", atualizar);
    return () => media.removeEventListener("change", atualizar);
  }, []);
  return estreito;
}
