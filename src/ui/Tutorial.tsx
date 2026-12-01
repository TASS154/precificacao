import { useEffect, useState } from "react";
import type { ModoCusto } from "../domain/types";
import { marcarTutorialVisto, tutorialVisto } from "../tutorial";
import { useDialogo } from "./useDialogo";
import { type Aba } from "./Abas";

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
  {
    modo: "ideal",
    alvo: "modos",
    titulo: "Três contas",
    texto:
      "Preço descobre quanto cobrar para sobrar o lucro que você quer. Lucro parte de um preço já publicado e mostra o que resta. Custo junta os gastos de uma unidade.",
  },
  {
    modo: "ideal",
    alvo: "mercados",
    titulo: "Onde vende",
    texto: "Escolha a loja deste anúncio. Comissão, tarifa e frete mudam com a plataforma; o produto continua o mesmo.",
  },
  {
    modo: "ideal",
    alvo: "custo",
    titulo: "Custo e kit",
    texto:
      "Custo é o gasto de uma unidade, já com a embalagem dela. Quantidade é quantas peças vão juntas no anúncio. A tarifa da loja continua sendo de um item.",
  },
  {
    modo: "ideal",
    alvo: "embalagem",
    titulo: "Embalagem do kit",
    texto: "Se o conjunto gasta uma embalagem a mais, coloque só esse valor. Deixe vazio quando não houver.",
  },
  {
    modo: "ideal",
    alvo: "imposto",
    titulo: "Imposto desta conta",
    texto:
      "Escolha o tipo (já vem com uma alíquota sugerida) e ajuste se precisar. Imposto do item e da empresa são independentes; detalhes da empresa ficam em Guardar.",
  },
  {
    modo: "ideal",
    alvo: "taxas",
    titulo: "Taxas da loja",
    texto:
      "A tabela da plataforma já entra sozinha. O bloco fica fechado; abra a setinha só se a sua conta tiver outra comissão, tarifa ou frete.",
  },
  {
    modo: "ideal",
    alvo: "meta-lucro",
    titulo: "Lucro desejado",
    texto: "Quanto você quer ganhar nesta venda, em reais. O preço sobe até esse valor sobrar depois das taxas.",
  },
  {
    modo: "ideal",
    alvo: "meta-avancada",
    titulo: "Margem ou retorno",
    texto:
      "Margem é a fatia do preço que vira lucro. Retorno compara o lucro com o custo. Use um dos dois quando preferir percentual em vez de reais.",
  },
  {
    modo: "ideal",
    alvo: "promocao",
    titulo: "Descontos",
    texto:
      "Desconto da loja sai do seu preço, então o anúncio sobe para a meta continuar valendo. Desconto da plataforma fica anotado e não muda a comissão.",
  },
  {
    modo: "ideal",
    alvo: "despesas",
    titulo: "Gastos à parte",
    texto:
      "Ads, afiliados, comissão da loja ou antecipação, se existirem. Cada um pode ser um percentual ou um valor fixo, e você escolhe sobre o que ele incide.",
  },
  {
    modo: "ideal",
    alvo: "calcular",
    titulo: "Calcular o preço",
    texto: "Junta custo, taxas e lucro desejado e devolve o preço do anúncio.",
  },
  {
    modo: "ideal",
    alvo: "resultado",
    titulo: "O que aparece",
    texto:
      "Preço, repasse da plataforma e lucro ficam separados. Repasse é o que a loja devolve. Lucro ainda tira imposto, produto e gastos pagos por fora.",
  },
  {
    modo: "lucro",
    alvo: "anuncio",
    titulo: "Preço publicado",
    texto: "O valor que o cliente vê, antes do desconto da loja. Ao lado, o desconto que você banca e o desconto da plataforma.",
  },
  {
    modo: "lucro",
    alvo: "mercados",
    titulo: "A mesma loja",
    texto: "A plataforma desta venda. Trocar aqui muda as taxas usadas para ver o que sobra.",
  },
  {
    modo: "lucro",
    alvo: "custo",
    titulo: "Custo e kit",
    texto: "O gasto de uma unidade e quantas peças vão no anúncio. Sem o custo, o lucro não fecha.",
  },
  {
    modo: "lucro",
    alvo: "embalagem",
    titulo: "Embalagem do kit",
    texto: "Gasto extra só do conjunto. Vazio vale zero.",
  },
  {
    modo: "lucro",
    alvo: "imposto",
    titulo: "Imposto desta conta",
    texto: "Tipo e alíquota desta venda. CNPJ e base da empresa ficam em Guardar.",
  },
  {
    modo: "lucro",
    alvo: "taxas",
    titulo: "Taxas da loja",
    texto: "A tabela já calcula sozinha. Abra o menu só para sobrescrever comissão, tarifa ou frete da sua conta.",
  },
  {
    modo: "lucro",
    alvo: "meta-lucro",
    titulo: "Para comparar",
    texto: "Um lucro em reais só para ver se a venda chegou nele. Não muda o preço que você digitou.",
  },
  {
    modo: "lucro",
    alvo: "meta-avancada",
    titulo: "Margem ou retorno",
    texto: "A mesma comparação em percentual: sobre o preço da venda ou sobre o custo.",
  },
  {
    modo: "lucro",
    alvo: "despesas",
    titulo: "Gastos à parte",
    texto: "Ads, afiliados, comissão da loja ou antecipação entram no que sobra, se você usar.",
  },
  {
    modo: "lucro",
    alvo: "calcular",
    titulo: "Ver o lucro",
    texto: "Mostra o que resta desse preço depois das taxas, do imposto e do custo.",
  },
  {
    modo: "lucro",
    alvo: "resultado",
    titulo: "O que sobrou",
    texto: "Repasse da plataforma e lucro desta venda, lado a lado.",
  },
  {
    modo: "custo",
    alvo: "nome-produto",
    titulo: "Nome",
    texto: "Como você vai achar este produto depois, na lista.",
  },
  {
    modo: "custo",
    alvo: "composicao",
    titulo: "Como o custo é feito",
    texto:
      "Fabricação soma materiais. Revenda usa o preço de compra. Os dois juntos só quando o produto tem componentes e também uma compra. Não conte a mesma peça nas duas partes.",
  },
  {
    modo: "custo",
    alvo: "materiais",
    titulo: "Materiais",
    texto: "Cada linha é um material ou componente: o que é e quanto custa em uma unidade.",
    custoCompleto: true,
  },
  {
    modo: "custo",
    alvo: "aquisicao",
    titulo: "Compra",
    texto: "Quanto você paga para comprar uma unidade, quando o produto é revenda.",
    custoCompleto: true,
  },
  {
    modo: "custo",
    alvo: "outros",
    titulo: "Outros gastos",
    texto: "Mão de obra, serviço ou qualquer gasto que não seja material nem compra. Um valor por unidade.",
    custoCompleto: true,
  },
  {
    modo: "custo",
    alvo: "perda",
    titulo: "Perda e embalagem",
    texto: "Perda é o percentual que não vira venda, de zero até menos de 100. A embalagem entra depois, no valor de uma unidade.",
    custoCompleto: true,
  },
  {
    modo: "custo",
    alvo: "custo-resultado",
    titulo: "Custo da unidade",
    texto: "Salvar guarda o produto. Usar nas calculadoras leva esse custo para Preço e Lucro.",
    custoCompleto: true,
  },
  {
    modo: "custo",
    alvo: "guardar",
    titulo: "Guardar produto",
    texto: "Abre o que fica salvo: o item, o imposto só deste produto e o imposto da empresa.",
  },
  {
    modo: "custo",
    alvo: "guardar-item",
    titulo: "O item",
    texto: "Nome do produto e o custo de uma unidade, já com a embalagem.",
    guardar: "item",
  },
  {
    modo: "custo",
    alvo: "guardar-item-imposto",
    titulo: "Imposto do item",
    texto: "Escolha o tipo e a alíquota só deste produto. Use zero se ele não tiver imposto. Pode ser diferente do imposto da empresa.",
    guardar: "item-imposto",
  },
  {
    modo: "custo",
    alvo: "guardar-empresa",
    titulo: "Imposto da empresa",
    texto:
      "Escolha o tipo, o CNPJ se já tiver, a alíquota e se o imposto incide na venda ou na nota. Salvar na lista reaproveita isso em outros itens.",
    guardar: "empresa",
  },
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
  const [passo, setPasso] = useState(0);
  const dialogo = useDialogo<HTMLDivElement>(onFechar);
  const [caixa, setCaixa] = useState<{ top: number; left: number; width: number; height: number } | null>(null);

  const atual = PASSOS[passo] ?? null;

  useEffect(() => {
    if (!tutorialVisto()) marcarTutorialVisto();
  }, []);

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

  function avancar() {
    if (passo >= PASSOS.length - 1) onFechar();
    else setPasso((valor) => valor + 1);
  }

  const cartaoAbaixo = caixa ? caixa.top + caixa.height + 16 + 220 < window.innerHeight : true;
  const estiloFuro = caixa ? { top: caixa.top - 8, left: caixa.left - 8, width: caixa.width + 16, height: caixa.height + 16 } : undefined;

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-titulo" ref={dialogo} tabIndex={-1}>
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
                left: Math.min(Math.max(16, caixa.left), Math.max(16, window.innerWidth - 396)),
              }
            : undefined
        }
      >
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
      </div>
    </div>
  );
}
