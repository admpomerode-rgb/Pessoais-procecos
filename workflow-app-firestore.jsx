import React, { useState, useEffect, useRef, useCallback, Suspense } from "react";
import { useFirestoreData, allocateProcessNumber, definirContadorDeProcessos, createOrcamentoRequest, useOrcamentosLivroCaixa, useOSPendentesVKIndustrial, responderOSComProcesso, enviarViagemAoCaixa, useViagensCaixa, moverEtapaDoProcesso, usePedidosCaixa, usePedidosAcaoEstrategica, responderPedidoAcao, setUsuarioDoc, registrarEventoAutomaticoNoProcesso } from "./firestore-data-layer";
import { auth, firebaseConfig } from "./firebase-config";
import { NOME_OUTRO, ehDoMeuSistema, conferirSenha, estaLiberado, guardarLiberado } from "./acesso-cruzado";
import { instalarModelosPadrao, montarProcessoDePedidoVK, rotuloPedidoVK, MODELOS_PADRAO, etapaDaOS, escolherSetorId, ORIGENS_PEDIDO_VK } from "./modelos-processo";
import { nivelDe as ciNivelDe, normalizarInteligencia as ciNormalizar } from "./inteligencia-core";
import ConcorrentesView from "./concorrentes.jsx";
import { useOcorrenciasLista } from "./ocorrencias-financeiras.jsx";
// Endereço (URL) do Livro Caixa em produção — usado no link "abrir no Livro Caixa" das ocorrências financeiras. Vazio = sem link.
const LIVRO_CAIXA_URL = "https://admpomerode-rgb.github.io/financeiro-livro-caixa/";
import { initializeApp, getApps, deleteApp } from "firebase/app";
import {
  INK,
  PAPER,
  SURFACE,
  TINT,
  BORDER,
  ACCENT,
  ACCENT2,
  MUTED,
  GRAY,
  DANGER,
  WARNING_ORANGE,
  REPLY_BLUE,
  BADGE_BLUE_LIGHT,
  SUCCESS_GREEN,
  DEFAULT_STATUSES,
  styles,
  statusMeta,
  statusPillStyle,
  contrastTextColor,
  htmlToPlainText,
  sectorColorForId,
  processNumberColor,
  processTypeInfo,
  processNumberLabel,
  sectorLabel,
  sectorIndex,
  fmtDate,
  fmtDateTime,
  plainNumber,
  checklistPercentColor,
  formatDuration,
  deadlineInfo,
} from "./ui-shared";

// Telas secundárias (menos usadas no dia a dia) carregadas SOB DEMANDA — o
// navegador só baixa o código de cada uma quando a pessoa realmente clica
// nela, em vez de baixar tudo de uma vez ao abrir o sistema.
const AguardandoView = React.lazy(() => import("./secondary-views").then((m) => ({ default: m.AguardandoView })));
const ArchiveView = React.lazy(() => import("./secondary-views").then((m) => ({ default: m.ArchiveView })));
const TrashView = React.lazy(() => import("./secondary-views").then((m) => ({ default: m.TrashView })));
const DemandasView = React.lazy(() => import("./secondary-views").then((m) => ({ default: m.DemandasView })));
const AdminView = React.lazy(() => import("./secondary-views").then((m) => ({ default: m.AdminView })));
const ManualView = React.lazy(() => import("./secondary-views").then((m) => ({ default: m.ManualView })));
const AcessosView = React.lazy(() => import("./secondary-views").then((m) => ({ default: m.AcessosView })));
const AtividadeView = React.lazy(() => import("./secondary-views").then((m) => ({ default: m.AtividadeView })));

function LazyViewFallback() {
  return (
    <div style={{ padding: 40, textAlign: "center", color: MUTED, fontFamily: "'Inter', sans-serif", fontSize: 13.5 }}>
      Carregando…
    </div>
  );
}

// Rede de segurança: se alguma tela travar com um erro, mostra a mensagem
// na tela em vez de deixar tudo branco — assim dá pra tirar print do erro
// exato sem precisar abrir o console do navegador (F12).
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error("Erro capturado pela ErrorBoundary:", error, info);
    const msg = String((error && error.message) || "");
    // Acontece quando o navegador tinha a página aberta de antes de uma
    // atualização nova ser publicada, e tenta buscar uma parte do sistema
    // que já não existe mais com esse nome (o nome muda a cada publicação).
    // Um recarregamento simples resolve sozinho — só tenta uma vez por
    // sessão, pra não ficar recarregando em loop se o problema for outro.
    const isChunkLoadError = /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i.test(
      msg
    );
    if (isChunkLoadError) {
      try {
        const jaTentou = window.sessionStorage.getItem("recarregouPorChunkDesatualizado");
        if (!jaTentou) {
          window.sessionStorage.setItem("recarregouPorChunkDesatualizado", "1");
          window.location.reload();
        }
      } catch (e) {
        // sem acesso a sessionStorage — deixa a tela de erro normal aparecer
      }
    }
  }
  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            padding: 24,
            margin: 16,
            background: "#FFF1F0",
            border: "2px solid #B3261E",
            borderRadius: 12,
            fontFamily: "'IBM Plex Mono', monospace",
            fontSize: 12.5,
            color: "#04241A",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8, color: "#B3261E" }}>
            ⚠ Algo deu errado nesta tela — tira um print disto:
          </div>
          <div>{String(this.state.error && this.state.error.message)}</div>
          <div style={{ marginTop: 10, opacity: 0.75, fontSize: 11 }}>{this.state.error && this.state.error.stack}</div>
          <button
            style={{
              marginTop: 14,
              padding: "8px 14px",
              background: "#04241A",
              color: "#fff",
              border: "none",
              borderRadius: 8,
              fontFamily: "'Inter', sans-serif",
              fontSize: 13,
              cursor: "pointer",
            }}
            onClick={() => this.setState({ error: null })}
          >
            Tentar de novo
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signOut,
  createUserWithEmailAndPassword,
  getAuth,
  deleteUser,
} from "firebase/auth";
import {
  Plus,
  Bell,
  Search,
  List as ListIcon,
  Trash2,
  X,
  Clock,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  FileText,
  AlertCircle,
  Menu,
  Paperclip,
  Reply,
  Building2,
  Settings2,
  Image as ImageIcon,
  CheckCircle2,
  Circle,
  Folder,
  Tag,
  DollarSign,
  Users,
  User,
  Settings,
  Gavel,
  SlidersHorizontal,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  Globe,
  UserCircle2,
  Lock,
  Archive,
  ArchiveRestore,
  Printer,
  Mail,
  Link2,
  Timer,
  Zap,
  LayoutDashboard,
  Bold,
  Italic,
  Underline,
  Quote,
  ListOrdered,
  List as ListBulletIcon,
  Palette,
  Ban,
  AtSign,
  Pencil,
  Download,
  BarChart3,
  Activity,
  LogIn,
  History,
  ShieldCheck,
  RefreshCw,
  Eye,
} from "lucide-react";

function NavIcone({ cor, children }) {
  return (
    <span
      style={{
        width: 28,
        height: 28,
        borderRadius: 9,
        background: `linear-gradient(145deg, ${cor}, ${cor}CC)`,
        boxShadow: `0 2px 6px ${cor}66`,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {children}
    </span>
  );
}


// Item 4 do redesign ("Favoritos" no menu) — lista fixa dos destinos que
// podem ser favoritados. Mantida separada da renderização de cada botão da
// sidebar pra não precisar tocar em cada um deles.
const MENU_FAVORITAVEIS = [
  { id: "painel", label: "Painel" },
  { id: "dependencias", label: "Mapa de Dependências" },
  { id: "lista", label: "Lista" },
  { id: "pessoais", label: "Processos Pessoais" },
  { id: "aguardando", label: "Aguardando" },
  { id: "atividade", label: "Atividade recente" },
  { id: "documentos", label: "Documentos" },
  { id: "acessos", label: "Acessos" },
  { id: "manual", label: "Manual / Procedimentos" },
  { id: "admin", label: "Administrador" },
  { id: "modelos", label: "Modelos de Processo" },
  { id: "concorrentes", label: "Concorrentes" },
  { id: "inconsistencias", label: "Inconsistências" },
  { id: "riscos", label: "Riscos Operacionais" },
  { id: "regras", label: "Regras Automáticas" },
  { id: "distribuicao", label: "Distribuição de Trabalho" },
  { id: "comparacao", label: "Comparação de Períodos" },
  { id: "agenda", label: "Agenda Operacional" },
  { id: "arquivo", label: "Arquivo" },
  { id: "lixeira", label: "Lixeira" },
];

// Redesign — colunas configuráveis da lista. "Número" e "Título" nunca
// aparecem aqui: são sempre fixas (é o mínimo pra identificar e abrir um
// processo), só as colunas extras podem ser escondidas/mostradas, por
// usuário. COLUNAS_LISTA_PADRAO é o comportamento de antes da mudança, pra
// quem nunca configurou nada continuar vendo exatamente o que já via.
const COLUNAS_LISTA_CONFIGURAVEIS = [
  { id: "setor", label: "Setor" },
  { id: "responsavel", label: "Responsável" },
  { id: "status", label: "Status" },
  { id: "prazo", label: "Prazo" },
  { id: "diasAtividade", label: "Dias sem atividade" },
];
const COLUNAS_LISTA_PADRAO = ["setor", "responsavel", "prazo"];

const NONE_SECTOR = "__none__";
const NONE_PARENT = "__none_parent__";
const NONE_DEPENDENCIA = "__none_dependencia__";
const FINANCEIRO_SECTOR_ID = "setor-financeiro-fixo";
const ADMINISTRATIVO_SECTOR_ID = "setor-administrativo-fixo";
const MANUTENCAO_SECTOR_ID = "setor-manutencao-fixo";

const COLOR_PRESETS = [
  "#12A150",
  "#0A6B45",
  "#2F6FED",
  "#04241A",
  "#4E6556",
  "#B3261E",
  "#1D7A46",
  "#C2410C",
  "#B45309",
  "#7C3AED",
  "#DB2777",
  "#0891B2",
  "#4D7C0F",
  "#78716C",
  "#EAB308",
];

const PRIORITIES = [
  { id: "baixa", label: "Baixa" },
  { id: "media", label: "Média" },
  { id: "alta", label: "Alta" },
];

const EVENT_STATUSES = [
  { id: "andamento", label: "Em andamento", dot: "#F97316" },
  { id: "aguarda", label: "Aguarda Execução", dot: "#FACC15" },
  { id: "aguarda_compra", label: "Aguardando Compra", dot: "#7C4A25" },
  { id: "aguarda_recebimento", label: "Aguardando Recebimento", dot: "#7C3AED" },
  { id: "aguardando_resposta", label: "Aguardando Resposta", dot: "#39FF14" },
  { id: "fazer_urgente", label: "FAZER URGENTE", dot: "#DC2626" },
  { id: "realizado", label: "Realizado", dot: "#1D7A46" },
  { id: "nao_realizado", label: "Não Realizado no Prazo", dot: "#B3261E" },
  { id: "nao_sera_realizado", label: "Não será realizado", dot: "#F472B6" },
  { id: "execucao_travada", label: "Execução Travada", dot: "#B8860B" },
  { id: "em_votacao", label: "Em Votação", dot: "#F97316" },
  { id: "aprovado", label: "Aprovado (votação)", dot: "#1D7A46" },
  { id: "rejeitado", label: "Rejeitado (votação)", dot: "#B3261E" },
  { id: "em_acompanhamento", label: "Em Acompanhamento", dot: "#9CA3AF" },
  { id: "em_analise", label: "Em Análise", dot: "#A8D8B9" },
  { id: "remetido", label: "Remetido para outro processo", dot: "#8B5CF6" },
  { id: "aguarda_analise", label: "Aguarda Análise", dot: "#FDE68A" },
];

const SECTOR_PALETTE = COLOR_PRESETS;

const FIXED_FLOW_STATUS_IDS = ["orcamento_fazer", "orcamento_adiado", "para_decisao", "os_fazer", "os_adiado", "parado"];
const ARCHIVE_GRACE_DAYS = 5;
const STALE_DAYS = 10;

// Projeto de redesign, item 13 — "Registro de causas de atraso". Lista fixa
// de motivos pra não depender de texto livre em todo relatório; "outros"
// permite complementar com texto quando nenhuma opção serve. Deliberadamente
// NÃO tem opção que atribua a demora a uma pessoa específica — o pedido do
// usuário foi explícito: "não atribuir culpa automaticamente a pessoas ou
// setores". O motivo é só sobre a CAUSA, nunca sobre quem é responsável.
// Item 12 — matriz de riscos operacionais. O nível de criticidade NUNCA é uma
// pontuação arbitrária: vem de uma matriz fixa e documentada (Probabilidade x
// Impacto), igual a modelos de gestão de risco usados amplamente. Quem
// cadastra o risco escolhe probabilidade e impacto; o nível é só consulta
// nesta tabela — nada é inferido ou calculado por heurística.
const RISCO_PROBABILIDADES = [
  { id: "baixa", label: "Baixa" },
  { id: "media", label: "Média" },
  { id: "alta", label: "Alta" },
];
const RISCO_IMPACTOS = [
  { id: "baixo", label: "Baixo" },
  { id: "medio", label: "Médio" },
  { id: "alto", label: "Alto" },
];
const RISCO_NIVEL_LABEL = {
  baixo: { label: "Baixo", color: SUCCESS_GREEN },
  medio: { label: "Médio", color: WARNING_ORANGE },
  alto: { label: "Alto", color: DANGER },
  critico: { label: "Crítico", color: DANGER },
};
// Matriz documentada: linhas = probabilidade, colunas = impacto.
const MATRIZ_RISCO = {
  baixa: { baixo: "baixo", medio: "baixo", alto: "medio" },
  media: { baixo: "baixo", medio: "medio", alto: "alto" },
  alta: { baixo: "medio", medio: "alto", alto: "critico" },
};
// Item 18 (parcial) — exportação de relatório. Gera CSV (abre direto no
// Excel/Sheets) no próprio navegador, sem biblioteca nova. PDF e .xlsx de
// verdade exigiriam adicionar e avaliar bibliotecas novas — não implementado
// nesta rodada; CSV cobre a necessidade de "exportar pra planilha" sem esse
// custo adicional.
function exportarCSV(linhas, nomeArquivo) {
  const csv = linhas.map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function nivelRisco(probabilidade, impacto) {
  return (MATRIZ_RISCO[probabilidade] && MATRIZ_RISCO[probabilidade][impacto]) || null;
}

const CAUSAS_ATRASO = [
  { id: "aguardando_fornecedor", label: "Aguardando fornecedor" },
  { id: "aguardando_aprovacao", label: "Aguardando aprovação" },
  { id: "falta_documento", label: "Falta de documento" },
  { id: "falta_material", label: "Falta de material" },
  { id: "dependencia_outro_setor", label: "Dependência de outro setor" },
  { id: "falta_informacao", label: "Falta de informação" },
  { id: "outros", label: "Outro motivo" },
];

function availableStatusesFor(p, statuses) {
  const inOrcamentoFlow = p.sectorId === FINANCEIRO_SECTOR_ID && (p.status === "orcamento_fazer" || p.status === "orcamento_adiado");
  if (inOrcamentoFlow) {
    return statuses.filter((s) => ["orcamento_fazer", "orcamento_adiado", "cancelado", "concluido"].includes(s.id));
  }
  const inOsFlow = p.sectorId === MANUTENCAO_SECTOR_ID && (p.status === "os_fazer" || p.status === "os_adiado");
  if (inOsFlow) {
    return statuses.filter((s) => ["os_fazer", "os_adiado", "cancelado", "concluido"].includes(s.id));
  }
  return statuses.filter((s) => !FIXED_FLOW_STATUS_IDS.includes(s.id) || s.id === p.status);
}

function statusesForSectorBoard(setorId, statuses) {
  const nonFixed = statuses.filter((s) => !FIXED_FLOW_STATUS_IDS.includes(s.id));
  // Item pedido pelo usuário: "Aguarda decisão" precisa poder aparecer no
  // quadro de QUALQUER setor agora — desde que o processo pare de mudar pra
  // Administrativo enquanto espera a decisão, ele continua listado no setor
  // onde já estava, e o quadro daquele setor precisa ter essa coluna também.
  const paraDecisao = statuses.filter((s) => s.id === "para_decisao");
  if (setorId === ADMINISTRATIVO_SECTOR_ID) return [...nonFixed, ...statuses.filter((s) => s.id === "para_decisao" || s.id === "parado")];
  if (setorId === FINANCEIRO_SECTOR_ID)
    return [...nonFixed, ...statuses.filter((s) => s.id === "orcamento_fazer" || s.id === "orcamento_adiado"), ...paraDecisao];
  if (setorId === MANUTENCAO_SECTOR_ID) return [...nonFixed, ...statuses.filter((s) => s.id === "os_fazer" || s.id === "os_adiado"), ...paraDecisao];
  return [...nonFixed, ...paraDecisao];
}

function eventStatusMeta(id) {
  return EVENT_STATUSES.find((s) => s.id === id) || EVENT_STATUSES[0];
}
function sectorColor(index) {
  return SECTOR_PALETTE[index % SECTOR_PALETTE.length];
}
function checklistPercent(p) {
  if (!p.checklistEnabled || !p.checklist || p.checklist.length === 0) return null;
  const done = p.checklist.filter((c) => c.done).length;
  return Math.round((done / p.checklist.length) * 100);
}

function uid() {
  return "p_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function getDeviceToken() {
  try {
    let token = window.localStorage.getItem("processos-device-token");
    if (!token) {
      token = "dev_" + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
      window.localStorage.setItem("processos-device-token", token);
    }
    return token;
  } catch (e) {
    return "dev_sem_storage";
  }
}

function draftStorageKey(processId, replyTo) {
  return `processos-draft-${processId}-${replyTo || "root"}`;
}
function loadDraft(processId, replyTo) {
  try {
    return window.localStorage.getItem(draftStorageKey(processId, replyTo)) || "";
  } catch (e) {
    return "";
  }
}
function saveDraftToStorage(processId, replyTo, html) {
  try {
    const key = draftStorageKey(processId, replyTo);
    const plain = (html || "").replace(/<[^>]*>/g, "").trim();
    if (!plain) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, html);
    }
  } catch (e) {
    // sem acesso ao localStorage
  }
}
function clearDraft(processId, replyTo) {
  try {
    window.localStorage.removeItem(draftStorageKey(processId, replyTo));
  } catch (e) {
    // sem acesso ao localStorage
  }
}
function padNumber(n) {
  return String(n).padStart(4, "0");
}

function isNestableReply(e) {
  return !(e.kind === "transferencia" || e.kind === "vencimento" || (e.kind === "evento" && e.auto === true));
}

function buildDisplayOrder(events, collapsedOverrides, forceExpandSeq) {
  const eventsBySeq = {};
  events.forEach((e) => {
    eventsBySeq[e.seq] = e;
  });

  // Acha o andamento "raiz" da conversa, subindo a cadeia de respostas. Uma resposta a uma
  // resposta continua pertencendo à mesma conversa do andamento original (não cria um novo nível).
  function threadRootSeq(e) {
    if (!e.replyTo || !isNestableReply(e)) return null;
    let current = eventsBySeq[e.replyTo];
    let rootSeq = e.replyTo;
    const visited = new Set([e.seq]);
    while (current && current.replyTo && isNestableReply(current) && !visited.has(current.seq)) {
      visited.add(current.seq);
      rootSeq = current.replyTo;
      current = eventsBySeq[current.replyTo];
    }
    return rootSeq;
  }

  const childrenMap = {};
  events.forEach((e) => {
    const key = threadRootSeq(e) || "root";
    if (!childrenMap[key]) childrenMap[key] = [];
    childrenMap[key].push(e);
  });

  const rootsChrono = [...(childrenMap.root || [])].sort((a, b) => a.seq - b.seq); // cronológico, pra numerar 1,2,3... sem furos
  const rootNumberBySeq = {};
  rootsChrono.forEach((e, i) => {
    rootNumberBySeq[e.seq] = plainNumber(i + 1);
  });
  const roots = [...rootsChrono].sort((a, b) => b.seq - a.seq); // mais recente primeiro, pra exibição
  const numberBySeq = {};
  const order = [];
  const nowMs = Date.now();
  const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

  roots.forEach((rootEv) => {
    const number = rootNumberBySeq[rootEv.seq];
    numberBySeq[rootEv.seq] = number;
    const threadMembers = [...(childrenMap[rootEv.seq] || [])].sort((a, b) => a.seq - b.seq); // cronológico
    const hasRecentReply = threadMembers.some((m) => nowMs - new Date(m.date).getTime() < TWO_DAYS_MS);
    const defaultCollapsed = threadMembers.length > 0 && !hasRecentReply;
    let isCollapsed = collapsedOverrides && collapsedOverrides.has(rootEv.seq) ? collapsedOverrides.get(rootEv.seq) : defaultCollapsed;
    if (forceExpandSeq && (rootEv.seq === forceExpandSeq || threadMembers.some((m) => m.seq === forceExpandSeq))) {
      isCollapsed = false;
    }
    order.push({ event: rootEv, number, depth: 0, descendantCount: threadMembers.length, isCollapsed });
    if (!isCollapsed) {
      threadMembers.forEach((child, i) => {
        const childNumber = `${number}.${i + 1}`;
        numberBySeq[child.seq] = childNumber;
        order.push({ event: child, number: childNumber, depth: 1, descendantCount: 0, isCollapsed: false });
      });
    }
  });

  return { order, numberBySeq };
}

// Item pedido pelo usuário: mensagens automáticas (transferências, avisos de
// decisão, etc.) precisam citar o número EXIBIDO do andamento (que respeita a
// numeração de resposta, tipo "22.3"), não o seq bruto — senão o texto cita um
// número que nunca aparece na tela pro usuário achar.
function displayNumberFor(allEventsIncludingTarget, targetSeq) {
  const { numberBySeq } = buildDisplayOrder(allEventsIncludingTarget);
  return numberBySeq[targetSeq] || plainNumber(targetSeq);
}

// Item pedido pelo usuário: um encaminhamento só conta como concluído de
// verdade se a resposta que ele recebeu estiver, NESTE EXATO MOMENTO, com
// status "Realizado" — não no momento em que foi respondido. Se alguém mudar
// o status da resposta depois (pra outro status, ou de volta pra vazio), o
// encaminhamento reflete isso sozinho, sem precisar editar mais nada.
function encaminhamentoEstaConcluido(item, events) {
  if (!item.respondidoEmSeq) return false;
  const resposta = events.find((e) => e.seq === item.respondidoEmSeq);
  return !!resposta && resposta.status === "realizado";
}
function formatGlobalNumber(n) {
  const year = new Date().getFullYear();
  return `${String(n).padStart(4, "0")}/${year}`;
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderInline(str, colaboradores) {
  const names = (colaboradores || [])
    .map((c) => c.name)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);
  const mentionGroup = names.length ? `|@(${names.join("|")})` : "";
  const regex = new RegExp(`\\{\\{color:(#[0-9a-fA-F]{6})\\|(.*?)\\}\\}|\\*\\*(.*?)\\*\\*|__(.*?)__|\\*(.*?)\\*${mentionGroup}`, "g");
  const parts = [];
  let lastIndex = 0;
  let m;
  let i = 0;
  while ((m = regex.exec(str)) !== null) {
    if (m.index > lastIndex) parts.push(str.slice(lastIndex, m.index));
    if (m[1] !== undefined) {
      parts.push(
        <span key={i++} style={{ color: m[1] }}>
          {m[2]}
        </span>
      );
    } else if (m[3] !== undefined) {
      parts.push(<strong key={i++}>{m[3]}</strong>);
    } else if (m[4] !== undefined) {
      parts.push(<u key={i++}>{m[4]}</u>);
    } else if (m[5] !== undefined) {
      parts.push(<em key={i++}>{m[5]}</em>);
    } else if (m[6] !== undefined) {
      parts.push(
        <span key={i++} style={styles.mentionTag}>
          @{m[6]}
        </span>
      );
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < str.length) parts.push(str.slice(lastIndex));
  return parts;
}

function renderRichText(text, colaboradores) {
  if (!text) return null;
  const lines = text.split("\n");
  const blocks = [];
  let listBuffer = null;

  function flushList() {
    if (!listBuffer) return;
    const items = listBuffer.items.map((it, i) => <li key={i}>{renderInline(it, colaboradores)}</li>);
    blocks.push(
      listBuffer.type === "ol" ? (
        <ol key={blocks.length} style={styles.richList}>
          {items}
        </ol>
      ) : (
        <ul key={blocks.length} style={styles.richList}>
          {items}
        </ul>
      )
    );
    listBuffer = null;
  }

  lines.forEach((line) => {
    const bulletMatch = /^-\s+(.*)/.exec(line);
    const numberedMatch = /^\d+\.\s+(.*)/.exec(line);
    const quoteMatch = /^>\s?(.*)/.exec(line);
    if (bulletMatch) {
      if (!listBuffer || listBuffer.type !== "ul") {
        flushList();
        listBuffer = { type: "ul", items: [] };
      }
      listBuffer.items.push(bulletMatch[1]);
    } else if (numberedMatch) {
      if (!listBuffer || listBuffer.type !== "ol") {
        flushList();
        listBuffer = { type: "ol", items: [] };
      }
      listBuffer.items.push(numberedMatch[1]);
    } else {
      flushList();
      if (quoteMatch) {
        blocks.push(
          <blockquote key={blocks.length} style={styles.richQuote}>
            {renderInline(quoteMatch[1], colaboradores)}
          </blockquote>
        );
      } else if (line.trim() === "") {
        blocks.push(<div key={blocks.length} style={{ height: 8 }} />);
      } else {
        blocks.push(<div key={blocks.length}>{renderInline(line, colaboradores)}</div>);
      }
    }
  });
  flushList();
  return <>{blocks}</>;
}

function renderDescription(text, colaboradores) {
  if (!text) return null;
  if (looksLikeHTML(text)) {
    return <div className="rich-content" dangerouslySetInnerHTML={{ __html: sanitizeHTML(text) }} />;
  }
  return renderRichText(text, colaboradores);
}

function sanitizeHTML(html) {
  if (!html) return "";
  let out = String(html);
  // Tags perigosas inteiras (com o conteúdo de dentro) — remove todas as
  // formas de abrir/fechar, mesmo cortadas/quebradas.
  const perigosas = ["script", "iframe", "object", "embed", "link", "style", "svg", "math", "form", "base", "meta"];
  perigosas.forEach((tag) => {
    out = out.replace(new RegExp(`<${tag}[\\s\\S]*?<\\/${tag}\\s*>`, "gi"), "");
    out = out.replace(new RegExp(`<${tag}[^>]*>`, "gi"), "");
  });
  // Atributos de evento (onclick, onerror, onload...) — com aspas duplas,
  // aspas simples, ou SEM aspas nenhuma (ex: onerror=alert(1)).
  out = out
    .replace(/\son\w+\s*=\s*"[^"]*"/gi, "")
    .replace(/\son\w+\s*=\s*'[^']*'/gi, "")
    .replace(/\son\w+\s*=\s*[^\s>]+/gi, "");
  // Links/imagens que executam código via "javascript:" ou "data:" em vez
  // de apontar pra um endereço de verdade.
  out = out
    .replace(/\s(href|src|action)\s*=\s*"(\s*javascript:|\s*data:text\/html)[^"]*"/gi, "")
    .replace(/\s(href|src|action)\s*=\s*'(\s*javascript:|\s*data:text\/html)[^']*'/gi, "");
  return out;
}

function looksLikeHTML(text) {
  return /<\/?(b|i|u|div|br|ul|ol|li|blockquote|span|p|strong|em)\b|&[a-zA-Z]+;|&#\d+;/i.test(text || "");
}

function escapeHtml(str) {
  return (str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function toDisplayHtml(text) {
  if (!text) return "";
  return looksLikeHTML(text) ? sanitizeHTML(text) : escapeHtml(text).replace(/\n/g, "<br/>");
}

function buildProcessoHtml(processo, statuses, setores) {
  const statusL = statusMeta(processo.status, statuses).label;
  const setorL = sectorLabel(processo.sectorId, setores);
  const eventsHtml = [...processo.events]
    .map(
      (e) => `
      <div class="ev">
        <div class="ev-meta">Andamento nº ${plainNumber(e.seq)} — ${fmtDateTime(e.date)}${e.authorName ? " · " + escapeHtml(e.authorName) : ""}</div>
        <div class="ev-body">${toDisplayHtml(e.description)}</div>
      </div>`
    )
    .join("");
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(processo.number)} — ${escapeHtml(processo.title)}</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; padding: 32px; color: #06281D; max-width: 780px; margin: 0 auto; }
  h1 { font-size: 20px; margin-bottom: 4px; }
  .meta { color: #4E6556; font-size: 13px; margin-bottom: 20px; }
  .desc { border: 1px solid #DEDBCF; border-radius: 8px; padding: 12px 14px; margin-bottom: 24px; }
  h2 { font-size: 15px; border-bottom: 1px solid #DEDBCF; padding-bottom: 6px; margin-top: 28px; }
  .ev { border-top: 1px solid #CFE5D6; padding: 10px 0; }
  .ev-meta { font-size: 11.5px; color: #4E6556; margin-bottom: 4px; }
  .ev-body { font-size: 13.5px; line-height: 1.5; }
  ul, ol { margin: 4px 0; padding-left: 22px; }
  blockquote { margin: 4px 0; padding-left: 10px; border-left: 3px solid #DEDBCF; color: #4E6556; font-style: italic; }
  .howto { background: #E6F6EC; border-radius: 8px; padding: 12px 14px; margin-bottom: 24px; font-size: 12.5px; color: #333; }
  @media print { .howto { display: none; } body { padding: 0; } }
</style>
</head>
<body>
  <div class="howto">Para salvar como PDF: use o menu de impressão do seu navegador (Ctrl+P ou o botão de compartilhar/imprimir) e escolha "Salvar como PDF".</div>
  <h1>${escapeHtml(processo.number)} — ${escapeHtml(processo.title)}</h1>
  <div class="meta">Status: ${escapeHtml(statusL)} · Setor: ${escapeHtml(setorL)} · Aberto em ${fmtDate(processo.createdAt)} · Prioridade: ${escapeHtml(
    PRIORITIES.find((p) => p.id === processo.priority)?.label || ""
  )}${processo.responsible ? " · Responsável: " + escapeHtml(processo.responsible) : ""}</div>
  ${processo.description ? `<div class="desc">${toDisplayHtml(processo.description)}</div>` : ""}
  <h2>Andamentos (${processo.events.length})</h2>
  ${eventsHtml || "<p>Nenhum andamento registrado.</p>"}
</body>
</html>`;
}

function buildBulkHtml(processos, statuses, setores) {
  const sections = processos
    .map((processo) => {
      const statusL = statusMeta(processo.status, statuses).label;
      const setorL = sectorLabel(processo.sectorId, setores);
      const eventsHtml = [...processo.events]
        .map(
          (e) => `
          <div class="ev">
            <div class="ev-meta">Andamento nº ${plainNumber(e.seq)} — ${fmtDateTime(e.date)}${e.authorName ? " · " + escapeHtml(e.authorName) : ""}</div>
            <div class="ev-body">${toDisplayHtml(e.description)}</div>
          </div>`
        )
        .join("");
      return `
      <section class="processo">
        <h1>${escapeHtml(processo.number)} — ${escapeHtml(processo.title)}</h1>
        <div class="meta">Status: ${escapeHtml(statusL)} · Setor: ${escapeHtml(setorL)} · Aberto em ${fmtDate(processo.createdAt)}</div>
        ${processo.description ? `<div class="desc">${toDisplayHtml(processo.description)}</div>` : ""}
        <h2>Andamentos (${processo.events.length})</h2>
        ${eventsHtml || "<p>Nenhum andamento registrado.</p>"}
      </section>`;
    })
    .join("");

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Exportação de ${processos.length} processo(s)</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; padding: 32px; color: #06281D; max-width: 780px; margin: 0 auto; }
  h1 { font-size: 20px; margin-bottom: 4px; }
  .meta { color: #4E6556; font-size: 13px; margin-bottom: 20px; }
  .desc { border: 1px solid #DEDBCF; border-radius: 8px; padding: 12px 14px; margin-bottom: 24px; }
  h2 { font-size: 15px; border-bottom: 1px solid #DEDBCF; padding-bottom: 6px; margin-top: 28px; }
  .ev { border-top: 1px solid #CFE5D6; padding: 10px 0; }
  .ev-meta { font-size: 11.5px; color: #4E6556; margin-bottom: 4px; }
  .ev-body { font-size: 13.5px; line-height: 1.5; }
  ul, ol { margin: 4px 0; padding-left: 22px; }
  blockquote { margin: 4px 0; padding-left: 10px; border-left: 3px solid #DEDBCF; color: #4E6556; font-style: italic; }
  .processo { margin-bottom: 48px; }
  .processo:not(:first-child) { border-top: 3px double #06281D; padding-top: 32px; page-break-before: always; }
  .howto { background: #E6F6EC; border-radius: 8px; padding: 12px 14px; margin-bottom: 24px; font-size: 12.5px; color: #333; }
  @media print { .howto { display: none; } body { padding: 0; } }
</style>
</head>
<body>
  <div class="howto">Para salvar como PDF: use o menu de impressão do seu navegador (Ctrl+P) e escolha "Salvar como PDF". Cada processo começa numa página nova ao imprimir.</div>
  ${sections}
</body>
</html>`;
}

function BulkExportLink({ processos, statuses, setores, label }) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    if (processos.length === 0) {
      setUrl(null);
      return;
    }
    const html = buildBulkHtml(processos, statuses, setores);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const objUrl = URL.createObjectURL(blob);
    setUrl(objUrl);
    return () => URL.revokeObjectURL(objUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [processos.length, processos.map((p) => p.id + p.updatedAt).join(",")]);

  if (processos.length === 0) return null;

  const dateStr = new Date().toISOString().slice(0, 10);

  return (
    <a href={url || "#"} download={`processos-export-${dateStr}.html`} style={styles.secondaryBtnLink} title="Baixa todos estes processos num único arquivo">
      <Printer size={14} /> {label || `Exportar todos (${processos.length})`}
    </a>
  );
}

function loadJsPDF() {
  return new Promise((resolve, reject) => {
    if (window.jspdf && window.jspdf.jsPDF) return resolve(window.jspdf.jsPDF);
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
    script.onload = () => {
      if (window.jspdf && window.jspdf.jsPDF) resolve(window.jspdf.jsPDF);
      else reject(new Error("Biblioteca de PDF carregou, mas não ficou disponível."));
    };
    script.onerror = () => reject(new Error("Não foi possível carregar a biblioteca de PDF."));
    document.head.appendChild(script);
  });
}

function buildProcessoPdf(JsPdfClass, processo, statuses, setores, assuntos, colaboradores) {
  const doc = new JsPdfClass({ unit: "pt", format: "a4" });
  const marginX = 44;
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth();
  const maxWidth = pageWidth - marginX * 2;
  let y = 56;

  function ensureSpace(lineHeight) {
    if (y + lineHeight > pageHeight - 46) {
      doc.addPage();
      y = 56;
    }
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  const tituloLinhas = doc.splitTextToSize(`${processNumberLabel(processo)} — ${processo.title}`, maxWidth);
  tituloLinhas.forEach((line) => {
    ensureSpace(20);
    doc.text(line, marginX, y);
    y += 20;
  });
  y += 4;

  doc.setDrawColor(220, 220, 220);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 18;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(90, 90, 90);
  const statusL = statusMeta(processo.status, statuses).label;
  const setorL = sectorLabel(processo.sectorId, setores);
  const prioridadeL = PRIORITIES.find((p) => p.id === processo.priority)?.label || "—";
  const classificacaoL = processo.classification === "especial" ? "Especial" : "Simples";
  const assuntoL = processo.assuntoId && assuntos ? (assuntos.find((a) => a.id === processo.assuntoId) || {}).name : null;

  const linhaTopo1 = `Status: ${statusL}   ·   Setor: ${setorL}   ·   Prioridade: ${prioridadeL}   ·   Classificação: ${classificacaoL}`;
  doc.splitTextToSize(linhaTopo1, maxWidth).forEach((line) => {
    ensureSpace(15);
    doc.text(line, marginX, y);
    y += 15;
  });
  let linhaTopo2 = `Aberto em ${fmtDateTime(processo.createdAt)}`;
  if (processo.dueDate) linhaTopo2 += `   ·   Prazo do processo: ${fmtDate(processo.dueDate)}`;
  if (assuntoL) linhaTopo2 += `   ·   Assunto: ${assuntoL}`;
  if (processo.pausedAt) linhaTopo2 += `   ·   PROCESSO PARADO`;
  if (processo.archived) linhaTopo2 += `   ·   Arquivado`;
  doc.splitTextToSize(linhaTopo2, maxWidth).forEach((line) => {
    ensureSpace(15);
    doc.text(line, marginX, y);
    y += 15;
  });
  y += 8;
  doc.setTextColor(20, 20, 20);

  if (processo.description) {
    const descPlain = htmlToPlainText(processo.description);
    if (descPlain) {
      doc.setFontSize(10.5);
      const lines = doc.splitTextToSize(descPlain, maxWidth);
      lines.forEach((line) => {
        ensureSpace(15);
        doc.text(line, marginX, y);
        y += 15;
      });
      y += 12;
    }
  }

  // Checklist, se habilitado
  if (processo.checklistEnabled && processo.checklist && processo.checklist.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    ensureSpace(22);
    doc.text(`${processo.checklistName || "Checklist"} (${processo.checklist.filter((i) => i.done).length}/${processo.checklist.length})`, marginX, y);
    y += 18;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    processo.checklist.forEach((item) => {
      const marca = item.done ? "[x]" : "[ ]";
      const prazoTxt = item.deadline ? `  (prazo: ${fmtDateTime(item.deadline)})` : "";
      const lines = doc.splitTextToSize(`${marca} ${item.text}${prazoTxt}`, maxWidth);
      lines.forEach((line) => {
        ensureSpace(14);
        doc.text(line, marginX, y);
        y += 14;
      });
    });
    y += 10;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  ensureSpace(24);
  doc.text(`Andamentos (${processo.events.length})`, marginX, y);
  y += 20;

  [...processo.events]
    .sort((a, b) => a.seq - b.seq)
    .forEach((e) => {
      ensureSpace(34);
      doc.setDrawColor(230, 230, 230);
      doc.line(marginX, y - 8, pageWidth - marginX, y - 8);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(90, 90, 90);
      doc.text(`Nº ${plainNumber(e.seq)}  ·  ${fmtDateTime(e.date)}${e.authorName ? "  ·  " + e.authorName : ""}`, marginX, y);
      y += 13;

      // Linha de metadados: setor à época, status, prazo, demandado a, kind especial
      const metaBits = [];
      if (e.sectorAtTime) metaBits.push(sectorLabel(e.sectorAtTime, setores));
      if (e.status) metaBits.push(`Status: ${eventStatusMeta(e.status).label}`);
      if (e.deadline) metaBits.push(`Prazo: ${fmtDateTime(e.deadline)}`);
      if (e.assignedToId && colaboradores) {
        const colab = colaboradores.find((c) => c.id === e.assignedToId);
        if (colab) metaBits.push(`Demandado a: ${colab.name}`);
      }
      if (e.kind === "transferencia") metaBits.push("Transferência de setor");
      if (e.kind === "decisao") metaBits.push(e.decisionType === "final" ? "Decisão final" : "Decisão intermediária");
      if (e.kind === "orcamento" && e.orcamentoType === "pedido") metaBits.push(`Pedido de orçamento${e.fornecedor ? " — " + e.fornecedor : ""}${e.valor ? " — R$ " + e.valor : ""}`);
      if (e.kind === "orcamento" && e.orcamentoType === "opcao") metaBits.push(`Resposta de orçamento${e.loja ? " — " + e.loja : ""}${e.preco ? " — R$ " + e.preco : ""}`);
      if (e.driveLink) metaBits.push("Anexo: link do Google Drive");
      if (e.attachments && e.attachments.length > 0) metaBits.push(`${e.attachments.length} anexo(s)`);
      if (e.replyTo) metaBits.push(`Resposta ao andamento nº ${plainNumber(e.replyTo)}`);
      if (metaBits.length > 0) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(120, 120, 120);
        doc.splitTextToSize(metaBits.join("   ·   "), maxWidth).forEach((line) => {
          ensureSpace(12);
          doc.text(line, marginX, y);
          y += 12;
        });
      }
      y += 3;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(20, 20, 20);
      const plain = htmlToPlainText(e.description) || "(sem descrição)";
      const lines = doc.splitTextToSize(plain, maxWidth);
      lines.forEach((line) => {
        ensureSpace(14);
        doc.text(line, marginX, y);
        y += 14;
      });
      y += 10;
    });

  return doc;
}

function PdfExportLink({ processo, statuses, setores, assuntos, colaboradores }) {
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState(null);

  async function handleClick() {
    setGerando(true);
    setErro(null);
    try {
      const JsPdfClass = await loadJsPDF();
      const doc = buildProcessoPdf(JsPdfClass, processo, statuses, setores, assuntos, colaboradores);
      const blob = doc.output("blob");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${processo.number.replace(/[^\w-]/g, "_")}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 8000);
    } catch (e) {
      setErro("Não foi possível gerar o PDF agora.");
    } finally {
      setGerando(false);
    }
  }

  return (
    <>
      <button
        style={{ ...styles.secondaryBtnLink, border: "none", cursor: gerando ? "default" : "pointer" }}
        onClick={handleClick}
        disabled={gerando}
        title="Baixa este processo em PDF"
      >
        <FileText size={14} /> {gerando ? "Gerando PDF..." : "Exportar PDF"}
      </button>
      {erro && <div style={styles.attachErrorHint}>{erro}</div>}
    </>
  );
}

// Item 18 — Relatório de pendências em PDF de verdade. Reaproveita a mesma
// biblioteca já usada pra exportar um processo (loadJsPDF, carregada via CDN
// só quando usada, sem dependência nova no projeto) — só desenha uma tabela
// simples em vez do relatório detalhado de um processo. Sempre identifica
// período/filtros aplicados e a data de geração, como o documento pediu.
function buildRelatorioPendenciasPdf(JsPdfClass, linhas, { titulo, filtrosDescricao }) {
  const doc = new JsPdfClass({ unit: "pt", format: "a4" });
  const marginX = 40;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxWidth = pageWidth - marginX * 2;
  let y = 50;

  function ensureSpace(h) {
    if (y + h > pageHeight - 40) {
      doc.addPage();
      y = 50;
    }
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(titulo, marginX, y);
  y += 20;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(100, 100, 100);
  doc.text(`Gerado em ${new Date().toLocaleString("pt-BR")}${filtrosDescricao ? ` — Filtros: ${filtrosDescricao}` : " — Sem filtros aplicados"}`, marginX, y);
  y += 10;
  doc.setDrawColor(210, 210, 210);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 16;
  doc.setTextColor(20, 20, 20);

  const colWidths = [70, 170, 90, 90, 100, 70];
  const header = ["Número", "Título", "Setor", "Status", "Responsável", "Dias parado"];

  function desenharLinha(cols, bold) {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(9);
    let x = marginX;
    const alturaLinha = 14;
    ensureSpace(alturaLinha);
    cols.forEach((texto, i) => {
      const linhasTexto = doc.splitTextToSize(String(texto ?? ""), colWidths[i] - 4);
      doc.text(linhasTexto[0] || "", x, y);
      x += colWidths[i];
    });
    y += alturaLinha;
  }

  desenharLinha(header, true);
  if (linhas.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    ensureSpace(16);
    doc.text("Nenhum processo encontrado com os filtros atuais.", marginX, y);
  } else {
    linhas.forEach((row) => desenharLinha(row, false));
  }

  return doc;
}

function RelatorioPendenciasPdfButton({ ativos, statuses, setores, colaboradores, nomeResponsavel, diasFn, titulo, filtrosDescricao }) {
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState(null);

  async function handleClick() {
    setGerando(true);
    setErro(null);
    try {
      const JsPdfClass = await loadJsPDF();
      const linhas = ativos.map((p) => [
        processNumberLabel(p),
        p.title,
        sectorLabel(p.sectorId, setores),
        (statuses.find((s) => s.id === p.status) || {}).label || p.status,
        nomeResponsavel(p),
        diasFn(p),
      ]);
      const doc = buildRelatorioPendenciasPdf(JsPdfClass, linhas, { titulo, filtrosDescricao });
      const blob = doc.output("blob");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `relatorio-pendencias-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 8000);
    } catch (e) {
      setErro("Não foi possível gerar o PDF agora.");
    } finally {
      setGerando(false);
    }
  }

  return (
    <>
      <button style={styles.filterChip} onClick={handleClick} disabled={gerando}>
        {gerando ? "Gerando PDF..." : "Exportar pendências (PDF)"}
      </button>
      {erro && <div style={styles.attachErrorHint}>{erro}</div>}
    </>
  );
}

function ExportLink({ processo, statuses, setores }) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    const html = buildProcessoHtml(processo, statuses, setores);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const objUrl = URL.createObjectURL(blob);
    setUrl(objUrl);
    return () => URL.revokeObjectURL(objUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [processo.id, processo.updatedAt, processo.events.length]);

  return (
    <a
      href={url || "#"}
      download={`${processo.number.replace(/[^\w-]/g, "_")}.html`}
      style={styles.secondaryBtnLink}
      title="Baixa um arquivo para abrir no navegador e depois salvar como PDF"
    >
      <Printer size={14} /> Exportar
    </a>
  );
}

function BackupExportLink({ data }) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const objUrl = URL.createObjectURL(blob);
    setUrl(objUrl);
    return () => URL.revokeObjectURL(objUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.processos.length, data.processos.map((p) => p.updatedAt).join(","), data.setores, data.statuses, data.usuarios, data.colaboradores]);

  const dateStr = new Date().toISOString().slice(0, 10);

  return (
    <a href={url || "#"} download={`livro-de-processos-backup-${dateStr}.json`} style={styles.backupLink} title="Baixa uma cópia de segurança de todos os processos">
      <Download size={13} /> Exportar backup completo
    </a>
  );
}

function execCmd(editorRef, onChangeHtml, cmd, val) {
  const el = editorRef.current;
  if (!el) return;
  el.focus();
  document.execCommand(cmd, false, val);
  onChangeHtml(el.innerHTML);
}

function insertMention(editorRef, onChangeHtml, name) {
  const el = editorRef.current;
  if (!el) return;
  el.focus();
  const html = `<span style="color:${ACCENT};background:${TINT};border-radius:4px;padding:0 4px;font-weight:600;">@${name}</span>&nbsp;`;
  const ok = document.execCommand("insertHTML", false, html);
  if (!ok) el.innerHTML += html;
  onChangeHtml(el.innerHTML);
}

function insertListItem(editorRef, onChangeHtml, ordered) {
  const el = editorRef.current;
  if (!el) return;
  el.focus();
  const tag = ordered ? "ol" : "ul";
  const sel = window.getSelection();
  const selectedText = sel && sel.rangeCount > 0 ? sel.toString() : "";
  const itemText = selectedText || "Item";

  // Se o cursor já está dentro de uma lista do mesmo tipo, continua a sequência (novo <li>) em vez de criar outra lista.
  let node = sel && sel.rangeCount > 0 ? sel.anchorNode : null;
  let listNode = null;
  while (node && node !== el) {
    if (node.nodeType === 1 && node.tagName && node.tagName.toLowerCase() === tag) {
      listNode = node;
      break;
    }
    node = node.parentNode;
  }

  if (listNode) {
    const li = document.createElement("li");
    li.textContent = itemText;
    listNode.appendChild(li);
    const range = document.createRange();
    range.selectNodeContents(li);
    sel.removeAllRanges();
    sel.addRange(range);
  } else {
    const html = `<${tag}><li>${escapeHtml(itemText)}</li></${tag}>`;
    const ok = document.execCommand("insertHTML", false, html);
    if (!ok) el.innerHTML += html;
  }
  onChangeHtml(el.innerHTML);
}

function elapsedLabel(createdAt, nowTs) {
  if (!createdAt) return null;
  const start = new Date(createdAt).getTime();
  if (Number.isNaN(start)) return null;
  return formatDuration(nowTs - start);
}

function nextDeadlineEvent(events, nowTs) {
  const upcoming = events
    .filter((e) => e.kind === "evento" && e.deadline && new Date(e.deadline).getTime() > nowTs)
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline));
  return upcoming[0] || null;
}

function buildMailto(colaboradorIds, colaboradores, subject, body) {
  const emails = (colaboradorIds || [])
    .map((id) => colaboradores.find((c) => c.id === id))
    .filter((c) => c && c.email && c.email.trim())
    .map((c) => c.email.trim());
  if (emails.length === 0) return null;
  const params = new URLSearchParams({ subject, body });
  return `mailto:${emails.join(",")}?${params.toString().replace(/\+/g, "%20")}`;
}

function resizeImageFile(file, maxDim = 1400, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxDim) {
          height = Math.round(height * (maxDim / width));
          width = maxDim;
        } else if (height > maxDim) {
          width = Math.round(width * (maxDim / height));
          height = maxDim;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
async function filesToAttachments(fileList) {
  const files = Array.from(fileList);
  const results = [];
  const errors = [];
  for (const f of files) {
    const nameLower = (f.name || "").toLowerCase();
    const isImage = f.type.startsWith("image/") || /\.(jpe?g|png|gif|webp|heic|heif|bmp)$/.test(nameLower);
    const isPdf = f.type === "application/pdf" || nameLower.endsWith(".pdf");
    try {
      if (isImage) {
        const dataUrl = await resizeImageFile(f);
        results.push({ id: uid(), name: f.name, type: "image", dataUrl });
      } else if (isPdf) {
        if (f.size > 12 * 1024 * 1024) {
          errors.push(`"${f.name}" é muito grande (máx. 12MB por PDF).`);
          continue;
        }
        const dataUrl = await readAsDataURL(f);
        results.push({ id: uid(), name: f.name, type: "pdf", dataUrl });
      } else {
        errors.push(`Tipo não suportado: "${f.name}" (detectado como "${f.type || "desconhecido"}"). Envie apenas imagens ou PDF.`);
      }
    } catch (e) {
      errors.push(`Não foi possível processar "${f.name}".`);
    }
  }
  return { results, errors };
}

// ---------- Google Drive (via Apps Script do próprio usuário) ----------
function lerComoBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
function dataUrlParaBase64(dataUrl) {
  return String(dataUrl).split(",")[1] || "";
}
function driveMiniatura(driveId, largura) {
  return `https://drive.google.com/thumbnail?id=${driveId}&sz=w${largura || 400}`;
}

// Anexos de um andamento: fotos com miniatura (abrem numa tela grande) e documentos.
function AnexosAndamento({ attachments, onAdd }) {
  const [aberta, setAberta] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(null);
  async function enviar(files) {
    setEnviando(true);
    setErro(null);
    try {
      const e = await onAdd(files);
      if (e) setErro(e);
    } catch (x) {
      setErro(String(x?.message || x));
    } finally {
      setEnviando(false);
    }
  }
  const fotos = attachments.filter((a) => a.type === "image");
  const srcPequena = (a) => (a.drive ? driveMiniatura(a.driveId, 400) : a.dataUrl);
  const srcGrande = (a) => (a.drive ? driveMiniatura(a.driveId, 1600) : a.dataUrl);
  const idx = aberta ? fotos.findIndex((f) => f.id === aberta) : -1;
  const atual = idx >= 0 ? fotos[idx] : null;
  return (
    <>
      <div style={styles.attachmentsRow}>
        {attachments.map((a) =>
          a.type === "image" ? (
            <img key={a.id} src={srcPequena(a)} alt={a.name} title={a.name} style={{ ...styles.attachmentThumb, cursor: "zoom-in" }} onClick={() => setAberta(a.id)} />
          ) : a.drive ? (
            <a key={a.id} href={a.url} target="_blank" rel="noreferrer" style={styles.attachmentFileChip} title={a.name}>
              <FileText size={12} /> {a.name}
            </a>
          ) : a.type === "link" ? (
            <a key={a.id} href={a.dataUrl} target="_blank" rel="noreferrer" style={styles.attachmentFileChip} title={a.name}>
              <FileText size={12} /> {a.name}
            </a>
          ) : (
            <a key={a.id} href={a.dataUrl} download={a.name} style={styles.attachmentFileChip} title={a.name}>
              <FileText size={12} /> {a.name}
            </a>
          )
        )}
        {onAdd && (
          <label className="no-print" style={{ ...styles.attachmentFileChip, cursor: "pointer", borderStyle: "dashed" }}>
            {enviando ? "Enviando para o Drive…" : "📎 Adicionar arquivo"}
            <input
              type="file"
              multiple
              disabled={enviando}
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv"
              style={{ display: "none" }}
              onChange={(e) => {
                if (e.target.files && e.target.files.length) enviar(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        )}
      </div>
      {erro && <div style={styles.attachErrorHint}>{erro}</div>}
      {atual && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(5,7,12,0.92)", zIndex: 200, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 16 }}
          onClick={() => setAberta(null)}
        >
          <img src={srcGrande(atual)} alt={atual.name} style={{ maxWidth: "100%", maxHeight: "78vh", borderRadius: 10, objectFit: "contain" }} onClick={(e) => e.stopPropagation()} />
          <div style={{ color: "#fff", marginTop: 12, fontSize: 14, textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
            {atual.name} {fotos.length > 1 ? `(${idx + 1} de ${fotos.length})` : ""}
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap", justifyContent: "center" }} onClick={(e) => e.stopPropagation()}>
            {fotos.length > 1 && (
              <button style={{ ...styles.secondaryBtn, borderRadius: 20 }} onClick={() => setAberta(fotos[(idx - 1 + fotos.length) % fotos.length].id)}>‹ Anterior</button>
            )}
            {atual.drive && (
              <a href={atual.url} target="_blank" rel="noreferrer" style={{ ...styles.secondaryBtn, borderRadius: 20, textDecoration: "none" }}>Abrir no Drive</a>
            )}
            {fotos.length > 1 && (
              <button style={{ ...styles.secondaryBtn, borderRadius: 20 }} onClick={() => setAberta(fotos[(idx + 1) % fotos.length].id)}>Próxima ›</button>
            )}
            <button style={{ ...styles.addEventBtn, borderRadius: 20 }} onClick={() => setAberta(null)}>Fechar ✕</button>
          </div>
        </div>
      )}
    </>
  );
}

function DriveConfigModal({ cfg, onSave, onClose }) {
  const [url, setUrl] = useState(cfg.url || "");
  const [token, setToken] = useState(cfg.token || "");
  const [msg, setMsg] = useState(null);
  const [testando, setTestando] = useState(false);
  async function testarESalvar() {
    setMsg(null);
    if (!url.trim().startsWith("https://script.google.com/") || !token.trim()) {
      setMsg({ erro: true, texto: "Preencha o endereço (começa com https://script.google.com/) e a senha." });
      return;
    }
    setTestando(true);
    try {
      const r = await fetch(`${url.trim()}?token=${encodeURIComponent(token.trim())}`);
      const j = await r.json();
      if (!j.ok) throw new Error("A senha não confere com a do programa no Google.");
      onSave({ url: url.trim(), token: token.trim() });
      setMsg({ erro: false, texto: "Conectado! Já pode anexar arquivos nos andamentos." });
    } catch (e) {
      setMsg({ erro: true, texto: `Não consegui conectar: ${e.message || e}` });
    } finally {
      setTestando(false);
    }
  }
  return (
    <div style={styles.modalOverlay} onClick={onClose}>
      <div style={{ ...styles.modal, maxWidth: 480, width: "calc(100% - 32px)", borderRadius: 16 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ fontFamily: "'Nunito', serif", fontWeight: 600, fontSize: 20, marginBottom: 6 }}>📁 Conectar ao Google Drive</div>
        <div style={{ fontSize: 13.5, color: MUTED, marginBottom: 12 }}>Cole aqui o endereço do programa que você criou no Google e a senha que você escolheu nele.</div>
        <label style={styles.deadlineComposerLabel}>Endereço do programa</label>
        <input style={{ ...styles.input, width: "100%", boxSizing: "border-box", marginBottom: 10 }} placeholder="https://script.google.com/macros/s/..." value={url} onChange={(e) => setUrl(e.target.value)} />
        <label style={styles.deadlineComposerLabel}>Senha</label>
        <input style={{ ...styles.input, width: "100%", boxSizing: "border-box", marginBottom: 10 }} type="password" value={token} onChange={(e) => setToken(e.target.value)} />
        {msg && (
          <div style={{ background: msg.erro ? "#FDECEA" : "#EAF7EF", color: msg.erro ? "#B3261E" : "#1D7A46", borderRadius: 10, padding: "8px 12px", fontSize: 13.5, marginBottom: 10 }}>{msg.texto}</div>
        )}
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button style={{ ...styles.secondaryBtn, borderRadius: 20 }} onClick={onClose}>Fechar</button>
          <button style={{ ...styles.addEventBtn, borderRadius: 20, opacity: testando ? 0.7 : 1 }} disabled={testando} onClick={testarESalvar}>
            {testando ? "Testando…" : "Testar e salvar"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- Ordens para o Livro Caixa: ativos ligados ao processo ----------
function AtivosVinculadosCapa({ processo, catalogo, onChange, extra = null }) {
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState(false);
  const ligados = processo.ativosVinculados || [];
  const editavel = !processo.archived;
  const termo = busca.trim().toLowerCase();
  const opcoes = catalogo
    .filter((a) => !ligados.some((l) => l.id === a.id))
    .filter((a) => !termo || String(a.nome || "").toLowerCase().includes(termo) || String(a.numero || "").toLowerCase().includes(termo))
    .slice(0, 8);
  const brl = (v) => (typeof v === "number" ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "");
  if (!ligados.length && !editavel) return null;
  return (
    <div className="no-print" style={{ marginTop: 12 }}>
      <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: "rgba(255,255,255,0.75)", marginBottom: 6 }}>
        
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
        {ligados.map((a) => (
          <span key={a.id} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "rgba(255,255,255,0.16)", border: "1px solid rgba(255,255,255,0.3)", color: "#fff", borderRadius: 20, padding: "5px 10px", fontSize: 13 }}>
            {a.nome}{a.numero ? ` · nº ${a.numero}` : ""}
            {editavel && (
              <button style={{ background: "none", border: "none", color: "#fff", cursor: "pointer", fontSize: 13, padding: 0 }} title="Desligar" onClick={() => onChange(ligados.filter((x) => x.id !== a.id))}>✕</button>
            )}
          </span>
        ))}
        {extra}
      </div>
      {false && aberto && editavel && (
        <div style={{ marginTop: 8, background: "#fff", borderRadius: 12, padding: 10, maxWidth: 420, color: "#1B2033" }}>
          {catalogo.length === 0 ? (
            <div style={{ fontSize: 13.5 }}>A lista de ativos ainda não chegou. No <b>Livro Caixa</b>, abra a <b>Integração — Livro de Processos</b> e sincronize.</div>
          ) : (
            <>
              <input style={{ ...styles.input, width: "100%", boxSizing: "border-box" }} autoFocus placeholder="🔎 Digite o nome ou o número do ativo" value={busca} onChange={(e) => setBusca(e.target.value)} />
              {opcoes.map((a) => (
                <div key={a.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 6px", borderBottom: "1px solid #EEF0F5", cursor: "pointer", fontSize: 13.5 }}
                  onClick={() => { onChange([...ligados, { id: a.id, nome: a.nome, numero: a.numero || "" }]); setBusca(""); setAberto(false); }}>
                  <span>📦 {a.nome}{a.numero ? ` · nº ${a.numero}` : ""}</span>
                  <span style={{ color: "#6B7280" }}>{brl(a.valorAtual)}</span>
                </div>
              ))}
              {opcoes.length === 0 && <div style={{ fontSize: 13, color: "#6B7280", marginTop: 8 }}>Nenhum ativo encontrado.</div>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

const ORDEM_TIPOS = [
  { id: "recalcular_valor", icone: "💲", nome: "Recalcular o valor do ativo", ativo: true },
  { id: "dar_baixa", icone: "⬇️", nome: "Dar baixa no ativo", ativo: true },
  { id: "observacao", icone: "👁️", nome: "Marcar em observação", ativo: true },
  { id: "mudar_vida_util", icone: "🛠️", nome: "Mudar vida útil ou estado", ativo: true },
  { id: "anotacao", icone: "📝", nome: "Fazer anotação na ficha do ativo", ativo: true },
  { id: "incorporar_ativo", icone: "📥", nome: "Incorporar novo ativo", ativo: false },
  { id: "corrigir_lancamento", icone: "🧾", nome: "Corrigir um lançamento", ativo: false },
];

const CATEGORIAS_NOVO_ATIVO = ["Máquinas e equipamentos", "Ferramentas", "Computadores e periféricos", "Móveis e utensílios", "Instalações", "Edificações", "Terreno", "Veículo de passeio", "Veículo de carga", "Motocicleta", "Outro"];

// Campos da ordem que a decisão manda para o Livro Caixa (opcional).
function OrdemLivroCaixaCampos({ ativosVinculados, lancamentosCatalogo, value, onChange }) {
  const [buscaLanc, setBuscaLanc] = useState("");
  const v = value || {};
  const set = (patch) => onChange({ ...v, ...patch });
  const tipoInfo = ORDEM_TIPOS.find((t) => t.id === v.tipo);
  const termo = buscaLanc.trim().toLowerCase();
  const lancs = lancamentosCatalogo
    .filter((l) => !termo || String(l.descricao || "").toLowerCase().includes(termo))
    .slice(0, 6);
  const brl = (n) => (typeof n === "number" ? n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "");
  return (
    <div style={styles.composerRow}>
      <label style={styles.deadlineComposerLabel}>📤 Ordem para o Livro Caixa (opcional)</label>
      <select
        style={styles.select}
        value={v.tipo || ""}
        onChange={(e) => onChange(e.target.value ? { tipo: e.target.value, ativoId: (ativosVinculados[0] || {}).id || "" } : null)}
      >
        <option value="">Nenhuma — só registrar a decisão</option>
        {ORDEM_TIPOS.map((t) => (
          <option key={t.id} value={t.id}>{t.icone} {t.nome}</option>
        ))}
      </select>
      {tipoInfo && tipoInfo.ativo && (
        ativosVinculados.length === 0 ? (
          <div style={styles.attachHint}>Ligue um ativo a este processo, na capa (“📦 Ativos ligados”), para dar essa ordem.</div>
        ) : (
          <select style={{ ...styles.select, marginTop: 8 }} value={v.ativoId || ""} onChange={(e) => set({ ativoId: e.target.value })}>
            {ativosVinculados.map((a) => (
              <option key={a.id} value={a.id}>📦 {a.nome}{a.numero ? ` · nº ${a.numero}` : ""}</option>
            ))}
          </select>
        )
      )}
      {v.tipo === "recalcular_valor" && (
        <input style={{ ...styles.input, marginTop: 8 }} inputMode="decimal" placeholder="Novo valor do ativo, ex.: 2900,00" value={v.novoValor || ""} onChange={(e) => set({ novoValor: e.target.value })} />
      )}
      {v.tipo === "mudar_vida_util" && (
        <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
          <input style={{ ...styles.input, flex: 1, minWidth: 140 }} inputMode="numeric" placeholder="Nova vida útil (anos)" value={v.novaVidaUtil || ""} onChange={(e) => set({ novaVidaUtil: e.target.value })} />
          <select style={{ ...styles.select, flex: 1, minWidth: 140 }} value={v.estado || ""} onChange={(e) => set({ estado: e.target.value })}>
            <option value="">Estado: não mudar</option>
            <option value="Em uso">Em uso</option>
            <option value="Parado">Parado</option>
            <option value="Em manutenção">Em manutenção</option>
          </select>
        </div>
      )}
      {v.tipo === "incorporar_ativo" && (
        <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
          <input style={{ ...styles.input, flex: "1 1 100%" }} placeholder="Nome do novo ativo, ex.: Forno industrial" value={v.nomeAtivo || ""} onChange={(e) => set({ nomeAtivo: e.target.value })} />
          <input style={{ ...styles.input, flex: 1, minWidth: 140 }} inputMode="decimal" placeholder="Valor pago, ex.: 2900,00" value={v.valorAquisicao || ""} onChange={(e) => set({ valorAquisicao: e.target.value })} />
          <input style={{ ...styles.input, flex: 1, minWidth: 140 }} type="date" title="Data da compra" value={v.dataAquisicao || ""} onChange={(e) => set({ dataAquisicao: e.target.value })} />
          <select style={{ ...styles.select, flex: "1 1 100%" }} value={v.categoriaAtivo || ""} onChange={(e) => set({ categoriaAtivo: e.target.value })}>
            <option value="">Categoria: escolher no Livro Caixa</option>
            {CATEGORIAS_NOVO_ATIVO.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input style={{ ...styles.input, flex: 1, minWidth: 140 }} placeholder="Fornecedor (opcional)" value={v.fornecedor || ""} onChange={(e) => set({ fornecedor: e.target.value })} />
          <input style={{ ...styles.input, flex: 1, minWidth: 140 }} placeholder="Nº da nota fiscal (opcional)" value={v.notaFiscal || ""} onChange={(e) => set({ notaFiscal: e.target.value })} />
        </div>
      )}
      {v.tipo === "corrigir_lancamento" && (
        <div style={{ marginTop: 8 }}>
          {lancamentosCatalogo.length === 0 ? (
            <div style={styles.attachHint}>A lista de lançamentos ainda não chegou. Sincronize no Livro Caixa (Integração — Livro de Processos).</div>
          ) : v.lancamentoId ? (
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, background: "#F4F7FF", border: "1px solid #C8F0D8", borderRadius: 10, padding: "8px 12px", fontSize: 13.5 }}>
              <span>🧾 {v.lancamentoDescricao}</span>
              <button style={{ background: "none", border: "none", cursor: "pointer", color: "#12A150" }} onClick={() => set({ lancamentoId: "", lancamentoDescricao: "" })}>trocar</button>
            </div>
          ) : (
            <>
              <input style={{ ...styles.input, width: "100%", boxSizing: "border-box" }} placeholder="🔎 Procure o lançamento pela descrição" value={buscaLanc} onChange={(e) => setBuscaLanc(e.target.value)} />
              {lancs.map((l) => (
                <div key={l.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "7px 4px", borderBottom: "1px solid #EEF0F5", cursor: "pointer", fontSize: 13.5 }}
                  onClick={() => set({ lancamentoId: l.id, lancamentoDescricao: `${l.descricao} · ${brl(l.valor)}${l.data ? " · " + l.data : ""}` })}>
                  <span>🧾 {l.descricao}</span>
                  <span style={{ color: "#6B7280" }}>{brl(l.valor)}</span>
                </div>
              ))}
            </>
          )}
          {v.lancamentoId && (
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              <select style={{ ...styles.select, flex: 1, minWidth: 150 }} value={v.campo || ""} onChange={(e) => set({ campo: e.target.value })}>
                <option value="">O que corrigir…</option>
                <option value="valor">Valor</option>
                <option value="data">Data</option>
                <option value="categoria">Categoria</option>
                <option value="centro_custo">Centro de custo</option>
                <option value="descricao">Descrição</option>
                <option value="conta">Conta bancária</option>
                <option value="cancelar">Cancelar / estornar</option>
              </select>
              {v.campo !== "cancelar" && (
                <input style={{ ...styles.input, flex: 2, minWidth: 160 }} placeholder="Como deve ficar" value={v.novoConteudo || ""} onChange={(e) => set({ novoConteudo: e.target.value })} />
              )}
            </div>
          )}
        </div>
      )}
      {v.tipo && (
        <div style={{ marginTop: 8 }}>
          <label style={{ ...styles.deadlineComposerLabel, marginBottom: 4 }}>Prazo para fazer (opcional)</label>
          <input type="date" style={styles.input} value={v.prazo || ""} onChange={(e) => set({ prazo: e.target.value })} />
        </div>
      )}
      {v.tipo && <div style={styles.attachHint}>O texto deste andamento vai junto, como justificativa. A ordem aparece no Livro Caixa para você confirmar.</div>}
    </div>
  );
}

function normalizeData(raw) {
  let setores = Array.isArray(raw?.setores)
    ? raw.setores.map((s, i) => ({ ...s, fixed: s.fixed ?? false, color: s.color || SECTOR_PALETTE[i % SECTOR_PALETTE.length] }))
    : [];
  const sectorIdRemap = {};
  function ensureFixedSector(fixedId, name, color) {
    if (setores.some((s) => s.id === fixedId)) return;
    const normalizedName = name.trim().toLowerCase();
    const duplicate = setores.find((s) => !s.fixed && (s.name || "").trim().toLowerCase() === normalizedName);
    if (duplicate) {
      sectorIdRemap[duplicate.id] = fixedId;
      setores = setores.map((s) => (s.id === duplicate.id ? { ...s, id: fixedId, name, fixed: true } : s));
    } else {
      setores = [{ id: fixedId, name, fixed: true, color }, ...setores];
    }
  }
  ensureFixedSector(FINANCEIRO_SECTOR_ID, "Financeiro", "#12A150");
  ensureFixedSector(ADMINISTRATIVO_SECTOR_ID, "Administrativo", "#04241A");
  ensureFixedSector(MANUTENCAO_SECTOR_ID, "Manutenção e Limpeza", "#0E7490");
  const colaboradores = Array.isArray(raw?.colaboradores)
    ? raw.colaboradores.map((c) => ({ ...c, email: c.email ?? "" }))
    : [];
  let statuses = Array.isArray(raw?.statuses) && raw.statuses.length ? raw.statuses.map((s) => ({ ...s })) : DEFAULT_STATUSES.map((s) => ({ ...s }));
  DEFAULT_STATUSES.filter((s) => s.fixed).forEach((fixedStatus) => {
    if (!statuses.some((s) => s.id === fixedStatus.id)) statuses = [...statuses, { ...fixedStatus }];
  });
  const processos = Array.isArray(raw?.processos)
    ? raw.processos.map((p) => ({
        ...p,
        sectorId: sectorIdRemap[p.sectorId] || p.sectorId || null,
        archived: p.archived ?? false,
        parentId: p.parentId ?? null,
        responsavelIds: Array.isArray(p.responsavelIds) ? p.responsavelIds : [],
        tipo: p.tipo === "demanda_rapida" ? "demanda_rapida" : "padrao",
        classification: p.classification === "especial" ? "especial" : p.classification === "pessoal" ? "pessoal" : "simples",
        soAdmin: !!p.soAdmin,
        assuntoId: p.assuntoId ?? null,
        deletedAt: p.deletedAt ?? null,
        concludedAt: p.concludedAt ?? null,
        pausedAt: p.pausedAt ?? null,
        aguardaDecisao: p.aguardaDecisao === "intermediaria" || p.aguardaDecisao === "final" ? p.aguardaDecisao : null,
        updatedAt: p.updatedAt || p.createdAt || new Date().toISOString(),
        checklistName: p.checklistName || "Checklist",
        checklistEnabled: p.checklistEnabled ?? (p.tipo === "demanda_rapida" || (Array.isArray(p.checklist) && p.checklist.length > 0)),
        checklist: Array.isArray(p.checklist)
          ? p.checklist.map((c) => ({
              ...c,
              id: c.id,
              text: c.text || "",
              done: !!c.done,
              deadline: c.deadline ?? null,
              photos: Array.isArray(c.photos) ? c.photos : [],
            }))
          : [],
        events: Array.isArray(p.events)
          ? p.events.map((e) => ({
              // Mantém os campos que não estão na lista abaixo (remessa, compromisso, acompanhamento…).
              // Antes eles eram apagados ao recarregar a página (F5).
              ...e,
              seq: e.seq,
              description: e.description || "",
              date: e.date,
              status: e.status ?? null,
              replyTo: e.replyTo ?? null,
              attachments: Array.isArray(e.attachments) ? e.attachments : [],
              kind: e.kind || "evento",
              decisionType: e.decisionType ?? null,
              orcamentoType: e.orcamentoType ?? null,
              flowType: e.flowType ?? null,
              globalNumero: e.globalNumero ?? null,
              itemNumero: e.itemNumero ?? null,
              aprovacao: e.aprovacao ?? null,
              fornecedor: e.fornecedor ?? null,
              valor: e.valor ?? null,
              loja: e.loja ?? null,
              preco: e.preco ?? null,
              link: e.link ?? null,
              fromSector: sectorIdRemap[e.fromSector] || e.fromSector || null,
              toSector: sectorIdRemap[e.toSector] || e.toSector || null,
              deadline: e.deadline ?? null,
              deadlineNotified: e.deadlineNotified ?? false,
              lateCompletionNotified: e.lateCompletionNotified ?? false,
              deadlineFrozen: e.deadlineFrozen ?? false,
              causedPause: e.causedPause ?? false,
              sectorAtTime: sectorIdRemap[e.sectorAtTime] || e.sectorAtTime || null,
              cumprido: e.cumprido ?? null,
              anulada: e.anulada ?? false,
              auto: e.auto ?? false,
              authorName: e.authorName ?? null,
              ocorrenciaId: e.ocorrenciaId ?? null, // andamento vindo de uma ocorrência financeira (Livro Caixa)
              ocorrenciaCodigo: e.ocorrenciaCodigo ?? null,
              ocAndId: e.ocAndId ?? null,
              assignedToId: e.assignedToId ?? null,
              edited: e.edited ?? false,
              editHistory: Array.isArray(e.editHistory) ? e.editHistory : [],
              resolvedBySeq: e.resolvedBySeq ?? null,
              encaminhamentos: Array.isArray(e.encaminhamentos)
                ? e.encaminhamentos.map((it) => ({
                    ...it,
                    id: it.id,
                    seq: it.seq,
                    text: it.text || "",
                    deadline: it.deadline ?? null,
                    done: !!it.done,
                    respostaText: it.respostaText ?? null,
                    respondidoEmSeq: it.respondidoEmSeq ?? null,
                    respostaDate: it.respostaDate ?? null,
                    deadlineNotified: it.deadlineNotified ?? false,
                  }))
                : [],
            }))
          : [],
      }))
    : [];
  const usuarios = Array.isArray(raw?.usuarios) ? raw.usuarios : [];
  const assuntos = Array.isArray(raw?.assuntos) ? raw.assuntos : [];
  const lastSeenByUser = raw?.lastSeenByUser && typeof raw.lastSeenByUser === "object" ? raw.lastSeenByUser : {};
  const accessLog = Array.isArray(raw?.accessLog) ? raw.accessLog : [];
  const emailLog = Array.isArray(raw?.emailLog) ? raw.emailLog : [];
  const clickCounts = raw?.clickCounts && typeof raw.clickCounts === "object" ? raw.clickCounts : {};
  return {
    counter: raw?.counter || 0,
    counterYear: raw?.counterYear || new Date().getFullYear(),
    orcamentoCounter: raw?.orcamentoCounter || 0,
    osCounter: raw?.osCounter || 0,
    setores,
    colaboradores,
    statuses,
    processos,
    usuarios,
    assuntos,
    lastSeenByUser,
    accessLog,
    emailLog,
    clickCounts,
    // Campos de config/appMeta: antes eram descartados aqui na carga inicial
    // (só voltavam se o documento fosse alterado depois). Agora são preservados.
    manualOverrides: raw?.manualOverrides && typeof raw.manualOverrides === "object" ? raw.manualOverrides : {},
    painelStaleDays: Number.isFinite(raw?.painelStaleDays) && raw.painelStaleDays >= 1 && raw.painelStaleDays <= 365 ? raw.painelStaleDays : 10,
    notificacoesLidas: raw?.notificacoesLidas && typeof raw.notificacoesLidas === "object" ? raw.notificacoesLidas : {},
    processTemplates: Array.isArray(raw?.processTemplates) ? raw.processTemplates : [],
    savedFilters: Array.isArray(raw?.savedFilters) ? raw.savedFilters : [],
    riscos: Array.isArray(raw?.riscos) ? raw.riscos : [],
    menuFavoritos: raw?.menuFavoritos && typeof raw.menuFavoritos === "object" ? raw.menuFavoritos : {},
    semanaProcessos: raw?.semanaProcessos && typeof raw.semanaProcessos === "object" ? raw.semanaProcessos : {},
    andamentosExecutar: raw?.andamentosExecutar && typeof raw.andamentosExecutar === "object" ? raw.andamentosExecutar : {},
    pautaReuniao: raw?.pautaReuniao && Array.isArray(raw.pautaReuniao.itens) ? raw.pautaReuniao : { itens: [] },
    driveConfig: raw?.driveConfig && typeof raw.driveConfig === "object" ? raw.driveConfig : {},
    ativosCatalogo: Array.isArray(raw?.ativosCatalogo) ? raw.ativosCatalogo : [],
    lancamentosCatalogo: Array.isArray(raw?.lancamentosCatalogo) ? raw.lancamentosCatalogo : [],
    ordensRetorno: raw?.ordensRetorno && typeof raw.ordensRetorno === "object" ? raw.ordensRetorno : {},
    documentVersoes: raw?.documentVersoes && typeof raw.documentVersoes === "object" ? raw.documentVersoes : {},
    regrasAutomaticas: Array.isArray(raw?.regrasAutomaticas) ? raw.regrasAutomaticas : [],
    regrasExecutadas: raw?.regrasExecutadas && typeof raw.regrasExecutadas === "object" ? raw.regrasExecutadas : {},
    colunasListaVisiveis: raw?.colunasListaVisiveis && typeof raw.colunasListaVisiveis === "object" ? raw.colunasListaVisiveis : {},
    concorrentes: Array.isArray(raw?.concorrentes) ? raw.concorrentes : [],
    inteligencia: raw?.inteligencia && typeof raw.inteligencia === "object" ? raw.inteligencia : {},
  };
}

const emptyForm = {
  title: "",
  description: "",
  category: "",
  responsible: "",
  priority: "media",
  dueDate: "",
  sectorId: "",
  tipo: "padrao",
  classification: "pessoal",
  templateId: "", // Fase C, parte 2 — modelo de processo opcional
};

function RestrictedProcessView({ processo, onBack, autorNome, onReply }) {
  const eventosOrdenados = [...processo.events].sort((a, b) => new Date(b.date) - new Date(a.date));
  const [resposta, setResposta] = useState("");
  const [enviada, setEnviada] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [attaching, setAttaching] = useState(false);
  const [attachError, setAttachError] = useState(null);

  async function handleFiles(fileList) {
    setAttaching(true);
    setAttachError(null);
    try {
      const { results, errors } = await filesToAttachments(fileList);
      if (results.length) setPendingAttachments((prev) => [...prev, ...results]);
      if (errors.length) setAttachError(errors.join(" "));
    } catch (e) {
      setAttachError(`Falha ao processar o arquivo: ${e?.message || e}`);
    } finally {
      setAttaching(false);
    }
  }

  return (
    <div style={styles.loginScreen}>
      <div style={{ ...styles.loginBox, width: "min(560px, 92vw)", maxHeight: "82vh", overflowY: "auto" }}>
        <div style={{ ...styles.brandMark, alignSelf: "center" }}>§</div>
        <div style={styles.loginTitle}>Processos Pessoais</div>
        <div style={styles.attachHint}>
          Acesso restrito — você só pode acompanhar e responder neste processo específico, até que uma decisão final seja dada.
        </div>
        <div style={{ marginTop: 12, fontWeight: 700, fontFamily: "'Nunito', serif", fontSize: 17 }}>
          {processNumberLabel(processo)} — {processo.title}
        </div>
        <div style={styles.timeline}>
          {eventosOrdenados.map((e) => (
            <div key={e.seq} style={{ ...styles.timelineItem, marginBottom: 10 }}>
              <div style={styles.timelineMarkerCol}>
                <div style={{ ...styles.timelineBadge, background: ACCENT2, color: "#fff" }}>{plainNumber(e.seq)}</div>
              </div>
              <div style={styles.timelineContent}>
                <div style={styles.timelineDate}>
                  <Clock size={11} /> {fmtDateTime(e.date)}
                  {e.authorName ? ` · ${e.authorName}` : ""}
                </div>
                <div style={styles.timelineText}>{renderDescription(e.description, [])}</div>
                {e.attachments && e.attachments.length > 0 && (
                  <div style={styles.attachmentsRow}>
                    {e.attachments.map((a) =>
                      a.type === "image" ? (
                        <a key={a.id} href={a.dataUrl} target="_blank" rel="noreferrer" title={a.name}>
                          <img src={a.dataUrl} alt={a.name} style={styles.attachmentThumb} />
                        </a>
                      ) : (
                        <a key={a.id} href={a.dataUrl} download={a.name} style={styles.attachmentFileChip} title={a.name}>
                          <FileText size={12} /> {a.name}
                        </a>
                      )
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {onReply && (
          <div style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${BORDER}` }}>
            {enviada && <div style={{ ...styles.attachHint, marginBottom: 8 }}>Resposta enviada!</div>}
            <textarea
              style={{ ...styles.richEditorBoxComposer, minHeight: 70 }}
              placeholder="Escreva sua resposta aqui..."
              value={resposta}
              onChange={(e) => setResposta(e.target.value)}
            />

            <label
              style={{
                marginTop: 8,
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12.5,
                color: MUTED,
                border: `1px solid ${BORDER}`,
                borderRadius: 6,
                padding: "6px 10px",
                cursor: "pointer",
                fontFamily: "'Inter', sans-serif",
              }}
            >
              <Paperclip size={13} /> Anexar foto ou documento
              <input
                type="file"
                accept="image/*,application/pdf"
                multiple
                style={{ display: "none" }}
                onChange={(e) => {
                  if (e.target.files && e.target.files.length) handleFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            {attaching && <div style={styles.attachHint}>Processando arquivo...</div>}
            {attachError && <div style={styles.attachErrorHint}>{attachError}</div>}
            {pendingAttachments.length > 0 && (
              <div style={styles.attachmentsRow}>
                {pendingAttachments.map((a) => (
                  <div key={a.id} style={styles.attachmentFileChip}>
                    {a.type === "image" ? <img src={a.dataUrl} alt={a.name} style={styles.attachmentThumb} /> : <FileText size={12} />}
                    <span style={{ maxWidth: 90, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.name}</span>
                    <button
                      style={{ background: "none", border: "none", cursor: "pointer", color: MUTED }}
                      onClick={() => setPendingAttachments((prev) => prev.filter((p) => p.id !== a.id))}
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              style={{ ...styles.primaryBtn, width: "100%", marginTop: 8, justifyContent: "center" }}
              onClick={() => {
                if (!resposta.trim() && pendingAttachments.length === 0) return;
                onReply(processo.id, autorNome, resposta, pendingAttachments);
                setResposta("");
                setPendingAttachments([]);
                setEnviada(true);
              }}
            >
              Enviar resposta
            </button>
          </div>
        )}

        <button style={{ ...styles.secondaryBtn, width: "100%", marginTop: 12, justifyContent: "center" }} onClick={onBack}>
          Voltar
        </button>
      </div>
    </div>
  );
}

function LoginScreen({
  onLogin,
  error,
  blockedUser,
  pendingUnlockProcess,
  onSubmitUnlockExplanation,
  onRequestPasswordRecovery,
  untrustedDeviceUser,
  pendingDeviceProcess,
  onSubmitDeviceExplanation,
  onSubmitFollowUpReply,
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [explicacao, setExplicacao] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [enviandoDesbloqueio, setEnviandoDesbloqueio] = useState(false);
  const [verProcesso, setVerProcesso] = useState(false);
  const [modoRecuperacao, setModoRecuperacao] = useState(false);
  const [emailRecuperacao, setEmailRecuperacao] = useState("");
  const [resultadoRecuperacao, setResultadoRecuperacao] = useState(null);
  const [explicacaoAparelho, setExplicacaoAparelho] = useState("");
  const [enviadoAparelho, setEnviadoAparelho] = useState(false);
  const [enviandoAparelho, setEnviandoAparelho] = useState(false);
  const [verProcessoAparelho, setVerProcessoAparelho] = useState(false);

  if (modoRecuperacao) {
    return (
      <div style={styles.loginScreen}>
        <div style={styles.loginBox}>
          <div style={{ ...styles.brandMark, alignSelf: "center" }}>§</div>
          <div style={styles.loginTitle}>Recuperar senha</div>
          {resultadoRecuperacao ? (
            <div style={resultadoRecuperacao.ok ? styles.blockedWarningBox : styles.attachErrorHint}>
              {resultadoRecuperacao.ok
                ? "Se esse e-mail estiver cadastrado, enviamos um link para você criar uma nova senha. Confira sua caixa de entrada (e o spam)."
                : resultadoRecuperacao.message}
            </div>
          ) : (
            <>
              <div style={{ ...styles.loginSub, textAlign: "left" }}>Digite seu e-mail cadastrado. Vamos te enviar um link para criar uma senha nova.</div>
              <input style={styles.input} placeholder="Seu e-mail" value={emailRecuperacao} onChange={(e) => setEmailRecuperacao(e.target.value)} autoFocus />
              <button
                style={{ ...styles.primaryBtn, width: "100%", marginTop: 12, justifyContent: "center" }}
                onClick={async () => {
                  if (!emailRecuperacao.trim()) return;
                  const resultado = await onRequestPasswordRecovery(emailRecuperacao);
                  setResultadoRecuperacao(resultado);
                }}
              >
                Enviar link de recuperação
              </button>
            </>
          )}
          <button
            style={{ ...styles.secondaryBtn, width: "100%", marginTop: 10, justifyContent: "center" }}
            onClick={() => {
              setModoRecuperacao(false);
              setResultadoRecuperacao(null);
              setEmailRecuperacao("");
            }}
          >
            Voltar ao login
          </button>
        </div>
      </div>
    );
  }

  if (untrustedDeviceUser && pendingDeviceProcess && verProcessoAparelho) {
    return (
      <RestrictedProcessView
        processo={pendingDeviceProcess}
        onBack={() => setVerProcessoAparelho(false)}
        autorNome={untrustedDeviceUser.name}
        onReply={onSubmitFollowUpReply}
      />
    );
  }

  if (untrustedDeviceUser && pendingDeviceProcess) {
    return (
      <div style={styles.loginScreen}>
        <div style={styles.loginBox}>
          <div style={{ ...styles.brandMark, alignSelf: "center" }}>§</div>
          <div style={styles.loginTitle}>Processos Pessoais</div>
          <div style={styles.blockedWarningBox}>
            Foi notado que você está acessando de um aparelho diferente do cadastrado. Sua solicitação (processo{" "}
            {pendingDeviceProcess.number}) já foi enviada e está aguardando uma decisão da equipe.
          </div>
          <button
            style={{ ...styles.secondaryBtn, width: "100%", marginTop: 12, justifyContent: "center" }}
            onClick={() => setVerProcessoAparelho(true)}
          >
            Ver processo (somente leitura)
          </button>
        </div>
      </div>
    );
  }

  if (untrustedDeviceUser) {
    if (enviadoAparelho) {
      return (
        <div style={styles.loginScreen}>
          <div style={styles.loginBox}>
            <div style={{ ...styles.brandMark, alignSelf: "center" }}>§</div>
            <div style={styles.loginTitle}>Processos Pessoais</div>
            <div style={styles.blockedWarningBox}>
              Solicitação enviada! Um processo foi aberto, e a equipe foi avisada. Uma decisão final será dada — se aprovada, este
              aparelho passa a funcionar (e o antigo é travado).
            </div>
          </div>
        </div>
      );
    }
    return (
      <div style={styles.loginScreen}>
        <div style={styles.loginBox}>
          <div style={{ ...styles.brandMark, alignSelf: "center" }}>§</div>
          <div style={styles.loginTitle}>Processos Pessoais</div>
          <div style={styles.blockedWarningBox}>
            Foi notado que o sistema está sendo acessado em um aparelho diferente do cadastrado pra você.
          </div>
          <div style={{ ...styles.loginSub, marginTop: 12, textAlign: "left" }}>
            Pra pedir a liberação deste novo aparelho, explique abaixo o motivo (trocou de celular, formatou, etc). Isso vai abrir um
            processo, a equipe será avisada, e uma decisão final será dada.
          </div>
          <textarea
            style={{ ...styles.richEditorBoxComposer, minHeight: 90, marginTop: 8 }}
            placeholder="Explique aqui o motivo..."
            value={explicacaoAparelho}
            onChange={(e) => setExplicacaoAparelho(e.target.value)}
          />
          <button
            style={{ ...styles.primaryBtn, width: "100%", marginTop: 12, justifyContent: "center", opacity: enviandoAparelho ? 0.6 : 1 }}
            disabled={enviandoAparelho}
            onClick={async () => {
              if (!explicacaoAparelho.trim() || enviandoAparelho) return;
              setEnviandoAparelho(true);
              try {
                await onSubmitDeviceExplanation(explicacaoAparelho);
                setEnviadoAparelho(true);
              } catch (err) {
                window.alert(err.message || "Não foi possível enviar o pedido. Verifique sua internet e tente de novo.");
              } finally {
                setEnviandoAparelho(false);
              }
            }}
          >
            {enviandoAparelho ? "Enviando..." : "Enviar solicitação"}
          </button>
        </div>
      </div>
    );
  }

  if (blockedUser && pendingUnlockProcess && verProcesso) {
    return (
      <RestrictedProcessView
        processo={pendingUnlockProcess}
        onBack={() => setVerProcesso(false)}
        autorNome={blockedUser.name}
        onReply={onSubmitFollowUpReply}
      />
    );
  }

  if (blockedUser && blockedUser.blockedUntil && new Date(blockedUser.blockedUntil).getTime() > Date.now()) {
    return (
      <div style={styles.loginScreen}>
        <div style={styles.loginBox}>
          <div style={{ ...styles.brandMark, alignSelf: "center" }}>§</div>
          <div style={styles.loginTitle}>Processos Pessoais</div>
          <div style={styles.blockedWarningBox}>
            Seu acesso está temporariamente banido, por decisão da equipe. O sistema libera automaticamente em{" "}
            <strong>{fmtDateTime(blockedUser.blockedUntil)}</strong> — não precisa fazer nada, você será avisado(a) por e-mail quando
            isso acontecer.
          </div>
        </div>
      </div>
    );
  }

  if (blockedUser && pendingUnlockProcess) {
    return (
      <div style={styles.loginScreen}>
        <div style={styles.loginBox}>
          <div style={{ ...styles.brandMark, alignSelf: "center" }}>§</div>
          <div style={styles.loginTitle}>Processos Pessoais</div>
          <div style={styles.blockedWarningBox}>
            Seu acesso está bloqueado. Sua solicitação de desbloqueio (processo {pendingUnlockProcess.number}) já foi enviada e está
            aguardando uma decisão da equipe. Essa decisão pode aprovar ou negar o pedido — não é automático. Assim que ela for dada,
            você será avisado(a).
          </div>
          <button style={{ ...styles.secondaryBtn, width: "100%", marginTop: 12, justifyContent: "center" }} onClick={() => setVerProcesso(true)}>
            Ver processo (somente leitura)
          </button>
        </div>
      </div>
    );
  }

  if (blockedUser) {
    if (enviado) {
      return (
        <div style={styles.loginScreen}>
          <div style={styles.loginBox}>
            <div style={{ ...styles.brandMark, alignSelf: "center" }}>§</div>
            <div style={styles.loginTitle}>Processos Pessoais</div>
            <div style={styles.blockedWarningBox}>
              Solicitação enviada! Um processo foi aberto explicando sua situação, e a equipe foi avisada. Alguém vai avaliar e dar uma
              decisão final, que pode aprovar ou negar o pedido — você será avisado(a) assim que isso acontecer.
            </div>
          </div>
        </div>
      );
    }
    return (
      <div style={styles.loginScreen}>
        <div style={styles.loginBox}>
          <div style={{ ...styles.brandMark, alignSelf: "center" }}>§</div>
          <div style={styles.loginTitle}>Processos Pessoais</div>
          <div style={styles.blockedWarningBox}>Seu acesso está bloqueado, porque você ficou vários dias sem acessar o sistema.</div>
          <div style={{ ...styles.loginSub, marginTop: 12, textAlign: "left" }}>
            Pra pedir a liberação, explique abaixo por que você não acessou. Isso vai abrir um processo, a equipe será avisada, e uma
            decisão final será dada — ela pode aprovar ou negar o pedido.
          </div>
          <textarea
            style={{ ...styles.richEditorBoxComposer, minHeight: 90, marginTop: 8 }}
            placeholder="Explique aqui o motivo..."
            value={explicacao}
            onChange={(e) => setExplicacao(e.target.value)}
          />
          <button
            style={{ ...styles.primaryBtn, width: "100%", marginTop: 12, justifyContent: "center", opacity: enviandoDesbloqueio ? 0.6 : 1 }}
            disabled={enviandoDesbloqueio}
            onClick={async () => {
              if (!explicacao.trim() || enviandoDesbloqueio) return;
              setEnviandoDesbloqueio(true);
              try {
                await onSubmitUnlockExplanation(explicacao);
                setEnviado(true);
              } catch (err) {
                window.alert(err.message || "Não foi possível enviar o pedido. Verifique sua internet e tente de novo.");
              } finally {
                setEnviandoDesbloqueio(false);
              }
            }}
          >
            {enviandoDesbloqueio ? "Enviando..." : "Enviar solicitação"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="lp-login" style={{ ...styles.loginScreen, padding: 0, alignItems: "stretch", justifyContent: "stretch" }}>
      <style>{`
        body{margin:0}
        .lp-login{flex-direction:row}
        .lp-lado{flex:1.15;position:relative;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;padding:48px 56px;color:#fff;font-family:'Inter',system-ui,sans-serif;
          background:radial-gradient(900px 500px at 8% 0%, rgba(52,211,153,0.30), transparent 60%), radial-gradient(700px 500px at 100% 100%, rgba(18,161,80,0.38), transparent 60%), linear-gradient(160deg,#0B4A32 0%,#06281D 55%,#04180F 100%);}
        .lp-lado::before{content:'';position:absolute;right:-140px;top:-140px;width:420px;height:420px;border-radius:50%;border:1px solid rgba(255,255,255,0.10);}
        .lp-lado::after{content:'';position:absolute;right:-60px;top:-60px;width:260px;height:260px;border-radius:50%;border:1px solid rgba(255,255,255,0.12);}
        .lp-logo{display:flex;align-items:center;gap:16px;position:relative;z-index:1;}
        .lp-marca{width:68px;height:68px;border-radius:18px;display:flex;align-items:center;justify-content:center;font-family:'Nunito',serif;font-weight:700;font-size:30px;font-size:0;color:transparent;background:url(/icons/logo-v2-128.png) center/cover no-repeat;box-shadow:0 14px 34px rgba(0,0,0,0.45),0 0 0 1px rgba(255,255,255,0.14),0 0 46px rgba(52,211,153,0.28);}
        .lp-logo-txt{display:flex;flex-direction:column;gap:5px;}
        .lp-logo-txt b{font-size:26px;line-height:1;letter-spacing:-0.3px;font-family:'Nunito',serif;}
        .lp-logo-txt small{font-size:11.5px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#6EE7B7;}
        .lp-texto{position:relative;z-index:1;max-width:460px;}
        .lp-texto h1{color:#fff;font-family:'Nunito',serif;font-size:38px;line-height:1.12;margin:0 0 14px;font-weight:600;letter-spacing:-0.5px;}
        .lp-texto h1 span{background:linear-gradient(90deg,#6EE7B7,#A7F3D0);-webkit-background-clip:text;background-clip:text;color:transparent;}
        .lp-texto p{margin:0 0 26px;font-size:15px;line-height:1.55;color:rgba(255,255,255,0.74);}
        .lp-itens{display:grid;gap:11px;}
        .lp-itens div{display:flex;align-items:center;gap:12px;font-size:14px;color:rgba(255,255,255,0.88);}
        .lp-itens i{font-style:normal;width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,0.10);border:1px solid rgba(255,255,255,0.14);font-size:16px;}
        .lp-rodape{position:relative;z-index:1;font-size:12px;color:rgba(255,255,255,0.50);}
        .lp-form{flex:1;display:flex;align-items:center;justify-content:center;padding:32px 24px;background:#F0F7F2;overflow:auto;}
        @media (max-width:860px){
          .lp-login{flex-direction:column}
          .lp-lado{flex:none;padding:26px 24px 30px;}
          .lp-texto,.lp-rodape{display:none;}
          .lp-marca{width:58px;height:58px;border-radius:15px;font-size:26px;}
          .lp-logo-txt b{font-size:22px;}
          .lp-form{flex:1;align-items:flex-start;padding:22px 16px 32px;margin-top:-18px;background:transparent;}
        }
      `}</style>
      <div className="lp-lado">
        <div className="lp-logo"><div className="lp-marca">§</div><div className="lp-logo-txt"><b>Processos Pessoais</b><small>Viergutz e Krueger</small></div></div>
        <div className="lp-texto">
          <h1>Processos <span>sob controle</span></h1>
          <p>Ocorrências, prazos, decisões e responsáveis da empresa, com todo o histórico registrado num só lugar.</p>
          <div className="lp-itens">
            <div><i>📑</i> Processos e ocorrências organizados</div>
            <div><i>⏰</i> Prazos e responsáveis acompanhados</div>
            <div><i>🗂️</i> Histórico completo de cada decisão</div>
          </div>
        </div>
        <div className="lp-rodape">{saudacaoPartes().dataExtenso}, {saudacaoPartes().horaExtenso} · Viergutz e Krueger Participações e Empreendimentos</div>
      </div>
      <div className="lp-form">
      <div style={styles.loginStack}>
        <div style={styles.loginBox}>
          <div style={styles.loginTitle}>{saudacaoPartes().saudacao}!</div>
          <div style={styles.loginSub}>Entre com seu e-mail para continuar.</div>
          <input
            style={styles.input}
            placeholder="E-mail"
            type="email"
            value={username}
          onChange={(e) => setUsername(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onLogin(username, password)}
          autoFocus
        />
        <input
          style={{ ...styles.input, marginTop: 8 }}
          placeholder="Senha"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onLogin(username, password)}
        />
        {error && <div style={styles.attachErrorHint}>{error}</div>}
        <button style={{ ...styles.primaryBtn, width: "100%", marginTop: 12, justifyContent: "center" }} onClick={() => onLogin(username, password)}>
          Entrar
        </button>
        <button
          style={{ background: "none", border: "none", color: ACCENT, fontSize: 12.5, marginTop: 10, cursor: "pointer", fontFamily: "'Inter', sans-serif" }}
          onClick={() => setModoRecuperacao(true)}
        >
          Esqueci minha senha
        </button>
        <div style={styles.loginFooterCompany}>Viergutz e Krueger Participações e Empreendimentos</div>
      </div>
      </div>
      </div>
    </div>
  );
}

function saudacaoPartes() {
  const agora = new Date();
  const hora = agora.getHours();
  const saudacao = hora >= 5 && hora < 12 ? "Bom dia" : hora >= 12 && hora < 18 ? "Boa tarde" : "Boa noite";
  const dataExtenso = agora.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const horaExtenso = agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return { saudacao, dataExtenso, horaExtenso };
}

function getDayPeriod(hour) {
  if (hour >= 5 && hour < 7) return "dawn";
  if (hour >= 7 && hour < 17) return "day";
  if (hour >= 17 && hour < 19) return "sunset";
  if (hour >= 19 && hour < 21) return "dusk";
  return "night";
}

function getGreeting(hour) {
  if (hour >= 5 && hour < 12) return "Bom dia";
  if (hour >= 12 && hour < 18) return "Boa tarde";
  return "Boa noite";
}

const DAY_PERIOD_SCENES = {
  night: {
    background: "radial-gradient(ellipse 90% 60% at 75% -10%, rgba(167,243,208,0.16) 0%, rgba(167,243,208,0) 55%), linear-gradient(180deg, #021A12 0%, #04281C 40%, #07382A 70%, #0A4A36 100%)",
  },
  dawn: {
    background: "radial-gradient(ellipse 70% 50% at 50% 100%, rgba(243,213,138,0.55) 0%, rgba(243,213,138,0.15) 45%, rgba(243,213,138,0) 70%), linear-gradient(180deg, #0A3D2C 0%, #11694A 40%, #3C9A6C 70%, #8DBF86 100%)",
  },
  day: {
    background: "radial-gradient(ellipse 60% 70% at 82% 15%, rgba(243,213,138,0.55) 0%, rgba(243,213,138,0.18) 30%, rgba(243,213,138,0) 55%), linear-gradient(180deg, #0B5D3F 0%, #12804F 45%, #1FA060 75%, #4BBF85 100%)",
  },
  sunset: {
    background: "radial-gradient(ellipse 70% 55% at 50% 100%, rgba(243,180,90,0.55) 0%, rgba(243,180,90,0.18) 45%, rgba(243,180,90,0) 70%), linear-gradient(180deg, #073B2A 0%, #0E5A3E 45%, #5E8E4E 75%, #C9993A 100%)",
  },
  dusk: {
    background: "radial-gradient(ellipse 70% 45% at 50% 105%, rgba(201,153,58,0.30) 0%, rgba(201,153,58,0) 60%), linear-gradient(180deg, #03170F 0%, #062A1E 45%, #0A3D2C 75%, #124F3A 100%)",
  },
};

function HeroBanner({ currentUser }) {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const hour = now.getHours();
  const period = getDayPeriod(hour);
  const greeting = getGreeting(hour);
  const { background } = DAY_PERIOD_SCENES[period];
  const isNightLike = period === "night" || period === "dusk";

  const timeLabel = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", hour12: false });

  const stars = isNightLike
    ? Array.from({ length: 40 }, (_, i) => {
        const seed = i * 137.5;
        const left = (seed * 1.618) % 100;
        const top = (seed * 0.73) % 65;
        const size = 1 + (i % 4 === 0 ? 1.4 : 0);
        const delay = (i % 8) * 0.4;
        const duration = 2.6 + (i % 5) * 0.4;
        return { left, top, size, delay, duration, key: i };
      })
    : [];

  return (
    <div className="no-print" style={{ ...styles.heroBanner, background }}>
      {stars.map((s) => (
        <span
          key={s.key}
          style={{
            position: "absolute",
            left: `${s.left}%`,
            top: `${s.top}%`,
            width: s.size,
            height: s.size,
            borderRadius: "50%",
            background: "#fff",
            boxShadow: s.size > 1.3 ? "0 0 4px 1px rgba(255,255,255,0.6)" : "none",
            animation: `heroTwinkle ${s.duration}s ease-in-out ${s.delay}s infinite`,
          }}
        />
      ))}
      <div style={styles.heroContent}>
        <div style={styles.heroGreeting}>{greeting}</div>
        {currentUser && (
          <div style={styles.heroNameRow}>
            <span style={styles.heroName}>{currentUser.name}</span>
            <span style={styles.heroTime}>{timeLabel}</span>
          </div>
        )}
        {!currentUser && <div style={styles.heroTime}>{timeLabel}</div>}
      </div>
      <style>{`
        @keyframes heroTwinkle {
          0%, 100% { opacity: 0.25; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  );
}

export default function WorkflowApp() {
  // Se chegou até aqui carregando normalmente, limpa a marcação de
  // recarregamento por chunk desatualizado — assim, se acontecer de novo
  // mais tarde (outra publicação nova enquanto a aba ainda está aberta),
  // o sistema tenta se recuperar sozinho de novo.
  useEffect(() => {
    try {
      window.sessionStorage.removeItem("recarregouPorChunkDesatualizado");
    } catch (e) {
      // sem acesso a sessionStorage, tudo bem
    }
  }, []);

  const [currentUserId, setCurrentUserId] = useState(null);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [composerVersion, setComposerVersion] = useState(0);
  const [loginChecked, setLoginChecked] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [blockedUser, setBlockedUser] = useState(null);
  const [untrustedDeviceUser, setUntrustedDeviceUser] = useState(null);
  const [showUsersModal, setShowUsersModal] = useState(false);
  const [showAssuntosModal, setShowAssuntosModal] = useState(false);
  const [showQuickSearch, setShowQuickSearch] = useState(false);
  const [quickSearchQuery, setQuickSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [highlightEventSeq, setHighlightEventSeq] = useState(null);
  const [guidedStatusPrompt, setGuidedStatusPrompt] = useState(null); // { processId, seq } — item 5
  const [selectPrereqPrompt, setSelectPrereqPrompt] = useState(null); // { processId, seq } — escolher de qual andamento este depende (Execução Travada)
  const [acompanhamentoPrompt, setAcompanhamentoPrompt] = useState(null); // { processId, seq } — escrever a frase de "Em Acompanhamento"
  const [acompanhamentoNotaDraft, setAcompanhamentoNotaDraft] = useState("");
  const [pautaModal, setPautaModal] = useState(null); // { processId, seqs } — colocar na pauta de reunião
  const [pautaConcluirId, setPautaConcluirId] = useState(null); // item da pauta sendo concluído
  const [remessaPrompt, setRemessaPrompt] = useState(null); // { processId, texto } — escolher pra qual processo remeter
  const [execSel, setExecSel] = useState({ processId: null, seqs: [] }); // andamentos marcados para executar (ainda não enviados à aba)
  const [devolucaoPrompt, setDevolucaoPrompt] = useState(null); // { processId, seq } — concluir e devolver uma remessa recebida
  const [remessaExistentePrompt, setRemessaExistentePrompt] = useState(null); // { processId, seq } — remeter um andamento JÁ registrado
  const [travadoDecisionPrompt, setTravadoDecisionPrompt] = useState(null); // { processId, seq } — decidir o que fazer com andamento que estava travado e foi liberado
  const [view, setView] = useState("lista"); // lista | setores | arquivo | painel
  const [ciFoco, setCiFoco] = useState(null); // abre a Central de Inteligência numa oportunidade (vindo de um processo)
  // Fase B — Central de Inteligência: filtros do Painel ficam no componente pai
  // (e não dentro do PainelView) justamente para sobreviver quando o usuário
  // abre um processo a partir do painel e depois volta — o PainelView é
  // desmontado nesse meio tempo, então o estado dele se perderia.
  const [painelSetorFilter, setPainelSetorFilter] = useState("todos");
  const [painelResponsavelFilter, setPainelResponsavelFilter] = useState("todos");
  const [painelExpanded, setPainelExpanded] = useState(null); // qual indicador está expandido mostrando a lista
  const [showNotifPanel, setShowNotifPanel] = useState(false); // Fase C — dropdown do sino de notificações
  // Fase D — erros reais ao tentar sincronizar com o Livro Caixa (ex.: falha de
  // rede na hora de gravar o aviso automático). Fica visível só pra admin, pra
  // não esconder silenciosamente uma inconsistência entre os dois sistemas.
  const [orcamentoSyncErrors, setOrcamentoSyncErrors] = useState([]);
  const [criandoProcessoOSId, setCriandoProcessoOSId] = useState(null); // id do pedido de O.S. sendo processado agora, pra desabilitar o botão e não criar 2x com clique duplo
  const [criandoPedidoAcaoId, setCriandoPedidoAcaoId] = useState(null); // pedido de ação estratégica sendo processado agora
  const [setorViewId, setSetorViewId] = useState(null);
  const [prevContext, setPrevContext] = useState({ view: "lista", setorViewId: null });
  // Fase 1 do redesign (item 3 — "preservação dos filtros e da posição ao
  // voltar de um processo"). Os filtros já são preservados (vivem em state do
  // App, que não é resetado ao navegar). A posição de rolagem da lista, porém,
  // se perde porque o ListView desmonta ao abrir um processo; esta ref guarda
  // o scrollTop por tela ("lista"/"pessoais") pra restaurar ao voltar.
  const listScrollTopRef = useRef({});
  // Controle do botão físico/gesto de "voltar" do celular: em vez de deixar o
  // navegador sair do site, ele fecha o processo ou o setor aberto (igual ao
  // botão "Voltar" de dentro do app). historyDepthRef guarda quantos "degraus"
  // artificiais empilhamos no histórico do navegador; suppressNextPopRef evita
  // que uma mudança de tela feita PELO PRÓPRIO APP (ex: clicar em "Voltar" na
  // tela) acione essa lógica de novo e cause um loop.
  const historyDepthRef = useRef(0);
  const suppressNextPopRef = useRef(false);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("todos");
  const [filterSector, setFilterSector] = useState("todos");
  const [filterAssunto, setFilterAssunto] = useState("todos");
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
  const [filterAccordionOpen, setFilterAccordionOpen] = useState(null); // 'status' | 'setor' | 'assunto' | null
  const [novoFiltroSalvoNome, setNovoFiltroSalvoNome] = useState("");
  const [showFavoritosModal, setShowFavoritosModal] = useState(false);
  const [filterSearchStatus, setFilterSearchStatus] = useState("");
  const [filterSearchSetor, setFilterSearchSetor] = useState("");
  const [filterSearchAssunto, setFilterSearchAssunto] = useState("");
  const [showNewModal, setShowNewModal] = useState(false);
  const [creatingProcess, setCreatingProcess] = useState(false);
  const [showSectorsModal, setShowSectorsModal] = useState(false);
  const [showColaboradoresModal, setShowColaboradoresModal] = useState(false);
  const [showStatusesModal, setShowStatusesModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [isMobile, setIsMobile] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [newEventText, setNewEventText] = useState("");
  const [newEventStatus, setNewEventStatus] = useState("andamento");
  const [newEventAcompanhamentoNota, setNewEventAcompanhamentoNota] = useState("");
  const [newEventSetStatus, setNewEventSetStatus] = useState(false);
  const [newEventType, setNewEventType] = useState("andamento"); // andamento | intermediaria | final | orcamento_pedido | orcamento_opcao
  const [newEventFornecedor, setNewEventFornecedor] = useState("");
  const [newEventAtivoNome, setNewEventAtivoNome] = useState("");
  const [newEventPatrimonioAcao, setNewEventPatrimonioAcao] = useState("historico");
  // Ordem para o Livro Caixa (decisões): { tipo, ativoId, ... } ou null.
  const [newEventOrdem, setNewEventOrdem] = useState(null);
  const [newEventVotantesIds, setNewEventVotantesIds] = useState([]);
  const [newEventValor, setNewEventValor] = useState("");
  const [newOptionLoja, setNewOptionLoja] = useState("");
  const [newOptionPreco, setNewOptionPreco] = useState("");
  const [newOptionLink, setNewOptionLink] = useState("");
  const [newOrcamentoItens, setNewOrcamentoItens] = useState([{ descricao: "", valor: "" }]);
  const [markProcessConcluded, setMarkProcessConcluded] = useState(true);
  const [newEventBanDays, setNewEventBanDays] = useState("");
  const [newEventApproveDevice, setNewEventApproveDevice] = useState(false);
  const [newEventDeadline, setNewEventDeadline] = useState("");
  const [newEventDecisaoMotivo, setNewEventDecisaoMotivo] = useState(""); // descrição rápida do que será decidido (Aguarda decisão)
  const [newEncaminhamentos, setNewEncaminhamentos] = useState([]);
  const [newEventAssignedTo, setNewEventAssignedTo] = useState("");
  const [newEventIsPedidoResposta, setNewEventIsPedidoResposta] = useState("sim");
  const [replyFulfillment, setReplyFulfillment] = useState("");
  const [replyPartialStatus, setReplyPartialStatus] = useState("andamento");
  const [newEventPause, setNewEventPause] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [driveModalAberto, setDriveModalAberto] = useState(false);
  const [pendingEncItem, setPendingEncItem] = useState(null);
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [attaching, setAttaching] = useState(false);
  const [attachError, setAttachError] = useState(null);
  const [newEventDriveLink, setNewEventDriveLink] = useState("");
  const [newEventLinkUrl, setNewEventLinkUrl] = useState("");
  const [newEventLinkPreview, setNewEventLinkPreview] = useState(null);
  const [newEventLinkLoading, setNewEventLinkLoading] = useState(false);
  const [newEventLinkError, setNewEventLinkError] = useState("");
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [clockTick, setClockTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setClockTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 820px)");
    const apply = () => {
      setIsMobile(mq.matches);
      setSidebarOpen(!mq.matches);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // Mantém o histórico do navegador em sincronia com processo/setor abertos.
  // Só entra em ação quando a pessoa abre um processo ou um setor (empilha um
  // "degrau"); se ela fechar pelo botão de dentro do app, tira esse degrau do
  // histórico também, pra não sobrar nada estranho pro botão físico depois.
  useEffect(() => {
    const desiredDepth = (setorViewId ? 1 : 0) + (selectedId ? 1 : 0);
    if (desiredDepth > historyDepthRef.current) {
      for (let i = historyDepthRef.current; i < desiredDepth; i++) {
        window.history.pushState({ processosAppDepth: i + 1 }, "");
      }
      historyDepthRef.current = desiredDepth;
    } else if (desiredDepth < historyDepthRef.current) {
      const diff = historyDepthRef.current - desiredDepth;
      suppressNextPopRef.current = true;
      window.history.go(-diff);
      historyDepthRef.current = desiredDepth;
    }
  }, [selectedId, setorViewId]);

  // Botão físico/gesto de "voltar" do celular: fecha só o nível mais interno
  // que estiver aberto (processo, depois setor). Se nada estiver aberto, não
  // faz nada especial — o navegador segue o comportamento normal dele (sair
  // do site), que é o esperado nesse caso.
  useEffect(() => {
    function onPopState() {
      if (suppressNextPopRef.current) {
        suppressNextPopRef.current = false;
        return;
      }
      if (selectedId) {
        historyDepthRef.current = Math.max(0, historyDepthRef.current - 1);
        backToBoard();
      } else if (setorViewId) {
        historyDepthRef.current = Math.max(0, historyDepthRef.current - 1);
        setSetorViewId(null);
      }
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [selectedId, setorViewId]);

  // Carregamento e gravação agora vêm do Firestore (listeners em tempo real +
  // persist() com diff por coleção), em vez do window.storage/localStorage de antes.
  // Ver firestore-data-layer.js para o detalhe da implementação.
  const { data, loading, saveError, persist, persistAgora, logEmailQueued, logClickQueued, clickLogQueueRef } =
    useFirestoreData(normalizeData);
  // painelStaleDays vem de data.painelStaleDays (Firestore, config/appMeta) — é uma
  // configuração ÚNICA, compartilhada por toda a empresa (igual ao Manual do Sistema).
  // Qualquer usuário que mudar o valor muda pra todo mundo. `data` ainda é `null` nos
  // primeiros renders (antes do Firestore responder), por isso o `data &&` abaixo —
  // sem ele, a tela quebra logo na primeira renderização.
  const painelStaleDays = data && Number.isFinite(data.painelStaleDays) ? data.painelStaleDays : STALE_DAYS;
  function setPainelStaleDays(novoValor) {
    if (!data) return;
    const v = Math.min(365, Math.max(1, Number(novoValor) || STALE_DAYS));
    persist({ ...data, painelStaleDays: v });
  }
  // Espelho, só leitura, dos pedidos de orçamento e suas decisões — vem da
  // coleção compartilhada com o Livro Caixa (mesmo projeto Firebase).
  const orcamentosLivroCaixa = useOrcamentosLivroCaixa();
  // O.S. do VK Industrial que pediram abertura de processo (projeto Firebase diferente,
  // "vk-provisorio" — o VK Industrial escreve aqui usando uma segunda conexão só pra essa coleção).
  const pedidosVKBrutos = useOSPendentesVKIndustrial();
  const pedidosCaixaBrutos = usePedidosCaixa();
  const osPendentesVK = React.useMemo(() => [...pedidosVKBrutos, ...pedidosCaixaBrutos], [pedidosVKBrutos, pedidosCaixaBrutos]);
  const viagensCaixa = useViagensCaixa();
  // O.S.: quando o VK Industrial muda o status da O.S., a etapa do modelo acompanha (uma vez por status).
  useEffect(() => {
    if (!data || !data.processos || !osPendentesVK.length) return;
    data.processos.forEach((p) => {
      if (p.templateId !== "modelo-padrao-ordem-servico" || !p.origemVK?.pedidoDocId) return;
      const pedido = osPendentesVK.find((ped) => ped.id === p.origemVK.pedidoDocId);
      const modelo = (data.processTemplates || []).find((t) => t.id === p.templateId);
      if (!pedido || !pedido.statusOS || !modelo) return;
      const idx = etapaDaOS(pedido.statusOS);
      const etapa = idx === null ? null : modelo.etapas[idx];
      if (!etapa || p.etapaAtualId === etapa.id) return;
      moverEtapaDoProcesso({
        processoId: p.id, etapaId: etapa.id, dedupValue: `${pedido.id}|${pedido.statusOS}`,
        descricao: `O.S. mudou para "${pedido.statusOS.replace(/_/g, " ")}" — etapa do processo: "${etapa.nome}".`,
      }).catch((err) => console.error("Falha ao acompanhar a etapa da O.S.:", err));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.processos, osPendentesVK]);
  // Viagem: quando o Livro Caixa muda o status da viagem, vira um andamento automático no processo
  // (uma vez por mudança). Fica aqui, antes dos "return" antecipados, como todo Hook.
  useEffect(() => {
    if (!viagensCaixa.length) return;
    viagensCaixa.forEach((v) => {
      if (v.status !== "no_caixa" || !v.processoId) return;
      const chave = `${v.viagemStatus || ""}|${v.aprovado ?? ""}|${v.pago ?? ""}`;
      registrarEventoAutomaticoNoProcesso({
        processoId: v.processoId,
        dedupField: "viagemCaixaChave",
        dedupValue: chave,
        buildEvent: (seq) => ({
          seq, kind: "evento",
          description: `Livro Caixa — viagem "${v.viagemStatus || "—"}". Custo R$ ${Number(v.custo || 0).toFixed(2)} · aprovado R$ ${Number(v.aprovado || 0).toFixed(2)} · pago R$ ${Number(v.pago || 0).toFixed(2)}.`,
          date: new Date().toISOString(), status: null, replyTo: null, attachments: [],
          authorName: "Livro Caixa (automático)", sectorAtTime: null, edited: false, editHistory: [],
          assignedToId: null, causedPause: false, deadlineFrozen: false, deadlineNotified: false,
        }),
      }).catch((err) => console.error("Falha ao registrar andamento da viagem:", err));
    });
  }, [viagensCaixa]);
  // Pedidos de ação vindos do Planejamento Estratégico do Livro Caixa (só os pendentes). Só viram processo após confirmação.
  const pedidosAcao = usePedidosAcaoEstrategica();
  // Mantém o status do processo sincronizado de volta pro VK Industrial sempre que muda — só pros
  // processos que vieram de uma O.S. (têm origemVK), e só quando o status realmente mudou desde a
  // última vez que avisamos (evita reescrever o mesmo valor sem necessidade). Precisa ficar AQUI,
  // antes de qualquer "return" antecipado do componente (telas de login/carregando logo abaixo) —
  // um Hook do React nunca pode ficar depois de um return condicional, senão quebra a ordem dos
  // hooks entre uma renderização e outra e o app trava com tela branca.
  useEffect(() => {
    if (!data || !data.processos || !osPendentesVK.length) return;
    data.processos.forEach((p) => {
      if (!p.origemVK?.pedidoDocId) return;
      const pedido = osPendentesVK.find((ped) => ped.id === p.origemVK.pedidoDocId);
      if (!pedido) return;
      if (pedido.statusProcesso === p.status) return;
      responderOSComProcesso(pedido.id, {
        processoId: p.id, numeroProcesso: p.number, statusProcesso: p.status,
        valorAprovado: pedido.valorAprovado ?? null, fornecedorAprovado: pedido.fornecedorAprovado ?? null,
      }, pedido._col).catch((err) => console.error("Falha ao sincronizar status da O.S. de volta pro VK Industrial:", err));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.processos, osPendentesVK]);

  // Quando o Livro Caixa aprova/recusa um orçamento, ou cadastra o ativo
  // comprado, gera sozinho um aviso (andamento automático) no processo
  // correspondente — só uma vez por decisão.
  //
  // Fase D — isto ANTES gravava via persist() do array de processos inteiro
  // montado a partir do `data` local da aba. Com duas abas/pessoas abertas ao
  // mesmo tempo, as duas podiam checar "ainda não avisei" ao mesmo tempo e
  // criar o aviso em DUPLICIDADE (a regra nº1 do plano de integração era
  // justamente evitar isso). Agora cada aviso é gravado por uma transação do
  // Firestore (registrarEventoAutomaticoNoProcesso), que confere de novo bem
  // na hora de escrever — a segunda aba a tentar sempre encontra o aviso já
  // lá e desiste sozinha, sem duplicar. Falhas (ex.: sem internet na hora)
  // ficam registradas em orcamentoSyncErrors em vez de desaparecer caladas —
  // o efeito roda de novo no próximo dado novo que chegar e tenta de novo.
  useEffect(() => {
    if (!data || !data.processos || !orcamentosLivroCaixa.length) return;
    let cancelado = false;

    async function sincronizar() {
      const erros = [];
      for (const orc of orcamentosLivroCaixa) {
        if (orc.status !== "aprovado" && orc.status !== "recusado") continue;
        const proc = data.processos.find((p) => p.id === orc.processoId);
        if (!proc) continue;
        const pedidoEvent = proc.events.find((e) => e.orcamentoDocId === orc.id);
        if (!pedidoEvent) continue;
        if (proc.events.some((e) => e.orcamentoDecisaoParaDocId === orc.id)) continue; // checagem rápida local
        const numeroTxt = orc.numero ? ` nº ${orc.numero}` : "";
        const aprovado = orc.status === "aprovado";
        try {
          await registrarEventoAutomaticoNoProcesso({
            processoId: proc.id,
            dedupField: "orcamentoDecisaoParaDocId",
            dedupValue: orc.id,
            buildEvent: () => ({
              kind: "evento",
              description: aprovado
                ? `O orçamento${numeroTxt} foi APROVADO no Livro Caixa.`
                : `O orçamento${numeroTxt} foi RECUSADO no Livro Caixa.`,
              date: new Date().toISOString(),
              status: null,
              replyTo: pedidoEvent.seq,
              attachments: [],
              authorName: "Livro Caixa (automático)",
              sectorAtTime: proc.sectorId,
              edited: false,
              editHistory: [],
              assignedToId: null,
              causedPause: false,
              deadlineFrozen: false,
              deadlineNotified: false,
              auto: true,
            }),
          });
        } catch (err) {
          console.error(`Falha ao sincronizar decisão do orçamento ${orc.id} com o processo ${proc.id}:`, err);
          erros.push(`Orçamento${numeroTxt} (processo ${proc.number || proc.id}): ${err.message || err}`);
        }
      }

      // Item pedido pelo usuário: quando o ativo é cadastrado de verdade no Livro
      // Caixa (a partir da fila de compras pendentes), um aviso automático volta
      // pro andamento de origem aqui — fecha o ciclo do card "Orçamentos e Compras".
      for (const orc of orcamentosLivroCaixa) {
        if (!orc.ativoCadastrado) continue;
        const proc = data.processos.find((p) => p.id === orc.processoId);
        if (!proc) continue;
        const eventoOrigem = proc.events.find((e) => e.orcamentoDocId === orc.id);
        if (!eventoOrigem) continue;
        if (proc.events.some((e) => e.ativoCadastradoParaDocId === orc.id)) continue;
        const ac = orc.ativoCadastrado;
        try {
          await registrarEventoAutomaticoNoProcesso({
            processoId: proc.id,
            dedupField: "ativoCadastradoParaDocId",
            dedupValue: orc.id,
            buildEvent: () => ({
              kind: "evento",
              description: `Ativo "${ac.nome || "—"}"${ac.numeroPatrimonio ? ` (nº patrimônio ${ac.numeroPatrimonio})` : ""} cadastrado com sucesso em Ativos Patrimoniais no Livro Caixa.`,
              date: new Date().toISOString(),
              status: null,
              replyTo: eventoOrigem.seq,
              attachments: [],
              authorName: "Livro Caixa (automático)",
              sectorAtTime: proc.sectorId,
              edited: false,
              editHistory: [],
              assignedToId: null,
              causedPause: false,
              deadlineFrozen: false,
              deadlineNotified: false,
              auto: true,
            }),
          });
        } catch (err) {
          console.error(`Falha ao sincronizar ativo cadastrado do orçamento ${orc.id} com o processo ${proc.id}:`, err);
          erros.push(`Ativo do orçamento (processo ${proc.number || proc.id}): ${err.message || err}`);
        }
      }

      if (!cancelado) setOrcamentoSyncErrors(erros);
    }

    sincronizar();
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orcamentosLivroCaixa, data]);

  const [authUser, setAuthUser] = useState(undefined); // undefined = ainda checando; null = deslogado; objeto = logado

  useEffect(() => {
    let timeoutDeslogado = null;
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        if (timeoutDeslogado) {
          clearTimeout(timeoutDeslogado);
          timeoutDeslogado = null;
        }
        setAuthUser(user);
        setLoginChecked(true);
      } else {
        // Item pedido pelo usuário: o Firebase às vezes dispara um evento
        // "deslogado" provisório antes de terminar de restaurar a sessão
        // salva do navegador, e logo em seguida dispara o evento certo com o
        // usuário de verdade — isso fazia a tela de login "piscar" por um
        // instante a cada F5. Espera um pouquinho antes de confiar que é
        // deslogado de verdade, dando tempo do evento certo chegar primeiro.
        timeoutDeslogado = setTimeout(() => {
          setAuthUser(null);
          setLoginChecked(true);
        }, 400);
      }
    });
    return () => {
      unsub();
      if (timeoutDeslogado) clearTimeout(timeoutDeslogado);
    };
  }, []);

  // Assim que soubermos quem está autenticado no Firebase E os dados dos usuários já
  // tiverem carregado, decide se libera o acesso, bloqueia, ou pede aprovação de
  // aparelho novo — a mesma lógica de antes, só que a senha já foi conferida pelo
  // Firebase Authentication, não mais comparada aqui.
  useEffect(() => {
    if (authUser === undefined) return;
    if (!authUser) {
      setCurrentUserId(null);
      return;
    }
    if (!data) return;
    const usuarios = data.usuarios || [];
    const found = usuarios.find((u) => u.authUid === authUser.uid);
    if (!found) {
      setCurrentUserId(null);
      return;
    }
    if (found.blocked) {
      setCurrentUserId(null);
      setBlockedUser(found);
      return;
    }
    // Neste app (Processos Pessoais) não há trava de aparelho: vale só o login.
    // A trava continua valendo no Livro de Processos.
    setBlockedUser(null);
    setUntrustedDeviceUser(null);
    setCurrentUserId(found.id);
  }, [authUser, data]);

  // Detecta prazos de andamentos vencidos (enquanto o app estiver aberto) e lança
  // automaticamente um novo andamento informando o vencimento, em resposta ao original.
  // Também tenta abrir um rascunho de e-mail para os responsáveis quando o prazo vence sem cumprimento
  // (o navegador pode bloquear essa abertura automática por não vir de um clique direto).
  useEffect(() => {
    if (!data) return;
    const now = Date.now();
    let changed = false;
    const newProcessos = data.processos.map((p) => {
      if (p.pausedAt) return p; // prazos ficam congelados enquanto o processo está parado
      const expired = p.events.filter(
        (e) => e.kind === "evento" && e.deadline && !e.deadlineNotified && !e.deadlineFrozen && new Date(e.deadline).getTime() <= now
      );

      // Encaminhamentos de decisões intermediárias com prazo vencido e ainda sem resposta.
      const expiredEncaminhamentos = [];
      p.events.forEach((e) => {
        if (e.kind === "decisao" && Array.isArray(e.encaminhamentos)) {
          e.encaminhamentos.forEach((it) => {
            if (!it.done && it.deadline && !it.deadlineNotified && new Date(it.deadline).getTime() <= now) {
              expiredEncaminhamentos.push({ decisionSeq: e.seq, item: it });
            }
          });
        }
      });

      if (expired.length === 0 && expiredEncaminhamentos.length === 0) return p;
      changed = true;
      let updatedEvents = p.events.map((e) =>
        expired.some((x) => x.seq === e.seq)
          ? { ...e, deadlineNotified: true, status: e.status === "realizado" ? e.status : "nao_realizado" }
          : e
      );
      updatedEvents = updatedEvents.map((e) => {
        const hits = expiredEncaminhamentos.filter((x) => x.decisionSeq === e.seq);
        if (hits.length === 0) return e;
        return {
          ...e,
          encaminhamentos: e.encaminhamentos.map((it) =>
            hits.some((h) => h.item.id === it.id) ? { ...it, deadlineNotified: true } : it
          ),
        };
      });
      let seq = updatedEvents.length;
      const autoEvents = expired.map((e) => {
        seq += 1;
        const cumprido = e.status === "realizado";
        // O e-mail avulso de "prazo vencido" saiu daqui — esse conteúdo passou a ficar
        // dentro do resumo diário das 18h (Firebase). O registro do evento continua igual.
        return {
          seq,
          kind: "vencimento",
          cumprido,
          sectorAtTime: p.sectorId || null,
          description: cumprido
            ? `O andamento nº ${displayNumberFor(p.events, e.seq)} foi realizado dentro do prazo (${fmtDateTime(e.deadline)}).`
            : `O prazo do andamento nº ${displayNumberFor(p.events, e.seq)} venceu em ${fmtDateTime(e.deadline)} sem confirmação de que foi realizado.`,
          date: new Date().toISOString(),
          status: "aguarda",
          replyTo: e.seq,
          attachments: [],
        };
      });
      expiredEncaminhamentos.forEach(({ decisionSeq, item }) => {
        seq += 1;
        autoEvents.push({
          seq,
          kind: "vencimento",
          cumprido: false,
          sectorAtTime: p.sectorId || null,
          description: `O prazo do item ${item.seq} da decisão intermediária do andamento nº ${displayNumberFor(p.events, decisionSeq)} venceu (${fmtDateTime(
            item.deadline
          )}) sem confirmação de que foi cumprido.`,
          date: new Date().toISOString(),
          status: "aguarda",
          replyTo: decisionSeq,
          attachments: [],
        });
      });
      return { ...p, events: [...updatedEvents, ...autoEvents] };
    });
    if (changed) {
      persist({ ...data, processos: newProcessos });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, clockTick]);

  // Esvazia a lixeira automaticamente: processos excluídos há mais de 30 dias somem de vez.
  useEffect(() => {
    if (!data) return;
    const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
    const nowMs = Date.now();
    const toPurge = data.processos.filter((p) => p.deletedAt && nowMs - new Date(p.deletedAt).getTime() > THIRTY_DAYS);
    if (toPurge.length > 0) {
      persist({ ...data, processos: data.processos.filter((p) => !toPurge.some((x) => x.id === p.id)) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, clockTick]);

  // Arquiva automaticamente processos concluídos que ninguém arquivou dentro do prazo de graça.
  useEffect(() => {
    if (!data) return;
    const graceMs = ARCHIVE_GRACE_DAYS * 24 * 60 * 60 * 1000;
    const nowMs = Date.now();
    let changed = false;
    const newProcessos = data.processos.map((p) => {
      if (p.archived || p.deletedAt || !p.concludedAt) return p;
      if (nowMs - new Date(p.concludedAt).getTime() < graceMs) return p;
      changed = true;
      const autoEvent = {
        seq: p.events.length + 1,
        kind: "evento",
        auto: true,
        description: `Processo arquivado automaticamente ${ARCHIVE_GRACE_DAYS} dias após ser concluído, sem ninguém arquivar manualmente.`,
        date: new Date().toISOString(),
        status: null,
        replyTo: null,
        attachments: [],
        sectorAtTime: p.sectorId || null,
      };
      return { ...p, archived: true, events: [...p.events, autoEvent] };
    });
    if (changed) {
      persist({ ...data, processos: newProcessos });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, clockTick]);

  // Libera automaticamente usuários cujo banimento temporário (blockedUntil) já venceu.
  useEffect(() => {
    if (!data) return;
    const nowMs = Date.now();
    let changed = false;
    const newUsuarios = (data.usuarios || []).map((u) => {
      if (!u.blocked || !u.blockedUntil) return u;
      if (nowMs < new Date(u.blockedUntil).getTime()) return u;
      changed = true;
      try {
        const emailAlvo = u.email || ((data.colaboradores || []).find((c) => c.name === u.name) || {}).email;
        if (emailAlvo) {
          const mailto = buildMailto(
            ["alvo"],
            [{ id: "alvo", email: emailAlvo }],
            `Seu acesso foi liberado — Livro de Processos`,
            `Olá, ${u.name},\n\nO prazo do seu banimento temporário terminou. Seu acesso ao Livro de Processos foi liberado automaticamente pelo sistema — você já pode entrar normalmente com seu usuário e senha.\n\nEste e-mail foi enviado automaticamente pelo § Livro de Processos. Não responda esta mensagem — ela não é monitorada.\n\n§ Livro de Processos\nViergutz e Krueger Participações e Empreendimentos`
          );
          if (mailto) window.open(mailto, "_blank");
          logEmailQueued(`Seu acesso foi liberado — Livro de Processos`, emailAlvo);
        }
      } catch (err) {
        // silencioso
      }
      return { ...u, blocked: false, blockedUntil: null, blockedReason: null };
    });
    if (changed) {
      persist({ ...data, usuarios: newUsuarios });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, clockTick]);

  // Salva automaticamente o texto ainda não enviado, pra não perder se sair sem enviar.
  useEffect(() => {
    if (!selectedId) return;
    saveDraftToStorage(selectedId, replyingTo, newEventText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newEventText, selectedId, replyingTo]);

  // Cria um novo registro de acesso quando alguém loga (ou volta a abrir já logado).
  useEffect(() => {
    if (!currentUserId || !data) {
      setCurrentSessionId(null);
      return;
    }
    const user = (data.usuarios || []).find((u) => u.id === currentUserId);
    if (!user) return;
    const nowIso = new Date().toISOString();
    const sessionId = uid();
    setCurrentSessionId(sessionId);
    const newSession = {
      id: sessionId,
      userId: currentUserId,
      userName: user.name,
      loginAt: nowIso,
      lastActiveAt: nowIso,
      viewedProcessos: [],
    };
    persist({ ...data, accessLog: [...(data.accessLog || []), newSession] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserId]);

  // Item pedido pelo usuário: registros de acesso com mais de 90 dias são
  // apagados sozinhos — roda uma vez quando os dados carregam, sem precisar
  // de nenhuma ação manual.
  const prunedAccessLogRef = useRef(false);
  useEffect(() => {
    if (!data || prunedAccessLogRef.current) return;
    const noventaDiasAtras = Date.now() - 90 * 24 * 60 * 60 * 1000;
    const logAtual = data.accessLog || [];
    const logLimpo = logAtual.filter((s) => new Date(s.loginAt).getTime() >= noventaDiasAtras);
    if (logLimpo.length !== logAtual.length) {
      prunedAccessLogRef.current = true;
      persist({ ...data, accessLog: logLimpo });
    } else {
      prunedAccessLogRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // "Batimento" que mantém o tempo de acesso atualizado enquanto a aba estiver aberta.
  useEffect(() => {
    if (!currentSessionId || !data) return;
    const session = (data.accessLog || []).find((s) => s.id === currentSessionId);
    if (!session) return;
    const nowMs = Date.now();
    if (nowMs - new Date(session.lastActiveAt).getTime() < 60000) return; // evita gravar toda hora à toa
    const updatedLog = data.accessLog.map((s) => (s.id === currentSessionId ? { ...s, lastActiveAt: new Date(nowMs).toISOString() } : s));
    persist({ ...data, accessLog: updatedLog });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clockTick, currentSessionId]);

  useEffect(() => {
    function handleKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShowQuickSearch((v) => !v);
      }
      if (e.key === "Escape") {
        setShowQuickSearch(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Rastreador simples de cliques (pra saber em que parte do sistema as pessoas mais clicam).
  useEffect(() => {
    function handleClick(e) {
      const target = e.target.closest("button, a, [role='button']");
      if (!target) return;
      const textoBruto = target.getAttribute("aria-label") || target.getAttribute("title") || target.textContent || target.tagName;
      const label = textoBruto.replace(/\s+/g, " ").trim().slice(0, 40);
      if (!label) return;
      logClickQueued(`${view} · ${label}`);
    }
    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  // Descarrega a fila de cliques periodicamente, mesmo que nada mais tenha mudado.
  useEffect(() => {
    if (!data || clickLogQueueRef.current.length === 0) return;
    persist(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clockTick]);

  // Item 20 — regras automáticas configuráveis. Avaliadas e disparadas aqui,
  // no cliente, porque este app não tem backend/servidor próprio — ou seja,
  // uma regra só dispara enquanto ALGUÉM está com o app aberto no navegador
  // (isso é dito explicitamente na tela de configuração, pra não prometer uma
  // garantia de execução contínua que o sistema não tem). A ação de uma regra
  // é sempre limitada a registrar um evento automático no processo — nunca
  // muda status, responsável, prazo ou qualquer dado financeiro sozinha,
  // seguindo a mesma cautela já aplicada à matriz de risco e às ações em
  // lote. Cada regra dispara no máximo UMA VEZ por processo (controlado por
  // regrasExecutadas, guardado em config/appMeta), pra não lotar o histórico
  // disparando de novo a cada recarregamento de página.
  // IMPORTANTE: este useEffect precisa ficar ANTES de QUALQUER "return"
  // condicional do componente (os blocos de tela de login/carregando logo
  // abaixo, e o de "needsLogin" mais pra frente) — um Hook nunca pode ficar
  // depois de um return condicional, porque aí ele só roda em algumas
  // renderizações e não em outras, e o React quebra com "Rendered more hooks
  // than during the previous render" assim que o usuário loga (tela branca).
  // Por isso segue o mesmo padrão dos outros useEffect desta seção: usa
  // `if (!data) return` como primeira linha, porque `data` ainda pode ser
  // null/undefined neste ponto (os dados do Firestore talvez nem tenham
  // chegado ainda).
  useEffect(() => {
    if (!data) return;
    const regrasAtivas = (data.regrasAutomaticas || []).filter((r) => r.ativo);
    if (regrasAtivas.length === 0) return;
    const now = Date.now();
    const todosProcessos = data.processos || [];
    const jaExecutadas = data.regrasExecutadas || {};
    const novasExecucoes = {};
    let novosProcessos = null;
    regrasAtivas.forEach((regra) => {
      todosProcessos.forEach((p) => {
        const chave = `${regra.id}:${p.id}`;
        if (jaExecutadas[chave]) return;
        if (!processoCorrespondeRegra(p, regra, now)) return;
        novasExecucoes[chave] = new Date().toISOString();
        if (!novosProcessos) novosProcessos = [...todosProcessos];
        const idx = novosProcessos.findIndex((x) => x.id === p.id);
        const procAtual = novosProcessos[idx];
        const autoEvent = logAutoEvent(procAtual, `Regra automática "${regra.nome}" disparou: ${regra.descricaoAcao || "condição atingida"}.`);
        novosProcessos[idx] = { ...procAtual, events: [...procAtual.events, autoEvent], updatedAt: new Date().toISOString() };
      });
    });
    if (Object.keys(novasExecucoes).length > 0) {
      persist({
        ...data,
        ...(novosProcessos ? { processos: novosProcessos } : {}),
        regrasExecutadas: { ...jaExecutadas, ...novasExecucoes },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, clockTick]);

  // Remessas: quando o andamento recebido é concluído (Realizado / Não será realizado) no processo
  // de destino, a informação volta sozinha para o processo de origem.
  useEffect(() => {
    if (!data || !Array.isArray(data.processos)) return;
    for (const p of data.processos) {
      const ev = (p.events || []).find(
        (e) => e.remetidoDeProcessoId && !e.respondidoDevolvidoSeq && (e.status === "realizado" || e.status === "nao_sera_realizado")
      );
      if (ev) {
        try {
          devolverRemessa(p.id, ev.seq, "");
        } catch (e) {
          console.error("Devolução automática da remessa adiada:", e);
        }
        return;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // Ordens para o Livro Caixa: quando o Caixa devolve o resultado (config/appMeta.ordensRetorno),
  // grava no processo um andamento automático e marca a ordem como concluída/recusada.
  // Fica ANTES de qualquer return condicional (regra dos Hooks).
  useEffect(() => {
    if (!data || !data.ordensRetorno) return;
    const retornos = data.ordensRetorno;
    const todos = data.processos || [];
    let novos = null;
    todos.forEach((p) => {
      const ordens = Array.isArray(p.ordens) ? p.ordens : [];
      if (!ordens.some((o) => o.status === "pendente" && retornos[o.id])) return;
      if (!novos) novos = [...todos];
      const idx = novos.findIndex((x) => x.id === p.id);
      let proc = novos[idx];
      const ordensNovas = ordens.map((o) => {
        const r = o.status === "pendente" ? retornos[o.id] : null;
        if (!r) return o;
        const nome = (ORDEM_TIPOS.find((t) => t.id === o.tipo) || {}).nome || "Ordem";
        const txt = r.status === "recusada"
          ? `📤 O Livro Caixa recusou a ordem "${nome}"${o.ativoNome ? " — " + o.ativoNome : ""}. Motivo: ${r.resultado || "não informado"}`
          : `📤 Ordem cumprida no Livro Caixa: "${nome}"${o.ativoNome ? " — " + o.ativoNome : ""}. ${r.resultado || ""}`.trim();
        proc = { ...proc, events: [...proc.events, logAutoEvent(proc, txt)] };
        return { ...o, status: r.status === "recusada" ? "recusada" : "concluida", resultado: r.resultado || "", concluidaEm: r.em || new Date().toISOString() };
      });
      novos[idx] = { ...proc, ordens: ordensNovas, updatedAt: new Date().toISOString() };
    });
    if (novos) persist({ ...data, processos: novos });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // Se já sabemos com certeza que ninguém está autenticado no Firebase, mostra a tela
  // de login direto — sem esperar os dados do Firestore, porque agora eles só carregam
  // depois de logado (as regras de segurança exigem autenticação pra liberar leitura).
  if (authUser === null) {
    return (
      <>
        <style>{fontImports}</style>
        <LoginScreen
          onLogin={attemptLogin}
          error={loginError}
          blockedUser={null}
          pendingUnlockProcess={null}
          onSubmitUnlockExplanation={submitUnlockExplanation}
          onRequestPasswordRecovery={requestPasswordRecovery}
          untrustedDeviceUser={null}
          pendingDeviceProcess={null}
          onSubmitDeviceExplanation={submitDeviceExplanation}
          onSubmitFollowUpReply={submitFollowUpReply}
        />
      </>
    );
  }

  if (authUser === undefined || loading || !data) {
    return (
      <div style={{ ...styles.loadingScreen, flexDirection: "column", padding: 20 }}>
        <div style={styles.loadingStamp}>Carregando processos…</div>
        {saveError && authUser && (
          <div style={{ marginTop: 24, width: "100%", maxWidth: 520, boxSizing: "border-box", padding: "16px 20px", background: "#ff6347", color: "#ffeb3b", borderRadius: 10, fontSize: 16, fontWeight: 700, textAlign: "center", lineHeight: 1.4 }}>
            Não consegui carregar os dados: {saveError.message || "erro desconhecido"}
            <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 14 }}>
              <button onClick={() => window.location.reload()} style={{ background: "#ffeb3b", color: "#7a1f0e", border: "none", borderRadius: 8, padding: "10px 16px", fontSize: 15, fontWeight: 800, cursor: "pointer" }}>Tentar de novo</button>
              <button onClick={() => { try { signOut(auth); } catch (e) {} setTimeout(() => window.location.reload(), 400); }} style={{ background: "#fff", color: "#7a1f0e", border: "none", borderRadius: 8, padding: "10px 16px", fontSize: 15, fontWeight: 800, cursor: "pointer" }}>Sair e entrar de novo</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const usuarios = data.usuarios || [];
  const currentUser = usuarios.find((u) => u.id === currentUserId) || null;
  const needsLogin = loginChecked && usuarios.length > 0 && !currentUser;
  // Precisa estar definido ANTES do bloco needsLogin (que retorna antes de chegar
  // na declaração original lá embaixo): as funções de solicitação de desbloqueio/
  // aparelho novo (chamadas a partir da tela de login) usam `statuses` para montar
  // o processo, e do jeito antigo travavam com "Cannot access before initialization"
  // assim que o botão era clicado, sem criar o processo e sem aviso na tela.
  const statuses = data.statuses;

  if (needsLogin) {
    const pendingUnlockProcess = blockedUser
      ? (data.processos || []).find(
          (p) => p.unlockRequestForUserId === blockedUser.id && !p.events.some((e) => e.kind === "decisao" && e.decisionType === "final")
        )
      : null;
    const pendingDeviceProcess = untrustedDeviceUser
      ? (data.processos || []).find(
          (p) => p.deviceRequestForUserId === untrustedDeviceUser.id && !p.events.some((e) => e.kind === "decisao" && e.decisionType === "final")
        )
      : null;
    return (
      <>
        <style>{fontImports}</style>
        <LoginScreen
          onLogin={attemptLogin}
          error={loginError}
          blockedUser={blockedUser}
          pendingUnlockProcess={pendingUnlockProcess}
          onSubmitUnlockExplanation={submitUnlockExplanation}
          onRequestPasswordRecovery={requestPasswordRecovery}
          untrustedDeviceUser={untrustedDeviceUser}
          pendingDeviceProcess={pendingDeviceProcess}
          onSubmitDeviceExplanation={submitDeviceExplanation}
          onSubmitFollowUpReply={submitFollowUpReply}
        />
      </>
    );
  }

  const isAdmin = currentUser && currentUser.role === "admin";
  // Item pedido pelo usuário: processo pessoal marcado como "só admin" fica
  // invisível pra qualquer outro usuário — some da lista inteira pra eles,
  // igual já acontecia com solicitações de desbloqueio/aparelho.
  const processos = isAdmin
    ? data.processos
    : data.processos.filter((p) => !p.unlockRequestForUserId && !p.deviceRequestForUserId && !p.soAdmin);
  const setores = data.setores;
  const colaboradores = data.colaboradores;
  const selected = processos.find((p) => p.id === selectedId) || null;

  // Fase C, parte 1 — Central de notificações internas (ver gerarNotificacoes
  // pra detalhe de regras/escopo). Nada aqui lê nada novo do Firestore: usa os
  // mesmos `processos`/`orcamentosLivroCaixa` que o resto do app já carregou.
  const meuColaborador = currentUser ? colaboradores.find((c) => c.name === currentUser.name) : null;
  const notificacoes = currentUser
    ? gerarNotificacoes({ processos, orcamentosLivroCaixa, meuColaborador, isAdmin, now: Date.now() })
    : [];
  const notificacoesLidasMinhas = (data.notificacoesLidas && currentUser && data.notificacoesLidas[currentUser.id]) || {};
  const notificacoesNaoLidas = notificacoes.filter((n) => !notificacoesLidasMinhas[n.id]);
  function marcarNotificacaoLida(notifId) {
    if (!currentUser) return;
    const prevMap = data.notificacoesLidas || {};
    const minhasLidas = { ...(prevMap[currentUser.id] || {}), [notifId]: true };
    persist({ ...data, notificacoesLidas: { ...prevMap, [currentUser.id]: minhasLidas } });
  }
  function abrirNotificacao(n) {
    marcarNotificacaoLida(n.id);
    setShowNotifPanel(false);
    selectProcess(n.processId);
  }

  // Fase 1 do redesign (item 7 — "Filtros salvos e favoritos"). Cada filtro
  // salvo é só a combinação de status/setor/assunto/busca de um usuário —
  // nenhum dado de processo é copiado, então aplicar um filtro salvo nunca dá
  // acesso a nada que o usuário já não visse pela lista normal (ela segue
  // filtrada pela mesma regra de permissão de sempre).
  const meusFiltrosSalvos = currentUser ? (data.savedFilters || []).filter((f) => f.ownerId === currentUser.id) : [];
  function salvarFiltroAtual(nome) {
    if (!currentUser || !nome || !nome.trim()) return;
    const novo = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      nome: nome.trim(),
      ownerId: currentUser.id,
      status: filterStatus,
      setor: filterSector,
      assunto: filterAssunto,
      busca: search,
    };
    persist({ ...data, savedFilters: [...(data.savedFilters || []), novo] });
  }
  function aplicarFiltroSalvo(f) {
    setFilterStatus(f.status || "todos");
    setFilterSector(f.setor || "todos");
    setFilterAssunto(f.assunto || "todos");
    setSearch(f.busca || "");
  }
  function excluirFiltroSalvo(id) {
    persist({ ...data, savedFilters: (data.savedFilters || []).filter((f) => f.id !== id) });
  }

  // Processos da Semana, por usuário.
  const minhaSemana = currentUser ? data.semanaProcessos?.[currentUser.id] || null : null;
  function salvarSemana(nova) {
    if (!currentUser) return;
    persist({ ...data, semanaProcessos: { ...(data.semanaProcessos || {}), [currentUser.id]: nova } });
  }

  const execAbertos = (() => {
    const itens = (currentUser && data.andamentosExecutar?.[currentUser.id]?.itens) || [];
    let n = 0;
    itens.forEach((it) => {
      const pr = (data.processos || []).find((p) => p.id === it.id);
      if (!pr || pr.archived) return;
      (it.seqs || []).forEach((sq) => {
        const e = pr.events.find((x) => x.seq === sq);
        if (e && e.status !== "realizado" && e.status !== "nao_sera_realizado") n += 1;
      });
    });
    return n;
  })();
  // Andamento a Executar, por usuário: { itens: [{ id: processoId, seqs: [..], em }] }
  const minhaExecucao = currentUser ? data.andamentosExecutar?.[currentUser.id] || { itens: [] } : { itens: [] };
  function salvarExecucao(itens) {
    if (!currentUser) return;
    persist({ ...data, andamentosExecutar: { ...(data.andamentosExecutar || {}), [currentUser.id]: { itens } } });
  }
  function toggleExecSel(procId, seq) {
    setExecSel((cur) => {
      const base = cur.processId === procId ? cur.seqs : [];
      return { processId: procId, seqs: base.includes(seq) ? base.filter((x) => x !== seq) : [...base, seq].sort((a, b) => a - b) };
    });
  }
  function botarParaExecutar() {
    if (!currentUser || !execSel.processId || execSel.seqs.length === 0) return;
    const procId = execSel.processId;
    const itens = minhaExecucao.itens || [];
    const jaTem = itens.find((i) => i.id === procId);
    const novosItens = jaTem
      ? itens.map((i) => (i.id === procId ? { ...i, seqs: Array.from(new Set([...(i.seqs || []), ...execSel.seqs])).sort((a, b) => a - b) } : i))
      : [...itens, { id: procId, seqs: execSel.seqs, em: new Date().toISOString() }];
    const nums = execSel.seqs.map((n) => plainNumber(n)).join(", ");
    persist({
      ...data,
      andamentosExecutar: { ...(data.andamentosExecutar || {}), [currentUser.id]: { itens: novosItens } },
      processos: data.processos.map((p) =>
        p.id === procId
          ? {
              ...p,
              events: [...p.events, logAutoEvent(p, `▶️ ${currentUser.name} colocou para executar: andamento${execSel.seqs.length > 1 ? "s" : ""} nº ${nums}.`)],
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    });
    setExecSel({ processId: null, seqs: [] });
    setView("executar");
    setSelectedId(null);
  }

  // Pauta de Reunião (compartilhada): { itens: [{ id, processId, seqs: [] (vazio = processo inteiro), assunto, porNome, em }] }
  const pautaItens = (data.pautaReuniao && data.pautaReuniao.itens) || [];
  function colocarNaPauta(processId, seqs, assunto) {
    if (!currentUser) return;
    const item = {
      id: `pauta_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      processId,
      seqs: [...seqs].sort((a, b) => a - b),
      assunto: (assunto || "").trim(),
      porNome: currentUser.name,
      em: new Date().toISOString(),
    };
    const nums = item.seqs.map((n) => plainNumber(n)).join(", ");
    persist({
      ...data,
      pautaReuniao: { itens: [...pautaItens, item] },
      processos: data.processos.map((p) =>
        p.id === processId
          ? {
              ...p,
              events: [
                ...p.events,
                logAutoEvent(p, `💬 ${currentUser.name} colocou na pauta de reunião: ${item.seqs.length ? `andamento${item.seqs.length > 1 ? "s" : ""} nº ${nums}` : "o processo inteiro"}${item.assunto ? ` — assunto: ${item.assunto}` : ""}.`),
              ],
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    });
    setPautaModal(null);
    setView("pauta");
    setSelectedId(null);
  }
  function tirarDaPauta(itemId) {
    persist({ ...data, pautaReuniao: { itens: pautaItens.filter((i) => i.id !== itemId) } });
  }
  function concluirPauta(itemId, conclusao) {
    const item = pautaItens.find((i) => i.id === itemId);
    if (!item || !currentUser) return;
    const proc = data.processos.find((p) => p.id === item.processId);
    const novosItens = pautaItens.filter((i) => i.id !== itemId);
    if (!proc) {
      persist({ ...data, pautaReuniao: { itens: novosItens } });
      return;
    }
    const ev = {
      ...logAutoEvent(proc, (conclusao || "").trim()),
      auto: false,
      status: "realizado",
      authorName: currentUser.name,
      reuniaoConclusao: true,
      reuniaoAssunto: item.assunto || null,
      reuniaoSeqs: item.seqs || [],
      replyTo: (item.seqs || [])[0] ?? null,
    };
    persist({
      ...data,
      pautaReuniao: { itens: novosItens },
      processos: data.processos.map((p) => (p.id === proc.id ? { ...p, events: [...p.events, ev], updatedAt: new Date().toISOString() } : p)),
    });
    setPautaConcluirId(null);
    selectProcess(proc.id, ev.seq);
  }

  // Liga/desliga ativos (do Livro Caixa) a um processo e deixa o aviso nos andamentos.
  function salvarAtivosVinculados(procId, lista) {
    const proc = (data.processos || []).find((p) => p.id === procId);
    if (!proc) return;
    const antes = proc.ativosVinculados || [];
    const novos = lista.filter((a) => !antes.some((b) => b.id === a.id));
    const tirados = antes.filter((b) => !lista.some((a) => a.id === b.id));
    let events = proc.events;
    [...novos.map((a) => `Ativo ligado ao processo: ${a.nome}${a.numero ? " (nº " + a.numero + ")" : ""}.`), ...tirados.map((a) => `Ativo desligado do processo: ${a.nome}.`)].forEach((txt) => {
      events = [...events, logAutoEvent({ ...proc, events }, txt)];
    });
    updateProcess(procId, { ativosVinculados: lista, events });
  }

  // Google Drive
  const driveCfg = data.driveConfig || {};
  const driveOk = !!(driveCfg.url && driveCfg.token);
  function salvarDriveConfig(cfg) {
    persist({ ...data, driveConfig: cfg });
  }

  // Inclui o processo na semana e já lança o aviso nos andamentos dele.
  function incluirNaSemana(procId, novaSemana) {
    if (!currentUser) return;
    persist({
      ...data,
      semanaProcessos: { ...(data.semanaProcessos || {}), [currentUser.id]: novaSemana },
      processos: data.processos.map((p) =>
        p.id === procId
          ? {
              ...p,
              events: [...p.events, logAutoEvent(p, `🗓️ Processo incluído em "Processos da Semana" por ${currentUser.name}.`)],
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    });
  }

  // Item 4 (redesign) — favoritos do menu, por usuário.
  const meusFavoritosMenu = currentUser ? data.menuFavoritos?.[currentUser.id] || [] : [];
  function toggleFavoritoMenu(viewId) {
    if (!currentUser) return;
    const atuais = data.menuFavoritos?.[currentUser.id] || [];
    const novos = atuais.includes(viewId) ? atuais.filter((v) => v !== viewId) : [...atuais, viewId];
    persist({ ...data, menuFavoritos: { ...(data.menuFavoritos || {}), [currentUser.id]: novos } });
  }

  // Redesign — colunas configuráveis da lista, por usuário (mesmo padrão de
  // menuFavoritos: mapa userId -> array de ids de coluna, em config/appMeta).
  const minhasColunasLista = currentUser ? data.colunasListaVisiveis?.[currentUser.id] || COLUNAS_LISTA_PADRAO : COLUNAS_LISTA_PADRAO;
  function toggleColunaLista(colunaId) {
    if (!currentUser) return;
    const atuais = data.colunasListaVisiveis?.[currentUser.id] || COLUNAS_LISTA_PADRAO;
    const novas = atuais.includes(colunaId) ? atuais.filter((c) => c !== colunaId) : [...atuais, colunaId];
    persist({ ...data, colunasListaVisiveis: { ...(data.colunasListaVisiveis || {}), [currentUser.id]: novas } });
  }

  // Histórico de versão de documentos (Central de Documentos). Não altera o
  // anexo em si (evitaria tocar nas ~40 chamadas que criam anexos) — guarda só
  // o VÍNCULO entre a "key" de um documento e a "key" do documento anterior
  // que ele substitui, em config/appMeta junto com o resto. Vínculo é sempre
  // manual (o usuário escolhe explicitamente qual documento é o anterior) —
  // nunca inferido por nome de arquivo parecido.
  function vincularVersaoDocumento(docKey, versaoAnteriorKey) {
    if (!docKey) return;
    const atuais = { ...(data.documentVersoes || {}) };
    if (!versaoAnteriorKey) {
      delete atuais[docKey];
    } else {
      if (versaoAnteriorKey === docKey) return; // não pode ser versão de si mesmo
      atuais[docKey] = versaoAnteriorKey;
    }
    persist({ ...data, documentVersoes: atuais });
  }

  function salvarRegraAutomatica(regra) {
    const atuais = data.regrasAutomaticas || [];
    const existe = atuais.some((r) => r.id === regra.id);
    const novas = existe ? atuais.map((r) => (r.id === regra.id ? regra : r)) : [...atuais, regra];
    persist({ ...data, regrasAutomaticas: novas });
  }
  function excluirRegraAutomatica(id) {
    persist({ ...data, regrasAutomaticas: (data.regrasAutomaticas || []).filter((r) => r.id !== id) });
  }
  // Permite reexecutar uma regra num processo específico (ex.: admin corrigiu
  // a regra e quer que ela avalie esse processo de novo) — remove só aquela
  // combinação regra+processo do controle de "já executou".
  function resetarExecucaoRegra(regraId, processoId) {
    const atuais = { ...(data.regrasExecutadas || {}) };
    delete atuais[`${regraId}:${processoId}`];
    persist({ ...data, regrasExecutadas: atuais });
  }

  // Item 14 — só recalcula a lista pra usuários admin (é a única tela que
  // mostra isso), evitando reprocessar tudo a cada render pra quem não vai ver.
  const achadosInconsistencias = isAdmin
    ? detectarInconsistencias({
        processos,
        setores,
        colaboradores,
        processTemplates: data.processTemplates || [],
        orcamentosLivroCaixa,
      })
    : [];

  // Item pedido pelo usuário: prévia bonita de link (tipo WhatsApp) — busca
  // título, descrição e imagem do site através de um serviço público
  // (microlink.io), já que o navegador sozinho não consegue ler outro site
  // por causa da trava de segurança CORS.
  async function buscarPreviaLink(url) {
    const urlLimpa = url.trim();
    if (!urlLimpa) return;
    setNewEventLinkLoading(true);
    setNewEventLinkError("");
    try {
      const urlComProtocolo = /^https?:\/\//i.test(urlLimpa) ? urlLimpa : `https://${urlLimpa}`;
      const resp = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(urlComProtocolo)}`);
      const json = await resp.json();
      if (json.status !== "success") throw new Error("Não foi possível ler esse link.");
      const d = json.data;
      setNewEventLinkPreview({
        url: urlComProtocolo,
        title: d.title || urlComProtocolo,
        description: d.description || "",
        image: d.image?.url || null,
        siteName: d.publisher || new URL(urlComProtocolo).hostname.replace(/^www\./, ""),
      });
    } catch (err) {
      console.error("Erro ao buscar prévia do link:", err);
      setNewEventLinkError("Não deu pra gerar a prévia — mas o link vai ser salvo mesmo assim.");
      setNewEventLinkPreview({
        url: /^https?:\/\//i.test(urlLimpa) ? urlLimpa : `https://${urlLimpa}`,
        title: urlLimpa,
        description: "",
        image: null,
        siteName: "",
      });
    } finally {
      setNewEventLinkLoading(false);
    }
  }

  function resetComposer() {
    setNewEventText("");
    setNewEventStatus("andamento");
    setNewEventAcompanhamentoNota("");
    setNewEventSetStatus(false);
    setNewEventType("andamento");
    setMarkProcessConcluded(true);
    setNewEventBanDays("");
    setNewEventApproveDevice(false);
    setNewEventDeadline("");
    setNewEventDecisaoMotivo("");
    setNewEventPause(false);
    setNewEncaminhamentos([]);
    setNewEventAssignedTo("");
    setReplyFulfillment("");
    setReplyPartialStatus("aguarda");
    setNewEventFornecedor("");
    setNewEventVotantesIds([]);
    setNewEventAtivoNome("");
    setNewEventPatrimonioAcao("historico");
    setNewEventOrdem(null);
    setNewEventValor("");
    setNewOptionLoja("");
    setNewOptionPreco("");
    setNewOptionLink("");
    setNewOrcamentoItens([{ descricao: "", valor: "" }]);
    setNewEventDriveLink("");
    setNewEventLinkUrl("");
    setNewEventLinkPreview(null);
    setNewEventLinkError("");
    setShowLinkInput(false);
    setReplyingTo(null);
    setPendingEncItem(null);
    setPendingAttachments([]);
    setAttachError(null);
    setComposerVersion((v) => v + 1);
  }

  function getAdminEmails() {
    const admins = (data.usuarios || []).filter((u) => u.role === "admin");
    return admins
      .map((a) => a.email || (data.colaboradores.find((c) => c.name === a.name) || {}).email)
      .filter((e) => e && e.trim());
  }

  // Central de Inteligência: transforma uma oportunidade em processo. Um processo por oportunidade
  // (se já existe, só reaproveita). Grava o processo e o vínculo da oportunidade na MESMA gravação.
  async function criarProcessoDeOportunidade(opp, { setorId, dueDate } = {}) {
    try {
      const intel = ciNormalizar(data.inteligencia);
      const atual = intel.oportunidades.find((o) => o.id === opp.id) || opp;
      let proc = (data.processos || []).find((p) => p.origemCI?.oportunidadeId === opp.id);
      const religar = (p) => ({
        ...intel,
        oportunidades: intel.oportunidades.map((o) =>
          o.id === opp.id
            ? { ...o, processoId: p.id, processoNumero: p.number, status: ["identificada", "em_analise", "aprovada"].includes(o.status) ? "em_execucao" : o.status, atualizadoEm: new Date().toISOString() }
            : o
        ),
      });
      if (proc) {
        const ok = await persistAgora({ ...data, inteligencia: religar(proc) });
        return ok ? { ok: true, numero: proc.number, id: proc.id } : { ok: false, erro: "ATENÇÃO: não foi possível salvar o vínculo. Confira a internet." };
      }
      const ehProduto = ["produto_novo", "embalagem", "deficiencia", "desenvolvimento"].includes(atual.categoria);
      const modeloId = ehProduto ? "modelo-padrao-desenvolvimento-produto" : "";
      const modelo = modeloId ? MODELOS_PADRAO.find((m) => m.id === modeloId) : null;
      const setor = setorId || escolherSetorId(data.setores || [], ORIGENS_PEDIDO_VK.desenvolvimentoProduto, { manutencao: MANUTENCAO_SECTOR_ID, administrativo: ADMINISTRATIVO_SECTOR_ID, financeiro: FINANCEIRO_SECTOR_ID });
      let counter, year;
      try {
        ({ counter, year } = await allocateProcessNumber((data.processos || []).map((x) => x.number)));
      } catch (err) {
        return { ok: false, erro: "Não foi possível reservar o número do processo — verifique a internet e tente de novo." };
      }
      const concorrente = (data.concorrentes || []).find((c) => c.id === atual.concorrenteId);
      const descricao = [atual.descricao, atual.potencial && `Potencial estimado: ${atual.potencial}`, atual.impacto && `Impacto esperado: ${atual.impacto}`, concorrente && `Concorrente relacionado: ${concorrente.nome}`, atual.origem && `Origem: ${atual.origem}`].filter(Boolean).join("\n");
      const responsavel = (data.colaboradores || []).find((c) => c.name === atual.responsavel);
      proc = {
        id: uid(),
        number: `PROC-${String(counter).padStart(3, "0")}/${String(year).slice(-2)}`,
        title: `Oportunidade: ${atual.titulo}`,
        description: descricao,
        category: ehProduto ? "Desenvolvimento de Produto" : "Inteligência Competitiva",
        responsible: atual.responsavel || "",
        responsavelIds: responsavel ? [responsavel.id] : [],
        priority: atual.prioridade === "alta" ? "alta" : atual.prioridade === "baixa" ? "baixa" : "media",
        status: statuses[0]?.id || "aberto",
        dueDate: dueDate || atual.prazo || null,
        sectorId: setor,
        archived: false,
        parentId: null,
        tipo: "padrao",
        classification: "padrao",
        checklistEnabled: false,
        checklistName: "Checklist",
        checklist: [],
        templateId: modelo ? modelo.id : "",
        etapaAtualId: modelo ? modelo.etapas[0].id : null,
        createdAt: new Date().toISOString(),
        origemCI: { oportunidadeId: opp.id },
        events: [
          {
            seq: 1,
            kind: "evento",
            description: "Processo aberto a partir de uma oportunidade da Central de Inteligência Competitiva.",
            date: new Date().toISOString(),
            status: null,
            replyTo: null,
            attachments: [],
            authorName: currentUser?.name || "Central de Inteligência",
            sectorAtTime: setor,
            edited: false,
            editHistory: [],
            assignedToId: null,
            causedPause: false,
            deadlineFrozen: false,
            deadlineNotified: false,
          },
        ],
      };
      const modelos = modelo ? instalarModelosPadrao(data.processTemplates || [], ["desenvolvimento-produto"]) : data.processTemplates || [];
      const ok = await persistAgora({ ...data, processTemplates: modelos, processos: [proc, ...data.processos], inteligencia: religar(proc) });
      return ok ? { ok: true, numero: proc.number, id: proc.id } : { ok: false, erro: "ATENÇÃO: o processo NÃO foi salvo. Confira a internet e tente de novo (nada foi duplicado)." };
    } catch (e) {
      return { ok: false, erro: `Erro ao criar o processo: ${e?.message || e}` };
    }
  }

  // Cria um processo real a partir de um pedido de O.S. do VK Industrial. Protegido contra
  // duplicidade (pedido nº 6/18): se já existe um processo com esse pedidoDocId, reaproveita em vez
  // de criar outro — e mesmo assim tenta avisar o VK Industrial de novo, pro caso de a primeira
  // tentativa ter criado o processo mas falhado só no aviso de volta (retry idempotente, pedido nº 19).
  async function criarProcessoDeOSPendente(pedido) {
    let proc = (data.processos || []).find((p) => p.origemVK?.pedidoDocId === pedido.id);
    if (!proc) {
      const dadosPedido = montarProcessoDePedidoVK(pedido, {
        setores: data.setores || [],
        ids: { manutencao: MANUTENCAO_SECTOR_ID, administrativo: ADMINISTRATIVO_SECTOR_ID, financeiro: FINANCEIRO_SECTOR_ID },
      });
      const modeloDoPedido = MODELOS_PADRAO.find((m) => m.id === dadosPedido.modeloId);
      let nextCounter, currentYear;
      try {
        ({ counter: nextCounter, year: currentYear } = await allocateProcessNumber((data.processos || []).map((x) => x.number)));
      } catch (err) {
        console.error("Erro ao reservar número pro processo a partir do pedido do VK:", err);
        throw new Error("Não foi possível criar o processo — verifique sua internet e tente de novo.");
      }
      const yearSuffix = String(currentYear).slice(-2);
      proc = {
        id: uid(),
        number: `PROC-${String(nextCounter).padStart(3, "0")}/${yearSuffix}`,
        title: dadosPedido.title,
        description: dadosPedido.description,
        category: dadosPedido.category,
        responsible: "",
        responsavelIds: [],
        priority: dadosPedido.priority,
        status: statuses[0]?.id || "aberto",
        dueDate: null,
        sectorId: dadosPedido.sectorId,
        archived: false,
        parentId: null,
        tipo: "padrao",
        classification: "padrao",
        checklistEnabled: false,
        checklistName: "Checklist",
        checklist: [],
        templateId: dadosPedido.modeloId,
        etapaAtualId: modeloDoPedido.etapas[0].id,
        createdAt: new Date().toISOString(),
        origemVK: dadosPedido.origem,
        events: [
          {
            seq: 1,
            kind: "evento",
            description: dadosPedido.primeiroAndamento,
            date: new Date().toISOString(),
            status: null,
            replyTo: null,
            attachments: [],
            authorName: "VK Industrial (automático)",
            sectorAtTime: dadosPedido.sectorId,
            edited: false,
            editHistory: [],
            assignedToId: null,
            causedPause: false,
            deadlineFrozen: false,
            deadlineNotified: false,
          },
        ],
      };
      // Garante que o modelo do tipo existe (instala só o que falta; nunca mexe em modelo editado).
      const modelosAtualizados = instalarModelosPadrao(data.processTemplates || [], [dadosPedido.modeloChave]);
      persist({ ...data, processTemplates: modelosAtualizados, processos: [proc, ...data.processos] });
    }
    if (proc.templateId === "modelo-padrao-viagem") {
      try { await enviarViagemAoCaixa(proc, pedido); } catch (err) { console.error("Processo criado, mas falhou ao avisar o Livro Caixa:", err); }
    }
    try {
      await responderOSComProcesso(pedido.id, {
        processoId: proc.id, numeroProcesso: proc.number, statusProcesso: proc.status,
        valorAprovado: null, fornecedorAprovado: null,
      }, pedido._col);
    } catch (err) {
      console.error("Processo criado, mas falhou ao avisar o VK Industrial:", err);
      throw new Error("Processo criado, mas não consegui avisar o VK Industrial — tente novamente em instantes.");
    }
    return proc;
  }

  // Cria o processo a partir de um pedido de ação estratégica, SÓ depois de o administrador confirmar. Protegido contra
  // duplicidade: se já existe processo com esse pedidoId, reaproveita (retry seguro se a resposta ao pedido falhou).
  async function criarProcessoDePedidoAcao(pedido) {
    let proc = (data.processos || []).find((p) => p.origemPlanejamento?.pedidoId === pedido.id);
    if (!proc) {
      let nextCounter, currentYear;
      try {
        ({ counter: nextCounter, year: currentYear } = await allocateProcessNumber((data.processos || []).map((x) => x.number)));
      } catch (err) {
        console.error("Erro ao reservar número pro processo do pedido de ação:", err);
        throw new Error("Não foi possível criar o processo — verifique sua internet e tente de novo.");
      }
      const yearSuffix = String(currentYear).slice(-2);
      const v = pedido.valores || {};
      const fmt = (n) => (n == null ? "—" : "R$ " + Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
      const detalhe = `${pedido.descricao || ""}\n\nPlanejado: ${fmt(v.planejado)} · Realizado: ${fmt(v.realizado)}${v.desvioPct != null ? ` · Desvio: ${v.desvioPct}%` : ""}\nPlano ${pedido.plano?.ano || ""}, versão comparada v${pedido.plano?.versaoComparada || "—"}.${pedido.observacao ? `\nPedido de: ${pedido.observacao}` : ""}`.trim();
      const prio = pedido.prioridade === "Baixa" ? "baixa" : pedido.prioridade === "Média" ? "media" : "alta";
      proc = {
        id: uid(),
        number: `PROC-${String(nextCounter).padStart(3, "0")}/${yearSuffix}`,
        title: `Planejamento: ${pedido.titulo || "ação estratégica"}`,
        description: detalhe,
        category: "Planejamento Estratégico",
        responsible: "",
        responsavelIds: [],
        priority: prio,
        status: statuses[0]?.id || "aberto",
        dueDate: null,
        sectorId: FINANCEIRO_SECTOR_ID,
        archived: false,
        parentId: null,
        tipo: "padrao",
        classification: "padrao",
        checklistEnabled: false,
        checklistName: "Checklist",
        checklist: [],
        createdAt: new Date().toISOString(),
        origemPlanejamento: { pedidoId: pedido.id, ano: pedido.plano?.ano || null, indicador: pedido.indicador || null, periodo: pedido.periodo || null, pedidoPor: pedido.criadoPor?.email || null },
        events: [
          {
            seq: 1,
            kind: "evento",
            description: `Processo aberto a partir de um pedido de ação do Planejamento Estratégico (Livro Caixa), confirmado por ${currentUser?.name || "administrador"}.\n\n${detalhe}`,
            date: new Date().toISOString(),
            status: null,
            replyTo: null,
            attachments: [],
            authorName: "Planejamento Estratégico (Livro Caixa)",
            sectorAtTime: FINANCEIRO_SECTOR_ID,
            edited: false,
            editHistory: [],
            assignedToId: null,
            causedPause: false,
            deadlineFrozen: false,
            deadlineNotified: false,
          },
        ],
      };
      persist({ ...data, processos: [proc, ...data.processos] });
    }
    try {
      await responderPedidoAcao(pedido.id, { status: "processo_criado", processoId: proc.id, processoNumero: proc.number, decididoPor: currentUser?.email || currentUser?.name || "" });
    } catch (err) {
      console.error("Processo criado, mas falhou ao responder o pedido de ação:", err);
      throw new Error("Processo criado, mas não consegui atualizar a situação do pedido — tente de novo em instantes (não vai duplicar o processo).");
    }
    return proc;
  }

  // Mantém o status do processo sincronizado de volta pro VK Industrial — movido pra perto da
  // declaração de osPendentesVK, antes de qualquer return antecipado (ver nota logo abaixo).

  async function createUnlockRequestProcess(usuarioAlvo, explicacao) {
    let nextCounter, currentYear;
    try {
      ({ counter: nextCounter, year: currentYear } = await allocateProcessNumber((data.processos || []).map((x) => x.number)));
    } catch (err) {
      console.error("Erro ao reservar número pro pedido de desbloqueio:", err);
      throw new Error("Não foi possível registrar o pedido — verifique sua internet e tente de novo.");
    }
    const yearSuffix = String(currentYear).slice(-2);
    const proc = {
      id: uid(),
      number: `PROC-${String(nextCounter).padStart(3, "0")}/${yearSuffix}`,
      title: `Solicitação de desbloqueio — ${usuarioAlvo.name}`,
      description: "",
      category: "",
      responsible: "",
      responsavelIds: [],
      priority: "alta",
      status: statuses[0]?.id || "aberto",
      dueDate: null,
      sectorId: ADMINISTRATIVO_SECTOR_ID,
      archived: false,
      parentId: null,
      tipo: "padrao",
      classification: "especial",
      checklistEnabled: false,
      checklistName: "Checklist",
      checklist: [],
      createdAt: new Date().toISOString(),
      unlockRequestForUserId: usuarioAlvo.id,
      events: [
        {
          seq: 1,
          kind: "evento",
          description: explicacao,
          date: new Date().toISOString(),
          status: null,
          replyTo: null,
          attachments: [],
          authorName: usuarioAlvo.name,
          sectorAtTime: ADMINISTRATIVO_SECTOR_ID,
          edited: false,
          editHistory: [],
          assignedToId: null,
          causedPause: false,
          deadlineFrozen: false,
          deadlineNotified: false,
        },
      ],
    };
    const next = { ...data, processos: [proc, ...data.processos] };
    persist(next);

    // Avisa só o(s) administrador(es) na hora — exceção à regra do resumo diário, já que isso é urgente.
    try {
      const adminEmails = getAdminEmails();
      if (adminEmails.length > 0) {
        const ids = adminEmails.map((e, i) => `adm${i}`);
        const mailto = buildMailto(
          ids,
          adminEmails.map((e, i) => ({ id: `adm${i}`, email: e })),
          `Solicitação de desbloqueio — ${usuarioAlvo.name}`,
          `Olá,\n\n${usuarioAlvo.name} solicitou a liberação do acesso ao sistema, explicando o motivo de ter ficado inativo.\n\n${usuarioAlvo.blockedReason ? `Motivo do bloqueio: ${usuarioAlvo.blockedReason}\n\n` : ""}Motivo informado por ${usuarioAlvo.name}:\n${explicacao}\n\nAcesse o processo ${proc.number} para avaliar e dar uma decisão final, aprovando ou negando o pedido. Se for aprovado, use o botão "Desbloquear" na tela de Usuários para liberar o acesso.\n\nEste e-mail foi enviado automaticamente pelo § Livro de Processos. Não responda esta mensagem — ela não é monitorada.\n\n§ Livro de Processos\nViergutz e Krueger Participações e Empreendimentos`
        );
        if (mailto) window.open(mailto, "_blank");
        logEmailQueued(`Solicitação de desbloqueio — ${usuarioAlvo.name}`, `${adminEmails.length} administrador(es)`);
      }
    } catch (e) {
      // silencioso
    }

    // Explica pra própria pessoa como funciona o trâmite a partir de agora.
    try {
      const emailAlvo = usuarioAlvo.email || (data.colaboradores.find((c) => c.name === usuarioAlvo.name) || {}).email;
      if (emailAlvo) {
        const mailtoAlvo = buildMailto(
          ["alvo"],
          [{ id: "alvo", email: emailAlvo }],
          `Sua solicitação de desbloqueio foi enviada — ${proc.number}`,
          `Olá, ${usuarioAlvo.name},\n\nSua solicitação foi registrada com sucesso, no processo ${proc.number}.\n\nComo funciona a partir de agora:\n\n1. Um processo foi aberto com a explicação que você deu, e a equipe já foi avisada por e-mail.\n2. Alguém vai avaliar sua situação e registrar andamentos ou decisões nesse processo, como em qualquer outro.\n3. Você pode acompanhar de duas formas: acessando o sistema com seu usuário e senha (você vai ver só este processo, em modo somente leitura, até a decisão final), e também por e-mail — você será avisado(a) automaticamente a cada novidade registrada nele.\n4. Uma decisão final será dada — ela pode aprovar ou negar o pedido. Se for aprovada, seu acesso é liberado e você recebe um e-mail avisando.\n\nEste e-mail foi enviado automaticamente pelo § Livro de Processos. Não responda esta mensagem — ela não é monitorada.\n\n§ Livro de Processos\nViergutz e Krueger Participações e Empreendimentos`
        );
        if (mailtoAlvo) window.open(mailtoAlvo, "_blank");
        logEmailQueued(`Sua solicitação de desbloqueio foi enviada — ${proc.number}`, emailAlvo);
      }
    } catch (e) {
      // silencioso
    }

    return proc;
  }

  function submitFollowUpReply(processoId, autorNome, texto, attachments) {
    const proc = (data.processos || []).find((p) => p.id === processoId);
    if (!proc || (!texto.trim() && !(attachments && attachments.length))) return;
    const seq = proc.events.length + 1;
    const novoEvento = {
      seq,
      kind: "evento",
      description: texto.trim(),
      date: new Date().toISOString(),
      status: null,
      replyTo: null,
      attachments: attachments || [],
      authorName: autorNome,
      sectorAtTime: proc.sectorId || null,
      edited: false,
      editHistory: [],
      assignedToId: null,
      causedPause: false,
      deadlineFrozen: false,
      deadlineNotified: false,
    };
    const novosProcessos = data.processos.map((p) => (p.id === processoId ? { ...p, events: [...p.events, novoEvento] } : p));
    persist({ ...data, processos: novosProcessos });
  }

  async function createDeviceRequestProcess(usuarioAlvo, deviceToken, explicacao) {
    let nextCounter, currentYear;
    try {
      ({ counter: nextCounter, year: currentYear } = await allocateProcessNumber((data.processos || []).map((x) => x.number)));
    } catch (err) {
      console.error("Erro ao reservar número pro pedido de novo aparelho:", err);
      throw new Error("Não foi possível registrar o pedido — verifique sua internet e tente de novo.");
    }
    const yearSuffix = String(currentYear).slice(-2);
    const proc = {
      id: uid(),
      number: `PROC-${String(nextCounter).padStart(3, "0")}/${yearSuffix}`,
      title: `Solicitação de acesso em novo aparelho — ${usuarioAlvo.name}`,
      description: "",
      category: "",
      responsible: "",
      responsavelIds: [],
      priority: "alta",
      status: statuses[0]?.id || "aberto",
      dueDate: null,
      sectorId: ADMINISTRATIVO_SECTOR_ID,
      archived: false,
      parentId: null,
      tipo: "padrao",
      classification: "especial",
      checklistEnabled: false,
      checklistName: "Checklist",
      checklist: [],
      createdAt: new Date().toISOString(),
      deviceRequestForUserId: usuarioAlvo.id,
      deviceRequestToken: deviceToken,
      events: [
        {
          seq: 1,
          kind: "evento",
          description: explicacao,
          date: new Date().toISOString(),
          status: null,
          replyTo: null,
          attachments: [],
          authorName: usuarioAlvo.name,
          sectorAtTime: ADMINISTRATIVO_SECTOR_ID,
          edited: false,
          editHistory: [],
          assignedToId: null,
          causedPause: false,
          deadlineFrozen: false,
          deadlineNotified: false,
        },
      ],
    };
    const next = { ...data, processos: [proc, ...data.processos] };
    persist(next);

    try {
      const adminEmails = getAdminEmails();
      if (adminEmails.length > 0) {
        const ids = adminEmails.map((e, i) => `adm${i}`);
        const mailto = buildMailto(
          ids,
          adminEmails.map((e, i) => ({ id: `adm${i}`, email: e })),
          `Solicitação de acesso em novo aparelho — ${usuarioAlvo.name}`,
          `Olá,\n\n${usuarioAlvo.name} tentou acessar o sistema de um aparelho não reconhecido, e explicou o motivo.\n\nMotivo informado:\n${explicacao}\n\nAcesse o processo ${proc.number} para avaliar e dar uma decisão final, aprovando ou negando este novo aparelho. Se aprovado, o acesso no aparelho antigo é travado e liberado no novo.\n\nEste e-mail foi enviado automaticamente pelo § Livro de Processos. Não responda esta mensagem — ela não é monitorada.\n\n§ Livro de Processos\nViergutz e Krueger Participações e Empreendimentos`
        );
        if (mailto) window.open(mailto, "_blank");
        logEmailQueued(`Solicitação de acesso em novo aparelho — ${usuarioAlvo.name}`, `${adminEmails.length} administrador(es)`);
      }
    } catch (e) {
      // silencioso
    }

    try {
      const emailAlvo = usuarioAlvo.email || (data.colaboradores.find((c) => c.name === usuarioAlvo.name) || {}).email;
      if (emailAlvo) {
        const mailtoAlvo = buildMailto(
          ["alvo"],
          [{ id: "alvo", email: emailAlvo }],
          `Sua solicitação de novo aparelho foi enviada — ${proc.number}`,
          `Olá, ${usuarioAlvo.name},\n\nSua solicitação para acessar de um novo aparelho foi registrada, no processo ${proc.number}.\n\nA equipe já foi avisada e vai avaliar. Uma decisão final será dada — ela pode aprovar ou negar o pedido. Se for aprovada, o aparelho antigo é travado e este novo passa a funcionar.\n\nEste e-mail foi enviado automaticamente pelo § Livro de Processos. Não responda esta mensagem — ela não é monitorada.\n\n§ Livro de Processos\nViergutz e Krueger Participações e Empreendimentos`
        );
        if (mailtoAlvo) window.open(mailtoAlvo, "_blank");
        logEmailQueued(`Sua solicitação de novo aparelho foi enviada — ${proc.number}`, emailAlvo);
      }
    } catch (e) {
      // silencioso
    }

    return proc;
  }

  async function createProcess() {
    if (!form.title.trim() || creatingProcess) return;
    setCreatingProcess(true);
    try {
      const { counter: nextCounter, year: currentYear } = await allocateProcessNumber((data.processos || []).map((x) => x.number));
      const yearSuffix = String(currentYear).slice(-2);
      // Fase C, parte 2 — se um modelo foi escolhido, o processo já nasce na
      // primeira etapa dele. Processo sem modelo escolhido (a grande maioria,
      // por padrão) continua idêntico a antes — templateId fica null.
      const templateEscolhido = form.templateId ? (data.processTemplates || []).find((t) => t.id === form.templateId) : null;
      const proc = {
        id: uid(),
        number: `PROC-${String(nextCounter).padStart(3, "0")}/${yearSuffix}`,
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category.trim(),
        responsible: form.responsible.trim(),
        responsavelIds: [],
        priority: form.priority,
        status: statuses[0]?.id || "aberto",
        dueDate: form.dueDate || null,
        sectorId: null,
        archived: false,
        parentId: null,
        tipo: form.tipo === "demanda_rapida" ? "demanda_rapida" : "padrao",
        classification: "pessoal",
        checklistEnabled: form.tipo === "demanda_rapida",
        checklistName: "Checklist",
        checklist: [],
        templateId: templateEscolhido ? templateEscolhido.id : null,
        etapaAtualId: templateEscolhido && templateEscolhido.etapas.length ? templateEscolhido.etapas[0].id : null,
        createdAt: new Date().toISOString(),
        events: [],
      };
      const next = { ...data, processos: [proc, ...data.processos] };
      persist(next);
      setForm(emptyForm);
      setShowNewModal(false);
      setSelectedId(proc.id);
      // Item pedido pelo usuário: processo pessoal recém-criado leva direto
      // pra aba "Processos Pessoais" — antes sempre ia pra aba "Processos"
      // normal, onde ele nunca ia aparecer (dava a impressão de ter sumido).
      setView(proc.classification === "pessoal" ? "pessoais" : "lista");
      if (isMobile) setSidebarOpen(false);
    } catch (err) {
      // Item pedido pelo usuário: antes, se algo desse errado aqui (ex: falha
      // de rede na hora de reservar o número do processo), o erro ficava
      // silencioso — o processo simplesmente não era criado e ninguém era
      // avisado. Agora sempre aparece um aviso claro.
      console.error("Erro ao criar processo:", err);
      window.alert(
        "Não foi possível criar o processo — provavelmente por uma falha de conexão. Nada foi salvo; verifique sua internet e tente de novo."
      );
    } finally {
      setCreatingProcess(false);
    }
  }

  // Ferramenta de manutenção (só admin): renumera TODOS os processos existentes
  // em sequência exata, ano a ano, na ordem em que foram criados — corrigindo
  // duplicidades que ficaram de quando o contador voltava pra 1 por engano.
  // Depois, ajusta o contador em config/appMeta pra continuar do número certo.
  function previewFixProcessNumbering() {
    const byYear = {};
    (data.processos || []).forEach((p) => {
      const m = /^PROC-(\d+)\/(\d{2})$/.exec(p.number || "");
      const yy = m ? m[2] : String(new Date(p.createdAt || Date.now()).getFullYear()).slice(-2);
      byYear[yy] = byYear[yy] || [];
      byYear[yy].push(p);
    });
    let changedCount = 0;
    const renumbered = {};
    Object.keys(byYear).forEach((yy) => {
      const group = [...byYear[yy]].sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
      group.forEach((p, idx) => {
        const correctNumber = `PROC-${String(idx + 1).padStart(3, "0")}/${yy}`;
        if (p.number !== correctNumber) changedCount++;
        renumbered[p.id] = correctNumber;
      });
    });
    return { changedCount, renumbered, byYear };
  }

  function fixProcessNumbering() {
    const { changedCount, renumbered, byYear } = previewFixProcessNumbering();
    if (changedCount === 0) {
      window.alert("A numeração já está correta — nenhum processo precisou ser renumerado.");
      return;
    }
    const ok = window.confirm(
      `${changedCount} processo(s) vão ser renumerados pra ficar numa sequência exata (por ano, na ordem de criação). Os números antigos vão aparecer nos e-mails já enviados, mas o processo em si passa a usar o número novo. Continuar?`
    );
    if (!ok) return;
    const newProcessos = data.processos.map((p) => (renumbered[p.id] && renumbered[p.id] !== p.number ? { ...p, number: renumbered[p.id] } : p));
    const currentYear = new Date().getFullYear();
    const currentYearSuffix = String(currentYear).slice(-2);
    const countThisYear = (byYear[currentYearSuffix] || []).length;
    const next = { ...data, processos: newProcessos, counter: countThisYear, counterYear: currentYear };
    persist(next);
    definirContadorDeProcessos(countThisYear, currentYear).catch(() => {});
    window.alert(`Pronto — ${changedCount} processo(s) renumerados. O próximo processo criado será PROC-${String(countThisYear + 1).padStart(3, "0")}/${currentYearSuffix}.`);
  }

  function selectProcess(id, eventSeq) {
    setPrevContext({ view, setorViewId });
    setSelectedId(id);
    setHighlightEventSeq(eventSeq || null);
    resetComposer();
    const draft = loadDraft(id, null);
    if (draft) {
      setNewEventText(draft);
      setComposerVersion((v) => v + 1);
    }
    if (isMobile) setSidebarOpen(false);
    if (currentUser) {
      const nowIso = new Date().toISOString();
      const prevMap = data.lastSeenByUser || {};
      const userMap = { ...(prevMap[currentUser.id] || {}), [id]: nowIso };
      const patch = { lastSeenByUser: { ...prevMap, [currentUser.id]: userMap } };
      if (currentSessionId) {
        const proc = processos.find((p) => p.id === id);
        if (proc) {
          patch.accessLog = (data.accessLog || []).map((s) => {
            if (s.id !== currentSessionId) return s;
            const others = (s.viewedProcessos || []).filter((v) => v.id !== id);
            const newList = [...others, { id, number: proc.number, title: proc.title, viewedAt: nowIso }].slice(-50);
            return { ...s, viewedProcessos: newList, lastActiveAt: nowIso };
          });
        }
      }
      persist({ ...data, ...patch });
    }
  }

  function backToBoard() {
    setSelectedId(null);
    setView(prevContext.view);
    setSetorViewId(prevContext.setorViewId);
    resetComposer();
  }

  // Item 25 — histórico de alterações por campo. Fica centralizado aqui (em
  // vez de em cada função que chama updateProcess/updateProcessAndData) pra
  // cobrir automaticamente qualquer alteração desses campos, sem precisar
  // duplicar a lógica em cada um dos ~40 pontos de chamada existentes. Só
  // rastreia os campos realmente relevantes pra auditoria — não o array de
  // `events` (que já tem sua própria timeline) nem campos de controle interno.
  const CAMPOS_COM_HISTORICO = [
    "title",
    "sectorId",
    "status",
    "dueDate",
    "classification",
    "responsavelIds",
    "responsible",
    "assuntoId",
    "dependeDeProcessoId",
  ];
  function construirHistoricoAlteracoes(procAtual, patch) {
    if (!currentUser) return null;
    const entradas = [];
    CAMPOS_COM_HISTORICO.forEach((campo) => {
      if (!Object.prototype.hasOwnProperty.call(patch, campo)) return;
      const antes = procAtual[campo] !== undefined ? procAtual[campo] : null;
      const depois = patch[campo] !== undefined ? patch[campo] : null;
      if (JSON.stringify(antes) === JSON.stringify(depois)) return;
      entradas.push({
        campo,
        valorAnterior: antes,
        valorNovo: depois,
        userId: currentUser.id,
        userName: currentUser.name,
        timestamp: new Date().toISOString(),
      });
    });
    if (entradas.length === 0) return null;
    // Título é digitado letra por letra: junta as edições seguidas do mesmo usuário (até 2 min entre uma e outra)
    // numa linha só, que guarda o título de ANTES de começar a digitar e o de agora.
    const historico = [...(procAtual.changeHistory || [])];
    const restantes = [];
    entradas.forEach((ent) => {
      const ultima = historico[historico.length - 1];
      if (
        ent.campo === "title" && ultima && ultima.campo === "title" && ultima.userId === ent.userId &&
        new Date(ent.timestamp) - new Date(ultima.timestamp) < 120000
      ) {
        if (JSON.stringify(ultima.valorAnterior) === JSON.stringify(ent.valorNovo)) historico.pop(); // voltou ao original
        else historico[historico.length - 1] = { ...ultima, valorNovo: ent.valorNovo, timestamp: ent.timestamp };
      } else {
        restantes.push(ent);
      }
    });
    return [...historico, ...restantes].slice(-200); // limite pra não crescer sem fim
  }

  function updateProcessAndData(id, processPatch, dataPatch) {
    const procAtual = processos.find((p) => p.id === id);
    const novoHistorico = procAtual ? construirHistoricoAlteracoes(procAtual, processPatch) : null;
    const processPatchComHistorico = novoHistorico ? { ...processPatch, changeHistory: novoHistorico } : processPatch;
    const next = {
      ...data,
      ...(dataPatch || {}),
      processos: processos.map((p) =>
        p.id === id ? { ...p, ...processPatchComHistorico, updatedAt: processPatchComHistorico.updatedAt || new Date().toISOString() } : p
      ),
    };
    persist(next);
  }

  function updateProcess(id, patch) {
    updateProcessAndData(id, patch, null);
  }

  function logAutoEvent(proc, description) {
    const seq = proc.events.length + 1;
    return {
      seq,
      kind: "evento",
      auto: true,
      description,
      date: new Date().toISOString(),
      status: null,
      replyTo: null,
      attachments: [],
      sectorAtTime: proc.sectorId || null,
    };
  }

  function changeProcessStatus(id, newStatusId) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    if (proc.status === newStatusId) return;
    // Fase C, parte 2 — processo com modelo de etapas não pode ser marcado
    // concluído enquanto a etapa atual não for a última do modelo. Isso só
    // vale pra quem tem templateId; processos sem modelo continuam exatamente
    // como sempre funcionaram.
    if (newStatusId === "concluido" && proc.templateId) {
      const template = (data.processTemplates || []).find((t) => t.id === proc.templateId);
      if (template && template.etapas.length) {
        const ultimaEtapa = template.etapas[template.etapas.length - 1];
        if (proc.etapaAtualId !== ultimaEtapa.id) {
          const etapaAtual = template.etapas.find((e) => e.id === proc.etapaAtualId);
          window.alert(
            `Este processo segue o modelo "${template.nome}" e ainda não chegou na última etapa.\n` +
              `Etapa atual: ${etapaAtual ? etapaAtual.nome : "(não definida)"}.\n` +
              `Avance as etapas restantes antes de concluir.`
          );
          return;
        }
      }
    }
    const oldMeta = statusMeta(proc.status, statuses);
    const newMeta = statusMeta(newStatusId, statuses);
    const autoEvent = logAutoEvent(proc, `Status alterado de "${oldMeta.label}" para "${newMeta.label}".`);
    const patch = { status: newStatusId, events: [...proc.events, autoEvent] };
    if (newStatusId !== "concluido" && proc.concludedAt) patch.concludedAt = null;
    updateProcess(id, patch);
  }

  // Fase C, parte 2 — avançar/devolver etapa de um processo com modelo.
  // Cada avanço/devolução vira um andamento automático (igual a qualquer
  // outra mudança de status) — então o histórico nunca é apagado nem
  // sobrescrito, só mais um evento é acrescentado.
  function avancarEtapa(id) {
    const proc = processos.find((p) => p.id === id);
    if (!proc || !proc.templateId) return;
    const template = (data.processTemplates || []).find((t) => t.id === proc.templateId);
    if (!template || !template.etapas.length) return;
    const idxAtual = template.etapas.findIndex((e) => e.id === proc.etapaAtualId);
    if (idxAtual === -1 || idxAtual >= template.etapas.length - 1) {
      window.alert("Este processo já está na última etapa do modelo. Pra fechar, mude o status para \"Concluído\".");
      return;
    }
    const etapaAtual = template.etapas[idxAtual];
    const proximaEtapa = template.etapas[idxAtual + 1];
    const autoEvent = logAutoEvent(proc, `Etapa "${etapaAtual.nome}" concluída — avançou para "${proximaEtapa.nome}".`);
    updateProcess(id, { etapaAtualId: proximaEtapa.id, events: [...proc.events, autoEvent] });
  }

  function devolverEtapa(id) {
    const proc = processos.find((p) => p.id === id);
    if (!proc || !proc.templateId) return;
    const template = (data.processTemplates || []).find((t) => t.id === proc.templateId);
    if (!template || !template.etapas.length) return;
    const idxAtual = template.etapas.findIndex((e) => e.id === proc.etapaAtualId);
    if (idxAtual <= 0) {
      window.alert("Este processo já está na primeira etapa do modelo.");
      return;
    }
    const justificativa = window.prompt(
      `Por que o processo está voltando da etapa "${template.etapas[idxAtual].nome}" para "${template.etapas[idxAtual - 1].nome}"? (obrigatório)`,
      ""
    );
    if (justificativa === null) return; // cancelou
    if (!justificativa.trim()) {
      window.alert("É preciso informar uma justificativa pra devolver a etapa.");
      return;
    }
    const etapaAtual = template.etapas[idxAtual];
    const etapaAnterior = template.etapas[idxAtual - 1];
    const autoEvent = logAutoEvent(
      proc,
      `Etapa devolvida de "${etapaAtual.nome}" para "${etapaAnterior.nome}". Justificativa: ${justificativa.trim()}`
    );
    updateProcess(id, { etapaAtualId: etapaAnterior.id, events: [...proc.events, autoEvent] });
  }

  // Item 13 — registra (ou limpa) o motivo de atraso de um andamento
  // específico. Guarda no próprio evento (que já tem o `deadline`), não cria
  // coleção nova. Não altera status, prazo nem qualquer outra coisa do
  // processo — é só um registro informativo pra relatórios futuros.
  function registrarCausaAtraso(processId, seq, causaId, causaOutroTexto) {
    const proc = processos.find((p) => p.id === processId);
    if (!proc) return;
    const novosEvents = proc.events.map((e) =>
      e.seq === seq
        ? { ...e, atrasoCausaId: causaId || null, atrasoCausaOutro: causaId === "outros" ? (causaOutroTexto || "").trim() || null : null }
        : e
    );
    updateProcess(processId, { events: novosEvents });
  }

  // Item 12 — CRUD da matriz de riscos operacionais. Mesmo padrão de
  // salvarProcessTemplate: lista inteira guardada em config/appMeta.
  function salvarRisco(risco) {
    const atuais = data.riscos || [];
    const existe = atuais.some((r) => r.id === risco.id);
    const novos = existe ? atuais.map((r) => (r.id === risco.id ? risco : r)) : [...atuais, risco];
    persist({ ...data, riscos: novos });
  }
  function excluirRisco(id) {
    persist({ ...data, riscos: (data.riscos || []).filter((r) => r.id !== id) });
  }

  // Fase C, parte 2 — CRUD de modelos de processo (só admin usa a tela, mas a
  // função em si não impõe isso — a restrição de UI fica no botão/tela).
  function salvarProcessTemplate(template) {
    const atuais = data.processTemplates || [];
    const existe = atuais.some((t) => t.id === template.id);
    const novos = existe ? atuais.map((t) => (t.id === template.id ? template : t)) : [...atuais, template];
    persist({ ...data, processTemplates: novos });
  }

  function excluirProcessTemplate(id) {
    const emUso = processos.some((p) => p.templateId === id && !p.archived && p.status !== "concluido" && p.status !== "cancelado");
    if (emUso) {
      window.alert("Este modelo não pode ser excluído porque existe pelo menos um processo ativo usando ele. Finalize ou mude o modelo desses processos primeiro.");
      return;
    }
    persist({ ...data, processTemplates: (data.processTemplates || []).filter((t) => t.id !== id) });
  }

  function changeProcessDueDate(id, newDate) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    if ((proc.dueDate || "") === (newDate || "")) return;
    const autoEvent = logAutoEvent(
      proc,
      newDate ? `Prazo do processo alterado para ${fmtDate(newDate)}.` : "Prazo do processo removido."
    );
    updateProcess(id, { dueDate: newDate || null, events: [...proc.events, autoEvent] });
  }

  function changeProcessClassification(id, classification) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    if (classification !== "pessoal" && proc.sectorId !== ADMINISTRATIVO_SECTOR_ID) {
      window.alert("A classificação só pode ser alterada quando o processo está no setor Administrativo.");
      return;
    }
    if (proc.classification === classification) return;
    const label = classification === "especial" ? "Especial" : classification === "pessoal" ? "Pessoal" : "Simples";
    const autoEvent = logAutoEvent(proc, `Classificação do processo alterada para "${label}".`);
    const patch = { classification, events: [...proc.events, autoEvent] };
    // Item 29: processo pessoal não tramita entre setores — some do quadro de setores.
    if (classification === "pessoal") patch.sectorId = null;
    updateProcess(id, patch);
  }

  function anularDecisao(id, seq) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    if (proc.sectorId !== ADMINISTRATIVO_SECTOR_ID && proc.classification !== "pessoal") {
      window.alert("Decisões só podem ser anuladas quando o processo está no setor Administrativo.");
      return;
    }
    const target = proc.events.find((e) => e.seq === seq);
    if (!target || target.anulada) return;
    const updatedEvents = proc.events.map((e) => (e.seq === seq ? { ...e, anulada: true } : e));

    const revertsConclusion = target.decisionType === "final" && proc.status === "concluido" && proc.concludedAt && !proc.archived;
    const revertsPause = target.causedPause && !!proc.pausedAt;
    const autoEvent = logAutoEvent(
      proc,
      `A decisão do andamento nº ${displayNumberFor(proc.events, seq)} (${target.decisionType === "final" ? "decisão final" : "decisão intermediária"}) foi anulada.` +
        (revertsConclusion ? " Como essa era a decisão final que tinha concluído o processo, ele volta a tramitar normalmente." : "") +
        (revertsPause
          ? " Como essa era a decisão que tinha parado o processo, ele volta a tramitar. Os prazos que estavam em andamento ainda precisam ser atualizados."
          : "")
    );

    const patch = { events: [...updatedEvents, autoEvent] };
    if (revertsConclusion) {
      const firstStatus = statuses.find((s) => !FIXED_FLOW_STATUS_IDS.includes(s.id) && s.id !== "concluido") || statuses[0];
      patch.status = firstStatus.id;
      patch.concludedAt = null;
    }
    if (revertsPause) {
      const firstStatus = statuses.find((s) => !FIXED_FLOW_STATUS_IDS.includes(s.id)) || statuses[0];
      patch.status = firstStatus.id;
      patch.pausedAt = null;
      // os eventos com deadlineFrozen continuam assim de propósito — precisam de novo prazo manualmente.
    }
    updateProcess(id, patch);
  }

  function aprovarRejeitarResposta(id, seq, decisao) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    if (proc.pausedAt) {
      window.alert("Este processo está parado. Só é possível dar uma nova decisão (intermediária ou final) para retomá-lo.");
      return;
    }
    const target = proc.events.find((e) => e.seq === seq);
    if (!target || target.orcamentoType !== "opcao" || target.aprovacao) return;
    const isOs = target.flowType === "os";
    const rotulo = isOs ? "Ordem de Serviço" : "Orçamento";
    const numero = target.globalNumero || "";
    const item = target.itemNumero ?? "?";
    const updatedEvents = proc.events.map((e) => (e.seq === seq ? { ...e, aprovacao: decisao } : e));
    let seqCounter = updatedEvents.length;
    const autoEvents = [];
    seqCounter += 1;
    autoEvents.push({
      seq: seqCounter,
      kind: "evento",
      auto: true,
      description:
        decisao === "aprovado"
          ? `${rotulo} ${numero} Item ${item} foi aprovado.`
          : `${rotulo} ${numero} Item ${item} foi rejeitado.`,
      date: new Date().toISOString(),
      status: null,
      replyTo: seq,
      attachments: [],
      sectorAtTime: proc.sectorId || null,
    });
    if (decisao === "aprovado") {
      seqCounter += 1;
      autoEvents.push({
        seq: seqCounter,
        kind: "evento",
        auto: true,
        description: isOs
          ? `Com aprovação da ${rotulo} ${numero} - Item ${item}, o serviço será executado.`
          : `Com aprovação do orçamento ${numero} - Item ${item}, precisa realizar a emissão do número de ordem de compra.`,
        date: new Date().toISOString(),
        status: "aguarda",
        replyTo: seq,
        attachments: [],
        sectorAtTime: proc.sectorId || null,
      });
    }
    updateProcess(id, { events: [...updatedEvents, ...autoEvents] });
  }

  function responderEncaminhamento(id, seq, itemId, respostaText) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    if (proc.pausedAt) {
      window.alert("Este processo está parado. Só é possível dar uma nova decisão (intermediária ou final) para retomá-lo.");
      return;
    }
    const target = proc.events.find((e) => e.seq === seq);
    if (!target || !Array.isArray(target.encaminhamentos)) return;
    const item = target.encaminhamentos.find((it) => it.id === itemId);
    if (!item || item.done) return;
    const updatedEvents = proc.events.map((e) =>
      e.seq === seq
        ? {
            ...e,
            encaminhamentos: e.encaminhamentos.map((it) =>
              it.id === itemId ? { ...it, done: true, respostaText: respostaText || null, respostaDate: new Date().toISOString() } : it
            ),
          }
        : e
    );
    const autoEvent = {
      seq: proc.events.length + 1,
      kind: "evento",
      auto: true,
      description: `Item ${item.seq} da decisão intermediária do andamento nº ${displayNumberFor(proc.events, seq)} foi cumprido.`,
      date: new Date().toISOString(),
      status: null,
      replyTo: seq,
      attachments: [],
      sectorAtTime: proc.sectorId || null,
    };
    updateProcess(id, { events: [...updatedEvents, autoEvent] });
  }

  function deleteProcess(id) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    const next = { ...data, processos: processos.map((p) => (p.id === id ? { ...p, deletedAt: new Date().toISOString() } : p)) };
    persist(next);
    if (selectedId === id) setSelectedId(null);
  }

  function restoreProcess(id) {
    persist({ ...data, processos: processos.map((p) => (p.id === id ? { ...p, deletedAt: null } : p)) });
  }

  function permanentlyDeleteProcess(id) {
    persist({ ...data, processos: processos.filter((p) => p.id !== id) });
  }

  function transferSector(id, toSectorId) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    const fromSectorId = proc.sectorId || null;
    const normalizedTo = toSectorId || null;
    if (fromSectorId === normalizedTo) return;
    const seq = proc.events.length + 1;
    const event = {
      seq,
      kind: "transferencia",
      fromSector: fromSectorId,
      toSector: normalizedTo,
      sectorAtTime: fromSectorId,
      description: `Transferido de "${sectorLabel(fromSectorId, setores)}" para "${sectorLabel(normalizedTo, setores)}"`,
      date: new Date().toISOString(),
      status: "realizado",
      replyTo: null,
      attachments: [],
    };
    updateProcess(id, { sectorId: normalizedTo, events: [...proc.events, event] });
  }

  function addEvent(id) {
    const text = newEventText;
    const textIsEmpty = !text || !text.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, "").trim();
    const isOpcaoFlowEarly = newEventType === "orcamento_opcao" || newEventType === "os_opcao";
    const hasOptionData = newOptionLoja.trim() || newOptionPreco || newOptionLink.trim();
    const isAguardaDecisao = newEventType === "aguarda_intermediaria" || newEventType === "aguarda_final";
    // Item pedido pelo usuário: "remeter para outro processo" não cria o
    // andamento direto — primeiro abre a telinha pra escolher qual processo
    // vai receber essa demanda.
    if (newEventType === "remessa") {
      if (textIsEmpty) return;
      setRemessaPrompt({ processId: id, texto: text });
      return;
    }
    if (newEventType === "orcamento_lista") {
      const proc = processos.find((p) => p.id === id);
      if (!proc) return;
      if (proc.pausedAt) {
        window.alert("Este processo está parado. Só é possível dar uma nova decisão (intermediária ou final) para retomá-lo.");
        return;
      }
      // Pedido de orçamento: fluxo isolado, próprio, que grava primeiro na
      // coleção compartilhada com o Livro Caixa e só cria o andamento aqui
      // DEPOIS que essa gravação for confirmada — assim nunca fica um
      // andamento "órfão" sem o pedido correspondente do outro lado.
      // Item pedido pelo usuário: o pedido inicial é só descritivo — sem
      // lista de itens/valores (isso entra depois, na etapa de pesquisa de
      // preço). Exige só o texto explicando o que precisa.
      const textoLivre = newEventText;
      if (!textoLivre || !textoLivre.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, "").trim()) return;
      const seqLista = proc.events.length + 1;
      const replyToLista = replyingTo;
      const assignedToLista = newEventAssignedTo;
      const attachmentsLista = pendingAttachments;
      const driveLinkLista = newEventDriveLink.trim() || null;
      createOrcamentoRequest({
        processoId: id,
        processoTitulo: proc.title,
        itens: [],
        valorTotal: 0,
        solicitadoPor: currentUser ? currentUser.name : null,
        // Item pedido pelo usuário: a explicação do pedido (texto do andamento
        // e/ou link do Drive) precisa ir junto pro Livro Caixa, pra quem for
        // decidir lá entender o contexto sem precisar voltar aqui.
        descricaoPedido: htmlToPlainText(textoLivre) || null,
        driveLink: driveLinkLista,
      })
        .then((docId) => {
          const eventoLista = {
            seq: seqLista,
            kind: "orcamento",
            orcamentoType: "pedido_lista",
            itens: [],
            valorTotal: 0,
            orcamentoDocId: docId,
            driveLink: driveLinkLista,
            description: textoLivre,
            date: new Date().toISOString(),
            status: "aguarda",
            replyTo: replyToLista,
            attachments: attachmentsLista,
            deadline: null,
            deadlineNotified: false,
            sectorAtTime: proc.sectorId || null,
            authorName: currentUser ? currentUser.name : null,
            assignedToId: assignedToLista || null,
            causedPause: false,
            encaminhamentos: [],
          };
          const procAtual = data.processos.find((p) => p.id === id);
          if (!procAtual) return;
          let eventosNovos = [...procAtual.events, eventoLista];
          let sectorIdNovo = procAtual.sectorId;
          // Item pedido pelo usuário: pedido de orçamento também transfere o processo
          // pro setor Financeiro automaticamente, igual já acontecia no pedido de item único.
          const financeiroLista = setores.find((s) => s.id === FINANCEIRO_SECTOR_ID);
          if (financeiroLista && procAtual.sectorId !== financeiroLista.id) {
            const transferEventLista = {
              seq: eventosNovos.length + 1,
              kind: "transferencia",
              fromSector: procAtual.sectorId || null,
              toSector: financeiroLista.id,
              sectorAtTime: procAtual.sectorId || null,
              description: `Transferido de "${sectorLabel(procAtual.sectorId, setores)}" para "${financeiroLista.name}" para aprovação do pedido de orçamento (andamento nº ${displayNumberFor(eventosNovos, seqLista)}).`,
              date: new Date().toISOString(),
              status: "realizado",
              replyTo: seqLista,
              attachments: [],
            };
            eventosNovos = [...eventosNovos, transferEventLista];
            sectorIdNovo = financeiroLista.id;
          }
          const newProcessos = data.processos.map((p) => (p.id === id ? { ...p, events: eventosNovos, sectorId: sectorIdNovo } : p));
          persist({ ...data, processos: newProcessos });
        })
        .catch(() => {
          window.alert("Não foi possível enviar o pedido de orçamento pro Livro Caixa agora. Tenta de novo em alguns segundos.");
        });
      resetComposer();
      return;
    }
    if (textIsEmpty && !(isOpcaoFlowEarly && hasOptionData) && !isAguardaDecisao) return;
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    // Item pedido pelo usuário: demandar algo pra alguém exige um prazo — sem
    // data, o pedido nunca aparece como atrasado nem chama atenção de verdade
    // na tela de Demandas, e acaba esquecido.
    if (newEventAssignedTo && !newEventDeadline) {
      window.alert("Pra demandar algo pra alguém, é preciso definir um prazo primeiro — preencha o campo \"Prazo deste andamento\" acima.");
      return;
    }
    // Item pedido pelo usuário: decisões pessoais (Decisão da Elia / do Jean /
    // dos dois) seguem exatamente a mesma regra de uma decisão intermediária
    // comum — inclusive a obrigatoriedade de encaminhamentos.
    const isDecisaoPessoal = newEventType === "decisao_elia" || newEventType === "decisao_jean" || newEventType === "decisao_ambos";
    const isIntermediariaOuPessoal = newEventType === "intermediaria" || isDecisaoPessoal;
    const isDecision = isIntermediariaOuPessoal || newEventType === "final";
    // Item pedido pelo usuário: toda decisão intermediária precisa vir com pelo
    // menos um encaminhamento — é a partir deles que o cumprimento da decisão
    // vai sendo medido automaticamente (% de encaminhamentos concluídos).
    if (isIntermediariaOuPessoal && newEncaminhamentos.filter((it) => it.text && it.text.trim()).length === 0) {
      window.alert("Toda decisão intermediária precisa de pelo menos um encaminhamento — adicione abaixo antes de registrar.");
      return;
    }
    if (isDecision && proc.sectorId !== ADMINISTRATIVO_SECTOR_ID && proc.classification !== "pessoal" && !proc.aguardaDecisao) {
      window.alert(
        "Decisões só podem ser dadas quando o processo está no setor Administrativo, ou quando alguém já pediu uma decisão (\"Aguarda decisão\")."
      );
      return;
    }
    if (proc.pausedAt && !isDecision) {
      window.alert("Este processo está parado. Só é possível dar uma nova decisão (intermediária ou final) para retomá-lo.");
      return;
    }
    const isVotacao = newEventType === "votacao";
    if (isVotacao && newEventVotantesIds.length === 0) {
      window.alert("Escolha ao menos um colaborador para votar.");
      return;
    }
    const seq = proc.events.length + 1;
    const isPedidoOrcamento = newEventType === "orcamento_pedido";
    const isOpcaoOrcamento = newEventType === "orcamento_opcao";
    const isPedidoOs = newEventType === "os_pedido";
    const isOpcaoOs = newEventType === "os_opcao";
    const isPedido = isPedidoOrcamento || isPedidoOs;
    const isOpcao = isOpcaoOrcamento || isOpcaoOs;
    const isOrcamentoFlow = isPedido || isOpcao;
    const flowType = isPedidoOrcamento || isOpcaoOrcamento ? "orcamento" : isPedidoOs || isOpcaoOs ? "os" : null;
    const aguardaTipo = newEventType === "aguarda_final" ? "final" : "intermediaria";

    // Para uma resposta (opção), acha o pedido de origem (pela resposta apontar para ele) e calcula o número do item.
    let parentPedido = null;
    let itemNumero = null;
    if (isOpcao && replyingTo) {
      parentPedido = proc.events.find((e) => e.seq === replyingTo && e.orcamentoType === "pedido");
      if (parentPedido) {
        const existingItems = proc.events.filter((e) => e.orcamentoType === "opcao" && e.replyTo === parentPedido.seq);
        itemNumero = existingItems.length + 1;
      }
    }

    const event = {
      seq,
      kind: isAguardaDecisao ? "aguarda_decisao" : isDecision ? "decisao" : isOrcamentoFlow ? "orcamento" : "evento",
      decisionType: isAguardaDecisao ? aguardaTipo : isDecision ? (newEventType === "final" ? "final" : "intermediaria") : null,
      orcamentoType: isPedido ? "pedido" : isOpcao ? "opcao" : null,
      flowType,
      globalNumero: null,
      itemNumero,
      aprovacao: null,
      fornecedor: isPedido ? newEventFornecedor.trim() || null : null,
      valor: isPedido && newEventValor ? newEventValor : null,
      loja: isOpcao ? newOptionLoja.trim() || null : null,
      preco: isOpcao && newOptionPreco ? newOptionPreco : null,
      link: isOpcao ? newOptionLink.trim() || null : null,
      description: isAguardaDecisao
        ? `Processo aguarda decisão ${aguardaTipo === "final" ? "final" : "intermediária"}.`
        : text,
      decisaoMotivo: isAguardaDecisao ? newEventDecisaoMotivo.trim() || null : null,
      date: new Date().toISOString(),
      status: isDecision || isAguardaDecisao
        ? "realizado"
        : isVotacao
        ? "em_votacao"
        : isOrcamentoFlow
        ? "aguarda"
        : newEventSetStatus
        ? newEventStatus
        : newEventAssignedTo
        ? (newEventIsPedidoResposta === "nao" ? "aguarda" : "aguardando_resposta")
        : newEventDeadline
        ? "aguarda"
        : null,
      votantesIds: isVotacao ? newEventVotantesIds : null,
      votos: isVotacao ? {} : null,
      subTipoPessoal:
        newEventType === "decisao_elia" ? "elia" : newEventType === "decisao_jean" ? "jean" : newEventType === "decisao_ambos" ? "ambos" : null,
      acompanhamentoNota:
        newEventSetStatus && newEventStatus === "em_acompanhamento" ? newEventAcompanhamentoNota.trim() || null : null,
      replyTo: replyingTo,
      attachments: isAguardaDecisao ? [] : pendingAttachments,
      driveLink: isAguardaDecisao ? null : newEventDriveLink.trim() || null,
      linkPreview: isAguardaDecisao ? null : newEventLinkPreview,
      deadline: isAguardaDecisao ? null : newEventDeadline ? new Date(newEventDeadline).toISOString() : null,
      deadlineNotified: false,
      sectorAtTime: proc.sectorId || null,
      authorName: currentUser ? currentUser.name : null,
      assignedToId: newEventAssignedTo || null,
      causedPause: isDecision && isIntermediariaOuPessoal && newEventPause,
      encaminhamentos:
        isIntermediariaOuPessoal
          ? newEncaminhamentos.map((it, i) => ({
              id: it.id,
              seq: i + 1,
              text: it.text,
              deadline: it.deadline || null,
              done: false,
              respostaText: null,
              respostaDate: null,
              deadlineNotified: false,
            }))
          : [],
    };

    let events = [...proc.events, event];
    let sectorId = proc.sectorId;
    let statusOverride = null;
    let aguardaDecisaoOverride;
    let dataPatch = {};

    // Pedido de orçamento é enviado automaticamente para o setor Financeiro (fixo) aprovar.
    if (isPedidoOrcamento) {
      const nextNum = (data.orcamentoCounter || 0) + 1;
      event.globalNumero = formatGlobalNumber(nextNum);
      dataPatch.orcamentoCounter = nextNum;
      const financeiro = setores.find((s) => s.id === FINANCEIRO_SECTOR_ID);
      if (financeiro && proc.sectorId !== financeiro.id) {
        const transferEvent = {
          seq: events.length + 1,
          kind: "transferencia",
          fromSector: proc.sectorId || null,
          toSector: financeiro.id,
          sectorAtTime: proc.sectorId || null,
          description: `Transferido de "${sectorLabel(proc.sectorId, setores)}" para "${financeiro.name}" para aprovação do orçamento ${event.globalNumero} (andamento nº ${displayNumberFor([...events, event], seq)}).`,
          date: new Date().toISOString(),
          status: "realizado",
          replyTo: seq,
          attachments: [],
        };
        events = [...events, transferEvent];
        sectorId = financeiro.id;
      }
      if (financeiro && sectorId === financeiro.id && statuses.some((s) => s.id === "orcamento_fazer")) {
        statusOverride = "orcamento_fazer";
      }
    }

    // Pedido de Ordem de Serviço é enviado automaticamente para o setor Manutenção e Limpeza (fixo).
    if (isPedidoOs) {
      const nextNum = (data.osCounter || 0) + 1;
      event.globalNumero = formatGlobalNumber(nextNum);
      dataPatch.osCounter = nextNum;
      const manutencao = setores.find((s) => s.id === MANUTENCAO_SECTOR_ID);
      if (manutencao && proc.sectorId !== manutencao.id) {
        const transferEvent = {
          seq: events.length + 1,
          kind: "transferencia",
          fromSector: proc.sectorId || null,
          toSector: manutencao.id,
          sectorAtTime: proc.sectorId || null,
          description: `Transferido de "${sectorLabel(proc.sectorId, setores)}" para "${manutencao.name}" para atendimento da Ordem de Serviço ${event.globalNumero} (andamento nº ${displayNumberFor([...events, event], seq)}).`,
          date: new Date().toISOString(),
          status: "realizado",
          replyTo: seq,
          attachments: [],
        };
        events = [...events, transferEvent];
        sectorId = manutencao.id;
      }
      if (manutencao && sectorId === manutencao.id && statuses.some((s) => s.id === "os_fazer")) {
        statusOverride = "os_fazer";
      }
    }

    // Preenche o número global/Item da resposta com base no pedido de origem.
    if (isOpcao && parentPedido) {
      event.globalNumero = parentPedido.globalNumero;
    }

    // Item pedido pelo usuário: "aguarda decisão" NÃO transfere mais o
    // processo pra Administrativo de verdade — o processo continua no setor
    // original, e os andamentos que chegarem enquanto isso continuam
    // pertencendo àquele setor. Só se registra um aviso avulso dizendo que
    // uma decisão foi pedida; quem tem permissão de decidir (Administrativo)
    // pode dar a decisão de qualquer setor que o processo esteja.
    if (isAguardaDecisao) {
      const administrativo = setores.find((s) => s.id === ADMINISTRATIVO_SECTOR_ID);
      if (administrativo) {
        const avisoEvent = {
          seq: events.length + 1,
          kind: "evento",
          auto: true,
          sectorAtTime: proc.sectorId || null,
          description: `Processo aguarda decisão ${aguardaTipo === "final" ? "final" : "intermediária"} — avisado ao setor ${administrativo.name}, mas o processo continua no setor ${sectorLabel(proc.sectorId, setores)} (andamento nº ${displayNumberFor([...events, event], seq)}).`,
          date: new Date().toISOString(),
          status: null,
          replyTo: seq,
          attachments: [],
        };
        events = [...events, avisoEvent];
      }
      if (statuses.some((s) => s.id === "para_decisao")) statusOverride = "para_decisao";
      aguardaDecisaoOverride = aguardaTipo;
    }

    // Uma decisão de verdade resolve a espera: atualiza o andamento "aguarda decisão" original e o status.
    if (isDecision) {
      aguardaDecisaoOverride = null;
      if (proc.aguardaDecisao) {
        const pendingAguarda = [...proc.events].reverse().find((e) => e.kind === "aguarda_decisao" && !e.resolvedBySeq);
        if (pendingAguarda) {
          events = events.map((e) =>
            e.seq === pendingAguarda.seq
              ? {
                  ...e,
                  resolvedBySeq: seq,
                  description: `Processo aguardava decisão ${
                    pendingAguarda.decisionType === "final" ? "final" : "intermediária"
                  } — decisão proferida no andamento nº ${displayNumberFor([...events, event], seq)}.`,
                }
              : e
          );
        }
        if (!(newEventType === "final" && markProcessConcluded)) {
          statusOverride = statuses[0]?.id || null;
        }
      }
    }

    // Se esta resposta foi feita a partir do botão "Responder" de um item de encaminhamento
    // de uma decisão intermediária, marca aquele item como cumprido e, se estiver fora do
    // prazo, lança um aviso automático em laranja.
    if (pendingEncItem && pendingEncItem.decisionSeq === replyingTo) {
      const decisionIdx = events.findIndex((e) => e.seq === pendingEncItem.decisionSeq && e.kind === "decisao");
      if (decisionIdx !== -1) {
        const decisionEvent = events[decisionIdx];
        const itemIdx = (decisionEvent.encaminhamentos || []).findIndex((it) => it.id === pendingEncItem.itemId);
        if (itemIdx !== -1 && !decisionEvent.encaminhamentos[itemIdx].done) {
          const item = decisionEvent.encaminhamentos[itemIdx];
          // Item pedido pelo usuário: uma resposta a um encaminhamento só marca
          // ele como CONCLUÍDO se a própria resposta tiver status "Realizado".
          // Qualquer outra coisa (Aguarda Execução, Em andamento, sem status
          // nenhum, etc.) deixa o encaminhamento em "respondido, mas em
          // andamento" — nunca pula direto pro verde só por ter uma resposta.
          const respostaConcluiu = event.status === "realizado";
          const updatedEncaminhamentos = decisionEvent.encaminhamentos.map((it, i) =>
            i === itemIdx
              ? {
                  ...it,
                  done: respostaConcluiu,
                  emAndamento: !respostaConcluiu,
                  respondidoEmSeq: seq,
                  respostaDate: respostaConcluiu ? new Date().toISOString() : it.respostaDate || null,
                }
              : it
          );
          events = events.map((e, i) => (i === decisionIdx ? { ...e, encaminhamentos: updatedEncaminhamentos } : e));
          const isLate = item.deadline && new Date(item.deadline).getTime() < Date.now();
          if (respostaConcluiu) {
            events = [
              ...events,
              isLate
                ? {
                    seq: events.length + 1,
                    kind: "vencimento",
                    cumprido: "atraso",
                    sectorAtTime: proc.sectorId || null,
                    description: `O item ${item.seq} da decisão intermediária do andamento nº ${displayNumberFor(
                      [...events, event],
                      pendingEncItem.decisionSeq
                    )} foi cumprido fora do prazo (venceu em ${fmtDateTime(item.deadline)}, com ${formatDuration(
                      Date.now() - new Date(item.deadline).getTime()
                    )} de atraso).`,
                    date: new Date().toISOString(),
                    status: null,
                    replyTo: pendingEncItem.decisionSeq,
                    attachments: [],
                  }
                : {
                    seq: events.length + 1,
                    kind: "evento",
                    auto: true,
                    description: `Item ${item.seq} da decisão intermediária do andamento nº ${displayNumberFor(
                      [...events, event],
                      pendingEncItem.decisionSeq
                    )} foi cumprido (respondido no andamento nº ${displayNumberFor([...events, event], seq)}).`,
                    date: new Date().toISOString(),
                    status: null,
                    replyTo: pendingEncItem.decisionSeq,
                    attachments: [],
                    sectorAtTime: proc.sectorId || null,
                  },
            ];
          } else {
            events = [
              ...events,
              {
                seq: events.length + 1,
                kind: "evento",
                auto: true,
                description: `Item ${item.seq} da decisão intermediária do andamento nº ${displayNumberFor(
                  [...events, event],
                  pendingEncItem.decisionSeq
                )} recebeu uma resposta, mas ainda não está concluído (respondido no andamento nº ${displayNumberFor(
                  [...events, event],
                  seq
                )}).`,
                date: new Date().toISOString(),
                status: null,
                replyTo: pendingEncItem.decisionSeq,
                attachments: [],
                sectorAtTime: proc.sectorId || null,
              },
            ];
          }
        }
      }
    }

    // Se esta resposta é sobre um andamento com prazo (o "pai" que estamos respondendo),
    // aplica o que foi dito na pergunta de cumprimento: total (marca Realizado, com
    // detecção de atraso), parcial (aplica o status escolhido) ou nada (só uma atualização).
    if (replyFulfillment && replyingTo) {
      const parentIdx = events.findIndex((e) => e.seq === replyingTo && e.kind === "evento" && e.deadline);
      if (parentIdx !== -1) {
        const parentEv = events[parentIdx];
        if (replyFulfillment === "total") {
          const deadlineTime = new Date(parentEv.deadline).getTime();
          const isLate = !parentEv.lateCompletionNotified && Date.now() > deadlineTime;
          events = events.map((e, i) => (i === parentIdx ? { ...e, status: "realizado", lateCompletionNotified: isLate ? true : e.lateCompletionNotified } : e));
          if (isLate) {
            events = [
              ...events,
              {
                seq: events.length + 1,
                kind: "vencimento",
                cumprido: "atraso",
                sectorAtTime: proc.sectorId || null,
                description: `O andamento nº ${displayNumberFor([...events, event], parentEv.seq)} foi cumprido fora do prazo (venceu em ${fmtDateTime(
                  parentEv.deadline
                )}, com ${formatDuration(Date.now() - deadlineTime)} de atraso).`,
                date: new Date().toISOString(),
                status: null,
                replyTo: parentEv.seq,
                attachments: [],
              },
            ];
          }
        } else if (replyFulfillment === "parcial") {
          events = events.map((e, i) => (i === parentIdx ? { ...e, status: replyPartialStatus } : e));
        }
      }
    }

    // Item 2: se isso é uma resposta a um andamento que estava "Aguardando
    // Resposta", e quem está respondendo é exatamente a pessoa demandada,
    // o andamento volta a ficar sem status (a demanda foi atendida).
    if (replyingTo) {
      const paiRespondido = events.find((e) => e.seq === replyingTo);
      if (paiRespondido && paiRespondido.status === "aguardando_resposta") {
        const colaboradorDemandado = colaboradores.find((c) => c.id === paiRespondido.assignedToId);
        const respondentEhODemandado = colaboradorDemandado && currentUser && colaboradorDemandado.name === currentUser.name;
        if (respondentEhODemandado) {
          events = events.map((e) => (e.seq === replyingTo ? { ...e, status: null } : e));
        }
      }
    }

    const patch = { events };
    if (sectorId !== proc.sectorId) patch.sectorId = sectorId;
    if (statusOverride) patch.status = statusOverride;
    if (aguardaDecisaoOverride !== undefined) patch.aguardaDecisao = aguardaDecisaoOverride;

    const wasPaused = !!proc.pausedAt;

    if (isDecision && isIntermediariaOuPessoal && newEventPause) {
      // Ativa a parada temporária: congela os prazos em andamento, muda o status e manda para o Administrativo.
      events = events.map((e) =>
        e.kind === "evento" && e.deadline && e.status !== "realizado" && !e.deadlineFrozen ? { ...e, deadlineFrozen: true } : e
      );
      const paradoStatus = statuses.find((s) => s.id === "parado");
      if (paradoStatus) patch.status = paradoStatus.id;
      patch.pausedAt = new Date().toISOString();
      const administrativoSector = setores.find((s) => s.id === ADMINISTRATIVO_SECTOR_ID);
      if (administrativoSector && sectorId !== administrativoSector.id) {
        events = [
          ...events,
          {
            seq: events.length + 1,
            kind: "transferencia",
            fromSector: sectorId || null,
            toSector: administrativoSector.id,
            sectorAtTime: sectorId || null,
            description: `Transferido de "${sectorLabel(sectorId, setores)}" para "${administrativoSector.name}" — Parado Temporariamente.`,
            date: new Date().toISOString(),
            status: "realizado",
            replyTo: seq,
            attachments: [],
          },
        ];
        sectorId = administrativoSector.id;
        patch.sectorId = sectorId;
      }
      events = [
        ...events,
        {
          seq: events.length + 1,
          kind: "evento",
          auto: true,
          description: `Processo parado por tempo indeterminado. Os prazos em andamento foram congelados. Para retomar, uma nova decisão intermediária ou final precisa ser dada.`,
          date: new Date().toISOString(),
          status: null,
          replyTo: null,
          attachments: [],
          sectorAtTime: sectorId || null,
        },
      ];
      patch.events = events;
    } else if (isDecision && wasPaused) {
      // Uma nova decisão enquanto o processo está parado significa retomada.
      patch.pausedAt = null;
      if (newEventType === "final") {
        events = events.map((e) => (e.deadlineFrozen ? { ...e, deadlineFrozen: false, deadline: null } : e));
      } else {
        const firstStatus = statuses.find((s) => !FIXED_FLOW_STATUS_IDS.includes(s.id)) || statuses[0];
        patch.status = firstStatus.id;
        events = [
          ...events,
          {
            seq: events.length + 1,
            kind: "evento",
            auto: true,
            description: `Processo retomado. Os prazos que estavam em andamento precisam ser atualizados — veja o quadro "Prazos para atualizar" na capa do processo.`,
            date: new Date().toISOString(),
            status: null,
            replyTo: null,
            attachments: [],
            sectorAtTime: sectorId || null,
          },
        ];
      }
      patch.events = events;
    }

    if (newEventType === "final" && markProcessConcluded) {
      const concluidoStatus = statuses.find((s) => s.id === "concluido") || statuses[statuses.length - 1];
      patch.status = concluidoStatus.id;
      patch.concludedAt = new Date().toISOString();
      const finalizadoEvent = {
        seq: events.length + 1,
        kind: "evento",
        auto: true,
        description: `Processo marcado como concluído. Se ninguém arquivar antes, ele será movido automaticamente para o Arquivo em ${ARCHIVE_GRACE_DAYS} dias.`,
        date: new Date().toISOString(),
        status: null,
        replyTo: null,
        attachments: [],
        sectorAtTime: sectorId || null,
      };
      patch.events = [...events, finalizadoEvent];
    }

    // Vínculo com Ativo Patrimonial (Livro Caixa): uma decisão (intermediária ou final)
    // pode anotar automaticamente na ficha de um ativo — histórico, sinalizar "em
    // observação" ou sugerir baixa (que fica pendente de confirmação humana lá no
    // Livro Caixa). patrimonioVinculoSeq marca de qual andamento veio, pra permitir
    // vários vínculos ao longo da vida do mesmo processo sem se confundirem.
    if (newEventOrdem && newEventOrdem.tipo) {
      const o = newEventOrdem;
      const ativo = (proc.ativosVinculados || []).find((a) => a.id === o.ativoId) || null;
      const textoDecisao = htmlToPlainText(text);
      const precisaAtivo = o.tipo !== "corrigir_lancamento" && o.tipo !== "incorporar_ativo";
      const ordem = {
        id: `ord-${Date.now()}`,
        seq,
        tipo: o.tipo,
        ativoId: precisaAtivo && ativo ? ativo.id : null,
        ativoNome: precisaAtivo && ativo ? ativo.nome : (o.tipo === "incorporar_ativo" ? o.nomeAtivo || null : null),
        dados: {
          novoValor: o.novoValor || null,
          novaVidaUtil: o.novaVidaUtil || null,
          estado: o.estado || null,
          lancamentoId: o.lancamentoId || null,
          lancamentoDescricao: o.lancamentoDescricao || null,
          campo: o.campo || null,
          novoConteudo: o.novoConteudo || null,
          nomeAtivo: o.nomeAtivo || null,
          valorAquisicao: o.valorAquisicao || null,
          dataAquisicao: o.dataAquisicao || null,
          categoriaAtivo: o.categoriaAtivo || null,
          fornecedor: o.fornecedor || null,
          notaFiscal: o.notaFiscal || null,
        },
        prazo: o.prazo || null,
        decisao: textoDecisao,
        status: "pendente",
        criadaPor: currentUser ? currentUser.name : "",
        criadaEm: new Date().toISOString(),
      };
      patch.ordens = [...(proc.ordens || []), ordem];
      patch.patrimonioVinculoSeq = seq;
      if (isDecision) {
        patch.decisaoFinal = textoDecisao;
        patch.dataDecisao = new Date().toISOString().slice(0, 10);
      }
      // Compatível com a sincronização atual do Livro Caixa (histórico/observação/baixa).
      if (isDecision && ativo && (o.tipo === "observacao" || o.tipo === "dar_baixa")) {
        patch.ativoNome = ativo.nome;
        patch.patrimonioAcao = o.tipo === "observacao" ? "observacao" : "sugerir_baixa";
      }
    }

    if (newEventType === "final" && proc.unlockRequestForUserId && newEventBanDays && Number(newEventBanDays) > 0) {
      const dias = Number(newEventBanDays);
      const liberaEm = new Date(Date.now() + dias * 24 * 60 * 60 * 1000);
      const usuarioAlvo = (data.usuarios || []).find((u) => u.id === proc.unlockRequestForUserId);
      dataPatch = {
        ...dataPatch,
        usuarios: (data.usuarios || []).map((u) =>
          u.id === proc.unlockRequestForUserId
            ? { ...u, blocked: true, blockedUntil: liberaEm.toISOString(), blockedReason: `Banido por decisão do processo ${proc.number} até ${fmtDateTime(liberaEm.toISOString())}.` }
            : u
        ),
      };
      if (usuarioAlvo) {
        try {
          const emailAlvo = usuarioAlvo.email || (colaboradores.find((c) => c.name === usuarioAlvo.name) || {}).email;
          if (emailAlvo) {
            const mailtoBan = buildMailto(
              ["alvo"],
              [{ id: "alvo", email: emailAlvo }],
              `Decisão sobre sua solicitação — ${proc.number}`,
              `Olá, ${usuarioAlvo.name},\n\nUma decisão final foi dada na sua solicitação de desbloqueio (processo ${proc.number}).\n\nA decisão foi: seu acesso fica banido por ${dias} dias.\n\nSeu acesso será liberado automaticamente pelo sistema em ${fmtDateTime(liberaEm.toISOString())}, sem precisar fazer mais nada. Você receberá um e-mail confirmando assim que isso acontecer.\n\nEste e-mail foi enviado automaticamente pelo § Livro de Processos. Não responda esta mensagem — ela não é monitorada.\n\n§ Livro de Processos\nViergutz e Krueger Participações e Empreendimentos`
            );
            if (mailtoBan) window.open(mailtoBan, "_blank");
            logEmailQueued(`Decisão sobre sua solicitação — ${proc.number}`, emailAlvo);
          }
        } catch (err) {
          // silencioso
        }
      }
    } else if (newEventType === "final" && proc.unlockRequestForUserId) {
      // Nenhum banimento foi digitado: aprovado, libera o acesso na hora.
      const usuarioAlvo = (data.usuarios || []).find((u) => u.id === proc.unlockRequestForUserId);
      dataPatch = {
        ...dataPatch,
        usuarios: (data.usuarios || []).map((u) =>
          u.id === proc.unlockRequestForUserId ? { ...u, blocked: false, blockedUntil: null, blockedReason: null } : u
        ),
      };
      if (usuarioAlvo) {
        try {
          const emailAlvo = usuarioAlvo.email || (colaboradores.find((c) => c.name === usuarioAlvo.name) || {}).email;
          if (emailAlvo) {
            const mailtoOk = buildMailto(
              ["alvo"],
              [{ id: "alvo", email: emailAlvo }],
              `Seu acesso foi liberado — Livro de Processos`,
              `Olá, ${usuarioAlvo.name},\n\nSua solicitação de desbloqueio (processo ${proc.number}) foi avaliada e aprovada. Seu acesso ao Livro de Processos foi liberado — você já pode entrar normalmente com seu usuário e senha.\n\nEste e-mail foi enviado automaticamente pelo § Livro de Processos. Não responda esta mensagem — ela não é monitorada.\n\n§ Livro de Processos\nViergutz e Krueger Participações e Empreendimentos`
            );
            if (mailtoOk) window.open(mailtoOk, "_blank");
            logEmailQueued(`Seu acesso foi liberado — Livro de Processos`, emailAlvo);
          }
        } catch (err) {
          // silencioso
        }
      }
    } else if (newEventType === "final" && proc.deviceRequestForUserId) {
      const usuarioAlvo = (data.usuarios || []).find((u) => u.id === proc.deviceRequestForUserId);
      const aprovado = newEventApproveDevice;
      if (aprovado) {
        dataPatch = {
          ...dataPatch,
          usuarios: (data.usuarios || []).map((u) => {
            if (u.id !== proc.deviceRequestForUserId) return u;
            const jaExiste = (u.trustedDevices || []).some((d) => d.token === proc.deviceRequestToken);
            if (jaExiste) return u;
            return {
              ...u,
              trustedDevices: [
                ...(u.trustedDevices || []),
                { token: proc.deviceRequestToken, label: `Aparelho aprovado em ${new Date().toLocaleDateString("pt-BR")}`, addedAt: new Date().toISOString() },
              ],
            };
          }),
        };
      }
      if (usuarioAlvo) {
        try {
          const emailAlvo = usuarioAlvo.email || (colaboradores.find((c) => c.name === usuarioAlvo.name) || {}).email;
          if (emailAlvo) {
            const mailtoDev = buildMailto(
              ["alvo"],
              [{ id: "alvo", email: emailAlvo }],
              aprovado ? `Seu novo aparelho foi aprovado — Livro de Processos` : `Decisão sobre seu pedido de novo aparelho — ${proc.number}`,
              aprovado
                ? `Olá, ${usuarioAlvo.name},\n\nSeu pedido de acesso em um novo aparelho (processo ${proc.number}) foi aprovado. O aparelho anterior foi travado, e este novo já pode ser usado normalmente.\n\nEste e-mail foi enviado automaticamente pelo § Livro de Processos. Não responda esta mensagem — ela não é monitorada.\n\n§ Livro de Processos\nViergutz e Krueger Participações e Empreendimentos`
                : `Olá, ${usuarioAlvo.name},\n\nUma decisão final foi dada no seu pedido de acesso em um novo aparelho (processo ${proc.number}): o pedido foi negado. O aparelho continua sem acesso.\n\nSe quiser tentar de novo: acesse o sistema desse mesmo aparelho, digite seu usuário e senha normalmente — a tela vai te pedir pra explicar de novo o motivo, e isso abre um novo pedido, avaliado do zero.\n\nEste e-mail foi enviado automaticamente pelo § Livro de Processos. Não responda esta mensagem — ela não é monitorada.\n\n§ Livro de Processos\nViergutz e Krueger Participações e Empreendimentos`
            );
            if (mailtoDev) window.open(mailtoDev, "_blank");
            logEmailQueued(aprovado ? `Seu novo aparelho foi aprovado — Livro de Processos` : `Decisão sobre seu pedido de novo aparelho — ${proc.number}`, emailAlvo);
          }
        } catch (err) {
          // silencioso
        }
      }
    }

    updateProcessAndData(id, patch, dataPatch);
    clearDraft(id, replyingTo);

    // O aviso de "novo andamento" saiu daqui — esse conteúdo passou a ficar
    // dentro do resumo diário das 18h (Firebase), pra não gerar e-mail demais.

    // Se este processo é uma solicitação de desbloqueio, avisa a pessoa bloqueada na hora, a cada novidade.
    if (proc.unlockRequestForUserId) {
      try {
        const usuarioAlvo = (data.usuarios || []).find((u) => u.id === proc.unlockRequestForUserId);
        const emailAlvo = usuarioAlvo && (usuarioAlvo.email || (colaboradores.find((c) => c.name === usuarioAlvo.name) || {}).email);
        if (usuarioAlvo && emailAlvo) {
          const plainText = htmlToPlainText(event.description);
          const linha = "―――――――――――――――――――――――――";
          const autor = event.authorName || "Alguém";
          const mailto = buildMailto(
            ["alvo"],
            [{ id: "alvo", email: emailAlvo }],
            `Novidade na sua solicitação de desbloqueio — ${proc.number}`,
            `Olá, ${usuarioAlvo.name},\n\nHouve uma novidade na sua solicitação de desbloqueio.\n\n${linha}\nProcesso: ${proc.number}\nAndamento nº: ${plainNumber(
              seq
            )}\nPor: ${autor}\nData: ${fmtDateTime(event.date)}\n${linha}\n\n${plainText}\n\nAcesse o sistema com seu usuário e senha pra acompanhar (você ainda vai ver só este processo, até a decisão final).\n\nEste e-mail foi enviado automaticamente pelo § Livro de Processos. Não responda esta mensagem — ela não é monitorada.\n\n§ Livro de Processos\nViergutz e Krueger Participações e Empreendimentos`
          );
          if (mailto) window.open(mailto, "_blank");
          logEmailQueued(`Novidade na sua solicitação de desbloqueio — ${proc.number}`, emailAlvo);
        }
      } catch (err) {
        // silencioso
      }
    }

    // Mesma coisa, mas pra solicitação de novo aparelho — se alguém pedir mais informações
    // (um andamento comum, sem ser decisão final ainda), avisa a pessoa na hora.
    if (proc.deviceRequestForUserId && newEventType === "pedir_informacoes") {
      try {
        const usuarioAlvo = (data.usuarios || []).find((u) => u.id === proc.deviceRequestForUserId);
        const emailAlvo = usuarioAlvo && (usuarioAlvo.email || (colaboradores.find((c) => c.name === usuarioAlvo.name) || {}).email);
        if (usuarioAlvo && emailAlvo) {
          const plainText = htmlToPlainText(event.description);
          const linha = "―――――――――――――――――――――――――";
          const autor = event.authorName || "Alguém";
          const mailto = buildMailto(
            ["alvo"],
            [{ id: "alvo", email: emailAlvo }],
            `Pediram mais informações — sua solicitação de novo aparelho (${proc.number})`,
            `Olá, ${usuarioAlvo.name},\n\nA equipe pediu mais informações na sua solicitação de novo aparelho.\n\n${linha}\nProcesso: ${proc.number}\nAndamento nº: ${plainNumber(
              seq
            )}\nPor: ${autor}\nData: ${fmtDateTime(event.date)}\n${linha}\n\n${plainText}\n\nPara responder: acesse o sistema, digite seu usuário e senha normalmente, e toque em "Ver processo (somente leitura)" — lá tem um campo pra você escrever a resposta direto.\n\nEste e-mail foi enviado automaticamente pelo § Livro de Processos. Não responda esta mensagem — ela não é monitorada.\n\n§ Livro de Processos\nViergutz e Krueger Participações e Empreendimentos`
          );
          if (mailto) window.open(mailto, "_blank");
          logEmailQueued(`Pediram mais informações — sua solicitação de novo aparelho (${proc.number})`, emailAlvo);
        }
      } catch (err) {
        // silencioso
      }
    }

    resetComposer();

    // Item 5: se isso foi uma resposta a um andamento que estava com status
    // "Aguarda Execução", abre uma telinha guiada perguntando se já está
    // concluído, ainda em andamento, ou não vai ser realizado.
    if (replyingTo) {
      const paiOriginalAguarda = proc.events.find((e) => e.seq === replyingTo);
      if (paiOriginalAguarda && paiOriginalAguarda.status === "aguarda") {
        setGuidedStatusPrompt({ processId: id, seq: replyingTo });
      }
    }

    // Item 2 (lote 2): se este novo andamento foi criado já com status
    // "Execução Travada", abre a telinha pra escolher de qual outro andamento ele depende.
    if (newEventType === "andamento" && newEventSetStatus && newEventStatus === "execucao_travada") {
      setSelectPrereqPrompt({ processId: id, seq });
    }
  }

  function updateEventStatus(id, seq, status) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    const target = proc.events.find((e) => e.seq === seq);
    let extraEvent = null;
    let markLateNotified = false;
    if (target && status === "realizado" && target.deadline && !target.lateCompletionNotified) {
      const deadlineTime = new Date(target.deadline).getTime();
      if (Date.now() > deadlineTime) {
        markLateNotified = true;
        extraEvent = {
          seq: proc.events.length + 1,
          kind: "vencimento",
          cumprido: "atraso",
          sectorAtTime: proc.sectorId || null,
          description: `O andamento nº ${displayNumberFor(proc.events, target.seq)} foi cumprido fora do prazo (venceu em ${fmtDateTime(target.deadline)}, com ${formatDuration(
            Date.now() - deadlineTime
          )} de atraso).`,
          date: new Date().toISOString(),
          status: null,
          replyTo: target.seq,
          attachments: [],
        };
      }
    }
    const updatedEvents = proc.events.map((e) =>
      e.seq === seq ? { ...e, status, lateCompletionNotified: markLateNotified ? true : e.lateCompletionNotified } : e
    );
    updateProcess(id, { events: extraEvent ? [...updatedEvents, extraEvent] : updatedEvents });
    if (status === "realizado") checkUnlockTravados(id, seq);
  }

  // Item 2 (lote 2): quando um andamento é marcado como "Realizado", verifica se
  // existe algum andamento "Execução Travada" que dependia dele; se houver, abre a
  // telinha de decisão perguntando se aquele andamento travado ainda vai ser executado.
  // Item 2 (lote 3): registra o voto de um colaborador num andamento de votação/aprovação
  // e recalcula o resultado (maioria simples dos votantes designados) — aprovado fica
  // verde, rejeitado fica vermelho, enquanto não há maioria continua "Em Votação".
  function registerVote(id, seq, colaboradorId, voto) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    const target = proc.events.find((e) => e.seq === seq);
    if (!target || !target.votantesIds) return;
    const novosVotos = { ...(target.votos || {}), [colaboradorId]: voto };
    const total = target.votantesIds.length;
    const maioria = Math.floor(total / 2) + 1;
    const aprovacoes = Object.values(novosVotos).filter((v) => v === "aprovar").length;
    const rejeicoes = Object.values(novosVotos).filter((v) => v === "rejeitar").length;
    let novoStatus = "em_votacao";
    if (aprovacoes >= maioria) novoStatus = "aprovado";
    else if (rejeicoes >= maioria) novoStatus = "rejeitado";
    updateProcess(id, {
      events: proc.events.map((e) => (e.seq === seq ? { ...e, votos: novosVotos, status: novoStatus } : e)),
    });
  }

  // Etapa 3 do fluxo de orçamento (segunda aprovação): as pesquisas de preço
  // coletadas viram um SEGUNDO pedido no Livro Caixa, reaproveitando o mesmo
  // mecanismo já testado do pedido inicial (mesma coleção "orcamentos", mesmo
  // hook ao vivo useOrcamentosLivroCaixa, mesmo aviso automático de decisão).
  function enviarPesquisasParaAprovacao(id, seq) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    const pedidoEvent = proc.events.find((e) => e.seq === seq);
    if (!pedidoEvent || !(pedidoEvent.pesquisas || []).length) return;
    const itensPesquisa = pedidoEvent.pesquisas.map((pq) => ({
      descricao: `${pq.loja ? pq.loja + " — " : ""}${pq.descricao || pq.link}`,
      valor: pq.valor || 0,
      link: pq.link,
    }));
    const valorTotalPesquisa = itensPesquisa.reduce((sum, it) => sum + it.valor, 0);
    // O número do orçamento é único e não pode mudar entre as etapas — pega o
    // número já atribuído ao pedido original (etapa 1) e manda junto, pra o
    // Livro Caixa reaproveitar em vez de gerar um número novo pra essa etapa.
    const orcInfoPedido = (orcamentosLivroCaixa || []).find((o) => o.id === pedidoEvent.orcamentoDocId);
    const numeroOriginal = orcInfoPedido ? orcInfoPedido.numero : null;
    createOrcamentoRequest({
      processoId: id,
      processoTitulo: `${proc.title} — Pesquisas de preço (orçamento nº ${numeroOriginal || displayNumberFor(proc.events, seq)})`,
      itens: itensPesquisa,
      valorTotal: valorTotalPesquisa,
      solicitadoPor: currentUser ? currentUser.name : null,
      numeroVinculado: numeroOriginal,
    })
      .then((docId) => {
        const procAtual = data.processos.find((p) => p.id === id);
        if (!procAtual) return;
        const seqResposta = procAtual.events.length + 1;
        const eventoResposta = {
          seq: seqResposta,
          kind: "orcamento",
          orcamentoType: "pesquisa_resposta",
          itens: itensPesquisa,
          valorTotal: valorTotalPesquisa,
          orcamentoDocId: docId,
          description: `Pesquisas de preço enviadas para aprovação do Financeiro, referentes ao pedido nº ${displayNumberFor(procAtual.events, seq)}.`,
          date: new Date().toISOString(),
          status: "aguarda",
          replyTo: seq,
          attachments: [],
          deadline: null,
          deadlineNotified: false,
          sectorAtTime: procAtual.sectorId || null,
          authorName: currentUser ? currentUser.name : null,
          assignedToId: null,
          causedPause: false,
          encaminhamentos: [],
        };
        const updatedEvents = procAtual.events.map((e) => (e.seq === seq ? { ...e, pesquisasEnviadas: true } : e));
        const newProcessos = data.processos.map((p) =>
          p.id === id ? { ...p, events: [...updatedEvents, eventoResposta] } : p
        );
        persist({ ...data, processos: newProcessos });
      })
      .catch(() => {
        window.alert("Não foi possível enviar as pesquisas pro Livro Caixa agora. Tenta de novo em alguns segundos.");
      });
  }

  // Etapas 4 e 5: registrar a compra feita grava campos no próprio documento do
  // processo (mesmo padrão já usado pro vínculo com Ativos Patrimoniais) — o
  // Livro Caixa lê isso na sincronização e cria a Conta a Pagar sozinho, e se
  // marcado como objeto físico, também entra numa fila de pendentes de cadastro
  // em Ativos Patrimoniais (revisão humana lá, pra completar vida útil etc.).
  function registrarCompra(id, seq, dadosCompra) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    const eventoOrigem = proc.events.find((e) => e.seq === seq);
    const updatedEvents = proc.events.map((e) => (e.seq === seq ? { ...e, compraRegistradaSeq: seq, compraEhAtivo: dadosCompra.ehAtivo } : e));
    updateProcess(id, {
      events: updatedEvents,
      compraRegistrada: {
        seq,
        descricao: dadosCompra.descricao,
        fornecedor: dadosCompra.fornecedor,
        valor: dadosCompra.valor,
        notaFiscal: dadosCompra.notaFiscal,
        ehAtivo: dadosCompra.ehAtivo,
        data: new Date().toISOString().slice(0, 10),
        // Guarda o doc do orçamento (Livro Caixa) dessa etapa, pra quando o ativo
        // for cadastrado lá, o aviso conseguir voltar pro andamento certo aqui.
        orcamentoDocId: eventoOrigem ? eventoOrigem.orcamentoDocId : null,
      },
    });
  }

  // Item pedido pelo usuário: remeter um andamento pra outro processo — cria
  // um andamento "espelho" lá, com um botão pra devolver a resposta de volta
  // pra cá quando terminar.
  function remeterParaProcesso(origemId, texto, destinoId, replyToSeq, complemento) {
    const origem = processos.find((p) => p.id === origemId);
    const destino = processos.find((p) => p.id === destinoId);
    if (!origem || !destino || origemId === destinoId) return;

    // Remessa de um andamento que JÁ existe: o próprio andamento fica marcado como remetido
    // (sem criar uma cópia repetida no processo de origem).
    const eventoJaExiste = replyToSeq ? origem.events.find((e) => e.seq === replyToSeq) : null;
    const seqOrigem = eventoJaExiste ? replyToSeq : origem.events.length + 1;
    const seqDestino = destino.events.length + 1;

    const eventoOrigem = {
      seq: seqOrigem,
      kind: "evento",
      description: texto,
      date: new Date().toISOString(),
      status: "remetido",
      replyTo: replyToSeq || null,
      attachments: [],
      authorName: currentUser ? currentUser.name : null,
      sectorAtTime: origem.sectorId || null,
      edited: false,
      editHistory: [],
      assignedToId: null,
      causedPause: false,
      deadlineFrozen: false,
      deadlineNotified: false,
      remetidoParaProcessoId: destinoId,
      remetidoParaSeq: seqDestino,
      remetidoComplemento: (complemento || "").trim() || null,
    };
    const eventoDestino = {
      seq: seqDestino,
      kind: "evento",
      description: `Recebido do processo ${processNumberLabel(origem)} (andamento nº ${plainNumber(seqOrigem)}): ${htmlToPlainText(
        texto
      )}`,
      date: new Date().toISOString(),
      status: null,
      replyTo: null,
      attachments: [],
      authorName: currentUser ? currentUser.name : null,
      sectorAtTime: destino.sectorId || null,
      edited: false,
      editHistory: [],
      assignedToId: null,
      causedPause: false,
      deadlineFrozen: false,
      deadlineNotified: false,
      remetidoDeProcessoId: origemId,
      remetidoDeSeq: seqOrigem,
      remessaComplemento: (complemento || "").trim() || null,
    };

    const novosProcessos = processos.map((p) => {
      if (p.id === origemId) {
        if (eventoJaExiste) {
          return {
            ...p,
            events: p.events.map((e) =>
              e.seq === replyToSeq
                ? {
                    ...e,
                    statusAntesRemessa: e.status || null,
                    status: "remetido",
                    remetidoParaProcessoId: destinoId,
                    remetidoParaSeq: seqDestino,
                    remetidoComplemento: eventoOrigem.remetidoComplemento,
                  }
                : e
            ),
            updatedAt: new Date().toISOString(),
          };
        }
        return { ...p, events: [...p.events, eventoOrigem] };
      }
      if (p.id === destinoId) return { ...p, events: [...p.events, eventoDestino] };
      return p;
    });
    persist({ ...data, processos: novosProcessos });
  }

  // Devolve a resposta de um andamento remetido pro processo de origem —
  // marca o andamento original como "Realizado" e cria um aviso lá com a
  // resposta. (Sempre entre processos diferentes — remeter pro mesmo
  // processo não é permitido na criação.)
  function devolverRemessa(processoDestinoId, seqDestino, resposta) {
    const destino = processos.find((p) => p.id === processoDestinoId);
    if (!destino) return;
    const eventoDestino = destino.events.find((e) => e.seq === seqDestino);
    if (!eventoDestino || !eventoDestino.remetidoDeProcessoId) return;
    const origemId = eventoDestino.remetidoDeProcessoId;
    const seqOrigem = eventoDestino.remetidoDeSeq;
    const origem = processos.find((p) => p.id === origemId);
    if (!origem) return;

    const naoSera = eventoDestino.status === "nao_sera_realizado";
    const eventoRespostaNoDestino = {
      seq: destino.events.length + 1,
      kind: "evento",
      auto: true,
      description: `Resposta devolvida pro processo de origem: ${htmlToPlainText(resposta) || "(concluído sem observações)"}`,
      date: new Date().toISOString(),
      status: null,
      replyTo: seqDestino,
      attachments: [],
      sectorAtTime: destino.sectorId || null,
    };
    const eventoRespostaNaOrigem = {
      seq: origem.events.length + 1,
      kind: "evento",
      auto: true,
      description: `${naoSera ? `No processo ${processNumberLabel(destino)} o andamento nº ${plainNumber(seqDestino)} NÃO SERÁ REALIZADO` : `O processo ${processNumberLabel(destino)} concluiu o andamento nº ${plainNumber(seqDestino)}`}${naoSera ? "." : " e devolveu"}: ${htmlToPlainText(resposta) || "(concluído sem observações)"}`,
      date: new Date().toISOString(),
      status: null,
      replyTo: seqOrigem,
      attachments: [],
      sectorAtTime: origem.sectorId || null,
    };

    const novosProcessos = processos.map((p) => {
      if (p.id === processoDestinoId) {
        return {
          ...p,
          events: p.events.map((e) => (e.seq === seqDestino ? { ...e, respondidoDevolvidoSeq: seqDestino, status: e.status === "nao_sera_realizado" ? e.status : "realizado" } : e)).concat([eventoRespostaNoDestino]),
        };
      }
      if (p.id === origemId) {
        return {
          ...p,
          events: p.events.map((e) => (e.seq === seqOrigem ? { ...e, status: naoSera ? "nao_sera_realizado" : "realizado", remetidoRespostaEm: new Date().toISOString() } : e)).concat([eventoRespostaNaOrigem]),
        };
      }
      return p;
    });
    persist({ ...data, processos: novosProcessos });
  }

  // Item pedido pelo usuário: confirmação ativa de que a pessoa demandada viu
  // e assumiu um prazo pra resolver — substitui o controle passivo de "lido"
  // (que só de abrir o processo já contava como visto, sem gerar compromisso
  // nenhum).
  function assumirCompromisso(id, seq, dataCompromisso) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    updateProcess(id, {
      events: proc.events.map((e) =>
        e.seq === seq ? { ...e, compromissoAssumidoEm: new Date().toISOString(), compromissoData: dataCompromisso || null } : e
      ),
    });
  }

  function checkUnlockTravados(id, seq) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    const travado = proc.events.find((e) => e.status === "execucao_travada" && e.blockedBySeq === seq);
    if (travado) setTravadoDecisionPrompt({ processId: id, seq: travado.seq });
  }

  function updateEventDescription(id, seq, description) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    updateProcess(id, {
      events: proc.events.map((e) => (e.seq === seq ? { ...e, description, edited: true } : e)),
    });
  }

  function updateEventFields(id, seq, patch) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    updateProcess(id, {
      events: proc.events.map((e) => {
        if (e.seq !== seq) return e;
        const descriptionChanged = "description" in patch && patch.description !== e.description;
        const editHistory = descriptionChanged
          ? [...(e.editHistory || []), { description: e.description, editedAt: new Date().toISOString() }]
          : e.editHistory || [];
        // Se essa edição está demandando o andamento a alguém novo (não tinha
        // ninguém demandado, ou mudou de pessoa), aplica o mesmo status
        // automático "Aguardando Resposta" que uma demanda nova recebe.
        const ficouDemandadoAgora = "assignedToId" in patch && patch.assignedToId && patch.assignedToId !== e.assignedToId;
        const statusPatch = ficouDemandadoAgora && !("status" in patch) ? { status: "aguardando_resposta" } : {};
        return { ...e, ...patch, ...statusPatch, edited: true, editHistory };
      }),
    });
    if (patch.status === "realizado") checkUnlockTravados(id, seq);
  }

  function updateFrozenDeadline(id, seq, newDeadlineIso) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    const target = proc.events.find((e) => e.seq === seq);
    if (!target) return;
    const updatedEvents = proc.events.map((e) => (e.seq === seq ? { ...e, deadline: newDeadlineIso, deadlineFrozen: false, deadlineNotified: false } : e));
    const autoEvent = logAutoEvent(
      { ...proc, events: updatedEvents },
      `O prazo do andamento nº ${displayNumberFor(updatedEvents, seq)} foi atualizado após a retomada do processo, para ${fmtDateTime(newDeadlineIso)}.`
    );
    updateProcess(id, { events: [...updatedEvents, autoEvent] });
  }

  function deleteEvent(id, seq) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    const events = proc.events.filter((e) => e.seq !== seq).map((e) => (e.replyTo === seq ? { ...e, replyTo: null } : e));
    updateProcess(id, { events });
  }

  function concluirProcesso(id) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    const concluidoStatus = statuses.find((s) => s.id === "concluido") || statuses[statuses.length - 1];
    const autoEvent = logAutoEvent(
      proc,
      `Processo marcado como concluído. Se ninguém arquivar antes, ele será movido automaticamente para o Arquivo em ${ARCHIVE_GRACE_DAYS} dias.`
    );
    updateProcess(id, { status: concluidoStatus.id, concludedAt: new Date().toISOString(), events: [...proc.events, autoEvent] });
  }

  function setArchived(id, archived) {
    updateProcess(id, { archived });
  }

  function setParent(id, parentId) {
    updateProcess(id, { parentId: parentId || null });
  }

  // Item 8 — Ações em lote. Reaplica as MESMAS regras de changeProcessStatus
  // (bloqueia conclusão fora de ordem de modelo) em vez de ignorá-las — o
  // documento pede explicitamente "não permitir que ações em lote ignorem
  // etapas obrigatórias". Processos bloqueados voltam numa lista separada,
  // pra avisar o usuário quais NÃO foram alterados e por quê, em vez de
  // falhar silenciosamente.
  function aplicarStatusEmLote(ids, newStatusId) {
    const bloqueados = [];
    const aplicadosIds = [];
    ids.forEach((id) => {
      const proc = processos.find((p) => p.id === id);
      if (!proc || proc.status === newStatusId) return;
      if (newStatusId === "concluido" && proc.templateId) {
        const template = (data.processTemplates || []).find((t) => t.id === proc.templateId);
        if (template && template.etapas.length) {
          const ultimaEtapa = template.etapas[template.etapas.length - 1];
          if (proc.etapaAtualId !== ultimaEtapa.id) {
            bloqueados.push(proc);
            return;
          }
        }
      }
      aplicadosIds.push(id);
    });
    if (aplicadosIds.length > 0) {
      const novosProcessos = processos.map((p) => {
        if (!aplicadosIds.includes(p.id)) return p;
        const oldMeta = statusMeta(p.status, statuses);
        const newMeta = statusMeta(newStatusId, statuses);
        const autoEvent = logAutoEvent(p, `Status alterado de "${oldMeta.label}" para "${newMeta.label}" (ação em lote).`);
        const historico = currentUser
          ? [
              ...(p.changeHistory || []),
              { campo: "status", valorAnterior: p.status, valorNovo: newStatusId, userId: currentUser.id, userName: currentUser.name, timestamp: new Date().toISOString() },
            ].slice(-200)
          : p.changeHistory;
        const patch = { status: newStatusId, events: [...p.events, autoEvent], changeHistory: historico };
        if (newStatusId !== "concluido" && p.concludedAt) patch.concludedAt = null;
        return { ...p, ...patch, updatedAt: new Date().toISOString() };
      });
      persist({ ...data, processos: novosProcessos });
    }
    return { aplicados: aplicadosIds.length, bloqueados };
  }

  // Item 8 — adicionar (nunca substituir) um responsável a vários processos de
  // uma vez. Aditivo de propósito: não arrisca apagar responsáveis que já
  // estavam atribuídos a cada processo individualmente.
  function adicionarResponsavelEmLote(ids, colaboradorId) {
    if (!colaboradorId) return { aplicados: 0 };
    let aplicados = 0;
    const novosProcessos = processos.map((p) => {
      if (!ids.includes(p.id)) return p;
      const atuais = Array.isArray(p.responsavelIds) ? p.responsavelIds : [];
      if (atuais.includes(colaboradorId)) return p;
      aplicados++;
      const historico = currentUser
        ? [
            ...(p.changeHistory || []),
            {
              campo: "responsavelIds",
              valorAnterior: atuais,
              valorNovo: [...atuais, colaboradorId],
              userId: currentUser.id,
              userName: currentUser.name,
              timestamp: new Date().toISOString(),
            },
          ].slice(-200)
        : p.changeHistory;
      return { ...p, responsavelIds: [...atuais, colaboradorId], changeHistory: historico, updatedAt: new Date().toISOString() };
    });
    if (aplicados > 0) persist({ ...data, processos: novosProcessos });
    return { aplicados };
  }

  // Item 11 — mapa de dependências. Vínculo EXPLÍCITO e manual (nunca
  // inferido): o usuário escolhe de qual processo este depende. É um campo
  // diferente de parentId (que é hierarquia de subprocesso) — dependência
  // aqui significa "este processo está bloqueado até o outro avançar".
  function setDependeDe(id, dependeDeProcessoId) {
    updateProcess(id, { dependeDeProcessoId: dependeDeProcessoId || null });
  }

  function addChecklistItem(id, text) {
    const trimmed = text.trim();
    if (!trimmed) return;
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    const item = { id: uid(), text: trimmed, done: false, deadline: null };
    updateProcess(id, { checklist: [...proc.checklist, item] });
  }
  function toggleChecklistItem(id, itemId) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    updateProcess(id, { checklist: proc.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)) });
  }
  function setChecklistDeadline(id, itemId, deadlineIso) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    updateProcess(id, { checklist: proc.checklist.map((c) => (c.id === itemId ? { ...c, deadline: deadlineIso } : c)) });
  }
  function deleteChecklistItem(id, itemId) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    updateProcess(id, { checklist: proc.checklist.filter((c) => c.id !== itemId) });
  }
  function enableChecklist(id) {
    updateProcess(id, { checklistEnabled: true });
  }
  function renameChecklist(id, name) {
    updateProcess(id, { checklistName: name });
  }
  function addChecklistPhoto(id, itemId, photo) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    updateProcess(id, {
      checklist: proc.checklist.map((c) => (c.id === itemId ? { ...c, photos: [...(c.photos || []), photo] } : c)),
    });
  }
  function removeChecklistPhoto(id, itemId, photoId) {
    const proc = processos.find((p) => p.id === id);
    if (!proc) return;
    updateProcess(id, {
      checklist: proc.checklist.map((c) => (c.id === itemId ? { ...c, photos: (c.photos || []).filter((ph) => ph.id !== photoId) } : c)),
    });
  }

  // Envia arquivos para o Drive, na subpasta "Andamento <numero>" do processo.
  async function enviarParaDrive(proc, numero, fileList) {
    const novos = [];
    const erros = [];
    let folderId = proc.driveFolderId || null;
    let folderUrl = proc.driveFolderUrl || null;
    for (const f of Array.from(fileList)) {
      try {
        const nome = (f.name || "arquivo").toLowerCase();
        const ehImagem = f.type.startsWith("image/") || /\.(jpe?g|png|gif|webp|heic|heif|bmp)$/.test(nome);
        if (!ehImagem && f.size > 15 * 1024 * 1024) {
          erros.push(`"${f.name}" é muito grande (máx. 15MB).`);
          continue;
        }
        let base64, mime, nomeFinal = f.name || "arquivo";
        if (ehImagem) {
          const dataUrl = await resizeImageFile(f, 2000, 0.85);
          base64 = dataUrlParaBase64(dataUrl);
          mime = "image/jpeg";
          nomeFinal = nomeFinal.replace(/\.[^.]+$/, "") + ".jpg";
        } else {
          base64 = await lerComoBase64(f);
          mime = f.type || "application/octet-stream";
        }
        const resp = await fetch(driveCfg.url, {
          method: "POST",
          body: JSON.stringify({
            token: driveCfg.token,
            processFolderId: folderId,
            processLabel: `${processNumberLabel(proc)} — ${proc.title}`,
            processNumber: proc.number || "",
            processTitle: proc.title || "",
            isSub: !!proc.parentId,
            andamento: numero,
            fileName: nomeFinal,
            mimeType: mime,
            dataBase64: base64,
          }),
        });
        const j = await resp.json();
        if (!j.ok) throw new Error(j.erro || "o Google recusou o envio");
        folderId = j.processFolderId;
        folderUrl = j.processFolderUrl;
        novos.push({ id: uid(), name: nomeFinal, type: ehImagem ? "image" : "file", drive: true, driveId: j.fileId, url: j.fileUrl });
      } catch (e) {
        erros.push(`Não consegui enviar "${f.name}" para o Drive: ${e.message || e}`);
      }
    }
    return { novos, erros, folderId, folderUrl };
  }

  async function handleAttachFiles(fileList) {
    setAttaching(true);
    setAttachError(null);
    try {
      const proc = processos.find((p) => p.id === selectedId);
      if (driveOk && proc) {
        const proxSeq = proc.events.length + 1;
        const numero = displayNumberFor([...proc.events, { seq: proxSeq, replyTo: replyingTo, kind: "evento" }], proxSeq);
        const r = await enviarParaDrive(proc, numero, fileList);
        if (r.novos.length) setPendingAttachments((prev) => [...prev, ...r.novos]);
        if (r.folderId && (r.folderId !== proc.driveFolderId || r.folderUrl !== proc.driveFolderUrl)) {
          updateProcess(proc.id, { driveFolderId: r.folderId, driveFolderUrl: r.folderUrl });
        }
        if (r.erros.length) setAttachError(r.erros.join(" "));
        return;
      }
      const { results, errors } = await filesToAttachments(fileList);
      if (results.length) setPendingAttachments((prev) => [...prev, ...results]);
      if (errors.length) setAttachError(errors.join(" "));
    } catch (e) {
      setAttachError(`Falha inesperada ao processar o arquivo: ${e?.message || e}`);
    } finally {
      setAttaching(false);
    }
  }

  // Anexa arquivos a um andamento que já existe.
  async function adicionarAnexosAoAndamento(seq, fileList) {
    const proc = processos.find((p) => p.id === selectedId);
    if (!proc || !driveOk) return "Conecte o Google Drive primeiro.";
    const r = await enviarParaDrive(proc, displayNumberFor(proc.events, seq), fileList);
    if (r.novos.length) {
      updateProcess(proc.id, {
        driveFolderId: r.folderId,
        driveFolderUrl: r.folderUrl,
        events: proc.events.map((e) => (e.seq === seq ? { ...e, attachments: [...(e.attachments || []), ...r.novos] } : e)),
      });
    }
    return r.erros.length ? r.erros.join(" ") : null;
  }

  function addSector(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const newSector = { id: uid(), name: trimmed };
    persist({ ...data, setores: [...setores, newSector] });
  }
  function renameSector(id, name) {
    const sector = setores.find((s) => s.id === id);
    if (sector?.fixed) return;
    persist({ ...data, setores: setores.map((s) => (s.id === id ? { ...s, name } : s)) });
  }
  function deleteSector(id) {
    const sector = setores.find((s) => s.id === id);
    if (sector?.fixed) {
      window.alert("Este setor é fixo e não pode ser removido.");
      return;
    }
    const next = {
      ...data,
      setores: setores.filter((s) => s.id !== id),
      processos: processos.map((p) => (p.sectorId === id ? { ...p, sectorId: null } : p)),
    };
    persist(next);
    if (filterSector === id) setFilterSector("todos");
  }
  function setSectorIcon(id, icon) {
    persist({ ...data, setores: setores.map((s) => (s.id === id ? { ...s, icon } : s)) });
  }
  function setSectorColor(id, color) {
    persist({ ...data, setores: setores.map((s) => (s.id === id ? { ...s, color } : s)) });
  }

  function addColaborador(name, cargo, email) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const novo = { id: uid(), name: trimmed, cargo: (cargo || "").trim(), email: (email || "").trim() };
    persist({ ...data, colaboradores: [...colaboradores, novo] });
  }
  function updateColaborador(id, patch) {
    persist({ ...data, colaboradores: colaboradores.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  }
  function deleteColaborador(id) {
    persist({ ...data, colaboradores: colaboradores.filter((c) => c.id !== id) });
  }

  async function attemptLogin(email, password) {
    setLoginError("");
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      // Se der certo, o useEffect que observa o estado de login (authUser + data.usuarios)
      // cuida do resto: checar bloqueio, aparelho de confiança, e liberar o acesso.
    } catch (e) {
      const codigo = e && e.code;
      if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found"].includes(codigo)) {
        setLoginError("E-mail ou senha incorretos.");
      } else if (codigo === "auth/too-many-requests") {
        setLoginError("Muitas tentativas erradas seguidas. Espere alguns minutos e tente de novo.");
      } else if (codigo === "auth/user-disabled") {
        setLoginError("Este usuário foi desativado.");
      } else if (codigo === "auth/invalid-email") {
        setLoginError("Digite um e-mail válido.");
      } else {
        setLoginError("Não foi possível entrar. Verifique sua internet e tente de novo.");
      }
      setBlockedUser(null);
    }
  }

  async function submitDeviceExplanation(explicacao) {
    if (!untrustedDeviceUser || !explicacao.trim()) return;
    await createDeviceRequestProcess(untrustedDeviceUser, getDeviceToken(), explicacao.trim());
  }

  async function requestPasswordRecovery(email) {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (e) {
      // Por segurança, não revelamos se o e-mail existe ou não no sistema — a mensagem
      // de sucesso é sempre a mesma, mesmo se o e-mail nem estiver cadastrado.
      if (e && e.code === "auth/invalid-email") {
        return { ok: false, message: "Digite um e-mail válido." };
      }
    }
    return { ok: true };
  }

  async function submitUnlockExplanation(explicacao) {
    if (!blockedUser || !explicacao.trim()) return;
    await createUnlockRequestProcess(blockedUser, explicacao.trim());
  }

  function logout() {
    // Troca pra tela de login na hora, sem esperar o Firebase confirmar —
    // senão sobra um instante em que a tela antiga (com o banner "Bom dia")
    // ainda está de pé por trás da troca, parecendo um fantasma na tela.
    setAuthUser(null);
    signOut(auth);
  }

  // Cria o usuário no Firebase Authentication (login de verdade) sem derrubar a sessão
  // do administrador que está cadastrando — usamos um "app" temporário e secundário do
  // Firebase só pra essa criação, e descartamos ele logo em seguida.
  function gerarSenhaTemporaria() {
    // Senha temporária curta e fácil de digitar (o admin vê e passa pra
    // pessoa por WhatsApp ou outro meio; ela pode trocar depois de entrar).
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem O/0/I/1 pra evitar confusão
    let out = "";
    for (let i = 0; i < 8; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  async function addUsuario(name, email) {
    const emailLimpo = email.trim().toLowerCase();
    const senhaTemporaria = gerarSenhaTemporaria();
    const nomeAppTemporario = `criacao-usuario-${Date.now()}`;
    const appTemporario = initializeApp(firebaseConfig, nomeAppTemporario);
    const authTemporario = getAuth(appTemporario);
    let credCriada = null;
    try {
      const cred = await createUserWithEmailAndPassword(authTemporario, emailLimpo, senhaTemporaria);
      credCriada = cred;
      const novo = { id: uid(), name: name.trim(), email: emailLimpo, authUid: cred.user.uid };
      // Grava o registro de forma GARANTIDA (espera confirmação de verdade do
      // Firestore) antes de considerar sucesso — se isso falhar, desfaz a
      // conta de login criada acima, pra nunca ficar uma "meia-conta" presa
      // (login existindo sem o sistema reconhecer a pessoa).
      await setUsuarioDoc(novo);
      // O e-mail de redefinição às vezes é bloqueado silenciosamente pelo
      // Gmail (domínio padrão do Firebase) — tenta mandar como um extra, mas
      // NÃO deixa isso derrubar o cadastro: a senha temporária abaixo é o
      // caminho garantido.
      try {
        await sendPasswordResetEmail(auth, emailLimpo);
      } catch (e2) {
        // silencioso — a senha temporária mostrada ao admin já resolve
      }
      return { ok: true, senhaTemporaria };
    } catch (e) {
      if (e && e.code === "auth/email-already-in-use") {
        return { ok: false, message: "Já existe uma conta com esse e-mail." };
      }
      if (credCriada) {
        try {
          await deleteUser(credCriada.user);
        } catch (e2) {
          // se nem isso der certo, ao menos não passamos a falsa impressão de sucesso
        }
      }
      return { ok: false, message: "Não foi possível criar o usuário. Confira o e-mail digitado e tente de novo." };
    } finally {
      await deleteApp(appTemporario);
    }
  }
  function updateUsuario(id, patch) {
    const usuarios = data.usuarios || [];
    persist({ ...data, usuarios: usuarios.map((u) => (u.id === id ? { ...u, ...patch } : u)) });
  }

  function unblockUsuario(id) {
    const usuarios = data.usuarios || [];
    const usuarioAlvo = usuarios.find((u) => u.id === id);
    persist({ ...data, usuarios: usuarios.map((u) => (u.id === id ? { ...u, blocked: false, blockedAt: null, blockedReason: null } : u)) });

    if (usuarioAlvo) {
      try {
        const emailAlvo = usuarioAlvo.email || (data.colaboradores.find((c) => c.name === usuarioAlvo.name) || {}).email;
        if (emailAlvo) {
          const mailto = buildMailto(
            ["alvo"],
            [{ id: "alvo", email: emailAlvo }],
            `Seu acesso foi liberado — Livro de Processos`,
            `Olá, ${usuarioAlvo.name},\n\nBoa notícia: seu acesso ao Livro de Processos foi liberado. Você já pode entrar normalmente com seu usuário e senha.\n\nEste e-mail foi enviado automaticamente pelo § Livro de Processos. Não responda esta mensagem — ela não é monitorada.\n\n§ Livro de Processos\nViergutz e Krueger Participações e Empreendimentos`
          );
          if (mailto) window.open(mailto, "_blank");
          logEmailQueued(`Seu acesso foi liberado — Livro de Processos`, emailAlvo);
        }
      } catch (e) {
        // silencioso
      }
    }
  }

  function deleteUsuario(id) {
    const usuarios = data.usuarios || [];
    persist({ ...data, usuarios: usuarios.filter((u) => u.id !== id) });
    if (currentUserId === id) logout();
  }

  function addAssunto(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const assuntos = data.assuntos || [];
    persist({ ...data, assuntos: [...assuntos, { id: uid(), name: trimmed }] });
  }
  function renameAssunto(id, name) {
    const assuntos = data.assuntos || [];
    persist({ ...data, assuntos: assuntos.map((a) => (a.id === id ? { ...a, name } : a)) });
  }
  function deleteAssunto(id) {
    const assuntos = data.assuntos || [];
    persist({
      ...data,
      assuntos: assuntos.filter((a) => a.id !== id),
      processos: processos.map((p) => (p.assuntoId === id ? { ...p, assuntoId: null } : p)),
    });
    if (filterAssunto === id) setFilterAssunto("todos");
  }
  function setProcessoAssunto(id, assuntoId) {
    updateProcess(id, { assuntoId: assuntoId || null });
  }

  function addStatus(label) {
    const trimmed = label.trim();
    if (!trimmed) return;
    const novo = { id: uid(), label: trimmed, color: COLOR_PRESETS[statuses.length % COLOR_PRESETS.length] };
    persist({ ...data, statuses: [...statuses, novo] });
  }
  function updateStatus(id, patch) {
    const st = statuses.find((s) => s.id === id);
    if (st?.fixed && patch.label !== undefined) return;
    persist({ ...data, statuses: statuses.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  }
  function deleteStatus(id) {
    const st = statuses.find((s) => s.id === id);
    if (st?.fixed) {
      window.alert("Este status é fixo (usado pelo fluxo de orçamento/decisão) e não pode ser removido.");
      return;
    }
    if (statuses.length <= 1) {
      window.alert("É preciso manter ao menos um status.");
      return;
    }
    const fallback = statuses.find((s) => s.id !== id);
    const next = {
      ...data,
      statuses: statuses.filter((s) => s.id !== id),
      processos: processos.map((p) => (p.status === id ? { ...p, status: fallback.id } : p)),
    };
    persist(next);
    if (filterStatus === id) setFilterStatus("todos");
  }

  const sortedByRecent = [...processos].filter((p) => !p.deletedAt).sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  // App "Processos Pessoais": aqui só existem os processos pessoais.
  const visibleProcessos = sortedByRecent.filter((p) => !p.archived && p.classification === "pessoal");
  const pessoaisProcessos = sortedByRecent.filter((p) => !p.archived && p.classification === "pessoal");
  const pendingAttentionCount = visibleProcessos.filter((p) => {
    const flags = getListHighlightFlags(p, Date.now());
    return flags.isOverdue || flags.isPaused || flags.isStale;
  }).length;
  const archivedProcessos = sortedByRecent.filter((p) => p.archived);
  const aguardandoProcessos = visibleProcessos.filter((p) => (p.events || []).length === 0);
  const aguardandoCount = aguardandoProcessos.length;

  // Item pedido pelo usuário: alerta luminoso pra Elia Krueger — pisca pra
  // todo mundo até ela mesma assumir um compromisso ativo de resolver (não
  // basta mais só abrir a tela e dar uma olhada passivamente).
  const eliaColaboradora = colaboradores.find((c) => c.name && c.name.toLowerCase().includes("elia"));
  const eliaAlertaCount = eliaColaboradora
    ? visibleProcessos.reduce((total, p) => {
        return (
          total +
          p.events.filter((e) => {
            if (e.kind !== "evento" || e.assignedToId !== eliaColaboradora.id) return false;
            if (e.status === "realizado" || e.status === "nao_sera_realizado" || e.status === "nao_realizado") return false;
            if (p.events.some((resp) => resp.replyTo === e.seq)) return false;
            return !e.compromissoAssumidoEm;
          }).length
        );
      }, 0)
    : 0;
  const trashedProcessos = processos
    .filter((p) => p.deletedAt)
    .sort((a, b) => new Date(b.deletedAt) - new Date(a.deletedAt));

  function matchesActiveFilters(p) {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.number.toLowerCase().includes(q) ||
      (p.responsible || "").toLowerCase().includes(q) ||
      p.events.some((e) => (e.description || "").replace(/<[^>]*>/g, " ").toLowerCase().includes(q));
    const matchesStatus = filterStatus === "todos" || p.status === filterStatus;
    const matchesSector = filterSector === "todos" || (filterSector === NONE_SECTOR ? !p.sectorId : p.sectorId === filterSector);
    const matchesAssunto = filterAssunto === "todos" || (filterAssunto === NONE_SECTOR ? !p.assuntoId : p.assuntoId === filterAssunto);
    return matchesSearch && matchesStatus && matchesSector && matchesAssunto;
  }
  const filtered = visibleProcessos.filter(matchesActiveFilters);

  return (
    <div className="vk-app" style={styles.app}>
      <style>{fontImports + printStyles + layoutFixStyles}</style>

      {isMobile && sidebarOpen && <div style={styles.overlay} onClick={() => setSidebarOpen(false)} />}

      {!isMobile && sidebarCollapsed && (
        <button className="no-print" style={styles.expandSidebarBtn} onClick={() => setSidebarCollapsed(false)} title="Mostrar barra lateral">
          <ChevronRight size={16} />
        </button>
      )}

      <aside
        className="no-print vk-side"
        style={{
          ...styles.sidebar,
          ...(isMobile
            ? {
                position: "fixed",
                top: 0,
                bottom: 0,
                left: 0,
                zIndex: 45,
                transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)",
                transition: "transform 0.22s ease",
                boxShadow: sidebarOpen ? "0 0 24px rgba(0,0,0,0.25)" : "none",
                width: "82vw",
                maxWidth: 320,
              }
            : sidebarCollapsed
            ? { width: 0, minWidth: 0, padding: 0, border: "none", overflow: "hidden" }
            : {}),
        }}
      >
        <div style={styles.sidebarHeader}>
          <div style={styles.brandRow}>
            <div style={styles.brandMark}>§</div>
            <div>
              <div style={{ ...styles.brandTitle, color: "#fff" }}>Processos Pessoais</div>
              <div style={{ ...styles.brandSub, color: "#A7F3D0" }}>{visibleProcessos.length} ativos</div>
            </div>
            {isMobile ? (
              <button style={{ ...styles.iconBtn, marginLeft: "auto", background: "rgba(255,255,255,0.16)", color: "#fff" }} onClick={() => setSidebarOpen(false)}>
                <X size={16} />
              </button>
            ) : (
              <button style={{ ...styles.iconBtn, marginLeft: "auto", background: "rgba(255,255,255,0.16)", color: "#fff" }} onClick={() => setSidebarCollapsed(true)} title="Minimizar barra lateral">
                <ChevronLeft size={16} />
              </button>
            )}
          </div>
          <button className="vk-keep" style={styles.newBtn} onClick={() => setShowNewModal(true)}>
            <Plus size={15} strokeWidth={2.5} />
            Novo processo
          </button>
          <button style={styles.quickSearchTriggerBtn} onClick={() => setShowQuickSearch(true)}>
            <Search size={14} />
            Buscar <span style={styles.quickSearchKbd}>Ctrl+K</span>
          </button>
          {currentUser && (
            <div style={{ position: "relative" }}>
              <button
                style={{ ...styles.quickSearchTriggerBtn, justifyContent: "center" }}
                onClick={() => setShowNotifPanel((v) => !v)}
                title="Notificações"
              >
                <Bell size={14} />
                Notificações {notificacoesNaoLidas.length > 0 ? `(${notificacoesNaoLidas.length})` : ""}
              </button>
              {showNotifPanel && (
                <div
                  className="vk-keep"
                  style={{
                    position: "absolute",
                    top: "100%",
                    left: 0,
                    right: 0,
                    zIndex: 50,
                    background: SURFACE,
                    border: `1px solid ${BORDER}`,
                    borderRadius: 10,
                    boxShadow: "0 8px 24px rgba(0,0,0,0.15)",
                    maxHeight: 360,
                    overflowY: "auto",
                    marginTop: 4,
                  }}
                >
                  {notificacoes.length === 0 && <div style={{ ...styles.emptySmall, padding: 14 }}>Nenhuma notificação no momento.</div>}
                  {notificacoes.map((n) => {
                    const lida = !!notificacoesLidasMinhas[n.id];
                    const corTom = { danger: DANGER, warning: WARNING_ORANGE, purple: "#6D28D9", success: SUCCESS_GREEN }[n.tone] || MUTED;
                    return (
                      <button
                        key={n.id}
                        onClick={() => abrirNotificacao(n)}
                        style={{
                          display: "block",
                          width: "100%",
                          textAlign: "left",
                          padding: "10px 12px",
                          borderBottom: `1px solid ${BORDER}`,
                          background: lida ? "transparent" : "rgba(18, 161, 80, 0.05)",
                          cursor: "pointer",
                        }}
                      >
                        <div style={{ fontSize: 13, fontWeight: 600, color: corTom }}>{n.title}</div>
                        <div style={{ fontSize: 13, color: INK, marginTop: 2 }}>{n.detail}</div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {currentUser && (
          <div style={styles.currentUserRow}>
            <span style={styles.brandSub}>Logado como {currentUser.name}</span>
            <button style={styles.logoutBtn} onClick={logout}>
              Sair
            </button>
          </div>
        )}

        {meusFavoritosMenu.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: "0 2px 10px" }}>
            {meusFavoritosMenu.map((viewId) => {
              const item = MENU_FAVORITAVEIS.find((m) => m.id === viewId);
              if (!item) return null;
              return (
                <button
                  key={viewId}
                  style={{ ...styles.filterChip, fontSize: 12 }}
                  onClick={() => {
                    setView(viewId);
                    setSelectedId(null);
                  }}
                >
                  ⭐ {item.label}
                </button>
              );
            })}
          </div>
        )}
        {currentUser && (
          <button
            style={{ ...styles.sidebarLink, fontSize: 13, color: MUTED, marginBottom: 6 }}
            onClick={() => setShowFavoritosModal(true)}
          >
            Gerenciar favoritos do menu
          </button>
        )}

        <div
          style={{
            ...styles.sidebarLinksCol,
            background: "rgba(18, 161, 80, 0.05)",
            borderRadius: 10,
            padding: 6,
            gap: 2,
          }}
        >
          <button
            style={{
              ...styles.sidebarLink,
              fontSize: 15,
              fontWeight: 700,
              color: "#fff",
              background: "linear-gradient(120deg, #04241A, #0B5D3F 60%, #12A150)",
              border: view === "semana" ? "2px solid #C9993A" : "2px solid transparent",
              boxShadow: "0 3px 8px rgba(18, 161, 80,0.3)",
              marginBottom: 4,
              display: "none",
            }}
            onClick={() => {
              setView("semana");
              setSelectedId(null);
            }}
          >
            <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>🗓️</span> Processos da Semana
            {minhaSemana && (minhaSemana.itens || []).filter((x) => !x.feito).length > 0 && (
              <span style={{ marginLeft: "auto", background: "#C9993A", color: "#000", borderRadius: 20, padding: "1px 9px", fontSize: 12, fontWeight: 800 }}>
                {(minhaSemana.itens || []).filter((x) => !x.feito).length}
              </span>
            )}
          </button>
          <button
            style={{
              ...styles.sidebarLink,
              fontSize: 15,
              fontWeight: 700,
              color: "#fff",
              background: "linear-gradient(120deg, #04241A, #0B5D3F 60%, #12A150)",
              border: view === "pauta" ? "2px solid #C9993A" : "2px solid transparent",
              boxShadow: "0 3px 8px rgba(18, 161, 80,0.3)",
              marginBottom: 4,
              display: "none",
            }}
            onClick={() => {
              setView("pauta");
              setSelectedId(null);
            }}
          >
            <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>💬</span> Pauta de Reunião
            {pautaItens.length > 0 && (
              <span style={{ marginLeft: "auto", background: "#C9993A", color: "#000", borderRadius: 20, padding: "1px 9px", fontSize: 12, fontWeight: 700 }}>
                {pautaItens.length}
              </span>
            )}
          </button>
          <button
            style={{
              ...styles.sidebarLink,
              fontSize: 15,
              fontWeight: 700,
              color: "#fff",
              background: "linear-gradient(120deg, #04241A, #0B5D3F 60%, #12A150)",
              border: view === "executar" ? "2px solid #C9993A" : "2px solid transparent",
              boxShadow: "0 3px 8px rgba(18, 161, 80,0.3)",
              marginBottom: 4,
              display: "none",
            }}
            onClick={() => {
              setView("executar");
              setSelectedId(null);
            }}
          >
            <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>▶️</span> Andamento a Executar
            {execAbertos > 0 && (
              <span style={{ marginLeft: "auto", background: "#C9993A", color: "#000", borderRadius: 20, padding: "1px 9px", fontSize: 12, fontWeight: 700 }}>
                {execAbertos}
              </span>
            )}
          </button>

          <button
className="sb-item" data-sb="painel"
            style={{ ...(view === "painel" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15 }}
            onClick={() => {
              setView("painel");
              setSelectedId(null);
            }}
          >
            <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>📊</span> Painel
          </button>
          <button
className="sb-item" data-sb="dependencias"
            style={{ ...(view === "dependencias" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15, display: "none" }}
            onClick={() => {
              setView("dependencias");
              setSelectedId(null);
            }}
          >
            <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>🔗</span> Mapa de Dependências
          </button>
          <button
className="sb-item" data-sb="agenda"
            style={{ ...(view === "agenda" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15, display: "none" }}
            onClick={() => {
              setView("agenda");
              setSelectedId(null);
            }}
          >
            <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>🗓️</span> Agenda Operacional
          </button>
          <button
className="sb-item" data-sb="atividade"
            style={{ ...(view === "atividade" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15 }}
            onClick={() => {
              setView("atividade");
              setSelectedId(null);
            }}
          >
            <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>⚡</span> Atividade recente
          </button>
          <button
className="sb-item" data-sb="aguardando"
            style={{ ...(view === "aguardando" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15 }}
            onClick={() => {
              setView("aguardando");
              setSelectedId(null);
            }}
          >
            <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>⏳</span> Aguardando {aguardandoCount > 0 ? `(${aguardandoCount})` : ""}
          </button>
          {(() => {
            const activeFilterCount = [filterStatus !== "todos", filterSector !== "todos", filterAssunto !== "todos", search.trim() !== ""].filter(
              Boolean
            ).length;
            return (
              <button
                className="sb-item"
                style={{ ...styles.sidebarLink, fontSize: 15, justifyContent: "space-between" }}
                onClick={() => setShowFiltersPanel(true)}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>🔎</span> Filtros
                </span>
                {activeFilterCount > 0 && <span style={styles.pendingBadge}>{activeFilterCount}</span>}
              </button>
            );
          })()}
          <button
className="sb-item" data-sb="pessoais"
            style={{ ...(view === "pessoais" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15, display: "none" }}
            onClick={() => {
              setView("pessoais");
              setSelectedId(null);
            }}
          >
            <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>👤</span> Processos Pessoais {pessoaisProcessos.length > 0 ? `(${pessoaisProcessos.length})` : ""}
          </button>
          <button
className="sb-item" data-sb="acessos"
            style={{ ...(view === "acessos" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15 }}
            onClick={() => {
              setView("acessos");
              setSelectedId(null);
            }}
          >
            <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>🔑</span> Acessos
          </button>
          <button
className="sb-item" data-sb="documentos"
            style={{ ...(view === "documentos" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15 }}
            onClick={() => {
              setView("documentos");
              setSelectedId(null);
            }}
          >
            <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>📁</span> Documentos
          </button>
          {currentUser && currentUser.role === "admin" && (
            <button
className="sb-item" data-sb="admin"
              style={{ ...(view === "admin" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15 }}
              onClick={() => {
                setView("admin");
                setSelectedId(null);
              }}
            >
              <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>🛡️</span> Administrador
            </button>
          )}
          {currentUser && currentUser.role === "admin" && (
            <button
className="sb-item" data-sb="modelos"
              style={{ ...(view === "modelos" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15, display: "none" }}
              onClick={() => {
                setView("modelos");
                setSelectedId(null);
              }}
            >
              <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>📐</span> Modelos de Processo
            </button>
          )}
          {currentUser && ciNivelDe(currentUser, ciNormalizar(data.inteligencia)) !== "nenhum" && (
            <button
className="sb-item" data-sb="concorrentes"
              style={{ ...(view === "concorrentes" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15, display: "none" }}
              onClick={() => {
                setView("concorrentes");
                setSelectedId(null);
              }}
            >
              <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>🕵️</span> Inteligência Competitiva
            </button>
          )}
          {currentUser && currentUser.role === "admin" && (
            <button
className="sb-item" data-sb="inconsistencias"
              style={{ ...(view === "inconsistencias" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15, display: "none" }}
              onClick={() => {
                setView("inconsistencias");
                setSelectedId(null);
              }}
            >
              <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>⚠️</span> Inconsistências {achadosInconsistencias.length > 0 ? `(${achadosInconsistencias.length})` : ""}
            </button>
          )}
          {currentUser && currentUser.role === "admin" && (
            <button
className="sb-item" data-sb="riscos"
              style={{ ...(view === "riscos" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15, display: "none" }}
              onClick={() => {
                setView("riscos");
                setSelectedId(null);
              }}
            >
              <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>🚨</span> Riscos Operacionais
            </button>
          )}
          {currentUser && currentUser.role === "admin" && (
            <button
className="sb-item" data-sb="regras"
              style={{ ...(view === "regras" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15, display: "none" }}
              onClick={() => {
                setView("regras");
                setSelectedId(null);
              }}
            >
              <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>🤖</span> Regras Automáticas
            </button>
          )}
          {currentUser && currentUser.role === "admin" && (
            <button
className="sb-item" data-sb="distribuicao"
              style={{ ...(view === "distribuicao" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15, display: "none" }}
              onClick={() => {
                setView("distribuicao");
                setSelectedId(null);
              }}
            >
              <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>👥</span> Distribuição de Trabalho
            </button>
          )}
          {currentUser && currentUser.role === "admin" && (
            <button
className="sb-item" data-sb="comparacao"
              style={{ ...(view === "comparacao" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15, display: "none" }}
              onClick={() => {
                setView("comparacao");
                setSelectedId(null);
              }}
            >
              <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>📈</span> Comparação de Períodos
            </button>
          )}
          <button
className="sb-item" data-sb="arquivo"
            style={{ ...(view === "arquivo" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15 }}
            onClick={() => {
              setView("arquivo");
              setSelectedId(null);
            }}
          >
            <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>🗄️</span> Arquivo {archivedProcessos.length > 0 ? `(${archivedProcessos.length})` : ""}
          </button>
          <button
className="sb-item" data-sb="lixeira"
            style={{ ...(view === "lixeira" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15 }}
            onClick={() => {
              setView("lixeira");
              setSelectedId(null);
            }}
          >
            <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>🗑️</span> Lixeira {trashedProcessos.length > 0 ? `(${trashedProcessos.length})` : ""}
          </button>
          <button
className="sb-item" data-sb="manual"
            style={{ ...(view === "manual" ? styles.sidebarLinkActive : styles.sidebarLink), fontSize: 15 }}
            onClick={() => {
              setView("manual");
              setSelectedId(null);
            }}
          >
            <span style={{ width: 28, fontSize: 21, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>📖</span> Manual do Sistema
          </button>
        </div>

        <div style={styles.backupRow}>
          <BackupExportLink data={data} />
          <BulkExportLink processos={visibleProcessos} statuses={statuses} setores={setores} label={`Exportar processos (${visibleProcessos.length})`} />
        </div>
      </aside>

      <main style={styles.main}>
      <ErrorBoundary>
        {!selected && !setorViewId && <HeroBanner currentUser={currentUser} />}
        {!selected && (
        <div className="no-print" style={styles.topBar}>
          {isMobile && (
            <button style={styles.menuBtn} onClick={() => setSidebarOpen(true)}>
              <Menu size={18} />
            </button>
          )}
          {isMobile && (
            <button style={styles.topBarSearchBtn} onClick={() => setShowQuickSearch(true)}>
              <Search size={15} />
              Buscar processo…
            </button>
          )}
          <div style={styles.viewToggle}>
            <button
              style={{ ...(view === "demandas" ? styles.toggleBtnActive : styles.toggleBtn), display: "none" }}
              className={eliaAlertaCount > 0 ? "elia-attention" : ""}
              onClick={() => {
                setView("demandas");
                setSelectedId(null);
              }}
            >
              <Users size={14} /> Elia Krueger {eliaAlertaCount > 0 ? `(${eliaAlertaCount})` : ""}
            </button>
            <button
              style={{ ...(view === "setores" ? styles.toggleBtnActive : styles.toggleBtn), display: "none" }}
              onClick={() => {
                setView("setores");
                setSetorViewId(null);
                setSelectedId(null);
              }}
            >
              <Folder size={14} /> Setores
            </button>
            <button style={view === "lista" ? styles.toggleBtnActive : styles.toggleBtn} onClick={() => setView("lista")}>
              <ListIcon size={14} /> Processos
              {pendingAttentionCount > 0 && <span style={styles.pendingBadge}>{pendingAttentionCount}</span>}
            </button>
          </div>
          {saveError && (
            <div style={styles.saveError}>
              <AlertCircle size={13} />
              <span>
                Não foi possível salvar{saveError.sizeKB ? ` (dados: ${saveError.sizeKB}KB)` : ""}: {saveError.message || "erro desconhecido"}. Tentando de novo automaticamente…
              </span>
              <button
                style={styles.retrySaveBtn}
                onClick={() => pendingSaveRef.current && writeToStorage(pendingSaveRef.current)}
              >
                Tentar agora
              </button>
            </div>
          )}
          {isAdmin && orcamentoSyncErrors.length > 0 && (
            <div style={{ ...styles.saveError, flexDirection: "column", alignItems: "flex-start" }}>
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <AlertCircle size={13} />
                Falha ao sincronizar com o Livro Caixa ({orcamentoSyncErrors.length}) — nada foi perdido, mas o aviso automático
                ainda não chegou no processo. Vai tentar de novo sozinho quando houver conexão.
              </span>
              {orcamentoSyncErrors.map((msg, i) => (
                <span key={i} style={{ fontSize: 12, color: MUTED, marginLeft: 19 }}>
                  {msg}
                </span>
              ))}
            </div>
          )}
          {isAdmin && pedidosAcao.map((pedido) => (
            <div key={pedido.id} style={{ ...styles.saveError, background: TINT, color: INK, borderColor: BORDER, flexWrap: "wrap" }}>
              <AlertCircle size={13} />
              <span>
                <strong>Pedido de ação do Planejamento Estratégico</strong> ({pedido.prioridade || "—"}): "{pedido.titulo || "—"}"
                {pedido.criadoPor?.nome ? ` · pedido por ${pedido.criadoPor.nome}` : ""}
                {pedido.observacao ? ` · "${pedido.observacao}"` : ""}
              </span>
              <button
                style={styles.retrySaveBtn}
                disabled={criandoPedidoAcaoId === pedido.id}
                onClick={async () => {
                  if (!window.confirm(`Criar um processo a partir deste pedido?\n\n${pedido.titulo}\n\n${pedido.descricao || ""}`)) return;
                  setCriandoPedidoAcaoId(pedido.id);
                  try {
                    const proc = await criarProcessoDePedidoAcao(pedido);
                    setSelectedId(proc.id);
                    setView("lista");
                  } catch (err) {
                    alert(err.message || "Não foi possível criar o processo.");
                  } finally {
                    setCriandoPedidoAcaoId(null);
                  }
                }}
              >
                {criandoPedidoAcaoId === pedido.id ? "Criando…" : "Criar processo"}
              </button>
              <button
                style={styles.retrySaveBtn}
                disabled={criandoPedidoAcaoId === pedido.id}
                onClick={async () => {
                  const motivo = window.prompt("Por que este pedido será recusado? (o motivo fica registrado)");
                  if (motivo === null) return;
                  if (!motivo.trim()) { alert("Escreva o motivo da recusa."); return; }
                  setCriandoPedidoAcaoId(pedido.id);
                  try {
                    await responderPedidoAcao(pedido.id, { status: "recusado", motivoRecusa: motivo.trim(), decididoPor: currentUser?.email || currentUser?.name || "" });
                  } catch (err) {
                    alert("Não consegui registrar a recusa — tente de novo.");
                  } finally {
                    setCriandoPedidoAcaoId(null);
                  }
                }}
              >
                Recusar
              </button>
            </div>
          ))}
          {osPendentesVK.filter((p) => p.status === "pendente").map((pedido) => (
            <div key={pedido.id} style={{ ...styles.saveError, background: TINT, color: INK, borderColor: BORDER }}>
              <AlertCircle size={13} />
              <span>
                {rotuloPedidoVK(pedido).rotulo} <strong>{rotuloPedidoVK(pedido).numero || "—"}</strong> {pedido._col === "pedidos_caixa" ? "do Livro Caixa" : "do VK Industrial"} pediu abertura de processo: "{rotuloPedidoVK(pedido).titulo || "—"}"
                {pedido.local ? ` (${pedido.local})` : ""}
                {pedido.valorEstimado ? ` · custo estimado R$ ${Number(pedido.valorEstimado).toFixed(2)}` : ""}
              </span>
              <button
                style={styles.retrySaveBtn}
                disabled={criandoProcessoOSId === pedido.id}
                onClick={async () => {
                  setCriandoProcessoOSId(pedido.id);
                  try {
                    const proc = await criarProcessoDeOSPendente(pedido);
                    setSelectedId(proc.id);
                    setView("lista");
                  } catch (err) {
                    alert(err.message || "Não foi possível criar o processo.");
                  } finally {
                    setCriandoProcessoOSId(null);
                  }
                }}
              >
                {criandoProcessoOSId === pedido.id ? "Criando…" : "Criar processo"}
              </button>
            </div>
          ))}
        </div>
        )}

        {selected ? (
          <ProcessDetail
            processo={selected}
            processos={processos}
            setores={setores}
            statuses={statuses}
            colaboradores={colaboradores}
            currentUser={currentUser}
            onBack={backToBoard}
            onAbrirOportunidade={
              selected.origemCI && currentUser && ciNivelDe(currentUser, ciNormalizar(data.inteligencia)) !== "nenhum"
                ? () => { setSelectedId(null); setView("concorrentes"); setCiFoco({ aba: "oportunidades", oportunidadeId: selected.origemCI.oportunidadeId, nonce: Date.now() }); }
                : undefined
            }
            onUpdate={(patch) => updateProcess(selected.id, patch)}
            onChangeStatus={(status) => changeProcessStatus(selected.id, status)}
            onChangeDueDate={(date) => changeProcessDueDate(selected.id, date)}
            onChangeClassification={(c) => changeProcessClassification(selected.id, c)}
            assuntos={data.assuntos || []}
            onSetAssunto={(assuntoId) => setProcessoAssunto(selected.id, assuntoId)}
            onAnularDecisao={(seq) => anularDecisao(selected.id, seq)}
            onAprovarRejeitar={(seq, decisao) => aprovarRejeitarResposta(selected.id, seq, decisao)}
            onResponderEncaminhamento={(seq, itemId, resposta) => responderEncaminhamento(selected.id, seq, itemId, resposta)}
            pendingEncItem={pendingEncItem}
            setPendingEncItem={setPendingEncItem}
            onDelete={() => deleteProcess(selected.id)}
            onTransferSector={(toId) => transferSector(selected.id, toId)}
            onUpdateEventStatus={(seq, status) => updateEventStatus(selected.id, seq, status)}
            onUpdateEventDescription={(seq, description) => updateEventDescription(selected.id, seq, description)}
            onUpdateEventFields={(seq, patch) => updateEventFields(selected.id, seq, patch)}
            onRequestPrereqPicker={(seq) => setSelectPrereqPrompt({ processId: selected.id, seq })}
            onRequestAcompanhamentoNota={(seq, notaAtual) => {
              setAcompanhamentoPrompt({ processId: selected.id, seq });
              setAcompanhamentoNotaDraft(notaAtual || "");
            }}
            onRegisterVote={(seq, colaboradorId, voto) => registerVote(selected.id, seq, colaboradorId, voto)}
            onEnviarPesquisasParaAprovacao={(seq) => enviarPesquisasParaAprovacao(selected.id, seq)}
            onRegistrarCompra={(seq, dados) => registrarCompra(selected.id, seq, dados)}
            onDevolverRemessa={(seq, resposta) => devolverRemessa(selected.id, seq, resposta)}
            onAbrirDevolucao={(seq) => setDevolucaoPrompt({ processId: selected.id, seq })}
            execSelecionados={execSel.processId === selected.id ? execSel.seqs : []}
            execNaLista={((minhaExecucao.itens || []).find((i) => i.id === selected.id) || {}).seqs || []}
            onToggleExec={(seq) => toggleExecSel(selected.id, seq)}
            onBotarExecutar={botarParaExecutar}
            onLimparExec={() => setExecSel({ processId: null, seqs: [] })}
            pautaDoProcesso={pautaItens.filter((i) => i.processId === selected.id)}
            onColocarPauta={(seqs) => setPautaModal({ processId: selected.id, seqs: seqs || [] })}
            onUpdateFrozenDeadline={(seq, newDeadlineIso) => updateFrozenDeadline(selected.id, seq, newDeadlineIso)}
            onDeleteEvent={(seq) => deleteEvent(selected.id, seq)}
            processTemplates={data.processTemplates || []}
            onAvancarEtapa={() => avancarEtapa(selected.id)}
            onDevolverEtapa={() => devolverEtapa(selected.id)}
            onRegistrarCausaAtraso={(seq, causaId, causaOutroTexto) => registrarCausaAtraso(selected.id, seq, causaId, causaOutroTexto)}
            onConcluir={() => concluirProcesso(selected.id)}
            onSetArchived={(archived) => setArchived(selected.id, archived)}
            onSetParent={(parentId) => setParent(selected.id, parentId)}
            onSetDependeDe={(depId) => setDependeDe(selected.id, depId)}
            onUnlinkSubprocess={(childId) => setParent(childId, null)}
            onRequestRemessa={(seq) => setRemessaExistentePrompt({ processId: selected.id, seq })}
            onRequestRemessaEncaminhamento={(decisionSeq, itemId, texto) =>
              setRemessaExistentePrompt({ processId: selected.id, seq: decisionSeq, textoOverride: texto })
            }
            onAddChecklistItem={(text) => addChecklistItem(selected.id, text)}
            onToggleChecklistItem={(itemId) => toggleChecklistItem(selected.id, itemId)}
            onSetChecklistDeadline={(itemId, deadline) => setChecklistDeadline(selected.id, itemId, deadline)}
            onDeleteChecklistItem={(itemId) => deleteChecklistItem(selected.id, itemId)}
            onRenameChecklist={(name) => renameChecklist(selected.id, name)}
            onEnableChecklist={() => enableChecklist(selected.id)}
            composerVersion={composerVersion}
            setComposerVersion={setComposerVersion}
            onAddChecklistPhoto={(itemId, photo) => addChecklistPhoto(selected.id, itemId, photo)}
            onRemoveChecklistPhoto={(itemId, photoId) => removeChecklistPhoto(selected.id, itemId, photoId)}
            onSelectProcess={selectProcess}
            newEventText={newEventText}
            setNewEventText={setNewEventText}
            newEventStatus={newEventStatus}
            setNewEventStatus={setNewEventStatus}
            newEventAcompanhamentoNota={newEventAcompanhamentoNota}
            setNewEventAcompanhamentoNota={setNewEventAcompanhamentoNota}
            newEventSetStatus={newEventSetStatus}
            setNewEventSetStatus={setNewEventSetStatus}
            newEventType={newEventType}
            setNewEventType={setNewEventType}
            markProcessConcluded={markProcessConcluded}
            setMarkProcessConcluded={setMarkProcessConcluded}
            newEventBanDays={newEventBanDays}
            setNewEventBanDays={setNewEventBanDays}
            newEventApproveDevice={newEventApproveDevice}
            setNewEventApproveDevice={setNewEventApproveDevice}
            newEventDeadline={newEventDeadline}
            setNewEventDeadline={setNewEventDeadline}
            newEventPause={newEventPause}
            setNewEventPause={setNewEventPause}
            newEncaminhamentos={newEncaminhamentos}
            setNewEncaminhamentos={setNewEncaminhamentos}
            newEventAssignedTo={newEventAssignedTo}
            setNewEventAssignedTo={setNewEventAssignedTo}
            newEventIsPedidoResposta={newEventIsPedidoResposta}
            setNewEventIsPedidoResposta={setNewEventIsPedidoResposta}
            replyFulfillment={replyFulfillment}
            setReplyFulfillment={setReplyFulfillment}
            replyPartialStatus={replyPartialStatus}
            setReplyPartialStatus={setReplyPartialStatus}
            newEventFornecedor={newEventFornecedor}
            setNewEventFornecedor={setNewEventFornecedor}
            newEventAtivoNome={newEventAtivoNome}
            newEventOrdem={newEventOrdem}
            setNewEventOrdem={setNewEventOrdem}
            ativosCatalogo={data.ativosCatalogo || []}
            lancamentosCatalogo={data.lancamentosCatalogo || []}
            onSetAtivosVinculados={salvarAtivosVinculados}
            setNewEventAtivoNome={setNewEventAtivoNome}
            newEventPatrimonioAcao={newEventPatrimonioAcao}
            setNewEventPatrimonioAcao={setNewEventPatrimonioAcao}
            newEventVotantesIds={newEventVotantesIds}
            setNewEventVotantesIds={setNewEventVotantesIds}
            newEventValor={newEventValor}
            setNewEventValor={setNewEventValor}
            newOptionLoja={newOptionLoja}
            setNewOptionLoja={setNewOptionLoja}
            newOptionPreco={newOptionPreco}
            setNewOptionPreco={setNewOptionPreco}
            newOptionLink={newOptionLink}
            setNewOptionLink={setNewOptionLink}
            newOrcamentoItens={newOrcamentoItens}
            setNewOrcamentoItens={setNewOrcamentoItens}
            orcamentosLivroCaixa={orcamentosLivroCaixa}
            replyingTo={replyingTo}
            setReplyingTo={setReplyingTo}
            pendingAttachments={pendingAttachments}
            setPendingAttachments={setPendingAttachments}
            attaching={attaching}
            attachError={attachError}
            onAttachFiles={handleAttachFiles}
            driveOk={driveOk}
            onAddAttachments={adicionarAnexosAoAndamento}
            isAdmin={isAdmin}
            onConfigDrive={() => setDriveModalAberto(true)}
            newEventDriveLink={newEventDriveLink}
            setNewEventDriveLink={setNewEventDriveLink}
            newEventLinkUrl={newEventLinkUrl}
            setNewEventLinkUrl={setNewEventLinkUrl}
            newEventLinkPreview={newEventLinkPreview}
            setNewEventLinkPreview={setNewEventLinkPreview}
            newEventLinkLoading={newEventLinkLoading}
            newEventLinkError={newEventLinkError}
            showLinkInput={showLinkInput}
            setShowLinkInput={setShowLinkInput}
            onBuscarPreviaLink={buscarPreviaLink}
            onAddEvent={() => addEvent(selected.id)}
            clockTick={clockTick}
            highlightEventSeq={highlightEventSeq}
          />
        ) : view === "pauta" ? (
          <PautaView
            processos={visibleProcessos}
            statuses={statuses}
            itens={pautaItens}
            onSelect={selectProcess}
            onTirar={tirarDaPauta}
            onConcluir={(id) => setPautaConcluirId(id)}
          />
        ) : view === "executar" ? (
          <ExecutarView
            processos={visibleProcessos}
            statuses={statuses}
            lista={minhaExecucao.itens || []}
            onSave={salvarExecucao}
            onSelect={selectProcess}
          />
        ) : view === "semana" ? (
          <SemanaView
            processos={visibleProcessos}
            setores={setores}
            statuses={statuses}
            semana={minhaSemana}
            onSave={salvarSemana}
            onIncluir={incluirNaSemana}
            onSelect={selectProcess}
          />
        ) : view === "painel" ? (
          <PainelView
            processos={visibleProcessos}
            setores={setores}
            statuses={statuses}
            colaboradores={colaboradores}
            onSelect={selectProcess}
            setorFilter={painelSetorFilter}
            onSetorFilterChange={setPainelSetorFilter}
            responsavelFilter={painelResponsavelFilter}
            onResponsavelFilterChange={setPainelResponsavelFilter}
            expanded={painelExpanded}
            onExpandedChange={setPainelExpanded}
            staleDays={painelStaleDays}
            onStaleDaysChange={setPainelStaleDays}
          />
        ) : view === "lista" ? (
          <ListView
            processos={filtered}
            setores={setores}
            statuses={statuses}
            onSelect={selectProcess}
            onUpdateStatus={(id, status) => changeProcessStatus(id, status)}
            currentUser={currentUser}
            lastSeenByUser={data.lastSeenByUser}
            colaboradores={colaboradores}
            scrollKey="lista"
            scrollTopRef={listScrollTopRef}
            onBulkStatus={aplicarStatusEmLote}
            onBulkResponsavel={adicionarResponsavelEmLote}
            colunasVisiveis={minhasColunasLista}
            onToggleColuna={toggleColunaLista}
            isMobile={isMobile}
          />
        ) : view === "pessoais" ? (
          <ListView
            processos={pessoaisProcessos.filter(matchesActiveFilters)}
            setores={setores}
            statuses={statuses}
            onSelect={selectProcess}
            onUpdateStatus={(id, status) => changeProcessStatus(id, status)}
            currentUser={currentUser}
            lastSeenByUser={data.lastSeenByUser}
            colaboradores={colaboradores}
            scrollKey="pessoais"
            scrollTopRef={listScrollTopRef}
            onBulkStatus={aplicarStatusEmLote}
            onBulkResponsavel={adicionarResponsavelEmLote}
            colunasVisiveis={minhasColunasLista}
            onToggleColuna={toggleColunaLista}
            isMobile={isMobile}
          />
        ) : view === "arquivo" ? (
          <Suspense fallback={<LazyViewFallback />}>
            <ArchiveView processos={archivedProcessos} setores={setores} statuses={statuses} onSelect={selectProcess} onUnarchive={(id) => setArchived(id, false)} />
          </Suspense>
        ) : view === "aguardando" ? (
          <Suspense fallback={<LazyViewFallback />}>
            <AguardandoView processos={aguardandoProcessos} setores={setores} onSelect={selectProcess} />
          </Suspense>
        ) : view === "demandas" ? (
          <Suspense fallback={<LazyViewFallback />}>
            <DemandasView
              processos={processos}
              colaboradores={colaboradores}
              usuarios={usuarios}
              lastSeenByUser={data.lastSeenByUser}
              onSelect={selectProcess}
              onComprometer={(processId, seq, data) => assumirCompromisso(processId, seq, data)}
            />
          </Suspense>
        ) : view === "lixeira" ? (
          <Suspense fallback={<LazyViewFallback />}>
            <TrashView processos={trashedProcessos} onRestore={restoreProcess} onDeleteForever={permanentlyDeleteProcess} />
          </Suspense>
        ) : view === "manual" ? (
          <Suspense fallback={<LazyViewFallback />}>
            <ManualView
              manualOverrides={data.manualOverrides || {}}
              isAdmin={!!(currentUser && currentUser.role === "admin")}
              onSaveOverride={(id, texto) => {
                persist({ ...data, manualOverrides: { ...(data.manualOverrides || {}), [id]: texto } });
              }}
            />
          </Suspense>
        ) : view === "atividade" ? (
          <Suspense fallback={<LazyViewFallback />}>
            <AtividadeView processos={processos} onSelect={selectProcess} />
          </Suspense>
        ) : view === "acessos" ? (
          <Suspense fallback={<LazyViewFallback />}>
            <AcessosView accessLog={data.accessLog || []} onSelect={selectProcess} />
          </Suspense>
        ) : view === "admin" ? (
          <Suspense fallback={<LazyViewFallback />}>
            <AdminView
              processos={processos}
              usuarios={usuarios}
              colaboradores={colaboradores}
              setores={setores}
              onSelect={selectProcess}
              emailLog={data.emailLog || []}
              accessLog={data.accessLog || []}
              clickCounts={data.clickCounts || {}}
              onFixNumbering={fixProcessNumbering}
              firebaseConfig={firebaseConfig}
              currentUserEmail={currentUser?.email}
              onManageStatuses={() => setShowStatusesModal(true)}
              onManageSectors={() => setShowSectorsModal(true)}
              onManageAssuntos={() => setShowAssuntosModal(true)}
              onManageColaboradores={() => setShowColaboradoresModal(true)}
              onManageUsers={() => setShowUsersModal(true)}
            />
          </Suspense>
        ) : view === "modelos" ? (
          <ProcessTemplatesView
            templates={data.processTemplates || []}
            processos={processos}
            onSave={salvarProcessTemplate}
            onDelete={excluirProcessTemplate}
            onInstalarPadrao={async () => {
              const ok = await persistAgora({ ...data, processTemplates: instalarModelosPadrao(data.processTemplates || []) });
              window.alert(ok ? "Modelos instalados e SALVOS no sistema." : "ATENÇÃO: os modelos NÃO foram salvos. Confira a internet e tente de novo.");
            }}
          />
        ) : view === "concorrentes" && currentUser && ciNivelDe(currentUser, ciNormalizar(data.inteligencia)) !== "nenhum" ? (
          <ConcorrentesView
            concorrentes={data.concorrentes || []}
            inteligencia={data.inteligencia || {}}
            currentUser={currentUser}
            usuarios={data.usuarios || []}
            setores={data.setores || []}
            foco={ciFoco}
            onSalvar={({ concorrentes: lista, inteligencia: intel }) => persistAgora({ ...data, concorrentes: lista, inteligencia: intel })}
            onCriarProcesso={criarProcessoDeOportunidade}
            onAbrirProcesso={(id) => { setView("lista"); selectProcess(id); }}
          />
        ) : view === "inconsistencias" ? (
          <InconsistenciasView achados={achadosInconsistencias} onSelect={selectProcess} />
        ) : view === "dependencias" ? (
          <MapaDependenciasView processos={visibleProcessos} colaboradores={colaboradores} onSelect={selectProcess} />
        ) : view === "distribuicao" ? (
          <DistribuicaoTrabalhoView processos={visibleProcessos} colaboradores={colaboradores} onSelect={selectProcess} />
        ) : view === "agenda" ? (
          <AgendaOperacionalView processos={visibleProcessos} setores={setores} onSelect={selectProcess} />
        ) : view === "comparacao" ? (
          <ComparacaoPeriodosView processos={visibleProcessos} />
        ) : view === "riscos" ? (
          <RiscosView
            riscos={data.riscos || []}
            processos={processos}
            colaboradores={colaboradores}
            onSave={salvarRisco}
            onDelete={excluirRisco}
            onSelectProcesso={selectProcess}
          />
        ) : view === "regras" ? (
          <RegrasAutomaticasView
            regras={data.regrasAutomaticas || []}
            setores={setores}
            statuses={statuses}
            onSave={salvarRegraAutomatica}
            onDelete={excluirRegraAutomatica}
            onReset={resetarExecucaoRegra}
          />
        ) : view === "documentos" ? (
          <DocumentosView
            processos={visibleProcessos}
            setores={setores}
            onSelect={selectProcess}
            isAdmin={isAdmin}
            documentVersoes={data.documentVersoes || {}}
            onVincularVersao={vincularVersaoDocumento}
          />
        ) : setorViewId ? (
          <SectorBoard
            setor={setores.find((s) => s.id === setorViewId)}
            setorIndex={sectorIndex(setorViewId, setores)}
            processos={visibleProcessos.filter((p) => p.sectorId === setorViewId && (p.events || []).length > 0 && matchesActiveFilters(p))}
            statuses={statuses}
            onSelect={selectProcess}
            onBack={() => setSetorViewId(null)}
            onManageStatuses={() => setShowStatusesModal(true)}
            onToggleDone={(id, status) => {
              const concluidoStatus = statuses.find((s) => s.id === "concluido") || statuses[statuses.length - 1];
              changeProcessStatus(id, status === concluidoStatus.id ? statuses[0].id : concluidoStatus.id);
            }}
            onChangeStatus={(id, newStatusId) => changeProcessStatus(id, newStatusId)}
          />
        ) : (
          <SetoresHome
            setores={setores}
            processos={visibleProcessos.filter(matchesActiveFilters)}
            onOpenSector={(id) => setSetorViewId(id)}
            onAddSector={addSector}
            onManage={() => setShowSectorsModal(true)}
          />
        )}
      </ErrorBoundary>
      </main>

      {driveModalAberto && <DriveConfigModal cfg={driveCfg} onSave={salvarDriveConfig} onClose={() => setDriveModalAberto(false)} />}

      {showNewModal && (
        <NewProcessModal
          form={form}
          setForm={setForm}
          setores={setores}
          colaboradores={colaboradores}
          processTemplates={data.processTemplates || []}
          onCancel={() => {
            setShowNewModal(false);
            setForm(emptyForm);
          }}
          onCreate={createProcess}
          creating={creatingProcess}
          nextNumber={`PROC-${String(data.counterYear !== new Date().getFullYear() ? 1 : data.counter + 1).padStart(3, "0")}/${String(
            new Date().getFullYear()
          ).slice(-2)}`}
        />
      )}

      {showSectorsModal && (
        <SectorsModal setores={setores} onClose={() => setShowSectorsModal(false)} onAdd={addSector} onRename={renameSector} onDelete={deleteSector} onSetColor={setSectorColor} onSetIcon={setSectorIcon} />
      )}

      {showColaboradoresModal && (
        <ColaboradoresModal
          colaboradores={colaboradores}
          onClose={() => setShowColaboradoresModal(false)}
          onAdd={addColaborador}
          onUpdate={updateColaborador}
          onDelete={deleteColaborador}
        />
      )}

      {showStatusesModal && (
        <StatusesModal
          statuses={setorViewId ? statusesForSectorBoard(setorViewId, statuses) : statuses}
          allStatuses={statuses}
          sectorName={setorViewId ? (setores.find((s) => s.id === setorViewId) || {}).name : null}
          onClose={() => setShowStatusesModal(false)}
          onAdd={addStatus}
          onUpdate={updateStatus}
          onDelete={deleteStatus}
        />
      )}

      {guidedStatusPrompt && (
        <div style={styles.modalOverlay} onClick={() => setGuidedStatusPrompt(null)}>
          <div style={{ ...styles.modal, maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div>
                <div style={styles.modalStampLabel}>Andamento respondido</div>
                <div style={{ ...styles.modalStamp, fontFamily: "'Nunito', serif", fontSize: 18.5 }}>Como fica o status agora?</div>
              </div>
              <button style={styles.iconBtn} onClick={() => setGuidedStatusPrompt(null)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ ...styles.attachHint, marginBottom: 14 }}>Esta demanda já está concluída, ainda falta algo, ou não vai ser feita?</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <button
                style={{ ...styles.addEventBtn, justifyContent: "center" }}
                onClick={() => {
                  updateEventFields(guidedStatusPrompt.processId, guidedStatusPrompt.seq, { status: "realizado" });
                  setGuidedStatusPrompt(null);
                }}
              >
                ✓ Já está concluído
              </button>
              <button
                style={{ ...styles.secondaryBtn, justifyContent: "center" }}
                onClick={() => {
                  updateEventFields(guidedStatusPrompt.processId, guidedStatusPrompt.seq, { status: "andamento" });
                  setGuidedStatusPrompt(null);
                }}
              >
                Ainda falta algo (Em andamento)
              </button>
              <button
                style={{ ...styles.secondaryBtn, justifyContent: "center", color: DANGER }}
                onClick={() => {
                  updateEventFields(guidedStatusPrompt.processId, guidedStatusPrompt.seq, { status: "nao_sera_realizado" });
                  setGuidedStatusPrompt(null);
                }}
              >
                Foi cancelado (Não será realizado)
              </button>
            </div>
          </div>
        </div>
      )}

      {selectPrereqPrompt && (() => {
        const proc = processos.find((p) => p.id === selectPrereqPrompt.processId);
        const opcoes = proc
          ? proc.events.filter((e) => e.kind === "evento" && !e.auto && e.seq !== selectPrereqPrompt.seq)
          : [];
        return (
          <div style={styles.modalOverlay} onClick={() => setSelectPrereqPrompt(null)}>
            <div style={{ ...styles.modal, maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
              <div style={styles.modalHeader}>
                <div>
                  <div style={styles.modalStampLabel}>Execução Travada</div>
                  <div style={{ ...styles.modalStamp, fontFamily: "'Nunito', serif", fontSize: 18.5 }}>
                    De qual andamento este depende?
                  </div>
                </div>
                <button style={styles.iconBtn} onClick={() => setSelectPrereqPrompt(null)}>
                  <X size={16} />
                </button>
              </div>
              <div style={{ ...styles.attachHint, marginBottom: 14 }}>
                Escolha qual andamento precisa ser realizado primeiro para que este possa continuar.
              </div>
              {opcoes.length === 0 ? (
                <div style={styles.attachHint}>Não há outros andamentos neste processo ainda.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 320, overflowY: "auto" }}>
                  {opcoes.map((o) => (
                    <button
                      key={o.seq}
                      style={{ ...styles.secondaryBtn, justifyContent: "flex-start", textAlign: "left" }}
                      onClick={() => {
                        updateEventFields(selectPrereqPrompt.processId, selectPrereqPrompt.seq, {
                          status: "execucao_travada",
                          blockedBySeq: o.seq,
                        });
                        setSelectPrereqPrompt(null);
                      }}
                    >
                      Nº {plainNumber(o.seq)} — {htmlToPlainText(o.description).slice(0, 70)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {showFavoritosModal && (
        <div style={styles.modalOverlay} onClick={() => setShowFavoritosModal(false)}>
          <div style={{ ...styles.modal, maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div>
                <div style={styles.modalStampLabel}>Menu</div>
                <div style={{ ...styles.modalStamp, fontFamily: "'Nunito', serif", fontSize: 18.5 }}>Favoritos</div>
              </div>
              <button style={styles.iconBtn} onClick={() => setShowFavoritosModal(false)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {MENU_FAVORITAVEIS.map((item) => {
                const marcado = meusFavoritosMenu.includes(item.id);
                return (
                  <label key={item.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5 }}>
                    <input type="checkbox" checked={marcado} onChange={() => toggleFavoritoMenu(item.id)} />
                    {item.label}
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {showFiltersPanel && (() => {
        function AccordionSection({ id, label, icon, count, children }) {
          const isOpen = filterAccordionOpen === id;
          return (
            <div style={{ borderBottom: `1px solid ${BORDER}` }}>
              <button
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  width: "100%",
                  padding: "12px 4px",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  fontSize: 14,
                  fontWeight: 600,
                  color: INK,
                }}
                onClick={() => setFilterAccordionOpen(isOpen ? null : id)}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {icon}
                  {label}
                  {count > 0 && <span style={styles.pendingBadge}>{count}</span>}
                </span>
                {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
              {isOpen && <div style={{ paddingBottom: 12 }}>{children}</div>}
            </div>
          );
        }
        const setoresFiltrados = setores.filter((s) => s.name.toLowerCase().includes(filterSearchSetor.trim().toLowerCase()));
        const assuntosFiltrados = (data.assuntos || []).filter((a) => a.name.toLowerCase().includes(filterSearchAssunto.trim().toLowerCase()));
        const statusesFiltrados = statuses.filter((s) => s.label.toLowerCase().includes(filterSearchStatus.trim().toLowerCase()));
        return (
          <div style={styles.modalOverlay} onClick={() => setShowFiltersPanel(false)}>
            <div style={{ ...styles.modal, maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
              <div style={styles.modalHeader}>
                <div>
                  <div style={styles.modalStampLabel}>Filtros</div>
                  <div style={{ ...styles.modalStamp, fontFamily: "'Nunito', serif", fontSize: 18.5 }}>Refinar lista de processos</div>
                </div>
                <button style={styles.iconBtn} onClick={() => setShowFiltersPanel(false)}>
                  <X size={16} />
                </button>
              </div>

              <input
                style={{ ...styles.input, marginBottom: 14 }}
                placeholder="Buscar por número, título, responsável ou texto nos andamentos"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              {meusFiltrosSalvos.length > 0 && (
                <div style={{ marginBottom: 14 }}>
                  <div style={{ fontSize: 12, color: MUTED, marginBottom: 6 }}>Meus filtros salvos</div>
                  <div style={styles.filterRow}>
                    {meusFiltrosSalvos.map((f) => (
                      <button
                        key={f.id}
                        style={styles.filterChip}
                        onClick={() => aplicarFiltroSalvo(f)}
                        title="Aplicar este filtro salvo"
                      >
                        {f.nome}
                        <X
                          size={11}
                          style={{ marginLeft: 6 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            excluirFiltroSalvo(f.id);
                          }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <AccordionSection id="status" label="Status" icon={<Settings2 size={14} />} count={filterStatus !== "todos" ? 1 : 0}>
                {statuses.length > 6 && (
                  <input
                    style={{ ...styles.input, marginBottom: 8 }}
                    placeholder="Buscar status..."
                    value={filterSearchStatus}
                    onChange={(e) => setFilterSearchStatus(e.target.value)}
                  />
                )}
                <div style={styles.filterRow}>
                  <button style={filterStatus === "todos" ? styles.filterChipActive : styles.filterChip} onClick={() => setFilterStatus("todos")}>
                    Todos
                  </button>
                  {statusesFiltrados.map((s) => (
                    <button key={s.id} style={filterStatus === s.id ? styles.filterChipActive : styles.filterChip} onClick={() => setFilterStatus(s.id)}>
                      <span style={{ ...styles.dot, background: s.color }} />
                      {s.label}
                    </button>
                  ))}
                </div>
              </AccordionSection>

              <AccordionSection id="setor" label="Setores" icon={<Folder size={14} />} count={filterSector !== "todos" ? 1 : 0}>
                {setores.length > 6 && (
                  <input
                    style={{ ...styles.input, marginBottom: 8 }}
                    placeholder="Buscar setor..."
                    value={filterSearchSetor}
                    onChange={(e) => setFilterSearchSetor(e.target.value)}
                  />
                )}
                <div style={styles.filterRow}>
                  <button style={filterSector === "todos" ? styles.filterChipActive : styles.filterChip} onClick={() => setFilterSector("todos")}>
                    Todos
                  </button>
                  <button style={filterSector === NONE_SECTOR ? styles.filterChipActive : styles.filterChip} onClick={() => setFilterSector(NONE_SECTOR)}>
                    Sem setor
                  </button>
                  {setoresFiltrados.map((s, i) => (
                    <button key={s.id} style={filterSector === s.id ? styles.filterChipActive : styles.filterChip} onClick={() => setFilterSector(s.id)}>
                      <span style={{ ...styles.dot, background: s.color || sectorColor(i) }} />
                      {s.name}
                    </button>
                  ))}
                </div>
              </AccordionSection>

              <AccordionSection id="assunto" label="Assuntos" icon={<Tag size={14} />} count={filterAssunto !== "todos" ? 1 : 0}>
                {(data.assuntos || []).length > 6 && (
                  <input
                    style={{ ...styles.input, marginBottom: 8 }}
                    placeholder="Buscar assunto..."
                    value={filterSearchAssunto}
                    onChange={(e) => setFilterSearchAssunto(e.target.value)}
                  />
                )}
                <div style={styles.filterRow}>
                  <button style={filterAssunto === "todos" ? styles.filterChipActive : styles.filterChip} onClick={() => setFilterAssunto("todos")}>
                    Todos
                  </button>
                  <button style={filterAssunto === NONE_SECTOR ? styles.filterChipActive : styles.filterChip} onClick={() => setFilterAssunto(NONE_SECTOR)}>
                    Sem assunto
                  </button>
                  {assuntosFiltrados.map((a) => (
                    <button key={a.id} style={filterAssunto === a.id ? styles.filterChipActive : styles.filterChip} onClick={() => setFilterAssunto(a.id)}>
                      {a.name}
                    </button>
                  ))}
                </div>
              </AccordionSection>

              {(filterStatus !== "todos" || filterSector !== "todos" || filterAssunto !== "todos" || search.trim() !== "") && (
                <div style={{ display: "flex", gap: 8, marginTop: 4, marginBottom: 4 }}>
                  <input
                    style={{ ...styles.input, flex: 1 }}
                    placeholder="Nome pra salvar esta combinação de filtros..."
                    value={novoFiltroSalvoNome}
                    onChange={(e) => setNovoFiltroSalvoNome(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && novoFiltroSalvoNome.trim()) {
                        salvarFiltroAtual(novoFiltroSalvoNome);
                        setNovoFiltroSalvoNome("");
                      }
                    }}
                  />
                  <button
                    style={styles.secondaryBtn}
                    disabled={!novoFiltroSalvoNome.trim()}
                    onClick={() => {
                      if (!novoFiltroSalvoNome.trim()) return;
                      salvarFiltroAtual(novoFiltroSalvoNome);
                      setNovoFiltroSalvoNome("");
                    }}
                  >
                    Salvar filtro
                  </button>
                </div>
              )}

              <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: "space-between" }}>
                <button
                  style={styles.secondaryBtn}
                  onClick={() => {
                    setFilterStatus("todos");
                    setFilterSector("todos");
                    setFilterAssunto("todos");
                    setSearch("");
                  }}
                >
                  Limpar filtros
                </button>
                <button style={styles.addEventBtn} onClick={() => setShowFiltersPanel(false)}>
                  Aplicar
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {remessaPrompt && <RemessaProcessoModal remessaPrompt={remessaPrompt} textoOriginal={remessaPrompt.texto} processos={processos} onClose={() => setRemessaPrompt(null)} onConfirm={(destinoId, complemento) => {
        remeterParaProcesso(remessaPrompt.processId, remessaPrompt.texto, destinoId, undefined, complemento);
        setRemessaPrompt(null);
        resetComposer();
      }} />}

      {remessaExistentePrompt && (() => {
        const proc = processos.find((p) => p.id === remessaExistentePrompt.processId);
        const ev = proc ? proc.events.find((e) => e.seq === remessaExistentePrompt.seq) : null;
        if (!ev) return null;
        return (
          <RemessaProcessoModal
            remessaPrompt={{ processId: remessaExistentePrompt.processId }}
            textoOriginal={remessaExistentePrompt.textoOverride || ev.description}
            processos={processos}
            onClose={() => setRemessaExistentePrompt(null)}
            onConfirm={(destinoId, complemento) => {
              const texto = remessaExistentePrompt.textoOverride || ev.description;
              remeterParaProcesso(remessaExistentePrompt.processId, texto, destinoId, remessaExistentePrompt.seq, complemento);
              setRemessaExistentePrompt(null);
            }}
          />
        );
      })()}

      {pautaModal && (
        <PautaColocarModal
          processo={processos.find((p) => p.id === pautaModal.processId)}
          seqsIniciais={pautaModal.seqs}
          onClose={() => setPautaModal(null)}
          onConfirm={(seqs, assunto) => colocarNaPauta(pautaModal.processId, seqs, assunto)}
        />
      )}
      {pautaConcluirId && (() => {
        const it = pautaItens.find((i) => i.id === pautaConcluirId);
        if (!it) return null;
        return (
          <PautaConcluirModal
            item={it}
            processo={processos.find((p) => p.id === it.processId)}
            onClose={() => setPautaConcluirId(null)}
            onConfirm={(texto) => concluirPauta(it.id, texto)}
          />
        );
      })()}

      {devolucaoPrompt && (
        <DevolverRemessaModal
          processos={processos}
          prompt={devolucaoPrompt}
          onClose={() => setDevolucaoPrompt(null)}
          onConfirm={(resposta) => {
            devolverRemessa(devolucaoPrompt.processId, devolucaoPrompt.seq, resposta);
            setDevolucaoPrompt(null);
          }}
        />
      )}

      {acompanhamentoPrompt && (
        <div
          style={styles.modalOverlay}
          onClick={() => {
            setAcompanhamentoPrompt(null);
            setAcompanhamentoNotaDraft("");
          }}
        >
          <div style={{ ...styles.modal, maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div>
                <div style={styles.modalStampLabel}>Em Acompanhamento</div>
                <div style={{ ...styles.modalStamp, fontFamily: "'Nunito', serif", fontSize: 18.5 }}>O que está sendo acompanhado?</div>
              </div>
              <button
                style={styles.iconBtn}
                onClick={() => {
                  setAcompanhamentoPrompt(null);
                  setAcompanhamentoNotaDraft("");
                }}
              >
                <X size={16} />
              </button>
            </div>
            <div style={{ ...styles.attachHint, marginBottom: 10 }}>
              Poucas palavras — aparece na capa do processo junto com o número deste andamento.
            </div>
            <input
              autoFocus
              style={styles.input}
              placeholder="Ex.: aguardando resposta do fornecedor"
              value={acompanhamentoNotaDraft}
              onChange={(e) => setAcompanhamentoNotaDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                updateEventFields(acompanhamentoPrompt.processId, acompanhamentoPrompt.seq, {
                  status: "em_acompanhamento",
                  acompanhamentoNota: acompanhamentoNotaDraft.trim() || null,
                });
                setAcompanhamentoPrompt(null);
                setAcompanhamentoNotaDraft("");
              }}
            />
            <div style={{ display: "flex", gap: 8, marginTop: 14, justifyContent: "flex-end" }}>
              <button
                style={styles.secondaryBtn}
                onClick={() => {
                  setAcompanhamentoPrompt(null);
                  setAcompanhamentoNotaDraft("");
                }}
              >
                Cancelar
              </button>
              <button
                style={styles.addEventBtn}
                onClick={() => {
                  updateEventFields(acompanhamentoPrompt.processId, acompanhamentoPrompt.seq, {
                    status: "em_acompanhamento",
                    acompanhamentoNota: acompanhamentoNotaDraft.trim() || null,
                  });
                  setAcompanhamentoPrompt(null);
                  setAcompanhamentoNotaDraft("");
                }}
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}

      {travadoDecisionPrompt && (() => {
        const proc = processos.find((p) => p.id === travadoDecisionPrompt.processId);
        const ev = proc ? proc.events.find((e) => e.seq === travadoDecisionPrompt.seq) : null;
        const prereq = proc && ev ? proc.events.find((e) => e.seq === ev.blockedBySeq) : null;
        return (
          <div style={styles.modalOverlay} onClick={() => setTravadoDecisionPrompt(null)}>
            <div style={{ ...styles.modal, maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
              <div style={styles.modalHeader}>
                <div>
                  <div style={styles.modalStampLabel}>Andamento liberado</div>
                  <div style={{ ...styles.modalStamp, fontFamily: "'Nunito', serif", fontSize: 18.5 }}>
                    O andamento nº {plainNumber(travadoDecisionPrompt.seq)} ainda vai ser executado?
                  </div>
                </div>
                <button style={styles.iconBtn} onClick={() => setTravadoDecisionPrompt(null)}>
                  <X size={16} />
                </button>
              </div>
              <div style={{ ...styles.attachHint, marginBottom: 14 }}>
                {prereq ? `O andamento nº ${plainNumber(prereq.seq)}, do qual ele dependia, foi realizado.` : "O andamento do qual ele dependia foi realizado."}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <button
                  style={{ ...styles.addEventBtn, justifyContent: "center" }}
                  onClick={() => {
                    updateEventFields(travadoDecisionPrompt.processId, travadoDecisionPrompt.seq, {
                      status: "aguarda",
                      blockedBySeq: null,
                    });
                    setTravadoDecisionPrompt(null);
                  }}
                >
                  Sim, ainda vai ser executado
                </button>
                <button
                  style={{ ...styles.secondaryBtn, justifyContent: "center", color: DANGER }}
                  onClick={() => {
                    updateEventFields(travadoDecisionPrompt.processId, travadoDecisionPrompt.seq, {
                      status: "nao_sera_realizado",
                      blockedBySeq: null,
                    });
                    setTravadoDecisionPrompt(null);
                  }}
                >
                  Não será realizado
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {showUsersModal && (
        <UsersModal
          usuarios={usuarios}
          onClose={() => setShowUsersModal(false)}
          onAdd={addUsuario}
          onUpdate={updateUsuario}
          onDelete={deleteUsuario}
          onUnblock={unblockUsuario}
          onSendReset={requestPasswordRecovery}
        />
      )}

      {showAssuntosModal && (
        <AssuntosModal
          assuntos={data.assuntos || []}
          onClose={() => setShowAssuntosModal(false)}
          onAdd={addAssunto}
          onRename={renameAssunto}
          onDelete={deleteAssunto}
        />
      )}

      {showQuickSearch && (
        <QuickSearchModal
          processos={processos.filter(ehDoMeuSistema)}
          query={quickSearchQuery}
          onQueryChange={setQuickSearchQuery}
          onSelect={(id, seq) => {
            selectProcess(id, seq);
            setShowQuickSearch(false);
            setQuickSearchQuery("");
          }}
          onClose={() => {
            setShowQuickSearch(false);
            setQuickSearchQuery("");
          }}
        />
      )}
    </div>
  );
}

function hasUnreadForUser(p, currentUser, lastSeenByUser) {
  if (!currentUser) return false;
  const lastSeen = lastSeenByUser && lastSeenByUser[currentUser.id] ? lastSeenByUser[currentUser.id][p.id] : null;
  if (p.events.length === 0) return false;
  const latestEventMs = Math.max(...p.events.map((e) => new Date(e.date).getTime()));
  if (!lastSeen) return true; // nunca visto por este usuário
  return latestEventMs > new Date(lastSeen).getTime();
}

// Fase C, parte 1 — Central de notificações internas.
//
// Decisão de escopo (ver relatório desta fase): sem Cloud Functions pagas não
// dá pra avisar alguém com o app fechado; então isto é uma central DENTRO do
// app, recalculada ao vivo a cada render a partir dos dados que já estão
// carregados (processos + orçamentos), sem nenhuma leitura nova no Firestore.
// Só o "já vi isso" (notificacoesLidas) é persistido, no mesmo documento
// config/appMeta que já guarda lastSeenByUser/manualOverrides/etc.
//
// Cada notificação tem um `id` estável (tipo:processo:seq) — é esse id que
// fica marcado como lido; a notificação em si não é um registro gravado, só
// reaparece (ou some) conforme os dados mudam, então nunca fica "lida" uma
// coisa errada nem duplica.
function gerarNotificacoes({ processos, orcamentosLivroCaixa, meuColaborador, isAdmin, now }) {
  const out = [];

  processos.forEach((p) => {
    // A. Prazo vencendo em até 2 dias / já vencido, de evento atribuído a mim
    if (meuColaborador) {
      p.events.forEach((e) => {
        if (e.kind !== "evento" || !e.deadline || e.status === "realizado" || e.assignedToId !== meuColaborador.id) return;
        const info = deadlineInfo(e.deadline, now);
        if (info.overdue) {
          out.push({
            id: `prazo:${p.id}:${e.seq}`,
            type: "prazo_vencido",
            tone: "danger",
            title: "Prazo vencido",
            detail: `${p.title} — andamento Nº ${e.seq}`,
            processId: p.id,
            date: e.deadline,
          });
        } else if (info.urgent) {
          out.push({
            id: `prazo:${p.id}:${e.seq}`,
            type: "prazo_proximo",
            tone: "warning",
            title: "Prazo vencendo em breve",
            detail: `${p.title} — andamento Nº ${e.seq} (${info.label})`,
            processId: p.id,
            date: e.deadline,
          });
        }
      });
    }

    // B. Processo aguardando decisão — só pra quem decide (administrador)
    if (isAdmin && p.aguardaDecisao) {
      out.push({
        id: `decisao:${p.id}`,
        type: "decisao_pendente",
        tone: "purple",
        title: p.aguardaDecisao === "final" ? "Aguardando decisão final" : "Aguardando decisão intermediária",
        detail: p.title,
        processId: p.id,
        date: p.updatedAt || p.createdAt,
      });
    }
  });

  // C. Orçamento aprovado/recusado pelo Livro Caixa, vinculado a um processo
  // onde eu (ou ninguém específico, se não houver meuColaborador) sou responsável.
  (orcamentosLivroCaixa || []).forEach((ped) => {
    if (ped.status !== "aprovado" && ped.status !== "recusado") return;
    const proc = processos.find((p) => p.id === ped.numeroVinculado || p.number === ped.numeroVinculado);
    if (!proc) return;
    if (meuColaborador && Array.isArray(proc.responsavelIds) && proc.responsavelIds.length && !proc.responsavelIds.includes(meuColaborador.id)) {
      return; // tem responsável definido e não sou eu — não me notifica
    }
    out.push({
      id: `orcamento:${ped.id}`,
      type: ped.status === "aprovado" ? "orcamento_aprovado" : "orcamento_recusado",
      tone: ped.status === "aprovado" ? "success" : "danger",
      title: ped.status === "aprovado" ? "Orçamento aprovado" : "Orçamento recusado",
      detail: proc.title,
      processId: proc.id,
      date: ped.respondidoEm || ped.criadoEm,
    });
  });

  return out.sort((a, b) => new Date(b.date) - new Date(a.date));
}

function getListHighlightFlags(p, now) {
  const soonestDeadlineEvent = [...p.events]
    .filter((e) => e.kind === "evento" && e.deadline && e.status !== "realizado")
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))[0];
  const dInfo = soonestDeadlineEvent ? deadlineInfo(soonestDeadlineEvent.deadline, now) : null;
  const isOverdue = !!(dInfo && dInfo.overdue);
  const isUrgent = !!(dInfo && dInfo.urgent && !dInfo.overdue);
  const isConcludedPending = !!(p.status === "concluido" && p.concludedAt);
  const isPaused = !!p.pausedAt;
  const daysSinceActivity = Math.floor((now - new Date(p.updatedAt || p.createdAt).getTime()) / (24 * 60 * 60 * 1000));
  const isStale = !isOverdue && !isUrgent && !isPaused && !isConcludedPending && daysSinceActivity >= STALE_DAYS;
  return { isOverdue, isUrgent, isConcludedPending, isPaused, isStale };
}

// Redesign — painel/modal de visualização rápida. Aditivo: não substitui a
// navegação cheia pro processo (onAbrirCompleto continua levando pra tela
// normal), só evita perder o lugar na lista pra dar uma olhada rápida em
// status/responsável/prazo/últimos andamentos. Só leitura — nenhuma edição
// aqui, pra não duplicar a lógica de validação que já existe em
// ProcessDetail.
function QuickViewModal({ processo, setores, statuses, colaboradores, onClose, onAbrirCompleto }) {
  if (!processo) return null;
  const nomeResp = Array.isArray(processo.responsavelIds) && processo.responsavelIds.length
    ? processo.responsavelIds.map((id) => (colaboradores.find((c) => c.id === id) || {}).name).filter(Boolean).join(", ")
    : processo.responsible || "—";
  const ultimosEventos = [...(processo.events || [])].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3);
  return (
    <div
      className="no-print"
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 50, display: "flex", justifyContent: "flex-end" }}
      onClick={onClose}
    >
      <div
        style={{ width: 420, maxWidth: "90vw", height: "100%", background: PAPER, boxShadow: "-4px 0 16px rgba(0,0,0,0.18)", padding: 20, overflowY: "auto" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <span style={styles.stamp(processNumberColor(processo))}>{processNumberLabel(processo)}</span>
          <button style={{ ...styles.iconBtn, marginLeft: "auto" }} onClick={onClose} title="Fechar">
            <X size={16} />
          </button>
        </div>
        <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 10 }}>{processo.title}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 13 }}>
          <div>
            <span style={{ color: MUTED }}>Status: </span>
            {(statuses.find((s) => s.id === processo.status) || {}).label || processo.status}
          </div>
          <div>
            <span style={{ color: MUTED }}>Setor: </span>
            {sectorLabel(processo.sectorId, setores)}
          </div>
          <div>
            <span style={{ color: MUTED }}>Responsável: </span>
            {nomeResp}
          </div>
          {processo.description && (
            <div>
              <span style={{ color: MUTED }}>Descrição: </span>
              {processo.description.length > 220 ? `${processo.description.slice(0, 220)}…` : processo.description}
            </div>
          )}
        </div>
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 12, color: MUTED, marginBottom: 6 }}>Últimos andamentos</div>
          {ultimosEventos.length === 0 && <div style={styles.emptySmall}>Nenhum andamento registrado ainda.</div>}
          {ultimosEventos.map((e) => (
            <div key={e.seq} style={{ fontSize: 12.5, marginBottom: 8, paddingBottom: 8, borderBottom: `1px solid ${BORDER}` }}>
              <div style={{ color: MUTED, fontSize: 11.5 }}>
                {fmtDateTime(e.date)}
                {e.authorName ? ` · ${e.authorName}` : ""}
              </div>
              <div>{(e.description || "").slice(0, 160)}</div>
            </div>
          ))}
        </div>
        <button style={{ ...styles.primaryBtn, marginTop: 16, width: "100%" }} onClick={() => onAbrirCompleto(processo.id)}>
          Abrir processo completo
        </button>
      </div>
    </div>
  );
}

function ListView({
  processos,
  setores,
  statuses,
  onSelect,
  onUpdateStatus,
  currentUser,
  lastSeenByUser,
  colaboradores,
  scrollKey,
  scrollTopRef,
  onBulkStatus,
  onBulkResponsavel,
  colunasVisiveis,
  onToggleColuna,
  isMobile,
}) {
  const now = Date.now();
  // No celular a tela é estreita demais pra mostrar todas as colunas
  // configuráveis sem ficar espremido — então ali só aparece "Setor"
  // (Número e Título já são sempre fixos), independente da preferência
  // salva pelo usuário. No desktop, continua valendo a escolha de cada um.
  const colunas = isMobile ? (colunasVisiveis || COLUNAS_LISTA_PADRAO).filter((c) => c === "setor") : colunasVisiveis || COLUNAS_LISTA_PADRAO;
  const [highlightFilter, setHighlightFilter] = useState(null);
  const [mostrarConfigColunas, setMostrarConfigColunas] = useState(false);
  const containerRef = useRef(null);
  // Item 8 — ações em lote. Seleção fica num Set de ids; some sozinha quando a
  // lista filtrada muda de jeito que o item selecionado não está mais nela
  // (ex.: trocou de filtro) — não tentamos "lembrar" seleção entre filtros.
  const [selecionados, setSelecionados] = useState(new Set());
  // Redesign — visualização rápida em painel lateral, sem sair da lista.
  const [quickViewId, setQuickViewId] = useState(null);
  const [loteColaboradorId, setLoteColaboradorId] = useState("");
  const [loteStatusId, setLoteStatusId] = useState("");

  function toggleSelecionado(id) {
    setSelecionados((prev) => {
      const novo = new Set(prev);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  }

  // Restaura a posição de rolagem salva pra essa tela (se houver) assim que a
  // lista monta de novo — por exemplo, ao voltar de um processo.
  useEffect(() => {
    if (containerRef.current && scrollTopRef && scrollKey && scrollTopRef.current[scrollKey]) {
      containerRef.current.scrollTop = scrollTopRef.current[scrollKey];
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleScroll(e) {
    if (scrollTopRef && scrollKey) scrollTopRef.current[scrollKey] = e.target.scrollTop;
  }
  // Fase 1 do redesign (item 3 — "Ordenação por prazo, prioridade, data e
  // responsável"). "prioridade" é o comportamento padrão já existente
  // (urgente sempre primeiro), preservado como default.
  const [sortBy, setSortBy] = useState("prioridade");

  function toggleFilter(key) {
    setHighlightFilter((prev) => (prev === key ? null : key));
  }

  const filteredByHighlight = highlightFilter
    ? processos.filter((p) => getListHighlightFlags(p, now)[highlightFilter])
    : processos;

  function nomeResponsavelLista(p) {
    if (Array.isArray(p.responsavelIds) && p.responsavelIds.length && colaboradores) {
      return p.responsavelIds
        .map((id) => (colaboradores.find((c) => c.id === id) || {}).name)
        .filter(Boolean)
        .join(", ");
    }
    return p.responsible || "";
  }

  function prazoMaisProximo(p) {
    const soonest = (p.events || [])
      .filter((e) => e.kind === "evento" && e.deadline)
      .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))[0];
    return soonest ? new Date(soonest.deadline) : null;
  }

  // Item 4 (comportamento já existente, preservado): processos com ALGUM
  // andamento marcado como FAZER URGENTE sempre aparecem primeiro quando a
  // ordenação é "prioridade".
  const temAndamentoUrgente = (p) => (p.events || []).some((e) => e.status === "fazer_urgente");

  const sortedProcessos = [...filteredByHighlight];
  if (sortBy === "prazo") {
    sortedProcessos.sort((a, b) => {
      const da = prazoMaisProximo(a);
      const db = prazoMaisProximo(b);
      if (!da && !db) return 0;
      if (!da) return 1;
      if (!db) return -1;
      return da - db;
    });
  } else if (sortBy === "recentes") {
    sortedProcessos.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  } else if (sortBy === "titulo") {
    sortedProcessos.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
  } else if (sortBy === "responsavel") {
    sortedProcessos.sort((a, b) => nomeResponsavelLista(a).localeCompare(nomeResponsavelLista(b)));
  } else {
    sortedProcessos.sort((a, b) => (temAndamentoUrgente(b) ? 1 : 0) - (temAndamentoUrgente(a) ? 1 : 0));
  }

  return (
    <div style={styles.listViewWrap} ref={containerRef} onScroll={handleScroll}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
        <span style={{ fontSize: 12, color: MUTED }}>Ordenar por:</span>
        <select style={{ ...(styles.selectSmall || styles.select), width: "auto" }} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="prioridade">Prioridade (padrão)</option>
          <option value="prazo">Prazo mais próximo</option>
          <option value="recentes">Mais recentes</option>
          <option value="titulo">Título (A-Z)</option>
          <option value="responsavel">Responsável</option>
        </select>
        {onToggleColuna && !isMobile && (
          <div style={{ position: "relative" }}>
            <button style={styles.filterChip} onClick={() => setMostrarConfigColunas((v) => !v)}>
              Colunas
            </button>
            {mostrarConfigColunas && (
              <div
                style={{
                  position: "absolute",
                  top: "100%",
                  left: 0,
                  zIndex: 5,
                  background: PAPER,
                  border: "1px solid #ddd",
                  borderRadius: 8,
                  padding: 10,
                  marginTop: 4,
                  minWidth: 190,
                  boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
                }}
              >
                <div style={{ fontSize: 11.5, color: MUTED, marginBottom: 6 }}>Número e Título sempre aparecem. Escolha o resto:</div>
                {COLUNAS_LISTA_CONFIGURAVEIS.map((c) => (
                  <label key={c.id} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, marginBottom: 4 }}>
                    <input type="checkbox" checked={colunas.includes(c.id)} onChange={() => onToggleColuna(c.id)} />
                    {c.label}
                  </label>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {(onBulkStatus || onBulkResponsavel) && selecionados.size > 0 && (
        <div style={{ ...styles.deadlinesPanel, marginBottom: 10, padding: 10, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <strong style={{ fontSize: 13 }}>{selecionados.size} selecionado{selecionados.size === 1 ? "" : "s"}</strong>

          {onBulkResponsavel && (
            <>
              <select
                style={{ ...(styles.selectSmall || styles.select), width: "auto" }}
                value={loteColaboradorId}
                onChange={(e) => setLoteColaboradorId(e.target.value)}
              >
                <option value="">Adicionar responsável...</option>
                {colaboradores.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                style={styles.secondaryBtn}
                disabled={!loteColaboradorId}
                onClick={() => {
                  const nomeColaborador = (colaboradores.find((c) => c.id === loteColaboradorId) || {}).name || "";
                  if (!window.confirm(`Adicionar "${nomeColaborador}" como responsável em ${selecionados.size} processo(s)?`)) return;
                  const r = onBulkResponsavel([...selecionados], loteColaboradorId);
                  window.alert(`${r.aplicados} processo(s) atualizados.`);
                  setSelecionados(new Set());
                  setLoteColaboradorId("");
                }}
              >
                Aplicar
              </button>
            </>
          )}

          {onBulkStatus && (
            <>
              <select
                style={{ ...(styles.selectSmall || styles.select), width: "auto" }}
                value={loteStatusId}
                onChange={(e) => setLoteStatusId(e.target.value)}
              >
                <option value="">Mudar status para...</option>
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <button
                style={styles.secondaryBtn}
                disabled={!loteStatusId}
                onClick={() => {
                  const nomeStatus = (statuses.find((s) => s.id === loteStatusId) || {}).label || "";
                  if (!window.confirm(`Mudar o status de ${selecionados.size} processo(s) para "${nomeStatus}"?`)) return;
                  const r = onBulkStatus([...selecionados], loteStatusId);
                  let msg = `${r.aplicados} processo(s) atualizados.`;
                  if (r.bloqueados && r.bloqueados.length > 0) {
                    msg += `\n\n${r.bloqueados.length} processo(s) NÃO foram alterados (modelo de processo não permite concluir fora de ordem):\n`;
                    msg += r.bloqueados.map((p) => `- ${processNumberLabel(p)} — ${p.title}`).join("\n");
                  }
                  window.alert(msg);
                  setSelecionados(new Set());
                  setLoteStatusId("");
                }}
              >
                Aplicar
              </button>
            </>
          )}

          <button style={styles.filterChip} onClick={() => setSelecionados(new Set())}>
            Limpar seleção
          </button>
        </div>
      )}

      <div style={styles.listLegend}>
        <button
          style={highlightFilter === "isOverdue" ? styles.listLegendItemActive : styles.listLegendItem}
          onClick={() => toggleFilter("isOverdue")}
        >
          <AlertCircle size={11} color={DANGER} /> Prazo vencido
        </button>
        <button
          style={highlightFilter === "isUrgent" ? styles.listLegendItemActive : styles.listLegendItem}
          onClick={() => toggleFilter("isUrgent")}
        >
          <Clock size={11} color={WARNING_ORANGE} /> Vence em breve
        </button>
        <button
          style={highlightFilter === "isPaused" ? styles.listLegendItemActive : styles.listLegendItem}
          onClick={() => toggleFilter("isPaused")}
        >
          <Clock size={11} color="#92620A" /> Parado
        </button>
        <button
          style={highlightFilter === "isConcludedPending" ? styles.listLegendItemActive : styles.listLegendItem}
          onClick={() => toggleFilter("isConcludedPending")}
        >
          <CheckCircle2 size={11} color={SUCCESS_GREEN} /> Concluído
        </button>
        <button
          style={highlightFilter === "isStale" ? styles.listLegendItemActive : styles.listLegendItem}
          onClick={() => toggleFilter("isStale")}
        >
          <Clock size={11} color={MUTED} /> Sem atividade há {STALE_DAYS}+ dias
        </button>
        {highlightFilter && (
          <button style={styles.listLegendClear} onClick={() => setHighlightFilter(null)}>
            <X size={11} /> Limpar filtro
          </button>
        )}
      </div>
      {isMobile ? (
        <div>
          {sortedProcessos.length === 0 && (
            <div style={styles.tdEmpty}>
              {highlightFilter ? "Nenhum processo nessa condição no momento." : 'Nenhum processo por aqui ainda. Crie o primeiro no botão "Novo processo".'}
            </div>
          )}
          {sortedProcessos.map((p) => {
            const { isOverdue, isUrgent, isConcludedPending, isPaused, isStale } = getListHighlightFlags(p, now);
            const isUnread = hasUnreadForUser(p, currentUser, lastSeenByUser);
            const isFazerUrgente = temAndamentoUrgente(p);
            const tipo = processTypeInfo(p);
            const corTipo = p.classification === "especial" ? DANGER : p.classification === "pessoal" ? SUCCESS_GREEN : "#12A150";
            const meta = statusMeta(p.status, statuses);
            const prazoD = prazoMaisProximo(p);
            let prazoTxt = prazoD ? "Prazo " + fmtDate(prazoD.toISOString()) : "Sem prazo";
            let prazoCor = MUTED;
            if (isOverdue) { prazoTxt = "Prazo vencido"; prazoCor = DANGER; }
            else if (isUrgent) { prazoCor = WARNING_ORANGE; }
            else if (isConcludedPending) { prazoTxt = "Concluído"; }
            else if (isStale) { prazoTxt = "Sem atividade há " + diasDesdeUltimaAtividade(p, now) + " dias"; prazoCor = WARNING_ORANGE; }
            return (
              <div
                key={p.id}
                onClick={() => onSelect(p.id)}
                className={isFazerUrgente ? "urgent-blink-row" : undefined}
                style={{
                  background: isFazerUrgente ? "#7F1D1D" : isConcludedPending ? "#F2FAF5" : "#fff",
                  border: "1px solid #E3E6EE",
                  borderLeft: `5px solid ${corTipo}`,
                  borderRadius: 12,
                  padding: "10px 12px",
                  marginBottom: 9,
                  boxShadow: "0 1px 4px rgba(20,30,70,0.06)",
                  cursor: "pointer",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  {isUnread && <span style={styles.unreadDot} title="Você ainda não viu as novidades deste processo" />}
                  {isFazerUrgente && <span>🔥</span>}
                  {isConcludedPending && <CheckCircle2 size={13} color={SUCCESS_GREEN} />}
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, fontSize: 13, color: isFazerUrgente ? "#FDE047" : corTipo, whiteSpace: "nowrap" }}>
                    {processNumberLabel(p).replace(/^SUB /, "")}
                  </span>
                  {p.parentId && (
                    <span style={{ fontSize: 10, fontWeight: 700, color: MUTED, border: "1px solid #D5D9E3", borderRadius: 4, padding: "1px 5px" }}>↳ SUB</span>
                  )}
                  {p.classification !== "simples" && p.classification && tipo.label !== "SIMPLES" && (
                    <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: 0.8, color: "#fff", background: corTipo, borderRadius: 20, padding: "2px 8px" }}>{tipo.label}</span>
                  )}
                  <span style={{ ...statusPillStyle(meta), marginLeft: "auto", fontSize: 11, fontWeight: 600, padding: "3px 9px", whiteSpace: "nowrap" }}>
                    {meta.label}
                  </span>
                </div>
                <div style={{ fontFamily: "'Nunito', serif", fontWeight: 600, fontSize: 15.5, lineHeight: 1.3, margin: "6px 0 8px", color: isFazerUrgente ? "#FDE047" : INK, wordBreak: "normal", overflowWrap: "anywhere" }}>
                  {p.title}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 12 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#F4F6FF", border: "1px solid #E3E6EE", borderRadius: 20, padding: "3px 10px", minWidth: 0 }}>
                    <span style={{ ...styles.dot, background: sectorColorForId(p.sectorId, setores), flexShrink: 0 }} />
                    {sectorLabel(p.sectorId, setores)}
                  </span>
                  <span style={{ fontWeight: 600, fontSize: 11.5, color: prazoCor, textAlign: "right" }}>{prazoTxt}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
      <table style={styles.table}>
        <thead>
          <tr>
            {(onBulkStatus || onBulkResponsavel) && !isMobile && (
              <th style={{ ...styles.th, position: "sticky", top: 0, background: PAPER, zIndex: 1, width: 28 }} />
            )}
            {/* Pedido do usuário: no celular a tela é estreita demais pra mostrar a
                seleção em lote e o botão de visualização rápida sem apertar o resto
                (em especial o nome do setor) — essas duas colunas ficam só no desktop. */}
            {!isMobile && (
              <th className="no-print" style={{ ...styles.th, position: "sticky", top: 0, background: PAPER, zIndex: 1, width: 24 }} />
            )}
            <th style={{ ...styles.th, position: "sticky", top: 0, background: PAPER, zIndex: 1 }}>Número</th>
            <th style={{ ...styles.th, position: "sticky", top: 0, background: PAPER, zIndex: 1, ...(isMobile ? { maxWidth: 160 } : {}) }}>Título</th>
            {colunas.includes("setor") && (
              <th style={{ ...styles.th, position: "sticky", top: 0, background: PAPER, zIndex: 1, ...(isMobile ? { maxWidth: 110 } : {}) }}>Setor</th>
            )}
            {colunas.includes("responsavel") && (
              <th style={{ ...styles.th, position: "sticky", top: 0, background: PAPER, zIndex: 1 }}>Responsável</th>
            )}
            {colunas.includes("status") && (
              <th style={{ ...styles.th, position: "sticky", top: 0, background: PAPER, zIndex: 1 }}>Status</th>
            )}
            {colunas.includes("prazo") && (
              <th style={{ ...styles.th, position: "sticky", top: 0, background: PAPER, zIndex: 1 }}>Prazo</th>
            )}
            {colunas.includes("diasAtividade") && (
              <th style={{ ...styles.th, position: "sticky", top: 0, background: PAPER, zIndex: 1 }}>Dias sem atividade</th>
            )}
          </tr>
        </thead>
        <tbody>
          {sortedProcessos.length === 0 && (
            <tr>
              <td style={styles.tdEmpty} colSpan={(isMobile ? 2 : 3) + colunas.length + ((onBulkStatus || onBulkResponsavel) && !isMobile ? 1 : 0)}>
                {highlightFilter ? "Nenhum processo nessa condição no momento." : 'Nenhum processo por aqui ainda. Crie o primeiro no botão "Novo processo".'}
              </td>
            </tr>
          )}
          {sortedProcessos.map((p) => {
            const { isOverdue, isUrgent, isConcludedPending, isPaused, isStale } = getListHighlightFlags(p, now);
            const isUnread = hasUnreadForUser(p, currentUser, lastSeenByUser);
            const isFazerUrgente = temAndamentoUrgente(p);
            const rowStyle = isFazerUrgente
              ? styles.trFazerUrgente
              : isOverdue
              ? styles.trHighlight
              : isPaused
              ? styles.trPaused
              : isUrgent
              ? styles.trUrgent
              : isConcludedPending
              ? styles.trConcluded
              : isStale
              ? styles.trStale
              : styles.tr;
            return (
              <tr key={p.id} style={rowStyle} className={isFazerUrgente ? "urgent-blink-row" : undefined} onClick={() => onSelect(p.id)}>
                {(onBulkStatus || onBulkResponsavel) && !isMobile && (
                  <td onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" checked={selecionados.has(p.id)} onChange={() => toggleSelecionado(p.id)} />
                  </td>
                )}
                {!isMobile && (
                  <td className="no-print" onClick={(e) => e.stopPropagation()} style={{ width: 24 }}>
                    <button
                      style={{ ...styles.iconBtn, padding: 2 }}
                      title="Visualização rápida (sem sair da lista)"
                      onClick={() => setQuickViewId(p.id)}
                    >
                      <Eye size={14} color={MUTED} />
                    </button>
                  </td>
                )}
                <td style={{ ...styles.tdMono, color: isFazerUrgente ? "#FDE047" : processNumberColor(p) }}>
                  {isUnread && <span style={styles.unreadDot} title="Você ainda não viu as novidades deste processo" />}
                  {isFazerUrgente && <span style={{ marginRight: 3 }}>🔥</span>}
                  {isOverdue && <AlertCircle size={12} color={DANGER} style={{ verticalAlign: "middle", marginRight: 3 }} />}
                  {isUrgent && <Clock size={12} color={WARNING_ORANGE} style={{ verticalAlign: "middle", marginRight: 3 }} />}
                  {isPaused && <Clock size={12} color="#92620A" style={{ verticalAlign: "middle", marginRight: 3 }} />}
                  {isConcludedPending && <CheckCircle2 size={12} color={SUCCESS_GREEN} style={{ verticalAlign: "middle", marginRight: 3 }} />}
                  {isStale && <Clock size={12} color={MUTED} style={{ verticalAlign: "middle", marginRight: 3 }} />}
                  {p.parentId && "↳ "}
                  {processNumberLabel(p)}
                </td>
                <td
                  style={{
                    ...styles.td,
                    color: isFazerUrgente ? "#FDE047" : undefined,
                    fontWeight: isFazerUrgente ? 700 : undefined,
                    // Pedido do usuário: no celular o título não pode "roubar" todo o
                    // espaço da tela e empurrar o Setor pra fora da área visível —
                    // aqui ele quebra linha normalmente em vez de ficar numa linha só.
                    ...(isMobile ? { whiteSpace: "normal", wordBreak: "break-word", maxWidth: 160 } : {}),
                  }}
                >
                  {p.title}
                </td>
                {colunas.includes("setor") && (
                  <td style={{ ...styles.td, ...(isMobile ? { whiteSpace: "normal" } : {}) }}>
                    <span style={{ ...styles.statusPill, ...(isMobile ? { whiteSpace: "normal", maxWidth: 110 } : {}) }}>
                      <span style={{ ...styles.dot, background: sectorColorForId(p.sectorId, setores), flexShrink: 0 }} /> {sectorLabel(p.sectorId, setores)}
                    </span>
                  </td>
                )}
                {colunas.includes("responsavel") && (
                  <td style={{ ...styles.td, fontSize: 12.5, color: MUTED }}>{nomeResponsavelLista(p) || "—"}</td>
                )}
                {colunas.includes("status") && (
                  <td style={{ ...styles.td, fontSize: 12.5, color: MUTED }}>{(statuses.find((s) => s.id === p.status) || {}).label || p.status}</td>
                )}
                {colunas.includes("prazo") && (
                  <td style={{ ...styles.td, fontSize: 12.5, color: isOverdue ? DANGER : MUTED }}>
                    {(() => {
                      const d = prazoMaisProximo(p);
                      return d ? fmtDate(d.toISOString()) : "—";
                    })()}
                  </td>
                )}
                {colunas.includes("diasAtividade") && (
                  <td style={{ ...styles.td, fontSize: 12.5, color: isStale ? WARNING_ORANGE : MUTED }}>
                    {diasDesdeUltimaAtividade(p, now)}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      )}
      {quickViewId && (
        <QuickViewModal
          processo={sortedProcessos.find((p) => p.id === quickViewId) || processos.find((p) => p.id === quickViewId)}
          setores={setores}
          statuses={statuses}
          colaboradores={colaboradores}
          onClose={() => setQuickViewId(null)}
          onAbrirCompleto={(id) => {
            setQuickViewId(null);
            onSelect(id);
          }}
        />
      )}
    </div>
  );
}

// --- Fase B: critério central de "processo parado", reaproveitado pelo
// indicador e pela lista expandida. Nada aqui baixa dados novos do Firestore —
// só reprocessa o array `processos` que o componente já recebeu por prop.
function diasDesdeUltimaAtividade(p, now) {
  return Math.floor((now - new Date(p.updatedAt || p.createdAt).getTime()) / (24 * 60 * 60 * 1000));
}

// Item 20 — avalia se um processo corresponde à condição de uma regra
// automática. Toda condição é opcional/combinável (AND): se o campo da
// condição não for informado ("todos" ou vazio), ele não filtra nada. Nunca
// avalia nada fora do que foi explicitamente configurado — sem heurística.
function processoCorrespondeRegra(p, regra, now) {
  if (regra.setorId && regra.setorId !== "todos" && p.sectorId !== regra.setorId) return false;
  if (regra.statusId && regra.statusId !== "todos" && p.status !== regra.statusId) return false;
  if (regra.diasSemAtividadeMin && diasDesdeUltimaAtividade(p, now) < regra.diasSemAtividadeMin) return false;
  return true;
}

function temEncaminhamentoPendente(p) {
  return p.events.some(
    (e) => e.kind === "decisao" && Array.isArray(e.encaminhamentos) && e.encaminhamentos.some((it) => !encaminhamentoEstaConcluido(it, p.events))
  );
}

// Item 14 — Detector de inconsistências. Só LÊ os dados já carregados e
// aponta possíveis problemas para revisão humana; não exclui, mescla nem
// corrige nada automaticamente (pedido explícito do documento). Cada
// verificação é independente e usa apenas campos que já existem.
function detectarInconsistencias({ processos, setores, colaboradores, processTemplates, orcamentosLivroCaixa }) {
  const achados = [];

  // A. Processo concluído com encaminhamento obrigatório ainda pendente.
  processos.forEach((p) => {
    if (p.status === "concluido" && temEncaminhamentoPendente(p)) {
      achados.push({
        categoria: "concluido_com_pendencia",
        titulo: "Processo concluído com encaminhamento obrigatório pendente",
        processoId: p.id,
        detalhe: `${processNumberLabel(p)} — ${p.title}`,
      });
    }
  });

  // B. Prazos com data inválida (não interpretável como data).
  processos.forEach((p) => {
    (p.events || []).forEach((e) => {
      if (e.deadline && isNaN(new Date(e.deadline).getTime())) {
        achados.push({
          categoria: "prazo_invalido",
          titulo: "Andamento com data de prazo inválida",
          processoId: p.id,
          seq: e.seq,
          detalhe: `${processNumberLabel(p)} — andamento #${e.seq}: "${e.deadline}"`,
        });
      }
    });
  });

  // C. Referências inválidas — setor, responsável, processo-pai ou modelo
  // apontando para um id que não existe (mais) nos dados carregados.
  processos.forEach((p) => {
    if (p.sectorId && !setores.some((s) => s.id === p.sectorId)) {
      achados.push({
        categoria: "referencia_invalida",
        titulo: "Processo referencia um setor que não existe",
        processoId: p.id,
        detalhe: `${processNumberLabel(p)} — setor "${p.sectorId}"`,
      });
    }
    if (Array.isArray(p.responsavelIds)) {
      p.responsavelIds.forEach((id) => {
        if (!colaboradores.some((c) => c.id === id)) {
          achados.push({
            categoria: "referencia_invalida",
            titulo: "Processo referencia um responsável que não existe",
            processoId: p.id,
            detalhe: `${processNumberLabel(p)} — responsável "${id}"`,
          });
        }
      });
    }
    if (p.parentId && !processos.some((p2) => p2.id === p.parentId)) {
      achados.push({
        categoria: "referencia_invalida",
        titulo: "Processo referencia um processo-pai que não existe",
        processoId: p.id,
        detalhe: `${processNumberLabel(p)} — processo-pai "${p.parentId}"`,
      });
    }
    if (p.templateId && !(processTemplates || []).some((t) => t.id === p.templateId)) {
      achados.push({
        categoria: "referencia_invalida",
        titulo: "Processo referencia um modelo de processo que não existe",
        processoId: p.id,
        detalhe: `${processNumberLabel(p)} — modelo "${p.templateId}"`,
      });
    }
  });

  // D. Possíveis processos duplicados — mesmo título e mesmo setor, nenhum
  // dos dois arquivado. Não assume que SÃO duplicados: só aponta pra revisão.
  const grupos = new Map();
  processos
    .filter((p) => !p.archived && p.title && p.title.trim())
    .forEach((p) => {
      const chave = `${p.sectorId || "sem-setor"}|${p.title.trim().toLowerCase()}`;
      if (!grupos.has(chave)) grupos.set(chave, []);
      grupos.get(chave).push(p);
    });
  grupos.forEach((grupo) => {
    if (grupo.length > 1) {
      achados.push({
        categoria: "possivel_duplicado",
        titulo: "Possíveis processos duplicados (mesmo título e setor)",
        processoId: grupo[0].id,
        detalhe: grupo.map((p) => processNumberLabel(p)).join(", ") + ` — "${grupo[0].title}"`,
      });
    }
  });

  // E. Solicitações financeiras (Livro Caixa) referenciando um processo que
  // não existe mais neste sistema — a ponta mais visível de uma dessincronia.
  (orcamentosLivroCaixa || []).forEach((o) => {
    if (o.processoId && !processos.some((p) => p.id === o.processoId)) {
      achados.push({
        categoria: "financeiro_dessincronizado",
        titulo: "Orçamento do Livro Caixa referencia um processo que não existe",
        processoId: null,
        detalhe: `Orçamento ${o.numero ? `nº ${o.numero}` : o.id} — processo "${o.processoId}"`,
      });
    }
  });

  return achados;
}

function temEventoAbertoAtribuido(p) {
  const OPEN_STATUSES = [
    "andamento",
    "aguarda",
    "aguarda_compra",
    "aguarda_recebimento",
    "aguardando_resposta",
    "fazer_urgente",
    "execucao_travada",
    "em_votacao",
    "em_acompanhamento",
    "em_analise",
    "aguarda_analise",
  ];
  return p.events.some((e) => e.kind === "evento" && e.assignedToId && OPEN_STATUSES.includes(e.status));
}

function temPrazoFuturoPendente(p, now) {
  return p.events.some((e) => e.kind === "evento" && e.deadline && e.status !== "realizado" && new Date(e.deadline).getTime() > now);
}

function temResponsavel(p) {
  return (Array.isArray(p.responsavelIds) && p.responsavelIds.length > 0) || !!(p.responsible && p.responsible.trim());
}

// Categoriza UM processo "parado" (já filtrado por dias de inatividade).
// Cada motivo só é atribuído se houver dado real que o sustente — quando nada
// bate, cai em "pendente de análise" em vez de inventar uma causa.
function motivoParado(p, now) {
  if (temPrazoFuturoPendente(p, now)) return { id: "prazo_futuro", label: "Aguardando prazo ou etapa futura", tone: "muted" };
  if (p.aguardaDecisao) return { id: "decisao", label: "Aguardando decisão", tone: "purple" };
  // pausedAt é setado quando uma decisão intermediária/final marca o processo
  // como parado de propósito (ver patch.pausedAt em changeProcessClassification
  // e nos handlers de decisão) — ou seja, já é um motivo explícito registrado
  // pelo próprio sistema, não uma suposição nossa.
  if (p.pausedAt) return { id: "pausado", label: "Processo parado por decisão (aguardando execução)", tone: "orange" };
  if (temEncaminhamentoPendente(p)) return { id: "encaminhamento", label: "Aguardando encaminhamento", tone: "amber" };
  if (temEventoAbertoAtribuido(p)) return { id: "responsavel_acao", label: "Aguardando ação de um responsável", tone: "orange" };
  if (!temResponsavel(p)) return { id: "sem_responsavel", label: "Pendente de análise (sem responsável)", tone: "danger" };
  return { id: "sem_movimentacao", label: "Sem movimentação além do limite", tone: "danger" };
}

// Processos ativos = não arquivados, não excluídos, não pessoais, não
// concluídos/cancelados — é sobre esse conjunto que todos os indicadores da
// Fase B são calculados (igual ao critério que a própria tela de Lista já usa
// para "visibleProcessos", só que também tirando concluído/cancelado).
function processosAtivosPara(processos) {
  return processos.filter((p) => p.status !== "concluido" && p.status !== "cancelado");
}

const PENDING_TONE_STYLE = {
  muted: { color: MUTED },
  purple: { color: "#6D28D9", fontWeight: 600 },
  amber: { color: "#92620A", fontWeight: 600 },
  orange: { color: WARNING_ORANGE, fontWeight: 600 },
  danger: { color: DANGER, fontWeight: 600 },
};

// Diz se o processo `p` tem `colabId` como responsável — tanto pelo campo
// moderno (responsavelIds, array de ids) quanto pelo legado (responsible,
// nome digitado à mão). Mesma função usada pro filtro e pra montar a lista
// de responsáveis disponíveis, pra garantir que as duas coisas usem
// exatamente o mesmo critério.
function temResponsavelEspecifico(p, colabId, colaboradores) {
  if (Array.isArray(p.responsavelIds) && p.responsavelIds.includes(colabId)) return true;
  if (p.responsible) {
    const colab = colaboradores.find((c) => c.id === colabId);
    if (colab && colab.name && p.responsible.trim().toLowerCase() === colab.name.trim().toLowerCase()) return true;
  }
  return false;
}

const SEMANA_DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"];
function semanaIsoDe(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

function SemanaView({ processos, setores, statuses, semana, onSave, onIncluir, onSelect }) {
  const [busca, setBusca] = useState("");
  const segundaAtual = semanaIsoDe(new Date());
  const hojeIdx = (new Date().getDay() + 6) % 7;
  const itens = semana && Array.isArray(semana.itens) ? semana.itens : [];
  const semanaVelha = semana && semana.weekStart && semana.weekStart !== segundaAtual;
  const ini = new Date(segundaAtual + "T00:00:00");
  const fim = new Date(ini);
  fim.setDate(fim.getDate() + 6);
  const fmt = (d) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  const feitos = itens.filter((x) => x.feito).length;
  const pct = itens.length ? Math.round((feitos / itens.length) * 100) : 0;
  const salvar = (novos, ws) => onSave({ weekStart: ws || (semana && semana.weekStart) || segundaAtual, itens: novos });
  const porId = (id) => processos.find((p) => p.id === id);

  const q = busca.trim().toLowerCase();
  const resultados = q
    ? processos
        .filter((p) => !p.archived && !itens.some((x) => x.id === p.id) && (processNumberLabel(p).toLowerCase().includes(q) || (p.title || "").toLowerCase().includes(q)))
        .slice(0, 8)
    : [];

  function novaSemana(trazer) {
    onSave({ weekStart: segundaAtual, itens: trazer ? itens.filter((x) => !x.feito).map((x) => ({ ...x, dia: "" })) : [] });
  }

  const grupos = [...SEMANA_DIAS.map((nome, i) => ({ chave: String(i), nome, i })), { chave: "", nome: "Qualquer dia da semana", i: -1 }];

  function cartao(it) {
    const p = porId(it.id);
    const corTipo = p ? (p.classification === "especial" ? DANGER : p.classification === "pessoal" ? SUCCESS_GREEN : "#12A150") : MUTED;
    const meta = p ? statusMeta(p.status, statuses) : null;
    return (
      <div key={it.id} style={{ display: "flex", alignItems: "center", gap: 10, background: it.feito ? "#F2FAF5" : "#fff", border: "1px solid #E3E6EE", borderLeft: `5px solid ${corTipo}`, borderRadius: 14, padding: "10px 12px", marginBottom: 8, boxShadow: "0 1px 4px rgba(20,30,70,0.06)", flexWrap: "wrap" }}>
        <button
          title={it.feito ? "Marcar como não feito" : "Marcar como feito"}
          onClick={() => salvar(itens.map((x) => (x.id === it.id ? { ...x, feito: !x.feito } : x)))}
          style={{ width: 30, height: 30, borderRadius: "50%", border: `2px solid ${it.feito ? SUCCESS_GREEN : "#C8F0D8"}`, background: it.feito ? SUCCESS_GREEN : "#fff", color: "#fff", fontSize: 16, cursor: "pointer", flexShrink: 0, padding: 0 }}
        >
          {it.feito ? "✓" : ""}
        </button>
        <div style={{ flex: "1 1 180px", minWidth: 0, cursor: p ? "pointer" : "default" }} onClick={() => p && onSelect(p.id)}>
          {p ? (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, fontSize: 13, color: corTipo }}>{processNumberLabel(p)}</span>
                <span style={{ ...statusPillStyle(meta), fontSize: 11, fontWeight: 600, padding: "2px 9px" }}>{meta.label}</span>
              </div>
              <div style={{ fontFamily: "'Nunito', serif", fontWeight: 600, fontSize: 15.5, lineHeight: 1.3, marginTop: 3, overflowWrap: "anywhere", textDecoration: it.feito ? "line-through" : "none", opacity: it.feito ? 0.65 : 1 }}>{p.title}</div>
            </>
          ) : (
            <div style={{ color: MUTED, fontSize: 13 }}>Este processo não existe mais.</div>
          )}
        </div>
        <select
          style={{ ...styles.composerStatusSelect, fontSize: 13, padding: "6px 8px" }}
          value={it.dia || ""}
          onChange={(e) => salvar(itens.map((x) => (x.id === it.id ? { ...x, dia: e.target.value } : x)))}
        >
          <option value="">Qualquer dia</option>
          {SEMANA_DIAS.map((n, i) => (
            <option key={n} value={String(i)}>{n}</option>
          ))}
        </select>
        <button title="Tirar da semana" onClick={() => salvar(itens.filter((x) => x.id !== it.id))} style={{ border: "none", background: "transparent", color: MUTED, cursor: "pointer", fontSize: 18, padding: 4 }}>
          ✕
        </button>
      </div>
    );
  }

  return (
    <div style={{ ...styles.sectorsHomeWrap, maxWidth: "100%", boxSizing: "border-box" }}>
      <div style={{ background: "linear-gradient(120deg, #04241A, #0B5D3F 60%, #12A150)", borderRadius: 14, padding: "18px 20px", color: "#fff", boxShadow: "0 4px 14px rgba(18, 161, 80,0.3)" }}>
        <div style={{ fontFamily: "'Nunito', serif", fontWeight: 600, fontSize: 26 }}>🗓️ Processos da Semana</div>
        <div style={{ fontSize: 13.5, opacity: 0.85, marginTop: 2 }}>Semana de {fmt(ini)} a {fmt(fim)} — os processos em que você vai trabalhar.</div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 14 }}>
          <div style={{ flex: 1, height: 8, background: "rgba(255,255,255,0.2)", borderRadius: 4 }}>
            <div style={{ height: 8, width: `${pct}%`, background: "#F3D58A", borderRadius: 4 }} />
          </div>
          <span style={{ fontWeight: 700, fontSize: 14 }}>{feitos} de {itens.length} feitos</span>
        </div>
      </div>

      {semanaVelha && (
        <div style={{ marginTop: 12, background: "#FFFCF3", border: "1px solid #E8D9A8", borderLeft: "5px solid #C9993A", borderRadius: 14, padding: "12px 14px" }}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>Essa lista é da semana passada. Começar a nova semana?</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button style={{ ...styles.addEventBtn, borderRadius: 20 }} onClick={() => novaSemana(true)}>Trazer só os que não terminei</button>
            <button style={{ ...styles.secondaryBtn, borderRadius: 20 }} onClick={() => novaSemana(false)}>Começar vazia</button>
          </div>
        </div>
      )}

      <div style={{ marginTop: 14, background: "#fff", border: "1px solid #E3E6EE", borderRadius: 14, padding: 12, boxShadow: "0 1px 4px rgba(20,30,70,0.06)" }}>
        <div style={{ fontFamily: "'Nunito', serif", fontWeight: 600, fontSize: 16, marginBottom: 8 }}>➕ Incluir processo na semana</div>
        <input style={{ ...styles.input, width: "100%", boxSizing: "border-box" }} placeholder="Digite o número ou o título do processo…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        {q && resultados.length === 0 && <div style={{ color: MUTED, fontSize: 13, marginTop: 8 }}>Nenhum processo encontrado (ou ele já está na semana).</div>}
        {resultados.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              onIncluir(p.id, { weekStart: (semana && semana.weekStart) || segundaAtual, itens: [...itens, { id: p.id, dia: "", feito: false }] });
              setBusca("");
            }}
            style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", textAlign: "left", background: "#F6F8FF", border: "1px solid #E3E6EE", borderRadius: 10, padding: "8px 10px", marginTop: 6, cursor: "pointer", fontFamily: "inherit" }}
          >
            <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, fontSize: 12.5, color: processNumberColor(p), whiteSpace: "nowrap" }}>{processNumberLabel(p)}</span>
            <span style={{ flex: 1, minWidth: 0, fontSize: 14, overflowWrap: "anywhere" }}>{p.title}</span>
            <span style={{ color: "#12A150", fontWeight: 700, fontSize: 13 }}>+ Incluir</span>
          </button>
        ))}
      </div>

      {itens.length === 0 ? (
        <div style={{ marginTop: 14, textAlign: "center", color: MUTED, padding: 24, border: "2px dashed #C8F0D8", borderRadius: 14 }}>
          Nenhum processo na semana ainda. Use a busca acima para incluir os que você vai trabalhar.
        </div>
      ) : (
        grupos.map((g) => {
          const doDia = itens.filter((x) => (x.dia || "") === g.chave);
          if (doDia.length === 0) return null;
          const ehHoje = g.i === hojeIdx;
          return (
            <div key={g.chave || "qualquer"} style={{ marginTop: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <span style={{ background: ehHoje ? "#C2410C" : g.i === -1 ? "#78716C" : "#12A150", color: "#fff", borderRadius: 20, padding: "3px 12px", fontSize: 12.5, fontWeight: 800 }}>{g.nome}{ehHoje ? " — HOJE" : ""}</span>
                <span style={{ color: MUTED, fontSize: 12.5 }}>{doDia.length} processo{doDia.length > 1 ? "s" : ""}</span>
              </div>
              {doDia.map(cartao)}
            </div>
          );
        })
      )}
    </div>
  );
}

function PautaColocarModal({ processo, seqsIniciais, onClose, onConfirm }) {
  const [assunto, setAssunto] = useState("");
  const [sel, setSel] = useState(seqsIniciais || []);
  if (!processo) return null;
  const evs = processo.events.filter((e) => !e.auto && !e.reuniaoConclusao);
  return (
    <div style={styles.modalOverlay} onClick={onClose}>
      <div style={{ ...styles.modal, maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <div>
            <div style={styles.modalStampLabel}>💬 Pauta de Reunião</div>
            <div style={{ ...styles.modalStamp, fontFamily: "'Nunito', serif", fontSize: 18 }}>{processNumberLabel(processo)} — {processo.title}</div>
          </div>
          <button style={styles.iconBtn} onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div style={{ fontSize: 13, fontWeight: 700, color: "#5B21B6", marginBottom: 4 }}>Sobre o que vamos conversar?</div>
        <textarea
          autoFocus
          style={{ ...styles.input, width: "100%", boxSizing: "border-box", minHeight: 64, resize: "vertical" }}
          placeholder="Ex.: Ver se compensa trocar de fornecedor"
          value={assunto}
          onChange={(e) => setAssunto(e.target.value)}
          maxLength={400}
        />
        <div style={{ fontSize: 13, fontWeight: 700, margin: "12px 0 4px" }}>
          Andamentos (opcional — se não marcar nenhum, vai o processo inteiro)
        </div>
        <div style={{ maxHeight: 200, overflowY: "auto", border: "1px solid #E3E6EE", borderRadius: 8 }}>
          {evs.map((e) => (
            <label key={e.seq} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "7px 10px", borderBottom: "1px solid #F0F1F5", cursor: "pointer", fontSize: 13.5 }}>
              <input
                type="checkbox"
                checked={sel.includes(e.seq)}
                onChange={() => setSel((cur) => (cur.includes(e.seq) ? cur.filter((x) => x !== e.seq) : [...cur, e.seq]))}
              />
              <span>
                <strong>nº {plainNumber(e.seq)}</strong> — {(htmlToPlainText(e.description) || "(sem texto)").slice(0, 110)}
              </span>
            </label>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 12, justifyContent: "flex-end" }}>
          <button style={styles.secondaryBtn} onClick={onClose}>Cancelar</button>
          <button style={styles.addEventBtn} onClick={() => onConfirm(sel, assunto)}>💬 Colocar na pauta</button>
        </div>
      </div>
    </div>
  );
}

function PautaConcluirModal({ item, processo, onClose, onConfirm }) {
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  return (
    <div style={styles.modalOverlay} onClick={enviando ? undefined : onClose}>
      <div style={{ ...styles.modal, maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <div>
            <div style={styles.modalStampLabel}>🗣️ Concluir reunião</div>
            <div style={{ ...styles.modalStamp, fontFamily: "'Nunito', serif", fontSize: 18 }}>
              {processo ? `${processNumberLabel(processo)} — ${processo.title}` : "Processo"}
            </div>
          </div>
          <button style={styles.iconBtn} onClick={onClose} disabled={enviando}>
            <X size={16} />
          </button>
        </div>
        {item.assunto && (
          <div style={{ fontSize: 13.5, color: "#4C1D95", marginBottom: 8 }}>
            <strong>Assunto:</strong> {item.assunto}
          </div>
        )}
        <div style={{ fontSize: 13, fontWeight: 700, color: "#5B21B6", marginBottom: 4 }}>O que foi falado e decidido na reunião?</div>
        <textarea
          autoFocus
          style={{ ...styles.input, width: "100%", boxSizing: "border-box", minHeight: 110, resize: "vertical" }}
          placeholder="Ex.: Decidimos trocar de fornecedor a partir de janeiro."
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <div style={{ fontSize: 12.5, color: MUTED, marginTop: 6 }}>
          Isso vira um andamento no processo, destacado como "Falado e decidido em reunião", e o item sai da pauta.
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 12, justifyContent: "flex-end" }}>
          <button style={styles.secondaryBtn} onClick={onClose} disabled={enviando}>Cancelar</button>
          <button
            style={{ ...styles.addEventBtn, opacity: enviando || !texto.trim() ? 0.5 : 1 }}
            disabled={enviando || !texto.trim()}
            onClick={() => {
              setEnviando(true);
              onConfirm(texto);
            }}
          >
            ✔ Registrar e tirar da pauta
          </button>
        </div>
      </div>
    </div>
  );
}

function PautaView({ processos, statuses, itens, onSelect, onTirar, onConcluir }) {
  const cartoes = itens
    .map((it) => {
      const p = processos.find((x) => x.id === it.processId);
      if (!p || p.archived) return null;
      return { it, p, evs: (it.seqs || []).map((sq) => p.events.find((e) => e.seq === sq)).filter(Boolean) };
    })
    .filter(Boolean);
  return (
    <div style={{ ...styles.sectorsHomeWrap, maxWidth: "100%", boxSizing: "border-box" }}>
      <div style={{ background: "linear-gradient(120deg, #04241A, #0B5D3F 60%, #12A150)", borderRadius: 14, padding: "18px 20px", color: "#fff" }}>
        <div style={{ fontFamily: "'Nunito', serif", fontWeight: 600, fontSize: 26 }}>💬 Pauta de Reunião</div>
        <div style={{ fontSize: 13.5, opacity: 0.9, marginTop: 2 }}>
          Processos e andamentos para conversar na reunião. A pauta é de todos. Depois de conversar, registre o que foi decidido: vira um andamento no processo.
        </div>
        <div style={{ marginTop: 10, fontWeight: 700, fontSize: 14 }}>
          {cartoes.length} item{cartoes.length === 1 ? "" : "s"} na pauta
        </div>
      </div>
      {cartoes.length === 0 ? (
        <div style={{ marginTop: 14, textAlign: "center", color: MUTED, padding: 24, border: "2px dashed #D8C8FF", borderRadius: 14 }}>
          A pauta está vazia. Abra um processo e use "💬 Levar este processo para a pauta" ou "💬 Levar para a pauta" em um andamento.
        </div>
      ) : (
        cartoes.map(({ it, p, evs }) => {
          const meta = statusMeta(p.status, statuses);
          return (
            <div key={it.id} style={{ marginTop: 14, background: "#fff", border: "1px solid #E3E6EE", borderRadius: 14, padding: 14, boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", cursor: "pointer" }} onClick={() => onSelect(p.id)}>
                <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, fontSize: 13, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
                <span style={{ ...statusPillStyle(meta), fontSize: 11, fontWeight: 600, padding: "2px 9px" }}>{meta.label}</span>
                <span style={{ marginLeft: "auto", fontSize: 12, color: MUTED }}>
                  {it.porNome ? `por ${it.porNome} · ` : ""}{fmtDateTime(it.em)}
                </span>
              </div>
              <div style={{ fontFamily: "'Nunito', serif", fontWeight: 600, fontSize: 16.5, lineHeight: 1.3, marginTop: 3, overflowWrap: "anywhere", cursor: "pointer" }} onClick={() => onSelect(p.id)}>
                {p.title}
              </div>
              <div style={{ marginTop: 8, background: "#F5F0FF", border: "2px solid #8B5CF6", borderLeft: "8px solid #5B21B6", borderRadius: 10, padding: "9px 12px", fontSize: 14.5 }}>
                <span style={{ fontWeight: 800, color: "#5B21B6" }}>💬 Assunto: </span>
                {it.assunto || <span style={{ color: MUTED }}>(sem descrição)</span>}
                <div style={{ fontSize: 12.5, color: "#5B21B6", marginTop: 3, fontWeight: 700 }}>
                  {(it.seqs || []).length === 0 ? "Processo inteiro" : `${evs.length} andamento${evs.length === 1 ? "" : "s"} para discutir`}
                </div>
              </div>
              {evs.map((e) => (
                <div key={e.seq} style={{ marginTop: 8, background: "#FBF9FF", border: "1.5px solid #C4B5FD", borderRadius: 10, padding: "8px 12px" }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: "#5B21B6" }}>Andamento nº {plainNumber(e.seq)} · {fmtDateTime(e.date)}</div>
                  <div style={{ marginTop: 4, fontSize: 14.5, lineHeight: 1.5, overflowWrap: "anywhere" }}>{htmlToPlainText(e.description) || "(sem texto)"}</div>
                  <button style={{ ...styles.addEventBtn, marginTop: 6 }} onClick={() => onSelect(p.id, e.seq)}>Abrir este andamento</button>
                </div>
              ))}
              <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                <button style={styles.addEventBtn} onClick={() => onConcluir(it.id)}>🗣️ Concluir reunião (registrar decisão)</button>
                <button style={styles.secondaryBtn} onClick={() => onSelect(p.id)}>Abrir processo</button>
                <button
                  style={{ ...styles.secondaryBtn, borderColor: "#E0A9A4", color: DANGER, fontWeight: 700 }}
                  onClick={() => onTirar(it.id)}
                  title="Tira da pauta sem registrar nada no processo"
                >
                  ✕ Tirar da pauta
                </button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

function ExecutarView({ processos, statuses, lista, onSave, onSelect }) {
  const concluido = (e) => !e || e.status === "realizado" || e.status === "nao_sera_realizado";
  const cartoes = lista
    .map((it) => {
      const p = processos.find((x) => x.id === it.id);
      if (!p || p.archived) return null;
      const evs = (it.seqs || []).map((sq) => p.events.find((e) => e.seq === sq)).filter((e) => e && !concluido(e));
      if (evs.length === 0) return null;
      return { it, p, evs };
    })
    .filter(Boolean);
  const total = cartoes.reduce((n, c) => n + c.evs.length, 0);
  const tirarProcesso = (id) => onSave(lista.filter((i) => i.id !== id));
  const tirarAndamento = (id, seq) =>
    onSave(
      lista
        .map((i) => (i.id === id ? { ...i, seqs: (i.seqs || []).filter((x) => x !== seq) } : i))
        .filter((i) => (i.seqs || []).length > 0)
    );
  return (
    <div style={{ ...styles.sectorsHomeWrap, maxWidth: "100%", boxSizing: "border-box" }}>
      <div style={{ background: "linear-gradient(120deg, #04241A, #0B5D3F 60%, #12A150)", borderRadius: 14, padding: "18px 20px", color: "#fff" }}>
        <div style={{ fontFamily: "'Nunito', serif", fontWeight: 600, fontSize: 26 }}>▶️ Andamento a Executar</div>
        <div style={{ fontSize: 13.5, opacity: 0.85, marginTop: 2 }}>
          Os andamentos que você marcou para executar. Quando o andamento é concluído, ele sai daqui sozinho.
        </div>
        <div style={{ marginTop: 10, fontWeight: 700, fontSize: 14 }}>
          {total} andamento{total === 1 ? "" : "s"} em {cartoes.length} processo{cartoes.length === 1 ? "" : "s"}
        </div>
      </div>
      {cartoes.length === 0 ? (
        <div style={{ marginTop: 14, textAlign: "center", color: MUTED, padding: 24, border: "2px dashed #C8F0D8", borderRadius: 14 }}>
          Nada para executar agora. Abra um processo, marque os andamentos com "☐ Marcar para executar" e toque em "▶️ Botar para executar".
        </div>
      ) : (
        cartoes.map(({ it, p, evs }) => {
          const meta = statusMeta(p.status, statuses);
          return (
            <div key={p.id} style={{ marginTop: 14, background: "#fff", border: "1px solid #E3E6EE", borderRadius: 14, padding: 14, boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
                <div style={{ flex: "1 1 220px", minWidth: 0, cursor: "pointer" }} onClick={() => onSelect(p.id)}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, fontSize: 13, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
                    <span style={{ ...statusPillStyle(meta), fontSize: 11, fontWeight: 600, padding: "2px 9px" }}>{meta.label}</span>
                  </div>
                  <div style={{ fontFamily: "'Nunito', serif", fontWeight: 600, fontSize: 16.5, lineHeight: 1.3, marginTop: 3, overflowWrap: "anywhere" }}>{p.title}</div>
                </div>
                <button
                  style={{ ...styles.secondaryBtn, borderColor: "#E0A9A4", color: DANGER, fontWeight: 700 }}
                  onClick={() => tirarProcesso(p.id)}
                  title="Tira este processo da aba, mesmo que o andamento não tenha sido concluído"
                >
                  ✕ Tirar daqui
                </button>
              </div>
              {evs.map((e) => {
                const st = e.status ? eventStatusMeta(e.status) : null;
                return (
                  <div
                    key={e.seq}
                    style={{ marginTop: 10, background: "#FFF7E0", border: "2px solid #C9993A", borderLeft: "8px solid #C9993A", borderRadius: 10, padding: "10px 12px" }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 12.5, fontWeight: 700, color: "#7A5200" }}>
                      <span>▶️ EXECUTAR — andamento nº {plainNumber(e.seq)}</span>
                      {st && <span style={{ ...statusPillStyle(st), fontSize: 11, fontWeight: 600, padding: "1px 8px" }}>{st.label}</span>}
                      <span style={{ marginLeft: "auto", fontWeight: 400, color: MUTED }}>{fmtDateTime(e.date)}</span>
                    </div>
                    <div style={{ marginTop: 6, fontSize: 15, lineHeight: 1.5, overflowWrap: "anywhere" }}>
                      {htmlToPlainText(e.description) || "(sem texto)"}
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                      <button style={styles.addEventBtn} onClick={() => onSelect(p.id, e.seq)}>Abrir este andamento</button>
                      <button style={styles.secondaryBtn} onClick={() => tirarAndamento(p.id, e.seq)}>✕ Tirar só este</button>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })
      )}
    </div>
  );
}

function PainelView({
  processos,
  setores,
  statuses,
  colaboradores,
  onSelect,
  setorFilter,
  onSetorFilterChange,
  responsavelFilter,
  onResponsavelFilterChange,
  expanded,
  onExpandedChange,
  staleDays,
  onStaleDaysChange,
}) {
  const now = Date.now();

  // Filtro por setor é aplicado primeiro — a lista de responsáveis disponível
  // no segundo filtro é calculada SOBRE esse subconjunto, pra não oferecer
  // nomes de gente que não tem nenhum processo naquele setor, mas também sem
  // esconder ninguém que realmente tenha (ela vem direto dos dados reais, não
  // de uma lista fixa de colaboradores).
  const porSetor = setorFilter === "todos" ? processos : processos.filter((p) => p.sectorId === setorFilter);

  const responsavelOptions = colaboradores
    .filter((c) => porSetor.some((p) => temResponsavelEspecifico(p, c.id, colaboradores)))
    .sort((a, b) => (a.name || "").localeCompare(b.name || ""));

  const base =
    responsavelFilter === "todos" ? porSetor : porSetor.filter((p) => temResponsavelEspecifico(p, responsavelFilter, colaboradores));
  const ativos = processosAtivosPara(base);
  const filtrosAtivos = setorFilter !== "todos" || responsavelFilter !== "todos";

  // A. Prazos vencidos/próximos (comportamento já existente, preservado)
  const deadlineRows = base
    .map((p) => {
      const soonest = [...p.events]
        .filter((e) => e.kind === "evento" && e.deadline)
        .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))[0];
      if (!soonest) return null;
      const info = deadlineInfo(soonest.deadline, now);
      if (!info.overdue && !info.urgent) return null;
      return { p, seq: soonest.seq, info };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(a.p.events.find((e) => e.seq === a.seq).deadline) - new Date(b.p.events.find((e) => e.seq === b.seq).deadline));

  // B. Aguardando decisão (comportamento já existente, preservado)
  const decisionRows = base.filter((p) => p.aguardaDecisao);

  // C. Processos mais antigos (comportamento já existente, preservado)
  const oldestRows = [...base].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)).slice(0, 10);

  // D. Checklists em andamento (comportamento já existente, preservado)
  const checklistRows = base
    .map((p) => ({ p, pct: checklistPercent(p) }))
    .filter(({ pct }) => pct !== null && pct < 100)
    .sort((a, b) => b.pct - a.pct);

  // E. NOVO — processos sem responsável. Exclui estados administrativos de
  // fila (FIXED_FLOW_STATUS_IDS) onde ainda não cabe ter um responsável.
  const semResponsavelRows = ativos.filter((p) => !FIXED_FLOW_STATUS_IDS.includes(p.status) && !temResponsavel(p));

  // F. NOVO — processos sem prazo. Exclui processos pausados, aguardando
  // decisão administrativa, ou em fila de fluxo fixo (ainda não é a hora de
  // ter prazo de andamento).
  const semPrazoRows = ativos.filter(
    (p) =>
      !p.pausedAt &&
      !p.aguardaDecisao &&
      !FIXED_FLOW_STATUS_IDS.includes(p.status) &&
      !p.events.some((e) => e.kind === "evento" && e.deadline)
  );

  // G. NOVO — pendências por setor (conta processo uma única vez por setor)
  const porSetorMap = new Map();
  ativos.forEach((p) => {
    const key = p.sectorId || "sem-setor";
    porSetorMap.set(key, (porSetorMap.get(key) || 0) + 1);
  });
  const porSetorRows = setores
    .map((s) => ({ setor: s, count: porSetorMap.get(s.id) || 0 }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);

  // H. NOVO — processos parados, com motivo diferenciado (ver motivoParado)
  const paradoRows = ativos
    .filter((p) => diasDesdeUltimaAtividade(p, now) >= staleDays)
    .map((p) => ({ p, motivo: motivoParado(p, now), dias: diasDesdeUltimaAtividade(p, now) }))
    .sort((a, b) => b.dias - a.dias);
  const paradoPorMotivo = new Map();
  paradoRows.forEach(({ motivo }) => paradoPorMotivo.set(motivo.id, (paradoPorMotivo.get(motivo.id) || 0) + 1));

  function toggle(key) {
    onExpandedChange(expanded === key ? null : key);
  }

  function nomeResponsavel(p) {
    if (Array.isArray(p.responsavelIds) && p.responsavelIds.length) {
      return p.responsavelIds
        .map((id) => (colaboradores.find((c) => c.id === id) || {}).name)
        .filter(Boolean)
        .join(", ");
    }
    return p.responsible || "—";
  }

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeTitle}>Painel</div>
      <div style={styles.brandSub}>Uma visão rápida do que precisa de atenção agora.</div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginTop: 16 }}>
        {[
          { id: "prazos", n: deadlineRows.length, t: "Prazos vencendo", cor: "#B3261E" },
          { id: "decisao", n: decisionRows.length, t: "Aguardando decisão", cor: "#6D28D9" },
          { id: "semResponsavel", n: semResponsavelRows.length, t: "Sem responsável", cor: "#C2410C", exp: true },
          { id: "parados", n: paradoRows.length, t: "Parados", cor: "#78716C", exp: true },
          { id: "checklists", n: checklistRows.length, t: "Checklists abertos", cor: "#0E7490" },
        ].map((k) => (
          <button
            key={k.id}
            style={{ textAlign: "left", cursor: "pointer", background: "#fff", border: "1px solid #E3E6EE", borderTop: `4px solid ${k.cor}`, borderRadius: 12, padding: "10px 12px", boxShadow: "0 1px 4px rgba(20,30,70,0.06)" }}
            onClick={() => {
              if (k.exp) onExpandedChange(k.id);
              setTimeout(() => {
                const el = document.getElementById("painel-" + k.id);
                if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
              }, 50);
            }}
          >
            <div style={{ fontFamily: "'Nunito', serif", fontWeight: 600, fontSize: 28, lineHeight: 1, color: k.n > 0 ? k.cor : MUTED }}>{k.n}</div>
            <div style={{ fontSize: 12, color: MUTED, marginTop: 4 }}>{k.t}</div>
          </button>
        ))}
      </div>

      <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 14, flexWrap: "wrap" }}>
        <select
          style={{ ...(styles.selectSmall || styles.select), width: "auto" }}
          value={setorFilter}
          onChange={(e) => {
            onSetorFilterChange(e.target.value);
            // Se o responsável selecionado não tiver processo no novo setor,
            // volta pra "todos" em vez de deixar um filtro combinando que não
            // bate com nenhum processo sem avisar o porquê.
            onResponsavelFilterChange("todos");
          }}
        >
          <option value="todos">Todos os setores</option>
          {setores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          style={{ ...(styles.selectSmall || styles.select), width: "auto" }}
          value={responsavelFilter}
          onChange={(e) => onResponsavelFilterChange(e.target.value)}
        >
          <option value="todos">Todos os responsáveis</option>
          {responsavelOptions.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {filtrosAtivos && (
          <button
            style={styles.filterChip}
            onClick={() => {
              onSetorFilterChange("todos");
              onResponsavelFilterChange("todos");
            }}
          >
            <X size={12} style={{ verticalAlign: "middle", marginRight: 3 }} />
            Limpar filtros
          </button>
        )}
        <button
          style={styles.filterChip}
          onClick={() => {
            const linhas = [
              ["Número", "Título", "Setor", "Status", "Responsável", "Dias sem atividade"],
              ...ativos.map((p) => [
                processNumberLabel(p),
                p.title,
                sectorLabel(p.sectorId, setores),
                (statuses.find((s) => s.id === p.status) || {}).label || p.status,
                nomeResponsavel(p),
                diasDesdeUltimaAtividade(p, now),
              ]),
            ];
            exportarCSV(linhas, `pendencias-${new Date().toISOString().slice(0, 10)}.csv`);
          }}
        >
          Exportar pendências (CSV)
        </button>
        <RelatorioPendenciasPdfButton
          ativos={ativos}
          statuses={statuses}
          setores={setores}
          colaboradores={colaboradores}
          nomeResponsavel={nomeResponsavel}
          diasFn={(p) => diasDesdeUltimaAtividade(p, now)}
          titulo="Relatório de pendências"
          filtrosDescricao={filtrosAtivos ? "setor e/ou responsável selecionados" : ""}
        />
        <label style={{ fontSize: 13, color: MUTED, display: "flex", alignItems: "center", gap: 6 }}>
          Dias p/ considerar parado (vale pra todos os usuários):
          <input
            type="number"
            min={1}
            max={365}
            style={{ ...styles.input, width: 56, padding: "4px 6px" }}
            value={staleDays}
            onChange={(e) => onStaleDaysChange(e.target.value)}
          />
        </label>
      </div>

      <div id="painel-prazos" style={{ ...styles.panelSection, marginTop: 14, background: "#fff", border: "1px solid #E3E6EE", borderLeft: "5px solid #B3261E", borderRadius: 14, padding: "14px 14px 8px", boxShadow: "0 1px 4px rgba(20,30,70,0.06)" }}>
        <div style={styles.panelSectionHeader}>
          <NavIcone cor="#B3261E"><Clock size={15} color="#fff" /></NavIcone>
          <span style={styles.timelineTitle}>Prazos vencidos ou próximos do vencimento</span>
          <span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 700, color: "#fff", background: "#B3261E", borderRadius: 20, padding: "1px 10px" }}>{deadlineRows.length}</span>
        </div>
        {deadlineRows.length === 0 && <div style={styles.emptySmall}>Nada vencendo no momento.</div>}
        {deadlineRows.map(({ p, seq, info }) => (
          <button key={p.id + seq} style={styles.panelRow} onClick={() => onSelect(p.id)}>
            <span style={{ ...styles.taskRowNumber, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
            <span style={styles.panelRowTitle}>{p.title}</span>
            <span style={info.overdue ? styles.deadlineTagOverdue : styles.deadlineTagUrgent}>{info.label}</span>
          </button>
        ))}
      </div>

      <div id="painel-decisao" style={{ ...styles.panelSection, marginTop: 14, background: "#fff", border: "1px solid #E3E6EE", borderLeft: "5px solid #6D28D9", borderRadius: 14, padding: "14px 14px 8px", boxShadow: "0 1px 4px rgba(20,30,70,0.06)" }}>
        <div style={styles.panelSectionHeader}>
          <FileText size={15} color="#6D28D9" />
          <span style={styles.timelineTitle}>Aguardando decisão</span>
          <span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 700, color: "#fff", background: "#6D28D9", borderRadius: 20, padding: "1px 10px" }}>{decisionRows.length}</span>
        </div>
        {decisionRows.length === 0 && <div style={styles.emptySmall}>Nenhum processo aguardando decisão.</div>}
        {decisionRows.map((p) => (
          <button key={p.id} style={styles.panelRow} onClick={() => onSelect(p.id)}>
            <span style={{ ...styles.taskRowNumber, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
            <span style={styles.panelRowTitle}>
              {p.title}
              {(() => {
                const pend = [...(p.events || [])].reverse().find((e) => e.kind === "aguarda_decisao" && !e.resolvedBySeq);
                return pend && pend.decisaoMotivo ? (
                  <span style={{ display: "block", fontSize: 12.5, fontWeight: 400, color: MUTED }}>⏳ {pend.decisaoMotivo}</span>
                ) : null;
              })()}
            </span>
            <span style={styles.statusPill}>{p.aguardaDecisao === "final" ? "Decisão final" : "Decisão intermediária"}</span>
          </button>
        ))}
      </div>

      {/* NOVO — E. Processos sem responsável */}
      <div id="painel-semResponsavel" style={{ ...styles.panelSection, marginTop: 14, background: "#fff", border: "1px solid #E3E6EE", borderLeft: "5px solid #B3261E", borderRadius: 14, padding: "14px 14px 8px", boxShadow: "0 1px 4px rgba(20,30,70,0.06)" }}>
        <div style={styles.panelSectionHeader} onClick={() => toggle("semResponsavel")} role="button">
          <NavIcone cor="#B3261E"><UserCircle2 size={15} color="#fff" /></NavIcone>
          <span style={styles.timelineTitle}>Processos sem responsável</span>
          <span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 700, color: "#fff", background: "#B3261E", borderRadius: 20, padding: "1px 10px" }}>{semResponsavelRows.length}</span>
        </div>
        {expanded === "semResponsavel" &&
          (semResponsavelRows.length === 0 ? (
            <div style={styles.emptySmall}>Todos os processos ativos têm responsável.</div>
          ) : (
            semResponsavelRows.map((p) => (
              <button key={p.id} style={styles.panelRow} onClick={() => onSelect(p.id)}>
                <span style={{ ...styles.taskRowNumber, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
                <span style={styles.panelRowTitle}>{p.title}</span>
                <span style={styles.statusPill}>{sectorLabel(p.sectorId, setores)}</span>
              </button>
            ))
          ))}
      </div>

      {/* NOVO — F. Processos sem prazo */}
      <div id="painel-semPrazo" style={{ ...styles.panelSection, marginTop: 14, background: "#fff", border: "1px solid #E3E6EE", borderLeft: "5px solid #C2410C", borderRadius: 14, padding: "14px 14px 8px", boxShadow: "0 1px 4px rgba(20,30,70,0.06)" }}>
        <div style={styles.panelSectionHeader} onClick={() => toggle("semPrazo")} role="button">
          <NavIcone cor="#C2410C"><Clock size={15} color="#fff" /></NavIcone>
          <span style={styles.timelineTitle}>Processos sem prazo</span>
          <span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 700, color: "#fff", background: "#C2410C", borderRadius: 20, padding: "1px 10px" }}>{semPrazoRows.length}</span>
        </div>
        {expanded === "semPrazo" &&
          (semPrazoRows.length === 0 ? (
            <div style={styles.emptySmall}>Todos os processos ativos têm prazo registrado.</div>
          ) : (
            semPrazoRows.map((p) => (
              <button key={p.id} style={styles.panelRow} onClick={() => onSelect(p.id)}>
                <span style={{ ...styles.taskRowNumber, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
                <span style={styles.panelRowTitle}>{p.title}</span>
                <span style={styles.statusPill}>{nomeResponsavel(p)}</span>
              </button>
            ))
          ))}
      </div>

      {/* NOVO — G. Pendências por setor */}
      <div id="painel-porSetor" style={{ ...styles.panelSection, marginTop: 14, background: "#fff", border: "1px solid #E3E6EE", borderLeft: "5px solid #12A150", borderRadius: 14, padding: "14px 14px 8px", boxShadow: "0 1px 4px rgba(20,30,70,0.06)" }}>
        <div style={styles.panelSectionHeader}>
          <NavIcone cor="#12A150"><FileText size={15} color="#fff" /></NavIcone>
          <span style={styles.timelineTitle}>Pendências por setor</span>
          <span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 700, color: "#fff", background: "#12A150", borderRadius: 20, padding: "1px 10px" }}>{ativos.length}</span>
        </div>
        {porSetorRows.length === 0 && <div style={styles.emptySmall}>Nenhuma pendência no momento.</div>}
        {porSetorRows.map(({ setor, count }) => (
          <button
            key={setor.id}
            style={styles.panelRow}
            onClick={() => {
              onSetorFilterChange(setorFilter === setor.id ? "todos" : setor.id);
              onResponsavelFilterChange("todos");
              onExpandedChange(null);
            }}
          >
            <span style={{ ...styles.dot, background: sectorColorForId(setor.id, setores) }} />
            <span style={styles.panelRowTitle}>{setor.name}</span>
            <span style={styles.statusPill}>{count}</span>
          </button>
        ))}
      </div>

      {/* NOVO — H. Processos parados, com motivo */}
      <div id="painel-parados" style={{ ...styles.panelSection, marginTop: 14, background: "#fff", border: "1px solid #E3E6EE", borderLeft: "5px solid #78716C", borderRadius: 14, padding: "14px 14px 8px", boxShadow: "0 1px 4px rgba(20,30,70,0.06)" }}>
        <div style={styles.panelSectionHeader} onClick={() => toggle("parados")} role="button">
          <NavIcone cor="#78716C"><Timer size={15} color="#fff" /></NavIcone>
          <span style={styles.timelineTitle}>Processos parados (sem mov. há {staleDays}+ dias)</span>
          <span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 700, color: "#fff", background: "#78716C", borderRadius: 20, padding: "1px 10px" }}>{paradoRows.length}</span>
        </div>
        {expanded === "parados" && (
          <>
            {paradoRows.length === 0 && <div style={styles.emptySmall}>Nenhum processo parado no momento.</div>}
            {Array.from(paradoPorMotivo.entries()).map(([motivoId, count]) => (
              <div key={motivoId} style={{ fontSize: 12.5, color: MUTED, margin: "4px 0 0 2px" }}>
                {paradoRows.find((r) => r.motivo.id === motivoId).motivo.label}: {count}
              </div>
            ))}
            {paradoRows.map(({ p, motivo, dias }) => (
              <button key={p.id} style={styles.panelRow} onClick={() => onSelect(p.id)}>
                <span style={{ ...styles.taskRowNumber, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
                <span style={styles.panelRowTitle}>{p.title}</span>
                <span style={PENDING_TONE_STYLE[motivo.tone]}>
                  {motivo.label} · há {dias}d
                </span>
              </button>
            ))}
          </>
        )}
      </div>

      <div id="painel-antigos" style={{ ...styles.panelSection, marginTop: 14, background: "#fff", border: "1px solid #E3E6EE", borderLeft: "5px solid #0A6B45", borderRadius: 14, padding: "14px 14px 8px", boxShadow: "0 1px 4px rgba(20,30,70,0.06)" }}>
        <div style={styles.panelSectionHeader}>
          <NavIcone cor="#0A6B45"><Timer size={15} color="#fff" /></NavIcone>
          <span style={styles.timelineTitle}>Processos mais antigos em aberto</span>
        </div>
        {oldestRows.length === 0 && <div style={styles.emptySmall}>Nenhum processo aberto.</div>}
        {oldestRows.map((p) => (
          <button key={p.id} style={styles.panelRow} onClick={() => onSelect(p.id)}>
            <span style={{ ...styles.taskRowNumber, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
            <span style={styles.panelRowTitle}>{p.title}</span>
            <span style={styles.deadlineTag}>há {elapsedLabel(p.createdAt, now)}</span>
          </button>
        ))}
      </div>

      <div id="painel-checklists" style={{ ...styles.panelSection, marginTop: 14, background: "#fff", border: "1px solid #E3E6EE", borderLeft: "5px solid #0E7490", borderRadius: 14, padding: "14px 14px 8px", boxShadow: "0 1px 4px rgba(20,30,70,0.06)" }}>
        <div style={styles.panelSectionHeader}>
          <NavIcone cor="#0E7490"><Zap size={15} color="#fff" /></NavIcone>
          <span style={styles.timelineTitle}>Checklists em andamento</span>
          <span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 700, color: "#fff", background: "#0E7490", borderRadius: 20, padding: "1px 10px" }}>{checklistRows.length}</span>
        </div>
        {checklistRows.length === 0 && <div style={styles.emptySmall}>Nenhum checklist pendente.</div>}
        {checklistRows.map(({ p, pct }) => (
          <button key={p.id} style={styles.panelRow} onClick={() => onSelect(p.id)}>
            <span style={{ ...styles.taskRowNumber, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
            <span style={styles.panelRowTitle}>{p.title}</span>
            <span style={styles.checklistPercentBadge(pct)}>{pct}%</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// Fase E — Central de Documentos. Percorre os eventos de cada processo (já
// filtrado por permissão, pois recebe a mesma lista "processos"/"visibleProcessos"
// que as outras telas) e lista cada anexo encontrado. Não existe coleção própria
// de documentos nem Firebase Storage neste app — os anexos vivem embutidos nos
// eventos como dataUrl base64 — então esta função só agrega o que já está nos
// dados, sem duplicar nem reestruturar nada.
function listarDocumentos(processos) {
  const docs = [];
  processos.forEach((p) => {
    (p.events || []).forEach((e) => {
      (e.attachments || []).forEach((a) => {
        docs.push({
          key: `${p.id}-${e.seq}-${a.id}`,
          processoId: p.id,
          processoNumero: p.number,
          processoTitulo: p.title,
          sectorId: p.sectorId,
          seq: e.seq,
          nome: a.name,
          tipo: a.type,
          autor: e.authorName || "—",
          data: e.date,
        });
      });
    });
  });
  return docs.sort((a, b) => new Date(b.data) - new Date(a.data));
}

// Busca só pelo nome do arquivo (é o único dado que existe sobre cada anexo
// além do tipo/autor/data). Não há leitura de conteúdo de PDF/imagem — isso
// exigiria infraestrutura de indexação que este app não tem, e por isso não é
// anunciado como "busca no conteúdo dos documentos".
// Monta a cadeia de versões a partir do mapa { docKey: versaoAnteriorKey }.
// Cada documento recebe: versaoAnterior (key ou null), numeroVersao (1 se não
// tem anterior, senão 1 + o número da versão anterior) e éVersaoMaisRecente
// (se nenhum outro documento aponta pra ele como anterior). Se houver um
// ciclo (não devia acontecer, já que a UI impede vincular a si mesmo, mas uma
// edição manual nos dados poderia criar um), a função para em vez de entrar
// em loop infinito.
function construirCadeiasVersao(docs, documentVersoes) {
  const porKey = new Map(docs.map((d) => [d.key, d]));
  const apontadoPor = new Set(Object.values(documentVersoes || {}).filter(Boolean));
  const numeroVersaoCache = new Map();
  function numeroVersao(key, visitados) {
    if (numeroVersaoCache.has(key)) return numeroVersaoCache.get(key);
    if (visitados.has(key)) return 1; // ciclo — evita loop infinito, não tenta "corrigir" os dados
    visitados.add(key);
    const anterior = documentVersoes?.[key];
    const n = anterior && porKey.has(anterior) ? 1 + numeroVersao(anterior, visitados) : 1;
    numeroVersaoCache.set(key, n);
    return n;
  }
  return docs.map((d) => ({
    ...d,
    versaoAnteriorKey: documentVersoes?.[d.key] || null,
    numeroVersao: numeroVersao(d.key, new Set()),
    ehVersaoMaisRecente: !apontadoPor.has(d.key),
  }));
}

function DocumentosView({ processos, setores, onSelect, isAdmin, documentVersoes, onVincularVersao }) {
  const [setorFilter, setSetorFilter] = useState("todos");
  const [tipoFilter, setTipoFilter] = useState("todos");
  const [busca, setBusca] = useState("");
  const [vinculando, setVinculando] = useState(null); // key do doc que está escolhendo a versão anterior

  const todosDocsBrutos = listarDocumentos(processos);
  const todosDocs = construirCadeiasVersao(todosDocsBrutos, documentVersoes || {});

  const docs = todosDocs.filter((d) => {
    if (setorFilter !== "todos" && d.sectorId !== setorFilter) return false;
    if (tipoFilter !== "todos" && d.tipo !== tipoFilter) return false;
    if (busca.trim() && !d.nome.toLowerCase().includes(busca.trim().toLowerCase())) return false;
    return true;
  });

  const temFiltro = setorFilter !== "todos" || tipoFilter !== "todos" || busca.trim() !== "";

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeTitle}>Central de Documentos</div>
      <div style={styles.brandSub}>Todos os anexos dos processos que você tem acesso, em um só lugar.</div>

      <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 14, flexWrap: "wrap" }}>
        <select
          style={{ ...(styles.selectSmall || styles.select), width: "auto" }}
          value={setorFilter}
          onChange={(e) => setSetorFilter(e.target.value)}
        >
          <option value="todos">Todos os setores</option>
          {setores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          style={{ ...(styles.selectSmall || styles.select), width: "auto" }}
          value={tipoFilter}
          onChange={(e) => setTipoFilter(e.target.value)}
        >
          <option value="todos">Todos os tipos</option>
          <option value="image">Imagem</option>
          <option value="pdf">PDF / arquivo</option>
        </select>
        <input
          style={{ ...styles.input, width: 220 }}
          placeholder="Buscar pelo nome do arquivo…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        {temFiltro && (
          <button
            style={styles.filterChip}
            onClick={() => {
              setSetorFilter("todos");
              setTipoFilter("todos");
              setBusca("");
            }}
          >
            Limpar filtros
          </button>
        )}
      </div>

      <div style={{ marginTop: 14, fontSize: 13, color: MUTED }}>
        {docs.length} documento{docs.length === 1 ? "" : "s"} encontrado{docs.length === 1 ? "" : "s"}
        {temFiltro ? ` de ${todosDocs.length} no total` : ""}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
        {docs.length === 0 && <div style={styles.emptySmall}>Nenhum documento encontrado com esses filtros.</div>}
        {docs.map((d) => (
          <div key={d.key} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <button style={styles.panelRow} onClick={() => onSelect(d.processoId, d.seq)}>
              {d.tipo === "image" ? <ImageIcon size={14} /> : <FileText size={14} />}
              <span style={styles.panelRowTitle} title={d.nome}>
                {d.nome}
              </span>
              {d.numeroVersao > 1 && (
                <span
                  title={d.ehVersaoMaisRecente ? "Versão mais recente desta sequência" : "Existe uma versão mais nova deste documento"}
                  style={{ fontSize: 11, padding: "1px 6px", borderRadius: 10, background: d.ehVersaoMaisRecente ? "#eef5ee" : "#f5f0e6", color: d.ehVersaoMaisRecente ? "#2f6b3a" : "#8a6a1f" }}
                >
                  v{d.numeroVersao}{d.ehVersaoMaisRecente ? "" : " (substituída)"}
                </span>
              )}
              <span style={{ fontSize: 12, color: MUTED, marginLeft: "auto", whiteSpace: "nowrap" }}>
                {sectorLabel(d.sectorId, setores)} · {d.processoNumero} · {d.autor} · {fmtDate(d.data)}
              </span>
            </button>
            {isAdmin && (
              <div style={{ paddingLeft: 24, fontSize: 11.5, color: MUTED, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                {d.versaoAnteriorKey ? (
                  <>
                    <span>Substitui: {(todosDocsBrutos.find((o) => o.key === d.versaoAnteriorKey) || {}).nome || "(documento removido)"}</span>
                    <button style={styles.linkButtonSmall || { fontSize: 11.5, color: ACCENT, background: "none", border: "none", cursor: "pointer", padding: 0 }} onClick={() => onVincularVersao(d.key, null)}>
                      Desvincular
                    </button>
                  </>
                ) : vinculando === d.key ? (
                  <>
                    <span>Este arquivo é uma nova versão de:</span>
                    <select
                      style={{ ...(styles.selectSmall || styles.select), width: "auto", fontSize: 11.5 }}
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) onVincularVersao(d.key, e.target.value);
                        setVinculando(null);
                      }}
                    >
                      <option value="">Selecione o documento anterior…</option>
                      {todosDocsBrutos
                        .filter((o) => o.processoId === d.processoId && o.key !== d.key)
                        .map((o) => (
                          <option key={o.key} value={o.key}>
                            {o.nome} ({fmtDate(o.data)})
                          </option>
                        ))}
                    </select>
                    <button style={styles.linkButtonSmall || { fontSize: 11.5, color: MUTED, background: "none", border: "none", cursor: "pointer", padding: 0 }} onClick={() => setVinculando(null)}>
                      Cancelar
                    </button>
                  </>
                ) : (
                  <button style={styles.linkButtonSmall || { fontSize: 11.5, color: ACCENT, background: "none", border: "none", cursor: "pointer", padding: 0 }} onClick={() => setVinculando(d.key)}>
                    Marcar como nova versão de outro documento
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div style={{ marginTop: 18, fontSize: 12, color: MUTED }}>
        Esta busca encontra documentos pelo nome do arquivo e mostra quem anexou, quando e em qual processo/setor. Não há leitura do conteúdo
        de PDFs ou imagens (o sistema não tem essa capacidade). Um arquivo reenviado aparece como um anexo novo e independente — quem é admin
        pode vincular manualmente um documento como "nova versão" de outro do mesmo processo (vínculo sempre manual, nunca adivinhado por nome
        de arquivo parecido), e a versão mais recente de cada cadeia fica marcada. Clique em um documento para abrir o processo no andamento onde
        ele foi anexado.
      </div>
    </div>
  );
}

// Item 11 — Mapa de dependências. Só lê vínculos EXPLICITAMENTE cadastrados
// (processo.dependeDeProcessoId, ver Field "Depende de" no ProcessDetail) —
// nunca inventa uma dependência. Agrupa por bloqueador, pra mostrar de uma vez
// quantos processos ficam parados esperando o mesmo processo avançar.
function nomeResponsavelGenerico(p, colaboradores) {
  if (Array.isArray(p.responsavelIds) && p.responsavelIds.length) {
    return p.responsavelIds.map((id) => (colaboradores.find((c) => c.id === id) || {}).name).filter(Boolean).join(", ") || "—";
  }
  return p.responsible || "—";
}
// Layout puro (sem JSX) do diagrama de dependências — separado pra poder ser
// testado em Node puro. Cada grupo (bloqueador + afetados) ocupa uma faixa
// horizontal; o bloqueador fica numa caixa à esquerda e os afetados em
// caixas à direita, um por linha, com uma linha reta ligando os dois.
function computarLayoutDiagramaDependencias(grupos) {
  const larguraBloqueador = 260;
  const larguraAfetado = 230;
  const alturaCaixa = 36;
  const espacoLinha = 10;
  const xBloqueador = 20;
  const xAfetado = xBloqueador + larguraBloqueador + 90;
  let yAtual = 20;
  const nodes = [];
  const edges = [];

  grupos.forEach((g) => {
    const nAfetados = Math.max(g.afetados.length, 1);
    const alturaGrupo = nAfetados * (alturaCaixa + espacoLinha);
    const yCentroBloqueador = yAtual + alturaGrupo / 2 - alturaCaixa / 2;

    nodes.push({ tipo: "bloqueador", id: g.bloqueador.id, x: xBloqueador, y: yCentroBloqueador, w: larguraBloqueador, h: alturaCaixa });

    g.afetados.forEach((p, i) => {
      const y = yAtual + i * (alturaCaixa + espacoLinha);
      nodes.push({ tipo: "afetado", id: p.id, x: xAfetado, y, w: larguraAfetado, h: alturaCaixa });
      edges.push({
        de: { x: xBloqueador + larguraBloqueador, y: yCentroBloqueador + alturaCaixa / 2 },
        para: { x: xAfetado, y: y + alturaCaixa / 2 },
      });
    });

    yAtual += alturaGrupo + 24;
  });

  return { nodes, edges, larguraTotal: xAfetado + larguraAfetado + 20, alturaTotal: yAtual };
}

function MapaDependenciasView({ processos, colaboradores, onSelect }) {
  const [modo, setModo] = useState("lista"); // "lista" | "diagrama"
  const porBloqueador = new Map();
  processos
    .filter((p) => p.dependeDeProcessoId)
    .forEach((p) => {
      const key = p.dependeDeProcessoId;
      if (!porBloqueador.has(key)) porBloqueador.set(key, []);
      porBloqueador.get(key).push(p);
    });

  const grupos = [...porBloqueador.entries()]
    .map(([bloqueadorId, afetados]) => ({ bloqueador: processos.find((p) => p.id === bloqueadorId), afetados }))
    .filter((g) => g.bloqueador);

  const layout = modo === "diagrama" ? computarLayoutDiagramaDependencias(grupos) : null;
  const porId = new Map(processos.map((p) => [p.id, p]));

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <div style={styles.sectorsHomeTitle}>Mapa de Dependências</div>
        <div style={{ display: "flex", gap: 6, marginLeft: "auto" }}>
          <button style={modo === "lista" ? styles.filterChipActive || styles.filterChip : styles.filterChip} onClick={() => setModo("lista")}>
            Ver como lista
          </button>
          <button style={modo === "diagrama" ? styles.filterChipActive || styles.filterChip : styles.filterChip} onClick={() => setModo("diagrama")}>
            Ver como diagrama
          </button>
        </div>
      </div>
      <div style={styles.brandSub}>
        Só mostra vínculos que foram cadastrados manualmente (campo "Depende de" no processo) — nenhuma dependência é inferida.
      </div>

      {grupos.length === 0 && <div style={{ ...styles.emptySmall, marginTop: 16 }}>Nenhuma dependência cadastrada ainda.</div>}

      {modo === "diagrama" && grupos.length > 0 && (
        <div style={{ marginTop: 16, overflowX: "auto", border: "1px solid #e4e4e4", borderRadius: 8, padding: 10 }}>
          <svg width={layout.larguraTotal} height={layout.alturaTotal}>
            {layout.edges.map((e, i) => (
              <line key={i} x1={e.de.x} y1={e.de.y} x2={e.para.x} y2={e.para.y} stroke="#b9b9b9" strokeWidth={1.5} markerEnd="url(#seta-dependencia)" />
            ))}
            <defs>
              <marker id="seta-dependencia" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#b9b9b9" />
              </marker>
            </defs>
            {layout.nodes.map((n) => {
              const p = porId.get(n.id);
              if (!p) return null;
              const resolvido = n.tipo === "bloqueador" && (p.status === "concluido" || p.status === "cancelado");
              const fill = n.tipo === "bloqueador" ? (resolvido ? "#eef5ee" : "#fdf1e4") : "#f4f6fb";
              const stroke = n.tipo === "bloqueador" ? (resolvido ? SUCCESS_GREEN : WARNING_ORANGE) : "#9aa7c7";
              return (
                <g key={n.id + n.tipo} style={{ cursor: "pointer" }} onClick={() => onSelect(n.id)}>
                  <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={6} fill={fill} stroke={stroke} strokeWidth={1.5} />
                  <title>{p.title}</title>
                  <text x={n.x + 10} y={n.y + n.h / 2 + 4} fontSize={12} fill="#222">
                    {`${processNumberLabel(p)} — ${(p.title || "").slice(0, 26)}${(p.title || "").length > 26 ? "…" : ""}`}
                  </text>
                </g>
              );
            })}
          </svg>
          <div style={{ fontSize: 11.5, color: MUTED, marginTop: 6 }}>
            Caixas à esquerda (laranja = ainda bloqueando, verde = resolvido) são quem bloqueia; as caixas à direita são os processos
            afetados. Clique numa caixa para abrir o processo.
          </div>
        </div>
      )}

      {modo === "lista" && grupos.map(({ bloqueador, afetados }) => {
        const resolvido = bloqueador.status === "concluido" || bloqueador.status === "cancelado";
        return (
          <div key={bloqueador.id} style={{ ...styles.deadlinesPanel, marginTop: 14, padding: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <span style={{ ...styles.dot, background: resolvido ? SUCCESS_GREEN : WARNING_ORANGE }} />
              <strong>{processNumberLabel(bloqueador)} — {bloqueador.title}</strong>
              <span style={{ fontSize: 12, color: MUTED }}>({resolvido ? "resolvido" : "ainda bloqueando"})</span>
              <button style={{ ...styles.filterChip, marginLeft: "auto", padding: "2px 8px" }} onClick={() => onSelect(bloqueador.id)}>
                Abrir
              </button>
            </div>
            <div style={{ fontSize: 12.5, color: MUTED, marginBottom: 8 }}>
              Responsável pela próxima ação: {nomeResponsavelGenerico(bloqueador, colaboradores)}
            </div>
            <div style={{ fontSize: 12, color: MUTED, marginBottom: 4 }}>Processos afetados ({afetados.length}):</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {afetados.map((p) => (
                <button key={p.id} style={styles.panelRow} onClick={() => onSelect(p.id)}>
                  <span style={styles.panelRowTitle}>
                    {processNumberLabel(p)} — {p.title}
                  </span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Item 10 — Distribuição de trabalho. Mostra quantidade (nunca sugere
// redistribuir automaticamente, nunca troca responsável sozinho — só exibe
// números pra apoiar uma decisão humana, como o documento pediu
// explicitamente: "não deverá trocar responsáveis automaticamente").
function DistribuicaoTrabalhoView({ processos, colaboradores, onSelect }) {
  const now = Date.now();
  const ativos = processosAtivosPara(processos);

  const porColaborador = colaboradores
    .map((c) => {
      const meus = ativos.filter((p) => temResponsavelEspecifico(p, c.id, colaboradores));
      const atrasados = meus.filter((p) => getListHighlightFlags(p, now).isOverdue);
      const urgentes = meus.filter((p) => getListHighlightFlags(p, now).isUrgent);
      return { colaborador: c, meus, atrasados, urgentes };
    })
    .filter((r) => r.meus.length > 0)
    .sort((a, b) => b.meus.length - a.meus.length);

  const semResponsavel = ativos.filter((p) => !temResponsavel(p));

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeTitle}>Distribuição de Trabalho</div>
      <div style={styles.brandSub}>
        Quantidade de processos ativos por responsável. Isso NÃO avalia desempenho — considere complexidade e prazos antes de qualquer conclusão.
      </div>

      {semResponsavel.length > 0 && (
        <div style={{ ...styles.deadlinesPanel, marginTop: 14, padding: 12 }}>
          <div style={{ fontSize: 13 }}>
            <AlertCircle size={13} color={WARNING_ORANGE} style={{ verticalAlign: "middle", marginRight: 4 }} />
            {semResponsavel.length} processo{semResponsavel.length === 1 ? "" : "s"} ativo{semResponsavel.length === 1 ? "" : "s"} sem
            responsável definido.
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 14 }}>
        {porColaborador.length === 0 && <div style={styles.emptySmall}>Nenhum processo ativo com responsável definido ainda.</div>}
        {porColaborador.map(({ colaborador, meus, atrasados, urgentes }) => (
          <div key={colaborador.id} style={{ ...styles.deadlinesPanel, padding: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <strong>{colaborador.name}</strong>
              <span style={styles.pendingBadge}>{meus.length} ativos</span>
              {atrasados.length > 0 && (
                <span style={{ ...styles.pendingBadge, background: "rgba(179,38,30,0.12)", color: DANGER }}>{atrasados.length} atrasados</span>
              )}
              {urgentes.length > 0 && (
                <span style={{ ...styles.pendingBadge, background: "rgba(217,119,6,0.12)", color: WARNING_ORANGE }}>
                  {urgentes.length} vencendo em breve
                </span>
              )}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {meus.slice(0, 12).map((p) => (
                <button key={p.id} style={{ ...styles.filterChip, padding: "2px 8px" }} onClick={() => onSelect(p.id)}>
                  {processNumberLabel(p)}
                </button>
              ))}
              {meus.length > 12 && <span style={{ fontSize: 12, color: MUTED }}>+{meus.length - 12} mais</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Item 17 — Comparação de períodos. Critério simples e auditável: conta
// processos por createdAt (recebidos) e concludedAt (concluídos) dentro de
// cada período escolhido. Não inventa taxas de atraso históricas aqui — isso
// exigiria reconstruir o estado passado de cada processo, o que os dados
// atuais não suportam com confiabilidade; essa limitação é dita na tela.
function ComparacaoPeriodosView({ processos }) {
  const hoje = new Date();
  const inicioMesAtual = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const inicioMesAnterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
  const fimMesAnterior = new Date(inicioMesAtual.getTime() - 1);

  const [aInicio, setAInicio] = useState(inicioMesAnterior.toISOString().slice(0, 10));
  const [aFim, setAFim] = useState(fimMesAnterior.toISOString().slice(0, 10));
  const [bInicio, setBInicio] = useState(inicioMesAtual.toISOString().slice(0, 10));
  const [bFim, setBFim] = useState(hoje.toISOString().slice(0, 10));

  function contarNoPeriodo(campoData, inicio, fim) {
    if (!inicio || !fim) return 0;
    const ini = new Date(inicio);
    const f = new Date(fim);
    f.setHours(23, 59, 59, 999);
    return processos.filter((p) => p[campoData] && new Date(p[campoData]) >= ini && new Date(p[campoData]) <= f).length;
  }

  function variacao(a, b) {
    if (a === 0 && b === 0) return "sem variação";
    if (a === 0) return "novo neste período";
    const pct = Math.round(((b - a) / a) * 100);
    return `${pct >= 0 ? "+" : ""}${pct}%`;
  }

  const recebidosA = contarNoPeriodo("createdAt", aInicio, aFim);
  const recebidosB = contarNoPeriodo("createdAt", bInicio, bFim);
  const concluidosA = contarNoPeriodo("concludedAt", aInicio, aFim);
  const concluidosB = contarNoPeriodo("concludedAt", bInicio, bFim);

  const linhas = [
    { label: "Processos recebidos", a: recebidosA, b: recebidosB },
    { label: "Processos concluídos", a: concluidosA, b: concluidosB },
  ];

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeTitle}>Comparação de Períodos</div>
      <div style={styles.brandSub}>
        Compare dois períodos quaisquer. Limitação: aqui só conta volumes (recebidos/concluídos) — médias de tempo de conclusão e
        percentual no prazo já ficam disponíveis por outros meios no Painel, com dados do presente; reconstruir essas taxas
        retroativamente por período não é confiável com os dados atuais.
      </div>

      <div style={{ display: "flex", gap: 24, marginTop: 14, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 12, color: MUTED, marginBottom: 4 }}>Período A</div>
          <div style={{ display: "flex", gap: 6 }}>
            <input type="date" style={styles.input} value={aInicio} onChange={(e) => setAInicio(e.target.value)} />
            <input type="date" style={styles.input} value={aFim} onChange={(e) => setAFim(e.target.value)} />
          </div>
        </div>
        <div>
          <div style={{ fontSize: 12, color: MUTED, marginBottom: 4 }}>Período B</div>
          <div style={{ display: "flex", gap: 6 }}>
            <input type="date" style={styles.input} value={bInicio} onChange={(e) => setBInicio(e.target.value)} />
            <input type="date" style={styles.input} value={bFim} onChange={(e) => setBFim(e.target.value)} />
          </div>
        </div>
      </div>

      <table style={{ ...styles.table, marginTop: 18 }}>
        <thead>
          <tr>
            <th style={styles.th}>Indicador</th>
            <th style={styles.th}>Período A</th>
            <th style={styles.th}>Período B</th>
            <th style={styles.th}>Variação</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.label} style={styles.tr}>
              <td style={styles.td}>{l.label}</td>
              <td style={styles.tdMono}>{l.a}</td>
              <td style={styles.tdMono}>{l.b}</td>
              <td style={styles.td}>{variacao(l.a, l.b)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Item 9 — Agenda operacional. Só agrupa, por dia do mês, os prazos de
// andamentos que já existem (e.deadline) — não cria nenhum evento fictício,
// nenhuma reunião inventada; é só outra forma de olhar pros mesmos dados que
// já aparecem no Painel e no detalhe de cada processo.
function AgendaOperacionalView({ processos, setores, onSelect }) {
  const [mesAtual, setMesAtual] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [setorFiltro, setSetorFiltro] = useState("todos");

  const eventosDoMes = [];
  processos.forEach((p) => {
    if (setorFiltro !== "todos" && p.sectorId !== setorFiltro) return;
    (p.events || []).forEach((e) => {
      if (e.kind === "evento" && e.deadline) {
        const d = new Date(e.deadline);
        if (!isNaN(d.getTime()) && d.getFullYear() === mesAtual.getFullYear() && d.getMonth() === mesAtual.getMonth()) {
          eventosDoMes.push({ processo: p, evento: e, dia: d.getDate() });
        }
      }
    });
  });

  const porDia = new Map();
  eventosDoMes.forEach((item) => {
    if (!porDia.has(item.dia)) porDia.set(item.dia, []);
    porDia.get(item.dia).push(item);
  });
  const diasComPrazo = [...porDia.keys()].sort((a, b) => a - b);

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeTitle}>Agenda Operacional</div>
      <div style={styles.brandSub}>Prazos de andamentos agrupados por dia, a partir dos dados já existentes — nenhum evento é inventado aqui.</div>

      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 14, flexWrap: "wrap" }}>
        <button style={styles.filterChip} onClick={() => setMesAtual(new Date(mesAtual.getFullYear(), mesAtual.getMonth() - 1, 1))}>
          ← Mês anterior
        </button>
        <strong style={{ textTransform: "capitalize" }}>
          {mesAtual.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
        </strong>
        <button style={styles.filterChip} onClick={() => setMesAtual(new Date(mesAtual.getFullYear(), mesAtual.getMonth() + 1, 1))}>
          Próximo mês →
        </button>
        <select style={{ ...(styles.selectSmall || styles.select), width: "auto" }} value={setorFiltro} onChange={(e) => setSetorFiltro(e.target.value)}>
          <option value="todos">Todos os setores</option>
          {setores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 16 }}>
        {diasComPrazo.length === 0 && <div style={styles.emptySmall}>Nenhum prazo neste mês.</div>}
        {diasComPrazo.map((dia) => {
          const dataDia = new Date(mesAtual.getFullYear(), mesAtual.getMonth(), dia);
          const hoje0 = new Date(); hoje0.setHours(0, 0, 0, 0);
          const passou = dataDia < hoje0;
          const ehHoje = dataDia.getTime() === hoje0.getTime();
          const corDia = passou ? "#B3261E" : ehHoje ? "#C2410C" : "#12A150";
          return (
            <div key={dia} style={{ display: "flex", gap: 10, alignItems: "stretch" }}>
              <div style={{ width: 54, flexShrink: 0, borderRadius: 14, background: corDia, color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "6px 0", boxShadow: "0 2px 6px rgba(20,30,70,0.2)" }}>
                <span style={{ fontFamily: "'Nunito', serif", fontWeight: 600, fontSize: 24, lineHeight: 1 }}>{dia}</span>
                <span style={{ fontSize: 10.5, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 2 }}>{dataDia.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")}</span>
              </div>
              <div style={{ flex: 1, minWidth: 0, background: "#fff", border: "1px solid #E3E6EE", borderRadius: 14, padding: 8, boxShadow: "0 1px 4px rgba(20,30,70,0.06)", display: "flex", flexDirection: "column", gap: 4 }}>
                {ehHoje && <div style={{ fontSize: 11, fontWeight: 800, color: "#C2410C", padding: "0 6px" }}>HOJE</div>}
                {passou && <div style={{ fontSize: 11, fontWeight: 800, color: "#B3261E", padding: "0 6px" }}>JÁ PASSOU</div>}
                {porDia.get(dia).map(({ processo, evento }) => (
                  <button key={`${processo.id}-${evento.seq}`} style={{ ...styles.panelRow, flexWrap: "wrap", gap: 4 }} onClick={() => onSelect(processo.id, evento.seq)}>
                    <span style={{ ...styles.panelRowTitle, whiteSpace: "normal", flex: "1 1 160px" }}>{htmlToPlainText(evento.description) || "(sem descrição)"}</span>
                    <span style={{ fontSize: 12, color: MUTED }}>
                      <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: processNumberColor(processo) }}>{processNumberLabel(processo)}</span> — {sectorLabel(processo.sectorId, setores)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Item 12 — tela de administração da matriz de riscos operacionais. O
// vínculo com um processo é opcional (um risco pode ser só organizacional).
// O nível de criticidade nunca é digitado à mão: é sempre consultado na
// matriz documentada nivelRisco(), a partir da probabilidade e do impacto
// escolhidos — pra nunca virar uma pontuação arbitrária.
function RiscosView({ riscos, processos, colaboradores, onSave, onDelete, onSelectProcesso }) {
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);

  function iniciarNovo() {
    setDraft({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      descricao: "",
      probabilidade: "media",
      impacto: "medio",
      responsavelId: "",
      medidasPreventivas: "",
      planoAcao: "",
      prazoRevisao: "",
      estado: "aberto",
      processoId: "",
    });
    setEditingId("novo");
  }

  function iniciarEdicao(r) {
    setDraft({ ...r });
    setEditingId(r.id);
  }

  function salvar() {
    if (!draft.descricao || !draft.descricao.trim()) {
      window.alert("Descreva o risco antes de salvar.");
      return;
    }
    onSave(draft);
    setEditingId(null);
    setDraft(null);
  }

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeTitle}>Matriz de Riscos Operacionais</div>
      <div style={styles.brandSub}>
        Nível de criticidade calculado por uma matriz fixa (probabilidade × impacto) — nunca uma pontuação arbitrária.
      </div>

      {!editingId && (
        <button style={{ ...styles.addEventBtn, marginTop: 14 }} onClick={iniciarNovo}>
          <Plus size={14} /> Novo risco
        </button>
      )}

      {editingId && draft && (
        <div style={{ ...styles.deadlinesPanel, marginTop: 14, padding: 14 }}>
          <input
            style={{ ...styles.input, marginBottom: 8 }}
            placeholder="Descrição do risco"
            value={draft.descricao}
            onChange={(e) => setDraft({ ...draft, descricao: e.target.value })}
          />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <select
              style={{ ...(styles.selectSmall || styles.select), width: "auto" }}
              value={draft.probabilidade}
              onChange={(e) => setDraft({ ...draft, probabilidade: e.target.value })}
            >
              {RISCO_PROBABILIDADES.map((p) => (
                <option key={p.id} value={p.id}>
                  Probabilidade: {p.label}
                </option>
              ))}
            </select>
            <select
              style={{ ...(styles.selectSmall || styles.select), width: "auto" }}
              value={draft.impacto}
              onChange={(e) => setDraft({ ...draft, impacto: e.target.value })}
            >
              {RISCO_IMPACTOS.map((i) => (
                <option key={i.id} value={i.id}>
                  Impacto: {i.label}
                </option>
              ))}
            </select>
            <span style={{ ...styles.statusPill, background: "none" }}>
              Nível: <strong style={{ color: (RISCO_NIVEL_LABEL[nivelRisco(draft.probabilidade, draft.impacto)] || {}).color }}>
                {(RISCO_NIVEL_LABEL[nivelRisco(draft.probabilidade, draft.impacto)] || {}).label || "—"}
              </strong>
            </span>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <select
              style={{ ...(styles.selectSmall || styles.select), width: "auto" }}
              value={draft.responsavelId}
              onChange={(e) => setDraft({ ...draft, responsavelId: e.target.value })}
            >
              <option value="">Sem responsável definido</option>
              {colaboradores.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              style={{ ...(styles.selectSmall || styles.select), width: "auto" }}
              value={draft.processoId}
              onChange={(e) => setDraft({ ...draft, processoId: e.target.value })}
            >
              <option value="">Sem processo vinculado</option>
              {processos.map((p) => (
                <option key={p.id} value={p.id}>
                  {processNumberLabel(p)} — {p.title}
                </option>
              ))}
            </select>
            <select
              style={{ ...(styles.selectSmall || styles.select), width: "auto" }}
              value={draft.estado}
              onChange={(e) => setDraft({ ...draft, estado: e.target.value })}
            >
              <option value="aberto">Estado: Aberto</option>
              <option value="em_tratamento">Estado: Em tratamento</option>
              <option value="mitigado">Estado: Mitigado</option>
              <option value="encerrado">Estado: Encerrado</option>
            </select>
            <input
              type="date"
              style={styles.input}
              value={draft.prazoRevisao || ""}
              onChange={(e) => setDraft({ ...draft, prazoRevisao: e.target.value })}
              title="Prazo de revisão"
            />
          </div>
          <textarea
            style={{ ...styles.input, marginBottom: 8, minHeight: 50 }}
            placeholder="Medidas preventivas"
            value={draft.medidasPreventivas}
            onChange={(e) => setDraft({ ...draft, medidasPreventivas: e.target.value })}
          />
          <textarea
            style={{ ...styles.input, marginBottom: 8, minHeight: 50 }}
            placeholder="Plano de ação"
            value={draft.planoAcao}
            onChange={(e) => setDraft({ ...draft, planoAcao: e.target.value })}
          />
          <div style={{ display: "flex", gap: 8 }}>
            <button style={styles.addEventBtn} onClick={salvar}>
              Salvar
            </button>
            <button
              style={styles.secondaryBtn}
              onClick={() => {
                setEditingId(null);
                setDraft(null);
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 16 }}>
        {riscos.length === 0 && !editingId && <div style={styles.emptySmall}>Nenhum risco cadastrado ainda.</div>}
        {riscos.map((r) => {
          const nivel = nivelRisco(r.probabilidade, r.impacto);
          const nivelInfo = RISCO_NIVEL_LABEL[nivel] || {};
          const responsavel = colaboradores.find((c) => c.id === r.responsavelId);
          const proc = processos.find((p) => p.id === r.processoId);
          return (
            <div key={r.id} style={styles.panelRow}>
              <span style={{ ...styles.dot, background: nivelInfo.color || MUTED }} title={nivelInfo.label} />
              <span style={styles.panelRowTitle}>{r.descricao}</span>
              <span style={{ fontSize: 12, color: MUTED, marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
                {nivelInfo.label || "—"} · {responsavel ? responsavel.name : "sem responsável"}
                {proc && (
                  <button
                    style={{ ...styles.filterChip, padding: "2px 8px" }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectProcesso(proc.id);
                    }}
                  >
                    {processNumberLabel(proc)}
                  </button>
                )}
                <button
                  style={{ ...styles.filterChip, padding: "2px 8px" }}
                  onClick={(e) => {
                    e.stopPropagation();
                    iniciarEdicao(r);
                  }}
                >
                  Editar
                </button>
                <ConfirmDeleteButton onConfirm={() => onDelete(r.id)} title="Excluir risco" />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Item 20 — regras automáticas configuráveis. Tela de admin pra criar/editar
// condições simples (setor, status, dias sem atividade) que, quando
// atingidas, registram um evento automático no processo. A ação é SEMPRE
// limitada a isso — a tela avisa isso explicitamente, junto com o aviso de
// que a regra só roda enquanto alguém está com o app aberto no navegador
// (este sistema não tem um servidor próprio rodando em segundo plano).
function RegrasAutomaticasView({ regras, setores, statuses, onSave, onDelete, onReset }) {
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);

  function iniciarNovo() {
    setDraft({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      nome: "",
      ativo: true,
      setorId: "todos",
      statusId: "todos",
      diasSemAtividadeMin: "",
      descricaoAcao: "",
    });
    setEditingId("novo");
  }
  function iniciarEdicao(r) {
    setDraft({ ...r });
    setEditingId(r.id);
  }
  function salvar() {
    if (!draft.nome || !draft.nome.trim()) {
      window.alert("Dê um nome pra regra antes de salvar.");
      return;
    }
    const diasNum = draft.diasSemAtividadeMin === "" ? null : Number(draft.diasSemAtividadeMin);
    if (!draft.descricaoAcao.trim() && (draft.setorId === "todos" && draft.statusId === "todos" && !diasNum)) {
      window.alert("Defina ao menos uma condição (setor, status ou dias sem atividade), senão a regra dispararia para todo processo.");
      return;
    }
    onSave({ ...draft, diasSemAtividadeMin: diasNum });
    setEditingId(null);
    setDraft(null);
  }

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeTitle}>Regras Automáticas</div>
      <div style={styles.brandSub}>
        Quando a condição de uma regra ativa é atingida, o sistema registra um evento automático no processo — nunca muda status, responsável,
        prazo ou dado financeiro sozinho. Importante: essas regras rodam no navegador, enquanto alguém está com o app aberto — não há um servidor
        rodando isso sozinho o tempo todo, então pode haver atraso entre a condição ser atingida e a regra realmente disparar.
      </div>

      {!editingId && (
        <button style={{ ...styles.addEventBtn, marginTop: 14 }} onClick={iniciarNovo}>
          <Plus size={14} /> Nova regra
        </button>
      )}

      {editingId && draft && (
        <div style={{ ...styles.deadlinesPanel, marginTop: 14, padding: 14 }}>
          <input
            style={{ ...styles.input, marginBottom: 8 }}
            placeholder="Nome da regra (ex.: Alertar setor Financeiro parado há 15 dias)"
            value={draft.nome}
            onChange={(e) => setDraft({ ...draft, nome: e.target.value })}
          />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <select
              style={{ ...(styles.selectSmall || styles.select), width: "auto" }}
              value={draft.setorId}
              onChange={(e) => setDraft({ ...draft, setorId: e.target.value })}
            >
              <option value="todos">Qualquer setor</option>
              {setores.map((s) => (
                <option key={s.id} value={s.id}>
                  Setor: {s.name}
                </option>
              ))}
            </select>
            <select
              style={{ ...(styles.selectSmall || styles.select), width: "auto" }}
              value={draft.statusId}
              onChange={(e) => setDraft({ ...draft, statusId: e.target.value })}
            >
              <option value="todos">Qualquer status</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>
                  Status: {s.label}
                </option>
              ))}
            </select>
            <label style={{ fontSize: 13, color: MUTED, display: "flex", alignItems: "center", gap: 6 }}>
              Dias sem atividade (mínimo):
              <input
                type="number"
                min={1}
                max={365}
                style={{ ...styles.input, width: 64, padding: "4px 6px" }}
                value={draft.diasSemAtividadeMin}
                onChange={(e) => setDraft({ ...draft, diasSemAtividadeMin: e.target.value })}
                placeholder="—"
              />
            </label>
          </div>
          <textarea
            style={{ ...styles.input, marginBottom: 8, minHeight: 50 }}
            placeholder="O que vai aparecer no evento automático registrado no processo (ex.: 'Prazo de revisão financeira ultrapassado')"
            value={draft.descricaoAcao}
            onChange={(e) => setDraft({ ...draft, descricaoAcao: e.target.value })}
          />
          <label style={{ fontSize: 13, color: MUTED, display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
            <input type="checkbox" checked={draft.ativo} onChange={(e) => setDraft({ ...draft, ativo: e.target.checked })} />
            Regra ativa
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <button style={styles.primaryBtn} onClick={salvar}>
              Salvar
            </button>
            <button
              style={styles.secondaryBtn || styles.filterChip}
              onClick={() => {
                setEditingId(null);
                setDraft(null);
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 14 }}>
        {regras.length === 0 && !editingId && <div style={styles.emptySmall}>Nenhuma regra automática cadastrada ainda.</div>}
        {regras.map((r) => (
          <div key={r.id} style={{ ...styles.panelRow, alignItems: "center" }}>
            <span style={{ ...styles.dot, background: r.ativo ? SUCCESS_GREEN : MUTED }} />
            <span style={styles.panelRowTitle}>{r.nome}</span>
            <span style={{ fontSize: 12, color: MUTED, marginLeft: "auto", whiteSpace: "nowrap" }}>
              {r.setorId !== "todos" ? sectorLabel(r.setorId, setores) : "qualquer setor"} ·{" "}
              {r.statusId !== "todos" ? (statuses.find((s) => s.id === r.statusId) || {}).label || r.statusId : "qualquer status"}
              {r.diasSemAtividadeMin ? ` · ≥ ${r.diasSemAtividadeMin}d parado` : ""}
            </span>
            <span style={{ display: "flex", gap: 6, marginLeft: 10 }}>
              <button style={{ ...styles.filterChip, padding: "2px 8px" }} onClick={() => iniciarEdicao(r)}>
                Editar
              </button>
              <ConfirmDeleteButton onConfirm={() => onDelete(r.id)} title="Excluir regra" />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Item 14 — tela que mostra os achados de detectarInconsistencias(), agrupados
// por categoria, só para revisão. Clicar num item com processoId leva até o
// processo; nada aqui corrige, exclui ou mescla dados — é só leitura.
function InconsistenciasView({ achados, onSelect }) {
  const categorias = [
    { id: "concluido_com_pendencia", label: "Concluído com pendência obrigatória" },
    { id: "prazo_invalido", label: "Prazos com data inválida" },
    { id: "referencia_invalida", label: "Referências inválidas" },
    { id: "possivel_duplicado", label: "Possíveis duplicados" },
    { id: "financeiro_dessincronizado", label: "Financeiro dessincronizado" },
  ];

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeTitle}>Detector de Inconsistências</div>
      <div style={styles.brandSub}>
        Possíveis problemas encontrados nos dados, só para revisão. Nada aqui é corrigido automaticamente — você decide o que fazer com cada item.
      </div>

      {achados.length === 0 && (
        <div style={{ ...styles.emptySmall, marginTop: 16 }}>Nenhuma inconsistência encontrada nas verificações atuais.</div>
      )}

      {categorias.map((cat) => {
        const itens = achados.filter((a) => a.categoria === cat.id);
        if (itens.length === 0) return null;
        return (
          <div key={cat.id} style={{ marginTop: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <span style={{ fontWeight: 600, fontSize: 14 }}>{cat.label}</span>
              <span style={styles.pendingBadge}>{itens.length}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {itens.map((a, i) =>
                a.processoId ? (
                  <button key={i} style={styles.panelRow} onClick={() => onSelect(a.processoId, a.seq)}>
                    <AlertCircle size={14} color={WARNING_ORANGE} />
                    <span style={styles.panelRowTitle}>{a.titulo}</span>
                    <span style={{ fontSize: 12, color: MUTED, marginLeft: "auto" }}>{a.detalhe}</span>
                  </button>
                ) : (
                  <div key={i} style={{ ...styles.panelRow, cursor: "default" }}>
                    <AlertCircle size={14} color={WARNING_ORANGE} />
                    <span style={styles.panelRowTitle}>{a.titulo}</span>
                    <span style={{ fontSize: 12, color: MUTED, marginLeft: "auto" }}>{a.detalhe}</span>
                  </div>
                )
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Fase C, parte 2 — tela de administração dos modelos de processo. Cada
// modelo é só uma lista ordenada de etapas (nome + obrigatória ou não);
// reordenar é por botões pra cima/baixo (sem drag-and-drop, pra manter simples
// e sem biblioteca nova).
function ProcessTemplatesView({ templates, processos, onSave, onDelete, onInstalarPadrao }) {
  const [editingId, setEditingId] = useState(null); // id do modelo em edição, ou "novo"
  const [draft, setDraft] = useState(null); // { id, nome, etapas: [{id, nome, obrigatoria}] }

  function iniciarNovo() {
    setEditingId("novo");
    setDraft({ id: uid(), nome: "", etapas: [] });
  }
  function iniciarEdicao(t) {
    setEditingId(t.id);
    setDraft({ ...t, etapas: t.etapas.map((e) => ({ ...e })) });
  }
  function cancelar() {
    setEditingId(null);
    setDraft(null);
  }
  function adicionarEtapa() {
    setDraft({ ...draft, etapas: [...draft.etapas, { id: uid(), nome: "", obrigatoria: true }] });
  }
  function moverEtapa(idx, delta) {
    const novas = [...draft.etapas];
    const alvo = idx + delta;
    if (alvo < 0 || alvo >= novas.length) return;
    [novas[idx], novas[alvo]] = [novas[alvo], novas[idx]];
    setDraft({ ...draft, etapas: novas });
  }
  function removerEtapa(idx) {
    setDraft({ ...draft, etapas: draft.etapas.filter((_, i) => i !== idx) });
  }
  function salvar() {
    if (!draft.nome.trim()) {
      window.alert("Dê um nome ao modelo.");
      return;
    }
    if (draft.etapas.length === 0) {
      window.alert("O modelo precisa ter pelo menos uma etapa.");
      return;
    }
    if (draft.etapas.some((e) => !e.nome.trim())) {
      window.alert("Toda etapa precisa ter um nome.");
      return;
    }
    onSave({ ...draft, nome: draft.nome.trim() });
    cancelar();
  }

  const contagemUso = (templateId) => processos.filter((p) => p.templateId === templateId).length;

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeTitle}>Modelos de Processo</div>
      <div style={styles.brandSub}>
        Modelos com etapas obrigatórias, pra processos recorrentes (ex.: fluxo de compra). Um processo só precisa
        de um modelo se você quiser exigir uma sequência de etapas — processos comuns continuam funcionando sem
        nenhum modelo, exatamente como sempre.
      </div>

      {!editingId && (
        <button style={styles.newBtn} onClick={iniciarNovo}>
          <Plus size={15} strokeWidth={2.5} /> Novo modelo
        </button>
      )}
      {!editingId && onInstalarPadrao && (
        <button
          style={{ ...styles.retrySaveBtn, marginLeft: 8 }}
          onClick={() => {
            const faltam = MODELOS_PADRAO.filter((m) => !(templates || []).some((t) => t.id === m.id)).length;
            if (!faltam) { window.alert("Todos os modelos padrão já estão instalados."); return; }
            if (window.confirm(`Instalar ${faltam} modelo(s) padrão que ainda não existem? Modelos que você já editou não são alterados.`)) onInstalarPadrao();
          }}
        >
          Instalar modelos padrão
        </button>
      )}

      {editingId && (
        <div style={{ ...styles.panelSection, marginTop: 16 }}>
          <Field label="Nome do modelo">
            <input style={styles.input} value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} placeholder="Ex.: Fluxo de compra" />
          </Field>
          <div style={{ marginTop: 10 }}>
            {draft.etapas.map((e, i) => (
              <div key={e.id} style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontSize: 13, color: MUTED, width: 18 }}>{i + 1}.</span>
                <input
                  style={{ ...styles.input, flex: 1 }}
                  value={e.nome}
                  onChange={(ev) =>
                    setDraft({ ...draft, etapas: draft.etapas.map((it, idx) => (idx === i ? { ...it, nome: ev.target.value } : it)) })
                  }
                  placeholder="Nome da etapa"
                />
                <label style={{ fontSize: 12.5, color: MUTED, display: "flex", alignItems: "center", gap: 4, whiteSpace: "nowrap" }}>
                  <input
                    type="checkbox"
                    checked={e.obrigatoria}
                    onChange={(ev) =>
                      setDraft({ ...draft, etapas: draft.etapas.map((it, idx) => (idx === i ? { ...it, obrigatoria: ev.target.checked } : it)) })
                    }
                  />
                  Obrigatória
                </label>
                <button style={styles.iconBtn} onClick={() => moverEtapa(i, -1)} disabled={i === 0} title="Mover pra cima">
                  <ChevronLeft size={14} style={{ transform: "rotate(90deg)" }} />
                </button>
                <button style={styles.iconBtn} onClick={() => moverEtapa(i, 1)} disabled={i === draft.etapas.length - 1} title="Mover pra baixo">
                  <ChevronRight size={14} style={{ transform: "rotate(90deg)" }} />
                </button>
                <button style={styles.iconBtn} onClick={() => removerEtapa(i)} title="Remover etapa">
                  <X size={14} />
                </button>
              </div>
            ))}
            <button style={styles.filterChip} onClick={adicionarEtapa}>
              <Plus size={13} style={{ verticalAlign: "middle", marginRight: 3 }} /> Adicionar etapa
            </button>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <button style={styles.newBtn} onClick={salvar}>
              Salvar modelo
            </button>
            <button style={styles.filterChip} onClick={cancelar}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div style={styles.panelSection}>
        {templates.length === 0 && <div style={styles.emptySmall}>Nenhum modelo criado ainda.</div>}
        {templates.map((t) => {
          const emUso = contagemUso(t.id);
          return (
            <div key={t.id} style={styles.panelRow}>
              <span style={styles.panelRowTitle}>
                {t.nome} — {t.etapas.length} etapa{t.etapas.length === 1 ? "" : "s"}
                {emUso > 0 ? ` · usado em ${emUso} processo${emUso === 1 ? "" : "s"}` : ""}
              </span>
              <button style={styles.iconBtn} onClick={() => iniciarEdicao(t)} title="Editar">
                <Pencil size={14} />
              </button>
              <button
                style={styles.iconBtn}
                onClick={() => {
                  if (window.confirm(`Excluir o modelo "${t.nome}"? Processos que já usam ele não são afetados.`)) onDelete(t.id);
                }}
                title="Excluir"
              >
                <Trash2 size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DecisionsHub({ processos, onSelect }) {
  const [filter, setFilter] = useState("todas"); // todas | intermediaria | final

  const rows = [];
  processos.forEach((p) => {
    p.events
      .filter((e) => e.kind === "decisao")
      .forEach((e) => rows.push({ p, e }));
  });
  rows.sort((a, b) => new Date(b.e.date) - new Date(a.e.date));
  const filtered = filter === "todas" ? rows : rows.filter(({ e }) => e.decisionType === filter);

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeHeader}>
        <div>
          <div style={styles.sectorsHomeTitle}>
            <span aria-hidden="true">⚜️</span> Central de Decisões
          </div>
          <div style={styles.brandSub}>Todas as decisões intermediárias e finais já registradas, para encontrar com facilidade.</div>
        </div>
      </div>

      <div style={styles.filterRow}>
        <button style={filter === "todas" ? styles.filterChipActive : styles.filterChip} onClick={() => setFilter("todas")}>
          Todas
        </button>
        <button style={filter === "intermediaria" ? styles.filterChipActive : styles.filterChip} onClick={() => setFilter("intermediaria")}>
          Intermediárias
        </button>
        <button style={filter === "final" ? styles.filterChipActive : styles.filterChip} onClick={() => setFilter("final")}>
          Finais
        </button>
      </div>

      <div style={{ marginTop: 12 }}>
        {filtered.length === 0 && <div style={styles.emptySmall}>Nenhuma decisão registrada ainda.</div>}
        {filtered.map(({ p, e }) => (
          <button key={p.id + "-" + e.seq} style={styles.panelRow} onClick={() => onSelect(p.id)}>
            <span style={{ ...styles.taskRowNumber, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
            <div style={styles.decisionHubTextCol}>
              <div style={styles.decisionHubTitle}>
                {p.title} — {e.decisionType === "final" ? "Decisão final" : "Decisão intermediária"} <span aria-hidden="true">⚜️</span>
                {e.anulada && <span style={styles.anuladaTag}>ANULADA</span>}
              </div>
              <div style={styles.decisionHubSnippet}>{(e.description || "").slice(0, 140)}</div>
            </div>
            <span style={styles.deadlineTag}>{fmtDate(e.date)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}


const SETOR_ICONES = ["💻","🍪","🛒","📋","💰","🧹","🏭","📦","🚚","👥","⚖️","🔧","📣","🔬","🏢"];
function setorIcone(s) {
  if (s && s.icon) return s.icon;
  const n = ((s && s.name) || "").toLowerCase();
  if (/tecnolog|\bti\b|inform|sistema/.test(n)) return "💻";
  if (/cozinha|produ[cç]|f[aá]brica|forn/.test(n)) return "🍪";
  if (/venda|comercial|represent/.test(n)) return "🛒";
  if (/administr|escrit/.test(n)) return "📋";
  if (/financ|contab|caixa/.test(n)) return "💰";
  if (/limpez|manuten/.test(n)) return "🧹";
  if (/log[ií]st|entrega|expedi/.test(n)) return "🚚";
  if (/rh|pessoal|recursos/.test(n)) return "👥";
  if (/jur[ií]d|legal/.test(n)) return "⚖️";
  if (/market/.test(n)) return "📣";
  if (/qualid|laborat/.test(n)) return "🔬";
  return "🏢";
}

function SetoresHome({ setores, processos, onOpenSector, onAddSector, onManage }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");

  function submit() {
    if (name.trim()) {
      onAddSector(name);
      setName("");
      setAdding(false);
    }
  }

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeHeader}>
        <div>
          <div style={styles.sectorsHomeTitle}>Setores</div>
          <div style={styles.brandSub}>Cada setor reúne os processos que estão sob sua responsabilidade</div>
        </div>
        <button style={styles.manageSectorsBtn} onClick={onManage}>
          <Settings2 size={13} /> Gerenciar
        </button>
      </div>

      <div style={styles.sectorsGrid}>
        {setores.map((s, i) => {
          const doSetor = processos.filter((p) => p.sectorId === s.id);
          const count = doSetor.length;
          const nowS = Date.now();
          const venc = doSetor.filter((p) => getListHighlightFlags(p, nowS).isOverdue).length;
          const andam = doSetor.filter((p) => p.status === "andamento").length;
          return (
            <button key={s.id} style={{ ...styles.sectorCard, borderLeft: `5px solid ${s.color || sectorColor(i)}`, borderRadius: 14, boxShadow: "0 1px 4px rgba(20,30,70,0.06)" }} onClick={() => onOpenSector(s.id)}>
              <div style={{ ...styles.sectorCardIcon, width: 46, height: 46, borderRadius: 12, fontSize: 22, boxShadow: "0 3px 8px rgba(0,0,0,0.18)", background: `linear-gradient(135deg, ${s.color || sectorColor(i)}, ${(s.color || sectorColor(i))}CC)` }}>
                {setorIcone(s)}
              </div>
              <div style={styles.sectorCardBody}>
                <div style={styles.sectorCardName}>
                  {s.fixed && <Lock size={11} />} {s.name}
                </div>
                <div style={styles.sectorCardCount}>{count} processo{count === 1 ? "" : "s"}</div>
                {(venc > 0 || andam > 0) && (
                  <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 5 }}>
                    {venc > 0 && <span style={{ fontSize: 10.5, fontWeight: 700, color: "#fff", background: DANGER, borderRadius: 20, padding: "2px 8px" }}>{venc} vencido{venc > 1 ? "s" : ""}</span>}
                    {andam > 0 && <span style={{ fontSize: 10.5, fontWeight: 700, color: "#0B5D3F", background: "#EEF2FF", borderRadius: 20, padding: "2px 8px" }}>{andam} em andamento</span>}
                  </div>
                )}
              </div>
              <ChevronRight size={16} color={MUTED} />
            </button>
          );
        })}

        {adding ? (
          <div style={styles.sectorCardAddForm}>
            <input
              autoFocus
              style={styles.input}
              placeholder="Nome do setor"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
            />
            <div style={{ display: "flex", gap: 8 }}>
              <button style={styles.secondaryBtn} onClick={() => setAdding(false)}>
                Cancelar
              </button>
              <button style={styles.primaryBtn} onClick={submit}>
                Criar
              </button>
            </div>
          </div>
        ) : (
          <button style={styles.sectorCardAddBtn} onClick={() => setAdding(true)}>
            <Plus size={16} /> Novo setor
          </button>
        )}
      </div>

      {setores.length === 0 && !adding && (
        <div style={styles.emptySmall}>Nenhum setor criado ainda. Setores representam as áreas pelas quais os processos transitam (ex.: Financeiro, Compras, Jurídico).</div>
      )}
    </div>
  );
}

function SectorBoard({ setor, setorIndex: idx, processos, statuses, onSelect, onBack, onToggleDone, onManageStatuses, onChangeStatus }) {
  const sectorStatuses = statusesForSectorBoard(setor?.id, statuses);
  const [openGroups, setOpenGroups] = useState(() => Object.fromEntries(sectorStatuses.map((s) => [s.id, true])));
  const concluidoId = (statuses.find((s) => s.id === "concluido") || statuses[statuses.length - 1]).id;
  const [draggingId, setDraggingId] = useState(null);
  const [dragOverStatusId, setDragOverStatusId] = useState(null);

  if (!setor) {
    return (
      <div style={styles.detailWrap}>
        <button style={styles.backBtn} onClick={onBack}>
          <ChevronLeft size={15} /> Voltar aos setores
        </button>
        <div style={styles.emptySmall}>Este setor não existe mais.</div>
      </div>
    );
  }

  return (
    <div style={styles.detailWrap}>
      <button style={styles.backBtn} onClick={onBack}>
        <ChevronLeft size={15} /> Voltar aos setores
      </button>

      <div style={styles.sectorBoardHeader}>
        <div style={{ ...styles.sectorCardIcon, fontSize: 20, background: setor.color || sectorColor(idx >= 0 ? idx : 0) }}>
          {setorIcone(setor)}
        </div>
        <div style={styles.sectorsHomeTitle}>{setor.name}</div>
        <button style={{ ...styles.manageSectorsBtn, marginLeft: "auto" }} onClick={onManageStatuses}>
          <Settings2 size={12} /> Editar status
        </button>
      </div>

      {sectorStatuses.map((st) => {
        const items = processos.filter((p) => p.status === st.id);
        const isOpen = openGroups[st.id];
        const isDropTarget = dragOverStatusId === st.id;
        return (
          <div
            key={st.id}
            style={{
              ...styles.statusGroup,
              ...(isDropTarget ? { outline: `2px dashed ${st.color || ACCENT}`, outlineOffset: 2, borderRadius: 10 } : {}),
            }}
            onDragOver={(e) => {
              if (!draggingId) return;
              e.preventDefault();
              setDragOverStatusId(st.id);
            }}
            onDragLeave={() => setDragOverStatusId((cur) => (cur === st.id ? null : cur))}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverStatusId(null);
              const id = e.dataTransfer.getData("text/plain") || draggingId;
              if (id) onChangeStatus(id, st.id);
              setDraggingId(null);
            }}
          >
            <button style={styles.statusGroupHeader} onClick={() => setOpenGroups({ ...openGroups, [st.id]: !isOpen })}>
              {isOpen ? <ChevronDown size={14} color={MUTED} /> : <ChevronRight size={14} color={MUTED} />}
              <span style={{ ...styles.dot, background: st.color }} />
              <span style={styles.statusGroupLabel}>{st.label}</span>
              <span style={styles.columnCount}>{items.length}</span>
            </button>
            {isOpen && (
              <div style={styles.taskRows}>
                {items.length === 0 && (
                  <div style={{ ...styles.emptySmall, ...(isDropTarget ? { color: st.color || ACCENT, fontWeight: 600 } : {}) }}>
                    {isDropTarget ? "Solte aqui para mover" : "Nada aqui."}
                  </div>
                )}
                {items.map((p) => (
                  <div
                    key={p.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", p.id);
                      e.dataTransfer.effectAllowed = "move";
                      setDraggingId(p.id);
                    }}
                    onDragEnd={() => {
                      setDraggingId(null);
                      setDragOverStatusId(null);
                    }}
                    style={{ ...styles.taskRow, opacity: draggingId === p.id ? 0.4 : 1, cursor: "grab" }}
                    title="Arraste para outro status, ou use o menu ao lado para mudar manualmente"
                  >
                    <button
                      style={styles.taskCheckbox}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleDone(p.id, p.status);
                      }}
                      title={p.status === concluidoId ? "Reabrir" : "Marcar como concluído"}
                    >
                      {p.status === concluidoId ? <CheckCircle2 size={21} color={ACCENT} /> : <Circle size={21} color={MUTED} />}
                    </button>
                    <button style={styles.taskRowTextCol} onClick={() => onSelect(p.id)}>
                      <span style={{ ...styles.taskRowNumber, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
                      <span style={styles.taskRowTitleWrap}>{p.title}</span>
                    </button>
                    {p.priority === "alta" && <span style={styles.cardPriority("alta")}>Alta</span>}
                    <select
                      value={p.status}
                      onChange={(e) => onChangeStatus(p.id, e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      style={styles.statusQuickSelect}
                      title="Mover para outro status (alternativa ao arrastar)"
                    >
                      {sectorStatuses.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// Item 13 do projeto de redesign — registro (manual, nunca automático) do
// motivo de um atraso específico. Fica recolhido até alguém clicar, pra não
// empurrar as demais informações do processo nem obrigar ninguém a preencher.
// Deliberadamente não atribui a demora a uma pessoa — só pergunta a causa.
function CausaAtrasoInline({ e, onSave }) {
  const [editing, setEditing] = useState(false);
  const [causaId, setCausaId] = useState(e.atrasoCausaId || "");
  const [outro, setOutro] = useState(e.atrasoCausaOutro || "");
  const causaAtual = CAUSAS_ATRASO.find((c) => c.id === e.atrasoCausaId);

  if (!editing) {
    return (
      <div style={{ padding: "2px 10px 8px", fontSize: 12, color: MUTED, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        {causaAtual ? (
          <span>
            Motivo do atraso: <strong>{causaAtual.id === "outros" && e.atrasoCausaOutro ? e.atrasoCausaOutro : causaAtual.label}</strong>
          </span>
        ) : (
          <span>Motivo do atraso não informado.</span>
        )}
        <button style={{ ...styles.filterChip, padding: "2px 8px", fontSize: 11.5 }} onClick={() => setEditing(true)}>
          {causaAtual ? "Alterar" : "Registrar motivo"}
        </button>
      </div>
    );
  }

  return (
    <div style={{ padding: "2px 10px 10px", display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
      <select
        style={{ ...(styles.selectSmall || styles.select), width: "auto" }}
        value={causaId}
        onChange={(ev) => setCausaId(ev.target.value)}
      >
        <option value="">Selecione o motivo...</option>
        {CAUSAS_ATRASO.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label}
          </option>
        ))}
      </select>
      {causaId === "outros" && (
        <input
          style={{ ...styles.input, width: 200 }}
          placeholder="Descreva o motivo..."
          value={outro}
          onChange={(ev) => setOutro(ev.target.value)}
        />
      )}
      <button
        style={styles.filterChip}
        disabled={!causaId}
        onClick={() => {
          onSave(causaId, outro);
          setEditing(false);
        }}
      >
        Salvar
      </button>
      <button style={styles.secondaryBtn} onClick={() => setEditing(false)}>
        Cancelar
      </button>
    </div>
  );
}

function ProcessDetail({
  processo,
  onAddAttachments,
  processos,
  setores,
  statuses,
  colaboradores,
  currentUser,
  onBack,
  onAbrirOportunidade,
  onUpdate,
  onChangeStatus,
  onChangeDueDate,
  onChangeClassification,
  assuntos,
  onSetAssunto,
  onAnularDecisao,
  onAprovarRejeitar,
  onResponderEncaminhamento,
  pendingEncItem,
  setPendingEncItem,
  onDelete,
  onTransferSector,
  onUpdateEventStatus,
  onUpdateEventDescription,
  onUpdateEventFields,
  onRequestPrereqPicker,
  onRequestAcompanhamentoNota,
  onRegisterVote,
  onEnviarPesquisasParaAprovacao,
  onRegistrarCompra,
  onDevolverRemessa,
  onAbrirDevolucao,
  execSelecionados = [],
  execNaLista = [],
  onToggleExec,
  onBotarExecutar,
  onLimparExec,
  pautaDoProcesso = [],
  onColocarPauta,
  onUpdateFrozenDeadline,
  onDeleteEvent,
  processTemplates,
  onAvancarEtapa,
  onDevolverEtapa,
  onRegistrarCausaAtraso,
  onConcluir,
  onSetArchived,
  onSetParent,
  onSetDependeDe,
  onUnlinkSubprocess,
  onRequestRemessa,
  onRequestRemessaEncaminhamento,
  onAddChecklistItem,
  onToggleChecklistItem,
  onSetChecklistDeadline,
  onDeleteChecklistItem,
  onRenameChecklist,
  onEnableChecklist,
  composerVersion,
  setComposerVersion,
  onAddChecklistPhoto,
  onRemoveChecklistPhoto,
  onSelectProcess,
  newEventText,
  setNewEventText,
  newEventStatus,
  setNewEventStatus,
  newEventAcompanhamentoNota,
  setNewEventAcompanhamentoNota,
  newEventSetStatus,
  setNewEventSetStatus,
  newEventType,
  setNewEventType,
  markProcessConcluded,
  setMarkProcessConcluded,
  newEventBanDays,
  setNewEventBanDays,
  newEventApproveDevice,
  setNewEventApproveDevice,
  newEventDeadline,
  setNewEventDeadline,
  newEventPause,
  setNewEventPause,
  newEncaminhamentos,
  setNewEncaminhamentos,
  newEventAssignedTo,
  setNewEventAssignedTo,
  newEventIsPedidoResposta,
  setNewEventIsPedidoResposta,
  replyFulfillment,
  setReplyFulfillment,
  replyPartialStatus,
  setReplyPartialStatus,
  newEventFornecedor,
  setNewEventFornecedor,
  newEventAtivoNome,
  setNewEventAtivoNome,
  newEventOrdem,
  setNewEventOrdem,
  ativosCatalogo,
  lancamentosCatalogo,
  onSetAtivosVinculados,
  newEventPatrimonioAcao,
  setNewEventPatrimonioAcao,
  newEventVotantesIds,
  setNewEventVotantesIds,
  newEventValor,
  setNewEventValor,
  newOptionLoja,
  setNewOptionLoja,
  newOptionPreco,
  setNewOptionPreco,
  newOptionLink,
  setNewOptionLink,
  newOrcamentoItens,
  setNewOrcamentoItens,
  orcamentosLivroCaixa,
  replyingTo,
  setReplyingTo,
  pendingAttachments,
  setPendingAttachments,
  attaching,
  attachError,
  onAttachFiles,
  driveOk,
  isAdmin,
  onConfigDrive,
  newEventDriveLink,
  setNewEventDriveLink,
  newEventLinkUrl,
  setNewEventLinkUrl,
  newEventLinkPreview,
  setNewEventLinkPreview,
  newEventLinkLoading,
  newEventLinkError,
  showLinkInput,
  setShowLinkInput,
  onBuscarPreviaLink,
  onAddEvent,
  clockTick,
  highlightEventSeq,
}) {
  const replyingEvent = processo.events.find((e) => e.seq === replyingTo);
  const eventoUrgente = processo.events.find((e) => e.status === "fazer_urgente");
  const hasEventoUrgente = !!eventoUrgente;
  const now = Date.now();
  const [openStatusSeq, setOpenStatusSeq] = useState(null);
  const [highlightedSeq, setHighlightedSeq] = useState(highlightEventSeq || null);
  const [visibleRootCount, setVisibleRootCount] = useState(25);
  const scrolledToSeqRef = useRef(null);

  useEffect(() => {
    if (!highlightEventSeq) return;
    setHighlightedSeq(highlightEventSeq);
    scrolledToSeqRef.current = null; // permite rolar de novo pra esse seq (pode ser um clique novo pro mesmo andamento)
    // Se o andamento demandado for mais antigo que os que já aparecem na
    // tela (escondido atrás do "carregar mais"), mostra tudo — senão o
    // elemento nem existe ainda na página pra gente rolar até ele.
    setVisibleRootCount((v) => (v < 9999 ? 9999 : v));
    const clearHighlight = setTimeout(() => setHighlightedSeq(null), 4000);
    return () => {
      clearTimeout(clearHighlight);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightEventSeq]);
  const [confirmAnularSeq, setConfirmAnularSeq] = useState(null);
  const [editingEventSeq, setEditingEventSeq] = useState(null);
  const [addingPesquisaSeq, setAddingPesquisaSeq] = useState(null);
  const [novaPesquisaDescricao, setNovaPesquisaDescricao] = useState("");
  const [novaPesquisaLoja, setNovaPesquisaLoja] = useState("");
  const [novaPesquisaLink, setNovaPesquisaLink] = useState("");
  const [novaPesquisaValor, setNovaPesquisaValor] = useState("");
  const [registrandoCompraSeq, setRegistrandoCompraSeq] = useState(null);
  const [compraDescricao, setCompraDescricao] = useState("");
  const [compraFornecedor, setCompraFornecedor] = useState("");
  const [compraValor, setCompraValor] = useState("");
  const [compraNotaFiscal, setCompraNotaFiscal] = useState("");
  const [compraEhAtivo, setCompraEhAtivo] = useState(false);
  const [collapsedThreads, setCollapsedThreads] = useState(() => new Map());

  function toggleThreadCollapse(seq, currentlyCollapsed) {
    setCollapsedThreads((prev) => {
      const next = new Map(prev);
      next.set(seq, !currentlyCollapsed);
      return next;
    });
  }
  const [editDraft, setEditDraft] = useState("");
  const [editDeadlineDraft, setEditDeadlineDraft] = useState("");
  const [updatingDeadlineSeq, setUpdatingDeadlineSeq] = useState(null);
  const [showEditHistorySeq, setShowEditHistorySeq] = useState(null);
  const [editAssignedToDraft, setEditAssignedToDraft] = useState("");
  const [editIsPedidoRespostaDraft, setEditIsPedidoRespostaDraft] = useState("sim");
  const editEventRef = useRef(null);
  const [confirmDeleteProcess, setConfirmDeleteProcess] = useState(false);
  const [confirmDeleteEventSeq, setConfirmDeleteEventSeq] = useState(null);
  const [eventOptionsMenuSeq, setEventOptionsMenuSeq] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const descriptionRef = useRef(null);
  const titleRef = useRef(null);

  useEffect(() => {
    if (titleRef.current) {
      titleRef.current.style.height = "auto";
      titleRef.current.style.height = titleRef.current.scrollHeight + "px";
    }
  }, [processo.id, processo.title]);
  const eventTextRef = useRef(null);
  const composerRef = useRef(null);

  function handleReply(seq) {
    setReplyingTo(seq);
    const draft = loadDraft(processo.id, seq);
    setNewEventText(draft);
    setComposerVersion((v) => v + 1);
    requestAnimationFrame(() => {
      composerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      eventTextRef.current?.focus();
    });
  }

  const [localScrollTargetSeq, setLocalScrollTargetSeq] = useState(null);

  function scrollToEvent(seq) {
    // Item pedido pelo usuário: antes, se o andamento estivesse escondido numa
    // conversa recolhida ou fora da paginação "carregar mais", o clique não
    // fazia nada. Agora força expandir a conversa certa e carregar andamentos
    // suficientes antes de rolar até ele.
    const { order: fullOrder } = buildDisplayOrder(processo.events, collapsedThreads, seq);
    let rootsBefore = 0;
    let achou = false;
    for (const item of fullOrder) {
      if (item.depth === 0) rootsBefore++;
      if (item.event.seq === seq) {
        achou = true;
        break;
      }
    }
    if (achou && rootsBefore > 0) setVisibleRootCount((prev) => Math.max(prev, rootsBefore));
    scrolledToSeqRef.current = null;
    setLocalScrollTargetSeq(seq);
    // Item pedido pelo usuário: mesma caixinha laranja que já pisca ao clicar
    // num item da tela de Demandas, agora também aparece aqui.
    setHighlightedSeq(seq);
    setTimeout(() => setHighlightedSeq((cur) => (cur === seq ? null : cur)), 4000);
  }

  useEffect(() => {
    if (processo.pausedAt && newEventType !== "intermediaria" && newEventType !== "final") {
      setNewEventType("intermediaria");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [processo.pausedAt, processo.id]);

  useEffect(() => {
    setVisibleRootCount(25);
  }, [processo.id]);

  const hasFinalDecision = processo.events.some((e) => e.kind === "decisao" && e.decisionType === "final");
  const parentProcess = processo.parentId ? processos.find((p) => p.id === processo.parentId) : null;
  const subProcessos = processos.filter((p) => p.parentId === processo.id);
  const linkableProcessos = processos.filter((p) => p.id !== processo.id && p.parentId !== processo.id);
  const elapsed = elapsedLabel(processo.createdAt, now);

  function renderComposer() {
    return (
          processo.archived ? (
            <div className="no-print" style={styles.archivedComposerNote}>
              <Archive size={13} /> Este processo está arquivado. Desarquive-o para adicionar novos andamentos.
            </div>
          ) : (
          <div className="no-print" ref={composerRef} style={{ background: "#fff", border: "1px solid #E3E6EE", borderLeft: `5px solid ${processTypeInfo(processo).cor === "#0A6B45" ? "#12A150" : processTypeInfo(processo).cor}`, borderRadius: 14, padding: "12px 14px 4px", boxShadow: "0 1px 4px rgba(20,30,70,0.06)", boxSizing: "border-box", maxWidth: "100%" }}>
            <div style={{ fontFamily: "'Nunito', serif", fontWeight: 600, fontSize: 16, marginBottom: 10 }}>✍️ Novo andamento</div>
            {replyingEvent && (
              <div style={styles.replyingBar}>
                <Reply size={12} />
                {pendingEncItem && pendingEncItem.decisionSeq === replyingEvent.seq
                  ? `Respondendo ao item ${pendingEncItem.itemSeq} da decisão intermediária do andamento nº ${displayNumberFor(processo.events, replyingEvent.seq)}`
                  : `Respondendo ao andamento nº ${displayNumberFor(processo.events, replyingEvent.seq)}`}
                <button
                  style={styles.replyingCancel}
                  onClick={() => {
                    setReplyingTo(null);
                    setPendingEncItem(null);
                    setNewEventText(loadDraft(processo.id, null));
                    setComposerVersion((v) => v + 1);
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            )}
  
            {replyingEvent && replyingEvent.deadline && replyingEvent.kind === "evento" && !pendingEncItem && (
              <div className="no-print" style={styles.fulfillmentBox}>
                <div style={styles.deadlineComposerLabel}>Essa resposta cumpre o que foi pedido no andamento nº {displayNumberFor(processo.events, replyingEvent.seq)}?</div>
                <div style={styles.fulfillmentOptions}>
                  <button
                    style={replyFulfillment === "total" ? styles.fulfillmentBtnActive : styles.fulfillmentBtn}
                    onClick={() => setReplyFulfillment(replyFulfillment === "total" ? "" : "total")}
                  >
                    Sim, cumpre totalmente
                  </button>
                  <button
                    style={replyFulfillment === "parcial" ? styles.fulfillmentBtnActive : styles.fulfillmentBtn}
                    onClick={() => {
                      setReplyFulfillment(replyFulfillment === "parcial" ? "" : "parcial");
                      setReplyPartialStatus("andamento");
                    }}
                  >
                    Parcialmente
                  </button>
                  <button
                    style={replyFulfillment === "nao" ? styles.fulfillmentBtnActive : styles.fulfillmentBtn}
                    onClick={() => setReplyFulfillment(replyFulfillment === "nao" ? "" : "nao")}
                  >
                    Não, é só uma atualização
                  </button>
                </div>
                {replyFulfillment === "parcial" && (
                  <div style={styles.orcamentoHint}>Isso vai atualizar o status do andamento nº {displayNumberFor(processo.events, replyingEvent.seq)} para "Em andamento".</div>
                )}
              </div>
            )}
  
            {pendingAttachments.length > 0 && (
              <div style={styles.attachmentsRow}>
                {pendingAttachments.map((a) => (
                  <div key={a.id} style={styles.pendingAttachmentChip}>
                    {a.type === "image" ? <ImageIcon size={12} /> : <FileText size={12} />}
                    <span style={styles.pendingAttachmentName}>{a.name}</span>
                    <button style={styles.pendingAttachmentRemove} onClick={() => setPendingAttachments(pendingAttachments.filter((x) => x.id !== a.id))}>
                      <X size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
  
            <div style={styles.deadlineComposerRow}>
              <label style={styles.deadlineComposerLabel}>
                <Clock size={12} />
                {replyingEvent ? `Prazo para cumprir o andamento nº ${displayNumberFor(processo.events, replyingEvent.seq)}` : "Prazo deste andamento (opcional)"}
              </label>
              <input type="datetime-local" style={styles.deadlineInput} value={newEventDeadline} onChange={(e) => setNewEventDeadline(e.target.value)} />
              {newEventDeadline && (
                <button style={styles.pendingAttachmentRemove} onClick={() => setNewEventDeadline("")} title="Remover prazo">
                  <X size={13} />
                </button>
              )}
            </div>
  
            {colaboradores.length > 0 && processo.classification !== "pessoal" && (
              <div style={styles.deadlineComposerRow}>
                <label style={styles.deadlineComposerLabel}>
                  <Users size={12} />
                  Demandar para (opcional)
                </label>
                <select style={styles.composerStatusSelect} value={newEventAssignedTo} onChange={(e) => setNewEventAssignedTo(e.target.value)}>
                  <option value="">Ninguém em especial</option>
                  {colaboradores.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {newEventAssignedTo && !newEventDeadline && (
              <div className="no-print" style={{ ...styles.attachHint, color: WARNING_ORANGE, fontWeight: 600 }}>
                ⚠️ Você está demandando sem prazo — sem data, o pedido não aparece como atrasado nem chama atenção na tela de Demandas.
                Recomendado colocar um prazo acima.
              </div>
            )}

            {newEventAssignedTo && (
              <div style={styles.deadlineComposerRow}>
                <label style={styles.deadlineComposerLabel}>Isso é um pedido de resposta?</label>
                <select style={styles.composerStatusSelect} value={newEventIsPedidoResposta} onChange={(e) => setNewEventIsPedidoResposta(e.target.value)}>
                  <option value="sim">Sim — preciso que essa pessoa responda</option>
                  <option value="nao">Não — só preciso que ela execute (aguarda execução)</option>
                </select>
              </div>
            )}
  
            <div style={styles.typeComposerRow}>
              <label style={styles.deadlineComposerLabel}>Tipo de andamento</label>
              <select style={styles.composerStatusSelect} value={newEventType} onChange={(e) => setNewEventType(e.target.value)}>
                {processo.classification === "pessoal" ? (
                  <>
                    {!processo.pausedAt && <option value="andamento">Andamento comum</option>}
                    <option value="decisao_elia">Decisão da Elia</option>
                    <option value="decisao_jean">Decisão do Jean</option>
                    <option value="decisao_ambos">Decisão dos dois</option>
                  </>
                ) : (
                  <>
                    {!processo.pausedAt && <option value="andamento">Andamento comum</option>}
                    {!processo.pausedAt && !hasEventoUrgente && (processo.unlockRequestForUserId || processo.deviceRequestForUserId) && (
                      <option value="pedir_informacoes">Pedir mais informações (avisa a pessoa por e-mail)</option>
                    )}
                    {!processo.pausedAt && !hasEventoUrgente && <option value="aguarda_intermediaria">Aguarda decisão intermediária</option>}
                    {!processo.pausedAt && !hasEventoUrgente && <option value="aguarda_final">Aguarda decisão final</option>}
                    {(processo.sectorId === ADMINISTRATIVO_SECTOR_ID || processo.aguardaDecisao) && !hasEventoUrgente && (
                      <option value="intermediaria">Decisão intermediária</option>
                    )}
                    {(processo.sectorId === ADMINISTRATIVO_SECTOR_ID || processo.aguardaDecisao) && !hasEventoUrgente && (
                      <option value="final">Decisão final</option>
                    )}
                    {!processo.pausedAt && !hasEventoUrgente && <option value="orcamento_lista">Pedido de orçamento (vários itens — vai pro Livro Caixa)</option>}
                    {!processo.pausedAt && !hasEventoUrgente && <option value="votacao">Andamento com votação/aprovação</option>}
                    {!processo.pausedAt && !hasEventoUrgente && <option value="remessa">Remeter para outro processo</option>}
                  </>
                )}
              </select>
              {newEventType === "final" && (
                <label style={styles.markConcludedLabel}>
                  <input type="checkbox" checked={markProcessConcluded} onChange={(e) => setMarkProcessConcluded(e.target.checked)} />
                  Marcar processo como concluído (e arquivar)
                </label>
              )}
            </div>

            {true && (
              <OrdemLivroCaixaCampos
                ativosVinculados={processo.ativosVinculados || []}
                lancamentosCatalogo={lancamentosCatalogo || []}
                value={newEventOrdem}
                onChange={setNewEventOrdem}
              />
            )}

            {hasEventoUrgente && (
              <div style={styles.pauseCheckboxLabel}>
                🔥 Este processo tem um andamento marcado como <strong>FAZER URGENTE</strong> (nº {plainNumber(eventoUrgente.seq)}). Só
                dá pra responder esse andamento até ele ser resolvido — mude o status dele (clique no selo vermelho, abaixo) pra
                liberar os outros de novo.
              </div>
            )}

            {processo.pausedAt && (
              <div style={styles.pauseCheckboxLabel}>
                Este processo está parado. Enquanto isso, só é possível dar uma nova decisão (intermediária ou final) para retomá-lo —
                nenhum outro andamento pode ser registrado.
              </div>
            )}

            {(newEventType === "intermediaria" || newEventType === "final") &&
              processo.sectorId !== ADMINISTRATIVO_SECTOR_ID &&
              processo.classification !== "pessoal" &&
              !processo.aguardaDecisao && (
                <div style={styles.orcamentoHint}>
                  Decisões só podem ser dadas quando o processo está no setor Administrativo, ou quando alguém já pediu uma decisão
                  ("Aguarda decisão").
                </div>
              )}

            {newEventType === "final" && processo.unlockRequestForUserId && (
              <div style={styles.pauseCheckboxLabel}>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, marginBottom: newEventBanDays ? 8 : 0 }}>
                  <input
                    type="checkbox"
                    checked={newEventBanDays !== ""}
                    onChange={(e) => setNewEventBanDays(e.target.checked ? "20" : "")}
                  />
                  Banir por tempo determinado (em vez de negar ou aprovar direto)
                </label>
                {newEventBanDays !== "" && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <input
                      type="number"
                      min="1"
                      style={{ ...styles.deadlineInput, maxWidth: 80 }}
                      value={newEventBanDays}
                      onChange={(e) => setNewEventBanDays(e.target.value)}
                    />
                    <span>dias a partir de hoje. O sistema libera o acesso sozinho quando o prazo terminar, e avisa a pessoa por e-mail nos dois momentos (na decisão, e no dia da liberação).</span>
                  </div>
                )}
              </div>
            )}

            {newEventType === "orcamento_lista" && (
              <div style={styles.orcamentoHint}>
                O pedido é só descritivo — escreva abaixo o que precisa ser comprado/orçado (e anexe um link do Drive se tiver fotos ou
                documentos). Ele vai aparecer pro Financeiro no Livro Caixa decidir; os itens e valores entram depois, na etapa de
                pesquisa de preço.
              </div>
            )}
  
            {newEventType === "final" && processo.deviceRequestForUserId && (
              <div style={styles.pauseCheckboxLabel}>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
                  <input type="checkbox" checked={newEventApproveDevice} onChange={(e) => setNewEventApproveDevice(e.target.checked)} />
                  Aprovar este novo aparelho (o aparelho anterior é travado, e este passa a funcionar)
                </label>
                <div style={{ marginTop: 6 }}>Se deixar desmarcado, a decisão final nega o pedido — o aparelho novo continua sem acesso.</div>
              </div>
            )}

            {(newEventType === "orcamento_opcao" || newEventType === "os_opcao") && !replyingTo && (
              <div style={styles.orcamentoHint}>
                Clique em "Responder" no pedido de origem para que esta resposta seja numerada corretamente (Item 1, 2...).
              </div>
            )}
  
            {(newEventType === "aguarda_intermediaria" || newEventType === "aguarda_final") && (
              <div style={styles.orcamentoHint}>
                Este é apenas um registro (sem anexo). O processo continua no setor atual — só o Administrativo é avisado de
                que uma decisão foi pedida e passa a poder decidir, mesmo sem o processo mudar de setor.
              </div>
            )}
            {(newEventType === "aguarda_intermediaria" || newEventType === "aguarda_final") && (
              <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: "#8A6A1F", marginBottom: 4 }}>
                  ⏳ O que vai ser decidido? (descrição rápida)
                </div>
                <textarea
                  style={{ ...styles.input, width: "100%", minHeight: 64, resize: "vertical", boxSizing: "border-box" }}
                  placeholder="Ex.: Escolher o fornecedor do reparo da esteira"
                  value={newEventDecisaoMotivo}
                  onChange={(e) => setNewEventDecisaoMotivo(e.target.value)}
                  maxLength={400}
                />
              </div>
            )}
  
            {(newEventType === "orcamento_pedido" || newEventType === "os_pedido") && (
              <div style={styles.orcamentoComposerRow}>
                <input
                  style={styles.input}
                  placeholder={newEventType === "os_pedido" ? "Responsável / prestador do serviço" : "Fornecedor / prestador"}
                  value={newEventFornecedor}
                  onChange={(e) => setNewEventFornecedor(e.target.value)}
                />
                <input
                  style={{ ...styles.input, maxWidth: 160 }}
                  type="number"
                  step="0.01"
                  placeholder="Valor estimado (R$)"
                  value={newEventValor}
                  onChange={(e) => setNewEventValor(e.target.value)}
                />
              </div>
            )}
            {newEventType === "orcamento_pedido" && (
              <div style={styles.orcamentoHint}>Este pedido será enviado automaticamente para o setor Financeiro aprovar.</div>
            )}
            {newEventType === "os_pedido" && (
              <div style={styles.orcamentoHint}>Este pedido será enviado automaticamente para o setor Manutenção e Limpeza atender.</div>
            )}
  
            {(newEventType === "orcamento_opcao" || newEventType === "os_opcao") && (
              <div style={styles.orcamentoComposerRow}>
                <input style={styles.input} placeholder="Loja / fornecedor" value={newOptionLoja} onChange={(e) => setNewOptionLoja(e.target.value)} />
                <input
                  style={{ ...styles.input, maxWidth: 140 }}
                  type="number"
                  step="0.01"
                  placeholder="Preço (R$)"
                  value={newOptionPreco}
                  onChange={(e) => setNewOptionPreco(e.target.value)}
                />
                <input style={styles.input} placeholder="Link (https://...)" value={newOptionLink} onChange={(e) => setNewOptionLink(e.target.value)} />
              </div>
            )}
  
            {newEventType === "votacao" && (
              <div style={styles.composerRow}>
                <label style={styles.deadlineComposerLabel}>Quem precisa votar (aprovar/rejeitar)?</label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {colaboradores.map((c) => (
                    <label key={c.id} style={styles.markConcludedLabel}>
                      <input
                        type="checkbox"
                        checked={newEventVotantesIds.includes(c.id)}
                        onChange={(e) => {
                          setNewEventVotantesIds((prev) =>
                            e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                          );
                        }}
                      />
                      {c.name}
                    </label>
                  ))}
                </div>
                {colaboradores.length === 0 && <div style={styles.attachHint}>Cadastre colaboradores primeiro.</div>}
              </div>
            )}

            {newEventType === "andamento" && (
              <div style={styles.composerRow}>
                <label style={styles.markConcludedLabel}>
                  <input type="checkbox" checked={newEventSetStatus} onChange={(e) => setNewEventSetStatus(e.target.checked)} />
                  Definir status deste andamento
                </label>
                {newEventSetStatus && (
                  <>
                    <select style={styles.composerStatusSelect} value={newEventStatus} onChange={(e) => setNewEventStatus(e.target.value)}>
                      {EVENT_STATUSES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    {newEventStatus === "em_acompanhamento" && (
                      <input
                        style={{ ...styles.input, marginTop: 8 }}
                        placeholder="O que está sendo acompanhado? (poucas palavras)"
                        value={newEventAcompanhamentoNota}
                        onChange={(e) => setNewEventAcompanhamentoNota(e.target.value)}
                      />
                    )}
                  </>
                )}
              </div>
            )}
  
            {newEventType !== "aguarda_intermediaria" && newEventType !== "aguarda_final" && (
              <>
                <RichFormatToolbar editorRef={eventTextRef} onChangeHtml={setNewEventText} colaboradores={colaboradores} />
                <RichEditor
                  key={composerVersion}
                  editorRef={eventTextRef}
                  initialValue={newEventText}
                  onChangeHtml={setNewEventText}
                  onSubmit={onAddEvent}
                  placeholder={
                    newEventType === "final"
                      ? "Descreva a decisão final…"
                      : newEventType === "intermediaria" ||
                        newEventType === "decisao_elia" ||
                        newEventType === "decisao_jean" ||
                        newEventType === "decisao_ambos"
                      ? "Descreva a decisão intermediária…"
                      : newEventType === "orcamento_pedido"
                      ? "Descreva o que está sendo orçado…"
                      : newEventType === "orcamento_opcao" || newEventType === "os_opcao"
                      ? "Observações sobre esta resposta (opcional)…"
                      : newEventType === "os_pedido"
                      ? "Descreva o serviço de manutenção/limpeza necessário…"
                      : "Descreva o novo andamento…"
                  }
                  style={styles.richEditorBoxComposer}
                />
  
                {newEventType === "intermediaria" && (
                  <label className="no-print" style={styles.pauseCheckboxLabel}>
                    <input type="checkbox" checked={newEventPause} onChange={(e) => setNewEventPause(e.target.checked)} />
                    Parar o processo por tempo indeterminado (congela os prazos em andamento, manda para o Administrativo em "Processo
                    Parado")
                  </label>
                )}
                {(newEventType === "intermediaria" ||
                  newEventType === "decisao_elia" ||
                  newEventType === "decisao_jean" ||
                  newEventType === "decisao_ambos") && (
                  <>
                    <div className="no-print" style={{ ...styles.attachHint, fontWeight: 600, marginTop: 4 }}>
                      Encaminhamentos (obrigatório pelo menos 1) — é a partir deles que o cumprimento desta decisão vai sendo medido
                      automaticamente.
                    </div>
                    <EncaminhamentosBuilder items={newEncaminhamentos} onChange={setNewEncaminhamentos} />
                  </>
                )}
  
                <div style={styles.deadlineComposerRow}>
                  <label style={styles.deadlineComposerLabel}>
                    <Paperclip size={12} />
                    Fotos e documentos (vão para o Google Drive)
                  </label>
                  {driveOk ? (
                    <label style={{ ...styles.secondaryBtn, borderRadius: 20, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}>
                      📷 Anexar
                      <input
                        type="file"
                        multiple
                        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv"
                        style={{ display: "none" }}
                        onChange={(e) => {
                          if (e.target.files && e.target.files.length) onAttachFiles(e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  ) : isAdmin ? (
                    <button style={{ ...styles.secondaryBtn, borderRadius: 20 }} onClick={onConfigDrive}>🔌 Conectar ao Google Drive</button>
                  ) : (
                    <span style={{ fontSize: 12.5, color: MUTED }}>O administrador ainda não conectou o Google Drive.</span>
                  )}
                  {attaching && <span style={{ fontSize: 12.5, color: "#12A150", fontWeight: 600 }}>Enviando para o Drive…</span>}
                </div>
                {attachError && <div style={styles.attachErrorHint}>{attachError}</div>}

                {!showLinkInput && !newEventLinkPreview && (
                  <button
                    type="button"
                    className="no-print"
                    style={{ ...styles.secondaryBtn, marginTop: 4 }}
                    onClick={() => setShowLinkInput(true)}
                  >
                    <Globe size={13} /> Adicionar link de um site
                  </button>
                )}

                {showLinkInput && !newEventLinkPreview && (
                  <div style={styles.deadlineComposerRow}>
                    <label style={styles.deadlineComposerLabel}>
                      <Globe size={12} />
                      Link do site (opcional) — gera uma prévia automática
                    </label>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        type="url"
                        style={{ ...styles.input, flex: 1 }}
                        placeholder="https://..."
                        value={newEventLinkUrl}
                        onChange={(e) => setNewEventLinkUrl(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            onBuscarPreviaLink(newEventLinkUrl);
                          }
                        }}
                      />
                      <button
                        type="button"
                        style={styles.addEventBtn}
                        disabled={newEventLinkLoading || !newEventLinkUrl.trim()}
                        onClick={() => onBuscarPreviaLink(newEventLinkUrl)}
                      >
                        {newEventLinkLoading ? "Buscando..." : "Gerar prévia"}
                      </button>
                    </div>
                    {newEventLinkError && <div style={{ ...styles.attachHint, color: WARNING_ORANGE }}>{newEventLinkError}</div>}
                  </div>
                )}

                {newEventLinkPreview && (
                  <div style={{ position: "relative", marginTop: 4 }}>
                    <LinkPreviewCard preview={newEventLinkPreview} />
                    <button
                      type="button"
                      className="no-print"
                      style={{ ...styles.iconBtn, position: "absolute", top: 8, right: 8, background: "rgba(255,255,255,0.9)" }}
                      title="Remover link"
                      onClick={() => {
                        setNewEventLinkPreview(null);
                        setNewEventLinkUrl("");
                        setShowLinkInput(false);
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </>
            )}
            <div style={styles.composerSubmitRow}>
              <span style={styles.composerSubmitHint}>
                {newEventType === "aguarda_intermediaria" || newEventType === "aguarda_final" ? "" : "Ctrl+Enter registra direto"}
              </span>
              <button style={{ ...styles.addEventBtn, background: "linear-gradient(120deg, #04241A, #0B5D3F 60%, #12A150)", borderRadius: 20, padding: "10px 24px", fontWeight: 600, boxShadow: "0 3px 8px rgba(18, 161, 80,0.3)" }} onClick={onAddEvent}>
                Registrar
              </button>
            </div>
          </div>
          )
    );
  }

  return (
    <div style={styles.detailWrap}>
      {execSelecionados.length > 0 && (
        <div
          className="no-print"
          style={{
            position: "fixed",
            left: "50%",
            bottom: 18,
            transform: "translateX(-50%)",
            zIndex: 60,
            background: "#0B5D3F",
            color: "#fff",
            borderRadius: 40,
            padding: "10px 12px 10px 20px",
            display: "flex",
            alignItems: "center",
            gap: 12,
            boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
            maxWidth: "94vw",
            flexWrap: "wrap",
            justifyContent: "center",
          }}
        >
          <span style={{ fontWeight: 700, fontSize: 14 }}>
            {execSelecionados.length} andamento{execSelecionados.length > 1 ? "s" : ""} marcado{execSelecionados.length > 1 ? "s" : ""}
          </span>
          <button style={{ ...styles.addEventBtn, background: "#C9993A", color: "#000", borderRadius: 30, fontWeight: 800 }} onClick={onBotarExecutar}>
            ▶️ Botar para executar
          </button>
          <button style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.5)", color: "#fff", borderRadius: 30, padding: "6px 14px", cursor: "pointer" }} onClick={onLimparExec}>
            Limpar
          </button>
        </div>
      )}
      <datalist id="colaboradores-datalist">
        {colaboradores.map((c) => (
          <option key={c.id} value={c.name} />
        ))}
      </datalist>
      <div className="no-print" style={styles.backBtnStickyBar}>
        <button style={styles.backBtnInBox} onClick={onBack}>
          <ChevronLeft size={15} /> Voltar
        </button>
      </div>

      <div style={{ ...styles.detailHeader, background: processTypeInfo(processo).gradiente, boxShadow: `0 4px 14px ${processTypeInfo(processo).sombra}` }}>
        <div className="capa-topo" style={styles.detailHeaderTop}>
          <div style={styles.detailHeaderLeftGroup}>
            <div
              style={{
                ...styles.stamp("#fff"),
                whiteSpace: "nowrap",
                background: processTypeInfo(processo).selo,
                border: "1.5px solid rgba(255,255,255,0.6)",
                borderRadius: 8,
                padding: "7px 13px",
                fontWeight: 600,
              }}
            >
              {processNumberLabel(processo)}
            </div>
            <span
              style={{
                background: "#fff",
                color: processTypeInfo(processo).cor,
                fontFamily: "'Inter', sans-serif",
                fontSize: 11.5,
                fontWeight: 800,
                letterSpacing: 1,
                borderRadius: 20,
                padding: "4px 12px",
              }}
            >
              {processTypeInfo(processo).label}
            </span>
          </div>
          <div className="no-print capa-acoes" style={styles.detailHeaderActions}>
            {processo.driveFolderUrl && (
              <a href={processo.driveFolderUrl} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>
                📁 Pasta no Drive
              </a>
            )}
            {processo.archived ? (
              <button style={styles.secondaryBtn} onClick={() => onSetArchived(false)}>
                <ArchiveRestore size={14} /> Desarquivar
              </button>
            ) : (
              hasFinalDecision && (
                <button style={styles.secondaryBtn} onClick={() => onSetArchived(true)}>
                  <Archive size={14} /> Enviar para o arquivo
                </button>
              )
            )}
            {(processo.archived || processo.status === "concluido") && (
              <>
                <ExportLink processo={processo} statuses={statuses} setores={setores} />
                <PdfExportLink processo={processo} statuses={statuses} setores={setores} assuntos={assuntos} colaboradores={colaboradores} />
              </>
            )}
            {confirmDeleteProcess ? (
              <span style={styles.confirmDeleteGroup}>
                <button style={styles.confirmDeleteYes} onClick={onDelete}>
                  Mover para a lixeira
                </button>
                <button style={styles.confirmDeleteNo} onClick={() => setConfirmDeleteProcess(false)}>
                  Cancelar
                </button>
              </span>
            ) : (
              <button style={styles.deleteBtn} onClick={() => setConfirmDeleteProcess(true)} title="Excluir processo (vai para a lixeira)">
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>
        <textarea
          ref={titleRef}
          style={{ ...styles.titleInput, color: "#fff", margin: "12px 0 6px" }}
          value={processo.title}
          onChange={(e) => onUpdate({ title: e.target.value })}
          rows={1}
          readOnly={processo.archived}
          onInput={(e) => {
            e.target.style.height = "auto";
            e.target.style.height = e.target.scrollHeight + "px";
          }}
        />
        <div style={{ ...styles.detailSub, color: "rgba(255,255,255,0.85)" }}>
          <span>Aberto em {fmtDateTime(processo.createdAt)}</span>
          <span style={styles.elapsedGroup}>
            <Timer size={11} /> há {elapsed}
          </span>
          {checklistPercent(processo) !== null && (
            <span style={styles.checklistPercentBadge(checklistPercent(processo))}>{checklistPercent(processo)}% do checklist</span>
          )}
        </div>
        <div style={{ marginTop: 14 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
            <span style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: "rgba(255,255,255,0.75)" }}>Resumo</span>
            {processo.archived ? (
              <span style={{ fontSize: 11.5, color: "rgba(255,255,255,0.85)" }}>
                <Archive size={11} /> Arquivado — desarquive para editar
              </span>
            ) : !editMode ? (
              <button className="no-print" style={{ background: "rgba(255,255,255,0.18)", color: "#fff", border: "1px solid rgba(255,255,255,0.4)", borderRadius: 20, padding: "4px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5, fontFamily: "inherit" }} onClick={() => setEditMode(true)}>
                <Settings2 size={12} /> Editar
              </button>
            ) : null}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(150px, 100%), 1fr))", gap: 8 }}>
            {(() => {
              const meta = statusMeta(processo.status, statuses);
              const itens = [
                { k: "Status", v: <span style={{ display: "inline-block", background: meta.color, color: contrastTextColor(meta.color), borderRadius: 20, padding: "3px 12px", fontSize: 13, fontWeight: 700 }}>{meta.label}</span> },
                { k: "Prioridade", v: PRIORITIES.find((pr) => pr.id === processo.priority)?.label || "—" },
                processo.responsible ? { k: "Responsável", v: processo.responsible } : null,
                processo.dueDate ? { k: "Prazo", v: fmtDate(processo.dueDate) } : null,
                processo.assuntoId && assuntos.find((x) => x.id === processo.assuntoId) ? { k: "Assunto", v: assuntos.find((x) => x.id === processo.assuntoId).name } : null,
              ].filter(Boolean);
              return itens.map((it) => (
                <div key={it.k} style={{ background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.18)", borderRadius: 12, padding: "8px 12px", minWidth: 0 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: 0.8, textTransform: "uppercase", color: "rgba(255,255,255,0.7)", marginBottom: 3 }}>{it.k}</div>
                  <div style={{ fontSize: 14.5, fontWeight: 700, color: "#fff", overflowWrap: "anywhere" }}>{it.v}</div>
                </div>
              ));
            })()}
          </div>
        </div>
        {checklistPercent(processo) !== null && (
          <div style={{ marginTop: 14, maxWidth: 320 }}>
            <div style={{ height: 6, background: "rgba(255,255,255,0.18)", borderRadius: 3 }}>
              <div style={{ height: 6, width: `${checklistPercent(processo)}%`, background: "#F3D58A", borderRadius: 3 }} />
            </div>
          </div>
        )}
        {processo.contaVinculadaLivroCaixa && (
          <div style={styles.detailSub}>
            <span>
              💰 Saldo vinculado (Livro Caixa) — {processo.contaVinculadaLivroCaixa.nome}:{" "}
              {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(processo.contaVinculadaLivroCaixa.saldo || 0)}
              {" "}
              <span style={{ opacity: 0.6 }}>(atualizado em {fmtDateTime(processo.contaVinculadaLivroCaixa.atualizadoEm)})</span>
            </span>
          </div>
        )}
        {processo.origemCI && onAbrirOportunidade && (
          <button className="no-print" style={styles.parentTag} onClick={onAbrirOportunidade}>
            <Link2 size={11} /> Veio de uma oportunidade da Central de Inteligência — abrir a oportunidade
          </button>
        )}
        {parentProcess && (
          <button className="no-print" style={styles.parentTag} onClick={() => onSelectProcess(parentProcess.id)}>
            <Link2 size={11} /> Subprocesso de {parentProcess.number} — {parentProcess.title}
          </button>
        )}
        {processo.archived && (
          <div style={{ ...styles.archivedBanner, background: "rgba(255,255,255,0.95)", borderRadius: 10, padding: "8px 12px", marginTop: 12 }}>
            <Archive size={12} /> Este processo está arquivado.
          </div>
        )}
        {!processo.archived && processo.status === "concluido" && processo.concludedAt && (
          <div style={{ ...styles.concludedBanner, background: "rgba(255,255,255,0.95)", borderRadius: 10, padding: "8px 12px", marginTop: 12 }}>
            <CheckCircle2 size={12} color={SUCCESS_GREEN} /> Concluído — será arquivado automaticamente em{" "}
            {Math.max(0, ARCHIVE_GRACE_DAYS - Math.floor((Date.now() - new Date(processo.concludedAt).getTime()) / (24 * 60 * 60 * 1000)))} dia(s), se
            ninguém arquivar antes.
          </div>
        )}
      </div>

      {editMode ? (
        <>
          <div className="no-print" style={styles.editModeBar}>
            <button style={styles.secondaryBtn} onClick={() => setEditMode(false)}>
              <X size={13} /> Fechar edição
            </button>
          </div>

          <div style={styles.fieldsGrid}>
            <Field label="Status">
              <select style={styles.select} value={processo.status} onChange={(e) => onChangeStatus(e.target.value)}>
                {availableStatusesFor(processo, statuses).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
            {processo.classification !== "pessoal" && (
              <Field label="Setor atual">
                <select style={styles.select} value={processo.sectorId || NONE_SECTOR} onChange={(e) => onTransferSector(e.target.value === NONE_SECTOR ? null : e.target.value)}>
                  <option value={NONE_SECTOR}>Sem setor</option>
                  {setores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {processo.classification !== "pessoal" && (
              <Field label="Prioridade">
                <select style={styles.select} value={processo.priority} onChange={(e) => onUpdate({ priority: e.target.value })}>
                  {PRIORITIES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {processo.classification !== "pessoal" && (
              <Field label="Responsável">
                <input
                  style={styles.input}
                  value={processo.responsible || ""}
                  onChange={(e) => onUpdate({ responsible: e.target.value })}
                  placeholder="Quem conduz este processo"
                  list="colaboradores-datalist"
                />
              </Field>
            )}
            {processo.classification !== "pessoal" && (
              <Field label="Prazo">
                <input type="date" style={styles.input} value={processo.dueDate || ""} onChange={(e) => onChangeDueDate(e.target.value)} />
              </Field>
            )}
            {false && <Field label="Categoria (classificação)">
              <select style={styles.select} value={processo.classification || "simples"} onChange={(e) => onChangeClassification(e.target.value)}>
                <option value="simples">Simples</option>
                <option value="especial">Especial (número em vermelho)</option>
                <option value="pessoal">Pessoal (número em verde — não tramita entre setores)</option>
              </select>
              {processo.classification !== "pessoal" && processo.sectorId !== ADMINISTRATIVO_SECTOR_ID && (
                <div style={styles.attachHint}>Simples ↔ Especial só pode ser alterado no setor Administrativo. Virar Pessoal funciona de qualquer setor.</div>
              )}
            </Field>}
            {processo.classification === "pessoal" && currentUser && currentUser.role === "admin" && (
              <Field label="Visibilidade">
                <label style={styles.markConcludedLabel}>
                  <input type="checkbox" checked={!!processo.soAdmin} onChange={(e) => onUpdate({ soAdmin: e.target.checked })} />
                  Visível só pra mim (administrador) — invisível pra qualquer outro usuário
                </label>
              </Field>
            )}
            {processo.classification !== "pessoal" && (
              <Field label="Assunto">
                <select style={styles.select} value={processo.assuntoId || ""} onChange={(e) => onSetAssunto(e.target.value || null)}>
                  <option value="">Sem assunto</option>
                  {assuntos.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>

          {processo.classification !== "pessoal" && (
            <Field label="Subprocesso de">
              <select
                className="no-print"
                style={styles.select}
                value={processo.parentId || NONE_PARENT}
                onChange={(e) => onSetParent(e.target.value === NONE_PARENT ? null : e.target.value)}
              >
                <option value={NONE_PARENT}>Processo independente</option>
                {linkableProcessos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {processNumberLabel(p)} — {p.title}
                  </option>
                ))}
              </select>
            </Field>
          )}

          {processo.classification !== "pessoal" && onSetDependeDe && (
            <Field label="Depende de (bloqueado por)">
              <select
                className="no-print"
                style={styles.select}
                value={processo.dependeDeProcessoId || NONE_DEPENDENCIA}
                onChange={(e) => onSetDependeDe(e.target.value === NONE_DEPENDENCIA ? null : e.target.value)}
              >
                <option value={NONE_DEPENDENCIA}>Nenhuma dependência</option>
                {linkableProcessos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {processNumberLabel(p)} — {p.title}
                  </option>
                ))}
              </select>
              {processo.dependeDeProcessoId &&
                (() => {
                  const bloqueador = processos.find((p) => p.id === processo.dependeDeProcessoId);
                  if (!bloqueador) return null;
                  const aindaBloqueado = bloqueador.status !== "concluido" && bloqueador.status !== "cancelado";
                  return (
                    <div style={{ fontSize: 12, color: aindaBloqueado ? WARNING_ORANGE : SUCCESS_GREEN, marginTop: 4 }}>
                      {aindaBloqueado
                        ? `Ainda bloqueado — "${bloqueador.title}" (${processNumberLabel(bloqueador)}) não está concluído.`
                        : `Dependência já resolvida — "${bloqueador.title}" está ${
                            bloqueador.status === "concluido" ? "concluído" : "cancelado"
                          }.`}
                    </div>
                  );
                })()}
            </Field>
          )}

          {processo.classification !== "pessoal" && (
            <Field label="Responsáveis para notificação por e-mail">
              <div className="no-print" style={styles.emailChecklist}>
                {colaboradores.length === 0 && <div style={styles.emptySmall}>Cadastre colaboradores (com e-mail) na barra lateral para poder notificá-los.</div>}
                {colaboradores.map((c) => {
                  const checked = (processo.responsavelIds || []).includes(c.id);
                  return (
                    <label key={c.id} style={styles.emailCheckboxLabel}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const ids = new Set(processo.responsavelIds || []);
                          if (e.target.checked) ids.add(c.id);
                          else ids.delete(c.id);
                          onUpdate({ responsavelIds: Array.from(ids) });
                        }}
                      />
                      {c.name} {c.email ? <span style={styles.emailHint}>({c.email})</span> : <span style={styles.emailHintMissing}>(sem e-mail cadastrado)</span>}
                    </label>
                  );
                })}
              </div>
            </Field>
          )}

          <Field label="Descrição">
            <div className="no-print">
              <RichFormatToolbar editorRef={descriptionRef} onChangeHtml={(html) => onUpdate({ description: html })} colaboradores={colaboradores} />
            </div>
            <RichEditor
              key={processo.id}
              editorRef={descriptionRef}
              initialValue={processo.description}
              onChangeHtml={(html) => onUpdate({ description: html })}
              placeholder="Descreva o que este processo trata."
              style={styles.richEditorBox}
            />
          </Field>
        </>
      ) : (
        processo.description ? (
        <div style={styles.summaryBox}>
          {processo.description && (
            <div style={styles.summaryDescriptionWrap}>
              <div style={styles.fieldLabel}>Descrição</div>
              <div style={styles.summaryDescription}>{renderDescription(processo.description, colaboradores)}</div>
            </div>
          )}
        </div>
        ) : null
      )}

      {!processo.archived &&
        (processo.checklistEnabled ? (
          <ChecklistSection
            checklistName={processo.checklistName}
            checklist={processo.checklist || []}
            onAdd={onAddChecklistItem}
            onToggle={onToggleChecklistItem}
            onSetDeadline={onSetChecklistDeadline}
            onDelete={onDeleteChecklistItem}
            onRename={onRenameChecklist}
            onRemovePhoto={onRemoveChecklistPhoto}
            disabled={!!processo.pausedAt}
          />
        ) : (
          <button className="no-print" style={styles.enableChecklistBtn} onClick={onEnableChecklist}>
            <Zap size={14} /> Adicionar checklist a este processo
          </button>
        ))}

      {(processo.sectorId === ADMINISTRATIVO_SECTOR_ID || processo.classification === "pessoal") && !processo.archived && (
        <div className="no-print" style={styles.deadlinesPanel}>
          <div style={styles.deadlinesPanelHeader}>
            <Gavel size={13} />
            <span style={styles.timelineTitle}>Decisões do processo</span>
          </div>
          {(() => {
            const decisoes = processo.events.filter((e) => e.kind === "decisao");
            if (decisoes.length === 0) return <div style={styles.emptySmall}>Nenhuma decisão dada neste processo ainda.</div>;
            return decisoes.map((e) => {
              const encs = e.encaminhamentos || [];
              const temEncaminhamentos = e.decisionType !== "final" && encs.length > 0;
              const cumpridoPercent = temEncaminhamentos
                ? Math.round((encs.filter((it) => encaminhamentoEstaConcluido(it, processo.events)).length / encs.length) * 100)
                : null;
              return (
                <div key={e.seq} style={{ ...styles.anularRow, opacity: e.anulada ? 0.5 : 1, flexWrap: "wrap" }}>
                  <span style={styles.taskRowNumber}>{plainNumber(e.seq)}</span>
                  <span style={styles.panelRowTitle}>
                    {e.decisionType === "final" ? "Decisão final" : "Decisão intermediária"}
                    {e.anulada ? " (anulada)" : ""}
                  </span>
                  {!e.anulada && temEncaminhamentos && (
                    <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
                      <div style={{ width: 70, height: 6, background: BORDER, borderRadius: 3, overflow: "hidden" }}>
                        <div
                          style={{
                            width: `${cumpridoPercent}%`,
                            height: "100%",
                            background: cumpridoPercent === 100 ? SUCCESS_GREEN : cumpridoPercent > 0 ? WARNING_ORANGE : MUTED,
                          }}
                        />
                      </div>
                      {cumpridoPercent}% cumprida ({encs.filter((it) => encaminhamentoEstaConcluido(it, processo.events)).length}/{encs.length} encaminhamentos)
                    </span>
                  )}
                  {!e.anulada && !temEncaminhamentos && e.decisionType === "final" && (
                    <select
                      style={{ ...styles.select, maxWidth: 160, fontSize: 12 }}
                      value={e.cumprimentoPercent != null ? e.cumprimentoPercent : ""}
                      onChange={(ev) => onUpdateEventFields(e.seq, { cumprimentoPercent: ev.target.value === "" ? null : Number(ev.target.value) })}
                    >
                      <option value="">Cumprimento: não avaliado</option>
                      <option value="0">Cumprimento: 0%</option>
                      <option value="25">Cumprimento: 25%</option>
                      <option value="50">Cumprimento: 50%</option>
                      <option value="75">Cumprimento: 75%</option>
                      <option value="100">Cumprimento: 100% (cumprida)</option>
                    </select>
                  )}
                  {!e.anulada &&
                    (confirmAnularSeq === e.seq ? (
                      <>
                        <span style={styles.deadlineTagOverdue}>Confirma?</span>
                        <button
                          style={styles.anularBtn}
                          onClick={() => {
                            onAnularDecisao(e.seq);
                            setConfirmAnularSeq(null);
                          }}
                        >
                          Sim, anular
                        </button>
                        <button style={styles.secondaryBtn} onClick={() => setConfirmAnularSeq(null)}>
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <button style={styles.anularBtn} onClick={() => setConfirmAnularSeq(e.seq)}>
                        Anular
                      </button>
                    ))}
                </div>
              );
            });
          })()}
        </div>
      )}

      {subProcessos.length > 0 && (
        <div style={styles.subProcessSection}>
          <div style={styles.fieldLabel}>Subprocessos vinculados</div>
          {subProcessos.map((p) => (
            <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button style={{ ...styles.subProcessRow, flex: 1 }} onClick={() => onSelectProcess(p.id)}>
                <span style={styles.taskRowNumber}>{processNumberLabel(p)}</span> {p.title}
                {p.archived && <span style={{ ...styles.attachHint, marginLeft: 6 }}>(arquivado)</span>}
              </button>
              <button
                className="no-print"
                style={styles.iconBtn}
                title="Desvincular este subprocesso"
                onClick={() => {
                  if (window.confirm(`Desvincular "${p.title}" da lista de subprocessos? Ele continua existindo normalmente, só deixa de aparecer aqui.`)) {
                    onUnlinkSubprocess(p.id);
                  }
                }}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {processo.origemOcorrencia ? (
        <div style={{ margin: "0 0 18px", fontSize: 12.5, color: "#075985", background: "#e0f2fe", border: "1px solid #7dd3fc", borderRadius: 8, padding: "8px 12px" }}>
          📁 Este processo nasceu da ocorrência financeira <b>{processo.origemOcorrencia.codigo}</b> (Livro Caixa).
        </div>
      ) : null}

      <div style={styles.timelineSection}>
        <div style={styles.timelineHeader}>
          <NavIcone cor="#0A6B45"><FileText size={15} color="#fff" /></NavIcone>
          <span style={styles.timelineTitle}>Andamentos</span>
          <span style={styles.timelineCount}>{processo.events.length} registrados</span>
        </div>

        {(() => {
          const { numberBySeq } = buildDisplayOrder(processo.events);
          const deadlineEvents = processo.events
            .filter((e) => e.kind === "evento" && e.deadline)
            .map((e) => {
              const lateEvent = processo.events.find((x) => x.kind === "vencimento" && x.replyTo === e.seq && x.cumprido === "atraso");
              return { e, info: deadlineInfo(e.deadline, now), lateEvent };
            })
            .sort((a, b) => new Date(a.e.deadline) - new Date(b.e.deadline));
          if (deadlineEvents.length === 0) return null;
          return (
            <div className="no-print" style={styles.deadlinesPanel}>
              <div style={styles.deadlinesPanelHeader}>
                <Clock size={13} color={ACCENT2} />
                <span style={styles.timelineTitle}>Prazos deste processo</span>
                <span style={styles.timelineCount}>{deadlineEvents.length}</span>
              </div>
              {deadlineEvents.map(({ e, info, lateEvent }) => (
                <React.Fragment key={e.seq}>
                  <button style={styles.deadlinesPanelRowBtn} onClick={() => scrollToEvent(e.seq)}>
                    <span style={styles.taskRowNumber}>
                      {processNumberLabel(processo)} · {numberBySeq[e.seq] || plainNumber(e.seq)}
                    </span>
                    <span style={styles.panelRowTitle}>{htmlToPlainText(e.description) || "(sem descrição)"}</span>
                    {lateEvent ? (
                      <span style={styles.deadlineTagWarning}>
                        Cumprido em atraso — {formatDuration(new Date(lateEvent.date).getTime() - new Date(e.deadline).getTime())}
                      </span>
                    ) : e.status === "realizado" ? (
                      <span style={styles.deadlineTagOk}>Cumprido no prazo</span>
                    ) : (
                      <span style={info.overdue ? styles.deadlineTagOverdue : info.urgent ? styles.deadlineTagUrgent : styles.deadlineTag}>
                        {fmtDateTime(e.deadline)} — {info.label}
                      </span>
                    )}
                  </button>
                  {/* Item 13 — só oferece registrar a causa quando o andamento está
                      realmente atrasado e ainda aberto (não cumprido, nem no prazo
                      nem em atraso-já-resolvido). */}
                  {info.overdue && e.status !== "realizado" && !lateEvent && onRegistrarCausaAtraso && (
                    <CausaAtrasoInline e={e} onSave={(causaId, outro) => onRegistrarCausaAtraso(e.seq, causaId, outro)} />
                  )}
                </React.Fragment>
              ))}
            </div>
          );
        })()}

        {(() => {
          const frozenEvents = processo.pausedAt ? [] : processo.events.filter((e) => e.kind === "evento" && e.deadlineFrozen);
          if (frozenEvents.length === 0) return null;
          return (
            <div className="no-print" style={styles.frozenPanel}>
              <div style={styles.deadlinesPanelHeader}>
                <Clock size={13} color="#92620A" />
                <span style={styles.timelineTitle}>Prazos para atualizar</span>
                <span style={styles.timelineCount}>{frozenEvents.length}</span>
              </div>
              <div style={styles.attachHint}>
                Estes andamentos tiveram o prazo congelado quando o processo foi parado. Defina o novo prazo de cada um pra retomar a
                contagem.
              </div>
              {frozenEvents.map((e) => (
                <div key={e.seq} style={styles.encaminhamentoRow}>
                  <span style={styles.taskRowNumber}>{plainNumber(e.seq)}</span>
                  <span style={styles.panelRowTitle}>{htmlToPlainText(e.description) || "(sem descrição)"}</span>
                  {updatingDeadlineSeq === e.seq ? (
                    <input
                      type="datetime-local"
                      autoFocus
                      style={styles.deadlineInput}
                      defaultValue=""
                      onBlur={(ev) => {
                        if (ev.target.value) {
                          onUpdateFrozenDeadline(e.seq, new Date(ev.target.value).toISOString());
                        }
                        setUpdatingDeadlineSeq(null);
                      }}
                    />
                  ) : (
                    <button style={styles.checklistDeadlineBtn} onClick={() => setUpdatingDeadlineSeq(e.seq)}>
                      <Clock size={13} /> Definir novo prazo
                    </button>
                  )}
                </div>
              ))}
            </div>
          );
        })()}

        {/* Item 25 — histórico de alterações por campo. Só aparece quando há
            pelo menos uma alteração rastreada (ver CAMPOS_COM_HISTORICO em
            updateProcessAndData). Mostra as 20 mais recentes, mais novas primeiro. */}
        {processo.changeHistory && processo.changeHistory.length > 0 && (() => {
          const CAMPO_LABEL = {
            title: "Título",
            sectorId: "Setor",
            status: "Status",
            dueDate: "Prazo final",
            classification: "Classificação",
            responsavelIds: "Responsáveis",
            responsible: "Responsável",
            assuntoId: "Assunto",
          };
          function formatarValor(campo, valor) {
            if (valor === null || valor === undefined || valor === "") return "—";
            if (campo === "sectorId") return sectorLabel(valor, setores);
            if (campo === "status") return (statuses.find((s) => s.id === valor) || {}).label || valor;
            if (campo === "responsavelIds" && Array.isArray(valor)) {
              return (
                valor
                  .map((id) => (colaboradores.find((c) => c.id === id) || {}).name)
                  .filter(Boolean)
                  .join(", ") || "—"
              );
            }
            if (campo === "dueDate") return fmtDate(valor);
            return String(valor);
          }
          const historicoRecente = [...processo.changeHistory].reverse().slice(0, 20);
          // Limpeza das linhas de título digitado letra por letra (feitas antes da correção): junta as seguidas
          // do mesmo usuário, em cadeia (o "antes" de uma é o "depois" da anterior), numa linha só.
          const historicoLimpo = (() => {
            const out = [];
            processo.changeHistory.forEach((h) => {
              const u = out[out.length - 1];
              if (h.campo === "title" && u && u.campo === "title" && u.userId === h.userId && JSON.stringify(u.valorNovo) === JSON.stringify(h.valorAnterior)) {
                if (JSON.stringify(u.valorAnterior) === JSON.stringify(h.valorNovo)) out.pop();
                else out[out.length - 1] = { ...u, valorNovo: h.valorNovo, timestamp: h.timestamp };
              } else out.push(h);
            });
            return out;
          })();
          const podeLimpar = !processo.archived && historicoLimpo.length < processo.changeHistory.length;
          return (
            <div className="no-print" style={styles.deadlinesPanel}>
              <div style={styles.deadlinesPanelHeader}>
                <History size={13} color={MUTED} />
                <span style={styles.timelineTitle}>Histórico de alterações</span>
                <span style={styles.timelineCount}>{processo.changeHistory.length}</span>
                {podeLimpar && (
                  <button
                    style={{ ...styles.retrySaveBtn, marginLeft: 10 }}
                    onClick={() => {
                      if (window.confirm(`Juntar as linhas repetidas do título? O histórico vai de ${processo.changeHistory.length} para ${historicoLimpo.length} linhas. Nada além dessas linhas é alterado.`)) {
                        onUpdate({ changeHistory: historicoLimpo });
                      }
                    }}
                  >
                    Limpar linhas repetidas do título
                  </button>
                )}
              </div>
              {historicoRecente.map((h, i) => (
                <div key={i} style={{ ...styles.encaminhamentoRow, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12.5 }}>
                    <strong>{CAMPO_LABEL[h.campo] || h.campo}</strong>: {formatarValor(h.campo, h.valorAnterior)} →{" "}
                    {formatarValor(h.campo, h.valorNovo)}
                  </span>
                  <span style={{ fontSize: 11.5, color: MUTED, marginLeft: "auto" }}>
                    {h.userName || "—"} · {fmtDateTime(h.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          );
        })()}

        {/* Fase C, parte 2 — tracker de etapas, só aparece se o processo nasceu
            a partir de um modelo. Processos sem templateId (a maioria) não
            mostram nada aqui, nenhuma mudança de comportamento pra eles. */}
        {processo.templateId && (() => {
          const template = processTemplates.find((t) => t.id === processo.templateId);
          if (!template || !template.etapas.length) return null;
          const idxAtual = template.etapas.findIndex((e) => e.id === processo.etapaAtualId);
          const ultimaEtapa = idxAtual === template.etapas.length - 1;
          return (
            <div className="no-print" style={styles.deadlinesPanel}>
              <div style={styles.deadlinesPanelHeader}>
                <CheckCircle2 size={13} color={ACCENT} />
                <span style={styles.timelineTitle}>Modelo: {template.nome}</span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: "4px 10px 8px" }}>
                {template.etapas.map((e, i) => {
                  const concluida = idxAtual > i || (idxAtual === -1 && false);
                  const atual = i === idxAtual;
                  return (
                    <span
                      key={e.id}
                      style={{
                        fontSize: 12.5,
                        padding: "3px 9px",
                        borderRadius: 999,
                        fontWeight: atual ? 700 : 500,
                        background: atual ? ACCENT : concluida ? "rgba(29,122,70,0.12)" : "rgba(0,0,0,0.05)",
                        color: atual ? "#fff" : concluida ? SUCCESS_GREEN : MUTED,
                        border: e.obrigatoria ? "none" : `1px dashed ${BORDER}`,
                      }}
                      title={e.obrigatoria ? "Etapa obrigatória" : "Etapa opcional"}
                    >
                      {i + 1}. {e.nome}
                    </span>
                  );
                })}
              </div>
              {!processo.archived && (
                <div style={{ display: "flex", gap: 8, padding: "0 10px 10px" }}>
                  <button style={styles.filterChip} onClick={onDevolverEtapa} disabled={idxAtual <= 0}>
                    <ArrowLeft size={13} style={{ verticalAlign: "middle", marginRight: 3 }} />
                    Devolver etapa
                  </button>
                  {!ultimaEtapa && (
                    <button style={styles.filterChip} onClick={onAvancarEtapa}>
                      <ArrowRight size={13} style={{ verticalAlign: "middle", marginRight: 3 }} />
                      Avançar etapa
                    </button>
                  )}
                  {ultimaEtapa && <span style={{ fontSize: 12.5, color: MUTED, alignSelf: "center" }}>Última etapa — pode concluir o processo.</span>}
                </div>
              )}
            </div>
          );
        })()}


        {processo.aguardaDecisao && (() => {
          const pendingAguarda = [...processo.events].reverse().find((e) => e.kind === "aguarda_decisao" && !e.resolvedBySeq);
          if (!pendingAguarda) return null;
          return (
            <div className="no-print" style={{ ...styles.deadlinesPanel, borderLeft: "4px solid #C9993A" }}>
              <div style={styles.deadlinesPanelHeader}>
                <Clock size={13} color={WARNING_ORANGE} />
                <span style={styles.timelineTitle}>
                  Aguardando decisão {processo.aguardaDecisao === "final" ? "final" : "intermediária"}
                </span>
              </div>
              <button style={styles.deadlinesPanelRowBtn} onClick={() => scrollToEvent(pendingAguarda.seq)}>
                <span style={styles.taskRowNumber}>{plainNumber(pendingAguarda.seq)}</span>
                <span style={styles.panelRowTitle}>{pendingAguarda.decisaoMotivo || htmlToPlainText(pendingAguarda.description) || "(sem descrição)"}</span>
              </button>
            </div>
          );
        })()}

        {(() => {
          const remessasRecebidasPendentes = processo.events.filter((e) => e.remetidoDeProcessoId && !e.respondidoDevolvidoSeq);
          if (remessasRecebidasPendentes.length === 0) return null;
          return (
            <div className="no-print" style={styles.deadlinesPanel}>
              <div style={styles.deadlinesPanelHeader}>
                <ArrowLeft size={13} color={WARNING_ORANGE} />
                <span style={styles.timelineTitle}>
                  Remetido{remessasRecebidasPendentes.length > 1 ? "s" : ""} de outro processo — aguardando conclusão
                </span>
              </div>
              {remessasRecebidasPendentes.map((e) => {
                const procOrigem = processos.find((p) => p.id === e.remetidoDeProcessoId);
                return (
                  <button key={e.seq} style={styles.deadlinesPanelRowBtn} onClick={() => scrollToEvent(e.seq)}>
                    <span style={styles.taskRowNumber}>{plainNumber(e.seq)}</span>
                    <span style={styles.panelRowTitle}>
                      {htmlToPlainText(e.description) || "(sem descrição)"}
                      {procOrigem ? ` — origem: ${processNumberLabel(procOrigem)}` : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })()}

        {(() => {
          const eventosOrcamento = processo.events.filter(
            (e) => e.kind === "orcamento" && (e.orcamentoType === "pedido_lista" || e.orcamentoType === "pesquisa_resposta")
          );
          if (eventosOrcamento.length === 0) return null;
          return (
            <div className="no-print" style={styles.deadlinesPanel}>
              <div style={styles.deadlinesPanelHeader}>
                <DollarSign size={13} />
                <span style={styles.timelineTitle}>Orçamentos e Compras</span>
                <span style={styles.timelineCount}>{eventosOrcamento.length}</span>
              </div>
              {eventosOrcamento.map((e) => {
                const orcInfoCard = (orcamentosLivroCaixa || []).find((o) => o.id === e.orcamentoDocId);
                const statusCard = orcInfoCard ? orcInfoCard.status : "pendente";
                const etapaLabel = e.orcamentoType === "pesquisa_resposta" ? "Pesquisas de preço" : "Pedido de orçamento";
                const statusLabel =
                  statusCard === "aprovado" ? "Aprovado" : statusCard === "recusado" ? "Recusado" : "Aguardando no Livro Caixa";
                const proximoPasso =
                  e.orcamentoType === "pedido_lista" && statusCard === "aprovado" && !e.pesquisasEnviadas
                    ? " — adicione pesquisas de preço"
                    : e.orcamentoType === "pesquisa_resposta" && statusCard === "aprovado" && !e.compraRegistradaSeq
                    ? " — registre a compra"
                    : e.compraRegistradaSeq
                    ? " — compra já registrada"
                    : "";
                return (
                  <button key={e.seq} style={styles.deadlinesPanelRowBtn} onClick={() => scrollToEvent(e.seq)}>
                    <span style={styles.taskRowNumber}>
                      {orcInfoCard && orcInfoCard.numero ? `nº ${orcInfoCard.numero}` : plainNumber(e.seq)}
                    </span>
                    <span style={styles.panelRowTitle}>
                      {etapaLabel} — {statusLabel}
                      {proximoPasso}
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })()}

        {(() => {
          const { numberBySeq: numberBySeq2 } = buildDisplayOrder(processo.events);
          const eventosComStatus = processo.events.filter((e) => e.kind === "evento" && e.status && e.status !== "realizado");
          const statusPresentes = EVENT_STATUSES.filter((s) => eventosComStatus.some((e) => e.status === s.id));
          if (statusPresentes.length === 0) return null;
          return statusPresentes.map((statusDef) => {
            const eventosDoStatus = eventosComStatus.filter((e) => e.status === statusDef.id);
            return (
              <div key={statusDef.id} className="no-print" style={styles.deadlinesPanel}>
                <div style={styles.deadlinesPanelHeader}>
                  <span style={{ ...styles.dot, background: statusDef.dot }} />
                  <span style={styles.timelineTitle}>{statusDef.label}</span>
                  <span style={styles.timelineCount}>{eventosDoStatus.length}</span>
                </div>
                {eventosDoStatus.map((e) => (
                  <button key={e.seq} style={styles.deadlinesPanelRowBtn} onClick={() => scrollToEvent(e.seq)}>
                    <span style={styles.taskRowNumber}>
                      {processNumberLabel(processo)} · {numberBySeq2[e.seq] || plainNumber(e.seq)}
                    </span>
                    <span style={styles.panelRowTitle}>
                      {statusDef.id === "em_acompanhamento" && e.acompanhamentoNota
                        ? e.acompanhamentoNota
                        : htmlToPlainText(e.description) || "(sem descrição)"}
                    </span>
                  </button>
                ))}
              </div>
            );
          });
        })()}

        {!replyingTo && !hasEventoUrgente && renderComposer()}
        {!replyingTo && hasEventoUrgente && (
          <div style={{ ...styles.pauseCheckboxLabel, marginBottom: 12 }}>
            🔥 Esse processo tem um andamento marcado como <strong>FAZER URGENTE</strong>. Responda ele primeiro (botão "Responder" no
            andamento nº {plainNumber(eventoUrgente.seq)}, mais abaixo) — os outros ficam disponíveis de novo assim que esse for
            resolvido.
          </div>
        )}

        <div style={styles.timeline}>
          {processo.events.length === 0 && <div style={styles.emptySmall}>Nenhum andamento registrado. Adicione o primeiro acima.</div>}
          {(() => {
            const { order, numberBySeq } = buildDisplayOrder(processo.events, collapsedThreads, highlightEventSeq || localScrollTargetSeq);
            const totalRoots = order.filter((o) => o.depth === 0).length;
            let rootsSeen = 0;
            let cutIndex = order.length;
            for (let i = 0; i < order.length; i++) {
              if (order[i].depth === 0) {
                rootsSeen++;
                if (rootsSeen > visibleRootCount) {
                  cutIndex = i;
                  break;
                }
              }
            }
            const visibleOrder = order.slice(0, cutIndex);
            const hasMore = totalRoots > visibleRootCount;
            return (
              <>
                {visibleOrder.map(({ event: ev, number, depth, descendantCount, isCollapsed }, idx) => {
            const isTransfer = ev.kind === "transferencia";
            const isVencimento = ev.kind === "vencimento";
            const isDecision = ev.kind === "decisao";
            const isDecisionFinal = isDecision && ev.decisionType === "final";
            const isOrcamento = ev.kind === "orcamento";
            const isAguardaDecisao = ev.kind === "aguarda_decisao";
            const isAutoLog = ev.kind === "evento" && ev.auto === true;
            const isSystem = isTransfer || isVencimento || isAutoLog;
            const isEvento = ev.kind === "evento" && !isAutoLog;
            const hasStatus = isEvento && !!ev.status;
            const parent = ev.replyTo ? processo.events.find((e) => e.seq === ev.replyTo) : null;
            const evMeta = ev.status ? eventStatusMeta(ev.status) : null;
            const dInfo = !isSystem && ev.deadline ? deadlineInfo(ev.deadline, now) : null;
            const badgeBg = isTransfer || isAutoLog
              ? MUTED
              : isVencimento
              ? ev.cumprido === true
                ? SUCCESS_GREEN
                : ev.cumprido === "atraso"
                ? WARNING_ORANGE
                : DANGER
              : isDecisionFinal
              ? INK
              : isDecision
              ? "#6D28D9"
              : isAguardaDecisao
              ? INK
              : processo.classification === "especial"
              ? DANGER
              : processo.classification === "pessoal"
              ? SUCCESS_GREEN
              : "#12A150";
            return (
              <div
                key={ev.seq}
                id={`event-${processo.id}-${ev.seq}`}
                ref={(el) => {
                  if (el && (highlightEventSeq === ev.seq || localScrollTargetSeq === ev.seq) && scrolledToSeqRef.current !== ev.seq) {
                    scrolledToSeqRef.current = ev.seq;
                    requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth", block: "center" }));
                  }
                }}
                style={{
                  ...styles.timelineItem,
                  padding: "12px 0",
                  borderTop: "1px solid #EEF0F5",
                  marginLeft: depth * 26,
                  ...(depth > 0 ? { ...styles.timelineItemReplyBg, padding: "10px 12px", background: "#F2F6FF", borderTop: "none", borderLeft: "3px solid #C8F0D8", borderRadius: 10, marginTop: 4 } : {}),
                  ...(highlightedSeq === ev.seq ? styles.timelineItemHighlighted : {}),
                }}
              >
                <div style={styles.timelineMarkerCol}>
                  {!isSystem ? (
                    <div
                      style={{
                        ...styles.timelineBadge,
                        ...styles.timelineBadgeSized(number),
                        background: badgeBg,
                        color: contrastTextColor(badgeBg),
                        cursor: "pointer",
                      }}
                      title="Clique para ver opções deste andamento"
                      onClick={() => setEventOptionsMenuSeq((cur) => (cur === ev.seq ? null : ev.seq))}
                    >
                      {number}
                    </div>
                  ) : (
                    <div style={{ ...styles.timelineBadge, ...styles.timelineBadgeSized(number), background: badgeBg, color: contrastTextColor(badgeBg) }}>{number}</div>
                  )}
                  
                </div>
                <div style={{ ...styles.timelineContent, paddingBottom: 0 }}>
                  <div style={styles.timelineTopRow}>
                    {ev.sectorAtTime && (
                      <span style={styles.timelineSectorTag}>{sectorLabel(ev.sectorAtTime, setores).toUpperCase()}</span>
                    )}
                    <div style={styles.timelineDate}>
                      <Clock size={11} /> {fmtDateTime(ev.date)}
                    </div>
                    {ev.authorName && <span style={styles.timelineDate}>· {ev.authorName}</span>}
                    {ev.ocorrenciaCodigo && (
                      <span title="Andamento de uma ocorrência financeira" style={{ background: "#fef3c7", color: "#92400e", borderRadius: 999, padding: "1px 8px", fontSize: 11, fontWeight: 700 }}>⚠ {ev.ocorrenciaCodigo}</span>
                    )}
                    {ev.edited && ev.editHistory && ev.editHistory.length > 0 && (
                      <button
                        className="no-print"
                        style={styles.editedTag}
                        onClick={() => setShowEditHistorySeq(showEditHistorySeq === ev.seq ? null : ev.seq)}
                      >
                        (editado · ver histórico)
                      </button>
                    )}
                    {now - new Date(ev.date).getTime() < 48 * 60 * 60 * 1000 && <span style={styles.newTag}>Novo</span>}
                    {hasStatus &&
                      (openStatusSeq === ev.seq ? (
                        <>
                          <span style={styles.eventStatusPillBig(evMeta.dot, evMeta.id === "fazer_urgente" ? "#FDE047" : undefined)}>
                            {evMeta.label}
                          </span>
                          <select
                            style={styles.statusMiniSelect}
                            value={ev.status}
                            onChange={(e) => {
                              if (e.target.value === "execucao_travada") {
                                onRequestPrereqPicker(ev.seq);
                              } else if (e.target.value === "em_acompanhamento") {
                                onRequestAcompanhamentoNota(ev.seq, ev.acompanhamentoNota);
                              } else {
                                onUpdateEventStatus(ev.seq, e.target.value || null);
                              }
                              setOpenStatusSeq(null);
                            }}
                          >
                            <option value="">Sem status (remover)</option>
                            {EVENT_STATUSES.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                          <button className="no-print" style={styles.statusCollapseBtn} onClick={() => setOpenStatusSeq(null)} title="Fechar (sem mudar nada)">
                            <X size={11} />
                          </button>
                        </>
                      ) : (
                        <button
                          style={styles.eventStatusPillBig(evMeta.dot, evMeta.id === "fazer_urgente" ? "#FDE047" : undefined)}
                          onClick={() => setOpenStatusSeq(ev.seq)}
                          title="Clique para alterar o status"
                        >
                          <span style={{ ...styles.dot, background: "#fff", width: 6, height: 6 }} />
                          {evMeta.label}
                        </button>
                      ))}
                    {isEvento &&
                      !hasStatus &&
                      (openStatusSeq === ev.seq ? (
                        <>
                          <select
                            style={styles.statusMiniSelect}
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value === "execucao_travada") {
                                onRequestPrereqPicker(ev.seq);
                                setOpenStatusSeq(null);
                              } else if (e.target.value === "em_acompanhamento") {
                                onRequestAcompanhamentoNota(ev.seq, null);
                                setOpenStatusSeq(null);
                              } else if (e.target.value) {
                                onUpdateEventStatus(ev.seq, e.target.value);
                                setOpenStatusSeq(null);
                              }
                            }}
                          >
                            <option value="" disabled>
                              Escolher status…
                            </option>
                            {EVENT_STATUSES.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                          <button className="no-print" style={styles.statusCollapseBtn} onClick={() => setOpenStatusSeq(null)} title="Fechar">
                            <X size={11} />
                          </button>
                        </>
                      ) : (
                        <button className="no-print" style={styles.addStatusGhostBtn} onClick={() => setOpenStatusSeq(ev.seq)}>
                          + Status
                        </button>
                      ))}
                    {isVencimento && (
                      <AlertCircle size={13} color={ev.cumprido === true ? SUCCESS_GREEN : ev.cumprido === "atraso" ? WARNING_ORANGE : DANGER} />
                    )}
                  </div>

                  {parent && (
                    <div style={styles.replyTag}>
                      <Reply size={11} /> Resposta ao andamento {numberBySeq[parent.seq] || padNumber(parent.seq)}
                    </div>
                  )}

                  {editingEventSeq === ev.seq ? (
                    <div className="no-print" style={styles.eventEditBox}>
                      <RichFormatToolbar
                        editorRef={editEventRef}
                        onChangeHtml={(html) => {
                          setEditDraft(html);
                          saveDraftToStorage(processo.id, `edit-${ev.seq}`, html);
                        }}
                        colaboradores={colaboradores}
                      />
                      <RichEditor
                        key={"edit-" + ev.seq}
                        editorRef={editEventRef}
                        initialValue={editDraft || ev.description}
                        onChangeHtml={(html) => {
                          setEditDraft(html);
                          saveDraftToStorage(processo.id, `edit-${ev.seq}`, html);
                        }}
                        style={styles.richEditorBoxComposer}
                      />
                      <div style={styles.deadlineComposerRow}>
                        <label style={styles.deadlineComposerLabel}>
                          <Clock size={12} /> Prazo
                        </label>
                        <input
                          type="datetime-local"
                          style={styles.deadlineInput}
                          value={editDeadlineDraft}
                          onChange={(e) => setEditDeadlineDraft(e.target.value)}
                        />
                        {editDeadlineDraft && (
                          <button style={styles.pendingAttachmentRemove} onClick={() => setEditDeadlineDraft("")} title="Remover prazo">
                            <X size={13} />
                          </button>
                        )}
                      </div>
                      {colaboradores.length > 0 && (
                        <div style={styles.deadlineComposerRow}>
                          <label style={styles.deadlineComposerLabel}>
                            <Users size={12} /> Demandado a
                          </label>
                          <select style={styles.composerStatusSelect} value={editAssignedToDraft} onChange={(e) => setEditAssignedToDraft(e.target.value)}>
                            <option value="">Ninguém em especial</option>
                            {colaboradores.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      {editAssignedToDraft && (
                        <div style={styles.deadlineComposerRow}>
                          <label style={styles.deadlineComposerLabel}>Isso é um pedido de resposta?</label>
                          <select style={styles.composerStatusSelect} value={editIsPedidoRespostaDraft} onChange={(e) => setEditIsPedidoRespostaDraft(e.target.value)}>
                            <option value="sim">Sim — preciso que essa pessoa responda</option>
                            <option value="nao">Não — só preciso que ela execute (aguarda execução)</option>
                          </select>
                        </div>
                      )}
                      <div style={styles.composerSubmitRow}>
                        <span />
                        <span style={{ display: "flex", gap: 8 }}>
                          <button
                            style={styles.secondaryBtn}
                            onClick={() => {
                              clearDraft(processo.id, `edit-${ev.seq}`);
                              setEditingEventSeq(null);
                            }}
                          >
                            Cancelar
                          </button>
                          <button
                            style={styles.addEventBtn}
                            onClick={() => {
                              const ficouDemandadoAgora = editAssignedToDraft && editAssignedToDraft !== ev.assignedToId;
                              onUpdateEventFields(ev.seq, {
                                description: editDraft,
                                deadline: editDeadlineDraft ? new Date(editDeadlineDraft).toISOString() : null,
                                assignedToId: editAssignedToDraft || null,
                                ...(ficouDemandadoAgora
                                  ? { status: editIsPedidoRespostaDraft === "nao" ? "aguarda" : "aguardando_resposta" }
                                  : {}),
                              });
                              clearDraft(processo.id, `edit-${ev.seq}`);
                              setEditingEventSeq(null);
                            }}
                          >
                            Salvar
                          </button>
                        </span>
                      </div>
                    </div>
                  ) : isDecision ? (
                    <div style={isDecisionFinal ? styles.decisionBoxFinal : styles.decisionBoxIntermediaria}>
                      <div style={isDecisionFinal ? styles.decisionHeaderFinal : styles.decisionHeaderIntermediaria}>
                        <span aria-hidden="true" style={{ ...styles.decisionSymbol, ...(isDecisionFinal ? styles.decisionSymbolFinal : {}) }}>
                          {isDecisionFinal ? "§" : "⚖"}
                        </span>
                        {isDecisionFinal ? "Decisão final" : "Decisão intermediária"}
                        {ev.anulada && <span style={styles.anuladaTag}>ANULADA</span>}
                      </div>
                      <div style={isDecisionFinal ? styles.decisionBodyFinal : styles.decisionBody}>
                      <div style={{ ...(isDecisionFinal ? styles.decisionTextFinal : styles.decisionTextIntermediaria), ...(ev.anulada ? styles.textAnulado : {}) }}>
                        {renderDescription(ev.description, colaboradores)}
                      </div>
                      {ev.encaminhamentos && ev.encaminhamentos.length > 0 && (
                        <div style={styles.encaminhamentosList}>
                          {ev.encaminhamentos.map((it) => {
                            const itInfo = it.deadline ? deadlineInfo(it.deadline, now) : null;
                            const concluido = encaminhamentoEstaConcluido(it, processo.events);
                            const emAndamento = !concluido && !!it.respondidoEmSeq;
                            return (
                              <div key={it.id} style={{ ...styles.encaminhamentoRow, flexWrap: "wrap", gap: 10 }}>
                                <span style={{ ...styles.encNum, ...(concluido ? styles.encNumDone : {}) }}>{concluido ? "✓" : it.seq}</span>
                                <div style={{ ...styles.encaminhamentoTextCol, flex: "1 1 200px" }}>
                                  <span style={concluido ? styles.encaminhamentoTextDone : styles.checklistText}>
                                    {emAndamento && <Clock size={13} color={WARNING_ORANGE} style={{ verticalAlign: "middle", marginRight: 4 }} />}
                                    {it.text}
                                  </span>
                                  {it.deadline && !concluido && (
                                    <span style={itInfo.overdue ? styles.deadlineTagOverdue : itInfo.urgent ? styles.deadlineTagUrgent : styles.deadlineTag}>
                                      Prazo: {fmtDateTime(it.deadline)} — {itInfo.label}
                                    </span>
                                  )}
                                  {emAndamento && (
                                    <span style={{ ...styles.deadlineTag, color: WARNING_ORANGE }}>
                                      Em andamento — respondido no andamento nº {plainNumber(it.respondidoEmSeq)}, aguardando ser marcado como Realizado
                                    </span>
                                  )}
                                  {concluido && it.respondidoEmSeq && (
                                    <span style={styles.deadlineTag}>Respondido no andamento nº {plainNumber(it.respondidoEmSeq)}</span>
                                  )}
                                </div>
                                {!concluido && !ev.anulada && (
                                  <>
                                    <button
                                      className="no-print"
                                      style={{ ...styles.checklistDeadlineBtn, ...styles.encBtn }}
                                      onClick={() => {
                                        setPendingEncItem({ decisionSeq: ev.seq, itemId: it.id, itemSeq: it.seq });
                                        handleReply(ev.seq);
                                      }}
                                    >
                                      Responder
                                    </button>
                                    <button
                                      className="no-print"
                                      style={{ ...styles.checklistDeadlineBtn, ...styles.encBtnGhost }}
                                      onClick={() => onRequestRemessaEncaminhamento(ev.seq, it.id, it.text)}
                                    >
                                      <ArrowRight size={11} /> Remeter
                                    </button>
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                      </div>
                    </div>
                  ) : isAguardaDecisao ? (
                    <div
                      style={
                        ev.resolvedBySeq
                          ? { ...styles.aguardaDecisaoPlainText, borderLeft: "3px solid #9CA3AF", background: "#F3F4F6", color: "#6B7280" }
                          : styles.aguardaDecisaoPlainText
                      }
                    >
                      <div style={ev.resolvedBySeq ? { ...styles.aguardaDecisaoLabel, color: "#6B7280" } : styles.aguardaDecisaoLabel}>
                        {ev.resolvedBySeq ? "✔ Aguardava decisão" : "⏳ Aguarda decisão"} {ev.decisionType === "final" ? "final" : "intermediária"}
                      </div>
                      {ev.description}
                      {ev.decisaoMotivo && (
                        <div style={{ fontWeight: 400, marginTop: 6, whiteSpace: "pre-wrap" }}>
                          <strong>A decidir:</strong> {ev.decisaoMotivo}
                        </div>
                      )}
                    </div>
                  ) : isOrcamento && ev.orcamentoType === "pedido_lista" ? (
                    (() => {
                      const itensLista = ev.itens || [];
                      const orcInfo = (orcamentosLivroCaixa || []).find((o) => o.id === ev.orcamentoDocId);
                      const statusLC = orcInfo ? orcInfo.status : "pendente";
                      return (
                        <div style={styles.orcamentoBoxFor(null, "pedido")}>
                          <div style={styles.orcamentoHeaderFor(null, "pedido")}>
                            <DollarSign size={13} />
                            Pedido de orçamento{orcInfo && orcInfo.numero ? ` nº ${orcInfo.numero}` : ""} (Livro Caixa) — {itensLista.length}{" "}
                            item(ns)
                            {statusLC === "aprovado" ? (
                              <span style={styles.aprovacaoTagOk}>APROVADO</span>
                            ) : statusLC === "recusado" ? (
                              <span style={styles.aprovacaoTagNo}>RECUSADO</span>
                            ) : statusLC === "adiado" ? (
                              <span style={styles.aprovacaoTagAguardando}>ADIADO</span>
                            ) : (
                              <span style={styles.aprovacaoTagAguardando}>AGUARDANDO NO LIVRO CAIXA</span>
                            )}
                          </div>
                          <div style={styles.orcamentoMeta}>
                            {itensLista.map((it, i) => (
                              <div key={i}>
                                {it.descricao} — {(it.valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                              </div>
                            ))}
                          </div>
                          <div style={{ fontWeight: 700, marginTop: 4, fontSize: 13 }}>
                            Total: {(ev.valorTotal || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                          </div>
                          {ev.description && <div style={styles.orcamentoText}>{renderDescription(ev.description, colaboradores)}</div>}
                          {ev.driveLink && (
                            <div style={styles.attachmentsRow}>
                              <a href={ev.driveLink} target="_blank" rel="noreferrer" style={styles.attachmentFileChip}>
                                <Link2 size={12} /> Ver documento/fotos no Google Drive
                              </a>
                            </div>
                          )}
                          {orcInfo && orcInfo.resposta && (
                            <div style={{ ...styles.attachHint, marginTop: 8, fontStyle: "italic" }}>Resposta do Financeiro: "{orcInfo.resposta}"</div>
                          )}
                          {statusLC === "recusado" && orcInfo && orcInfo.motivoRecusa && (
                            <div style={{ ...styles.attachHint, marginTop: 8, color: DANGER }}>Motivo da recusa: {orcInfo.motivoRecusa}</div>
                          )}
                          {orcInfo && orcInfo.detalhesCompra && (
                            <div style={{ ...styles.attachHint, marginTop: 8 }}>
                              Detalhes da compra aprovada: {orcInfo.detalhesCompra.loja ? `${orcInfo.detalhesCompra.loja} — ` : ""}
                              {orcInfo.detalhesCompra.descricao}
                              {orcInfo.detalhesCompra.valor ? ` — ${orcInfo.detalhesCompra.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : ""}
                              {orcInfo.detalhesCompra.link && (
                                <>
                                  {" — "}
                                  <a href={orcInfo.detalhesCompra.link} target="_blank" rel="noreferrer">
                                    link
                                  </a>
                                </>
                              )}
                            </div>
                          )}

                          {statusLC === "aprovado" && !ev.pesquisasEnviadas && (
                            <div className="no-print" style={{ marginTop: 12, borderTop: "1px solid rgba(0,0,0,0.08)", paddingTop: 10 }}>
                              <div style={{ fontWeight: 700, fontSize: 12.5, marginBottom: 6 }}>
                                Pesquisas de preço ({(ev.pesquisas || []).length})
                              </div>
                              {(ev.pesquisas || []).length === 0 && (
                                <div style={{ ...styles.attachHint, marginBottom: 8 }}>
                                  Nenhuma pesquisa adicionada ainda. Vá anexando aqui conforme for cotando (PDF no Drive, link de site,
                                  etc.).
                                </div>
                              )}
                              {(ev.pesquisas || []).map((pq) => (
                                <div key={pq.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, marginBottom: 4 }}>
                                  <a href={pq.link} target="_blank" rel="noreferrer" style={styles.orcamentoLink}>
                                    {pq.loja ? `${pq.loja} — ` : ""}
                                    {pq.descricao || pq.link}
                                  </a>
                                  {pq.valor > 0 && <span>— {pq.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>}
                                </div>
                              ))}
                              {addingPesquisaSeq === ev.seq ? (
                                <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
                                  <input
                                    style={styles.input}
                                    placeholder="Loja / fornecedor"
                                    value={novaPesquisaLoja}
                                    onChange={(e) => setNovaPesquisaLoja(e.target.value)}
                                  />
                                  <input
                                    style={styles.input}
                                    placeholder="Descrição (ex.: modelo, condições)"
                                    value={novaPesquisaDescricao}
                                    onChange={(e) => setNovaPesquisaDescricao(e.target.value)}
                                  />
                                  <input
                                    style={styles.input}
                                    placeholder="Link (Google Drive, site, etc.)"
                                    value={novaPesquisaLink}
                                    onChange={(e) => setNovaPesquisaLink(e.target.value)}
                                  />
                                  <input
                                    style={styles.input}
                                    placeholder="Valor cotado (opcional)"
                                    inputMode="decimal"
                                    value={novaPesquisaValor}
                                    onChange={(e) => setNovaPesquisaValor(e.target.value)}
                                  />
                                  <div style={{ display: "flex", gap: 8 }}>
                                    <button
                                      style={styles.addEventBtn}
                                      onClick={() => {
                                        if (!novaPesquisaLink.trim()) return;
                                        const nova = {
                                          id: uid(),
                                          loja: novaPesquisaLoja.trim(),
                                          descricao: novaPesquisaDescricao.trim(),
                                          link: novaPesquisaLink.trim(),
                                          valor: parseFloat(novaPesquisaValor.replace(",", ".")) || 0,
                                          addedAt: new Date().toISOString(),
                                        };
                                        onUpdateEventFields(ev.seq, { pesquisas: [...(ev.pesquisas || []), nova] });
                                        setNovaPesquisaLoja("");
                                        setNovaPesquisaDescricao("");
                                        setNovaPesquisaLink("");
                                        setNovaPesquisaValor("");
                                        setAddingPesquisaSeq(null);
                                      }}
                                    >
                                      Adicionar
                                    </button>
                                    <button style={styles.secondaryBtn} onClick={() => setAddingPesquisaSeq(null)}>
                                      Cancelar
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <button className="no-print" style={styles.secondaryBtn} onClick={() => setAddingPesquisaSeq(ev.seq)}>
                                  + Adicionar pesquisa
                                </button>
                              )}
                              {(ev.pesquisas || []).length > 0 && (
                                <button
                                  className="no-print"
                                  style={{ ...styles.addEventBtn, marginTop: 10 }}
                                  onClick={() => onEnviarPesquisasParaAprovacao(ev.seq)}
                                >
                                  Enviar pesquisas para aprovação do Financeiro
                                </button>
                              )}
                            </div>
                          )}
                          {ev.pesquisasEnviadas && (
                            <div style={{ ...styles.attachHint, marginTop: 10 }}>
                              Pesquisas enviadas pro Financeiro decidir — veja o andamento de resposta abaixo.
                            </div>
                          )}
                        </div>
                      );
                    })()
                  ) : isOrcamento && ev.orcamentoType === "pesquisa_resposta" ? (
                    (() => {
                      const itensPesquisa = ev.itens || [];
                      const orcInfo2 = (orcamentosLivroCaixa || []).find((o) => o.id === ev.orcamentoDocId);
                      const statusLC2 = orcInfo2 ? orcInfo2.status : "pendente";
                      return (
                        <div style={styles.orcamentoBoxFor(null, "pedido")}>
                          <div style={styles.orcamentoHeaderFor(null, "pedido")}>
                            <DollarSign size={13} />
                            Pesquisas de preço enviadas{orcInfo2 && orcInfo2.numero ? ` (nº ${orcInfo2.numero})` : ""} — {itensPesquisa.length}{" "}
                            opção(ões)
                            {statusLC2 === "aprovado" ? (
                              <span style={styles.aprovacaoTagOk}>APROVADO</span>
                            ) : statusLC2 === "recusado" ? (
                              <span style={styles.aprovacaoTagNo}>RECUSADO</span>
                            ) : (
                              <span style={styles.aprovacaoTagAguardando}>AGUARDANDO NO LIVRO CAIXA</span>
                            )}
                          </div>
                          <div style={styles.orcamentoMeta}>
                            {itensPesquisa.map((it, i) => (
                              <div key={i}>
                                {it.descricao} — {(it.valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                              </div>
                            ))}
                          </div>

                          {statusLC2 === "aprovado" && !ev.compraRegistradaSeq && (
                            <div className="no-print" style={{ marginTop: 12, borderTop: "1px solid rgba(0,0,0,0.08)", paddingTop: 10 }}>
                              <div style={{ fontWeight: 700, fontSize: 12.5, marginBottom: 6 }}>Registrar compra</div>
                              {registrandoCompraSeq === ev.seq ? (
                                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                  <input
                                    style={styles.input}
                                    placeholder="O que foi comprado"
                                    value={compraDescricao}
                                    onChange={(e) => setCompraDescricao(e.target.value)}
                                  />
                                  <input
                                    style={styles.input}
                                    placeholder="Fornecedor/loja"
                                    value={compraFornecedor}
                                    onChange={(e) => setCompraFornecedor(e.target.value)}
                                  />
                                  <input
                                    style={styles.input}
                                    placeholder="Valor pago (R$)"
                                    inputMode="decimal"
                                    value={compraValor}
                                    onChange={(e) => setCompraValor(e.target.value)}
                                  />
                                  <input
                                    style={styles.input}
                                    placeholder="Número da nota fiscal (opcional)"
                                    value={compraNotaFiscal}
                                    onChange={(e) => setCompraNotaFiscal(e.target.value)}
                                  />
                                  <label style={{ ...styles.markConcludedLabel, display: "none" }}>
                                    <input type="checkbox" checked={compraEhAtivo} onChange={(e) => setCompraEhAtivo(e.target.checked)} />
                                    É um objeto físico — incluir em Ativos Patrimoniais (Livro Caixa)
                                  </label>
                                  <div style={{ display: "flex", gap: 8 }}>
                                    <button
                                      style={styles.addEventBtn}
                                      onClick={() => {
                                        if (!compraValor.trim()) return;
                                        onRegistrarCompra(ev.seq, {
                                          descricao: compraDescricao.trim() || itensPesquisa[0]?.descricao || "",
                                          fornecedor: compraFornecedor.trim(),
                                          valor: parseFloat(compraValor.replace(",", ".")) || 0,
                                          notaFiscal: compraNotaFiscal.trim(),
                                          ehAtivo: compraEhAtivo,
                                        });
                                        setCompraDescricao("");
                                        setCompraFornecedor("");
                                        setCompraValor("");
                                        setCompraNotaFiscal("");
                                        setCompraEhAtivo(false);
                                        setRegistrandoCompraSeq(null);
                                      }}
                                    >
                                      Confirmar compra
                                    </button>
                                    <button style={styles.secondaryBtn} onClick={() => setRegistrandoCompraSeq(null)}>
                                      Cancelar
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <button className="no-print" style={styles.addEventBtn} onClick={() => setRegistrandoCompraSeq(ev.seq)}>
                                  Registrar compra realizada
                                </button>
                              )}
                            </div>
                          )}
                          {ev.compraRegistradaSeq && (
                            <div style={{ ...styles.attachHint, marginTop: 10, fontWeight: 600 }}>
                              ✓ Compra registrada — enviada pro Livro Caixa como Conta a Pagar
                              {ev.compraEhAtivo ? " e como pendente de cadastro em Ativos Patrimoniais" : ""}.
                            </div>
                          )}
                        </div>
                      );
                    })()
                  ) : isOrcamento ? (
                    <div style={styles.orcamentoBoxFor(ev.flowType, ev.orcamentoType)}>
                      <div style={styles.orcamentoHeaderFor(ev.flowType, ev.orcamentoType)}>
                        <DollarSign size={13} />
                        {ev.orcamentoType === "opcao"
                          ? `Resposta ${ev.flowType === "os" ? "à Ordem de Serviço" : "ao Pedido Orçamento"} ${ev.globalNumero || ""} — Item ${ev.itemNumero ?? "?"}`
                          : `Pedido de ${ev.flowType === "os" ? "Ordem de Serviço" : "Orçamento"} ${ev.globalNumero || ""}`}
                        {ev.aprovacao && (
                          <span style={ev.aprovacao === "aprovado" ? styles.aprovacaoTagOk : styles.aprovacaoTagNo}>
                            {ev.aprovacao === "aprovado" ? "APROVADO" : "REJEITADO"}
                          </span>
                        )}
                      </div>
                      {ev.orcamentoType === "opcao" ? (
                        <div style={styles.orcamentoMeta}>
                          {ev.loja && <span>Loja: {ev.loja}</span>}
                          {ev.preco && <span>Preço: R$ {Number(ev.preco).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>}
                          {ev.link && (
                            <a href={ev.link} target="_blank" rel="noreferrer" style={styles.orcamentoLink}>
                              Ver link
                            </a>
                          )}
                        </div>
                      ) : (
                        (ev.fornecedor || ev.valor) && (
                          <div style={styles.orcamentoMeta}>
                            {ev.fornecedor && <span>{ev.flowType === "os" ? "Responsável" : "Fornecedor"}: {ev.fornecedor}</span>}
                            {ev.valor && <span>Valor estimado: R$ {Number(ev.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>}
                          </div>
                        )
                      )}
                      {ev.description && <div style={styles.orcamentoText}>{renderDescription(ev.description, colaboradores)}</div>}
                      {ev.orcamentoType === "opcao" &&
                        !ev.aprovacao &&
                        ((ev.flowType === "os" && processo.sectorId === MANUTENCAO_SECTOR_ID) ||
                          (ev.flowType !== "os" && processo.sectorId === FINANCEIRO_SECTOR_ID)) && (
                          <div className="no-print" style={styles.aprovacaoRow}>
                            <button style={styles.aprovarBtn} onClick={() => onAprovarRejeitar(ev.seq, "aprovado")}>
                              Aprovar
                            </button>
                            <button style={styles.rejeitarBtn} onClick={() => onAprovarRejeitar(ev.seq, "rejeitado")}>
                              Rejeitar
                            </button>
                          </div>
                        )}
                    </div>
                  ) : (
                    <div
                      style={{
                        ...(isVencimento
                          ? ev.cumprido === true
                            ? styles.timelineTextSuccess
                            : ev.cumprido === "atraso"
                            ? styles.timelineTextWarning
                            : styles.timelineTextDanger
                          : isTransfer || isAutoLog
                          ? styles.timelineTextMuted
                          : ev.replyTo
                          ? styles.timelineTextReply
                          : styles.timelineText),
                        ...(ev.subTipoPessoal
                          ? {
                              background:
                                ev.subTipoPessoal === "elia"
                                  ? "rgba(255, 105, 180, 0.16)"
                                  : ev.subTipoPessoal === "jean"
                                  ? "rgba(59, 130, 246, 0.16)"
                                  : "linear-gradient(90deg, rgba(255,105,180,0.16) 0%, rgba(255,105,180,0.16) 50%, rgba(18,161,80,0.16) 50%, rgba(18,161,80,0.16) 100%)",
                              borderLeft: `4px solid ${ev.subTipoPessoal === "elia" ? "#FF69B4" : ev.subTipoPessoal === "jean" ? "#22C55E" : "#A855F7"}`,
                              borderRadius: 6,
                              padding: "8px 10px",
                            }
                          : {}),
                      }}
                    >
                      {ev.subTipoPessoal && (
                        <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 4, opacity: 0.75 }}>
                          {ev.subTipoPessoal === "elia" ? "Decisão da Elia" : ev.subTipoPessoal === "jean" ? "Decisão do Jean" : "Decisão dos dois"}
                        </div>
                      )}
                      {renderDescription(ev.description, colaboradores)}
                    </div>
                  )}

                  {ev.remetidoParaProcessoId && (() => {
                    const procDestino = processos.find((p) => p.id === ev.remetidoParaProcessoId);
                    const evDestino = procDestino ? procDestino.events.find((e) => e.seq === ev.remetidoParaSeq) : null;
                    const stDestino = evDestino && evDestino.status ? eventStatusMeta(evDestino.status) : null;
                    const concluido = evDestino && (evDestino.status === "realizado" || evDestino.status === "nao_sera_realizado");
                    return (
                      <div
                        className="no-print"
                        style={{ marginTop: 8, border: "1.5px solid #8B5CF6", background: "#F5F0FF", borderRadius: 10, padding: "10px 12px" }}
                      >
                        <div style={{ fontWeight: 700, fontSize: 14, color: "#5B21B6" }}>
                          ➡️ Remetido para o processo {procDestino ? processNumberLabel(procDestino) : "..."} — andamento nº {plainNumber(ev.remetidoParaSeq)}
                        </div>
                        <div style={{ marginTop: 4, fontSize: 13.5, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          Situação lá:
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontWeight: 700, color: concluido ? SUCCESS_GREEN : "#92400E" }}>
                            <span style={{ width: 9, height: 9, borderRadius: 9, background: concluido ? (stDestino ? stDestino.dot : SUCCESS_GREEN) : "#F59E0B" }} />
                            {concluido ? `✔ ${stDestino.label}` : stDestino ? stDestino.label : "Aguardando andamento"}
                          </span>
                        </div>
                        {ev.remetidoComplemento && (
                          <div style={{ marginTop: 6, fontSize: 13.5 }}>
                            <b>Complemento enviado:</b> {ev.remetidoComplemento}
                          </div>
                        )}
                        <button
                          style={{ ...styles.secondaryBtn, marginTop: 8 }}
                          onClick={() => onSelectProcess(ev.remetidoParaProcessoId, ev.remetidoParaSeq)}
                        >
                          <ArrowRight size={13} /> Ver no processo {procDestino ? processNumberLabel(procDestino) : "..."}
                        </button>
                      </div>
                    );
                  })()}

                  {ev.reuniaoConclusao && (
                    <div style={{ marginTop: 8, border: "2px solid #5B21B6", borderLeft: "8px solid #5B21B6", background: "#F5F0FF", borderRadius: 10, padding: "10px 12px", fontSize: 13.5 }}>
                      <div style={{ fontWeight: 800, color: "#5B21B6", letterSpacing: 0.4, textTransform: "uppercase", fontSize: 12 }}>
                        🗣️ Falado e decidido em reunião
                      </div>
                      {ev.reuniaoAssunto && (
                        <div style={{ color: "#4C1D95", marginTop: 3 }}>
                          <strong>Assunto:</strong> {ev.reuniaoAssunto}
                        </div>
                      )}
                      {(ev.reuniaoSeqs || []).length > 0 && (
                        <div style={{ color: "#4C1D95", marginTop: 2 }}>
                          Sobre o andamento nº {(ev.reuniaoSeqs || []).map((n) => plainNumber(n)).join(", ")}
                        </div>
                      )}
                    </div>
                  )}

                  {ev.remessaComplemento && (
                    <div className="no-print" style={{ marginTop: 8, border: "1.5px solid #8B5CF6", background: "#F5F0FF", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}>
                      <div style={{ fontWeight: 700, color: "#5B21B6", marginBottom: 2 }}>📝 Complemento</div>
                      {ev.remessaComplemento}
                    </div>
                  )}

                  {ev.remetidoDeProcessoId && (() => {
                    const procOrigem = processos.find((p) => p.id === ev.remetidoDeProcessoId);
                    return (
                      <div className="no-print" style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
                        <button
                          style={{ ...styles.secondaryBtn }}
                          onClick={() => onSelectProcess(ev.remetidoDeProcessoId, ev.remetidoDeSeq)}
                        >
                          <ArrowLeft size={13} /> Ver processo de origem {procOrigem ? processNumberLabel(procOrigem) : "..."}
                        </button>
                        {!ev.respondidoDevolvidoSeq && (
                          <button
                            style={{ ...styles.addEventBtn }}
                            onClick={() => onAbrirDevolucao(ev.seq)}
                          >
                            Concluir e devolver pro processo de origem
                          </button>
                        )}
                        {ev.respondidoDevolvidoSeq && (
                          <span style={{ ...styles.attachHint, color: SUCCESS_GREEN, fontWeight: 600 }}>✓ Já devolvido</span>
                        )}
                      </div>
                    );
                  })()}

                  {showEditHistorySeq === ev.seq && ev.editHistory && ev.editHistory.length > 0 && (
                    <div className="no-print" style={styles.editHistoryBox}>
                      <div style={styles.editHistoryTitle}>Versões anteriores deste andamento</div>
                      {[...ev.editHistory].reverse().map((h, i) => (
                        <div key={i} style={styles.editHistoryEntry}>
                          <div style={styles.editHistoryDate}>{fmtDateTime(h.editedAt)}</div>
                          <div style={styles.editHistoryText}>{renderDescription(h.description, colaboradores)}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {dInfo && (
                    <div style={dInfo.overdue ? styles.deadlineTagOverdue : dInfo.urgent ? styles.deadlineTagUrgent : styles.deadlineTag}>
                      <Clock size={11} /> Prazo: {fmtDateTime(ev.deadline)} — {dInfo.label}
                    </div>
                  )}

                  {ev.assignedToId && (
                    <div style={styles.deadlineTag}>
                      <Users size={11} /> Demandado a: {(colaboradores.find((c) => c.id === ev.assignedToId) || {}).name || "—"}
                    </div>
                  )}

                  {((ev.attachments && ev.attachments.length > 0) || (onAddAttachments && !processo.archived && !ev.auto)) && (
                    <AnexosAndamento attachments={ev.attachments || []} onAdd={onAddAttachments && !processo.archived ? (files) => onAddAttachments(ev.seq, files) : null} />
                  )}

                  {ev.driveLink && (
                    <div style={styles.attachmentsRow}>
                      <a href={ev.driveLink} target="_blank" rel="noreferrer" style={styles.attachmentFileChip}>
                        <Link2 size={12} /> Ver fotos no Google Drive
                      </a>
                    </div>
                  )}

                  {ev.linkPreview && (
                    <div style={{ marginTop: 8 }}>
                      <LinkPreviewCard preview={ev.linkPreview} />
                    </div>
                  )}

                  {ev.votantesIds && ev.votantesIds.length > 0 && (() => {
                    const votos = ev.votos || {};
                    const meuColaborador = currentUser ? colaboradores.find((c) => c.name === currentUser.name) : null;
                    const souVotante = meuColaborador && ev.votantesIds.includes(meuColaborador.id);
                    const jaVotei = meuColaborador && votos[meuColaborador.id];
                    return (
                      <div className="no-print" style={{ ...styles.attachHint, background: "rgba(0,0,0,0.03)", borderRadius: 8, padding: 10, marginTop: 6 }}>
                        <div style={{ fontWeight: 600, marginBottom: 6 }}>
                          Votação: {Object.keys(votos).length}/{ev.votantesIds.length} votaram
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 3, marginBottom: souVotante && !jaVotei ? 8 : 0 }}>
                          {ev.votantesIds.map((cid) => {
                            const colab = colaboradores.find((c) => c.id === cid);
                            const voto = votos[cid];
                            return (
                              <span key={cid} style={{ fontSize: 12.5 }}>
                                {colab ? colab.name : "—"}:{" "}
                                {voto === "aprovar" ? "✅ Aprovou" : voto === "rejeitar" ? "❌ Rejeitou" : "⏳ Aguardando"}
                              </span>
                            );
                          })}
                        </div>
                        {souVotante && !jaVotei && (ev.status === "em_votacao") && (
                          <div style={{ display: "flex", gap: 8 }}>
                            <button
                              style={{ ...styles.addEventBtn, padding: "5px 12px", fontSize: 12.5 }}
                              onClick={() => onRegisterVote(ev.seq, meuColaborador.id, "aprovar")}
                            >
                              Aprovar
                            </button>
                            <button
                              style={{ ...styles.secondaryBtn, padding: "5px 12px", fontSize: 12.5, color: DANGER }}
                              onClick={() => onRegisterVote(ev.seq, meuColaborador.id, "rejeitar")}
                            >
                              Rejeitar
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {!isSystem && editingEventSeq !== ev.seq && (!hasEventoUrgente || ev.seq === eventoUrgente.seq) && (
                    <span style={styles.eventActionsRow}>
                      <button className="no-print" style={styles.replyBtn} onClick={() => handleReply(ev.seq)}>
                        <Reply size={14} /> Responder
                      </button>
                      {!isAguardaDecisao && (
                        <button
                          className="no-print"
                          style={styles.editEventBtn}
                          onClick={() => {
                            setEditingEventSeq(ev.seq);
                            const rascunho = loadDraft(processo.id, `edit-${ev.seq}`);
                            setEditDraft(rascunho || ev.description);
                            setEditDeadlineDraft(ev.deadline ? ev.deadline.slice(0, 16) : "");
                            setEditAssignedToDraft(ev.assignedToId || "");
                          }}
                        >
                          <Pencil size={11} /> Editar
                        </button>
                      )}
                      {descendantCount > 0 && (
                        <button className="no-print" style={styles.editEventBtn} onClick={() => toggleThreadCollapse(ev.seq, isCollapsed)}>
                          {isCollapsed ? (
                            <>
                              <ChevronDown size={11} /> Mostrar {descendantCount} resposta{descendantCount > 1 ? "s" : ""}
                            </>
                          ) : (
                            <>
                              <ChevronUp size={11} /> Ocultar respostas
                            </>
                          )}
                        </button>
                      )}
                      {false && (isEvento || isDecision) && !ev.auto && ev.status !== "realizado" && ev.status !== "nao_sera_realizado" && (
                        <button
                          className="no-print"
                          style={{
                            ...styles.editEventBtn,
                            ...(execSelecionados.includes(ev.seq) ? { background: "#FFF1CC", borderColor: "#C9993A", color: "#7A5200", fontWeight: 700 } : {}),
                          }}
                          onClick={() => onToggleExec(ev.seq)}
                        >
                          {execSelecionados.includes(ev.seq) ? "☑ Marcado para executar" : execNaLista.includes(ev.seq) ? "▶️ Na aba a executar" : "☐ Marcar para executar"}
                        </button>
                      )}
                      {false && (isEvento || isDecision) && !ev.auto && !ev.reuniaoConclusao && (
                        <button
                          className="no-print"
                          style={{
                            ...styles.editEventBtn,
                            ...(pautaDoProcesso.some((i) => (i.seqs || []).includes(ev.seq)) ? { background: "#F5F0FF", borderColor: "#8B5CF6", color: "#5B21B6", fontWeight: 700 } : {}),
                          }}
                          onClick={() => onColocarPauta([ev.seq])}
                        >
                          {pautaDoProcesso.some((i) => (i.seqs || []).includes(ev.seq)) ? "💬 Na pauta de reunião" : "💬 Levar para a pauta"}
                        </button>
                      )}
                      {(isEvento || isDecision) && !(ev.remetidoParaProcessoId && ev.status === "remetido") && (
                        <button
                          className="no-print"
                          style={styles.editEventBtn}
                          onClick={() => onRequestRemessa(ev.seq)}
                        >
                          <ArrowRight size={11} /> Remeter
                        </button>
                      )}
                    </span>
                  )}

                  {eventOptionsMenuSeq === ev.seq && (
                    <div className="no-print" style={styles.confirmDeleteGroup}>
                      <button
                        style={styles.confirmDeleteNo}
                        onClick={() => {
                          setConfirmDeleteEventSeq(ev.seq);
                          setEventOptionsMenuSeq(null);
                        }}
                      >
                        Excluir andamento
                      </button>
                      {(isEvento || isDecision) && (
                        <button
                          style={styles.confirmDeleteNo}
                          onClick={() => {
                            onRequestRemessa(ev.seq);
                            setEventOptionsMenuSeq(null);
                          }}
                        >
                          Remeter para outro processo
                        </button>
                      )}
                      <button style={styles.confirmDeleteNo} onClick={() => setEventOptionsMenuSeq(null)}>
                        Cancelar
                      </button>
                    </div>
                  )}

                  {confirmDeleteEventSeq === ev.seq && (
                    <div className="no-print" style={styles.confirmDeleteGroup}>
                      <span style={{ fontSize: 12.5, color: INK, marginRight: 4 }}>Excluir este andamento?</span>
                      <button
                        style={styles.confirmDeleteYes}
                        onClick={() => {
                          onDeleteEvent(ev.seq);
                          setConfirmDeleteEventSeq(null);
                        }}
                      >
                        Sim
                      </button>
                      <button style={styles.confirmDeleteNo} onClick={() => setConfirmDeleteEventSeq(null)}>
                        Não
                      </button>
                    </div>
                  )}

                  {replyingTo === ev.seq && <div style={{ marginTop: 10 }}>{renderComposer()}</div>}
                </div>
              </div>
            );
                })}
                {hasMore && (
                  <button
                    className="no-print"
                    style={styles.loadMoreBtn}
                    onClick={() => setVisibleRootCount((n) => n + 25)}
                  >
                    <ChevronDown size={14} /> Carregar mais andamentos ({totalRoots - visibleRootCount} restantes)
                  </button>
                )}
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );
}

function RichEditor({ editorRef, initialValue, onChangeHtml, placeholder, onSubmit, style }) {
  const localRef = useRef(null);
  const ref = editorRef || localRef;
  const loadedRef = useRef(false);

  useEffect(() => {
    if (ref.current && !loadedRef.current) {
      ref.current.innerHTML = initialValue || "";
      loadedRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      className="rich-editor rich-content"
      data-placeholder={placeholder || ""}
      style={style}
      onInput={(e) => onChangeHtml(e.currentTarget.innerHTML)}
      onPaste={(e) => {
        // Item 3 (lote 3): texto colado não pode trazer fonte/estilo externo — força
        // a usar sempre a fonte padrão do sistema, mantendo apenas quebras de parágrafo.
        e.preventDefault();
        const text = e.clipboardData.getData("text/plain");
        const html = text
          .split(/\r\n|\r|\n/)
          .map((line) => escapeHtml(line))
          .join("<br>");
        document.execCommand("insertHTML", false, html);
        onChangeHtml(e.currentTarget.innerHTML);
      }}
      onKeyDown={(e) => {
        if (onSubmit && e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          onSubmit();
        }
      }}
    />
  );
}

function RichFormatToolbar({ editorRef, onChangeHtml, colaboradores }) {
  const [showColors, setShowColors] = useState(false);
  const [showMentions, setShowMentions] = useState(false);
  const keepFocus = (e) => e.preventDefault();
  return (
    <div className="no-print" style={styles.formatToolbar}>
      <button type="button" style={styles.formatBtn} onMouseDown={keepFocus} onClick={() => execCmd(editorRef, onChangeHtml, "bold")} title="Negrito">
        <Bold size={13} />
      </button>
      <button type="button" style={styles.formatBtn} onMouseDown={keepFocus} onClick={() => execCmd(editorRef, onChangeHtml, "italic")} title="Itálico">
        <Italic size={13} />
      </button>
      <button type="button" style={styles.formatBtn} onMouseDown={keepFocus} onClick={() => execCmd(editorRef, onChangeHtml, "underline")} title="Sublinhado">
        <Underline size={13} />
      </button>
      <button
        type="button"
        style={styles.formatBtn}
        onMouseDown={keepFocus}
        onClick={() => execCmd(editorRef, onChangeHtml, "formatBlock", "blockquote")}
        title="Citação"
      >
        <Quote size={13} />
      </button>
      <button
        type="button"
        style={styles.formatBtn}
        onMouseDown={keepFocus}
        onClick={() => insertListItem(editorRef, onChangeHtml, false)}
        title="Lista com pontos"
      >
        <ListBulletIcon size={13} />
      </button>
      <button
        type="button"
        style={styles.formatBtn}
        onMouseDown={keepFocus}
        onClick={() => insertListItem(editorRef, onChangeHtml, true)}
        title="Lista numerada"
      >
        <ListOrdered size={13} />
      </button>
      <div style={{ position: "relative" }}>
        <button type="button" style={styles.formatBtn} onMouseDown={keepFocus} onClick={() => setShowColors(!showColors)} title="Cor do texto">
          <Palette size={13} />
        </button>
        {showColors && (
          <div style={styles.formatColorPopover}>
            {COLOR_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                style={{ ...styles.colorSwatch, background: c }}
                onMouseDown={keepFocus}
                onClick={() => {
                  execCmd(editorRef, onChangeHtml, "foreColor", c);
                  setShowColors(false);
                }}
              />
            ))}
          </div>
        )}
      </div>
      {colaboradores && colaboradores.length > 0 && (
        <div style={{ position: "relative" }}>
          <button type="button" style={styles.formatBtn} onMouseDown={keepFocus} onClick={() => setShowMentions(!showMentions)} title="Mencionar colaborador">
            <AtSign size={13} />
          </button>
          {showMentions && (
            <div style={styles.mentionPopover}>
              {colaboradores.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  style={styles.mentionOption}
                  onMouseDown={keepFocus}
                  onClick={() => {
                    insertMention(editorRef, onChangeHtml, c.name);
                    setShowMentions(false);
                  }}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Item pedido pelo usuário: telinha pra escolher pra qual processo remeter um
// andamento, com busca por número/título.
function RemessaProcessoModal({ remessaPrompt, textoOriginal, processos, onClose, onConfirm }) {
  const [busca, setBusca] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [escolhido, setEscolhido] = useState(null);
  const [complemento, setComplemento] = useState("");
  const q = busca.trim().toLowerCase();
  const [liberado, setLiberado] = useState(estaLiberado());
  const [painelSenha, setPainelSenha] = useState(false);
  const [senha, setSenha] = useState("");
  const [erroSenha, setErroSenha] = useState("");
  const [verificando, setVerificando] = useState(false);
  async function enviarSenha() {
    if (verificando || !senha) return;
    setErroSenha(""); setVerificando(true);
    const r = await conferirSenha(senha);
    setVerificando(false);
    if (r === "ok") { guardarLiberado(true); setLiberado(true); setPainelSenha(false); setSenha(""); }
    else if (r === "errada") setErroSenha("Senha errada.");
    else setErroSenha("Não consegui conferir agora. Veja a internet e tente de novo em instantes.");
  }
  const opcoes = processos
    .filter((p) => liberado || ehDoMeuSistema(p))
    .filter((p) => p.id !== remessaPrompt.processId && !p.archived)
    .filter((p) => !q || p.title.toLowerCase().includes(q) || p.number.toLowerCase().includes(q))
    .slice(0, 40);
  // Proteção contra duplo clique/toque duplo, que criava o mesmo andamento remetido duas vezes.
  function confirmar() {
    if (enviando || !escolhido) return;
    setEnviando(true);
    onConfirm(escolhido.id, complemento);
  }
  const resumo = htmlToPlainText(textoOriginal || "");
  return (
    <div style={styles.modalOverlay} onClick={enviando ? undefined : onClose}>
      <div style={{ ...styles.modal, maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <div>
            <div style={styles.modalStampLabel}>Remeter andamento</div>
            <div style={{ ...styles.modalStamp, fontFamily: "'Nunito', serif", fontSize: 18.5 }}>
              {escolhido ? "Escreva o complemento" : "Pra qual processo?"}
            </div>
          </div>
          <button style={styles.iconBtn} onClick={onClose} disabled={enviando}>
            <X size={16} />
          </button>
        </div>
        {!escolhido ? (
          <>
            <input
              autoFocus
              style={{ ...styles.input, marginBottom: 10 }}
              placeholder="Buscar por número ou título..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
            {opcoes.length === 0 ? (
              <div style={styles.attachHint}>Nenhum processo encontrado.</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 320, overflowY: "auto" }}>
                {opcoes.map((p) => (
                  <button
                    key={p.id}
                    style={{ ...styles.secondaryBtn, justifyContent: "flex-start", textAlign: "left" }}
                    onClick={() => setEscolhido(p)}
                  >
                    <span style={{ color: processNumberColor(p), fontWeight: 700, marginRight: 6 }}>{processNumberLabel(p)}</span>
                    {p.title}
                    {!ehDoMeuSistema(p) && <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 800, background: "#F3D58A", color: "#5a4000", borderRadius: 10, padding: "1px 8px", whiteSpace: "nowrap" }}>{NOME_OUTRO}</span>}
                  </button>
                ))}
              </div>
            )}
            <div style={{ marginTop: 12, borderTop: `1px solid ${BORDER}`, paddingTop: 10, fontSize: 13 }}>
              {liberado ? (
                <div>
                  🔓 Mostrando também os processos do {NOME_OUTRO}.{" "}
                  <button style={{ ...styles.secondaryBtn, padding: "2px 10px" }} onClick={() => { guardarLiberado(false); setLiberado(false); }}>Bloquear de novo</button>
                </div>
              ) : !painelSenha ? (
                <button style={{ ...styles.secondaryBtn, padding: "6px 12px" }} onClick={() => { setPainelSenha(true); setErroSenha(""); }}>🔒 Ver também os do {NOME_OUTRO} (precisa de senha)</button>
              ) : (
                <div>
                  <div style={{ marginBottom: 6, fontWeight: 700 }}>Digite a mesma senha que você usa para entrar no sistema:</div>
                  <input type="password" autoComplete="current-password" autoFocus style={{ ...styles.input, marginBottom: 6 }} placeholder="Sua senha" value={senha} onChange={(e) => setSenha(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") enviarSenha(); }} />
                  <button style={{ ...styles.secondaryBtn, padding: "6px 14px", fontWeight: 700 }} onClick={enviarSenha} disabled={verificando}>{verificando ? "Conferindo…" : "Liberar"}</button>
                  {erroSenha && <div style={{ marginTop: 8, background: "#ff6347", color: "#ffeb3b", borderRadius: 8, padding: "10px 12px", fontWeight: 800 }}>{erroSenha}</div>}
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 13.5, marginBottom: 8 }}>
              Vai para: <b style={{ color: processNumberColor(escolhido) }}>{processNumberLabel(escolhido)}</b> {escolhido.title}
              <button style={{ ...styles.secondaryBtn, marginLeft: 8, padding: "2px 8px" }} onClick={() => setEscolhido(null)} disabled={enviando}>
                trocar
              </button>
            </div>
            <div style={{ background: "#F5F0FF", border: "1px solid #D8C8FF", borderRadius: 10, padding: "8px 12px", fontSize: 13.5, maxHeight: 110, overflowY: "auto", marginBottom: 10 }}>
              {resumo || "(andamento sem texto)"}
            </div>
            <textarea
              autoFocus
              style={{ ...styles.input, width: "100%", boxSizing: "border-box", minHeight: 90, resize: "vertical" }}
              placeholder="Complemento: o que o outro processo precisa fazer com este andamento?"
              value={complemento}
              onChange={(e) => setComplemento(e.target.value)}
            />
            <div style={{ display: "flex", gap: 8, marginTop: 12, justifyContent: "flex-end" }}>
              <button style={styles.secondaryBtn} onClick={onClose} disabled={enviando}>Cancelar</button>
              <button style={{ ...styles.addEventBtn, opacity: enviando ? 0.6 : 1 }} onClick={confirmar} disabled={enviando}>
                ➡️ Remeter
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Concluir uma remessa recebida e devolver a resposta para o processo de origem.
function DevolverRemessaModal({ processos, prompt, onClose, onConfirm }) {
  const [resposta, setResposta] = useState("");
  const [enviando, setEnviando] = useState(false);
  const destino = processos.find((p) => p.id === prompt.processId);
  const ev = destino ? destino.events.find((e) => e.seq === prompt.seq) : null;
  const origem = ev ? processos.find((p) => p.id === ev.remetidoDeProcessoId) : null;
  return (
    <div style={styles.modalOverlay} onClick={enviando ? undefined : onClose}>
      <div style={{ ...styles.modal, maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <div>
            <div style={styles.modalStampLabel}>Concluir e devolver</div>
            <div style={{ ...styles.modalStamp, fontFamily: "'Nunito', serif", fontSize: 18.5 }}>
              Resposta para {origem ? processNumberLabel(origem) : "o processo de origem"}
            </div>
          </div>
          <button style={styles.iconBtn} onClick={onClose} disabled={enviando}>
            <X size={16} />
          </button>
        </div>
        <textarea
          autoFocus
          style={{ ...styles.input, width: "100%", boxSizing: "border-box", minHeight: 90, resize: "vertical" }}
          placeholder="Resposta (opcional): o que foi feito neste andamento?"
          value={resposta}
          onChange={(e) => setResposta(e.target.value)}
        />
        <div style={{ display: "flex", gap: 8, marginTop: 12, justifyContent: "flex-end" }}>
          <button style={styles.secondaryBtn} onClick={onClose} disabled={enviando}>Cancelar</button>
          <button
            style={{ ...styles.addEventBtn, opacity: enviando ? 0.6 : 1 }}
            disabled={enviando}
            onClick={() => {
              setEnviando(true);
              onConfirm(resposta);
            }}
          >
            ✔ Concluir e devolver
          </button>
        </div>
      </div>
    </div>
  );
}

// Item pedido pelo usuário: cartão de prévia de link, no estilo do WhatsApp —
// imagem, título, descrição curta e o domínio do site, tudo clicável.
function LinkPreviewCard({ preview }) {
  if (!preview) return null;
  return (
    <a
      href={preview.url}
      target="_blank"
      rel="noreferrer"
      style={{
        display: "block",
        border: `1px solid ${BORDER}`,
        borderRadius: 10,
        overflow: "hidden",
        textDecoration: "none",
        color: INK,
        background: "#fff",
        maxWidth: 420,
      }}
    >
      {preview.image && (
        <div style={{ width: "100%", height: 160, background: `${BORDER}` }}>
          <img src={preview.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        </div>
      )}
      <div style={{ padding: "10px 12px" }}>
        {preview.siteName && (
          <div style={{ fontSize: 11, color: MUTED, textTransform: "uppercase", letterSpacing: 0.3, marginBottom: 3 }}>
            {preview.siteName}
          </div>
        )}
        <div style={{ fontWeight: 700, fontSize: 13.5, lineHeight: 1.35, marginBottom: preview.description ? 3 : 0 }}>{preview.title}</div>
        {preview.description && (
          <div style={{ fontSize: 12, color: MUTED, lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {preview.description}
          </div>
        )}
      </div>
    </a>
  );
}

function ConfirmDeleteButton({ onConfirm, title }) {
  const [confirming, setConfirming] = useState(false);
  if (confirming) {
    return (
      <span style={styles.confirmDeleteGroup}>
        <button
          type="button"
          style={styles.confirmDeleteYes}
          onClick={() => {
            onConfirm();
            setConfirming(false);
          }}
        >
          Sim
        </button>
        <button type="button" style={styles.confirmDeleteNo} onClick={() => setConfirming(false)}>
          Não
        </button>
      </span>
    );
  }
  return (
    <button type="button" style={styles.iconBtn} onClick={() => setConfirming(true)} title={title || "Remover"}>
      <Trash2 size={14} color={DANGER} />
    </button>
  );
}

function Field({ label, children }) {
  return (
    <div style={styles.field}>
      <label style={styles.fieldLabel}>{label}</label>
      {children}
    </div>
  );
}

function EncaminhamentosBuilder({ items, onChange }) {
  const [text, setText] = useState("");
  const [deadline, setDeadline] = useState("");

  function add() {
    if (!text.trim()) return;
    onChange([...items, { id: uid(), text: text.trim(), deadline: deadline ? new Date(deadline).toISOString() : null }]);
    setText("");
    setDeadline("");
  }
  function remove(id) {
    onChange(items.filter((it) => it.id !== id));
  }

  return (
    <div className="no-print" style={styles.encaminhamentosBuilder}>
      <div style={styles.timelineTitle}>Encaminhamentos desta decisão</div>
      {items.length === 0 && <div style={styles.emptySmall}>Nenhum encaminhamento adicionado ainda (opcional).</div>}
      {items.map((it, i) => (
        <div key={it.id} style={styles.encaminhamentoRow}>
          <span style={styles.taskRowNumber}>{i + 1}</span>
          <span style={styles.panelRowTitle}>{it.text}</span>
          {it.deadline && <span style={styles.deadlineTag}>{fmtDateTime(it.deadline)}</span>}
          <button className="no-print" style={styles.pendingAttachmentRemove} onClick={() => remove(it.id)} title="Remover">
            <X size={14} />
          </button>
        </div>
      ))}
      <div style={styles.encaminhamentoAddRow}>
        <input
          style={styles.input}
          placeholder="Ex.: Fazer os relatórios..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
        />
        <input type="datetime-local" style={styles.deadlineInput} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        <button type="button" style={styles.addEventBtn} onClick={add}>
          <Plus size={14} /> Adicionar
        </button>
      </div>
    </div>
  );
}

function ChecklistSection({ checklistName, checklist, onAdd, onToggle, onSetDeadline, onDelete, onRename, onRemovePhoto, disabled }) {
  const [text, setText] = useState("");
  const [openDeadlineId, setOpenDeadlineId] = useState(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(checklistName || "Checklist");
  const now = Date.now();

  function submit() {
    if (disabled) return;
    if (text.trim()) {
      onAdd(text);
      setText("");
    }
  }

  function submitName() {
    if (disabled) return;
    onRename(nameDraft.trim() || "Checklist");
    setEditingName(false);
  }

  const done = checklist.filter((c) => c.done).length;

  return (
    <div style={{ ...styles.checklistSection, ...(disabled ? styles.checklistSectionDisabled : {}) }}>
      {disabled && (
        <div className="no-print" style={styles.checklistLockedNote}>
          <Clock size={12} /> Checklist travado — o processo está parado.
        </div>
      )}
      <div style={styles.checklistHeader}>
        <Zap size={15} color={ACCENT} />
        {editingName ? (
          <input
            autoFocus
            style={styles.checklistNameInput}
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={submitName}
            onKeyDown={(e) => e.key === "Enter" && submitName()}
          />
        ) : (
          <button className="no-print" style={styles.checklistNameBtn} onClick={() => !disabled && setEditingName(true)} title="Renomear checklist">
            {checklistName || "Checklist"}
          </button>
        )}
        <span style={styles.timelineCount}>
          {done}/{checklist.length} concluídos
        </span>
      </div>

      <div style={styles.checklistAddRow}>
        <input
          style={styles.input}
          placeholder="Adicionar item ao checklist e pressione Enter"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        <button style={styles.addEventBtn} onClick={submit}>
          <Plus size={14} /> Adicionar
        </button>
      </div>

      {checklist.length === 0 && <div style={styles.emptySmall}>Nenhum item ainda. Adicione o primeiro acima.</div>}

      <div style={styles.checklistItems}>
        {checklist.map((item) => {
          const dInfo = item.deadline ? deadlineInfo(item.deadline, now) : null;
          return (
            <div key={item.id} style={styles.checklistRow}>
              <button style={styles.taskCheckbox} onClick={() => onToggle(item.id)} title={item.done ? "Reabrir" : "Marcar como concluído"}>
                {item.done ? <CheckCircle2 size={20} color={SUCCESS_GREEN} /> : <Circle size={20} color={MUTED} />}
              </button>
              <div style={styles.checklistTextCol}>
                <span style={item.done ? styles.checklistTextDone : styles.checklistText}>{item.text}</span>
                {item.deadline && (
                  <span style={dInfo.overdue ? styles.deadlineTagOverdue : dInfo.urgent ? styles.deadlineTagUrgent : styles.deadlineTag}>
                    <Clock size={11} /> Prazo: {fmtDateTime(item.deadline)} — {dInfo.label}
                  </span>
                )}
                {item.photos && item.photos.length > 0 && (
                  <div style={styles.attachmentsRow}>
                    {item.photos.map((p) => (
                      <div key={p.id} style={{ position: "relative" }}>
                        <a href={p.dataUrl} target="_blank" rel="noreferrer" title={p.name}>
                          <img src={p.dataUrl} alt={p.name} style={styles.attachmentThumb} />
                        </a>
                        <button
                          className="no-print"
                          style={styles.checklistPhotoRemove}
                          onClick={() => onRemovePhoto(item.id, p.id)}
                          title="Remover foto"
                        >
                          <X size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {openDeadlineId === item.id ? (
                <input
                  type="datetime-local"
                  autoFocus
                  style={styles.deadlineInput}
                  defaultValue={item.deadline ? item.deadline.slice(0, 16) : ""}
                  onBlur={(e) => {
                    onSetDeadline(item.id, e.target.value ? new Date(e.target.value).toISOString() : null);
                    setOpenDeadlineId(null);
                  }}
                />
              ) : (
                <button style={styles.checklistDeadlineBtn} onClick={() => setOpenDeadlineId(item.id)} title="Definir prazo">
                  <Clock size={13} /> Prazo
                </button>
              )}
              <button style={styles.pendingAttachmentRemove} onClick={() => onDelete(item.id)} title="Remover item">
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function NewProcessModal({ form, setForm, setores, colaboradores, processTemplates, onCancel, onCreate, creating, nextNumber }) {
  const tipo = processTypeInfo({ classification: form.classification });
  const corTipo = form.classification === "especial" ? DANGER : form.classification === "pessoal" ? SUCCESS_GREEN : "#12A150";
  const opcoesTipo = [
    { id: "simples", nome: "Simples", desc: "Processo comum", cor: "#12A150" },
    { id: "especial", nome: "Especial", desc: "Número em vermelho", cor: DANGER },
    { id: "pessoal", nome: "Pessoal", desc: "Número em verde — não tramita entre setores", cor: SUCCESS_GREEN },
  ];
  return (
    <div style={styles.modalOverlay} onClick={onCancel}>
      <div style={{ ...styles.modal, padding: 0, borderRadius: 16, overflowX: "hidden" }} onClick={(e) => e.stopPropagation()}>
        <datalist id="colaboradores-datalist-modal">
          {colaboradores.map((c) => (
            <option key={c.id} value={c.name} />
          ))}
        </datalist>
        <div style={{ ...styles.modalHeader, background: tipo.gradiente, padding: "18px 20px", marginBottom: 0, borderRadius: "16px 16px 0 0" }}>
          <div>
            <div style={{ ...styles.modalStampLabel, color: "rgba(255,255,255,0.8)" }}>Próximo número</div>
            <div style={{ ...styles.modalStamp, color: "#fff", fontSize: 24 }}>{nextNumber}</div>
          </div>
          <button style={{ ...styles.iconBtn, background: "rgba(255,255,255,0.18)", borderRadius: 10 }} onClick={onCancel}>
            <X size={16} color="#fff" />
          </button>
        </div>
        <div style={{ padding: "18px 20px 20px" }}>

        <Field label="Título do processo">
          <input style={styles.input} autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex.: Renovação de contrato com fornecedor X" />
        </Field>

        <Field label="Descrição">
          <textarea style={styles.textarea} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="O que precisa ser feito neste processo?" />
        </Field>

        {false && <Field label="Classificação">
          <div style={{ display: "grid", gap: 8 }}>
            {opcoesTipo.map((o) => {
              const sel = form.classification === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setForm({ ...form, classification: o.id })}
                  style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", cursor: "pointer", background: sel ? "#F4F6FF" : "#fff", border: sel ? `2px solid ${o.cor}` : "1.5px solid #E3E6EE", borderLeft: `6px solid ${o.cor}`, borderRadius: 12, padding: "9px 12px", fontFamily: "inherit" }}
                >
                  <span style={{ width: 18, height: 18, borderRadius: "50%", border: `2px solid ${o.cor}`, background: sel ? o.cor : "#fff", flexShrink: 0 }} />
                  <span>
                    <span style={{ display: "block", fontWeight: 700, fontSize: 14.5, color: o.cor }}>{o.nome}</span>
                    <span style={{ display: "block", fontSize: 12.5, color: MUTED }}>{o.desc}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Field>}

        {processTemplates.length > 0 && (
          <Field label="Modelo de processo (opcional)">
            <select style={styles.select} value={form.templateId} onChange={(e) => setForm({ ...form, templateId: e.target.value })}>
              <option value="">Nenhum — processo livre, como sempre</option>
              {processTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome} ({t.etapas.length} etapa{t.etapas.length === 1 ? "" : "s"})
                </option>
              ))}
            </select>
          </Field>
        )}

        <div style={styles.fieldsGrid}>
          <Field label="Setor inicial">
            <select
              style={styles.select}
              value={form.sectorId}
              onChange={(e) => setForm({ ...form, sectorId: e.target.value })}
              disabled={form.classification === "pessoal"}
            >
              <option value="">Sem setor</option>
              {setores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Prioridade">
            <select style={styles.select} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              {PRIORITIES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Responsável">
            <input style={styles.input} value={form.responsible} onChange={(e) => setForm({ ...form, responsible: e.target.value })} placeholder="Nome" list="colaboradores-datalist-modal" />
          </Field>
          <Field label="Prazo">
            <input type="date" style={styles.input} value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </Field>
          <Field label="Categoria">
            <input style={styles.input} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Opcional" />
          </Field>
        </div>

        <div style={styles.modalActions}>
          <button style={styles.secondaryBtn} onClick={onCancel}>
            Cancelar
          </button>
          <button style={{ ...styles.primaryBtn, background: corTipo, borderColor: corTipo, borderRadius: 12, flex: 1, opacity: creating ? 0.7 : 1 }} onClick={onCreate} disabled={!form.title.trim() || creating}>
            {creating ? "Criando…" : `Abrir processo ${nextNumber}`}
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}

function SectorsModal({ setores, onClose, onAdd, onRename, onDelete, onSetColor, onSetIcon }) {
  const [name, setName] = useState("");
  return (
    <div style={styles.modalOverlay} onClick={onClose}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <div>
            <div style={styles.modalStampLabel}>Fluxo de trabalho</div>
            <div style={{ ...styles.modalStamp, fontFamily: "'Nunito', serif", fontSize: 19.5 }}>Setores</div>
          </div>
          <button style={styles.iconBtn} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div style={styles.sectorList}>
          {setores.length === 0 && <div style={styles.emptySmall}>Nenhum setor ainda. Crie o primeiro abaixo.</div>}
          {setores.map((s, i) =>
            s.fixed ? (
              <div key={s.id} style={styles.sectorRowColumn}>
                <div style={styles.sectorRow}>
                  <span style={{ ...styles.dot, background: s.color || sectorColor(i) }} />
                  <span style={styles.fixedSectorName}>
                    <Lock size={11} /> {s.name}
                  </span>
                  <span style={styles.fixedSectorTag}>fixo</span>
                </div>
                <div style={styles.colorSwatchRow}>
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      style={{ ...styles.colorSwatch, background: c, outline: s.color === c ? `2px solid ${INK}` : "none" }}
                      onClick={() => onSetColor(s.id, c)}
                      title={c}
                    />
                  ))}
                </div>
                <div style={styles.colorSwatchRow}>
                  {SETOR_ICONES.map((ic) => (
                    <button
                      key={ic}
                      style={{ border: setorIcone(s) === ic ? `2px solid ${INK}` : "1px solid #E3E6EE", background: "#fff", borderRadius: 8, width: 30, height: 30, fontSize: 16, cursor: "pointer", padding: 0 }}
                      onClick={() => onSetIcon(s.id, ic)}
                      title="Escolher este ícone"
                    >
                      {ic}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div key={s.id} style={styles.sectorRowColumn}>
                <div style={styles.sectorRow}>
                  <span style={{ ...styles.dot, background: s.color || sectorColor(i) }} />
                  <input style={styles.sectorRowInput} value={s.name} onChange={(e) => onRename(s.id, e.target.value)} />
                  <ConfirmDeleteButton onConfirm={() => onDelete(s.id)} title="Remover setor" />
                </div>
                <div style={styles.colorSwatchRow}>
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      style={{ ...styles.colorSwatch, background: c, outline: s.color === c ? `2px solid ${INK}` : "none" }}
                      onClick={() => onSetColor(s.id, c)}
                      title={c}
                    />
                  ))}
                </div>
                <div style={styles.colorSwatchRow}>
                  {SETOR_ICONES.map((ic) => (
                    <button
                      key={ic}
                      style={{ border: setorIcone(s) === ic ? `2px solid ${INK}` : "1px solid #E3E6EE", background: "#fff", borderRadius: 8, width: 30, height: 30, fontSize: 16, cursor: "pointer", padding: 0 }}
                      onClick={() => onSetIcon(s.id, ic)}
                      title="Escolher este ícone"
                    >
                      {ic}
                    </button>
                  ))}
                </div>
              </div>
            )
          )}
        </div>

        <div style={styles.addEventRow}>
          <input
            style={styles.input}
            placeholder="Nome do novo setor (ex.: Financeiro)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && name.trim()) {
                onAdd(name);
                setName("");
              }
            }}
          />
          <button
            style={styles.addEventBtn}
            onClick={() => {
              if (name.trim()) {
                onAdd(name);
                setName("");
              }
            }}
          >
            <Plus size={14} /> Adicionar
          </button>
        </div>
      </div>
    </div>
  );
}

function ColaboradoresModal({ colaboradores, onClose, onAdd, onUpdate, onDelete }) {
  const [name, setName] = useState("");
  const [cargo, setCargo] = useState("");
  const [email, setEmail] = useState("");

  function submit() {
    if (!name.trim()) return;
    onAdd(name, cargo, email);
    setName("");
    setCargo("");
    setEmail("");
  }

  return (
    <div style={styles.modalOverlay} onClick={onClose}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <div>
            <div style={styles.modalStampLabel}>Cadastro</div>
            <div style={{ ...styles.modalStamp, fontFamily: "'Nunito', serif", fontSize: 19.5 }}>Colaboradores</div>
          </div>
          <button style={styles.iconBtn} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div style={styles.sectorList}>
          {colaboradores.length === 0 && <div style={styles.emptySmall}>Nenhum colaborador cadastrado ainda.</div>}
          {colaboradores.map((c) => (
            <div key={c.id} style={styles.colaboradorRow}>
              <UserCircle2 size={18} color={MUTED} />
              <input style={styles.sectorRowInput} value={c.name} onChange={(e) => onUpdate(c.id, { name: e.target.value })} placeholder="Nome" />
              <input
                style={{ ...styles.sectorRowInput, maxWidth: 100 }}
                value={c.cargo || ""}
                onChange={(e) => onUpdate(c.id, { cargo: e.target.value })}
                placeholder="Função"
              />
              <input
                style={{ ...styles.sectorRowInput, maxWidth: 150 }}
                value={c.email || ""}
                onChange={(e) => onUpdate(c.id, { email: e.target.value })}
                placeholder="E-mail"
                type="email"
              />
              <ConfirmDeleteButton onConfirm={() => onDelete(c.id)} title="Remover colaborador" />
            </div>
          ))}
        </div>

        <div style={styles.addEventRow}>
          <input style={styles.input} placeholder="Nome" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
          <input style={{ ...styles.input, maxWidth: 100 }} placeholder="Função" value={cargo} onChange={(e) => setCargo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
          <input
            style={{ ...styles.input, maxWidth: 150 }}
            placeholder="E-mail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
          <button style={styles.addEventBtn} onClick={submit}>
            <Plus size={14} /> Adicionar
          </button>
        </div>
        <div style={styles.attachHint}>
          <Mail size={11} style={{ verticalAlign: "middle" }} /> O e-mail é usado para abrir um rascunho de notificação quando um andamento é adicionado ou um prazo vence.
        </div>
      </div>
    </div>
  );
}

function QuickSearchModal({ processos, query, onQueryChange, onSelect, onClose }) {
  const q = query.trim().toLowerCase();

  // Fase E — além do processo por número/título, a busca rápida agora também
  // encontra documentos pelo nome do arquivo anexado, já que a Central de
  // Documentos usa o mesmo critério. Cada resultado de documento navega
  // direto pro andamento (seq) onde o arquivo foi anexado.
  const processResults = q
    ? processos.filter((p) => p.number.toLowerCase().includes(q) || p.title.toLowerCase().includes(q)).slice(0, 8)
    : [...processos].sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)).slice(0, 8);

  const docResults = [];
  if (q) {
    processos.forEach((p) => {
      (p.events || []).forEach((e) => {
        (e.attachments || []).forEach((a) => {
          if (a.name && a.name.toLowerCase().includes(q)) {
            docResults.push({ key: `${p.id}-${e.seq}-${a.id}`, processo: p, seq: e.seq, nome: a.name, tipo: a.type });
          }
        });
      });
    });
  }
  const docResultsLimited = docResults.slice(0, 6);

  // Ocorrências financeiras (Livro Caixa): busca por número OF-000012, título ou número do processo.
  // Cada resultado abre o processo ao qual a ocorrência está vinculada.
  const ocorrencias = useOcorrenciasLista(true);
  const ocResults = q
    ? ocorrencias.filter((o) => [o.codigo, o.titulo, o.processoNumero].join(" ").toLowerCase().includes(q)).slice(0, 6)
    : [];

  const firstResultId = processResults[0] ? processResults[0].id : null;

  return (
    <div style={styles.quickSearchOverlay} onClick={onClose}>
      <div style={styles.quickSearchBox} onClick={(e) => e.stopPropagation()}>
        <div style={styles.quickSearchInputRow}>
          <Search size={16} color={MUTED} />
          <input
            autoFocus
            style={styles.quickSearchInput}
            placeholder="Buscar processo por número/título ou documento por nome…"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && firstResultId) onSelect(firstResultId);
            }}
          />
          <button style={styles.iconBtn} onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div style={styles.quickSearchResults}>
          {processResults.length === 0 && docResultsLimited.length === 0 && ocResults.length === 0 && (
            <div style={styles.emptySmall}>Nenhum processo ou documento encontrado.</div>
          )}
          {processResults.map((p) => (
            <button key={p.id} style={styles.quickSearchResultRow} onClick={() => onSelect(p.id)}>
              <span style={{ ...styles.taskRowNumber, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
              <span style={styles.panelRowTitle}>{p.title}</span>
            </button>
          ))}
          {ocResults.map((o) => (
            <button key={o.id} style={styles.quickSearchResultRow} onClick={() => onSelect(o.processoId)}>
              <FileText size={13} />
              <span style={styles.panelRowTitle} title={o.titulo}>
                {o.codigo} — {o.titulo}
              </span>
              <span style={{ fontSize: 11, color: MUTED, marginLeft: "auto" }}>{o.processoNumero}</span>
            </button>
          ))}
          {docResultsLimited.map((d) => (
            <button key={d.key} style={styles.quickSearchResultRow} onClick={() => onSelect(d.processo.id, d.seq)}>
              {d.tipo === "image" ? <ImageIcon size={13} /> : <FileText size={13} />}
              <span style={styles.panelRowTitle} title={d.nome}>
                {d.nome}
              </span>
              <span style={{ fontSize: 11, color: MUTED, marginLeft: "auto" }}>{processNumberLabel(d.processo)}</span>
            </button>
          ))}
        </div>
        <div style={styles.quickSearchHint}>Ctrl+K (ou Cmd+K) abre esta busca de qualquer tela · Esc fecha</div>
      </div>
    </div>
  );
}

function AssuntosModal({ assuntos, onClose, onAdd, onRename, onDelete }) {
  const [name, setName] = useState("");
  return (
    <div style={styles.modalOverlay} onClick={onClose}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <div>
            <div style={styles.modalStampLabel}>Classificação</div>
            <div style={{ ...styles.modalStamp, fontFamily: "'Nunito', serif", fontSize: 19.5 }}>Assuntos</div>
          </div>
          <button style={styles.iconBtn} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div style={styles.sectorList}>
          {assuntos.length === 0 && <div style={styles.emptySmall}>Nenhum assunto cadastrado ainda.</div>}
          {assuntos.map((a) => (
            <div key={a.id} style={styles.sectorRow}>
              <input style={styles.sectorRowInput} value={a.name} onChange={(e) => onRename(a.id, e.target.value)} />
              <ConfirmDeleteButton onConfirm={() => onDelete(a.id)} title="Remover assunto" />
            </div>
          ))}
        </div>

        <div style={styles.addEventRow}>
          <input
            style={styles.input}
            placeholder="Nome do assunto (ex.: Manutenção predial)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && name.trim()) {
                onAdd(name);
                setName("");
              }
            }}
          />
          <button
            style={styles.addEventBtn}
            onClick={() => {
              if (name.trim()) {
                onAdd(name);
                setName("");
              }
            }}
          >
            <Plus size={14} /> Adicionar
          </button>
        </div>
      </div>
    </div>
  );
}

function UsersModal({ usuarios, onClose, onAdd, onUpdate, onDelete, onUnblock, onSendReset }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [resetEnviado, setResetEnviado] = useState({});
  const [senhaGerada, setSenhaGerada] = useState(null); // { nome, email, senha } do último cadastro feito

  async function submit() {
    if (!name.trim() || !email.trim()) return;
    setEnviando(true);
    setErro("");
    setSenhaGerada(null);
    const resultado = await onAdd(name, email);
    setEnviando(false);
    if (!resultado || !resultado.ok) {
      setErro((resultado && resultado.message) || "Não foi possível cadastrar.");
      return;
    }
    if (resultado.senhaTemporaria) {
      setSenhaGerada({ nome: name.trim(), email: email.trim(), senha: resultado.senhaTemporaria });
    }
    setName("");
    setEmail("");
  }

  return (
    <div style={styles.modalOverlay} onClick={onClose}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <div>
            <div style={styles.modalStampLabel}>Cadastro</div>
            <div style={{ ...styles.modalStamp, fontFamily: "'Nunito', serif", fontSize: 19.5 }}>Usuários</div>
          </div>
          <button style={styles.iconBtn} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div style={styles.attachHint}>
          O login é feito por e-mail e senha, protegido de verdade pelo Firebase. Ao cadastrar alguém aqui, o sistema gera uma senha
          temporária pra você passar pra pessoa (por WhatsApp, por exemplo) — o e-mail automático de redefinição às vezes não chega
          (bloqueado pelo provedor de e-mail), então a senha temporária é o jeito garantido.
        </div>

        {senhaGerada && (
          <div style={styles.senhaGeradaBox}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>
              Cadastro de {senhaGerada.nome} concluído — repassa isso pra pessoa:
            </div>
            <div>
              E-mail: <strong>{senhaGerada.email}</strong>
            </div>
            <div>
              Senha temporária: <strong style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 15 }}>{senhaGerada.senha}</strong>
            </div>
            <button style={{ ...styles.secondaryBtn, marginTop: 8 }} onClick={() => setSenhaGerada(null)}>
              Ok, já anotei
            </button>
          </div>
        )}

        <div style={styles.sectorList}>
          {usuarios.length === 0 && <div style={styles.emptySmall}>Nenhum usuário cadastrado ainda.</div>}
          {usuarios.map((u) => (
            <div key={u.id} style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 8 }}>
              <div style={styles.colaboradorRow}>
                <UserCircle2 size={18} color={u.blocked ? DANGER : u.role === "admin" ? ACCENT2 : MUTED} />
                <input style={styles.sectorRowInput} value={u.name} onChange={(e) => onUpdate(u.id, { name: e.target.value })} placeholder="Nome" />
                <span style={{ ...styles.sectorRowInput, maxWidth: 190, color: MUTED, display: "flex", alignItems: "center" }}>{u.email}</span>
                <button
                  style={{ ...styles.secondaryBtn, whiteSpace: "nowrap" }}
                  disabled={resetEnviado[u.id]}
                  onClick={async () => {
                    await onSendReset(u.email);
                    setResetEnviado({ ...resetEnviado, [u.id]: true });
                  }}
                  title="Manda um e-mail pra pessoa escolher uma senha nova (pode não chegar — veja acima)"
                >
                  {resetEnviado[u.id] ? "Link enviado" : "Redefinir senha"}
                </button>
                <ConfirmDeleteButton onConfirm={() => onDelete(u.id)} title="Remover usuário" />
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: 26, fontSize: 12.5, color: MUTED }}>
                <input type="checkbox" checked={u.role === "admin"} onChange={(e) => onUpdate(u.id, { role: e.target.checked ? "admin" : null })} />
                Administrador (acesso à tela de gerenciamento)
              </label>
              {u.blocked && (
                <div style={styles.blockedRowNote}>
                  <span>
                    🔒 Bloqueado{u.blockedReason ? ` — ${u.blockedReason}` : ""}
                  </span>
                  <button
                    style={styles.unblockBtn}
                    onClick={() => onUnblock(u.id)}
                  >
                    Desbloquear
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        <div style={styles.addEventRow}>
          <input style={styles.input} placeholder="Nome" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
          <input
            style={{ ...styles.input, maxWidth: 220 }}
            placeholder="E-mail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
          <button style={styles.addEventBtn} onClick={submit} disabled={enviando}>
            <Plus size={14} /> {enviando ? "Cadastrando..." : "Adicionar"}
          </button>
        </div>
        {erro && <div style={styles.attachErrorHint}>{erro}</div>}
      </div>
    </div>
  );
}

function StatusesModal({ statuses, allStatuses, sectorName, onClose, onAdd, onUpdate, onDelete }) {
  const [label, setLabel] = useState("");
  return (
    <div style={styles.modalOverlay} onClick={onClose}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <div>
            <div style={styles.modalStampLabel}>{sectorName ? `Fluxo de trabalho — ${sectorName}` : "Fluxo de trabalho"}</div>
            <div style={{ ...styles.modalStamp, fontFamily: "'Nunito', serif", fontSize: 19.5 }}>Status dos processos</div>
          </div>
          <button style={styles.iconBtn} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div style={styles.sectorList}>
          {statuses.map((s) => (
            <div key={s.id} style={styles.statusRow}>
              {s.fixed ? (
                <span style={styles.fixedSectorName}>
                  <Lock size={11} /> {s.label}
                </span>
              ) : (
                <input style={styles.sectorRowInput} value={s.label} onChange={(e) => onUpdate(s.id, { label: e.target.value })} />
              )}
              <div style={styles.colorSwatchRow}>
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c}
                    style={{ ...styles.colorSwatch, background: c, outline: s.color === c ? `2px solid ${INK}` : "none" }}
                    onClick={() => onUpdate(s.id, { color: c })}
                    title={c}
                  />
                ))}
              </div>
              {s.fixed ? (
                <span style={styles.fixedSectorTag}>fixo</span>
              ) : (
                <ConfirmDeleteButton onConfirm={() => onDelete(s.id)} title="Remover status" />
              )}
            </div>
          ))}
        </div>

        <div style={styles.statusesHint}>
          Os status fixos (usados pelo fluxo de orçamento e de decisão) têm o nome travado, mas a cor pode ser trocada.
        </div>

        <div style={styles.addEventRow}>
          <input
            style={styles.input}
            placeholder="Nome do novo status (ex.: Em revisão)"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && label.trim()) {
                onAdd(label);
                setLabel("");
              }
            }}
          />
          <button
            style={styles.addEventBtn}
            onClick={() => {
              if (label.trim()) {
                onAdd(label);
                setLabel("");
              }
            }}
          >
            <Plus size={14} /> Adicionar
          </button>
        </div>
      </div>
    </div>
  );
}

const fontImports = `
@import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&family=Tinos:ital,wght@0,400;0,700;1,400;1,700&family=Newsreader:ital,wght@0,400;0,500;0,600;1,400&family=Lora:ital,wght@0,400;0,500;0,600;1,400&family=Inter:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap');
`;

const printStyles = `
@media print {
  .no-print { display: none !important; }
}
`;

const layoutFixStyles = `
html, body { height: 100%; margin: 0; padding: 0; overflow-x: hidden; overscroll-behavior-x: none; touch-action: pan-y; }
#root { height: 100%; min-height: 100vh; overflow-x: hidden; }
/* Pedido do usuário: no celular, arrastar o dedo de lado na tela de detalhe
   do processo deixava a tela "esticar"/desalinhar pro lado (o efeito de
   "borracha" do navegador tentando rolar na horizontal, onde não existe
   nada pra rolar), voltando ao normal só quando soltava. touch-action:
   pan-y trava o gesto de arrastar só no sentido vertical, e
   overscroll-behavior-x corta esse esticamento mesmo que algo ainda tente
   rolar de lado. */
.rich-editor:empty:before { content: attr(data-placeholder); color: #8B93A3; pointer-events: none; }
.rich-content blockquote { margin: 4px 0; padding-left: 10px; border-left: 3px solid #DEDBCF; color: #4E6556; font-style: italic; }
.rich-content ul, .rich-content ol { margin: 4px 0; padding-left: 22px; }
.rich-content p { margin: 0 0 6px 0; }
.rich-content b, .rich-content strong { font-weight: 700; }
@keyframes urgentBlink {
  0%, 100% { background-color: #DC2626; color: #FFFFFF; }
  50% { background-color: #FFFFFF; color: #111318; }
}
.urgent-blink-row { animation: urgentBlink 0.7s ease-in-out infinite; }
.urgent-blink-row * { color: inherit !important; }
/* Item pedido pelo usuário: a Elia pediu pra tirar o piscar agressivo
   (vermelho/branco rápido) da aba dela. Trocado por um pulso suave, mais
   lento, numa cor de aviso — chama atenção sem ser cansativo de olhar. */
@keyframes eliaGentlePulse {
  0%, 100% { background-color: #FEF3C7; }
  50% { background-color: #FCD34D; }
}
.elia-attention { animation: eliaGentlePulse 2.4s ease-in-out infinite; }
`;

