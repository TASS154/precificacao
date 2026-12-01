import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { BancoLocal } from "../domain/types";
import { mesclarBancos } from "../domain/mescla";
import { carregarNuvem, salvarNuvem, textoIgnorados } from "../nuvemSobDemanda";

export type EstadoNuvem = "carregando" | "erro" | "pronta";
export type Sincronia = "salvo" | "salvando" | "offline" | null;

/**
 * Leitura inicial e salvamento automático na nuvem.
 *
 * "pronta" só depois de uma leitura bem-sucedida: sem isso o autosave
 * espelharia um aparelho desatualizado e apagaria o catálogo. Mudanças feitas
 * durante a leitura (ou uma falha dela) são do usuário e entram na mescla.
 */
export function useNuvem(banco: BancoLocal, setBanco: Dispatch<SetStateAction<BancoLocal>>, avisar: (texto: string) => void) {
  const [nuvem, setNuvem] = useState<EstadoNuvem>("carregando");
  const [sincronia, setSincronia] = useState<Sincronia>(null);
  const bancoRef = useRef(banco);
  bancoRef.current = banco;
  const bancoDaAbertura = useRef(banco);
  const avisarRef = useRef(avisar);
  avisarRef.current = avisar;
  const pronta = nuvem === "pronta";

  function carregar() {
    let ativo = true;
    const naCarga = bancoDaAbertura.current;
    setNuvem("carregando");
    carregarNuvem()
      .then(async (carga) => {
        if (!ativo) return;
        if (!carga) {
          const { ignorados } = await salvarNuvem(bancoRef.current);
          if (ignorados.length) avisarRef.current(textoIgnorados(ignorados));
        } else {
          setBanco((atual) =>
            mesclarBancos(atual, carga.banco, {
              manterFormulario: atual.formulario !== naCarga.formulario,
              manterPreferencias: atual.preferencias !== naCarga.preferencias,
            }),
          );
        }
        if (ativo) setNuvem("pronta");
      })
      .catch((erro) => {
        console.error("Falha ao carregar a nuvem", erro);
        if (ativo) setNuvem("erro");
      });
    return () => {
      ativo = false;
    };
  }

  // Sem rede o Firestore não rejeita a escrita: ele guarda e espera a conexão
  // voltar. Por isso "sem conexão" vem do navegador ou da demora, não do erro.
  function sincronizar(atual: BancoLocal = bancoRef.current) {
    setSincronia(navigator.onLine ? "salvando" : "offline");
    const demora = window.setTimeout(() => setSincronia("offline"), 12000);
    salvarNuvem(atual)
      .then(({ ignorados }) => {
        if (ignorados.length) avisarRef.current(textoIgnorados(ignorados));
        // Só marca "Salvo" se nada mudou enquanto salvava.
        setSincronia(bancoRef.current === atual ? "salvo" : "salvando");
      })
      .catch((erro) => {
        console.error("Falha ao salvar na nuvem", erro);
        setSincronia("offline");
      })
      .finally(() => window.clearTimeout(demora));
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => carregar(), []);

  useEffect(() => {
    if (!pronta) return;
    const timer = window.setTimeout(() => sincronizar(banco), 700);
    return () => window.clearTimeout(timer);
  }, [banco, pronta]);

  useEffect(() => {
    if (!pronta) return;
    const voltar = () => sincronizar();
    window.addEventListener("online", voltar);
    return () => window.removeEventListener("online", voltar);
  }, [pronta]);

  return { nuvem, sincronia: pronta ? sincronia : null, carregar, sincronizar };
}
