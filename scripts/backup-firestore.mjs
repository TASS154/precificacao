// Backup do catálogo do Firestore para backups/AAAA-MM-DD.json.
//
// Lê precificacao/catalogo e as subcoleções produtos, simulacoes e visitantes
// com o SDK web do Firebase (o mesmo do app, sem credencial de admin).
// A configuração é lida de src/firebase.ts para não haver duas cópias.
//
// Uso: npm run backup
//
// Atenção: o arquivo gerado contém os nomes guardados em visitantes (dado
// pessoal). A pasta backups/ está no .gitignore; não envie o arquivo a terceiros.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { initializeApp, deleteApp } from "firebase/app";
import {
  getFirestore,
  terminate,
  doc,
  getDoc,
  collection,
  getDocs,
  Timestamp,
} from "firebase/firestore";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const COLECAO = "precificacao";
const DOC = "catalogo";
const SUBCOLECOES = ["produtos", "simulacoes", "visitantes"];

async function lerConfig() {
  const fonte = await readFile(join(raiz, "src", "firebase.ts"), "utf8");
  const bloco = fonte.match(/const firebaseConfig = \{([\s\S]*?)\};/);
  if (!bloco) throw new Error("Não achei firebaseConfig em src/firebase.ts");
  const config = {};
  for (const [, chave, valor] of bloco[1].matchAll(/(\w+):\s*"([^"]*)"/g)) {
    config[chave] = valor;
  }
  if (!config.projectId) throw new Error("firebaseConfig sem projectId");
  return config;
}

// Timestamps viram texto ISO para o JSON ficar legível e restaurável.
function serializar(valor) {
  if (valor instanceof Timestamp) return { __timestamp: valor.toDate().toISOString() };
  if (Array.isArray(valor)) return valor.map(serializar);
  if (valor && typeof valor === "object") {
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, serializar(v)]));
  }
  return valor;
}

function dataDeHoje() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function main() {
  const config = await lerConfig();
  const app = initializeApp(config);
  const db = getFirestore(app);

  try {
    const estado = await getDoc(doc(db, COLECAO, DOC));
    const saida = {
      geradoEm: new Date().toISOString(),
      projectId: config.projectId,
      caminho: `${COLECAO}/${DOC}`,
      estado: estado.exists() ? serializar(estado.data()) : null,
    };

    for (const nome of SUBCOLECOES) {
      const snap = await getDocs(collection(db, COLECAO, DOC, nome));
      saida[nome] = snap.docs.map((d) => ({ id: d.id, dados: serializar(d.data()) }));
    }

    const pasta = join(raiz, "backups");
    await mkdir(pasta, { recursive: true });
    const arquivo = join(pasta, `${dataDeHoje()}.json`);
    await writeFile(arquivo, JSON.stringify(saida, null, 2) + "\n", "utf8");

    console.log(`Backup salvo em ${arquivo}`);
    console.log(`  estado: ${saida.estado ? "sim" : "não encontrado"}`);
    for (const nome of SUBCOLECOES) console.log(`  ${nome}: ${saida[nome].length}`);
  } finally {
    await terminate(db);
    await deleteApp(app);
  }
}

main().catch((erro) => {
  console.error("Falha no backup:", erro);
  process.exit(1);
});
