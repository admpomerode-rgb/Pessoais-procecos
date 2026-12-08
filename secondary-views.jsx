// Telas secundárias do Livro de Processos (Aguardando, Arquivo, Lixeira,
// Demandas, Administrador, Acessos, Atividade, Desempenho) — carregadas sob
// demanda pelo arquivo principal via React.lazy, pra reduzir o tanto de
// JavaScript que o navegador baixa de uma vez só ao abrir o sistema.

import { useState } from "react";
import { Archive, ArchiveRestore, ChevronDown, ChevronLeft, ChevronRight, Clock, RefreshCw, Trash2 } from "lucide-react";
import {
  styles,
  ACCENT,
  BORDER,
  DANGER,
  INK,
  MUTED,
  SUCCESS_GREEN,
  WARNING_ORANGE,
  processNumberColor,
  processNumberLabel,
  sectorColorForId,
  sectorIndex,
  sectorLabel,
  statusMeta,
  statusPillStyle,
  htmlToPlainText,
  fmtDate,
  fmtDateTime,
  plainNumber,
  checklistPercentColor,
  formatDuration,
  deadlineInfo,
} from "./ui-shared";

export function AguardandoView({ processos, setores, onSelect }) {
  const ordenados = [...processos].sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
  return (
    <div style={styles.listViewWrap}>
      <div style={styles.archiveHeader}>
        <Clock size={16} color={MUTED} />
        <span style={styles.archiveHeaderTitle}>Aguardando execução</span>
      </div>
      <div style={{ ...styles.brandSub, padding: "0 4px 14px" }}>
        Processos novos que ainda não foram iniciados por ninguém. Assim que alguém abrir e adicionar o primeiro andamento, o
        processo passa a aparecer no quadro do setor.
      </div>
      {ordenados.length === 0 && (
        <div style={styles.tdEmpty}>Nenhum processo aguardando — tudo que existe já está em execução.</div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))", gap: 10, padding: "0 2px" }}>
        {ordenados.map((p) => {
          const corTipo = p.classification === "especial" ? DANGER : p.classification === "pessoal" ? SUCCESS_GREEN : "#12A150";
          return (
            <div
              key={p.id}
              onClick={() => onSelect(p.id)}
              style={{ background: "#fff", border: "1px solid #E3E6EE", borderLeft: `5px solid ${corTipo}`, borderRadius: 14, padding: "10px 12px", boxShadow: "0 1px 4px rgba(20,30,70,0.06)", cursor: "pointer", minWidth: 0 }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, fontSize: 13, color: corTipo, whiteSpace: "nowrap" }}>{processNumberLabel(p)}</span>
                <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 700, color: "#92400E", background: "#FEF3C7", borderRadius: 20, padding: "3px 9px" }}>⏳ Aguardando</span>
              </div>
              <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 600, fontSize: 15.5, lineHeight: 1.3, margin: "6px 0 8px", overflowWrap: "anywhere" }}>{p.title}</div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 12 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#F4F6FF", border: "1px solid #E3E6EE", borderRadius: 20, padding: "3px 10px" }}>
                  <span style={{ ...styles.dot, background: sectorColorForId(p.sectorId, setores), flexShrink: 0 }} /> {sectorLabel(p.sectorId, setores)}
                </span>
                <span style={{ color: MUTED, fontWeight: 600 }}>Criado em {p.createdAt ? new Date(p.createdAt).toLocaleDateString("pt-BR") : "—"}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ArchiveView({ processos, setores, statuses, onSelect, onUnarchive }) {
  return (
    <div style={styles.listViewWrap}>
      <div style={styles.archiveHeader}>
        <Archive size={16} color={MUTED} />
        <span style={styles.archiveHeaderTitle}>Processos arquivados</span>
      </div>
      <table style={styles.table}>
        <thead>
          <tr>
            <th style={styles.th}>Número</th>
            <th style={styles.th}>Título</th>
            <th style={styles.th}>Status</th>
            <th style={styles.th}>Setor</th>
            <th style={styles.th}></th>
          </tr>
        </thead>
        <tbody>
          {processos.length === 0 && (
            <tr>
              <td style={styles.tdEmpty} colSpan={5}>
                Nenhum processo arquivado ainda.
              </td>
            </tr>
          )}
          {processos.map((p) => {
            const meta = statusMeta(p.status, statuses);
            const idx = sectorIndex(p.sectorId, setores);
            return (
              <tr key={p.id} style={styles.tr}>
                <td style={styles.tdMono} onClick={() => onSelect(p.id)}>
                  {processNumberLabel(p)}
                </td>
                <td style={styles.td} onClick={() => onSelect(p.id)}>
                  {p.title}
                </td>
                <td style={styles.td} onClick={() => onSelect(p.id)}>
                  <span style={statusPillStyle(meta)}>
                    <span style={{ ...styles.dot, background: meta.color }} /> {meta.label}
                  </span>
                </td>
                <td style={styles.td} onClick={() => onSelect(p.id)}>
                  <span style={styles.statusPill}>
                    <span style={{ ...styles.dot, background: sectorColorForId(p.sectorId, setores) }} /> {sectorLabel(p.sectorId, setores)}
                  </span>
                </td>
                <td style={styles.td}>
                  <button
                    style={styles.secondaryBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      onUnarchive(p.id);
                    }}
                  >
                    <ArchiveRestore size={13} /> Desarquivar
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TrashRow({ p, onRestore, onDeleteForever }) {
  const [confirming, setConfirming] = useState(false);
  const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
  const daysLeft = Math.max(0, Math.ceil((THIRTY_DAYS - (Date.now() - new Date(p.deletedAt).getTime())) / (24 * 60 * 60 * 1000)));
  return (
    <tr style={styles.tr}>
      <td style={styles.tdMono}>{processNumberLabel(p)}</td>
      <td style={styles.td}>{p.title}</td>
      <td style={styles.td}>Excluído em {fmtDate(p.deletedAt)}</td>
      <td style={styles.td}>{daysLeft > 0 ? `Some de vez em ${daysLeft}d` : "Será removido em breve"}</td>
      <td style={styles.td}>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button style={styles.secondaryBtn} onClick={() => onRestore(p.id)}>
            <ArchiveRestore size={13} /> Restaurar
          </button>
          {confirming ? (
            <span style={styles.confirmDeleteGroup}>
              <button style={styles.confirmDeleteYes} onClick={() => onDeleteForever(p.id)}>
                Confirmar
              </button>
              <button style={styles.confirmDeleteNo} onClick={() => setConfirming(false)}>
                Cancelar
              </button>
            </span>
          ) : (
            <button style={{ ...styles.secondaryBtn, color: DANGER }} onClick={() => setConfirming(true)}>
              <Trash2 size={13} /> Excluir de vez
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

export function TrashView({ processos, onRestore, onDeleteForever }) {
  return (
    <div style={styles.listViewWrap}>
      <div style={styles.archiveHeader}>
        <Trash2 size={16} color={MUTED} />
        <span style={styles.archiveHeaderTitle}>Lixeira</span>
      </div>
      <div style={styles.attachHint}>Processos excluídos ficam aqui por 30 dias antes de serem apagados de vez. Dá pra restaurar a qualquer momento.</div>
      <table style={styles.table}>
        <thead>
          <tr>
            <th style={styles.th}>Número</th>
            <th style={styles.th}>Título</th>
            <th style={styles.th}>Excluído em</th>
            <th style={styles.th}>Prazo na lixeira</th>
            <th style={styles.th}></th>
          </tr>
        </thead>
        <tbody>
          {processos.length === 0 && (
            <tr>
              <td style={styles.tdEmpty} colSpan={5}>
                A lixeira está vazia.
              </td>
            </tr>
          )}
          {processos.map((p) => (
            <TrashRow key={p.id} p={p} onRestore={onRestore} onDeleteForever={onDeleteForever} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DemandasView({ processos, colaboradores, usuarios, lastSeenByUser, onSelect, onComprometer }) {
  const now = Date.now();
  const [expandedId, setExpandedId] = useState(null);
  const [comprometendoKey, setComprometendoKey] = useState(null); // `${processoId}-${seq}`
  const [comprometerData, setComprometerData] = useState("");

  // Item pedido pelo usuário: "lido" agora é uma confirmação ATIVA — a pessoa
  // precisa clicar em "Já vi, vou resolver até..." e assumir um prazo. Só
  // abrir o processo (controle passivo de antes) não conta mais como visto,
  // porque isso não gerava nenhuma ação de verdade.
  function eventoFoiConfirmado(e) {
    return !!e.compromissoAssumidoEm;
  }

  const grouped = colaboradores.map((c) => {
    const rows = [];
    processos.forEach((p) => {
      if (p.archived) return;
      p.events.forEach((e) => {
        if (
          e.kind === "evento" &&
          e.assignedToId === c.id &&
          e.status !== "realizado" &&
          e.status !== "nao_sera_realizado" &&
          e.status !== "nao_realizado"
        ) {
          // Item pedido pelo usuário: se já existe uma resposta registrada
          // pra esse andamento (alguém respondeu de fato), ele sai da lista
          // de demandas — não faz sentido continuar "pendente" se já foi
          // respondido, mesmo que ninguém tenha marcado status de conclusão.
          const jaTemResposta = p.events.some((resp) => resp.replyTo === e.seq);
          if (jaTemResposta) return;
          rows.push({ p, e, lida: eventoFoiConfirmado(e) });
        }
      });
    });
    const sortFn = (a, b) => {
      if (a.e.deadline && b.e.deadline) return new Date(a.e.deadline) - new Date(b.e.deadline);
      if (a.e.deadline) return -1;
      if (b.e.deadline) return 1;
      return new Date(b.e.date) - new Date(a.e.date);
    };
    const naoLidas = rows.filter((r) => !r.lida).sort(sortFn);
    const lidas = rows.filter((r) => r.lida).sort(sortFn);
    const vencidos = rows.filter((r) => r.e.deadline && new Date(r.e.deadline).getTime() < now).length;
    return { colaborador: c, rows, naoLidas, lidas, vencidos };
  });

  const withActivity = grouped.filter((g) => g.rows.length > 0).sort((a, b) => b.vencidos - a.vencidos);

  function renderRow({ p, e }, blink, mostrarConfirmar) {
    const info = e.deadline ? deadlineInfo(e.deadline, now) : null;
    // Item pedido pelo usuário: sem prazo definido, mostra há quantos dias
    // está parado, em vez de só "Sem prazo" — cria alguma pressão visual
    // mesmo sem data limite formal.
    const diasParado = !e.deadline ? Math.floor((now - new Date(e.date).getTime()) / (24 * 60 * 60 * 1000)) : null;
    return (
      <div key={p.id + "-" + e.seq} style={{ marginBottom: 4 }}>
        <button style={styles.panelRow} className={blink ? "elia-attention" : undefined} onClick={() => onSelect(p.id, e.seq)}>
          <span style={{ ...styles.taskRowNumber, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
          <span style={styles.panelRowTitle}>{htmlToPlainText(e.description) || "(sem descrição)"}</span>
          {info ? (
            <span style={info.overdue ? styles.deadlineTagOverdue : info.urgent ? styles.deadlineTagUrgent : styles.deadlineTag}>
              {fmtDateTime(e.deadline)} — {info.label}
            </span>
          ) : (
            <span style={diasParado >= 7 ? styles.deadlineTagOverdue : diasParado >= 3 ? styles.deadlineTagUrgent : styles.deadlineTag}>
              {diasParado === 0 ? "Demandado hoje" : `Demandado há ${diasParado} dia${diasParado !== 1 ? "s" : ""}`}
            </span>
          )}
          {e.compromissoData && <span style={styles.deadlineTag}>Comprometido até {fmtDate(e.compromissoData)}</span>}
        </button>
        {mostrarConfirmar && (() => {
          const key = `${p.id}-${e.seq}`;
          return comprometendoKey === key ? (
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px" }}>
              <input
                type="date"
                style={{ ...styles.filterChip, padding: "5px 10px" }}
                value={comprometerData}
                onChange={(ev) => setComprometerData(ev.target.value)}
              />
              <button
                style={styles.fulfillmentBtnActive}
                onClick={() => {
                  onComprometer(p.id, e.seq, comprometerData);
                  setComprometendoKey(null);
                  setComprometerData("");
                }}
              >
                Confirmar
              </button>
              <button style={styles.fulfillmentBtn} onClick={() => setComprometendoKey(null)}>
                Cancelar
              </button>
            </div>
          ) : (
            <button
              className="no-print"
              style={{ ...styles.fulfillmentBtn, margin: "4px 0 8px 10px" }}
              onClick={() => {
                setComprometendoKey(key);
                setComprometerData("");
              }}
            >
              Já vi — vou resolver até...
            </button>
          );
        })()}
      </div>
    );
  }

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeTitle}>Demandas por colaborador</div>
      <div style={styles.brandSub}>Andamentos ainda não resolvidos, demandados a cada colaborador — com destaque para os prazos já vencidos. Clique num item pra ir direto até ele.</div>

      {withActivity.length === 0 && (
        <div style={{ ...styles.emptySmall, marginTop: 16 }}>Nenhum andamento pendente foi demandado a alguém no momento.</div>
      )}

      <div style={{ marginTop: 16 }}>
        {withActivity.map(({ colaborador: c, rows, naoLidas, lidas, vencidos }) => (
          <div key={c.id} style={styles.desempenhoCard}>
            <button
              style={styles.desempenhoCardHeader}
              className={c.name && c.name.toLowerCase().includes("elia") && naoLidas.length > 0 ? "elia-attention" : undefined}
              onClick={() => setExpandedId(expandedId === c.id ? null : c.id)}
            >
              <span style={styles.desempenhoName}>{c.name}</span>
              <span style={styles.desempenhoCounts}>
                {rows.length} pendente{rows.length > 1 ? "s" : ""}
                {vencidos > 0 && (
                  <>
                    {" · "}
                    <span style={{ color: DANGER, fontWeight: 700 }}>{vencidos} vencido{vencidos > 1 ? "s" : ""}</span>
                  </>
                )}
              </span>
            </button>
            {expandedId === c.id && (
              <div style={styles.desempenhoRowsWrap}>
                {naoLidas.length > 0 && (
                  <>
                    <div style={styles.demandasSubgroupLabel}>Sem compromisso assumido ({naoLidas.length})</div>
                    {naoLidas.map((r) => renderRow(r, c.name && c.name.toLowerCase().includes("elia"), true))}
                  </>
                )}
                {lidas.length > 0 && (
                  <>
                    <div style={styles.demandasSubgroupLabel}>Compromisso assumido ({lidas.length})</div>
                    {lidas.map((r) => renderRow(r, false, false))}
                  </>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminView({
  processos,
  usuarios,
  colaboradores,
  setores,
  onSelect,
  emailLog,
  accessLog,
  clickCounts,
  onFixNumbering,
  firebaseConfig,
  currentUserEmail,
  onManageStatuses,
  onManageSectors,
  onManageAssuntos,
  onManageColaboradores,
  onManageUsers,
}) {
  const [periodo, setPeriodo] = useState("mes");
  const [expandido, setExpandido] = useState(null); // 'setores' | 'usuarios' | 'colaboradores' | null
  const hasFinalDecision = (p) => p.events.some((e) => e.kind === "decisao" && e.decisionType === "final");
  const solicitacoesDesbloqueio = processos.filter((p) => p.unlockRequestForUserId && !hasFinalDecision(p));
  const solicitacoesAparelho = processos.filter((p) => p.deviceRequestForUserId && !hasFinalDecision(p));

  // Item 1 (lote 1): contador de andamentos adicionados, com filtro por período,
  // e contagem separada de decisões intermediárias/finais, respostas e prazos.
  function inicioDoPeriodo(periodo, agora) {
    const d = new Date(agora);
    if (periodo === "semana") {
      const diaSemana = d.getDay();
      d.setDate(d.getDate() - diaSemana);
      d.setHours(0, 0, 0, 0);
      return d;
    }
    if (periodo === "mes") {
      return new Date(d.getFullYear(), d.getMonth(), 1);
    }
    if (periodo === "trimestre") {
      const trimestreAtual = Math.floor(d.getMonth() / 3);
      return new Date(d.getFullYear(), trimestreAtual * 3, 1);
    }
    // ano
    return new Date(d.getFullYear(), 0, 1);
  }

  const agora = new Date();
  const inicio = inicioDoPeriodo(periodo, agora);
  const todosEventos = [];
  processos.forEach((p) => {
    (p.events || []).forEach((e) => {
      if (!e.auto && e.kind !== "vencimento" && e.date && new Date(e.date) >= inicio) {
        todosEventos.push(e);
      }
    });
  });

  const totalAndamentos = todosEventos.length;
  const decisoesIntermediarias = todosEventos.filter((e) => e.kind === "decisao" && e.decisionType === "intermediaria").length;
  const decisoesFinais = todosEventos.filter((e) => e.kind === "decisao" && e.decisionType === "final").length;
  const respostas = todosEventos.filter((e) => e.replyTo != null).length;
  const comPrazo = todosEventos.filter((e) => e.deadline);
  const prazosCumpridos = comPrazo.filter((e) => e.status === "realizado" && !e.lateCompletionNotified).length;
  const prazosNaoCumpridos = comPrazo.filter(
    (e) => e.lateCompletionNotified || (e.status !== "realizado" && new Date(e.deadline) < agora)
  ).length;

  const periodoLabel = { semana: "Esta semana", mes: "Este mês", trimestre: "Este trimestre", ano: "Este ano" }[periodo];

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeTitle}>Administrador</div>
      <div style={styles.brandSub}>Tela de gerenciamento — só você (administrador) consegue ver isso.</div>

      <div style={{ ...styles.timelineTitle, marginTop: 20 }}>Contador de andamentos</div>
      <div style={{ display: "flex", gap: 6, marginBottom: 12, flexWrap: "wrap" }}>
        {[
          ["semana", "Semana"],
          ["mes", "Mês"],
          ["trimestre", "Trimestre"],
          ["ano", "Ano"],
        ].map(([id, label]) => (
          <button
            key={id}
            style={periodo === id ? styles.fulfillmentBtnActive : styles.fulfillmentBtn}
            onClick={() => setPeriodo(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        style={{
          background: ACCENT,
          borderRadius: 12,
          padding: "18px 20px",
          color: "#fff",
          marginBottom: 12,
        }}
      >
        <div style={{ fontSize: 12.5, opacity: 0.85 }}>{periodoLabel}</div>
        <div style={{ fontSize: 32, fontWeight: 700, fontFamily: "'Fraunces', serif" }}>{totalAndamentos}</div>
        <div style={{ fontSize: 12.5, opacity: 0.85 }}>andamento{totalAndamentos !== 1 ? "s" : ""} adicionado{totalAndamentos !== 1 ? "s" : ""}</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {[
          ["Decisões intermediárias", decisoesIntermediarias, ACCENT],
          ["Decisões finais", decisoesFinais, ACCENT],
          ["Respostas de andamentos", respostas, ACCENT],
          ["Prazos cumpridos", prazosCumpridos, SUCCESS_GREEN],
          ["Prazos não cumpridos", prazosNaoCumpridos, DANGER],
        ].map(([label, valor, cor]) => (
          <div key={label} style={{ background: "rgba(0,0,0,0.03)", borderRadius: 10, padding: "12px 14px" }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: cor, fontFamily: "'Fraunces', serif" }}>{valor}</div>
            <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>{label}</div>
          </div>
        ))}
      </div>

      <div style={{ ...styles.timelineTitle, marginTop: 20 }}>Manutenção</div>
      <div style={styles.brandSub}>
        Se algum processo ficou com número duplicado ou fora de sequência, use o botão abaixo pra corrigir — ele renumera tudo em
        ordem exata de criação, por ano, e ajusta o próximo número a ser usado.
      </div>
      <div style={{ ...styles.attachHint, marginTop: 8, marginBottom: 8 }}>
        <strong>Por que isso acontece de vez em quando:</strong> o número de cada processo é reservado assim que a criação começa. Se
        o processo em si não chegar a salvar depois disso (por exemplo, uma queda de conexão bem naquele instante), esse número fica
        "queimado" — ninguém vai usá-lo, e a sequência pula ele. Isso também acontece quando um processo é excluído de vez. Não é sinal
        de bug ativo: é o próprio sistema sendo cauteloso pra nunca duplicar um número por engano. Se algum dia aparecerem dois
        processos com o número duplicado (não só um pulo na sequência), aí sim é bug — me avise.
      </div>
      <button style={{ ...styles.secondaryBtn, marginTop: 8 }} onClick={onFixNumbering}>
        <RefreshCw size={13} /> Corrigir numeração dos processos
      </button>

      <div style={{ ...styles.timelineTitle, marginTop: 20 }}>Cadastros e gerenciamento</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
        <button style={styles.secondaryBtn} onClick={onManageStatuses}>
          Gerenciar Status
        </button>
        <button style={styles.secondaryBtn} onClick={onManageSectors}>
          Gerenciar Setores
        </button>
        <button style={styles.secondaryBtn} onClick={onManageAssuntos}>
          Gerenciar Assuntos
        </button>
        <button style={styles.secondaryBtn} onClick={onManageColaboradores}>
          Gerenciar Colaboradores
        </button>
        <button style={styles.secondaryBtn} onClick={onManageUsers}>
          Gerenciar Usuários
        </button>
      </div>

      <div style={{ ...styles.timelineTitle, marginTop: 20 }}>🔥 Painel Gerencial</div>
      <div style={{ marginTop: 8 }}>
        <div style={styles.panelRow}>
          <span style={styles.panelRowTitle}>Projeto</span>
          <span style={{ ...styles.taskRowNumber, fontFamily: "monospace" }}>{firebaseConfig?.projectId || "—"}</span>
        </div>
        <div style={styles.panelRow}>
          <span style={styles.panelRowTitle}>Usuário conectado</span>
          <span style={styles.panelRowTitle}>{currentUserEmail || "—"}</span>
        </div>

        <div style={{ ...styles.brandSub, fontWeight: 600, marginTop: 14, marginBottom: 4 }}>Registros salvos (clique pra ver quais são)</div>

        <button style={styles.panelRow} onClick={() => setExpandido(expandido === "setores" ? null : "setores")}>
          <span style={styles.panelRowTitle}>Setores</span>
          <span style={{ ...styles.taskRowNumber, fontFamily: "monospace" }}>{(setores || []).length}</span>
        </button>
        {expandido === "setores" && (
          <div style={{ padding: "4px 0 8px 14px", display: "flex", flexWrap: "wrap", gap: 6 }}>
            {(setores || []).map((s) => (
              <span key={s.id} style={styles.filterChip}>
                {s.name}
              </span>
            ))}
          </div>
        )}

        <button style={styles.panelRow} onClick={() => setExpandido(expandido === "usuarios" ? null : "usuarios")}>
          <span style={styles.panelRowTitle}>Usuários</span>
          <span style={{ ...styles.taskRowNumber, fontFamily: "monospace" }}>{(usuarios || []).length}</span>
        </button>
        {expandido === "usuarios" && (
          <div style={{ padding: "4px 0 8px 14px", display: "flex", flexWrap: "wrap", gap: 6 }}>
            {(usuarios || []).map((u) => (
              <span key={u.id} style={styles.filterChip}>
                {u.name}
                {u.role === "admin" ? " (admin)" : ""}
              </span>
            ))}
          </div>
        )}

        <button style={styles.panelRow} onClick={() => setExpandido(expandido === "colaboradores" ? null : "colaboradores")}>
          <span style={styles.panelRowTitle}>Colaboradores</span>
          <span style={{ ...styles.taskRowNumber, fontFamily: "monospace" }}>{(colaboradores || []).length}</span>
        </button>
        {expandido === "colaboradores" && (
          <div style={{ padding: "4px 0 8px 14px", display: "flex", flexWrap: "wrap", gap: 6 }}>
            {(colaboradores || []).map((c) => (
              <span key={c.id} style={styles.filterChip}>
                {c.name}
              </span>
            ))}
          </div>
        )}

        <div style={styles.panelRow}>
          <span style={styles.panelRowTitle}>Processos</span>
          <span style={{ ...styles.taskRowNumber, fontFamily: "monospace" }}>{processos.length}</span>
        </div>
        <div style={styles.panelRow}>
          <span style={styles.panelRowTitle}>Andamentos (todos os processos)</span>
          <span style={{ ...styles.taskRowNumber, fontFamily: "monospace" }}>{processos.reduce((s, p) => s + (p.events || []).length, 0)}</span>
        </div>
        <div style={styles.panelRow}>
          <span style={styles.panelRowTitle}>Acessos registrados</span>
          <span style={{ ...styles.taskRowNumber, fontFamily: "monospace" }}>{(accessLog || []).length}</span>
        </div>
        <div style={styles.attachHint}>Pra ver quem acessou e quando, vá na tela "Acessos" na barra lateral.</div>
        <div style={styles.panelRow}>
          <span style={styles.panelRowTitle}>E-mails registrados</span>
          <span style={{ ...styles.taskRowNumber, fontFamily: "monospace" }}>{(emailLog || []).length}</span>
        </div>
        <div style={styles.attachHint}>Tela dedicada de e-mails ainda não existe — fica pra uma próxima etapa.</div>

        <div style={{ ...styles.brandSub, fontWeight: 600, marginTop: 14, marginBottom: 4 }}>Limites do plano gratuito (Spark)</div>
        <div style={styles.panelRow}>
          <span style={styles.panelRowTitle}>Armazenamento total do Firestore</span>
          <span style={{ ...styles.taskRowNumber, fontFamily: "monospace" }}>1 GB</span>
        </div>
        <div style={styles.panelRow}>
          <span style={styles.panelRowTitle}>Leituras de documentos</span>
          <span style={{ ...styles.taskRowNumber, fontFamily: "monospace" }}>50.000 / dia</span>
        </div>
        <div style={styles.panelRow}>
          <span style={styles.panelRowTitle}>Escritas de documentos</span>
          <span style={{ ...styles.taskRowNumber, fontFamily: "monospace" }}>20.000 / dia</span>
        </div>
        <a
          href={`https://console.firebase.google.com/project/${firebaseConfig?.projectId || ""}/overview`}
          target="_blank"
          rel="noreferrer"
          style={{ ...styles.secondaryBtn, marginTop: 10, display: "inline-flex", textDecoration: "none" }}
        >
          Abrir console do Firebase ↗
        </a>
      </div>

      <div style={{ ...styles.timelineTitle, marginTop: 20 }}>Solicitações de desbloqueio pendentes ({solicitacoesDesbloqueio.length})</div>
      {solicitacoesDesbloqueio.length === 0 && <div style={styles.emptySmall}>Nenhuma no momento.</div>}
      {solicitacoesDesbloqueio.map((p) => (
        <button key={p.id} style={styles.panelRow} onClick={() => onSelect(p.id)}>
          <span style={{ ...styles.taskRowNumber, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
          <span style={styles.panelRowTitle}>{p.title}</span>
        </button>
      ))}

      <div style={{ ...styles.timelineTitle, marginTop: 20 }}>Solicitações de novo aparelho pendentes ({solicitacoesAparelho.length})</div>
      {solicitacoesAparelho.length === 0 && <div style={styles.emptySmall}>Nenhuma no momento.</div>}
      {solicitacoesAparelho.map((p) => (
        <button key={p.id} style={styles.panelRow} onClick={() => onSelect(p.id)}>
          <span style={{ ...styles.taskRowNumber, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
          <span style={styles.panelRowTitle}>{p.title}</span>
        </button>
      ))}
    </div>
  );
}

export function ConfiguracoesView({ onManageStatuses, onManageSectors, onManageAssuntos, onManageColaboradores, onManageUsers }) {
  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeTitle}>Configurações</div>
      <div style={styles.brandSub}>Cadastros do sistema — só você (administrador) consegue ver isso.</div>

      <div style={{ ...styles.timelineTitle, marginTop: 20 }}>Cadastros e gerenciamento</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
        <button style={styles.secondaryBtn} onClick={onManageStatuses}>
          Gerenciar Status
        </button>
        <button style={styles.secondaryBtn} onClick={onManageSectors}>
          Gerenciar Setores
        </button>
        <button style={styles.secondaryBtn} onClick={onManageAssuntos}>
          Gerenciar Assuntos
        </button>
        <button style={styles.secondaryBtn} onClick={onManageColaboradores}>
          Gerenciar Colaboradores
        </button>
        <button style={styles.secondaryBtn} onClick={onManageUsers}>
          Gerenciar Usuários
        </button>
      </div>

      <div style={{ ...styles.attachHint, marginTop: 20 }}>
        Status técnico do sistema (Firebase, contagem de registros) mudou de lugar — agora fica na tela "Administrador", no Painel
        Gerencial.
      </div>
    </div>
  );
}

function inicioDoPeriodoAtividade(periodo, dataEspecifica) {
  const agora = new Date();
  if (periodo === "data") {
    const d = new Date(dataEspecifica + "T00:00:00");
    const fim = new Date(dataEspecifica + "T23:59:59.999");
    return [d, fim];
  }
  if (periodo === "hoje") {
    const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
    return [d, agora];
  }
  if (periodo === "ontem") {
    const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 1);
    const fim = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 0, 0, 0, -1);
    return [d, fim];
  }
  if (periodo === "7dias") {
    const d = new Date(agora);
    d.setDate(d.getDate() - 7);
    return [d, agora];
  }
  if (periodo === "30dias") {
    const d = new Date(agora);
    d.setDate(d.getDate() - 30);
    return [d, agora];
  }
  return null; // "tudo"
}

function PeriodoFilterRow({ periodo, setPeriodo, dataEspecifica, setDataEspecifica }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginBottom: 14 }}>
      {[
        ["hoje", "Hoje"],
        ["ontem", "Ontem"],
        ["7dias", "Últimos 7 dias"],
        ["30dias", "Últimos 30 dias"],
        ["tudo", "Tudo"],
      ].map(([id, label]) => (
        <button key={id} style={periodo === id ? styles.filterChipActive : styles.filterChip} onClick={() => setPeriodo(id)}>
          {label}
        </button>
      ))}
      <input
        type="date"
        style={{ ...styles.filterChip, padding: "5px 10px" }}
        value={dataEspecifica}
        onChange={(e) => {
          setDataEspecifica(e.target.value);
          if (e.target.value) setPeriodo("data");
        }}
      />
    </div>
  );
}

export function AcessosView({ accessLog, onSelect }) {
  const [expandedId, setExpandedId] = useState(null);
  const [visibleCount, setVisibleCount] = useState(30);
  const [periodo, setPeriodo] = useState("hoje");
  const [dataEspecifica, setDataEspecifica] = useState("");

  const range = inicioDoPeriodoAtividade(periodo, dataEspecifica);
  const filtrado = range ? accessLog.filter((s) => { const d = new Date(s.loginAt); return d >= range[0] && d <= range[1]; }) : accessLog;
  const sorted = [...filtrado].sort((a, b) => new Date(b.loginAt) - new Date(a.loginAt));
  const visible = sorted.slice(0, visibleCount);
  const hasMore = sorted.length > visibleCount;

  // Item pedido pelo usuário: navegação dia a dia (setas) pra andar pelo
  // calendário sem precisar reabrir o seletor de data toda vez.
  function mudarDia(delta) {
    const base = dataEspecifica ? new Date(dataEspecifica + "T00:00:00") : new Date();
    base.setDate(base.getDate() + delta);
    const iso = base.toISOString().slice(0, 10);
    setDataEspecifica(iso);
    setPeriodo("data");
  }

  // Item pedido pelo usuário: índice de % de acesso por pessoa — de quantos
  // dias do período ela realmente entrou no sistema pelo menos uma vez.
  const indiceAcesso = (() => {
    if (!range) return null; // "Tudo" não tem um total de dias fixo pra comparar
    const diasNoPeriodo = Math.max(1, Math.ceil((range[1] - range[0]) / (24 * 60 * 60 * 1000)) + 1);
    const porUsuario = {};
    filtrado.forEach((s) => {
      const diaChave = new Date(s.loginAt).toISOString().slice(0, 10);
      if (!porUsuario[s.userName]) porUsuario[s.userName] = new Set();
      porUsuario[s.userName].add(diaChave);
    });
    return Object.entries(porUsuario)
      .map(([nome, dias]) => ({ nome, diasAcessados: dias.size, percentual: Math.min(100, Math.round((dias.size / diasNoPeriodo) * 100)) }))
      .sort((a, b) => b.percentual - a.percentual);
  })();

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeTitle}>Acessos ao sistema</div>
      <div style={styles.brandSub}>Quando cada usuário entrou, por quanto tempo ficou e quais processos olhou naquele acesso.</div>
      <div style={{ marginTop: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <button style={styles.iconBtn} onClick={() => mudarDia(-1)} title="Dia anterior">
            <ChevronLeft size={16} />
          </button>
          <button style={styles.iconBtn} onClick={() => mudarDia(1)} title="Dia seguinte">
            <ChevronRight size={16} />
          </button>
          {periodo === "data" && dataEspecifica && <span style={styles.brandSub}>Vendo: {fmtDate(dataEspecifica)}</span>}
        </div>
        <PeriodoFilterRow periodo={periodo} setPeriodo={setPeriodo} dataEspecifica={dataEspecifica} setDataEspecifica={setDataEspecifica} />

        {indiceAcesso && indiceAcesso.length > 0 && (
          <div style={{ ...styles.desempenhoCard, marginBottom: 16, padding: 14 }}>
            <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8 }}>Índice de acesso no período</div>
            {indiceAcesso.map((u) => (
              <div key={u.nome} style={{ marginBottom: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 3 }}>
                  <span>{u.nome}</span>
                  <span>
                    {u.percentual}% ({u.diasAcessados} dia{u.diasAcessados !== 1 ? "s" : ""})
                  </span>
                </div>
                <div style={{ height: 6, background: BORDER, borderRadius: 3, overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${u.percentual}%`,
                      height: "100%",
                      background: u.percentual >= 70 ? SUCCESS_GREEN : u.percentual >= 30 ? WARNING_ORANGE : DANGER,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {visible.length === 0 && <div style={styles.emptySmall}>Nenhum acesso registrado nesse período.</div>}
        {visible.map((s) => {
          const durationMs = Math.max(0, new Date(s.lastActiveAt).getTime() - new Date(s.loginAt).getTime());
          const viewed = [...(s.viewedProcessos || [])].sort((a, b) => new Date(b.viewedAt) - new Date(a.viewedAt));
          return (
            <div key={s.id} style={styles.desempenhoCard}>
              <button style={styles.desempenhoCardHeader} onClick={() => setExpandedId(expandedId === s.id ? null : s.id)}>
                <span style={styles.desempenhoName}>{s.userName}</span>
                <span style={styles.desempenhoCounts}>
                  {fmtDateTime(s.loginAt)} · ficou {formatDuration(durationMs)} · viu {viewed.length} processo{viewed.length !== 1 ? "s" : ""}
                </span>
              </button>
              {expandedId === s.id && (
                <div style={styles.desempenhoRowsWrap}>
                  {viewed.length === 0 && <div style={styles.emptySmall}>Não abriu nenhum processo neste acesso.</div>}
                  {viewed.map((v) => (
                    <button key={v.id} style={styles.panelRow} onClick={() => onSelect(v.id)}>
                      <span style={styles.taskRowNumber}>{v.number}</span>
                      <span style={styles.panelRowTitle}>{v.title}</span>
                      <span style={styles.deadlineTag}>{fmtDateTime(v.viewedAt)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {hasMore && (
          <button className="no-print" style={styles.loadMoreBtn} onClick={() => setVisibleCount((n) => n + 30)}>
            <ChevronDown size={14} /> Carregar mais ({sorted.length - visibleCount} restantes)
          </button>
        )}
      </div>
    </div>
  );
}

export function AtividadeView({ processos, onSelect }) {
  const [visibleCount, setVisibleCount] = useState(30);
  const [periodo, setPeriodo] = useState("tudo");
  const [dataEspecifica, setDataEspecifica] = useState("");

  const rows = [];
  processos.forEach((p) => {
    p.events.forEach((e) => {
      rows.push({ p, e });
    });
  });
  const range = inicioDoPeriodoAtividade(periodo, dataEspecifica);
  const rowsFiltradas = range ? rows.filter(({ e }) => { const d = new Date(e.date); return d >= range[0] && d <= range[1]; }) : rows;
  rowsFiltradas.sort((a, b) => new Date(b.e.date) - new Date(a.e.date));
  const visible = rowsFiltradas.slice(0, visibleCount);
  const hasMore = rowsFiltradas.length > visibleCount;

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={{ ...styles.sectorsHomeTitle, fontSize: 22 }}>Atividade recente</div>
      <div style={{ ...styles.brandSub, fontSize: 13.5 }}>As últimas mudanças em todos os processos juntos, mais recente primeiro.</div>
      <div style={{ marginTop: 16 }}>
        <PeriodoFilterRow periodo={periodo} setPeriodo={setPeriodo} dataEspecifica={dataEspecifica} setDataEspecifica={setDataEspecifica} />
        {visible.length === 0 && <div style={styles.emptySmall}>Nenhuma atividade registrada nesse período.</div>}
        {visible.map(({ p, e }, i) => (
          <button key={p.id + "-" + e.seq + "-" + i} style={{ ...styles.activityCard, fontSize: 14.5, borderLeft: `5px solid ${p.classification === "especial" ? DANGER : p.classification === "pessoal" ? SUCCESS_GREEN : "#12A150"}`, borderRadius: 14, boxShadow: "0 1px 4px rgba(20,30,70,0.06)", boxSizing: "border-box", maxWidth: "100%" }} onClick={() => onSelect(p.id)}>
            <div style={styles.activityCardTop}>
              <span style={{ ...styles.taskRowNumber, fontSize: 16.5, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
              <span style={{ ...styles.activityCardProcTitle, fontSize: 15, fontFamily: "'Fraunces', serif", fontWeight: 600 }}>{p.title}</span>
              <span style={{ ...styles.activityCardDate, fontSize: 13 }}>{fmtDateTime(e.date)}</span>
            </div>
            <div style={{ ...styles.activityCardBody, fontSize: 14.5 }}>{htmlToPlainText(e.description) || "(sem descrição)"}</div>
            <div style={{ ...styles.activityCardFooter, fontSize: 13 }}>
              <span style={{ background: "#EEF2FF", color: "#0B5D3F", fontWeight: 600, borderRadius: 20, padding: "2px 10px" }}>{e.authorName ? `👤 ${e.authorName}` : "🤖 Sistema (automático)"}</span>
            </div>
          </button>
        ))}
        {hasMore && (
          <button className="no-print" style={styles.loadMoreBtn} onClick={() => setVisibleCount((n) => n + 30)}>
            <ChevronDown size={14} /> Carregar mais ({rowsFiltradas.length - visibleCount} restantes)
          </button>
        )}
      </div>
    </div>
  );
}

export function DesempenhoView({ processos, colaboradores, onSelect }) {
  const now = Date.now();
  const [expandedId, setExpandedId] = useState(null);

  const stats = colaboradores.map((c) => {
    const rows = [];
    processos.forEach((p) => {
      p.events.forEach((e) => {
        if (e.kind === "evento" && e.assignedToId === c.id && e.deadline) {
          const late = p.events.some((x) => x.kind === "vencimento" && x.replyTo === e.seq && x.cumprido === "atraso");
          let situacao;
          if (e.status === "realizado") {
            situacao = late ? "atraso" : "noPrazo";
          } else if (new Date(e.deadline).getTime() < now) {
            situacao = "pendenteAtrasado";
          } else {
            situacao = "pendente";
          }
          rows.push({ p, e, situacao });
        }
      });
    });
    const noPrazo = rows.filter((r) => r.situacao === "noPrazo").length;
    const atraso = rows.filter((r) => r.situacao === "atraso").length;
    const pendente = rows.filter((r) => r.situacao === "pendente").length;
    const pendenteAtrasado = rows.filter((r) => r.situacao === "pendenteAtrasado").length;
    const concluidos = noPrazo + atraso;
    const pct = concluidos > 0 ? Math.round((noPrazo / concluidos) * 100) : null;
    const prazosConcedidosMs = rows.map((r) => new Date(r.e.deadline).getTime() - new Date(r.e.date).getTime()).filter((ms) => ms > 0);
    const prazoMedioMs = prazosConcedidosMs.length > 0 ? prazosConcedidosMs.reduce((a, b) => a + b, 0) / prazosConcedidosMs.length : null;
    return { colaborador: c, rows, noPrazo, atraso, pendente, pendenteAtrasado, pct, total: rows.length, prazoMedioMs };
  });

  const withActivity = stats.filter((s) => s.rows.length > 0).sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1));
  const withoutActivity = stats.filter((s) => s.rows.length === 0);

  const totalDemandado = withActivity.reduce((sum, s) => sum + s.total, 0);
  const totalNoPrazo = withActivity.reduce((sum, s) => sum + s.noPrazo, 0);
  const totalAtraso = withActivity.reduce((sum, s) => sum + s.atraso, 0);
  const totalPendenteAtrasado = withActivity.reduce((sum, s) => sum + s.pendenteAtrasado, 0);
  const totalConcluidos = totalNoPrazo + totalAtraso;
  const pctGeral = totalConcluidos > 0 ? Math.round((totalNoPrazo / totalConcluidos) * 100) : null;

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeTitle}>Desempenho — cumprimento de prazos</div>
      <div style={styles.brandSub}>
        Baseado nos andamentos com prazo que foram demandados a cada colaborador. "No prazo" conta quando o andamento foi marcado como
        realizado antes do vencimento.
      </div>

      {withActivity.length > 0 && (
        <div style={styles.desempenhoSummaryRow}>
          <div style={styles.desempenhoSummaryCard}>
            <div style={styles.desempenhoSummaryValue}>{totalDemandado}</div>
            <div style={styles.desempenhoSummaryLabel}>Total demandado</div>
          </div>
          <div style={styles.desempenhoSummaryCard}>
            <div style={{ ...styles.desempenhoSummaryValue, color: pctGeral !== null ? checklistPercentColor(pctGeral) : INK }}>
              {pctGeral !== null ? `${pctGeral}%` : "—"}
            </div>
            <div style={styles.desempenhoSummaryLabel}>Cumprimento geral no prazo</div>
          </div>
          <div style={styles.desempenhoSummaryCard}>
            <div style={{ ...styles.desempenhoSummaryValue, color: DANGER }}>{totalPendenteAtrasado}</div>
            <div style={styles.desempenhoSummaryLabel}>Vencidos, ainda pendentes</div>
          </div>
          <div style={styles.desempenhoSummaryCard}>
            <div style={{ ...styles.desempenhoSummaryValue, color: WARNING_ORANGE }}>{totalAtraso}</div>
            <div style={styles.desempenhoSummaryLabel}>Cumpridos em atraso</div>
          </div>
        </div>
      )}

      {withActivity.length === 0 && (
        <div style={{ ...styles.emptySmall, marginTop: 16 }}>
          Nenhum andamento foi demandado a um colaborador ainda. Ao registrar um andamento, use o campo "Demandar para" pra atribuir a
          alguém.
        </div>
      )}

      <div style={{ marginTop: 16 }}>
        {withActivity.map(({ colaborador: c, rows, noPrazo, atraso, pendente, pendenteAtrasado, pct, total, prazoMedioMs }, idx) => (
          <div key={c.id} style={styles.desempenhoCard}>
            <button style={styles.desempenhoCardHeader} onClick={() => setExpandedId(expandedId === c.id ? null : c.id)}>
              <span style={styles.desempenhoRank}>{idx + 1}º</span>
              <span style={styles.desempenhoName}>{c.name}</span>
              {pct !== null && <span style={styles.checklistPercentBadge(pct)}>{pct}% no prazo</span>}
              <span style={styles.desempenhoCounts}>
                {total} demandado{total > 1 ? "s" : ""}
                {prazoMedioMs !== null && <> · prazo médio concedido: {formatDuration(prazoMedioMs)}</>}
              </span>
            </button>
            {pct !== null && (
              <div style={styles.desempenhoBarTrack}>
                <div style={{ ...styles.desempenhoBarFill, width: `${pct}%`, background: checklistPercentColor(pct) }} />
              </div>
            )}
            <div style={styles.desempenhoCardHeader2}>
              <span style={{ color: SUCCESS_GREEN }}>{noPrazo} no prazo</span>
              {" · "}
              <span style={{ color: WARNING_ORANGE }}>{atraso} em atraso</span>
              {" · "}
              <span style={{ color: MUTED }}>{pendente} pendente</span>
              {pendenteAtrasado > 0 && (
                <>
                  {" · "}
                  <span style={{ color: DANGER }}>{pendenteAtrasado} vencido(s)</span>
                </>
              )}
              <button className="no-print" style={styles.desempenhoExpandBtn} onClick={() => setExpandedId(expandedId === c.id ? null : c.id)}>
                {expandedId === c.id ? "Ocultar detalhes" : "Ver detalhes"}
              </button>
            </div>
            {expandedId === c.id && (
              <div style={styles.desempenhoRowsWrap}>
                {rows.map(({ p, e, situacao }) => (
                  <button key={p.id + "-" + e.seq} style={styles.panelRow} onClick={() => onSelect(p.id)}>
                    <span style={{ ...styles.taskRowNumber, color: processNumberColor(p) }}>{processNumberLabel(p)}</span>
                    <span style={styles.panelRowTitle}>
                      Andamento nº {plainNumber(e.seq)} — {p.title}
                    </span>
                    <span
                      style={
                        situacao === "noPrazo"
                          ? styles.deadlineTagOk
                          : situacao === "atraso"
                          ? styles.deadlineTagWarning
                          : situacao === "pendenteAtrasado"
                          ? styles.deadlineTagOverdue
                          : styles.deadlineTag
                      }
                    >
                      {situacao === "noPrazo"
                        ? "Cumprido no prazo"
                        : situacao === "atraso"
                        ? "Cumprido em atraso"
                        : situacao === "pendenteAtrasado"
                        ? "Vencido, pendente"
                        : `Vence em ${fmtDateTime(e.deadline)}`}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {withoutActivity.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <div style={styles.timelineTitle}>Sem andamentos demandados ainda</div>
          <div style={styles.brandSub}>{withoutActivity.map((s) => s.colaborador.name).join(", ")}</div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// MANUAL DO SISTEMA — explicações simples de tudo, organizadas por assunto.
// Item pedido pelo usuário. O conteúdo abaixo é o "padrão" (default); se o
// admin editar um trecho, a versão editada (guardada em data.manualOverrides,
// vinda do Firestore) substitui o padrão na hora de mostrar — sem precisar
// mexer no código pra corrigir um texto.
// ============================================================================

export const MANUAL_SECTIONS_DEFAULT = [
  {
    id: "intro",
    title: "O que é esse sistema",
    content:
      "Esse sistema chama-se Livro de Processos. Ele serve pra guardar e acompanhar tudo que acontece dentro da empresa, organizado em \"processos\" — pense num processo como uma pastinha onde vai tudo relacionado a um assunto: uma compra, uma manutenção, uma decisão, um problema pra resolver.\n\nDentro de cada processo, você vai escrevendo \"andamentos\" — são as anotações do que foi acontecendo, tipo um diário daquele assunto. Assim, mesmo que várias pessoas mexam no mesmo processo em dias diferentes, dá pra entender toda a história só de ler os andamentos em ordem.",
  },
  {
    id: "entrar",
    title: "Como entrar no sistema",
    content:
      "Você entra com seu e-mail e senha, que são cadastrados por um administrador.\n\nSe você ficar muitos dias sem acessar, o sistema bloqueia sua conta por segurança. Pra desbloquear, você explica o motivo numa telinha que aparece, e isso abre um processo pedindo a liberação — alguém vai analisar e decidir.\n\nSe você tentar entrar de um aparelho diferente do que você usa sempre (um celular novo, por exemplo), o sistema também pede uma explicação, do mesmo jeito — é uma proteção pra ninguém entrar usando sua conta sem você saber.",
  },
  {
    id: "criar-processo",
    title: "Como criar um processo novo",
    content:
      "Clica no botão azul \"Novo processo\", que fica bem no topo da barra lateral. Escreve um título que explique do que se trata, escolhe o setor, a prioridade, e pronto — o processo já nasce com um número único (tipo PROC-045/26), que nunca se repete.\n\nEsse número tem duas partes: o número sequencial (045) e o ano (26, de 2026). Todo ano começa a contagem de novo, do número 1.",
  },
  {
    id: "tipos-processo",
    title: "Tipos de processo: Simples, Especial e Pessoal",
    content:
      "Todo processo tem uma \"classificação\":\n\n• Simples — o processo comum do dia a dia. Número em azul.\n\n• Especial — pra assuntos mais delicados ou urgentes. O número aparece em vermelho, pra chamar atenção na lista.\n\n• Pessoal — processos que não são bem da empresa, são coisas pessoais suas mesmo. O número aparece em verde, e esse tipo de processo tem uma capa bem mais simples (só status e descrição) e não tramita entre setores. Só o administrador pode marcar um processo pessoal como \"visível só pra mim\", escondendo ele de todo mundo.\n\nSó quem está no setor Administrativo (ou é um processo pessoal) pode mudar a classificação de um processo depois de criado.",
  },
  {
    id: "subprocessos",
    title: "Subprocessos",
    content:
      "Às vezes um processo grande se desdobra em vários pedaços menores. Você pode marcar um processo como \"subprocesso\" de outro — aí ele aparece numa listinha \"Subprocessos vinculados\" na capa do processo principal, e o número dele ganha o prefixo \"SUB PROC -\" pra ficar fácil de identificar.\n\nSe quiser desligar esse vínculo (mesmo que o subprocesso já esteja arquivado), tem um botão ✕ do lado de cada subprocesso na lista do processo principal.",
  },
  {
    id: "andamentos",
    title: "O que são andamentos e como criar um",
    content:
      "Um andamento é qualquer anotação dentro de um processo: uma atualização, uma pergunta, uma resposta, uma decisão. Pra criar um, escreve no campo de texto lá embaixo do processo e clica em \"Registrar\" (ou aperta Ctrl+Enter).\n\nCada andamento ganha um número dentro daquele processo (nº 1, nº 2...). Se for uma resposta a outro andamento, o número vem no formato \"3.1\", \"3.2\" — mostrando que é uma resposta ao andamento nº 3.\n\nVocê pode: colocar um prazo pro andamento, demandar ele pra um colaborador específico, anexar fotos/arquivos, colar um link do Google Drive, e definir um status.",
  },
  {
    id: "status-andamento",
    title: "Os status de um andamento — o que cada cor significa",
    content:
      "Cada andamento pode ganhar um \"status\", uma etiqueta colorida que mostra em que pé ele está:\n\n• Em andamento — está sendo feito.\n• Aguarda Execução — esperando alguém fazer.\n• Aguardando Compra / Aguardando Recebimento / Aguardando Resposta — esperando algo específico.\n• FAZER URGENTE — precisa ser feito com prioridade máxima; enquanto tiver um andamento assim, os outros ficam bloqueados até esse ser resolvido.\n• Realizado — feito, pronto.\n• Não Realizado no Prazo — passou do prazo sem ser feito.\n• Não será realizado — foi decidido que não vai ser feito mesmo.\n• Execução Travada — depende de outro andamento ser feito primeiro pra poder continuar.\n• Em Votação / Aprovado / Rejeitado — quando o andamento precisa que várias pessoas votem se aprovam ou não.\n• Em Acompanhamento — está sendo observado de longe, com uma frase curta explicando o que está sendo acompanhado.\n• Em Análise — está sendo analisado.\n• Remetido para outro processo — foi mandado pra outro processo resolver uma parte dele.",
  },
  {
    id: "decisoes",
    title: "Decisões intermediárias e finais",
    content:
      "Decisões só podem ser dadas quando o processo está no setor Administrativo (ou é um processo pessoal).\n\n• Decisão intermediária — resolve uma parte do processo, mas ele continua aberto. Toda decisão intermediária PRECISA vir com pelo menos um \"encaminhamento\" (uma lista do que precisa ser feito a partir dali). Conforme os encaminhamentos vão sendo marcados como concluídos, o sistema calcula sozinho uma porcentagem de quanto da decisão já foi cumprido.\n\n• Decisão final — encerra o processo. Se você marcar \"concluir e arquivar\", o processo vai sozinho pro Arquivo depois de alguns dias.\n\nNo card \"Decisões do processo\", na capa, dá pra ver todas as decisões já dadas, o quanto cada uma já foi cumprida, e um botão pra anular uma decisão, se precisar.",
  },
  {
    id: "processo-parado",
    title: "Processo parado",
    content:
      "Ao dar uma decisão intermediária, você pode marcar \"parar o processo por tempo indeterminado\". Isso trava tudo — não dá pra criar novo andamento nem responder nada — até que uma NOVA decisão (intermediária ou final) seja dada. Os prazos que já estavam correndo ficam congelados enquanto o processo está parado.",
  },
  {
    id: "orcamentos",
    title: "Pedido de orçamento (e a ligação com o Livro Caixa)",
    content:
      "Quando você precisa comprar algo, cria um andamento do tipo \"Pedido de orçamento\". Esse pedido é só descritivo (você explica o que precisa) — sem lista de valores ainda. O processo é transferido automaticamente pro setor Financeiro, e o pedido aparece lá no Livro Caixa (outro sistema da empresa) esperando decisão.\n\nO Financeiro pode Aprovar, Recusar (com motivo) ou Adiar. Se aprovar, você vai adicionando as \"pesquisas de preço\" (loja, valor, link) direto no andamento, e manda de novo pro Livro Caixa decidir qual comprar. Aprovado isso, você registra a compra (valor, nota fiscal), e o sistema lança automaticamente uma Conta a Pagar no Livro Caixa — e, se for um objeto físico, entra numa fila pra virar um Ativo Patrimonial lá.",
  },
  {
    id: "votacao",
    title: "Andamento com votação",
    content:
      "Se uma decisão precisa ser tomada em grupo, dá pra criar um andamento do tipo \"votação\", escolhendo quem são os votantes. Cada um vota Aprovar ou Rejeitar. Assim que a maioria se forma (mais da metade dos votantes votando igual), o andamento já muda sozinho pra Aprovado ou Rejeitado.",
  },
  {
    id: "remessa",
    title: "Remeter um andamento pra outro processo",
    content:
      "Às vezes, resolver uma parte de um processo depende de outro processo totalmente diferente. Pra isso existe \"Remeter para outro processo\" — tanto na hora de criar um andamento novo quanto em qualquer andamento já existente (tem um botão \"Remeter\").\n\nVocê escolhe pra qual processo remeter. O sistema cria uma cópia lá, avisando de onde veio. Quando terminarem de resolver naquele outro processo, clicam em \"Concluir e devolver\", escrevem uma resposta rápida, e isso volta automaticamente pro seu processo, marcando o andamento original como Realizado.",
  },
  {
    id: "setores",
    title: "Setores e como transferir um processo",
    content:
      "Todo processo (menos os Pessoais) fica dentro de um setor. Você pode ver os processos organizados por setor na aba \"Setores\". Pra mudar um processo de setor, vai na capa dele e troca no campo \"Setor atual\" — isso fica registrado como um andamento automático de transferência.",
  },
  {
    id: "prazos",
    title: "Prazos e avisos de atraso",
    content:
      "Qualquer andamento pode ganhar um prazo (data e hora). Se passar do prazo sem ser marcado como Realizado, o sistema avisa automaticamente com um andamento dizendo que venceu.\n\nSe você demandar algo pra alguém, o sistema agora EXIGE que você coloque um prazo — sem data, o pedido nunca aparece como atrasado e acaba esquecido, então isso virou obrigatório.",
  },
  {
    id: "demandas",
    title: "Demandar algo pra alguém e a tela de Demandas",
    content:
      "Quando você demanda um andamento pra um colaborador específico, ele aparece na tela \"Elia Krueger\" (ou o nome da pessoa correspondente) na barra lateral, junto com todos os pendentes daquela pessoa.\n\nAntigamente, só abrir o processo já contava como \"visto\". Agora é diferente: a pessoa precisa clicar em \"Já vi — vou resolver até...\" e escolher uma data, assumindo um compromisso de verdade. Só isso move o item pra \"Compromisso assumido\". Se o item já tem uma resposta registrada, ele some da lista sozinho, porque já foi resolvido.\n\nSe não tem prazo formal, a tela mostra \"Demandado há X dias\" — fica laranja depois de 3 dias parado, e vermelho depois de 7.",
  },
  {
    id: "elia",
    title: "O alerta piscante da Elia",
    content:
      "A aba \"Elia Krueger\" na barra pisca em vermelho/branco quando tem algo demandado pra ela ainda sem compromisso assumido. Isso serve de lembrete visual forte. O piscar só para quando ela mesma confirma que viu e assume um prazo — não basta só abrir o app.",
  },
  {
    id: "pessoais",
    title: "Processos Pessoais",
    content:
      "Ficam numa aba separada, \"Processos Pessoais\". Não aparecem na lista geral nem nos setores. Os tipos de andamento nesse tipo de processo são mais simples: Andamento comum, Decisão da Elia, Decisão do Jean, e Decisão dos dois — cada uma com uma cor de fundo diferente pra identificar rapidinho.",
  },
  {
    id: "buscar-filtrar",
    title: "Buscar e Filtrar",
    content:
      "O botão \"Buscar\" (ou Ctrl+K) abre uma busca rápida que encontra qualquer processo pelo número, título ou responsável, mesmo os pessoais e arquivados.\n\nO botão \"Filtros\" abre um painel com Status, Setores e Assuntos, além de um campo de busca por texto — tudo dentro de seções que abrem e fecham, pra não poluir a tela. O número de filtros ativos aparece numa bolinha em cima do botão.",
  },
  {
    id: "arquivo-lixeira",
    title: "Arquivo e Lixeira",
    content:
      "Quando um processo termina, ele pode ser enviado pro Arquivo — sai da lista principal, mas continua existindo e pode ser reaberto.\n\nSe um processo for excluído, ele vai pra Lixeira antes de sumir de vez — dá pra restaurar de lá se for engano.",
  },
  {
    id: "administrador",
    title: "Tela do Administrador",
    content:
      "Só quem tem permissão de administrador vê essa tela. Nela tem: o contador de andamentos criados (por semana/mês/trimestre/ano), os botões de Gerenciar (Status, Setores, Assuntos, Colaboradores, Usuários), o Painel Gerencial (informações técnicas do Firebase, quantos registros o sistema tem salvos), e a ferramenta de corrigir numeração de processos, pra quando a sequência de números fica bagunçada.\n\nÉ normal, de vez em quando, um número de processo \"pular\" na sequência — isso acontece quando uma criação falha no meio do caminho ou um processo é excluído. Não é bug, é o sistema evitando duplicar números.",
  },
  {
    id: "acessos",
    title: "Tela de Acessos",
    content:
      "Mostra quando cada pessoa entrou no sistema, por quanto tempo ficou, e quais processos ela abriu naquele acesso. Dá pra filtrar por dia (com setinhas pra ir dia a dia), por semana, mês, ou período específico. Também mostra um \"índice de acesso\" — a porcentagem de dias que cada pessoa realmente entrou no sistema dentro do período escolhido. Registros com mais de 90 dias são apagados automaticamente.",
  },
  {
    id: "erros-comuns",
    title: "O que fazer se algo não estiver funcionando",
    content:
      "Antes de mais nada: feche o aplicativo por completo (não só minimize) e abra de novo — muita coisa que parece bug é só o celular mostrando uma versão antiga guardada na memória (cache).\n\nSe mesmo assim continuar estranho, anota exatamente o que você fez e o que esperava que acontecesse, e avisa pra alguém dar uma olhada.",
  },
];

export function ManualView({ manualOverrides, isAdmin, onSaveOverride }) {
  const [busca, setBusca] = useState("");
  const [editandoId, setEditandoId] = useState(null);
  const [rascunho, setRascunho] = useState("");

  const q = busca.trim().toLowerCase();
  const secoes = MANUAL_SECTIONS_DEFAULT.map((s) => ({
    ...s,
    content: (manualOverrides && manualOverrides[s.id]) || s.content,
  }));
  const secoesFiltradas = !q
    ? secoes
    : secoes.filter((s) => s.title.toLowerCase().includes(q) || s.content.toLowerCase().includes(q));

  function irPara(id) {
    const el = document.getElementById(`manual-${id}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div style={styles.sectorsHomeWrap}>
      <div style={styles.sectorsHomeTitle}>📖 Manual do Sistema</div>
      <div style={styles.brandSub}>
        Um guia bem simples explicando tudo que o sistema faz — sem termo técnico, direto ao ponto.
      </div>

      <input
        style={{ ...styles.input, marginTop: 16, marginBottom: 16 }}
        placeholder="Buscar no manual (ex: prazo, orçamento, decisão...)"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
      />

      {!q && (
        <div style={{ ...styles.desempenhoCard, padding: 14, marginBottom: 20 }}>
          <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8 }}>Índice</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {MANUAL_SECTIONS_DEFAULT.map((s) => (
              <button key={s.id} style={styles.filterChip} onClick={() => irPara(s.id)}>
                {s.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {secoesFiltradas.length === 0 && <div style={styles.emptySmall}>Nada encontrado com esse termo de busca.</div>}

      {secoesFiltradas.map((s) => (
        <div key={s.id} id={`manual-${s.id}`} style={{ ...styles.desempenhoCard, padding: 16, marginBottom: 14, scrollMarginTop: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 15.5, fontFamily: "'Fraunces', serif" }}>{s.title}</div>
            {isAdmin && editandoId !== s.id && (
              <button
                className="no-print"
                style={styles.editEventBtn}
                onClick={() => {
                  setEditandoId(s.id);
                  setRascunho(s.content);
                }}
              >
                Editar
              </button>
            )}
          </div>
          {editandoId === s.id ? (
            <div>
              <textarea
                style={{ ...styles.richEditorBoxComposer, minHeight: 160, width: "100%" }}
                value={rascunho}
                onChange={(e) => setRascunho(e.target.value)}
              />
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button
                  style={styles.secondaryBtn}
                  onClick={() => {
                    setEditandoId(null);
                    setRascunho("");
                  }}
                >
                  Cancelar
                </button>
                <button
                  style={styles.addEventBtn}
                  onClick={() => {
                    onSaveOverride(s.id, rascunho);
                    setEditandoId(null);
                    setRascunho("");
                  }}
                >
                  Salvar
                </button>
              </div>
            </div>
          ) : (
            <div style={{ fontSize: 13.5, lineHeight: 1.7, whiteSpace: "pre-wrap", color: INK }}>{s.content}</div>
          )}
        </div>
      ))}
    </div>
  );
}
