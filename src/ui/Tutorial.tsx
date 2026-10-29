import { useEffect, useState } from "react";
import { nomeJaApresentado, registrarApresentacao } from "../nuvem";
import type { ModoCusto } from "../domain/types";
import { guardarVisitanteLocal, nomeCompleto, visitanteLocal } from "../visitante";
import { type Aba } from "./Abas";
import { Campo } from "./Campo";

type ParteGuardar = "item" | "item-imposto" | "empresa";

type Passo = {
  modo: Aba;
  alvo: string;
  titulo: string;
  texto: string;
  custoCompleto?: boolean;
  guardar?: ParteGuardar;
};

const PASSOS: Passo[] = [
  { modo: "ideal", alvo: "modos", titulo: "Modos", texto: "Preço, Lucro ou Custo." },
  { modo: "ideal", alvo: "mercados", titulo: "Plataforma", texto: "Shopee, Mercado Livre, TikTok Shop, Shein, Temu ou Magalu." },
  { modo: "ideal", alvo: "custo", titulo: "Custo e kit", texto: "Custo de uma unidade e quantas peças vão no anúncio." },
  { modo: "ideal", alvo: "embalagem", titulo: "Embalagem do kit", texto: "Gasto extra do conjunto. Vazio vale zero." },
  { modo: "ideal", alvo: "imposto", titulo: "Imposto em uso", texto: "Alíquota desta conta." },
  { modo: "ideal", alvo: "taxas", titulo: "Taxas", texto: "Comissão, tarifa, frete e o que a plataforma pedir. Vazio usa a tabela." },
  { modo: "ideal", alvo: "meta-lucro", titulo: "Lucro", texto: "Quanto quer lucrar nesta venda, em reais." },
  { modo: "ideal", alvo: "meta-avancada", titulo: "Margem e retorno", texto: "Margem sobre a venda ou retorno sobre o custo." },
  { modo: "ideal", alvo: "promocao", titulo: "Promoção", texto: "Desconto da loja e desconto da plataforma, em %." },
  { modo: "ideal", alvo: "despesas", titulo: "Outras despesas", texto: "Ads, afiliados, gestor ou antecipação." },
  { modo: "ideal", alvo: "calcular", titulo: "Calcular", texto: "Gera o preço do anúncio." },
  { modo: "ideal", alvo: "resultado", titulo: "Resultado", texto: "Preço, repasse e lucro." },
  { modo: "lucro", alvo: "anuncio", titulo: "Anúncio", texto: "Preço publicado, desconto da loja e desconto da plataforma." },
  { modo: "lucro", alvo: "mercados", titulo: "Plataforma", texto: "A mesma plataforma da venda." },
  { modo: "lucro", alvo: "custo", titulo: "Custo e kit", texto: "Custo de uma unidade e a quantidade do kit." },
  { modo: "lucro", alvo: "embalagem", titulo: "Embalagem do kit", texto: "Gasto extra do conjunto. Vazio vale zero." },
  { modo: "lucro", alvo: "imposto", titulo: "Imposto em uso", texto: "Alíquota desta conta." },
  { modo: "lucro", alvo: "taxas", titulo: "Taxas", texto: "Comissão, tarifa e frete desta plataforma." },
  { modo: "lucro", alvo: "meta-lucro", titulo: "Meta", texto: "Lucro para comparar com o que sobrou." },
  { modo: "lucro", alvo: "meta-avancada", titulo: "Margem e retorno", texto: "Margem sobre a venda ou retorno sobre o custo." },
  { modo: "lucro", alvo: "despesas", titulo: "Outras despesas", texto: "Ads, afiliados, gestor ou antecipação." },
  { modo: "lucro", alvo: "calcular", titulo: "Calcular", texto: "Mostra o que sobra desse preço." },
  { modo: "lucro", alvo: "resultado", titulo: "Resultado", texto: "Repasse e lucro desta venda." },
  { modo: "custo", alvo: "nome-produto", titulo: "Nome", texto: "Nome do produto." },
  { modo: "custo", alvo: "composicao", titulo: "Composição", texto: "Fabricação, revenda ou os dois." },
  { modo: "custo", alvo: "materiais", titulo: "Materiais", texto: "Descrição e valor de cada material, por unidade.", custoCompleto: true },
  { modo: "custo", alvo: "aquisicao", titulo: "Aquisição", texto: "Valor de compra da unidade.", custoCompleto: true },
  { modo: "custo", alvo: "outros", titulo: "Outros custos", texto: "Mão de obra e outros gastos, por unidade.", custoCompleto: true },
  { modo: "custo", alvo: "perda", titulo: "Perda e embalagem", texto: "Perda em % e embalagem da unidade.", custoCompleto: true },
  { modo: "custo", alvo: "custo-resultado", titulo: "Custo unitário", texto: "Salve o produto ou leve este custo para o Preço.", custoCompleto: true },
  { modo: "custo", alvo: "guardar", titulo: "Guardar", texto: "Item, imposto do item e imposto da empresa." },
  { modo: "custo", alvo: "guardar-item", titulo: "Item", texto: "Nome e custo para guardar.", guardar: "item" },
  { modo: "custo", alvo: "guardar-item-imposto", titulo: "Imposto do item", texto: "Alíquota deste item. Zero se não houver.", guardar: "item-imposto" },
  { modo: "custo", alvo: "guardar-empresa", titulo: "Imposto da empresa", texto: "Nome, CNPJ, alíquota e base: venda ou nota.", guardar: "empresa" },
];

