// Camada de dados do Livro de Processos sobre o Firestore.
//
// Ideia central: o resto do app (as ~8.700 linhas de workflow-app.jsx) continua
// chamando persist(next) exatamente como antes, passando o objeto `data` inteiro
// com a mudança já aplicada. Só que agora, em vez de salvar um JSON único,
// persist() compara `next` com o último estado conhecido do Firestore, coleção
// por coleção, e escreve só os documentos que de fato mudaram (criados,
// alterados ou removidos), num "batch" só.
//
// As 7 coleções (processos, colaboradores, setores, statuses, usuarios,
// assuntos, accessLog) são arrays de objetos com `id` — o mesmo formato que o
// app já usa hoje, então normalizeData() não precisa mudar.
// lastSeenByUser / emailLog / clickCounts são metadados de baixo risco (não são
// lidos pelas Cloud Functions) e ficam juntos num documento único config/appMeta,
// pra não gerar uma coleção nova por usuário.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase-config";

const COLLECTIONS = ["processos", "colaboradores", "setores", "statuses", "usuarios", "assuntos", "accessLog"];
const META_DOC_REF = doc(db, "config", "appMeta");

function emptyRaw() {
  const base = {
    lastSeenByUser: {},
    emailLog: [],
    clickCounts: {},
    counter: 0,
    counterYear: null,
    manualOverrides: {},
    painelStaleDays: 10,
    // Fase C — estado de leitura das notificações internas, por usuário
    // (mesmo padrão de lastSeenByUser: um mapa userId -> {notifId: true}).
    // As notificações em si NÃO são gravadas no Firestore — são recalculadas
    // ao vivo a partir dos processos já carregados; só o "já vi isso" persiste.
    notificacoesLidas: {},
    // Fase C, parte 2 — modelos de processo reutilizáveis (cada um com uma
    // lista ordenada de etapas). É config administrativa, do mesmo tamanho e
    // natureza de manualOverrides — por isso fica junto em config/appMeta, sem
    // criar coleção nova. { id, nome, etapas: [{ id, nome, obrigatoria }] }
    processTemplates: [],
    // Fase 1 (projeto de redesign) — filtros salvos por usuário. Cada item é
    // só a combinação de critérios (status/setor/assunto/busca) mais um nome
    // e o id de quem salvou; nenhum dado de processo fica guardado aqui, e a
    // aplicação de um filtro salvo continua passando pelos mesmos dados já
    // filtrados por permissão no cliente — salvar um filtro não dá acesso a
    // nada que o usuário não pudesse já ver.
    savedFilters: [],
    // Item 12 do projeto de redesign — matriz de riscos operacionais. Cada
    // risco pode, opcionalmente, se vincular a um processo (processoId), mas
    // não é obrigatório — um risco pode ser só organizacional. O nível de
    // criticidade é calculado por uma matriz fixa e documentada (ver
    // nivelRisco() no app), nunca uma pontuação arbitrária.
    riscos: [],
    // Item 4 (redesign) — favoritos do menu, por usuário: mapa
    // userId -> array de ids de telas (mesmo padrão de lastSeenByUser).
    menuFavoritos: {},
    // Processos da Semana, por usuário: userId -> { weekStart, itens: [{ id, dia, feito }] }.
    semanaProcessos: {},
    andamentosExecutar: {},
    pautaReuniao: { itens: [] },
    // Ligação com o Google Drive (Apps Script): { url, token }.
    driveConfig: {},
    // Listas publicadas pelo Livro Caixa ao sincronizar (somente leitura aqui).
    ativosCatalogo: [],
    lancamentosCatalogo: [],
    // Resultado das ordens, devolvido pelo Livro Caixa: ordemId -> { status, resultado, em } (somente leitura aqui).
    ordensRetorno: {},
    // Histórico de versão de documentos (Central de Documentos). Mapa
    // docKey -> docKey do documento anterior que ele substitui. Vínculo
    // sempre manual (o usuário escolhe), nunca inferido por nome de arquivo
    // parecido — guardado aqui em vez de alterar o anexo em si, pra não tocar
    // nos ~40 lugares que criam anexos.
    documentVersoes: {},
    // Item 20 — regras automáticas configuráveis. `regrasAutomaticas` são as
    // regras cadastradas pelo admin; `regrasExecutadas` é o controle de quais
    // combinações regra+processo já dispararam (chave "regraId:processoId"),
    // pra cada regra disparar no máximo uma vez por processo. A regra em si
    // só roda no cliente (ver efeito em App) — não há servidor fazendo isso
    // sozinho, e isso é avisado na tela de configuração.
    regrasAutomaticas: [],
    regrasExecutadas: {},
    // Redesign — colunas visíveis na Lista, por usuário (mesmo padrão de
    // menuFavoritos). Quem nunca configurou nada usa COLUNAS_LISTA_PADRAO no
    // app, então não precisa de valor aqui por padrão.
    colunasListaVisiveis: {},
    // Concorrentes acompanhados (tela "Concorrentes", só administrador): cadastro, produtos e diário.
    concorrentes: [],
    // Central de Inteligência: oportunidades, produtos da VK para comparar e acessos.
    inteligencia: {},
  };
  COLLECTIONS.forEach((c) => { base[c] = []; });
  return base;
}

