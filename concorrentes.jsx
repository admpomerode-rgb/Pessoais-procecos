// Central de Inteligência Competitiva (antiga tela "Concorrentes").
// Dados: config/appMeta, campos "concorrentes" e "inteligencia" (sem listener novo, sem leitura extra).
// Cálculos e regras ficam em inteligencia-core.js; aqui só tela.
//
// Nada do cadastro antigo é apagado: o formato novo é acrescentado e o antigo é traduzido na leitura.

import React, { useState, useMemo, useRef, useEffect } from "react";
import { Plus, Search, ArrowLeft, Trash2, Pencil, Link2, FileDown, AlertTriangle, TrendingUp, TrendingDown, Archive, ArchiveRestore, X, ExternalLink } from "lucide-react";
import { styles, INK, MUTED, BORDER, TINT, SURFACE, DANGER, SUCCESS_GREEN, WARNING_ORANGE, ACCENT } from "./ui-shared";
import {
  hojeISO, diaBR, fmtData, fmtMes, diasDesde, novoId, numOuNull, brl,
  CLASSIFICACOES, AMEACAS, IMPORTANCIAS, CATEGORIAS_EVENTO, TIPOS_CAMPANHA, CANAIS_DIVULGACAO, CATEGORIAS_OPP, STATUS_OPP, PRIORIDADES, UNIDADES, NIVEIS, PALETA, RELATORIOS,
  nivelDe, pode, normalizarConcorrente, normalizarInteligencia, normalizarProdutoVK,
  descreverEmbalagem, embalagemDoProduto, precoPorBase, fmtPorBase, ultimaAtividade, calcularPainel, seriesDePrecos, movimentacoes, atencaoEstrategica,
  comparacoesVK, linhaDoTempo, dentroDoPeriodo, bytesDe, LIMITE_DOC, OPP_PENDENTES,
  svgBarras, svgBarrasH, svgRosca, svgLinhasTempo, montarRelatorio, abrirRelatorio,
} from "./inteligencia-core";

const COR_AMEACA = { baixa: SUCCESS_GREEN, media: WARNING_ORANGE, alta: DANGER };
const COR_IMP = { baixa: MUTED, media: WARNING_ORANGE, alta: DANGER };
const TEMA = { tinta: INK, suave: MUTED, grade: BORDER, fundo: TINT };

// ------------------------------------------------------------------------------------------
// Peças visuais
// ------------------------------------------------------------------------------------------
const cartao = { border: `1px solid ${BORDER}`, borderRadius: 14, padding: 14, background: SURFACE, boxShadow: "0 1px 4px rgba(20,30,70,0.06)", boxSizing: "border-box", maxWidth: "100%" };
const rotulo = { fontSize: 12, color: MUTED, marginBottom: 3, display: "block" };
const btnPeq = { ...styles.retrySaveBtn, padding: "5px 10px", fontSize: 13, display: "inline-flex", alignItems: "center", gap: 5 };
const btnPerigo = { ...btnPeq, color: DANGER, borderColor: DANGER };
const link = { color: ACCENT, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 3 };

function Modal({ titulo, onFechar, children, largo }) {
  return (
    <div style={{ ...styles.modalOverlay, zIndex: 70, alignItems: "flex-start", overflowY: "auto", padding: "4vh 0" }} onMouseDown={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div style={{ ...styles.modal, width: largo ? "min(860px, 96vw)" : "min(560px, 96vw)", maxHeight: "none", padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, gap: 10 }}>
          <strong style={{ fontSize: 17 }}>{titulo}</strong>
          <button style={styles.iconBtn} onClick={onFechar} aria-label="Fechar"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
function F({ l, dica, children, span }) {
  return (
    <label style={{ display: "block", marginBottom: 10, gridColumn: span ? "1 / -1" : undefined, minWidth: 0 }}>
      <span style={rotulo}>{l}</span>
      {children}
      {dica && <span style={{ fontSize: 11.5, color: MUTED, display: "block", marginTop: 2 }}>{dica}</span>}
    </label>
  );
}
const T = ({ v, set, k, ...r }) => <input style={styles.input} value={v[k] ?? ""} onChange={(e) => set({ ...v, [k]: e.target.value })} {...r} />;
const A = ({ v, set, k, linhas = 3, ...r }) => <textarea style={{ ...styles.input, minHeight: linhas * 22, resize: "vertical" }} value={v[k] ?? ""} onChange={(e) => set({ ...v, [k]: e.target.value })} {...r} />;
const D = ({ v, set, k }) => <input style={styles.input} type="date" value={v[k] || ""} onChange={(e) => set({ ...v, [k]: e.target.value })} />;
const S = ({ v, set, k, opcoes, vazio }) => (
  <select style={styles.select} value={v[k] ?? ""} onChange={(e) => set({ ...v, [k]: e.target.value })}>
    {vazio !== undefined && <option value="">{vazio}</option>}
    {Object.entries(opcoes).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
  </select>
);
const Grade = ({ children, min = 220 }) => <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, 100%), 1fr))`, gap: "0 14px" }}>{children}</div>;
function Grupo({ titulo, children }) {
  return (
    <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 10, marginTop: 8 }}>
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.5, textTransform: "uppercase", color: ACCENT, marginBottom: 8 }}>{titulo}</div>
      {children}
    </div>
  );
}
function Pilula({ texto, cor, fundo }) {
  return <span style={{ fontSize: 11.5, fontWeight: 600, color: fundo ? cor : "#fff", background: fundo || cor || MUTED, borderRadius: 20, padding: "2px 9px", whiteSpace: "nowrap", border: fundo ? `1px solid ${cor}` : "none" }}>{texto}</span>;
}
const PilulaAmeaca = ({ a }) => <Pilula texto={`Ameaça ${AMEACAS[a] || "—"}`} cor={COR_AMEACA[a]} />;
const PilulaImp = ({ i }) => <Pilula texto={IMPORTANCIAS[i]} cor={COR_IMP[i]} fundo="transparent" />;

function Kpi({ r, v, sub, cor, onClick, alerta }) {
  return (
    <div onClick={onClick} style={{ ...cartao, padding: "10px 12px", cursor: onClick ? "pointer" : "default", borderColor: alerta ? DANGER : BORDER, borderTop: `4px solid ${alerta ? DANGER : (cor || "#1E49E2")}`, minWidth: 0 }}>
      <div style={{ fontSize: 11.5, color: MUTED, lineHeight: 1.25, minHeight: 28 }}>{r}</div>
      <div style={{ fontFamily: "'Fraunces', serif", fontSize: 28, fontWeight: 600, color: cor || INK, lineHeight: 1.15 }}>{v}</div>
      {sub && <div style={{ fontSize: 11.5, color: MUTED, marginTop: 2 }}>{sub}</div>}
    </div>
  );
}
function Grafico({ titulo, svg, nota, min = 300 }) {
  return (
    <div style={{ ...cartao, minWidth: 0 }}>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{titulo}</div>
      <div dangerouslySetInnerHTML={{ __html: svg }} />
      {nota && <div style={{ fontSize: 11.5, color: MUTED, marginTop: 4 }}>{nota}</div>}
    </div>
  );
}
function Aviso({ tipo = "alerta", children, onFechar }) {
  const cores = tipo === "erro" ? { b: DANGER, f: "#FDECEA" } : { b: WARNING_ORANGE, f: "#FFF4E5" };
  return (
    <div style={{ background: cores.f, border: `2px solid ${cores.b}`, color: INK, borderRadius: 10, padding: "11px 14px", fontSize: 14.5, fontWeight: 600, marginBottom: 12, display: "flex", gap: 10, alignItems: "flex-start" }}>
      <AlertTriangle size={18} color={cores.b} style={{ flex: "none", marginTop: 1 }} />
      <div style={{ flex: 1 }}>{children}</div>
      {onFechar && <button style={styles.iconBtn} onClick={onFechar}><X size={14} /></button>}
    </div>
  );
}
const Vazio = ({ children }) => <div style={{ color: MUTED, fontSize: 14, padding: "10px 2px" }}>{children}</div>;
const Titulo = ({ children, acao }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, margin: "4px 0 10px", flexWrap: "wrap" }}>
    <strong style={{ fontFamily: "'Fraunces', serif", fontWeight: 600, fontSize: 17 }}>{children}</strong>
    {acao}
  </div>
);
const Botao = ({ onClick, children, icone, desabilitado, fraco }) => {
  const I = icone;
  return (
    <button style={{ ...(fraco ? btnPeq : styles.primaryBtn), display: "inline-flex", alignItems: "center", gap: 6, opacity: desabilitado ? 0.5 : 1 }} onClick={onClick} disabled={desabilitado}>
      {I && <I size={14} />} {children}
    </button>
  );
};
function Filtros({ children }) {
  return <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 12 }}>{children}</div>;
}
const Mini = ({ l, children, w = 150 }) => (
  <label style={{ flex: `1 1 ${w}px`, minWidth: 0 }}>
    <span style={{ ...rotulo, marginBottom: 2 }}>{l}</span>
    {children}
  </label>
);
const Rolagem = ({ children }) => <div style={{ overflowX: "auto", border: `1px solid ${BORDER}`, borderRadius: 10, background: SURFACE }}>{children}</div>;
const th = { textAlign: "left", fontSize: 11.5, color: MUTED, fontWeight: 600, padding: "8px 10px", borderBottom: `1px solid ${BORDER}`, whiteSpace: "nowrap", background: TINT };
const td = { fontSize: 13.5, padding: "8px 10px", borderBottom: `1px solid ${BORDER}`, verticalAlign: "top" };
const Aba = ({ abas, ativa, set }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, background: "#EEF2FF", borderRadius: 14, padding: 5, marginBottom: 14, maxWidth: "100%", boxSizing: "border-box" }}>
    {abas.map(([id, nome]) => (
      <button key={id} onClick={() => set(id)} style={{ border: "none", cursor: "pointer", padding: "8px 12px", fontSize: 13.5, whiteSpace: "nowrap", fontFamily: "'Inter', sans-serif", borderRadius: 10, background: ativa === id ? "#fff" : "transparent", boxShadow: ativa === id ? "0 1px 4px rgba(20,30,70,0.15)" : "none", color: ativa === id ? "#1B2A6B" : MUTED, fontWeight: ativa === id ? 700 : 500 }}>{nome}</button>
    ))}
  </div>
);
const Links = ({ url, texto = "Abrir" }) => (url ? <a href={/^https?:/i.test(url) ? url : `https://${url}`} target="_blank" rel="noreferrer" style={link}>{texto} <ExternalLink size={12} /></a> : null);
const mudanca = (x) => (x === null || x === undefined ? "" : `${x > 0 ? "+" : ""}${x.toFixed(1).replace(".", ",")}%`);
const nomeUsuario = (u) => (u && (u.name || u.nome)) || "";

// ------------------------------------------------------------------------------------------
// Formulários (todos em janela; nenhum window.prompt)
// ------------------------------------------------------------------------------------------
function FormConcorrente({ inicial, onSalvar, onFechar }) {
  const [v, set] = useState(inicial);
  const [erro, setErro] = useState("");
  function ok() {
    if (!v.nome.trim()) { setErro("Informe ao menos o nome fantasia. Todo o resto é opcional."); return; }
    onSalvar(v);
  }
  return (
    <Modal titulo={inicial._editando ? "Editar concorrente" : "Novo concorrente"} onFechar={onFechar} largo>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Grupo titulo="Identificação">
        <Grade>
          <F l="Nome fantasia *"><T v={v} set={set} k="nome" autoFocus /></F>
          <F l="Razão social"><T v={v} set={set} k="razaoSocial" /></F>
          <F l="CNPJ (opcional)"><T v={v} set={set} k="cnpj" inputMode="numeric" placeholder="00.000.000/0000-00" /></F>
          <F l="Cidade"><T v={v} set={set} k="cidade" /></F>
          <F l="Estado"><T v={v} set={set} k="estado" placeholder="SC" maxLength={2} /></F>
          <F l="Região de atuação"><T v={v} set={set} k="regiaoAtuacao" placeholder="Ex.: Vale do Itajaí" /></F>
          <F l="Endereço (opcional)" span><T v={v} set={set} k="endereco" /></F>
          <F l="Site"><T v={v} set={set} k="site" placeholder="https://..." /></F>
          <F l="Instagram"><T v={v} set={set} k="instagram" placeholder="@perfil ou link" /></F>
          <F l="Facebook"><T v={v} set={set} k="facebook" /></F>
          <F l="Outros canais digitais" span><T v={v} set={set} k="outrosCanais" placeholder="WhatsApp, TikTok, marketplace..." /></F>
        </Grade>
      </Grupo>
      <Grupo titulo="Classificação">
        <Grade><F l="Tipo de concorrente"><S v={v} set={set} k="classificacao" opcoes={CLASSIFICACOES} vazio="— ainda não sei —" /></F></Grade>
      </Grupo>
      <Grupo titulo="Perfil">
        <Grade>
          <F l="Porte aproximado"><T v={v} set={set} k="porte" placeholder="Pequena, média, grande" /></F>
          <F l="Segmento"><T v={v} set={set} k="segmento" placeholder="Ex.: bolachas recheadas" /></F>
          <F l="Principais produtos" span><A v={v} set={set} k="principaisProdutos" linhas={2} /></F>
          <F l="Público-alvo"><T v={v} set={set} k="publicoAlvo" /></F>
          <F l="Regiões atendidas"><T v={v} set={set} k="regioesAtendidas" /></F>
          <F l="Canais de distribuição"><T v={v} set={set} k="canais" placeholder="Atacado, varejo, loja própria..." /></F>
          <F l="Marcas próprias"><T v={v} set={set} k="marcasProprias" /></F>
          <F l="Marcas revendidas" span><T v={v} set={set} k="marcasRevendidas" /></F>
        </Grade>
      </Grupo>
      <Grupo titulo="Análise">
        <Grade>
          <F l="Pontos fortes"><A v={v} set={set} k="fortes" /></F>
          <F l="Pontos fracos"><A v={v} set={set} k="fracos" /></F>
          <F l="Diferenciais percebidos"><A v={v} set={set} k="diferenciais" linhas={2} /></F>
          <F l="Posicionamento comercial"><A v={v} set={set} k="posicionamento" linhas={2} /></F>
          <F l="Nível de ameaça para a VK"><S v={v} set={set} k="ameaca" opcoes={AMEACAS} /></F>
          <F l="Justificativa da classificação"><A v={v} set={set} k="justificativaAmeaca" linhas={2} /></F>
        </Grade>
      </Grupo>
      <Grupo titulo="Controle">
        <Grade>
          <F l="Situação"><S v={v} set={set} k="status" opcoes={{ ativo: "Ativo", inativo: "Inativo (arquivado)" }} /></F>
          <F l="Cadastrado em"><input style={{ ...styles.input, background: TINT }} readOnly value={v.criadoEm ? `${fmtData(diaBR(v.criadoEm))}${v.criadoPor ? " por " + v.criadoPor : ""}` : "agora"} /></F>
        </Grade>
      </Grupo>
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <Botao onClick={ok}>Salvar</Botao>
        <button style={styles.retrySaveBtn} onClick={onFechar}>Cancelar</button>
      </div>
    </Modal>
  );
}

function BlocoEmbalagem({ v, set }) {
  const emb = embalagemDoProduto({ pesoLiquido: v.pesoLiquido, unidade: v.unidade, qtdEmbalagem: v.qtdEmbalagem });
  const calc = precoPorBase(v.preco, emb);
  return (
    <>
      <F l="Peso líquido (de cada unidade)"><T v={v} set={set} k="pesoLiquido" inputMode="decimal" placeholder="Ex.: 130" /></F>
      <F l="Unidade de medida"><S v={v} set={set} k="unidade" opcoes={UNIDADES} vazio="—" /></F>
      <F l="Quantidade por embalagem" dica="Se a embalagem tem 4 pacotes de 250 g, ponha peso 250 g e quantidade 4."><T v={v} set={set} k="qtdEmbalagem" inputMode="numeric" placeholder="1" /></F>
      {numOuNull(v.preco) !== null && (
        <div style={{ gridColumn: "1 / -1", fontSize: 13, background: TINT, borderRadius: 8, padding: "7px 10px", marginBottom: 10 }}>
          {calc.ok ? <>Preço por {calc.rotulo}: <b>{fmtPorBase(calc)}</b> ({descreverEmbalagem(emb)})</> : <span style={{ color: WARNING_ORANGE }}>Preço por kg não calculado: {calc.motivo}</span>}
        </div>
      )}
    </>
  );
}

function FormProduto({ inicial, onSalvar, onFechar }) {
  const [v, set] = useState(inicial);
  const [erro, setErro] = useState("");
  const novo = !inicial._editando;
  function ok() {
    if (!v.nome.trim()) { setErro("Dê um nome ao produto."); return; }
    if (v.preco !== "" && numOuNull(v.preco) === null) { setErro("O preço não é um número válido."); return; }
    onSalvar(v);
  }
  return (
    <Modal titulo={novo ? "Novo produto concorrente" : "Editar produto"} onFechar={onFechar} largo>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Grade>
        <F l="Nome do produto *"><T v={v} set={set} k="nome" autoFocus /></F>
        <F l="Marca"><T v={v} set={set} k="marca" /></F>
        <F l="Categoria"><T v={v} set={set} k="categoria" placeholder="Ex.: recheadas" /></F>
        <F l="Tipo de produto"><T v={v} set={set} k="tipoProduto" placeholder="Ex.: biscoito, bolacha, wafer" /></F>
        <BlocoEmbalagem v={v} set={set} />
        {novo && <F l="Preço observado (R$)"><T v={v} set={set} k="preco" inputMode="decimal" /></F>}
        {novo && <F l="Data da observação"><D v={v} set={set} k="vistoEm" /></F>}
        {novo && <F l="Local onde foi encontrado" span><T v={v} set={set} k="onde" placeholder="Mercado, cidade, site..." /></F>}
        <F l="Link de referência" span><T v={v} set={set} k="link" placeholder="https://..." /></F>
        <F l="O que podemos aprender com este produto" span><A v={v} set={set} k="aprender" linhas={2} /></F>
        <F l="Observações" span><A v={v} set={set} k="obs" linhas={2} /></F>
      </Grade>
      {!novo && <div style={{ fontSize: 12.5, color: MUTED, marginBottom: 8 }}>Para registrar um preço novo use o botão "Atualizar preço" do produto — assim o histórico anterior é preservado.</div>}
      <div style={{ display: "flex", gap: 8 }}>
        <Botao onClick={ok}>Salvar produto</Botao>
        <button style={styles.retrySaveBtn} onClick={onFechar}>Cancelar</button>
      </div>
    </Modal>
  );
}

function FormPreco({ produto, onSalvar, onFechar }) {
  const emb = produto._emb;
  const [v, set] = useState({ data: hojeISO(), preco: "", local: produto._ultimo ? produto._ultimo.local : "", link: "", obs: "", pesoLiquido: emb ? emb.peso : "", unidade: emb ? emb.unidade : "", qtdEmbalagem: emb ? emb.qtd : 1 });
  const [erro, setErro] = useState("");
  const ult = produto._ultimo;
  function ok() {
    const p = numOuNull(v.preco);
    if (p === null || !(p > 0)) { setErro("Informe um preço maior que zero."); return; }
    if (!v.data) { setErro("Informe a data da observação."); return; }
    onSalvar(v);
  }
  return (
    <Modal titulo={`Atualizar preço — ${produto.nome}`} onFechar={onFechar}>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {ult && <div style={{ fontSize: 13, color: MUTED, marginBottom: 10 }}>Último registro: <b>{brl(ult.preco)}</b> em {fmtData(ult.data)}. O histórico anterior continua guardado.</div>}
      <Grade min={160}>
        <F l="Preço observado (R$) *"><T v={v} set={set} k="preco" inputMode="decimal" autoFocus /></F>
        <F l="Data da observação"><D v={v} set={set} k="data" /></F>
        <BlocoEmbalagem v={v} set={set} />
        <F l="Local onde foi visto" span><T v={v} set={set} k="local" /></F>
        <F l="Link de referência" span><T v={v} set={set} k="link" placeholder="https://..." /></F>
        <F l="Observações" span><A v={v} set={set} k="obs" linhas={2} /></F>
      </Grade>
      <div style={{ fontSize: 12, color: MUTED, marginBottom: 8 }}>Se a embalagem mudou de peso, ajuste aqui: o preço por kg desta data usa o peso informado.</div>
      <div style={{ display: "flex", gap: 8 }}>
        <Botao onClick={ok}>Registrar preço</Botao>
        <button style={styles.retrySaveBtn} onClick={onFechar}>Cancelar</button>
      </div>
    </Modal>
  );
}

function SeletorConcorrente({ v, set, lista, k = "concorrenteId", opcional }) {
  const o = {};
  lista.filter((c) => c.status !== "inativo" || c.id === v[k]).forEach((c) => { o[c.id] = c.nome; });
  return <S v={v} set={set} k={k} opcoes={o} vazio={opcional ? "— nenhum —" : "Escolha..."} />;
}

function FormEvento({ inicial, lista, fixo, onSalvar, onFechar }) {
  const [v, set] = useState(inicial);
  const [erro, setErro] = useState("");
  const [ev, setEv] = useState({ rotulo: "", link: "" });
  function ok() {
    if (!v.concorrenteId) { setErro("Escolha o concorrente."); return; }
    if (!v.descricao.trim()) { setErro("Descreva o acontecimento."); return; }
    onSalvar(v);
  }
  return (
    <Modal titulo={inicial.id ? "Editar acontecimento" : "Registrar no Radar de Mercado"} onFechar={onFechar} largo>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Grade>
        <F l="Concorrente *">{fixo ? <input style={{ ...styles.input, background: TINT }} readOnly value={(lista.find((c) => c.id === v.concorrenteId) || {}).nome || ""} /> : <SeletorConcorrente v={v} set={set} lista={lista} />}</F>
        <F l="Categoria"><S v={v} set={set} k="categoria" opcoes={CATEGORIAS_EVENTO} /></F>
        <F l="Data do acontecimento"><D v={v} set={set} k="dataFato" /></F>
        <F l="Data em que descobri"><D v={v} set={set} k="dataDescoberta" /></F>
        <F l="Importância"><S v={v} set={set} k="importancia" opcoes={IMPORTANCIAS} /></F>
        <F l="Fonte da informação"><T v={v} set={set} k="fonte" placeholder="Ex.: Instagram, representante, mercado X" /></F>
        <F l="Descrição *" span><A v={v} set={set} k="descricao" /></F>
        <F l="Link" span><T v={v} set={set} k="link" placeholder="https://..." /></F>
      </Grade>
      <div style={{ ...rotulo, fontWeight: 600 }}>Evidências ou documentos (links)</div>
      {(v.evidencias || []).map((e, i) => (
        <div key={i} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, marginBottom: 4 }}>
          <span style={{ flex: 1 }}>{e.rotulo || "Evidência"} — <Links url={e.link} texto={e.link} /></span>
          <button style={btnPerigo} onClick={() => set({ ...v, evidencias: v.evidencias.filter((_, j) => j !== i) })}>Tirar</button>
        </div>
      ))}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        <input style={{ ...styles.input, flex: "1 1 130px" }} placeholder="Nome (ex.: foto da prateleira)" value={ev.rotulo} onChange={(e) => setEv({ ...ev, rotulo: e.target.value })} />
        <input style={{ ...styles.input, flex: "2 1 180px" }} placeholder="Link do arquivo ou da foto" value={ev.link} onChange={(e) => setEv({ ...ev, link: e.target.value })} />
        <button style={btnPeq} onClick={() => { if (!ev.link.trim()) return; set({ ...v, evidencias: [...(v.evidencias || []), { rotulo: ev.rotulo.trim(), link: ev.link.trim() }] }); setEv({ rotulo: "", link: "" }); }}>Adicionar</button>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <Botao onClick={ok}>Salvar</Botao>
        <button style={styles.retrySaveBtn} onClick={onFechar}>Cancelar</button>
      </div>
    </Modal>
  );
}

