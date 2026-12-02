// Desenha o resumo como uma imagem PNG (sem biblioteca: só <canvas>).
import type { ResumoCompartilhar } from "../domain/compartilhar";

const LARGURA = 900;
const MARGEM = 56;

function quebrar(contexto: CanvasRenderingContext2D, texto: string, largura: number): string[] {
  const palavras = texto.split(" ");
  const linhas: string[] = [];
  let atual = "";
  for (const palavra of palavras) {
    const tentativa = atual ? `${atual} ${palavra}` : palavra;
    if (contexto.measureText(tentativa).width > largura && atual) {
      linhas.push(atual);
      atual = palavra;
    } else {
      atual = tentativa;
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

export async function desenharCartao(resumo: ResumoCompartilhar): Promise<Blob> {
  const medida = document.createElement("canvas").getContext("2d");
  if (!medida) throw new Error("Este navegador não consegue desenhar a imagem.");
  const fonte = "system-ui, -apple-system, 'Segoe UI', sans-serif";

  medida.font = `700 44px ${fonte}`;
  const titulo = quebrar(medida, resumo.titulo, LARGURA - MARGEM * 2).slice(0, 2);
  const alturaLinhas = resumo.linhas.length ? 70 + resumo.linhas.length * 44 : 0;
  const altura = MARGEM + titulo.length * 54 + 40 + 130 + Math.ceil(resumo.metricas.length / 2) * 96 + alturaLinhas + MARGEM;

  const tela = document.createElement("canvas");
  tela.width = LARGURA;
  tela.height = altura;
  const c = tela.getContext("2d");
  if (!c) throw new Error("Este navegador não consegue desenhar a imagem.");

  c.fillStyle = "#f3efe8";
  c.fillRect(0, 0, LARGURA, altura);
  c.fillStyle = "#fffdf9";
  c.beginPath();
  c.roundRect(24, 24, LARGURA - 48, altura - 48, 28);
  c.fill();

  let y = MARGEM + 24;
  c.fillStyle = "#3f291c";
  c.font = `700 44px ${fonte}`;
  c.textBaseline = "top";
  for (const linha of titulo) {
    c.fillText(linha, MARGEM, y);
    y += 54;
  }
  c.fillStyle = "#8a5a3a";
  c.font = `500 28px ${fonte}`;
  c.fillText(resumo.subtitulo, MARGEM, y);
  y += 56;

  c.fillStyle = "#6b5646";
  c.font = `500 26px ${fonte}`;
  c.fillText(resumo.destaque.rotulo.toUpperCase(), MARGEM, y);
  c.fillStyle = "#3f291c";
  c.font = `800 80px ${fonte}`;
  c.fillText(resumo.destaque.valor, MARGEM, y + 36);
  y += 150;

  const coluna = (LARGURA - MARGEM * 2) / 2;
  resumo.metricas.forEach((item, indice) => {
    const x = MARGEM + (indice % 2) * coluna;
    const linhaY = y + Math.floor(indice / 2) * 96;
    c.fillStyle = "#6b5646";
    c.font = `500 24px ${fonte}`;
    c.fillText(item.rotulo, x, linhaY);
    c.fillStyle = "#3f291c";
    c.font = `700 38px ${fonte}`;
    c.fillText(item.valor, x, linhaY + 32);
  });
  y += Math.ceil(resumo.metricas.length / 2) * 96;

  if (resumo.linhas.length) {
    y += 8;
    c.strokeStyle = "#e5d9cc";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(MARGEM, y);
    c.lineTo(LARGURA - MARGEM, y);
    c.stroke();
    y += 28;
    c.font = `500 26px ${fonte}`;
    for (const item of resumo.linhas) {
      c.fillStyle = "#6b5646";
      c.textAlign = "left";
      c.fillText(item.rotulo, MARGEM, y);
      c.fillStyle = "#3f291c";
      c.textAlign = "right";
      c.fillText(item.valor, LARGURA - MARGEM, y);
      y += 44;
    }
  }

  return new Promise((resolver, rejeitar) => {
    tela.toBlob((blob) => (blob ? resolver(blob) : rejeitar(new Error("Não foi possível gerar a imagem."))), "image/png");
  });
}