// Compara duas versões de uma coleção (arrays de objetos com `id`) e devolve
// a lista de operações Firestore necessárias pra ir de `prevArr` a `nextArr`.
// O Firestore recusa gravar qualquer campo com valor `undefined` (em
// qualquer lugar do documento, mesmo dentro de listas/objetos aninhados,
// como um andamento dentro de `events`) — dá o erro "Unsupported field
// value: undefined" e a gravação inteira falha. Em vez de caçar campo por
// campo onde isso pode acontecer (o app é grande, tem muitos lugares que
// montam eventos), limpamos automaticamente qualquer `undefined` pra
// `null` bem antes de gravar. `null` o Firestore aceita numa boa.
function limparUndefined(value) {
  if (Array.isArray(value)) {
    return value.map((v) => limparUndefined(v));
  }
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const out = {};
    for (const key of Object.keys(value)) {
      const v = value[key];
      out[key] = v === undefined ? null : limparUndefined(v);
    }
    return out;
  }
  return value;
}

function diffCollection(colName, nextArr, prevArr) {
  const ops = [];
  const prevMap = new Map((prevArr || []).map((it) => [it.id, it]));
  const nextIds = new Set();
  for (const item of nextArr || []) {
    if (!item || !item.id) continue;
    nextIds.add(item.id);
    const prevItem = prevMap.get(item.id);
    if (!prevItem || JSON.stringify(prevItem) !== JSON.stringify(item)) {
      const { id, ...rest } = limparUndefined(item);
      ops.push({ type: "set", ref: doc(db, colName, id), data: rest });
    }
  }
  for (const prevItem of prevArr || []) {
    if (prevItem && prevItem.id && !nextIds.has(prevItem.id)) {
      ops.push({ type: "delete", ref: doc(db, colName, prevItem.id) });
    }
  }
  return ops;
}

// Commita uma lista de operações em lotes de até 450 (o limite do Firestore é
// 500 por batch; deixamos folga pra caber a escrita do config/appMeta junto).
async function commitOpsInChunks(ops) {
  const CHUNK = 450;
  for (let i = 0; i < ops.length; i += CHUNK) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + CHUNK)) {
      if (op.type === "set") (op.mergeFields ? batch.set(op.ref, op.data, { mergeFields: op.mergeFields }) : batch.set(op.ref, op.data));
      else batch.delete(op.ref);
    }
    await batch.commit();
  }
}

// Reserva o próximo número de processo de forma atômica, direto no servidor,
// via transação do Firestore. Diferente do resto dos dados (que passa pelo
// debounce de 700ms do persist()), isto grava IMEDIATAMENTE — é o que garante
// que o número nunca repita e nunca "volte pra 1", mesmo se a pessoa sair da
// tela, trocar de app ou criar dois processos em sequência rápida.
export async function allocateProcessNumber(numerosExistentes) {
  const currentYear = new Date().getFullYear();
  const yy = String(currentYear).slice(-2);
  // Números que já existem neste ano (ex.: "PROC-045/26" -> 45). Se o contador estiver atrasado em
  // relação a eles, a reserva pula para o próximo número livre — assim nunca nasce número repetido.
  const usados = new Set();
  (Array.isArray(numerosExistentes) ? numerosExistentes : []).forEach((n) => {
    const m = /^PROC-(\d+)\/(\d{2})$/.exec(n || "");
    if (m && m[2] === yy) usados.add(Number(m[1]));
  });
  const result = await runTransaction(db, async (tx) => {
    const snap = await tx.get(META_DOC_REF);
    const meta = snap.exists() ? snap.data() : {};
    const yearChanged = (meta.counterYear || null) !== currentYear;
    let nextCounter = yearChanged ? 1 : (meta.counter || 0) + 1;
    while (usados.has(nextCounter)) nextCounter += 1;
    tx.set(META_DOC_REF, { counter: nextCounter, counterYear: currentYear }, { merge: true });
    return { counter: nextCounter, year: currentYear };
  });
  return result;
}

