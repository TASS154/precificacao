// Gera as funções de lista de firestore.rules (validação de todos os itens).
//
// As regras não têm laço, então cada posição é escrita à mão. A cadeia é
// aninhada: "(tamanho == i || (item(i) && ...))" para no fim da lista, e uma
// lista vazia custa uma comparação, em vez de testar todas as posições.
// O compilador recusa aninhar muito ("Expression is too complex"), então a
// cadeia é quebrada em blocos de 20 posições.
//
// Uso: node scripts/gerar-listas-regras.mjs  → cole a saída em firestore.rules
// entre os marcadores "LISTAS GERADAS".

// Só as listas cujos itens cabem no orçamento são geradas aqui; as demais
// são validadas pelo tamanho (listaAte) e o formato dos itens fica no app.
const LISTAS = [["listaImpostosNumero", "impostoNumeroValido", 10]];
const BLOCO = 20;
const ind = "    ";

function bloco(item, inicio, fim, n) {
  // posições inicio..fim-1; a última posição do bloco fecha a cadeia
  const linhas = [];
  for (let i = inicio; i < fim - 1; i++) linhas.push(`${ind}    && (lista.size() == ${i} || (${item}(lista[${i}])`);
  linhas.push(`${ind}    && (lista.size() == ${fim - 1} || ${item}(lista[${fim - 1}])${"))".repeat(fim - 1 - inicio)})`);
  return linhas;
}

const saida = [];
for (const [nome, item, n, minimo = 0] of LISTAS) {
  const linhas = [`${ind}function ${nome}(lista) {`, `${ind}  return lista is list`, `${ind}    && lista.size() <= ${n}`];
  if (minimo) linhas.push(`${ind}    && lista.size() >= ${minimo}`);
  for (let inicio = 0; inicio < n; inicio += BLOCO) {
    const fim = Math.min(n, inicio + BLOCO);
    const partes = bloco(item, inicio, fim, n);
    if (inicio === 0) linhas.push(...partes);
    else {
      // bloco seguinte só é avaliado se a lista passa do anterior
      partes[0] = partes[0].replace(`&& (lista.size() == ${inicio} ||`, `&& (lista.size() <= ${inicio} ||`);
      linhas.push(...partes);
    }
  }
  linhas[linhas.length - 1] += ";";
  linhas.push(`${ind}}`);
  saida.push(linhas.join("\n"));
}
console.log(saida.join("\n\n"));
