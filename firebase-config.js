// Configuração central do Firebase para o Livro de Processos.
//
// Em desenvolvimento (USE_EMULATOR = true), o app conecta no emulador local
// do Firestore/Auth, então nada aqui toca dados reais de produção.
// Antes de publicar de vez, troque USE_EMULATOR para false e preencha
// firebaseConfig com os dados do projeto (Configurações do projeto > Config do SDK).

import { initializeApp } from "firebase/app";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getAuth, connectAuthEmulator } from "firebase/auth";

const USE_EMULATOR = false; // false = conecta no projeto real do Firebase (livro-de-processos-742e4)

// Preencha estes valores com os dados do SEU projeto: no Firebase Console,
// vá em ⚙️ Configurações do projeto (canto superior esquerdo) > aba "Geral" >
// role até "Seus apps" > clique no app da Web (ou crie um com "Adicionar app" > ícone </>) >
// copie os valores mostrados em "firebaseConfig".
const firebaseConfig = {
  apiKey: "AIzaSyAndkHeLZVaELaQYuhfU8ymDiqAY6wdb9w",
  authDomain: "livro-de-processos-742e4.firebaseapp.com",
  projectId: "livro-de-processos-742e4",
  storageBucket: "livro-de-processos-742e4.firebasestorage.app",
  messagingSenderId: "265317364253",
  appId: "1:265317364253:web:a6d45e37c1eddbe13a0cf4",
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export { firebaseConfig };

if (USE_EMULATOR) {
  // Só conecta uma vez (React em dev pode rodar este módulo mais de uma vez)
  if (!globalThis.__FIRESTORE_EMULATOR_CONNECTED__) {
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    globalThis.__FIRESTORE_EMULATOR_CONNECTED__ = true;
  }
}