// Usado só pela ferramenta "Corrigir numeração": define o contador de propósito.
export async function definirContadorDeProcessos(counter, year) {
  await setDoc(META_DOC_REF, { counter, counterYear: year }, { merge: true });
}

// Integração com o Livro Caixa: os dois sistemas compartilham o mesmo projeto
// Firebase (livro-de-processos-742e4). O Livro de Processos GRAVA um pedido de
// orçamento na coleção "orcamentos"; o Livro Caixa lê essa coleção, mostra numa
// tela própria, e quando alguém aprova/recusa lá, ele grava de volta nesse
// MESMO documento os campos `numero`, `status` ("aprovado"/"recusado") e
// `decididoEm`. Aqui a gente só grava o pedido e escuta essas respostas — nunca
// mexe em nada além dos campos que criamos.
// Grava o registro de um usuário de forma GARANTIDA (espera a confirmação
// de verdade do Firestore, sem passar pelo debounce de 700ms do persist()
// normal). Usado logo depois de criar a conta de login (Firebase Auth) de
// alguém novo — assim nunca fica uma "meia-conta" (login existe, mas o
// sistema não reconhece a pessoa) se algo falhar bem nesse momento.
export async function setUsuarioDoc(usuario) {
  await setDoc(doc(db, "usuarios", usuario.id), limparUndefined(usuario));
}

export async function createOrcamentoRequest({
  processoId,
  processoTitulo,
  itens,
  valorTotal,
  solicitadoPor,
  descricaoPedido,
  driveLink,
  numeroVinculado,
}) {
  const docRef = await addDoc(collection(db, "orcamentos"), {
    processoId,
    processoTitulo,
    itens,
    valorTotal,
    solicitadoPor: solicitadoPor || null,
    descricaoPedido: descricaoPedido || null,
    driveLink: driveLink || null,
    numeroVinculado: numeroVinculado || null,
    criadoEm: new Date().toISOString(),
    status: "pendente",
  });
  return docRef.id;
}

// Escuta em tempo real a coleção "orcamentos" (só leitura daqui) — usada pra
// detectar quando o Livro Caixa aprova/recusa um pedido e gerar o aviso
// automático no processo correspondente.
export function useOrcamentosLivroCaixa() {
  const [orcamentos, setOrcamentos] = useState([]);
  useEffect(() => {
    const q = query(collection(db, "orcamentos"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setOrcamentos(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      () => {
        // se a coleção não existir ainda (nenhum pedido feito) ou faltar
        // permissão, simplesmente não quebra o resto do app.
        setOrcamentos([]);
      }
    );
    return () => unsub();
  }, []);
  return orcamentos;
}

// Fase D — registra um andamento automático num processo de forma segura
// contra duplicação, mesmo com duas abas/pessoas com o app aberto ao mesmo
// tempo. Antes, o aviso de "orçamento aprovado/recusado" era criado dentro de
// um useEffect que lia o `data` local de CADA aba e só então mandava um
// persist() com o array de processos inteiro — se duas abas rodassem esse
// efeito quase ao mesmo tempo (antes de qualquer uma delas ver a gravação da
// outra), as duas podiam achar que o aviso "ainda não existia" e criar dois
// andamentos duplicados pro mesmo evento. Uma transação do Firestore resolve
// isso: ela lê o processo DE NOVO bem na hora de gravar, e se o servidor
// disser que o documento mudou no meio do caminho, ela tenta de novo sozinha
// — então o "já existe?" é sempre checado em cima do dado mais recente
// possível, não da cópia antiga que a aba tinha na memória.
export async function registrarEventoAutomaticoNoProcesso({ processoId, dedupField, dedupValue, buildEvent }) {
  const ref = doc(db, "processos", processoId);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return { ok: false, motivo: "processo_nao_encontrado" };
    const proc = snap.data();
    const events = Array.isArray(proc.events) ? proc.events : [];
    // Já registrado (por essa aba ou por qualquer outra) — não duplica.
    if (events.some((e) => e[dedupField] === dedupValue)) return { ok: true, duplicado: true };
    const nextSeq = (events[events.length - 1]?.seq || 0) + 1;
    const novoEvento = limparUndefined({ ...buildEvent(nextSeq), seq: nextSeq, [dedupField]: dedupValue });
    tx.update(ref, { events: [...events, novoEvento] });
    return { ok: true, duplicado: false };
  });
}

