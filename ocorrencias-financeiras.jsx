// Painel "Ocorrências financeiras" para dentro do ProcessDetail do Livro de Processos.
// Mostra o MESMO registro criado no Livro Caixa (coleção ocorrencias_financeiras) — sem cópia.
// Usa as mesmas regras (oc-core.js) das duas pontas. Uso dentro do ProcessDetail:
//   <OcorrenciasFinanceirasPanel db={db} processo={processo} currentUser={currentUser} caixaBaseUrl="https://SEU-LIVRO-CAIXA/" />
// `db` = instância do Firestore modular já usada pelo app. Nenhuma decisão aqui altera lançamentos do Caixa.
import React, { useEffect, useState } from "react";
import { collection, doc, onSnapshot, query, where, runTransaction, getDocs, orderBy } from "firebase/firestore";
import { db as dbApp, auth } from "./firebase-config";
import { OC_ESTADOS, OC_TIPOS_ACAO, OC_TIPOS_ANDAMENTO, OC_TIPOS_LIVRES, OC_ACOES, OC_PERMISSAO_ACAO } from "./oc-core.js";

const COL = "ocorrencias_financeiras";
const novoId = () => "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
// no Livro de Processos: decidir/alterar/anular/encerrar/reabrir = administrador; demais ações = qualquer usuário logado
export const podeNoProcessos = (user, acao) => !!user && (["decidir_ocorrencia"].includes(OC_PERMISSAO_ACAO[acao]) ? user.role === "admin" : true);

