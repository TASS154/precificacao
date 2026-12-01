import { useEffect, useState } from "react";

/** Duração das saídas, igual a --dur-saida no CSS. */
export const DURACAO_SAIDA = 200;

function semMovimento() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Mantém um elemento montado durante a animação de saída.
 * `montado` diz se renderiza; `saindo` liga a classe que anima a saída.
 */
export function usePresenca(aberto: boolean, duracao = DURACAO_SAIDA) {
  const [montado, setMontado] = useState(aberto);
  const [saindo, setSaindo] = useState(false);

  useEffect(() => {
    if (aberto) {
      setMontado(true);
      setSaindo(false);
      return;
    }
    if (!montado) return;
    if (semMovimento()) {
      setMontado(false);
      return;
    }
    setSaindo(true);
    const timer = window.setTimeout(() => {
      setMontado(false);
      setSaindo(false);
    }, duracao);
    return () => window.clearTimeout(timer);
    // `montado` fica de fora de propósito: só a troca de `aberto` dispara.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, duracao]);

  return { montado, saindo };
}
