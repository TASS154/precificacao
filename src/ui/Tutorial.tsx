import { useEffect, useState } from "react";
import { nomeJaApresentado, registrarApresentacao } from "../nuvem";
import { guardarVisitanteLocal, nomeCompleto } from "../visitante";
import { Campo } from "./Campo";

const PASSOS = [
  {
    alvo: "modos",
    titulo: "Três modos",
    texto: "Preço descobre quanto cobrar para chegar na meta. Lucro mostra o que sobra de um preço. Custo monta o valor de uma unidade.",
  },
  {
    alvo: "mercados",
    titulo: "Um marketplace por vez",
    texto: "Escolha a plataforma. As taxas mudam, e o produto continua o mesmo.",
  },
  {
    alvo: "custo",
    titulo: "Custo do que você vende",
    texto: "Informe o custo de uma unidade, quantas peças vão no kit e a embalagem extra do conjunto.",
  },
  {
    alvo: "guardar",
    titulo: "O botão +",
    texto: "Aqui ficam três partes: o item, o imposto deste item e o imposto da empresa, com nome, CNPJ, alíquota e base tributável.",
  },
  {
    alvo: "resultado",
    titulo: "O resultado",
    texto: "Depois de calcular, o preço, o repasse da plataforma e o lucro aparecem separados neste lado.",
  },
];

export function Tutorial({ onFechar }: { onFechar: () => void }) {
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState("");
  const [passo, setPasso] = useState(-1);
  const [caixa, setCaixa] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const [aguardando, setAguardando] = useState(false);

  const atual = passo >= 0 ? PASSOS[passo] : null;

  useEffect(() => {
    if (passo < 0) return;
    const alvoId = PASSOS[passo].alvo;
    document.querySelector(`[data-tour="${alvoId}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    function medir() {
      const elemento = document.querySelector(`[data-tour="${alvoId}"]`);
      if (!elemento) {
        setCaixa(null);
        return;
      }
      const rect = elemento.getBoundingClientRect();
      setCaixa({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
    }
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [passo]);

  async function continuarNome() {
    const limpo = nome.trim().replace(/\s+/g, " ");
    if (!nomeCompleto(limpo)) {
      setErro("Escreva o nome e o sobrenome.");
      return;
    }
    setAguardando(true);
    setErro("");
    try {
      const conhecido = await nomeJaApresentado(limpo);
      guardarVisitanteLocal(limpo);
      if (conhecido) {
        onFechar();
        return;
      }
      await registrarApresentacao(limpo);
      setPasso(0);
    } catch {
      guardarVisitanteLocal(limpo);
      setPasso(0);
    } finally {
      setAguardando(false);
    }
  }

  function avancar() {
    if (passo >= PASSOS.length - 1) onFechar();
    else setPasso((valor) => valor + 1);
  }

  const cartaoAbaixo = caixa ? caixa.top + caixa.height + 16 + 180 < window.innerHeight : true;

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-titulo">
      <div className="tour-velo" style={caixa ? { background: "transparent" } : undefined} />
      {caixa ? <div className="tour-furo" style={{ top: caixa.top - 6, left: caixa.left - 6, width: caixa.width + 12, height: caixa.height + 12 }} /> : null}
      <div
        className={caixa ? "tour-cartao ancorado" : "tour-cartao"}
        style={
          caixa
            ? {
                top: cartaoAbaixo ? caixa.top + caixa.height + 14 : undefined,
                bottom: cartaoAbaixo ? undefined : window.innerHeight - caixa.top + 14,
                left: Math.min(Math.max(16, caixa.left), window.innerWidth - 336),
              }
            : undefined
        }
      >
        {passo < 0 ? (
          <>
            <h2 id="tour-titulo">Antes de começar</h2>
            <p className="intro">Diga seu nome completo. Ele fica salvo para a apresentação não se repetir.</p>
            <Campo label="Nome completo" value={nome} onChange={setNome} inputMode="text" />
            {erro ? <p className="nota">{erro}</p> : null}
            <button type="button" className="primario" onClick={continuarNome} disabled={aguardando}>
              {aguardando ? "Salvando…" : "Continuar"}
            </button>
          </>
        ) : (
          <>
            <p className="kicker">
              {passo + 1} de {PASSOS.length}
            </p>
            <h2 id="tour-titulo">{atual?.titulo}</h2>
            <p className="intro">{atual?.texto}</p>
            <div className="linha-acoes">
              <button type="button" className="secundario" onClick={onFechar}>
                Pular
              </button>
              <button type="button" className="primario" onClick={avancar}>
                {passo >= PASSOS.length - 1 ? "Começar" : "Próximo"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
