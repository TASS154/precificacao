import { useEffect, useState } from "react";
import { usePresenca } from "./usePresenca";

export type Desfazer = { texto: string; acao: () => void };

const DURACAO_AVISO = 3400;
const DURACAO_DESFAZER = 6000;

/** Aviso curto (some sozinho) e aviso com "Desfazer" (fica 6 s). */
export function useAvisos() {
  const [aviso, setAviso] = useState<{ texto: string; id: number } | null>(null);
  const [desfazer, setDesfazer] = useState<(Desfazer & { id: number }) | null>(null);

  useEffect(() => {
    if (!aviso) return;
    const timer = window.setTimeout(() => setAviso(null), DURACAO_AVISO);
    return () => window.clearTimeout(timer);
  }, [aviso]);

  useEffect(() => {
    if (!desfazer) return;
    const timer = window.setTimeout(() => setDesfazer(null), DURACAO_DESFAZER);
    return () => window.clearTimeout(timer);
  }, [desfazer]);

  return {
    aviso,
    desfazer,
    avisar: (texto: string) => setAviso({ texto, id: Date.now() }),
    oferecerDesfazer: (item: Desfazer) => setDesfazer({ ...item, id: Date.now() }),
    fecharDesfazer: () => setDesfazer(null),
  };
}

/**
 * Pilha de avisos no topo. Entram descendo e saem subindo; o "Desfazer" tem
 * prioridade sobre o aviso comum.
 */
export function Avisos({
  aviso,
  desfazer,
  onDesfazer,
}: {
  aviso: { texto: string; id: number } | null;
  desfazer: (Desfazer & { id: number }) | null;
  onDesfazer: () => void;
}) {
  const atual = desfazer ?? aviso;
  // Guarda o último conteúdo para a saída animar com o texto ainda na tela.
  const [ultimo, setUltimo] = useState(atual);
  useEffect(() => {
    if (atual) setUltimo(atual);
  }, [atual]);
  const { montado, saindo } = usePresenca(atual != null);
  const mostrar = atual ?? ultimo;
  if (!montado || !mostrar) return null;
  const comDesfazer = "acao" in mostrar;

  return (
    <div className={saindo ? "toast saindo" : "toast"} role="status" aria-live="polite" key={mostrar.id}>
      <span>{mostrar.texto}</span>
      {comDesfazer ? (
        <button type="button" className="texto" onClick={onDesfazer} disabled={saindo}>
          Desfazer
        </button>
      ) : null}
    </div>
  );
}
