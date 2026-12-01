import { useEffect, useState } from "react";
import type { Aba } from "./Abas";

const ORDEM: Aba[] = ["ideal", "lucro", "custo"];
/** Igual à duração de .modo-palco.sai no CSS. */
const SAIDA = 160;

/**
 * Troca de calculadora com transição: a tela atual sai para um lado e a
 * nova entra do outro, conforme a ordem Preço → Lucro → Custo.
 */
export function useTrocaDeAba(inicial: Aba) {
  const [aba, setAba] = useState<Aba>(inicial);
  const [visivel, setVisivel] = useState<Aba>(inicial);
  // "inicio": primeira tela, só surge; o deslize fica para as trocas.
  const [fase, setFase] = useState<"inicio" | "entra" | "sai">("inicio");
  const [sentido, setSentido] = useState<"avanca" | "volta">("avanca");

  useEffect(() => {
    if (aba === visivel) return;
    setSentido(ORDEM.indexOf(aba) >= ORDEM.indexOf(visivel) ? "avanca" : "volta");
    setFase("sai");
    const timer = window.setTimeout(() => {
      setVisivel(aba);
      setFase("entra");
    }, SAIDA);
    return () => window.clearTimeout(timer);
  }, [aba, visivel]);

  return { aba, setAba, visivel, classe: `modo-palco ${fase} ${sentido}` };
}