// Integração com O.S. do VK Industrial: o VK Industrial (projeto Firebase diferente,
// "vk-provisorio") escreve um pedido na coleção "os_processos" DESTE projeto (usando uma segunda
// conexão Firebase, só pra essa coleção). O Livro de Processos lê essa coleção, e quando alguém cria
// um processo a partir de uma O.S., grava de volta nesse MESMO documento os campos `processoId`,
// `numeroProcesso`, `statusProcesso`, `valorAprovado`, `fornecedorAprovado` e `status:"processo_criado"`.
// Mesmo princípio do "orcamentos" já testado — só a direção do pedido é invertida.
export function useOSPendentesVKIndustrial() {
  const [pedidos, setPedidos] = useState([]);
  useEffect(() => {
    const q = query(collection(db, "os_processos"));
    const unsub = onSnapshot(
      q,
      (snap) => setPedidos(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => setPedidos([]) // coleção pode não existir ainda (nenhuma O.S. enviou pedido)
    );
    return () => unsub();
  }, []);
  return pedidos;
}

// Viagens (Livro de Processos <-> Livro Caixa). O Livro de Processos grava o pedido em "viagens_caixa"
// (um documento por processo, id = id do processo). O Livro Caixa cria a viagem lá, e devolve neste
// MESMO documento o status e os valores. Nada aqui mexe em processo, status ou dinheiro.
export async function enviarViagemAoCaixa(proc, pedido) {
  await setDoc(
    doc(db, "viagens_caixa", proc.id),
    limparUndefined({
      processoId: proc.id,
      numeroProcesso: proc.number,
      titulo: proc.title,
      descricao: (pedido && pedido.descricao) || proc.description || "",
      solicitante: (pedido && pedido.solicitante) || null,
      status: "pedido",
      criadoEm: new Date().toISOString(),
    }),
    { merge: true }
  );
}

export function useViagensCaixa() {
  const [viagens, setViagens] = useState([]);
  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, "viagens_caixa")),
      (snap) => setViagens(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => setViagens([])
    );
    return () => unsub();
  }, []);
  return viagens;
}

// Move a etapa do modelo de um processo (usado quando a O.S. muda de status no VK Industrial).
// Transação + marca de deduplicação: nunca grava duas vezes o mesmo status, em nenhuma aba.
export async function moverEtapaDoProcesso({ processoId, etapaId, dedupValue, descricao }) {
  const ref = doc(db, "processos", processoId);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return { ok: false, motivo: "processo_nao_encontrado" };
    const proc = snap.data();
    const events = Array.isArray(proc.events) ? proc.events : [];
    if (events.some((e) => e.osStatusChave === dedupValue)) return { ok: true, duplicado: true };
    if (proc.etapaAtualId === etapaId) return { ok: true, semMudanca: true };
    const nextSeq = (events[events.length - 1]?.seq || 0) + 1;
    const ev = limparUndefined({
      seq: nextSeq, kind: "evento", description: descricao, date: new Date().toISOString(), status: null, replyTo: null,
      attachments: [], authorName: "VK Industrial (automático)", sectorAtTime: null, edited: false, editHistory: [],
      assignedToId: null, causedPause: false, deadlineFrozen: false, deadlineNotified: false, osStatusChave: dedupValue,
    });
    tx.update(ref, { etapaAtualId: etapaId, events: [...events, ev] });
    return { ok: true };
  });
}

// Pedidos que o Livro Caixa abre sozinho (cobrança em atraso, fechamento mensal): coleção "pedidos_caixa".
// Mesmo princípio de "os_processos": o Caixa grava o pedido, o Livro de Processos cria o processo e responde no mesmo documento.
export function usePedidosCaixa() {
  const [pedidos, setPedidos] = useState([]);
  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, "pedidos_caixa")),
      (snap) => setPedidos(snap.docs.map((d) => ({ id: d.id, _col: "pedidos_caixa", ...d.data() }))),
      () => setPedidos([])
    );
    return () => unsub();
  }, []);
  return pedidos;
}

export async function responderOSComProcesso(pedidoDocId, { processoId, numeroProcesso, statusProcesso, valorAprovado, fornecedorAprovado }, colecao = "os_processos") {
  await setDoc(
    doc(db, colecao === "pedidos_caixa" ? "pedidos_caixa" : "os_processos", pedidoDocId),
    limparUndefined({
      status: "processo_criado",
      processoId, numeroProcesso, statusProcesso,
      valorAprovado: valorAprovado ?? null,
      fornecedorAprovado: fornecedorAprovado ?? null,
      respondidoEm: new Date().toISOString(),
    }),
    { merge: true }
  );
}