export async function executarAcaoOcorrencia(db, docId, acao, inp, user) {
  const fn = OC_ACOES[acao];
  if (!fn) return { ok: false, erro: "Ação desconhecida" };
  if (!podeNoProcessos(user, acao)) return { ok: false, erro: "Sem permissão para esta ação." };
  const ref = doc(db, COL, docId);
  try {
    const rep = await runTransaction(db, async (tx) => {
      const s = await tx.get(ref);
      if (!s.exists()) throw { regra: "Ocorrência não encontrada." };
      const aRef = doc(db, COL, docId, "andamentos", inp.andId);
      if ((await tx.get(aRef)).exists()) return true;
      const r = fn(s.data(), inp, { nome: user.name || user.email, email: user.email || "" }, new Date().toISOString(), "livro-processos");
      if (!r.ok) throw { regra: r.erro };
      tx.update(ref, r.docPatch); tx.set(aRef, r.andamento);
      return false;
    });
    return { ok: true, repetido: rep };
  } catch (e) { return { ok: false, erro: e.regra || (e.code === "permission-denied" ? "Sem permissão no Firestore (regras de segurança)." : e.message || "Falha ao gravar") }; }
}
// busca por número (para plugar no QuickSearchModal): devolve [{id, codigo, titulo, processoId, estado}]
export async function buscarOcorrencias(db, texto) {
  const t = String(texto || "").trim().toLowerCase(); if (!t) return [];
  const snap = await getDocs(query(collection(db, COL), orderBy("numero", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => [d.codigo, d.titulo, d.processoNumero].join(" ").toLowerCase().includes(t));
}
const CAMPOS = {
  andamento: [["tipo", "Tipo", "sel", OC_TIPOS_LIVRES.map((k) => [k, OC_TIPOS_ANDAMENTO[k]])], ["texto", "Conteúdo *", "area"], ["url", "Link da evidência", "txt"]],
  responsavel: [["nome", "Novo responsável *", "txt"], ["motivo", "Motivo", "txt"]],
  decidir: [["decisao", "Decisão *", "area"], ["fundamentacao", "Fundamentação *", "area"], ["tipoAcao", "Ação decorrente", "sel", Object.entries(OC_TIPOS_ACAO)], ["proximaAcao", "Próxima ação", "txt"]],
  alterar_decisao: [["decisao", "Nova decisão *", "area"], ["fundamentacao", "Fundamentação *", "area"], ["tipoAcao", "Ação decorrente", "sel", Object.entries(OC_TIPOS_ACAO)], ["proximaAcao", "Próxima ação", "txt"], ["motivo", "Motivo da alteração *", "area"]],
  anular_decisao: [["motivo", "Motivo da anulação *", "area"]],
  iniciar_execucao: [["observacao", "Observação", "txt"]],
  concluir_execucao: [["observacao", "O que foi efetivamente executado *", "area"]],
  encerrar: [["motivo", "Motivo do encerramento *", "area"]],
  reabrir: [["motivo", "Motivo da reabertura *", "area"]],
};
const ROTULO = { andamento: "＋ Andamento", responsavel: "Trocar responsável", decidir: "⚖ Registrar decisão", alterar_decisao: "Alterar decisão", anular_decisao: "Anular decisão", iniciar_execucao: "▶ Iniciar execução", concluir_execucao: "✓ Concluir execução", encerrar: "Encerrar", reabrir: "Reabrir" };
function acoesDisponiveis(d, user) {
  const a = [];
  const aberta = ["aberta", "em_analise", "aguardando_informacao"].includes(d.estado);
  if (d.estado !== "encerrada") a.push("andamento", "responsavel");
  if (aberta) a.push("decidir");
  if (["decisao_tomada", "em_execucao"].includes(d.estado)) a.push("alterar_decisao", "anular_decisao", "concluir_execucao");
  if (d.estado === "decisao_tomada") a.push("iniciar_execucao");
  if (["resolvida", "encerrada"].includes(d.estado)) a.push("reabrir");
  if (aberta || d.estado === "resolvida") a.push("encerrar");
  return a.filter((x) => podeNoProcessos(user, x));
}
function Formulario({ db, d, acao, user, onFim }) {
  const [v, setV] = useState(() => Object.fromEntries(CAMPOS[acao].filter((c) => c[2] === "sel").map((c) => [c[0], c[3][0][0]]))); const [erro, setErro] = useState(""); const [env, setEnv] = useState(false); const [andId] = useState(novoId);
  const enviar = async () => { setEnv(true); setErro(""); const r = await executarAcaoOcorrencia(db, d.id, acao, { andId, ...v }, user); setEnv(false); if (r.ok) onFim(); else setErro(r.erro); };
  return (<div data-testid="oc-form" style={{ border: "1px solid #ccc", padding: 8, margin: "8px 0" }}>
    <b>{ROTULO[acao]}</b>
    {acao === "decidir" && <div style={{ fontSize: 12 }}>Registrar a decisão não altera nenhum lançamento do Livro Caixa.</div>}
    {CAMPOS[acao].map(([k, rot, t, ops]) => (<label key={k} style={{ display: "block", marginTop: 4 }}>{rot}
      {t === "area" ? <textarea data-k={k} onChange={(e) => setV({ ...v, [k]: e.target.value })} /> : t === "sel" ? <select data-k={k} defaultValue={ops[0][0]} onChange={(e) => setV({ ...v, [k]: e.target.value })}>{ops.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select> : <input data-k={k} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}</label>))}
    {erro && <div role="alert" style={{ color: "#b91c1c" }}>{erro}</div>}
    <button disabled={env} onClick={enviar}>{env ? "Gravando…" : "Confirmar"}</button> <button onClick={onFim}>Cancelar</button></div>);
}
// Firestore do próprio app (o mesmo `db` exportado por firebase-config e usado pelo firestore-data-layer)
const dbDoApp = () => dbApp;
export const usuarioParaOcorrencia = (currentUser) => (currentUser ? { name: currentUser.name, email: currentUser.email || (auth.currentUser && auth.currentUser.email) || "", role: currentUser.role } : null);
// lista ao vivo (para a busca rápida): até 500 mais recentes
export function useOcorrenciasLista(ativo) {
  const [lista, setLista] = useState([]);
  useEffect(() => {
    if (!ativo) return undefined;
    return onSnapshot(query(collection(dbDoApp(), COL), orderBy("numero", "desc")), (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() })).slice(0, 500)), () => setLista([]));
  }, [ativo]);
  return lista;
}
// ---- PDF (individual e resumo do processo) ----
function carregarJsPDF() {
  return new Promise((resolve, reject) => {
    if (window.jspdf && window.jspdf.jsPDF) return resolve(window.jspdf.jsPDF);
    const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
    sc.onload = () => (window.jspdf && window.jspdf.jsPDF ? resolve(window.jspdf.jsPDF) : reject(new Error("PDF indisponível")));
    sc.onerror = () => reject(new Error("Não foi possível carregar a biblioteca de PDF.")); document.head.appendChild(sc);
  });
}
const fdh = (iso) => { try { return new Date(iso).toLocaleString("pt-BR"); } catch (e) { return iso || ""; } };
function escreverBloco(pdf, st, rot, val) {
  const W = pdf.internal.pageSize.getWidth() - 88;
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(10);
  const ls = pdf.splitTextToSize(`${rot}: ${val || "—"}`, W);
  if (st.y + ls.length * 13 > pdf.internal.pageSize.getHeight() - 50) { pdf.addPage(); st.y = 50; }
  pdf.text(ls, 44, st.y); st.y += ls.length * 13 + 3;
}
function escreverTitulo(pdf, st, t) { if (st.y > pdf.internal.pageSize.getHeight() - 70) { pdf.addPage(); st.y = 50; } st.y += 6; pdf.setFont("helvetica", "bold"); pdf.setFontSize(12); pdf.text(t, 44, st.y); st.y += 16; }
export async function gerarPdfOcorrencia(d, ands, processo) {
  const J = await carregarJsPDF(); const pdf = new J({ unit: "pt", format: "a4" }); const st = { y: 56 };
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(16); pdf.text(`Ocorrência financeira ${d.codigo}`, 44, st.y); st.y += 18;
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.text(`Livro de Processos · gerado em ${new Date().toLocaleString("pt-BR")}`, 44, st.y); st.y += 16;
  const v = d.vinculos || {};
  escreverTitulo(pdf, st, "Dados"); escreverBloco(pdf, st, "Título", d.titulo); escreverBloco(pdf, st, "Data da ocorrência", d.dataOcorrencia); escreverBloco(pdf, st, "Tipo / prioridade", `${d.tipo} / ${d.prioridade}`); escreverBloco(pdf, st, "Estado", OC_ESTADOS[d.estado]); escreverBloco(pdf, st, "Descrição", d.descricao);
  escreverBloco(pdf, st, "Processo", `${(processo && processo.number) || d.processoNumero || ""} ${(processo && processo.title) || d.processoTitulo || ""}`); escreverBloco(pdf, st, "Responsável", d.responsavel && d.responsavel.nome);
  escreverTitulo(pdf, st, "Entidades vinculadas"); escreverBloco(pdf, st, "Lançamento", v.lancamentoId ? `${v.lancamentoDescricao || ""} (${v.lancamentoId})` : ""); escreverBloco(pdf, st, "Fornecedor", v.fornecedor); escreverBloco(pdf, st, "Cliente", v.cliente); escreverBloco(pdf, st, "Documento", v.documento); escreverBloco(pdf, st, "Observações", d.observacoes);
  (d.evidencias || []).forEach((e) => escreverBloco(pdf, st, "Evidência", `${e.nome} — ${e.url}`));
  escreverTitulo(pdf, st, "Decisão atual");
  if (d.decisaoAtual) { const x = d.decisaoAtual; escreverBloco(pdf, st, "Decisão", x.decisao); escreverBloco(pdf, st, "Fundamentação", x.fundamentacao); escreverBloco(pdf, st, "Próxima ação", x.proximaAcao); escreverBloco(pdf, st, "Decidida por", `${(x.responsavel && x.responsavel.nome) || ""} em ${fdh(x.em)} (${x.status})`); escreverBloco(pdf, st, "Execução", d.execucao ? `${d.execucao.status}${d.execucao.observacao ? " — " + d.execucao.observacao : ""}` : "—"); } else escreverBloco(pdf, st, "Decisão", "nenhuma");
  escreverTitulo(pdf, st, "Andamentos"); ands.forEach((a) => escreverBloco(pdf, st, `#${a.seq} ${OC_TIPOS_ANDAMENTO[a.tipo] || a.tipo} · ${(a.autor && a.autor.nome) || ""} · ${fdh(a.em)}`, a.texto));
  pdf.save(`ocorrencia-${d.codigo}.pdf`);
}
export async function gerarPdfResumoProcesso(lista, processo) {
  const J = await carregarJsPDF(); const pdf = new J({ unit: "pt", format: "a4" }); const st = { y: 56 };
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(15); pdf.text(`Ocorrências financeiras — ${(processo && processo.number) || ""}`, 44, st.y); st.y += 18;
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.text(`${(processo && processo.title) || ""} · gerado em ${new Date().toLocaleString("pt-BR")}`, 44, st.y); st.y += 14;
  lista.forEach((d) => { escreverTitulo(pdf, st, `${d.codigo} — ${d.titulo}`); escreverBloco(pdf, st, "Estado", OC_ESTADOS[d.estado]); escreverBloco(pdf, st, "Data / prioridade", `${d.dataOcorrencia} / ${d.prioridade}`); escreverBloco(pdf, st, "Responsável", d.responsavel && d.responsavel.nome); escreverBloco(pdf, st, "Decisão", d.decisaoAtual ? `${d.decisaoAtual.decisao} (execução: ${d.execucao ? d.execucao.status : "—"})` : "sem decisão"); });
  if (!lista.length) escreverBloco(pdf, st, "Ocorrências", "nenhuma");
  pdf.save(`ocorrencias-${((processo && processo.number) || "processo").replace(/[^\w-]+/g, "_")}.pdf`);
}
export function OcorrenciasFinanceirasPanel({ db: dbProp, processo, currentUser, caixaBaseUrl }) {
  const db = dbProp || dbDoApp();
  const user = usuarioParaOcorrencia(currentUser);
  const [pdfErro, setPdfErro] = useState("");
  const [lista, setLista] = useState([]); const [aberta, setAberta] = useState(null); const [ands, setAnds] = useState([]); const [acao, setAcao] = useState(null); const [erro, setErro] = useState("");
  useEffect(() => onSnapshot(query(collection(db, COL), where("processoId", "==", processo.id)), (s) => { setLista(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.numero - a.numero)); setErro(""); }, (e) => setErro(e.code === "permission-denied" ? "Sem permissão para ler ocorrências (regras do Firestore)." : e.message)), [db, processo.id]);
  useEffect(() => { if (!aberta) { setAnds([]); return undefined; } return onSnapshot(query(collection(db, COL, aberta, "andamentos"), orderBy("seq", "asc")), (s) => setAnds(s.docs.map((d) => d.data()))); }, [db, aberta]);
  const sel = lista.find((d) => d.id === aberta);
  return (<section data-testid="oc-painel"><h3>Ocorrências financeiras ({lista.length})</h3>
    {erro && <div role="alert">{erro}</div>}
    {pdfErro && <div role="alert">{pdfErro}</div>}
    {lista.length > 0 && <button data-testid="pdf-resumo" onClick={() => gerarPdfResumoProcesso(lista, processo).catch((e) => setPdfErro(e.message))}>📄 PDF resumo do processo</button>}
    {lista.length === 0 && !erro && <div>Nenhuma ocorrência vinculada a este processo.</div>}
    {lista.map((d) => (<div key={d.id} style={{ borderTop: "1px solid #ddd", padding: 4 }}><b>{d.codigo}</b> {d.titulo} — <span data-testid={"estado-" + d.codigo}>{OC_ESTADOS[d.estado]}</span> <button onClick={() => { setAberta(d.id === aberta ? null : d.id); setAcao(null); }}>{d.id === aberta ? "Fechar" : "Abrir"}</button></div>))}
    {sel && (<div data-testid="oc-detalhe"><h4>{sel.codigo} — {sel.titulo}</h4><p>{sel.descricao}</p>
      <p>Responsável: {sel.responsavel && sel.responsavel.nome}{sel.vinculos && sel.vinculos.lancamentoId && <> · Lançamento: {sel.vinculos.lancamentoDescricao} {caixaBaseUrl && <a href={caixaBaseUrl + "?ocorrencia=" + sel.codigo} target="_blank" rel="noreferrer">abrir no Livro Caixa</a>}</>}</p>
      <div>{sel.decisaoAtual ? <><b>Decisão:</b> {sel.decisaoAtual.decisao} (fundamentação: {sel.decisaoAtual.fundamentacao}) — execução: {sel.execucao ? sel.execucao.status : "—"}</> : "Sem decisão registrada."}</div>
      <div><button data-testid="pdf-ocorrencia" onClick={async () => { try { const a = await getDocs(query(collection(db, COL, sel.id, "andamentos"), orderBy("seq", "asc"))); await gerarPdfOcorrencia(sel, a.docs.map((x) => x.data()), processo); } catch (e) { setPdfErro(e.message); } }}>📄 PDF da ocorrência</button> {acoesDisponiveis(sel, user).map((a) => <button key={a} onClick={() => setAcao(a)}>{ROTULO[a]}</button>)}</div>
      {acao && <Formulario key={acao} db={db} d={sel} acao={acao} user={user} onFim={() => setAcao(null)} />}
      <h5>Andamentos</h5>{ands.map((a) => <div key={a.id} data-testid="oc-and"><b>#{a.seq} {OC_TIPOS_ANDAMENTO[a.tipo] || a.tipo}</b> · {a.autor && a.autor.nome} · {new Date(a.em).toLocaleString("pt-BR")} · {a.sistema === "livro-processos" ? "Livro de Processos" : "Livro Caixa"}<div style={{ whiteSpace: "pre-wrap" }}>{a.texto}</div></div>)}
    </div>)}</section>);
}