function FormCampanha({ inicial, lista, fixo, onSalvar, onFechar }) {
  const [v, set] = useState(inicial);
  const [erro, setErro] = useState("");
  function ok() {
    if (!v.concorrenteId) { setErro("Escolha o concorrente."); return; }
    if (!v.data) { setErro("Informe a data."); return; }
    if (!v.descricao.trim()) { setErro("Descreva a campanha ou ação."); return; }
    onSalvar(v);
  }
  return (
    <Modal titulo={inicial.id ? "Editar campanha" : "Registrar campanha / ação de marketing"} onFechar={onFechar} largo>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Grade>
        <F l="Concorrente *">{fixo ? <input style={{ ...styles.input, background: TINT }} readOnly value={(lista.find((c) => c.id === v.concorrenteId) || {}).nome || ""} /> : <SeletorConcorrente v={v} set={set} lista={lista} />}</F>
        <F l="Data *"><D v={v} set={set} k="data" /></F>
        <F l="Canal de divulgação"><input style={styles.input} list="ci-canais" value={v.canal || ""} onChange={(e) => set({ ...v, canal: e.target.value })} /><datalist id="ci-canais">{CANAIS_DIVULGACAO.map((c) => <option key={c} value={c} />)}</datalist></F>
        <F l="Tipo de campanha"><S v={v} set={set} k="tipoCampanha" opcoes={TIPOS_CAMPANHA} /></F>
        <F l="Produto divulgado" span><T v={v} set={set} k="produto" /></F>
        <F l="Descrição *" span><A v={v} set={set} k="descricao" /></F>
        <F l="Link da publicação" span><T v={v} set={set} k="link" placeholder="https://..." /></F>
        <F l="Evidência (link da foto, print ou arquivo)" span><T v={v} set={set} k="evidencia" /></F>
        <F l="Observações estratégicas" span dica="Não registre valores investidos em publicidade sem uma fonte confiável."><A v={v} set={set} k="obs" linhas={2} /></F>
      </Grade>
      <div style={{ display: "flex", gap: 8 }}>
        <Botao onClick={ok}>Salvar</Botao>
        <button style={styles.retrySaveBtn} onClick={onFechar}>Cancelar</button>
      </div>
    </Modal>
  );
}

function FormOportunidade({ inicial, lista, usuarios, onSalvar, onFechar }) {
  const [v, set] = useState(inicial);
  const [erro, setErro] = useState("");
  function ok() {
    if (!v.titulo.trim()) { setErro("Dê um título à oportunidade."); return; }
    onSalvar(v);
  }
  const nomes = (usuarios || []).map(nomeUsuario).filter(Boolean);
  return (
    <Modal titulo={inicial.id ? "Editar oportunidade" : "Nova oportunidade estratégica"} onFechar={onFechar} largo>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Grade>
        <F l="Título *" span><T v={v} set={set} k="titulo" autoFocus /></F>
        <F l="Descrição" span><A v={v} set={set} k="descricao" /></F>
        <F l="Concorrente relacionado"><SeletorConcorrente v={v} set={set} lista={lista} opcional /></F>
        <F l="Categoria"><S v={v} set={set} k="categoria" opcoes={CATEGORIAS_OPP} /></F>
        <F l="Origem da identificação" dica="Como descobriu? Ex.: preço do concorrente, conversa com cliente, feira."><T v={v} set={set} k="origem" /></F>
        <F l="Potencial estimado"><T v={v} set={set} k="potencial" placeholder="Ex.: +5% no faturamento da linha" /></F>
        <F l="Impacto esperado"><T v={v} set={set} k="impacto" /></F>
        <F l="Prioridade"><S v={v} set={set} k="prioridade" opcoes={PRIORIDADES} /></F>
        <F l="Responsável"><input style={styles.input} list="ci-resp" value={v.responsavel || ""} onChange={(e) => set({ ...v, responsavel: e.target.value })} /><datalist id="ci-resp">{nomes.map((n) => <option key={n} value={n} />)}</datalist></F>
        <F l="Prazo"><D v={v} set={set} k="prazo" /></F>
        <F l="Situação"><S v={v} set={set} k="status" opcoes={STATUS_OPP} /></F>
      </Grade>
      <div style={{ display: "flex", gap: 8 }}>
        <Botao onClick={ok}>Salvar</Botao>
        <button style={styles.retrySaveBtn} onClick={onFechar}>Cancelar</button>
      </div>
    </Modal>
  );
}