// ---- Pedidos de ação estratégica (Planejamento Estratégico do Livro Caixa) -------------------------------
// O Livro Caixa só grava um PEDIDO (status "pendente"). Nada vira processo sozinho: um administrador
// confirma aqui. Escuta SÓ os pedidos pendentes (poucos), nunca a coleção inteira.
export function usePedidosAcaoEstrategica() {
  const [pedidos, setPedidos] = useState([]);
  useEffect(() => {
    const q = query(collection(db, "pedidos_acao_estrategica"), where("status", "==", "pendente"));
    const unsub = onSnapshot(
      q,
      (snap) => setPedidos(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => setPedidos([]) // coleção ainda não existe ou regras ainda não publicadas
    );
    return () => unsub();
  }, []);
  return pedidos;
}

export async function responderPedidoAcao(pedidoDocId, patch) {
  await setDoc(
    doc(db, "pedidos_acao_estrategica", pedidoDocId),
    limparUndefined({ ...patch, respondidoEm: new Date().toISOString() }),
    { merge: true }
  );
}


export function useFirestoreData(normalizeData) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saveError, setSaveError] = useState(false);

  // Último estado conhecido do Firestore (usado como base pro diff do próximo persist()).
  const committedRef = useRef(emptyRaw());
  // Enquanto isso não for null, há uma edição local ainda não escrita/confirmada —
  // nesse intervalo, atualizações que chegam via onSnapshot não sobrescrevem a UI,
  // pra não "puxar" o campo que o usuário está editando de volta.
  const pendingSaveRef = useRef(null);
  const saveTimeoutRef = useRef(null);
  const retryTimeoutRef = useRef(null);
  const retryDelayRef = useRef(4000);

  const initializedRef = useRef(new Set()); // quais fontes (7 coleções + meta) já deram a primeira resposta

  useEffect(() => {
    const unsubs = [];
    const TOTAL_SOURCES = COLLECTIONS.length + 1;

    function finishInitialLoadIfReady() {
      if (initializedRef.current.size >= TOTAL_SOURCES) {
        setData(normalizeData({ ...committedRef.current }));
        setLoading(false);
      }
    }

    COLLECTIONS.forEach((colName) => {
      const unsub = onSnapshot(
        collection(db, colName),
        (snap) => {
          const arr = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          committedRef.current = { ...committedRef.current, [colName]: arr };
          if (!initializedRef.current.has(colName)) {
            initializedRef.current.add(colName);
            finishInitialLoadIfReady();
          } else if (!pendingSaveRef.current) {
            setData((prev) => (prev ? { ...prev, [colName]: arr } : prev));
          }
        },
        (err) => {
          console.error(`Erro lendo coleção "${colName}":`, err);
          setSaveError({ message: `Falha ao ler "${colName}": ${err.message || err}` });
        }
      );
      unsubs.push(unsub);
    });

    const unsubMeta = onSnapshot(
      META_DOC_REF,
      (snap) => {
        const meta = snap.exists() ? snap.data() : {};
        const patch = {
          lastSeenByUser: meta.lastSeenByUser || {},
          emailLog: meta.emailLog || [],
          clickCounts: meta.clickCounts || {},
          counter: meta.counter || 0,
          counterYear: meta.counterYear || null,
          manualOverrides: meta.manualOverrides || {},
          // Configuração compartilhada por toda a empresa (igual manualOverrides):
          // o limite de dias pra considerar um processo "parado" no Painel.
          // Validamos aqui pra nunca deixar um valor fora de faixa (ex.: alguém
          // escrevendo direto no Firestore) travar o cálculo do painel pra todo mundo.
          painelStaleDays:
            Number.isFinite(meta.painelStaleDays) && meta.painelStaleDays >= 1 && meta.painelStaleDays <= 365
              ? meta.painelStaleDays
              : 10,
          notificacoesLidas: meta.notificacoesLidas || {},
          processTemplates: Array.isArray(meta.processTemplates) ? meta.processTemplates : [],
          savedFilters: Array.isArray(meta.savedFilters) ? meta.savedFilters : [],
          riscos: Array.isArray(meta.riscos) ? meta.riscos : [],
          menuFavoritos: meta.menuFavoritos || {},
          semanaProcessos: meta.semanaProcessos || {},
          andamentosExecutar: meta.andamentosExecutar || {},
          pautaReuniao: meta.pautaReuniao || { itens: [] },
          driveConfig: meta.driveConfig || {},
          ativosCatalogo: Array.isArray(meta.ativosCatalogo) ? meta.ativosCatalogo : [],
          lancamentosCatalogo: Array.isArray(meta.lancamentosCatalogo) ? meta.lancamentosCatalogo : [],
          ordensRetorno: meta.ordensRetorno && typeof meta.ordensRetorno === "object" ? meta.ordensRetorno : {},
          documentVersoes: meta.documentVersoes || {},
          regrasAutomaticas: Array.isArray(meta.regrasAutomaticas) ? meta.regrasAutomaticas : [],
          regrasExecutadas: meta.regrasExecutadas || {},
          colunasListaVisiveis: meta.colunasListaVisiveis || {},
          concorrentes: Array.isArray(meta.concorrentes) ? meta.concorrentes : [],
          inteligencia: meta.inteligencia && typeof meta.inteligencia === "object" ? meta.inteligencia : {},
        };
        committedRef.current = { ...committedRef.current, ...patch };
        if (!initializedRef.current.has("__meta__")) {
          initializedRef.current.add("__meta__");
          finishInitialLoadIfReady();
        } else if (!pendingSaveRef.current) {
          setData((prev) => (prev ? { ...prev, ...patch } : prev));
        }
      },
      (err) => {
        console.error("Erro lendo config/appMeta:", err);
        setSaveError({ message: `Falha ao ler config/appMeta: ${err.message || err}` });
      }
    );
    unsubs.push(unsubMeta);

    return () => unsubs.forEach((u) => u());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Identidade de um andamento para comparação (não existe um id único por
  // evento, só `seq` — que pode colidir entre duas edições concorrentes — então
  // usamos data+autor+descrição como impressão digital do evento).
  function eventFingerprint(e) {
    return `${e.date}|${e.kind}|${e.description}|${e.authorName}`;
  }

  // Ponto crítico contra perda de dados: se, enquanto esta edição estava sendo
  // digitada, outra pessoa (em outro aparelho/aba) gravou uma mudança no MESMO
  // processo — em especial um andamento novo — a gravação abaixo NÃO pode
  // simplesmente substituir o processo inteiro pela nossa versão local, porque
  // isso apagaria o andamento que a outra pessoa acabou de adicionar. Em vez
  // disso, mesclamos: mantemos os andamentos que só existem na versão mais
  // recente do servidor, além dos que só existem na nossa edição local.
  function mergeConcurrentProcessos(next, base, fresh) {
    const freshById = new Map((fresh.processos || []).map((p) => [p.id, p]));
    const baseById = new Map((base.processos || []).map((p) => [p.id, p]));
    const merged = (next.processos || []).map((p) => {
      const freshProc = freshById.get(p.id);
      const baseProc = baseById.get(p.id);
      if (!freshProc || !baseProc) return p; // processo novo ou não existia antes — nada a mesclar
      if (JSON.stringify(freshProc) === JSON.stringify(baseProc)) return p; // ninguém mais mexeu nele nesse meio-tempo
      const ourEvents = p.events || [];
      const freshEvents = freshProc.events || [];
      const baseEvents = baseProc.events || [];
      const baseFingerprints = new Set(baseEvents.map(eventFingerprint));
      const oursNew = ourEvents.filter((e) => !baseFingerprints.has(eventFingerprint(e)));
      const oursNewFingerprints = new Set(oursNew.map(eventFingerprint));
      const theirsNew = freshEvents.filter((e) => !baseFingerprints.has(eventFingerprint(e)) && !oursNewFingerprints.has(eventFingerprint(e)));
      // Andamentos que já existiam e que EDITAMOS aqui (ex.: anexos adicionados)
      // mantêm a nossa versão; antes, a versão antiga do servidor sobrescrevia.
      const ourByFingerprint = new Map(ourEvents.map((e) => [eventFingerprint(e), e]));
      const baseWithOurEdits = baseEvents.map((e) => ourByFingerprint.get(eventFingerprint(e)) || e);
      const mergedEvents = [...baseWithOurEdits, ...theirsNew, ...oursNew]
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .map((e, i) => ({ ...e, seq: i + 1 }));
      // Para os demais campos (status, setor, título etc.), prevalece a versão
      // mais recente do servidor combinada com a nossa edição por cima — ou
      // seja, se a outra pessoa moveu o processo de setor enquanto
      // editávamos, essa mudança de setor não se perde.
      return { ...freshProc, ...p, events: mergedEvents };
    });
    return { ...next, processos: merged };
  }

  async function writeToFirestore(next, prev) {
    try {
      const mergedNext = mergeConcurrentProcessos(next, prev, committedRef.current);
      let ops = [];
      COLLECTIONS.forEach((colName) => {
        ops = ops.concat(diffCollection(colName, mergedNext[colName], prev[colName]));
      });
      const metaChanged =
        JSON.stringify(mergedNext.lastSeenByUser || {}) !== JSON.stringify(prev.lastSeenByUser || {}) ||
        JSON.stringify(mergedNext.emailLog || []) !== JSON.stringify(prev.emailLog || []) ||
        JSON.stringify(mergedNext.clickCounts || {}) !== JSON.stringify(prev.clickCounts || {}) ||
        JSON.stringify(mergedNext.manualOverrides || {}) !== JSON.stringify(prev.manualOverrides || {}) ||
        (mergedNext.painelStaleDays || 10) !== (prev.painelStaleDays || 10) ||
        JSON.stringify(mergedNext.notificacoesLidas || {}) !== JSON.stringify(prev.notificacoesLidas || {}) ||
        JSON.stringify(mergedNext.processTemplates || []) !== JSON.stringify(prev.processTemplates || []) ||
        JSON.stringify(mergedNext.savedFilters || []) !== JSON.stringify(prev.savedFilters || []) ||
        JSON.stringify(mergedNext.riscos || []) !== JSON.stringify(prev.riscos || []) ||
        JSON.stringify(mergedNext.menuFavoritos || {}) !== JSON.stringify(prev.menuFavoritos || {}) ||
        JSON.stringify(mergedNext.semanaProcessos || {}) !== JSON.stringify(prev.semanaProcessos || {}) ||
        JSON.stringify(mergedNext.andamentosExecutar || {}) !== JSON.stringify(prev.andamentosExecutar || {}) ||
        JSON.stringify(mergedNext.pautaReuniao || {}) !== JSON.stringify(prev.pautaReuniao || {}) ||
        JSON.stringify(mergedNext.driveConfig || {}) !== JSON.stringify(prev.driveConfig || {}) ||
        JSON.stringify(mergedNext.documentVersoes || {}) !== JSON.stringify(prev.documentVersoes || {}) ||
        JSON.stringify(mergedNext.regrasAutomaticas || []) !== JSON.stringify(prev.regrasAutomaticas || []) ||
        JSON.stringify(mergedNext.regrasExecutadas || {}) !== JSON.stringify(prev.regrasExecutadas || {}) ||
        JSON.stringify(mergedNext.colunasListaVisiveis || {}) !== JSON.stringify(prev.colunasListaVisiveis || {}) ||
        JSON.stringify(mergedNext.concorrentes || []) !== JSON.stringify(prev.concorrentes || []) ||
        JSON.stringify(mergedNext.inteligencia || {}) !== JSON.stringify(prev.inteligencia || {});
      if (metaChanged) {
        // Mesma validação de faixa na escrita, pra nunca gravar um valor inválido
        // mesmo que algo no app mande um número fora da faixa.
        const staleDaysValido =
          Number.isFinite(mergedNext.painelStaleDays) && mergedNext.painelStaleDays >= 1 && mergedNext.painelStaleDays <= 365
            ? mergedNext.painelStaleDays
            : 10;
        const dadosMeta = limparUndefined({
            lastSeenByUser: mergedNext.lastSeenByUser || {},
            emailLog: mergedNext.emailLog || [],
            clickCounts: mergedNext.clickCounts || {},
            manualOverrides: mergedNext.manualOverrides || {},
            painelStaleDays: staleDaysValido,
            notificacoesLidas: mergedNext.notificacoesLidas || {},
            processTemplates: Array.isArray(mergedNext.processTemplates) ? mergedNext.processTemplates : [],
            savedFilters: Array.isArray(mergedNext.savedFilters) ? mergedNext.savedFilters : [],
            riscos: Array.isArray(mergedNext.riscos) ? mergedNext.riscos : [],
            menuFavoritos: mergedNext.menuFavoritos || {},
            semanaProcessos: mergedNext.semanaProcessos || {},
            andamentosExecutar: mergedNext.andamentosExecutar || {},
            pautaReuniao: mergedNext.pautaReuniao || { itens: [] },
            driveConfig: mergedNext.driveConfig || {},
            documentVersoes: mergedNext.documentVersoes || {},
            regrasAutomaticas: Array.isArray(mergedNext.regrasAutomaticas) ? mergedNext.regrasAutomaticas : [],
            regrasExecutadas: mergedNext.regrasExecutadas || {},
            colunasListaVisiveis: mergedNext.colunasListaVisiveis || {},
            concorrentes: Array.isArray(mergedNext.concorrentes) ? mergedNext.concorrentes : [],
            inteligencia: mergedNext.inteligencia && typeof mergedNext.inteligencia === "object" ? mergedNext.inteligencia : {},
          });
        // mergeFields: troca só estes campos por inteiro e NUNCA mexe no contador de processos
        ops.push({ ref: META_DOC_REF, type: "set", data: dadosMeta, mergeFields: Object.keys(dadosMeta) });
      }
      if (ops.length > 0) await commitOpsInChunks(ops);
      committedRef.current = mergedNext;
      // Só zera a fila se nada novo entrou enquanto esta gravação estava no ar.
      // Antes, uma edição feita durante a gravação (ex.: ligar um ativo logo
      // depois de abrir o processo) era descartada e sumia no F5.
      if (pendingSaveRef.current && pendingSaveRef.current.next !== next) {
        pendingSaveRef.current.base = mergedNext;
        if (!saveTimeoutRef.current) {
          saveTimeoutRef.current = setTimeout(() => {
            if (pendingSaveRef.current) {
              const { base, next: finalNext } = pendingSaveRef.current;
              writeToFirestore(finalNext, base);
            }
          }, 300);
        }
      } else {
        pendingSaveRef.current = null;
      }
      setSaveError(false);
      retryDelayRef.current = 4000;
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
        retryTimeoutRef.current = null;
      }
    } catch (e) {
      setSaveError({ message: e?.message || String(e) });
    }
  }

  // Mesmas filas de emailLog/clickCounts que o app já usava, preservadas tal e qual.
  const emailLogQueueRef = useRef([]);
  const clickLogQueueRef = useRef([]);
  function logEmailQueued(assunto, destinatarios) {
    emailLogQueueRef.current.push({ assunto, destinatarios, date: new Date().toISOString() });
  }
  function logClickQueued(label) {
    clickLogQueueRef.current.push(label);
  }

  const persist = useCallback((next) => {
    let toSave = next;
    if (emailLogQueueRef.current.length > 0) {
      toSave = { ...toSave, emailLog: [...(toSave.emailLog || []), ...emailLogQueueRef.current].slice(-300) };
      emailLogQueueRef.current = [];
    }
    if (clickLogQueueRef.current.length > 0) {
      const counts = { ...(toSave.clickCounts || {}) };
      clickLogQueueRef.current.forEach((label) => {
        counts[label] = (counts[label] || 0) + 1;
      });
      toSave = { ...toSave, clickCounts: counts };
      clickLogQueueRef.current = [];
    }

    // Feedback visual imediato (não espera a escrita no Firestore).
    setData(toSave);
    // Guarda a base (estado confirmado antes desta leva de edições) só na primeira
    // vez dentro da janela de debounce, pra o diff final comparar contra o que
    // realmente está gravado, não contra um estado otimista intermediário.
    if (!pendingSaveRef.current) {
      pendingSaveRef.current = { base: committedRef.current, next: toSave };
    } else {
      pendingSaveRef.current.next = toSave;
    }

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      if (pendingSaveRef.current) {
        const { base, next: finalNext } = pendingSaveRef.current;
        writeToFirestore(finalNext, base);
      }
    }, 700);
  }, []);

  // Sem isto, um clique (ex.: marcar/desmarcar uma coluna da lista) seguido de
  // um F5 rápido perdia a mudança: o persist() espera 700ms antes de gravar no
  // Firestore (debounce), e um reload nesse meio-tempo cancela a gravação
  // pendente — o usuário via a opção "voltar" ao estado antigo. Aqui forçamos
  // a gravação imediata (best-effort, sem esperar a resposta) assim que a aba
  // começa a fechar/recarregar ou vai pra segundo plano, pra não perder edições
  // feitas nos últimos instantes.
  useEffect(() => {
    function flushPendingSave() {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      if (pendingSaveRef.current) {
        const { base, next: finalNext } = pendingSaveRef.current;
        writeToFirestore(finalNext, base);
      }
    }
    function onVisibilityChange() {
      if (document.visibilityState === "hidden") flushPendingSave();
    }
    window.addEventListener("beforeunload", flushPendingSave);
    window.addEventListener("pagehide", flushPendingSave);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("beforeunload", flushPendingSave);
      window.removeEventListener("pagehide", flushPendingSave);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Nova tentativa automática quando uma gravação falha, com espera crescente —
  // mesmo comportamento de antes, só que agora reescreve o diff, não o JSON inteiro.
  useEffect(() => {
    if (!saveError) return;
    if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
    retryTimeoutRef.current = setTimeout(() => {
      if (pendingSaveRef.current) {
        const { base, next: finalNext } = pendingSaveRef.current;
        writeToFirestore(finalNext, base);
      }
      retryDelayRef.current = Math.min(retryDelayRef.current * 1.5, 30000);
    }, retryDelayRef.current);
    return () => clearTimeout(retryTimeoutRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saveError]);

  // Grava AGORA (sem esperar os 700ms do debounce) e devolve true só se o Firestore confirmou.
  // Usado onde o usuário precisa ter certeza de que salvou (ex.: instalar modelos padrão).
  const persistAgora = useCallback(async (next) => {
    persist(next);
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    const pend = pendingSaveRef.current;
    if (!pend) return true;
    await writeToFirestore(pend.next, pend.base);
    return pendingSaveRef.current === null;
  }, []);

  return { data, loading, saveError, persist, persistAgora, logEmailQueued, logClickQueued, clickLogQueueRef };
}
