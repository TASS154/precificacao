import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInAnonymously } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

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
      if (auth.currentUser) return auth.currentUser.uid;
      const credencial = await signInAnonymously(auth);
      return credencial.user.uid;
    })().catch((erro) => {
      pedido = null; // deixa "Tentar de novo" refazer o login
      throw erro;
    });
  }
  return pedido;
}
