import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInAnonymously, signOut } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { sessaoInvalida } from "./sessao";

const firebaseConfig = {
  apiKey: "AIzaSyDLWFQbzx9cR8-avRx9mjZP--qMWELN30w",
  authDomain: "ak-reis-prime.firebaseapp.com",
  projectId: "ak-reis-prime",
  storageBucket: "ak-reis-prime.firebasestorage.app",
  messagingSenderId: "655390710379",
  appId: "1:655390710379:web:afeae261ee5205dfbf6f2e",
  measurementId: "G-FFRK5FBXGZ",
};

export const firebaseApp = initializeApp(firebaseConfig);
// persistentLocalCache (cache do Firestore em IndexedDB) fica DESLIGADO, de
// propósito (Fase 4, 11/2026):
//   - O app já guarda uma cópia completa no aparelho (localStorage, storage.ts)
//     e mescla com a nuvem ao abrir. Um segundo cache não acrescenta nada.
//   - Com o cache, getDoc/getDocs sem rede devolvem dados do cache em vez de
//     falhar. A abertura trataria uma cópia velha como "leitura da nuvem
//     bem-sucedida" e anularia a proteção da Fase 1 (só sincronizar depois de
//     ler a nuvem de verdade).
//   - Escritas feitas sem rede já ficam na fila em memória do SDK e saem
//     quando a conexão volta; o indicador mostra "Sem conexão — salvo no aparelho".
//   - Com várias abas, o cache exige persistentMultipleTabManager, mais um
//     ponto de falha (IndexedDB bloqueado em modo privado de alguns navegadores).
export const db = getFirestore(firebaseApp);
export const auth = getAuth(firebaseApp);

// npm run dev:emulador → app ligado aos emuladores locais (nada vai para a nuvem real).
if (import.meta.env.VITE_EMULADOR === "1") {
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
}

let pedido: Promise<string> | null = null;

/**
 * uid do usuário anônimo deste navegador. Entra na primeira chamada e reaproveita
 * a sessão salva pelo Firebase nas próximas. Toda leitura e escrita na nuvem
 * passa por aqui antes.
 */
export function garantirUsuario(): Promise<string> {
  if (!pedido) {
    pedido = (async () => {
      await auth.authStateReady();
      const atual = auth.currentUser;
      if (atual) {
        try {
          // Confere se a sessão salva ainda vale (usuário pode ter sido apagado
          // no console ou revogado). Sem isso o app ficaria preso no aviso de
          // erro, porque "Tentar de novo" reusaria a mesma sessão inválida.
          await atual.getIdToken();
          return atual.uid;
        } catch (erro) {
          if (!sessaoInvalida(erro)) throw erro; // erro de rede: mantém o usuário
          await signOut(auth);
        }
      }
      const credencial = await signInAnonymously(auth);
      return credencial.user.uid;
    })().catch((erro) => {
      pedido = null; // deixa "Tentar de novo" refazer o login
      throw erro;
    });
  }
  return pedido;
}