function FormProdutoVK({ inicial, onSalvar, onFechar }) {
  const [v, set] = useState(inicial);
  const [erro, setErro] = useState("");
  const novo = !inicial._editando;
  function ok() {
    if (!v.nome.trim()) { setErro("Dê um nome ao produto da VK."); return; }
    onSalvar(v);
  }
  return (
    <Modal titulo={novo ? "Novo produto da VK (para comparar)" : "Editar produto da VK"} onFechar={onFechar}>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Grade min={160}>
        <F l="Nome do produto *" span><T v={v} set={set} k="nome" autoFocus /></F>
        <F l="Marca"><T v={v} set={set} k="marca" /></F>
        <F l="Categoria"><T v={v} set={set} k="categoria" /></F>
        <BlocoEmbalagem v={v} set={set} />
        {novo && <F l="Preço de venda atual (R$)"><T v={v} set={set} k="preco" inputMode="decimal" /></F>}
        {novo && <F l="Data deste preço"><D v={v} set={set} k="vistoEm" /></F>}
      </Grade>
      <div style={{ fontSize: 12, color: MUTED, marginBottom: 8 }}>Estes preços são digitados por você; o sistema não busca preços de outros programas.</div>
      <div style={{ display: "flex", gap: 8 }}>
        <Botao onClick={ok}>Salvar</Botao>
        <button style={styles.retrySaveBtn} onClick={onFechar}>Cancelar</button>
      </div>
    </Modal>
  );
}

function FormVinculo({ concorrentes, produtosVK, inicial, onSalvar, onFechar }) {
  const [v, set] = useState({ concorrenteId: "", produtoId: "", vkId: "", confirmo: false, ...inicial });
  const [erro, setErro] = useState("");
  const c = concorrentes.find((x) => x.id === v.concorrenteId);
  const prodOpc = {};
  (c ? c.produtos : []).forEach((p) => { prodOpc[p.id] = `${p.nome}${p.marca ? " — " + p.marca : ""}`; });
  const vkOpc = {};
  produtosVK.forEach((x) => { vkOpc[x.id] = `${x.nome}${x.marca ? " — " + x.marca : ""}`; });
  function ok() {
    if (!v.concorrenteId || !v.produtoId || !v.vkId) { setErro("Escolha o concorrente, o produto dele e o produto da VK."); return; }
    if (!v.confirmo) { setErro("Marque a confirmação: o sistema nunca presume que dois produtos são equivalentes."); return; }
    onSalvar(v);
  }
  return (
    <Modal titulo="Vincular produto concorrente a produto da VK" onFechar={onFechar}>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Grade min={200}>
        <F l="Concorrente"><S v={{ ...v }} set={(n) => set({ ...n, produtoId: n.concorrenteId !== v.concorrenteId ? "" : n.produtoId })} k="concorrenteId" opcoes={Object.fromEntries(concorrentes.map((x) => [x.id, x.nome]))} vazio="Escolha..." /></F>
        <F l="Produto do concorrente"><S v={v} set={set} k="produtoId" opcoes={prodOpc} vazio="Escolha..." /></F>
        <F l="Produto equivalente da VK" span><S v={v} set={set} k="vkId" opcoes={vkOpc} vazio="Escolha..." /></F>
      </Grade>
      {!produtosVK.length && <Aviso>Cadastre primeiro o produto da VK na aba "Comparação com a VK".</Aviso>}
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 14, margin: "6px 0 14px" }}>
        <input type="checkbox" checked={v.confirmo} onChange={(e) => set({ ...v, confirmo: e.target.checked })} style={{ marginTop: 3 }} />
        Confirmo que estes dois produtos são equivalentes para comparação.
      </label>
      <div style={{ display: "flex", gap: 8 }}>
        <Botao onClick={ok}>Confirmar vínculo</Botao>
        <button style={styles.retrySaveBtn} onClick={onFechar}>Cancelar</button>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------------------------------
// Ficha individual do concorrente
// ------------------------------------------------------------------------------------------
function Linha({ r, v }) {
  return (
    <div style={{ display: "flex", gap: 8, fontSize: 13.5, padding: "5px 0", borderBottom: `1px dashed ${BORDER}` }}>
      <span style={{ color: MUTED, flex: "0 0 38%", minWidth: 0 }}>{r}</span>
      <span style={{ flex: 1, minWidth: 0, wordBreak: "break-word", whiteSpace: "pre-wrap" }}>{v || "—"}</span>
    </div>
  );
}

function ItemEvento({ e, c, nivel, h, mostrarEmpresa }) {
  return (
    <div style={{ ...cartao, marginBottom: 8, padding: 12 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 4 }}>
        <PilulaImp i={e.importancia} />
        <strong style={{ fontSize: 13.5 }}>{CATEGORIAS_EVENTO[e.categoria]}</strong>
        {e.legado && <Pilula texto="diário antigo" cor={MUTED} fundo="transparent" />}
        {mostrarEmpresa && <button style={{ ...btnPeq, border: "none", padding: 0, color: ACCENT }} onClick={() => h.abrir(c.id)}>{c.nome}</button>}
        <span style={{ marginLeft: "auto", fontSize: 12.5, color: MUTED }}>{fmtData(e.dataDescoberta)}</span>
      </div>
      <div style={{ fontSize: 14, whiteSpace: "pre-wrap" }}>{e.descricao}</div>
      <div style={{ fontSize: 12.5, color: MUTED, marginTop: 4, display: "flex", gap: 10, flexWrap: "wrap" }}>
        {e.dataFato && e.dataFato !== e.dataDescoberta && <span>Aconteceu em {fmtData(e.dataFato)}</span>}
        {e.fonte && <span>Fonte: {e.fonte}</span>}
        {e.responsavel && <span>Registrado por {e.responsavel}</span>}
        <Links url={e.link} texto="Link" />
        {(e.evidencias || []).map((x, i) => <Links key={i} url={x.link} texto={x.rotulo || "Evidência"} />)}
      </div>
      <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
        {!e.legado && pode(nivel, "registrar") && <button style={btnPeq} onClick={() => h.editarEvento(c.id, e)}><Pencil size={12} /> Editar</button>}
        {e.legado && pode(nivel, "editar") && <button style={btnPeq} onClick={() => h.reclassificar(c.id, e)}>Reclassificar</button>}
        {pode(nivel, "excluirRegistro") && <button style={btnPerigo} onClick={() => h.excluirEvento(c.id, e)}><Trash2 size={12} /> Excluir</button>}
      </div>
    </div>
  );
}

