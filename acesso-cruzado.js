// Acesso cruzado entre o Livro de Processos e o Processos Pessoais.
// Cada sistema só mostra os seus processos. Quem digita a MESMA senha que usa
// para entrar no sistema libera (nesta aba do navegador) a busca nos processos
// do outro sistema. A senha é conferida pelo próprio login do Firebase; nada é guardado.
// Este arquivo é igual nos dois repositórios; só muda SISTEMA e NOME_OUTRO.
import { EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { auth } from "./firebase-config";

export const SISTEMA = "pessoal";
export const NOME_OUTRO = "Livro de Processos";

export function ehDoMeuSistema(p) {
  return SISTEMA === "pessoal" ? p.classification === "pessoal" : p.classification !== "pessoal";
}

// Devolve "ok", "errada" ou "erro" (sem internet / muitas tentativas).
export async function conferirSenha(senha) {
  const u = auth.currentUser;
  if (!u || !u.email) return "erro";
  try {
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, senha));
    return "ok";
  } catch (e) {
    const c = (e && e.code) || "";
    if (c === "auth/network-request-failed" || c === "auth/too-many-requests") return "erro";
    return "errada";
  }
}

export function estaLiberado() {
  try { return sessionStorage.getItem("acessoCruzado") === "1"; } catch (e) { return false; }
}

export function guardarLiberado(v) {
  try { v ? sessionStorage.setItem("acessoCruzado", "1") : sessionStorage.removeItem("acessoCruzado"); } catch (e) {}
}