export function Tutorial({
  modo,
  custoModo,
  guardarParte,
  onModo,
  onCustoCompleto,
  onGuardar,
  onDestacar,
  onFechar,
  manual = false,
}: {
  modo: Aba;
  custoModo: ModoCusto;
  guardarParte: ParteGuardar | null;
  onModo: (aba: Aba) => void;
  onCustoCompleto: () => void;
  onGuardar: (parte: ParteGuardar | null) => void;
  onDestacar: (alvo: string | null) => void;
  onFechar: () => void;
  manual?: boolean;
}) {
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState("");
  const [passo, setPasso] = useState(() => (manual && visitanteLocal() ? 0 : -1));
  const [caixa, setCaixa] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const [aguardando, setAguardando] = useState(false);

  const atual = passo >= 0 ? PASSOS[passo] : null;

  useEffect(() => {
    if (passo < 0) return;
    const passoAtual = PASSOS[passo];
    onModo(passoAtual.modo);
    onDestacar(passoAtual.alvo);
    if (passoAtual.custoCompleto) onCustoCompleto();
    onGuardar(passoAtual.guardar ?? null);
  }, [passo]);

  useEffect(() => {
    if (passo < 0) return;
    const alvoId = PASSOS[passo].alvo;
    let parado = false;

    function medir() {
      const elemento = document.querySelector(`[data-tour="${alvoId}"]`);
      if (!elemento) return false;
      const rect = elemento.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return false;
      setCaixa({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
      return true;
    }

    function ir() {
      if (parado) return;
      const elemento = document.querySelector(`[data-tour="${alvoId}"]`);
      if (!elemento) return;
      const details = elemento.closest("details");
      if (details && !details.open) details.open = true;
      elemento.scrollIntoView({ block: "center", inline: "nearest" });
      window.requestAnimationFrame(() => medir());
    }

    const cedo = window.setTimeout(ir, 40);
    const tarde = window.setTimeout(ir, 520);
    function aoMover() {
      medir();
    }
    window.addEventListener("resize", aoMover);
    window.addEventListener("scroll", aoMover, true);
    return () => {
      parado = true;
      window.clearTimeout(cedo);
      window.clearTimeout(tarde);
      window.removeEventListener("resize", aoMover);
      window.removeEventListener("scroll", aoMover, true);
    };
  }, [passo, modo, custoModo, guardarParte]);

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
      if (conhecido && !manual) {
        onFechar();
        return;
      }
      if (!conhecido) await registrarApresentacao(limpo);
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

  const cartaoAbaixo = caixa ? caixa.top + caixa.height + 16 + 168 < window.innerHeight : true;
  const estiloFuro = caixa
    ? { top: caixa.top - 8, left: caixa.left - 8, width: caixa.width + 16, height: caixa.height + 16 }
    : undefined;

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-titulo">
      <div className="tour-velo" style={caixa ? { background: "transparent" } : undefined} />
      {estiloFuro ? (
        <>
          <div className="tour-furo" style={estiloFuro} />
          <div className="tour-anel" style={estiloFuro} />
        </>
      ) : null}
      <div
        className={caixa ? "tour-cartao ancorado" : "tour-cartao"}
        style={
          caixa
            ? {
                top: cartaoAbaixo ? caixa.top + caixa.height + 14 : undefined,
                bottom: cartaoAbaixo ? undefined : window.innerHeight - caixa.top + 14,
                left: Math.min(Math.max(16, caixa.left), Math.max(16, window.innerWidth - 336)),
              }
            : undefined
        }
      >
        {passo < 0 ? (
          <>
            <h2 id="tour-titulo">Seu nome</h2>
            <Campo label="Nome completo" value={nome} onChange={setNome} inputMode="text" />
            {erro ? <p className="nota">{erro}</p> : null}
            <button type="button" className="primario" onClick={continuarNome} disabled={aguardando}>
              {aguardando ? "Salvando…" : "Continuar"}
            </button>
          </>
        ) : (
          <div className="painel-troca" key={passo}>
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
          </div>
        )}
      </div>
    </div>
  );
}