function Ficha({ c, vks, nivel, h, usuarioId, onVoltar, abaInicial }) {
  const [aba, setAba] = useState(abaInicial || "geral");
  const chave = `ci_visto_${usuarioId || "x"}_${c.id}`;
  const [visto] = useState(() => { try { return localStorage.getItem(chave) || ""; } catch { return ""; } });
  useEffect(() => () => { try { localStorage.setItem(chave, hojeISO()); } catch { /* sem armazenamento */ } }, [chave]);
  const hoje = hojeISO();
  const tl = useMemo(() => linhaDoTempo(c), [c]);
  const novidades = visto ? tl.filter((i) => i.data > visto && i.tipo !== "Cadastro") : [];
  const [prodSel, setProdSel] = useState("");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const dias = diasDesde(ultimaAtividade(c), hoje);
  const nPrecos = c.produtos.reduce((s, p) => s + p._precos.length, 0);
  const nAlt = c.produtos.reduce((s, p) => s + p._precos.filter((x) => x.mudou).length, 0);

  const abas = [["geral", "Visão geral"], ["produtos", `Produtos (${c.produtos.length})`], ["precos", "Preços"], ["monit", `Monitoramentos (${c.eventos.length})`], ["mkt", `Marketing (${c.marketing.length})`], ["analise", "Análise estratégica"], ["hist", "Histórico"]];

  const precoSeries = useMemo(() => {
    const cc = { ...c, produtos: c.produtos.filter((p) => !prodSel || p.id === prodSel).map((p) => ({ ...p, _precos: p._precos.filter((x) => dentroDoPeriodo(x.data, de, ate)) })) };
    return seriesDePrecos([cc], { max: 6 });
  }, [c, prodSel, de, ate]);

  return (
    <div style={{ padding: "4px 2px" }}>
      <button style={{ ...btnPeq, marginBottom: 10 }} onClick={onVoltar}><ArrowLeft size={14} /> Voltar</button>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 6 }}>
        <div style={{ ...styles.sectorsHomeTitle, marginRight: 4 }}>{c.nome}</div>
        {c.classificacao && <Pilula texto={`Concorrente ${CLASSIFICACOES[c.classificacao].toLowerCase()}`} cor={ACCENT} fundo="transparent" />}
        <PilulaAmeaca a={c.ameaca} />
        {c.status === "inativo" && <Pilula texto="Inativo" cor={MUTED} />}
      </div>
      <div style={{ color: MUTED, fontSize: 13.5, marginBottom: 10 }}>{[c.razaoSocial, [c.cidade, c.estado].filter(Boolean).join("/"), c.segmento].filter(Boolean).join(" · ") || "Sem detalhes cadastrados"}</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        {pode(nivel, "editar") && <button style={btnPeq} onClick={() => h.editarConcorrente(c)}><Pencil size={13} /> Editar cadastro</button>}
        {pode(nivel, "inativar") && (c.status === "inativo"
          ? <button style={btnPeq} onClick={() => h.inativar(c, false)}><ArchiveRestore size={13} /> Reativar</button>
          : <button style={btnPeq} onClick={() => h.inativar(c, true)}><Archive size={13} /> Inativar (arquivar)</button>)}
        {pode(nivel, "excluirConcorrente") && c.status === "inativo" && <button style={btnPerigo} onClick={() => h.excluirConcorrente(c)}><Trash2 size={13} /> Excluir definitivamente</button>}
      </div>

      {visto ? (
        novidades.length ? (
          <div style={{ background: TINT, border: `1px solid ${ACCENT}`, borderRadius: 10, padding: "10px 12px", marginBottom: 12 }}>
            <b>Novidades desde sua última consulta ({fmtData(visto)}): {novidades.length}</b>
            {novidades.slice(0, 5).map((n, i) => <div key={i} style={{ fontSize: 13, marginTop: 3 }}>{fmtData(n.data)} · {n.tipo}: {n.texto}</div>)}
            {novidades.length > 5 && <div style={{ fontSize: 12.5, color: MUTED, marginTop: 3 }}>e mais {novidades.length - 5} na aba Histórico.</div>}
          </div>
        ) : <div style={{ fontSize: 13, color: MUTED, marginBottom: 12 }}>Nada novo desde sua última consulta ({fmtData(visto)}).</div>
      ) : <div style={{ fontSize: 13, color: MUTED, marginBottom: 12 }}>Primeira vez que você abre esta ficha neste aparelho — as novidades passam a aparecer a partir da próxima consulta.</div>}

      <Aba abas={abas} ativa={aba} set={setAba} />

      {aba === "geral" && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(135px, 100%), 1fr))", gap: 8, marginBottom: 14 }}>
            <Kpi r="Produtos" v={c.produtos.length} />
            <Kpi r="Preços registrados" v={nPrecos} sub={`${nAlt} alteração(ões)`} />
            <Kpi r="Monitoramentos" v={c.eventos.length} />
            <Kpi r="Campanhas" v={c.marketing.length} />
            <Kpi r="Última atividade" v={dias === null ? "—" : dias === 0 ? "hoje" : `${dias} d`} sub={fmtData(ultimaAtividade(c))} cor={dias >= 60 ? DANGER : INK} alerta={dias >= 90} />
          </div>
          <Grade min={300}>
            <div style={cartao}>
              <Titulo>Dados da empresa</Titulo>
              <Linha r="CNPJ" v={c.cnpj} /><Linha r="Endereço" v={c.endereco} /><Linha r="Região de atuação" v={c.regiaoAtuacao} />
              <Linha r="Site" v={c.site && <Links url={c.site} texto={c.site} />} /><Linha r="Instagram" v={c.instagram} /><Linha r="Facebook" v={c.facebook} /><Linha r="Outros canais" v={c.outrosCanais} />
              <Linha r="Porte" v={c.porte} /><Linha r="Público-alvo" v={c.publicoAlvo} /><Linha r="Regiões atendidas" v={c.regioesAtendidas} /><Linha r="Canais de distribuição" v={c.canais} />
              <Linha r="Marcas próprias" v={c.marcasProprias} /><Linha r="Marcas revendidas" v={c.marcasRevendidas} />
              <Linha r="Cadastrado" v={`${fmtData(diaBR(c.criadoEm))}${c.criadoPor ? " por " + c.criadoPor : ""}`} />
              <Linha r="Última atualização" v={c.atualizadoEm ? `${fmtData(diaBR(c.atualizadoEm))}${c.atualizadoPor ? " por " + c.atualizadoPor : ""}` : ""} />
            </div>
            <div style={cartao}>
              <Titulo>Últimos acontecimentos</Titulo>
              {tl.length === 0 && <Vazio>Nada registrado ainda.</Vazio>}
              {tl.slice(0, 7).map((i, k) => <div key={k} style={{ fontSize: 13.5, padding: "5px 0", borderBottom: `1px dashed ${BORDER}` }}><span style={{ color: MUTED }}>{fmtData(i.data)}</span> · <b>{i.tipo}</b><div>{i.texto}</div></div>)}
              <div style={{ marginTop: 10 }}><div style={rotulo}>Nível de ameaça</div><PilulaAmeaca a={c.ameaca} />{c.justificativaAmeaca && <div style={{ fontSize: 13, marginTop: 4 }}>{c.justificativaAmeaca}</div>}</div>
            </div>
          </Grade>
        </>
      )}

      {aba === "produtos" && (
        <>
          <Titulo acao={pode(nivel, "editar") && <Botao icone={Plus} onClick={() => h.novoProduto(c.id)}>Produto</Botao>}>Catálogo de produtos</Titulo>
          {c.produtos.length === 0 && <Vazio>Nenhum produto cadastrado.</Vazio>}
          {c.produtos.map((p) => {
            const u = p._ultimo;
            const vk = p.vkId ? vks.find((x) => x.id === p.vkId) : null;
            return (
              <div key={p.id} style={{ ...cartao, marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <div><strong>{p.nome}</strong>{p.marca && <span style={{ color: MUTED }}> · {p.marca}</span>}<div style={{ fontSize: 12.5, color: MUTED }}>{[p.categoria, p.tipoProduto, descreverEmbalagem(p._emb)].filter((x) => x && x !== "—").join(" · ")}</div></div>
                  <div style={{ textAlign: "right" }}><div style={{ fontWeight: 700, fontSize: 17 }}>{u ? brl(u.preco) : "—"}</div><div style={{ fontSize: 12.5, color: MUTED }}>{u && u.calc.ok ? `${fmtPorBase(u.calc)}${u.calc.estimado ? " (peso do cadastro antigo)" : ""}` : u ? "sem preço por kg (" + u.calc.motivo.replace(/\.$/, "") + ")" : ""}</div></div>
                </div>
                <div style={{ fontSize: 12.5, color: MUTED, marginTop: 4 }}>{u ? `Visto em ${fmtData(u.data)}${u.local ? " · " + u.local : ""}` : "Sem preço registrado"}{u && u.variacao !== null && u.mudou ? ` · ${mudanca(u.variacao)} vs. anterior` : ""}</div>
                {p.aprender && <div style={{ fontSize: 13.5, marginTop: 5 }}><b>Aprender:</b> {p.aprender}</div>}
                {p.obs && <div style={{ fontSize: 13.5, marginTop: 3 }}>{p.obs}</div>}
                <div style={{ fontSize: 13, marginTop: 5, display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <Links url={p.link} texto="Link de referência" />
                  {vk && <span style={{ color: SUCCESS_GREEN }}>Equivale a: <b>{vk.nome}</b> (VK)</span>}
                </div>
                <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                  {pode(nivel, "atualizarPreco") && <button style={btnPeq} onClick={() => h.novoPreco(c.id, p)}><TrendingUp size={12} /> Atualizar preço</button>}
                  {pode(nivel, "editar") && <button style={btnPeq} onClick={() => h.editarProduto(c.id, p)}><Pencil size={12} /> Editar</button>}
                  {pode(nivel, "editar") && !p.vkId && <button style={btnPeq} onClick={() => h.vincular({ concorrenteId: c.id, produtoId: p.id })}><Link2 size={12} /> Vincular à VK</button>}
                  {pode(nivel, "editar") && p.vkId && <button style={btnPeq} onClick={() => h.desvincular(c.id, p)}>Desvincular</button>}
                  {pode(nivel, "excluirRegistro") && <button style={btnPerigo} onClick={() => h.excluirProduto(c.id, p)}><Trash2 size={12} /> Excluir</button>}
                </div>
              </div>
            );
          })}
        </>
      )}

      {aba === "precos" && (
        <>
          <Filtros>
            <Mini l="Produto"><select style={styles.select} value={prodSel} onChange={(e) => setProdSel(e.target.value)}><option value="">Todos</option>{c.produtos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Mini>
            <Mini l="De" w={130}><input type="date" style={styles.input} value={de} onChange={(e) => setDe(e.target.value)} /></Mini>
            <Mini l="Até" w={130}><input type="date" style={styles.input} value={ate} onChange={(e) => setAte(e.target.value)} /></Mini>
          </Filtros>
          <Grafico titulo="Evolução do preço" svg={svgLinhasTempo({ series: precoSeries.series, rotuloY: `R$/${precoSeries.rotulo}`, ...TEMA })} nota={precoSeries.deFora ? `${precoSeries.deFora} produto(s) com outra unidade de medida ficaram fora do gráfico, porque não são comparáveis.` : "Preço por kg (ou por litro), calculado com o peso informado em cada registro."} />
          <div style={{ height: 12 }} />
          <Rolagem>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["Data", "Produto", "Preço", "Preço/kg", "Variação", "Onde", "Fonte", ""].map((x) => <th key={x} style={th}>{x}</th>)}</tr></thead>
              <tbody>
                {c.produtos.filter((p) => !prodSel || p.id === prodSel).flatMap((p) => p._precos.filter((x) => dentroDoPeriodo(x.data, de, ate)).map((x) => ({ p, x }))).sort((a, b) => b.x.data.localeCompare(a.x.data)).map(({ p, x }) => (
                  <tr key={x.id}>
                    <td style={td}>{fmtData(x.data)}</td><td style={td}>{p.nome}</td><td style={{ ...td, fontWeight: 700 }}>{brl(x.preco)}</td>
                    <td style={td}>{x.calc.ok ? fmtPorBase(x.calc) : <span style={{ color: MUTED }} title={x.calc.motivo}>—</span>}</td>
                    <td style={{ ...td, color: x.variacao > 0 ? DANGER : x.variacao < 0 ? SUCCESS_GREEN : MUTED }}>{mudanca(x.variacao)}</td>
                    <td style={td}>{x.local}</td><td style={td}><Links url={x.link} /></td>
                    <td style={td}>{pode(nivel, "excluirRegistro") && <button style={btnPerigo} onClick={() => h.excluirPreco(c.id, p, x)}><Trash2 size={12} /></button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {nPrecos === 0 && <div style={{ padding: 12 }}><Vazio>Nenhum preço registrado.</Vazio></div>}
          </Rolagem>
        </>
      )}

      {aba === "monit" && (
        <>
          <Titulo acao={pode(nivel, "registrar") && <Botao icone={Plus} onClick={() => h.novoEvento(c.id)}>Registrar</Botao>}>Radar de mercado</Titulo>
          {c.eventos.length === 0 && <Vazio>Nenhum acontecimento registrado.</Vazio>}
          {c.eventos.map((e) => <ItemEvento key={e.id} e={e} c={c} nivel={nivel} h={h} />)}
        </>
      )}

      {aba === "mkt" && (
        <>
          <Titulo acao={pode(nivel, "registrar") && <Botao icone={Plus} onClick={() => h.novaCampanha(c.id)}>Campanha</Botao>}>Campanhas e ações públicas</Titulo>
          {c.marketing.length === 0 && <Vazio>Nenhuma campanha registrada.</Vazio>}
          {[...c.marketing].sort((a, b) => String(b.data).localeCompare(String(a.data))).map((m) => <ItemCampanha key={m.id} m={m} c={c} nivel={nivel} h={h} />)}
        </>
      )}

      {aba === "analise" && (
        <Grade min={280}>
          <div style={cartao}><Titulo>Pontos fortes</Titulo><div style={{ whiteSpace: "pre-wrap", fontSize: 14 }}>{c.fortes || "—"}</div></div>
          <div style={cartao}><Titulo>Pontos fracos</Titulo><div style={{ whiteSpace: "pre-wrap", fontSize: 14 }}>{c.fracos || "—"}</div></div>
          <div style={cartao}><Titulo>Diferenciais percebidos</Titulo><div style={{ whiteSpace: "pre-wrap", fontSize: 14 }}>{c.diferenciais || "—"}</div></div>
          <div style={cartao}><Titulo>Posicionamento comercial</Titulo><div style={{ whiteSpace: "pre-wrap", fontSize: 14 }}>{c.posicionamento || "—"}</div></div>
          <div style={cartao}><Titulo>Nível de ameaça</Titulo><PilulaAmeaca a={c.ameaca} /><div style={{ whiteSpace: "pre-wrap", fontSize: 14, marginTop: 6 }}>{c.justificativaAmeaca || "Sem justificativa registrada."}</div></div>
          {pode(nivel, "editar") && <div><button style={btnPeq} onClick={() => h.editarConcorrente(c)}><Pencil size={13} /> Editar análise</button></div>}
        </Grade>
      )}

      {aba === "hist" && (
        <div>
          {tl.length === 0 && <Vazio>Nada registrado ainda.</Vazio>}
          {tl.map((i, k) => (
            <div key={k} style={{ display: "flex", gap: 10, padding: "8px 0", borderBottom: `1px solid ${BORDER}` }}>
              <div style={{ flex: "0 0 78px", color: MUTED, fontSize: 13 }}>{fmtData(i.data)}</div>
              <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 600, fontSize: 13.5 }}>{i.tipo}</div><div style={{ fontSize: 13.5, wordBreak: "break-word" }}>{i.texto}</div></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ItemCampanha({ m, c, nivel, h, mostrarEmpresa }) {
  return (
    <div style={{ ...cartao, marginBottom: 8, padding: 12 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 4 }}>
        <Pilula texto={TIPOS_CAMPANHA[m.tipoCampanha] || "Campanha"} cor={ACCENT} fundo="transparent" />
        {m.canal && <strong style={{ fontSize: 13.5 }}>{m.canal}</strong>}
        {mostrarEmpresa && <button style={{ ...btnPeq, border: "none", padding: 0, color: ACCENT }} onClick={() => h.abrir(c.id)}>{c.nome}</button>}
        <span style={{ marginLeft: "auto", fontSize: 12.5, color: MUTED }}>{fmtData(String(m.data).slice(0, 10))}</span>
      </div>
      {m.produto && <div style={{ fontSize: 13, color: MUTED }}>Produto: {m.produto}</div>}
      <div style={{ fontSize: 14, whiteSpace: "pre-wrap" }}>{m.descricao}</div>
      {m.obs && <div style={{ fontSize: 13, marginTop: 4 }}><b>Leitura estratégica:</b> {m.obs}</div>}
      <div style={{ fontSize: 12.5, display: "flex", gap: 10, marginTop: 4, flexWrap: "wrap" }}><Links url={m.link} texto="Publicação" /><Links url={m.evidencia} texto="Evidência" />{m.responsavel && <span style={{ color: MUTED }}>Registrado por {m.responsavel}</span>}</div>
      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
        {pode(nivel, "registrar") && <button style={btnPeq} onClick={() => h.editarCampanha(c.id, m)}><Pencil size={12} /> Editar</button>}
        {pode(nivel, "excluirRegistro") && <button style={btnPerigo} onClick={() => h.excluirCampanha(c.id, m)}><Trash2 size={12} /> Excluir</button>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------
// Abas gerais
// ------------------------------------------------------------------------------------------
function Painel({ P, h, nivel, tamanho }) {
  const mov = useMemo(() => movimentacoes(P.ativos, 8), [P]);
  const atencao = useMemo(() => atencaoEstrategica(P.cs), [P]);
  const sp = useMemo(() => seriesDePrecos(P.ativos, { max: 5 }), [P]);
  const labels = P.meses.map(fmtMes);
  const pct = tamanho / LIMITE_DOC;
  return (
    <>
      {pct >= 0.5 && <Aviso tipo={pct >= 0.75 ? "erro" : "alerta"}>Espaço de dados: {(pct * 100).toFixed(0)}% do limite de um documento do Firebase está ocupado. Veja a aba Configurações antes de continuar cadastrando muita coisa.</Aviso>}
      {P.total === 0 && P.inativos === 0 && (
        <div style={{ ...cartao, marginBottom: 14, background: TINT }}>
          <b>Nenhum concorrente cadastrado ainda.</b>
          <div style={{ fontSize: 14, marginTop: 4 }}>Comece cadastrando o primeiro concorrente. Os indicadores e gráficos abaixo se preenchem sozinhos conforme você registra produtos, preços e acontecimentos — nada aqui é exemplo.</div>
          {pode(nivel, "cadastrar") && <div style={{ marginTop: 8 }}><Botao icone={Plus} onClick={h.novoConcorrente}>Novo concorrente</Botao></div>}
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(150px, 100%), 1fr))", gap: 8, marginBottom: 14 }}>
        <Kpi r="Concorrentes ativos" v={P.total} sub={P.inativos ? `${P.inativos} inativo(s)` : ""} onClick={() => h.irPara("concorrentes")} />
        <Kpi r="Diretos" v={P.diretos} />
        <Kpi r="Indiretos" v={P.indiretos} />
        <Kpi r="Ameaça alta" v={P.ameacaAlta} cor={P.ameacaAlta ? DANGER : INK} />
        <Kpi r="Produtos concorrentes" v={P.produtos} onClick={() => h.irPara("produtos")} />
        <Kpi r="Monitoramentos no mês" v={P.monitoramentosMes} sub="radar + campanhas + preços" />
        <Kpi r="Alterações de preço" v={P.alteracoesPreco} sub={`${P.alteracoesPrecoMes} neste mês`} />
        <Kpi r="Oportunidades" v={P.oportunidades} onClick={() => h.irPara("oportunidades")} />
        <Kpi r="Oportunidades pendentes" v={P.oportunidadesPendentes} cor={P.oportunidadesPendentes ? ACCENT : INK} />
        <Kpi r="Sem atualização há +30 dias" v={P.sem30} cor={P.sem30 ? WARNING_ORANGE : INK} />
        <Kpi r="Sem atualização há +60 dias" v={P.sem60} cor={P.sem60 ? DANGER : INK} />
        <Kpi r="Sem atualização há +90 dias" v={P.sem90} cor={P.sem90 ? DANGER : INK} alerta={P.sem90 > 0} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(310px, 100%), 1fr))", gap: 12, marginBottom: 14 }}>
        <Grafico titulo="Monitoramentos por mês" svg={svgBarras({ largura: 360, altura: 210, labels, empilhado: true, series: [{ nome: "Radar", cor: PALETA[0], valores: P.serieMonitoramentos.radar }, { nome: "Campanhas", cor: PALETA[1], valores: P.serieMonitoramentos.marketing }, { nome: "Preços", cor: PALETA[2], valores: P.serieMonitoramentos.preco }], ...TEMA })} />
        <Grafico titulo="Evolução dos preços (principais produtos)" svg={svgLinhasTempo({ largura: 360, altura: 230, series: sp.series, rotuloY: `R$/${sp.rotulo}`, ...TEMA })} nota={sp.deFora ? `${sp.deFora} produto(s) em outra unidade ficaram de fora.` : "Mostra os produtos com mais registros de preço."} />
        <Grafico titulo="Concorrentes por nível de ameaça" svg={svgRosca({ fatias: [{ rotulo: "Alta", valor: P.ameacas.alta, cor: DANGER }, { rotulo: "Média", valor: P.ameacas.media, cor: WARNING_ORANGE }, { rotulo: "Baixa", valor: P.ameacas.baixa, cor: SUCCESS_GREEN }], ...TEMA })} />
        <Grafico titulo="Movimentações por categoria" svg={svgBarrasH({ largura: 360, itens: Object.entries(P.categorias).sort((a, b) => b[1] - a[1]).map(([k, v], i) => ({ rotulo: CATEGORIAS_EVENTO[k], valor: v, cor: PALETA[i % PALETA.length] })), ...TEMA })} />
        <Grafico titulo="Oportunidades ao longo do tempo" svg={svgBarras({ largura: 360, altura: 210, labels, series: [{ nome: "Identificadas", cor: PALETA[0], valores: P.serieOppIdentificadas }, { nome: "Concluídas", cor: PALETA[2], valores: P.serieOppConcluidas }], ...TEMA })} />
      </div>

      <Grade min={320}>
        <div style={cartao}>
          <Titulo>Últimas movimentações</Titulo>
          {mov.length === 0 && <Vazio>Nenhuma movimentação registrada ainda.</Vazio>}
          {mov.map((m, i) => (
            <div key={i} style={{ padding: "6px 0", borderBottom: `1px dashed ${BORDER}`, fontSize: 13.5, cursor: "pointer" }} onClick={() => h.abrir(m.cid)}>
              <span style={{ color: MUTED }}>{fmtData(m.data)}</span> · <b>{m.c}</b> · {m.tipo}
              <div style={{ color: INK, wordBreak: "break-word" }}>{m.texto.length > 140 ? m.texto.slice(0, 139) + "…" : m.texto}</div>
            </div>
          ))}
        </div>
        <div style={{ ...cartao, borderColor: atencao.length ? WARNING_ORANGE : BORDER }}>
          <Titulo>Atenção estratégica</Titulo>
          {atencao.length === 0 && <Vazio>Nada pedindo atenção agora.</Vazio>}
          {atencao.slice(0, 8).map(({ c, motivos }) => (
            <div key={c.id} style={{ padding: "6px 0", borderBottom: `1px dashed ${BORDER}`, cursor: "pointer" }} onClick={() => h.abrir(c.id)}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}><b>{c.nome}</b><PilulaAmeaca a={c.ameaca} /></div>
              {motivos.slice(0, 3).map((m, i) => <div key={i} style={{ fontSize: 13, color: MUTED }}>• {m}</div>)}
            </div>
          ))}
        </div>
      </Grade>
    </>
  );
}

function ListaConcorrentes({ cs, h, nivel }) {
  const [busca, setBusca] = useState("");
  const [cl, setCl] = useState("");
  const [am, setAm] = useState("");
  const [st, setSt] = useState("ativo");
  const termo = busca.trim().toLowerCase();
  const vis = cs.filter((c) => (!st || c.status === st) && (!cl || c.classificacao === cl) && (!am || c.ameaca === am) && (!termo || [c.nome, c.razaoSocial, c.cidade, c.estado, c.segmento].join(" ").toLowerCase().includes(termo))).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const hoje = hojeISO();
  return (
    <>
      <Filtros>
        <Mini l="Buscar" w={180}><div style={{ position: "relative" }}><Search size={14} color={MUTED} style={{ position: "absolute", left: 9, top: 11 }} /><input style={{ ...styles.input, paddingLeft: 30 }} placeholder="Nome, cidade, segmento" value={busca} onChange={(e) => setBusca(e.target.value)} /></div></Mini>
        <Mini l="Tipo" w={120}><select style={styles.select} value={cl} onChange={(e) => setCl(e.target.value)}><option value="">Todos</option>{Object.entries(CLASSIFICACOES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Mini>
        <Mini l="Ameaça" w={110}><select style={styles.select} value={am} onChange={(e) => setAm(e.target.value)}><option value="">Todas</option>{Object.entries(AMEACAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Mini>
        <Mini l="Situação" w={110}><select style={styles.select} value={st} onChange={(e) => setSt(e.target.value)}><option value="ativo">Ativos</option><option value="inativo">Inativos</option><option value="">Todos</option></select></Mini>
        {pode(nivel, "cadastrar") && <Botao icone={Plus} onClick={h.novoConcorrente}>Novo concorrente</Botao>}
      </Filtros>
      {vis.length === 0 && <Vazio>{cs.length ? "Nenhum concorrente com esses filtros." : "Nenhum concorrente cadastrado ainda."}</Vazio>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(300px, 100%), 1fr))", gap: 10 }}>
        {vis.map((c) => {
          const ult = ultimaAtividade(c);
          const dias = diasDesde(ult, hoje);
          return (
            <div key={c.id} style={{ ...cartao, cursor: "pointer", opacity: c.status === "inativo" ? 0.7 : 1 }} onClick={() => h.abrir(c.id)}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}><strong style={{ fontSize: 15.5 }}>{c.nome}</strong><PilulaAmeaca a={c.ameaca} /></div>
              <div style={{ color: MUTED, fontSize: 13, marginTop: 3 }}>{[c.classificacao && CLASSIFICACOES[c.classificacao], [c.cidade, c.estado].filter(Boolean).join("/"), c.segmento, c.status === "inativo" && "inativo"].filter(Boolean).join(" · ") || "Sem detalhes ainda"}</div>
              <div style={{ fontSize: 13, marginTop: 6 }}>{c.produtos.length} produto(s) · {c.eventos.length} registro(s) no radar · {c.marketing.length} campanha(s)</div>
              <div style={{ fontSize: 12.5, marginTop: 3, color: dias >= 60 ? DANGER : MUTED, fontWeight: dias >= 60 ? 700 : 400 }}>{ult ? `Última atividade: ${fmtData(ult)}${dias >= 60 ? ` (${dias} dias)` : ""}` : "Sem atividade"}</div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function ProdutosPrecos({ cs, h, nivel }) {
  const [busca, setBusca] = useState("");
  const [cid, setCid] = useState("");
  const [marca, setMarca] = useState("");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const linhas = [];
  cs.filter((c) => c.status !== "inativo").forEach((c) => c.produtos.forEach((p) => linhas.push({ c, p })));
  const marcas = [...new Set(linhas.map((l) => l.p.marca).filter(Boolean))].sort();
  const termo = busca.trim().toLowerCase();
  const vis = linhas.filter(({ c, p }) => (!cid || c.id === cid) && (!marca || p.marca === marca) && (!termo || [p.nome, p.categoria, p.tipoProduto].join(" ").toLowerCase().includes(termo)));
  const serie = useMemo(() => {
    const ok = new Set(vis.map((l) => l.p.id));
    const cc = cs.map((c) => ({ ...c, produtos: c.produtos.map((p) => ({ ...p, _precos: p._precos.filter((x) => dentroDoPeriodo(x.data, de, ate)) })) }));
    return seriesDePrecos(cc, { max: 6, filtro: (c, p) => ok.has(p.id) });
  }, [cs, vis.length, cid, marca, termo, de, ate]);
  return (
    <>
      <Filtros>
        <Mini l="Concorrente" w={160}><select style={styles.select} value={cid} onChange={(e) => setCid(e.target.value)}><option value="">Todos</option>{cs.filter((c) => c.status !== "inativo").map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></Mini>
        <Mini l="Marca" w={130}><select style={styles.select} value={marca} onChange={(e) => setMarca(e.target.value)}><option value="">Todas</option>{marcas.map((m) => <option key={m}>{m}</option>)}</select></Mini>
        <Mini l="Produto" w={150}><input style={styles.input} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome ou categoria" /></Mini>
        <Mini l="Preços de" w={130}><input type="date" style={styles.input} value={de} onChange={(e) => setDe(e.target.value)} /></Mini>
        <Mini l="até" w={130}><input type="date" style={styles.input} value={ate} onChange={(e) => setAte(e.target.value)} /></Mini>
      </Filtros>
      <Grafico titulo="Evolução histórica de preço" svg={svgLinhasTempo({ series: serie.series, rotuloY: `R$/${serie.rotulo}`, ...TEMA })} nota={serie.deFora ? `${serie.deFora} produto(s) em unidade diferente não foram desenhados (não são comparáveis).` : "Os 6 produtos filtrados com mais registros. Use os filtros para escolher quais comparar."} />
      <div style={{ height: 12 }} />
      <Rolagem>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
          <thead><tr>{["Concorrente", "Produto", "Marca", "Embalagem", "Último preço", "Preço/kg", "Visto em", "Var.", "VK"].map((x) => <th key={x} style={th}>{x}</th>)}</tr></thead>
          <tbody>
            {vis.map(({ c, p }) => {
              const u = p._ultimo;
              return (
                <tr key={p.id} style={{ cursor: "pointer" }} onClick={() => h.abrir(c.id, "produtos")}>
                  <td style={td}>{c.nome}</td><td style={{ ...td, fontWeight: 600 }}>{p.nome}</td><td style={td}>{p.marca}</td><td style={td}>{descreverEmbalagem(p._emb)}</td>
                  <td style={{ ...td, fontWeight: 700 }}>{u ? brl(u.preco) : "—"}</td>
                  <td style={td}>{u && u.calc.ok ? fmtPorBase(u.calc) : "—"}</td><td style={td}>{u ? fmtData(u.data) : "—"}</td>
                  <td style={{ ...td, color: u && u.variacao > 0 ? DANGER : SUCCESS_GREEN }}>{u && u.mudou ? mudanca(u.variacao) : ""}</td>
                  <td style={td}>{p.vkId ? "✔" : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {vis.length === 0 && <div style={{ padding: 12 }}><Vazio>{linhas.length ? "Nenhum produto com esses filtros." : "Nenhum produto cadastrado. Abra um concorrente e cadastre os produtos dele."}</Vazio></div>}
      </Rolagem>
    </>
  );
}

function ComparacaoVK({ cs, vks, intel, h, nivel }) {
  const grupos = useMemo(() => comparacoesVK(cs.filter((c) => c.status !== "inativo"), intel.produtosVK), [cs, intel]);
  const semVinculo = cs.reduce((s, c) => s + c.produtos.filter((p) => !p.vkId).length, 0);
  return (
    <>
      <Titulo acao={<div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{pode(nivel, "editar") && <Botao icone={Plus} onClick={h.novoVK}>Produto da VK</Botao>}{pode(nivel, "editar") && <Botao icone={Link2} fraco onClick={() => h.vincular({})}>Novo vínculo</Botao>}</div>}>Comparação com produtos da VK</Titulo>
      <div style={{ fontSize: 13.5, color: MUTED, marginBottom: 12 }}>Você escolhe e confirma quais produtos se equivalem; o sistema nunca faz isso sozinho. A diferença é do concorrente em relação à VK (positivo = o concorrente é mais caro).</div>
      {grupos.length === 0 && <Vazio>Nenhum produto da VK cadastrado ainda. Cadastre um produto da VK e depois vincule a ele os produtos concorrentes equivalentes.</Vazio>}
      {grupos.map(({ vk, linhas }) => {
        const itens = [];
        if (vk._ultimo && vk._ultimo.calc.ok) itens.push({ rotulo: `VK — ${vk.nome}`, valor: Number(vk._ultimo.calc.valor.toFixed(2)), cor: ACCENT, classe: vk._ultimo.calc.classe });
        linhas.forEach((l, i) => { if (l.cmp.ok) itens.push({ rotulo: `${l.c.nome} — ${l.p.nome}`, valor: Number(l.cPreco.calc.valor.toFixed(2)), cor: PALETA[(i + 1) % PALETA.length] }); });
        return (
          <div key={vk.id} style={{ ...cartao, marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
              <div><strong style={{ fontSize: 16 }}>{vk.nome}</strong>{vk.marca && <span style={{ color: MUTED }}> · {vk.marca}</span>}<div style={{ fontSize: 13, color: MUTED }}>{descreverEmbalagem(vk._emb)} · {vk._ultimo ? `${brl(vk._ultimo.preco)} em ${fmtData(vk._ultimo.data)} (${vk._ultimo.calc.ok ? fmtPorBase(vk._ultimo.calc) : "sem preço/kg"})` : "sem preço registrado"}</div></div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {pode(nivel, "atualizarPreco") && <button style={btnPeq} onClick={() => h.precoVK(vk)}><TrendingUp size={12} /> Preço da VK</button>}
                {pode(nivel, "editar") && <button style={btnPeq} onClick={() => h.editarVK(vk)}><Pencil size={12} /> Editar</button>}
                {pode(nivel, "excluirRegistro") && <button style={btnPerigo} onClick={() => h.excluirVK(vk)}><Trash2 size={12} /></button>}
              </div>
            </div>
            {linhas.length === 0 ? <Vazio>Nenhum produto concorrente vinculado.</Vazio> : (
              <>
                <Rolagem>
                  <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 820 }}>
                    <thead><tr>{["Concorrente / produto", "Marca", "Embalagem", "Preço", "Preço/kg", "Diferença", "%", "Consulta", "Confiança", ""].map((x) => <th key={x} style={th}>{x}</th>)}</tr></thead>
                    <tbody>
                      {linhas.map((l) => (
                        <tr key={l.p.id}>
                          <td style={td}><b>{l.c.nome}</b><div style={{ color: MUTED, fontSize: 12.5 }}>{l.p.nome}</div></td><td style={td}>{l.p.marca}</td><td style={td}>{descreverEmbalagem(l.p._emb)}</td>
                          <td style={{ ...td, fontWeight: 700 }}>{brl(l.cPreco && l.cPreco.preco)}</td><td style={td}>{fmtPorBase(l.cPreco && l.cPreco.calc)}</td>
                          <td style={{ ...td, color: l.cmp.ok ? (l.cmp.difAbs > 0 ? SUCCESS_GREEN : l.cmp.difAbs < 0 ? DANGER : INK) : MUTED }}>{l.cmp.ok ? `${l.cmp.difAbs >= 0 ? "+" : ""}${brl(l.cmp.difAbs)}/${l.cmp.rotulo}` : "—"}</td>
                          <td style={td}>{l.cmp.ok ? mudanca(l.cmp.difPct) : ""}</td>
                          <td style={td}>{fmtData(l.cPreco && l.cPreco.data)}</td>
                          <td style={{ ...td, fontSize: 12.5, color: l.cmp.ok && !l.avisos.length ? SUCCESS_GREEN : WARNING_ORANGE }}>{!l.cmp.ok ? l.cmp.motivo : l.avisos.length ? l.avisos.join(" ") : "Confiável"}</td>
                          <td style={td}>{pode(nivel, "editar") && <button style={btnPeq} onClick={() => h.desvincular(l.c.id, l.p)}>Desvincular</button>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Rolagem>
                <div style={{ marginTop: 10 }}><Grafico titulo={`Preço por ${itens.length ? "kg (ou L)" : "kg"} — ${vk.nome}`} svg={svgBarrasH({ itens, ...TEMA, vazio: "Sem preços comparáveis." })} /></div>
              </>
            )}
          </div>
        );
      })}
      {semVinculo > 0 && <div style={{ fontSize: 13, color: MUTED }}>{semVinculo} produto(s) de concorrentes ainda sem vínculo com a VK.</div>}
    </>
  );
}

function Radar({ cs, nivel, h }) {
  const [cid, setCid] = useState("");
  const [cat, setCat] = useState("");
  const [resp, setResp] = useState("");
  const [imp, setImp] = useState("");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [busca, setBusca] = useState("");
  const todos = [];
  cs.forEach((c) => c.eventos.forEach((e) => todos.push({ c, e })));
  const resps = [...new Set(todos.map((x) => x.e.responsavel).filter(Boolean))].sort();
  const termo = busca.trim().toLowerCase();
  const vis = todos.filter(({ c, e }) => (!cid || c.id === cid) && (!cat || e.categoria === cat) && (!resp || e.responsavel === resp) && (!imp || e.importancia === imp) && dentroDoPeriodo(e.dataDescoberta, de, ate) && (!termo || [e.descricao, e.fonte, c.nome].join(" ").toLowerCase().includes(termo))).sort((a, b) => b.e.dataDescoberta.localeCompare(a.e.dataDescoberta));
  return (
    <>
      <Titulo acao={pode(nivel, "registrar") && <Botao icone={Plus} onClick={() => h.novoEvento("")}>Registrar</Botao>}>Radar de mercado</Titulo>
      <Filtros>
        <Mini l="Buscar" w={150}><input style={styles.input} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Texto, fonte..." /></Mini>
        <Mini l="Empresa" w={140}><select style={styles.select} value={cid} onChange={(e) => setCid(e.target.value)}><option value="">Todas</option>{cs.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></Mini>
        <Mini l="Categoria" w={150}><select style={styles.select} value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Todas</option>{Object.entries(CATEGORIAS_EVENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Mini>
        <Mini l="Importância" w={110}><select style={styles.select} value={imp} onChange={(e) => setImp(e.target.value)}><option value="">Todas</option>{Object.entries(IMPORTANCIAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Mini>
        <Mini l="Responsável" w={130}><select style={styles.select} value={resp} onChange={(e) => setResp(e.target.value)}><option value="">Todos</option>{resps.map((r) => <option key={r}>{r}</option>)}</select></Mini>
        <Mini l="De" w={125}><input type="date" style={styles.input} value={de} onChange={(e) => setDe(e.target.value)} /></Mini>
        <Mini l="Até" w={125}><input type="date" style={styles.input} value={ate} onChange={(e) => setAte(e.target.value)} /></Mini>
      </Filtros>
      <div style={{ fontSize: 13, color: MUTED, marginBottom: 8 }}>{vis.length} registro(s)</div>
      {vis.length === 0 && <Vazio>{todos.length ? "Nada com esses filtros." : "Nenhum acontecimento registrado ainda."}</Vazio>}
      {vis.map(({ c, e }) => <ItemEvento key={c.id + e.id} e={e} c={c} nivel={nivel} h={h} mostrarEmpresa />)}
    </>
  );
}

function Marketing({ cs, nivel, h }) {
  const [cid, setCid] = useState("");
  const [tipo, setTipo] = useState("");
  const [canal, setCanal] = useState("");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const todos = [];
  cs.forEach((c) => c.marketing.forEach((m) => todos.push({ c, m })));
  const canais = [...new Set(todos.map((x) => x.m.canal).filter(Boolean))].sort();
  const vis = todos.filter(({ c, m }) => (!cid || c.id === cid) && (!tipo || m.tipoCampanha === tipo) && (!canal || m.canal === canal) && dentroDoPeriodo(String(m.data).slice(0, 10), de, ate)).sort((a, b) => String(b.m.data).localeCompare(String(a.m.data)));
  const meses = useMemo(() => ultimosMeses12(), []);
  const porMes = meses.map((m) => vis.filter((x) => String(x.m.data).slice(0, 7) === m).length);
  const porEmpresa = {};
  vis.forEach(({ c }) => { porEmpresa[c.nome] = (porEmpresa[c.nome] || 0) + 1; });
  const porTipo = {};
  vis.forEach(({ m }) => { const k = TIPOS_CAMPANHA[m.tipoCampanha] || "Outra"; porTipo[k] = (porTipo[k] || 0) + 1; });
  return (
    <>
      <Titulo acao={pode(nivel, "registrar") && <Botao icone={Plus} onClick={() => h.novaCampanha("")}>Campanha</Botao>}>Monitoramento de marketing</Titulo>
      <div style={{ fontSize: 13, color: MUTED, marginBottom: 10 }}>Registre ações públicas dos concorrentes. Valores investidos em publicidade só devem ser anotados com fonte confiável (o sistema não pede esse valor).</div>
      <Filtros>
        <Mini l="Empresa" w={140}><select style={styles.select} value={cid} onChange={(e) => setCid(e.target.value)}><option value="">Todas</option>{cs.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></Mini>
        <Mini l="Tipo" w={150}><select style={styles.select} value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">Todos</option>{Object.entries(TIPOS_CAMPANHA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Mini>
        <Mini l="Canal" w={130}><select style={styles.select} value={canal} onChange={(e) => setCanal(e.target.value)}><option value="">Todos</option>{canais.map((x) => <option key={x}>{x}</option>)}</select></Mini>
        <Mini l="De" w={125}><input type="date" style={styles.input} value={de} onChange={(e) => setDe(e.target.value)} /></Mini>
        <Mini l="Até" w={125}><input type="date" style={styles.input} value={ate} onChange={(e) => setAte(e.target.value)} /></Mini>
      </Filtros>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", gap: 12, marginBottom: 14 }}>
        <Grafico titulo="Campanhas por mês" svg={svgBarras({ largura: 360, altura: 210, labels: meses.map(fmtMes), series: [{ nome: "Campanhas", cor: PALETA[0], valores: porMes }], ...TEMA })} />
        <Grafico titulo="Frequência por concorrente" svg={svgBarrasH({ largura: 360, itens: Object.entries(porEmpresa).sort((a, b) => b[1] - a[1]).map(([k, v], i) => ({ rotulo: k, valor: v, cor: PALETA[i % PALETA.length] })), ...TEMA })} />
        <Grafico titulo="Tipos de campanha" svg={svgBarrasH({ largura: 360, itens: Object.entries(porTipo).sort((a, b) => b[1] - a[1]).map(([k, v], i) => ({ rotulo: k, valor: v, cor: PALETA[i % PALETA.length] })), ...TEMA })} />
      </div>
      <Titulo>Linha do tempo ({vis.length})</Titulo>
      {vis.length === 0 && <Vazio>{todos.length ? "Nada com esses filtros." : "Nenhuma campanha registrada ainda."}</Vazio>}
      {vis.map(({ c, m }) => <ItemCampanha key={c.id + m.id} m={m} c={c} nivel={nivel} h={h} mostrarEmpresa />)}
    </>
  );
}
function ultimosMeses12() {
  const [a, m] = hojeISO().split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) => { const t = new Date(Date.UTC(a, m - 12 + i, 1)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`; });
}

function Oportunidades({ cs, intel, nivel, h, destaque }) {
  const [st, setSt] = useState("");
  const [pr, setPr] = useState("");
  const [cid, setCid] = useState("");
  const vis = intel.oportunidades.filter((o) => (!st || (st === "pendentes" ? OPP_PENDENTES.includes(o.status) : o.status === st)) && (!pr || o.prioridade === pr) && (!cid || o.concorrenteId === cid)).sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)));
  return (
    <>
      <Titulo acao={pode(nivel, "registrar") && <Botao icone={Plus} onClick={h.novaOportunidade}>Oportunidade</Botao>}>Oportunidades estratégicas</Titulo>
      <Filtros>
        <Mini l="Situação" w={150}><select style={styles.select} value={st} onChange={(e) => setSt(e.target.value)}><option value="">Todas</option><option value="pendentes">Pendentes</option>{Object.entries(STATUS_OPP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Mini>
        <Mini l="Prioridade" w={110}><select style={styles.select} value={pr} onChange={(e) => setPr(e.target.value)}><option value="">Todas</option>{Object.entries(PRIORIDADES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Mini>
        <Mini l="Concorrente" w={150}><select style={styles.select} value={cid} onChange={(e) => setCid(e.target.value)}><option value="">Todos</option>{cs.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></Mini>
      </Filtros>
      {vis.length === 0 && <Vazio>{intel.oportunidades.length ? "Nada com esses filtros." : "Nenhuma oportunidade registrada. Quando perceber algo que a VK pode aproveitar, registre aqui."}</Vazio>}
      {vis.map((o) => {
        const c = cs.find((x) => x.id === o.concorrenteId);
        const atrasada = o.prazo && OPP_PENDENTES.includes(o.status) && o.prazo < hojeISO();
        return (
          <div key={o.id} id={`opp-${o.id}`} style={{ ...cartao, marginBottom: 10, borderColor: destaque === o.id ? ACCENT : BORDER, borderWidth: destaque === o.id ? 2 : 1 }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              <strong style={{ fontSize: 15 }}>{o.titulo}</strong>
              <Pilula texto={STATUS_OPP[o.status]} cor={o.status === "concluida" ? SUCCESS_GREEN : o.status === "descartada" ? MUTED : ACCENT} />
              <Pilula texto={`Prioridade ${PRIORIDADES[o.prioridade] || "—"}`} cor={COR_IMP[o.prioridade] || MUTED} fundo="transparent" />
              {atrasada && <Pilula texto="Prazo vencido" cor={DANGER} />}
            </div>
            {o.descricao && <div style={{ fontSize: 14, marginTop: 4, whiteSpace: "pre-wrap" }}>{o.descricao}</div>}
            <div style={{ fontSize: 12.5, color: MUTED, marginTop: 5, display: "flex", gap: 12, flexWrap: "wrap" }}>
              <span>{CATEGORIAS_OPP[o.categoria]}</span>
              {c ? <span>Concorrente: {c.nome}</span> : o.concorrenteId ? <span>Concorrente removido</span> : null}
              {o.origem && <span>Origem: {o.origem}</span>}
              {o.potencial && <span>Potencial: {o.potencial}</span>}
              {o.impacto && <span>Impacto: {o.impacto}</span>}
              {o.responsavel && <span>Responsável: {o.responsavel}</span>}
              {o.prazo && <span>Prazo: {fmtData(o.prazo)}</span>}
              <span>Registrada em {fmtData(diaBR(o.criadoEm))}{o.criadoPor ? ` por ${o.criadoPor}` : ""}</span>
            </div>
            <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
              {pode(nivel, "registrar") && (
                <select style={{ ...styles.select, width: "auto", padding: "5px 8px", fontSize: 13 }} value={o.status} onChange={(e) => h.mudarStatusOpp(o, e.target.value)}>
                  {Object.entries(STATUS_OPP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              )}
              {pode(nivel, "registrar") && <button style={btnPeq} onClick={() => h.editarOportunidade(o)}><Pencil size={12} /> Editar</button>}
              {o.processoId ? <button style={{ ...btnPeq, color: SUCCESS_GREEN, borderColor: SUCCESS_GREEN }} onClick={() => h.abrirProcesso(o.processoId)}><ExternalLink size={12} /> Processo {o.processoNumero || ""}</button> : pode(nivel, "registrar") && o.status !== "descartada" && o.status !== "concluida" && <button style={btnPeq} onClick={() => h.criarProcesso(o)}>Transformar em processo</button>}
              {pode(nivel, "excluirRegistro") && <button style={btnPerigo} onClick={() => h.excluirOportunidade(o)}><Trash2 size={12} /></button>}
            </div>
          </div>
        );
      })}
    </>
  );
}

function Relatorios({ cs, intel, h }) {
  const [tipo, setTipo] = useState("cadastro");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [cid, setCid] = useState("");
  return (
    <>
      <Titulo>Relatórios em PDF</Titulo>
      <div style={{ fontSize: 13.5, color: MUTED, marginBottom: 12 }}>O relatório abre em uma aba nova com aparência própria (igual em qualquer tema). Toque em "Salvar em PDF / Imprimir" e escolha "Salvar como PDF".</div>
      <div style={{ ...cartao, maxWidth: 640 }}>
        <Grade min={220}>
          <F l="Relatório" span><select style={styles.select} value={tipo} onChange={(e) => setTipo(e.target.value)}>{Object.entries(RELATORIOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></F>
          <F l="Período — de"><input type="date" style={styles.input} value={de} onChange={(e) => setDe(e.target.value)} /></F>
          <F l="Período — até"><input type="date" style={styles.input} value={ate} onChange={(e) => setAte(e.target.value)} /></F>
          <F l={tipo === "individual" ? "Concorrente *" : "Somente este concorrente (opcional)"} span><select style={styles.select} value={cid} onChange={(e) => setCid(e.target.value)}><option value="">{tipo === "individual" ? "Escolha..." : "Todos"}</option>{cs.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></F>
        </Grade>
        <Botao icone={FileDown} onClick={() => h.gerarRelatorio(tipo, { de, ate, concorrenteId: cid })}>Gerar relatório</Botao>
      </div>
    </>
  );
}

function Configuracoes({ intel, usuarios, tamanho, h }) {
  const pct = (tamanho / LIMITE_DOC) * 100;
  const cor = pct >= 75 ? DANGER : pct >= 50 ? WARNING_ORANGE : SUCCESS_GREEN;
  return (
    <>
      <Titulo>Quem pode o quê</Titulo>
      <div style={{ fontSize: 13.5, color: MUTED, marginBottom: 10 }}>Administradores têm acesso total. Os demais usuários só enxergam a Central se você liberar aqui. Este controle vale para a tela; a proteção do banco continua nas regras do Firebase.</div>
      <Rolagem>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={th}>Usuário</th><th style={th}>Acesso</th></tr></thead>
          <tbody>
            {(usuarios || []).filter((u) => u.role !== "admin").map((u) => (
              <tr key={u.id}><td style={td}>{nomeUsuario(u)}</td><td style={td}>
                <select style={{ ...styles.select, maxWidth: 300 }} value={(intel.acessos && intel.acessos[u.id]) || "nenhum"} onChange={(e) => h.definirAcesso(u.id, e.target.value)}>
                  {Object.entries(NIVEIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select></td></tr>
            ))}
          </tbody>
        </table>
        {!(usuarios || []).some((u) => u.role !== "admin") && <div style={{ padding: 12 }}><Vazio>Só há administradores cadastrados.</Vazio></div>}
      </Rolagem>
      <div style={{ fontSize: 12.5, color: MUTED, margin: "8px 0 16px", lineHeight: 1.5 }}>
        <b>Só visualizar:</b> vê tudo. <b>Registrar:</b> + radar, campanhas, oportunidades e atualização de preços. <b>Editar cadastros:</b> + cadastra e edita concorrentes e produtos, vincula à VK, inativa. <b>Gestor:</b> + exclui registros individuais. Excluir um concorrente de vez só o administrador (e só depois de inativá-lo).
      </div>

      <Titulo>Espaço de dados</Titulo>
      <div style={cartao}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}><span>Central de Inteligência</span><b style={{ color: cor }}>{(tamanho / 1024).toFixed(0)} KB de 1.024 KB ({pct.toFixed(1)}%)</b></div>
        <div style={{ height: 10, background: TINT, borderRadius: 6, marginTop: 6, overflow: "hidden" }}><div style={{ width: `${Math.min(100, pct)}%`, height: "100%", background: cor }} /></div>
        <div style={{ fontSize: 13, marginTop: 10, lineHeight: 1.5 }}>
          Hoje tudo fica num único campo das configurações do Livro de Processos, que divide o limite de 1 MB do Firebase com outros dados do sistema (modelos de processo, filtros, e-mails etc.). Isso é rápido e não gera leitura extra, mas tem teto. <b>Aviso a partir de 50%.</b>
          <br />Quando passar de uns 500 KB, a recomendação é migrar para uma coleção própria (um documento por concorrente), copiando os dados <i>antes</i> de apagar qualquer coisa do campo atual e só lendo essa coleção ao abrir esta tela. Essa migração só deve ser feita com a sua autorização.
        </div>
      </div>

      <div style={{ height: 16 }} />
      <Titulo>Automação futura</Titulo>
      <div style={{ ...cartao, fontSize: 13.5, lineHeight: 1.5 }}>
        Tudo é registrado manualmente hoje, e o sistema continua funcionando assim. Os registros já guardam <b>fonte</b>, <b>link</b> e <b>data de descoberta</b>, o que permite no futuro receber informações de páginas públicas, catálogos ou notícias sem mudar a estrutura. Qualquer coleta automática exige antes checar permissões e termos de uso de cada site/plataforma, custo (servidor agendado) e limites — por isso nenhuma foi implementada.
      </div>
    </>
  );
}

// ------------------------------------------------------------------------------------------
// Tela principal
// ------------------------------------------------------------------------------------------
const CAMPOS_CADASTRO = ["nome", "razaoSocial", "cnpj", "cidade", "estado", "regiaoAtuacao", "endereco", "site", "instagram", "facebook", "outrosCanais", "classificacao", "porte", "segmento", "principaisProdutos", "publicoAlvo", "regioesAtendidas", "canais", "marcasProprias", "marcasRevendidas", "fortes", "fracos", "diferenciais", "posicionamento", "ameaca", "justificativaAmeaca", "status"];
const CAMPOS_EMB = ["pesoLiquido", "unidade", "qtdEmbalagem"];
const agoraTS = () => new Date().toISOString();
const embDe = (v) => {
  const peso = numOuNull(v.pesoLiquido);
  return peso !== null && peso > 0 && v.unidade ? { peso, unidade: v.unidade, qtd: Math.max(1, Math.floor(numOuNull(v.qtdEmbalagem) || 1)) } : null;
};

export default function ConcorrentesView({ concorrentes, inteligencia, onSalvar, currentUser, usuarios, setores, onCriarProcesso, onAbrirProcesso, foco }) {
  const brutos = Array.isArray(concorrentes) ? concorrentes : [];
  const intel = useMemo(() => normalizarInteligencia(inteligencia), [inteligencia]);
  const nivel = nivelDe(currentUser, intel);
  const cs = useMemo(() => brutos.map(normalizarConcorrente), [brutos]);
  const vks = useMemo(() => intel.produtosVK.map(normalizarProdutoVK), [intel]);
  const P = useMemo(() => calcularPainel(brutos, intel), [brutos, intel]);
  const tamanho = useMemo(() => bytesDe({ concorrentes: brutos, inteligencia: intel }), [brutos, intel]);
  const ref = useRef({ brutos, intel });
  ref.current = { brutos, intel };

  const [aba, setAba] = useState((foco && foco.aba) || "painel");
  const [abertoId, setAbertoId] = useState(null);
  const [abaFicha, setAbaFicha] = useState("geral");
  const [modal, setModal] = useState(null);
  const [erro, setErro] = useState("");
  const [destaque, setDestaque] = useState(foco && foco.oportunidadeId);
  const eu = nomeUsuario(currentUser);

  useEffect(() => {
    if (!foco) return;
    setAbertoId(null);
    setAba(foco.aba || "oportunidades");
    setDestaque(foco.oportunidadeId);
    if (foco.oportunidadeId) setTimeout(() => { const el = document.getElementById(`opp-${foco.oportunidadeId}`); if (el && el.scrollIntoView) el.scrollIntoView({ block: "center" }); }, 150);
  }, [foco && foco.nonce]);

  if (nivel === "nenhum") return <div style={{ padding: 16 }}><Aviso tipo="erro">Você não tem acesso à Central de Inteligência Competitiva. Peça ao administrador.</Aviso></div>;

  // Grava a partir do estado MAIS RECENTE (evita sobrescrever alteração feita um instante antes).
  async function gravar(fn, acao) {
    if (acao && !pode(nivel, acao)) { window.alert("Você não tem permissão para esta ação."); return false; }
    const { brutos: l, intel: i } = ref.current;
    const r = fn(l, i);
    if (!r) return false;
    const ok = await onSalvar({ concorrentes: r.lista || l, inteligencia: r.intel || i });
    if (!ok) {
      setErro("ATENÇÃO: NÃO foi possível salvar. Confira a internet e tente de novo. O que você acabou de fazer NÃO foi gravado.");
      window.alert("ATENÇÃO: NÃO foi possível salvar. Confira a internet e tente de novo.");
    } else setErro("");
    return ok;
  }
  const emC = (l, id, fn) => l.map((c) => (c.id === id ? { ...fn(c), atualizadoEm: agoraTS(), atualizadoPor: eu } : c));
  const emProduto = (l, cid, pid, fn) => emC(l, cid, (c) => ({ ...c, produtos: (c.produtos || []).map((p) => (p.id === pid ? fn(p) : p)) }));
  const abrir = (id, subaba) => { setAbertoId(id); setAbaFicha(subaba || "geral"); window.scrollTo && window.scrollTo(0, 0); };
  const confirmar = (m) => window.confirm(m);

  const h = {
    abrir,
    irPara: (a) => { setAbertoId(null); setAba(a); },
    abrirProcesso: (id) => onAbrirProcesso && onAbrirProcesso(id),

    // ---- concorrentes
    novoConcorrente: () => setModal({ t: "conc", v: { ...Object.fromEntries(CAMPOS_CADASTRO.map((k) => [k, ""])), ameaca: "media", status: "ativo" } }),
    editarConcorrente: (c) => setModal({ t: "conc", v: { ...Object.fromEntries(CAMPOS_CADASTRO.map((k) => [k, c[k] ?? ""])), id: c.id, criadoEm: c.criadoEm, criadoPor: c.criadoPor, _editando: true } }),
    inativar: async (c, inativo) => {
      if (inativo && !confirmar(`Inativar "${c.nome}"? Ele sai das contagens e dos indicadores, mas todo o histórico é mantido e você pode reativar quando quiser.`)) return;
      await gravar((l) => ({ lista: emC(l, c.id, (x) => ({ ...x, status: inativo ? "inativo" : "ativo" })) }), "inativar");
    },
    excluirConcorrente: async (c) => {
      const n = c.produtos.length + c.eventos.length + c.marketing.length + c.produtos.reduce((s, p) => s + p._precos.length, 0);
      const digitado = window.prompt(`EXCLUIR DEFINITIVAMENTE "${c.nome}"?\n\nIsso apaga ${c.produtos.length} produto(s), os preços, ${c.eventos.length} registro(s) do radar e ${c.marketing.length} campanha(s) (${n} registros). Não dá para desfazer.\n\nPara confirmar, digite o nome do concorrente exatamente:`);
      if (digitado === null) return;
      if (digitado.trim() !== c.nome.trim()) { window.alert("O nome digitado não confere. Nada foi excluído."); return; }
      if (await gravar((l) => ({ lista: l.filter((x) => x.id !== c.id) }), "excluirConcorrente")) setAbertoId(null);
    },

    // ---- produtos e preços
    novoProduto: (cid) => setModal({ t: "prod", cid, v: { nome: "", marca: "", categoria: "", tipoProduto: "", pesoLiquido: "", unidade: "g", qtdEmbalagem: 1, preco: "", vistoEm: hojeISO(), onde: "", link: "", aprender: "", obs: "" } }),
    editarProduto: (cid, p) => setModal({ t: "prod", cid, v: { id: p.id, _editando: true, nome: p.nome, marca: p.marca, categoria: p.categoria, tipoProduto: p.tipoProduto, pesoLiquido: p._emb ? p._emb.peso : "", unidade: p._emb ? p._emb.unidade : "g", qtdEmbalagem: p._emb ? p._emb.qtd : 1, link: p.link || "", aprender: p.aprender || "", obs: p.obs || "" } }),
    excluirProduto: async (cid, p) => {
      if (!confirmar(`Excluir "${p.nome}" e todo o histórico de preços dele (${p._precos.length} registro(s))? Não dá para desfazer.`)) return;
      await gravar((l) => ({ lista: emC(l, cid, (c) => ({ ...c, produtos: c.produtos.filter((x) => x.id !== p.id) })) }), "excluirRegistro");
    },
    novoPreco: (cid, p) => setModal({ t: "preco", cid, p }),
    excluirPreco: async (cid, p, x) => {
      if (!confirmar(`Excluir o preço de ${brl(x.preco)} de ${fmtData(x.data)}?`)) return;
      await gravar((l) => ({
        lista: emProduto(l, cid, p.id, (raw) => {
          const hist = (raw.historicoPrecos || []).filter((e, i) => (e.id || `${raw.id}-h${i}`) !== x.id);
          const ult = [...hist].sort((a, b) => String(a.data).localeCompare(String(b.data))).pop();
          const base = { ...raw, historicoPrecos: hist };
          if (x.id === `${raw.id}-atual`) return { ...base, preco: null };
          return ult ? { ...base, preco: ult.preco, vistoEm: ult.data, onde: ult.local || raw.onde } : base;
        }),
      }), "excluirRegistro");
    },

    // ---- vínculo com a VK
    vincular: (ini) => setModal({ t: "vinculo", ini }),
    desvincular: async (cid, p) => {
      if (!confirmar(`Desfazer o vínculo de "${p.nome}" com o produto da VK?`)) return;
      await gravar((l) => ({ lista: emProduto(l, cid, p.id, (raw) => ({ ...raw, vkId: null, vinculo: null })) }), "editar");
    },
    novoVK: () => setModal({ t: "vk", v: { nome: "", marca: "", categoria: "", pesoLiquido: "", unidade: "g", qtdEmbalagem: 1, preco: "", vistoEm: hojeISO() } }),
    editarVK: (vk) => setModal({ t: "vk", v: { id: vk.id, _editando: true, nome: vk.nome, marca: vk.marca || "", categoria: vk.categoria || "", pesoLiquido: vk._emb ? vk._emb.peso : "", unidade: vk._emb ? vk._emb.unidade : "g", qtdEmbalagem: vk._emb ? vk._emb.qtd : 1 } }),
    precoVK: (vk) => setModal({ t: "precovk", p: vk }),
    excluirVK: async (vk) => {
      const usados = cs.reduce((s, c) => s + c.produtos.filter((p) => p.vkId === vk.id).length, 0);
      if (!confirmar(`Excluir o produto da VK "${vk.nome}"?${usados ? ` Os ${usados} vínculo(s) com concorrentes serão desfeitos (os produtos dos concorrentes continuam).` : ""}`)) return;
      await gravar((l, i) => ({
        lista: l.map((c) => ({ ...c, produtos: (c.produtos || []).map((p) => (p.vkId === vk.id ? { ...p, vkId: null, vinculo: null } : p)) })),
        intel: { ...i, produtosVK: i.produtosVK.filter((x) => x.id !== vk.id) },
      }), "excluirRegistro");
    },

    // ---- radar
    novoEvento: (cid) => setModal({ t: "evento", fixo: !!cid, v: { concorrenteId: cid || "", categoria: "outra", dataFato: hojeISO(), dataDescoberta: hojeISO(), descricao: "", fonte: "", link: "", evidencias: [], importancia: "media", responsavel: eu } }),
    editarEvento: (cid, e) => setModal({ t: "evento", fixo: true, v: { ...e, concorrenteId: cid } }),
    reclassificar: (cid, e) => setModal({ t: "evento", fixo: true, v: { ...e, concorrenteId: cid, id: undefined, legacyId: e.id } }),
    excluirEvento: async (cid, e) => {
      if (!confirmar("Excluir este registro do radar?")) return;
      await gravar((l) => ({ lista: emC(l, cid, (c) => (e.legado ? { ...c, diario: (c.diario || []).filter((d) => d.id !== e.id) } : { ...c, eventos: (c.eventos || []).filter((x) => x.id !== e.id) })) }), "excluirRegistro");
    },

    // ---- marketing
    novaCampanha: (cid) => setModal({ t: "camp", fixo: !!cid, v: { concorrenteId: cid || "", data: hojeISO(), canal: "", tipoCampanha: "promocao", produto: "", descricao: "", link: "", evidencia: "", obs: "" } }),
    editarCampanha: (cid, m) => setModal({ t: "camp", fixo: true, v: { ...m, concorrenteId: cid } }),
    excluirCampanha: async (cid, m) => {
      if (!confirmar("Excluir esta campanha?")) return;
      await gravar((l) => ({ lista: emC(l, cid, (c) => ({ ...c, marketing: (c.marketing || []).filter((x) => x.id !== m.id) })) }), "excluirRegistro");
    },

    // ---- oportunidades
    novaOportunidade: () => setModal({ t: "opp", v: { titulo: "", descricao: "", concorrenteId: "", categoria: "outra", origem: "", potencial: "", impacto: "", prioridade: "media", responsavel: eu, prazo: "", status: "identificada" } }),
    editarOportunidade: (o) => setModal({ t: "opp", v: { ...o } }),
    mudarStatusOpp: async (o, status) => {
      await gravar((l, i) => ({ intel: { ...i, oportunidades: i.oportunidades.map((x) => (x.id === o.id ? { ...x, status, atualizadoEm: agoraTS(), concluidaEm: status === "concluida" ? agoraTS() : x.concluidaEm || null } : x)) } }), "registrar");
    },
    excluirOportunidade: async (o) => {
      if (o.processoId && !confirmar("Esta oportunidade já virou um processo. Excluir apaga só a oportunidade; o processo continua. Excluir mesmo?")) return;
      if (!o.processoId && !confirmar(`Excluir a oportunidade "${o.titulo}"?`)) return;
      await gravar((l, i) => ({ intel: { ...i, oportunidades: i.oportunidades.filter((x) => x.id !== o.id) } }), "excluirRegistro");
    },
    criarProcesso: (o) => setModal({ t: "proc", o, v: { setorId: "", prazo: o.prazo || "" } }),

    definirAcesso: async (uid, n) => {
      await gravar((l, i) => ({ intel: { ...i, acessos: { ...i.acessos, [uid]: n } } }), "gerirAcessos");
    },

    gerarRelatorio: (tipo, op) => {
      if (tipo === "individual" && !op.concorrenteId) { window.alert("Escolha o concorrente do relatório individual."); return; }
      const r = montarRelatorio(tipo, { concorrentes: brutos, inteligencia: intel, ...op });
      if (!abrirRelatorio(r.html)) window.alert("O navegador bloqueou a aba do relatório. Libere pop-ups para este site e tente de novo.");
    },
  };

  // ---- salvamentos dos formulários
  async function salvarConcorrente(v) {
    const campos = Object.fromEntries(CAMPOS_CADASTRO.map((k) => [k, typeof v[k] === "string" ? v[k].trim() : v[k]]));
    const ok = await gravar((l) => {
      if (v.id) return { lista: emC(l, v.id, (c) => ({ ...c, ...campos })) };
      return { lista: [...l, { ...campos, id: novoId(), criadoEm: agoraTS(), criadoPor: eu, atualizadoEm: agoraTS(), atualizadoPor: eu, produtos: [], diario: [], eventos: [], marketing: [], schemaV: 2 }] };
    }, v.id ? "editar" : "cadastrar");
    if (ok) setModal(null);
  }
  async function salvarProduto(v) {
    const cid = modal.cid;
    const emb = embDe(v);
    const geral = { nome: v.nome.trim(), marca: v.marca.trim(), categoria: v.categoria.trim(), tipoProduto: v.tipoProduto.trim(), pesoLiquido: emb ? emb.peso : null, unidade: emb ? emb.unidade : "", qtdEmbalagem: emb ? emb.qtd : 1, link: (v.link || "").trim(), aprender: v.aprender || "", obs: v.obs || "" };
    const ok = await gravar((l) => {
      if (v.id) return { lista: emProduto(l, cid, v.id, (p) => ({ ...p, ...geral })) };
      const preco = numOuNull(v.preco);
      const entrada = preco !== null && preco > 0 ? { id: novoId(), data: v.vistoEm || hojeISO(), preco, local: v.onde || "", link: (v.link || "").trim(), obs: "", usuario: eu, emb } : null;
      const novo = { id: novoId(), ...geral, preco: entrada ? preco : null, vistoEm: entrada ? entrada.data : "", onde: v.onde || "", peso: "", historicoPrecos: entrada ? [entrada] : [], criadoEm: agoraTS() };
      return { lista: emC(l, cid, (c) => ({ ...c, produtos: [...(c.produtos || []), novo] })) };
    }, v.id ? "editar" : "cadastrar");
    if (ok) setModal(null);
  }
  async function salvarPreco(v) {
    const { cid, p } = modal;
    const preco = numOuNull(v.preco);
    const emb = embDe(v);
    const ok = await gravar((l, i) => {
      const entrada = { id: novoId(), data: v.data, preco, local: (v.local || "").trim(), link: (v.link || "").trim(), obs: v.obs || "", usuario: eu, emb };
      const aplicar = (raw) => {
        let hist = Array.isArray(raw.historicoPrecos) ? [...raw.historicoPrecos] : [];
        // preço antigo que só existia no campo "preco": entra no histórico antes de acrescentar o novo
        if (!hist.length && numOuNull(raw.preco) !== null) hist.push({ id: novoId(), data: String(raw.vistoEm || hojeISO()).slice(0, 10), preco: numOuNull(raw.preco), local: raw.onde || "", link: raw.link || "", obs: "", usuario: "" });
        hist.push(entrada);
        const ult = [...hist].sort((a, b) => String(a.data).localeCompare(String(b.data))).pop();
        const extra = emb ? { pesoLiquido: emb.peso, unidade: emb.unidade, qtdEmbalagem: emb.qtd } : {};
        return { ...raw, ...extra, historicoPrecos: hist, preco: ult.preco, vistoEm: ult.data, onde: ult.local || raw.onde || "" };
      };
      if (cid) return { lista: emProduto(l, cid, p.id, aplicar) };
      return { intel: { ...i, produtosVK: i.produtosVK.map((x) => (x.id === p.id ? aplicar(x) : x)) } };
    }, "atualizarPreco");
    if (ok) setModal(null);
  }
  async function salvarVinculo(v) {
    const ok = await gravar((l) => ({ lista: emProduto(l, v.concorrenteId, v.produtoId, (p) => ({ ...p, vkId: v.vkId, vinculo: { confirmadoPor: eu || "usuário", confirmadoEm: hojeISO() } })) }), "editar");
    if (ok) setModal(null);
  }
  async function salvarVK(v) {
    const emb = embDe(v);
    const geral = { nome: v.nome.trim(), marca: v.marca.trim(), categoria: v.categoria.trim(), pesoLiquido: emb ? emb.peso : null, unidade: emb ? emb.unidade : "", qtdEmbalagem: emb ? emb.qtd : 1 };
    const ok = await gravar((l, i) => {
      if (v.id) return { intel: { ...i, produtosVK: i.produtosVK.map((x) => (x.id === v.id ? { ...x, ...geral } : x)) } };
      const preco = numOuNull(v.preco);
      const hist = preco !== null && preco > 0 ? [{ id: novoId(), data: v.vistoEm || hojeISO(), preco, local: "", link: "", obs: "", usuario: eu, emb }] : [];
      return { intel: { ...i, produtosVK: [...i.produtosVK, { id: novoId(), ...geral, historicoPrecos: hist, criadoEm: agoraTS() }] } };
    }, "editar");
    if (ok) setModal(null);
  }
  async function salvarEvento(v) {
    const cid = v.concorrenteId;
    const ok = await gravar((l) => {
      const base = { categoria: v.categoria, dataFato: v.dataFato || v.dataDescoberta, dataDescoberta: v.dataDescoberta || v.dataFato || hojeISO(), descricao: v.descricao.trim(), fonte: (v.fonte || "").trim(), link: (v.link || "").trim(), evidencias: v.evidencias || [], importancia: v.importancia, responsavel: (v.responsavel || eu || "").trim() };
      if (v.id) return { lista: emC(l, cid, (c) => ({ ...c, eventos: (c.eventos || []).map((e) => (e.id === v.id ? { ...e, ...base } : e)) })) };
      const novo = { id: novoId(), ...base, criadoEm: agoraTS(), criadoPor: eu, ...(v.legacyId ? { origemDiarioId: v.legacyId } : {}) };
      return { lista: emC(l, cid, (c) => ({ ...c, eventos: [...(c.eventos || []), novo], diario: v.legacyId ? (c.diario || []).map((d) => (d.id === v.legacyId ? { ...d, migradoPara: novo.id } : d)) : c.diario })) };
    }, v.id ? "registrar" : v.legacyId ? "editar" : "registrar");
    if (ok) setModal(null);
  }
  async function salvarCampanha(v) {
    const cid = v.concorrenteId;
    const ok = await gravar((l) => {
      const base = { data: v.data, canal: (v.canal || "").trim(), tipoCampanha: v.tipoCampanha, produto: (v.produto || "").trim(), descricao: v.descricao.trim(), link: (v.link || "").trim(), evidencia: (v.evidencia || "").trim(), obs: v.obs || "" };
      if (v.id) return { lista: emC(l, cid, (c) => ({ ...c, marketing: (c.marketing || []).map((m) => (m.id === v.id ? { ...m, ...base } : m)) })) };
      return { lista: emC(l, cid, (c) => ({ ...c, marketing: [...(c.marketing || []), { id: novoId(), ...base, responsavel: eu, criadoEm: agoraTS() }] })) };
    }, "registrar");
    if (ok) setModal(null);
  }
  async function salvarOportunidade(v) {
    const ok = await gravar((l, i) => {
      const base = { titulo: v.titulo.trim(), descricao: v.descricao || "", concorrenteId: v.concorrenteId || "", categoria: v.categoria, origem: v.origem || "", potencial: v.potencial || "", impacto: v.impacto || "", prioridade: v.prioridade, responsavel: (v.responsavel || "").trim(), prazo: v.prazo || "", status: v.status };
      if (v.id) return { intel: { ...i, oportunidades: i.oportunidades.map((o) => (o.id === v.id ? { ...o, ...base, atualizadoEm: agoraTS(), concluidaEm: v.status === "concluida" ? o.concluidaEm || agoraTS() : null } : o)) } };
      return { intel: { ...i, oportunidades: [...i.oportunidades, { id: novoId(), ...base, criadoEm: agoraTS(), criadoPor: eu, concluidaEm: v.status === "concluida" ? agoraTS() : null }] } };
    }, "registrar");
    if (ok) setModal(null);
  }
  async function confirmarProcesso() {
    const { o, v } = modal;
    const r = await onCriarProcesso(o, { setorId: v.setorId || null, dueDate: v.prazo || null });
    if (r && r.ok) { setModal(null); setErro(""); window.alert(`Processo ${r.numero} criado e ligado a esta oportunidade.`); }
    else setErro((r && r.erro) || "ATENÇÃO: não foi possível criar o processo. Nada foi duplicado.");
  }

  const concAberto = abertoId ? cs.find((c) => c.id === abertoId) : null;
  const abas = [["painel", "Painel"], ["concorrentes", "Concorrentes"], ["produtos", "Produtos e preços"], ["comparacao", "Comparação com a VK"], ["radar", "Radar"], ["marketing", "Marketing"], ["oportunidades", "Oportunidades"], ["relatorios", "Relatórios"]];
  if (nivel === "admin") abas.push(["config", "Configurações"]);

  return (
    <div style={{ padding: "4px 14px 20px", maxWidth: "100%", boxSizing: "border-box", overflowX: "hidden" }}>
      {!concAberto && (
        <>
          <div style={styles.sectorsHomeTitle}>Central de Inteligência Competitiva</div>
          <p style={{ color: MUTED, fontSize: 13.5, margin: "4px 0 10px" }}>Acompanhe concorrentes, preços, movimentos de mercado e oportunidades. Informação confidencial da VK.{nivel !== "admin" && ` Seu acesso: ${NIVEIS[nivel].toLowerCase()}.`}</p>
        </>
      )}
      {erro && <Aviso tipo="erro" onFechar={() => setErro("")}>{erro}</Aviso>}
      {concAberto ? (
        <Ficha c={concAberto} vks={vks} nivel={nivel} h={h} usuarioId={currentUser && currentUser.id} abaInicial={abaFicha} onVoltar={() => setAbertoId(null)} key={concAberto.id} />
      ) : (
        <>
          <Aba abas={abas} ativa={aba} set={setAba} />
          {aba === "painel" && <Painel P={P} h={h} nivel={nivel} tamanho={tamanho} />}
          {aba === "concorrentes" && <ListaConcorrentes cs={cs} h={h} nivel={nivel} />}
          {aba === "produtos" && <ProdutosPrecos cs={cs} h={h} nivel={nivel} />}
          {aba === "comparacao" && <ComparacaoVK cs={cs} vks={vks} intel={intel} h={h} nivel={nivel} />}
          {aba === "radar" && <Radar cs={cs} nivel={nivel} h={h} />}
          {aba === "marketing" && <Marketing cs={cs} nivel={nivel} h={h} />}
          {aba === "oportunidades" && <Oportunidades cs={cs} intel={intel} nivel={nivel} h={h} destaque={destaque} />}
          {aba === "relatorios" && <Relatorios cs={cs} intel={intel} h={h} />}
          {aba === "config" && nivel === "admin" && <Configuracoes intel={intel} usuarios={usuarios} tamanho={tamanho} h={h} />}
        </>
      )}

      {modal && modal.t === "conc" && <FormConcorrente inicial={modal.v} onSalvar={salvarConcorrente} onFechar={() => setModal(null)} />}
      {modal && modal.t === "prod" && <FormProduto inicial={modal.v} onSalvar={salvarProduto} onFechar={() => setModal(null)} />}
      {modal && modal.t === "preco" && <FormPreco produto={modal.p} onSalvar={(v) => salvarPreco(v)} onFechar={() => setModal(null)} />}
      {modal && modal.t === "precovk" && <FormPreco produto={modal.p} onSalvar={(v) => salvarPreco(v)} onFechar={() => setModal(null)} />}
      {modal && modal.t === "vinculo" && <FormVinculo concorrentes={cs.filter((c) => c.status !== "inativo")} produtosVK={vks} inicial={modal.ini} onSalvar={salvarVinculo} onFechar={() => setModal(null)} />}
      {modal && modal.t === "vk" && <FormProdutoVK inicial={modal.v} onSalvar={salvarVK} onFechar={() => setModal(null)} />}
      {modal && modal.t === "evento" && <FormEvento inicial={modal.v} lista={cs} fixo={modal.fixo} onSalvar={salvarEvento} onFechar={() => setModal(null)} />}
      {modal && modal.t === "camp" && <FormCampanha inicial={modal.v} lista={cs} fixo={modal.fixo} onSalvar={salvarCampanha} onFechar={() => setModal(null)} />}
      {modal && modal.t === "opp" && <FormOportunidade inicial={modal.v} lista={cs} usuarios={usuarios} onSalvar={salvarOportunidade} onFechar={() => setModal(null)} />}
      {modal && modal.t === "proc" && (
        <Modal titulo="Transformar oportunidade em processo" onFechar={() => setModal(null)}>
          <div style={{ fontSize: 14, marginBottom: 10 }}><b>{modal.o.titulo}</b><br /><span style={{ color: MUTED }}>Será criado um processo no Livro de Processos, ligado a esta oportunidade (só um por oportunidade). Se a oportunidade for de produto ou embalagem, ele nasce com o modelo "Desenvolvimento de produto".</span></div>
          <Grade min={200}>
            <F l="Setor do processo"><select style={styles.select} value={modal.v.setorId} onChange={(e) => setModal({ ...modal, v: { ...modal.v, setorId: e.target.value } })}><option value="">Automático</option>{(setores || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></F>
            <F l="Prazo"><input type="date" style={styles.input} value={modal.v.prazo} onChange={(e) => setModal({ ...modal, v: { ...modal.v, prazo: e.target.value } })} /></F>
          </Grade>
          <div style={{ display: "flex", gap: 8 }}><Botao onClick={confirmarProcesso}>Criar processo</Botao><button style={styles.retrySaveBtn} onClick={() => setModal(null)}>Cancelar</button></div>
        </Modal>
      )}
    </div>
  );
}
