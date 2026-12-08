// Central de Inteligência Competitiva — regras e cálculos (sem tela).
// Tudo aqui é função pura: recebe os dados, devolve resultado. Não grava nada e não lê o Firebase.
//
// Onde ficam os dados (config/appMeta, sem listener novo):
//   concorrentes: [ {...ficha, produtos:[...], diario:[...legado], eventos:[...], marketing:[...]} ]
//   inteligencia: { versao, oportunidades:[], produtosVK:[], acessos:{ [idUsuario]: nivel } }
//
// Regra de ouro da migração: NADA do formato antigo é apagado ou reescrito. Os campos antigos
// (nome, cidade, site, redes, tipo, porte, fortes, fracos, ameaca, produtos[].preco/peso/onde/
// vistoEm/aprender/link/historicoPrecos, diario[]) continuam como estão; o formato novo é
// acrescentado e o que for antigo é "traduzido" na hora de ler (normalizarConcorrente).

// ---------------------------------------------------------------------------------------------
// Datas (sempre pelo calendário de Brasília, nunca pelo UTC do aparelho)
// ---------------------------------------------------------------------------------------------
const TZ = "America/Sao_Paulo";
const fmtDia = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });

// "AAAA-MM-DD" de hoje em Brasília. `quando` só existe para teste.
export function hojeISO(quando) {
  return fmtDia.format(quando || new Date());
}
// Dia (AAAA-MM-DD) de um instante gravado em UTC, pelo calendário de Brasília.
export function diaBR(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? String(ts).slice(0, 10) : fmtDia.format(d);
}
export function fmtData(iso) {
  return iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "—";
}
export function fmtMes(aaaamm) {
  if (!aaaamm) return "—";
  const [a, m] = aaaamm.split("-");
  const nomes = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  return `${nomes[Number(m) - 1] || m}/${String(a).slice(2)}`;
}
const diaNum = (iso) => {
  const [a, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return Date.UTC(a, m - 1, d) / 86400000;
};
export function diasEntre(de, ate) {
  if (!de || !ate) return null;
  return Math.round(diaNum(ate) - diaNum(de));
}
export function diasDesde(iso, hoje) {
  return iso ? diasEntre(iso, hoje || hojeISO()) : null;
}
export const mesDe = (iso) => (iso ? String(iso).slice(0, 7) : "");
export function ultimosMeses(n, hoje) {
  const [a, m] = (hoje || hojeISO()).split("-").map(Number);
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const t = new Date(Date.UTC(a, m - 1 - i, 1));
    out.push(`${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}
export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const txt = (v) => (v === null || v === undefined ? "" : String(v));
const numOuNull = (v) => {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let t = String(v).trim().replace(/[^\d.,-]/g, "");
  // "1.234,56" (vírgula decimal, ponto de milhar) e "3.50"/"3,50" (decimal simples)
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : null;
};
export { numOuNull };

export const brl = (n) =>
  n === null || n === undefined || n === "" || !Number.isFinite(Number(n))
    ? "—"
    : Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// ---------------------------------------------------------------------------------------------
// Listas de opções
// ---------------------------------------------------------------------------------------------
export const CLASSIFICACOES = { direto: "Direto", indireto: "Indireto", regional: "Regional", potencial: "Potencial" };
export const AMEACAS = { baixa: "Baixa", media: "Média", alta: "Alta" };
export const IMPORTANCIAS = { baixa: "Baixa", media: "Média", alta: "Alta" };
export const CATEGORIAS_EVENTO = {
  lancamento: "Lançamento de produto",
  preco: "Alteração de preço",
  embalagem: "Nova embalagem",
  promocao: "Campanha promocional",
  marketing: "Marketing",
  expansao: "Expansão",
  regiao: "Entrada em nova região",
  marca: "Mudança de marca",
  comercial: "Mudança comercial",
  posicionamento: "Mudança de posicionamento",
  outra: "Outra movimentação",
};
export const TIPOS_CAMPANHA = {
  lancamento: "Lançamento",
  promocao: "Promoção / desconto",
  institucional: "Institucional",
  sazonal: "Sazonal / datas comemorativas",
  degustacao: "Degustação / ação no ponto de venda",
  parceria: "Parceria / influenciador",
  outra: "Outra",
};
export const CANAIS_DIVULGACAO = ["Instagram", "Facebook", "WhatsApp", "TikTok", "YouTube", "Site / e-commerce", "Rádio / TV", "Ponto de venda", "Panfleto / revista de ofertas", "Outro"];
export const CATEGORIAS_OPP = {
  produto_novo: "Produto que ninguém oferece",
  regiao: "Região com baixa cobertura",
  embalagem: "Melhorar embalagem",
  faixa_preco: "Faixa de preço pouco explorada",
  deficiencia: "Deficiência em produto concorrente",
  desenvolvimento: "Desenvolver novo produto",
  outra: "Outra",
};
export const STATUS_OPP = {
  identificada: "Identificada",
  em_analise: "Em análise",
  aprovada: "Aprovada",
  em_execucao: "Em execução",
  concluida: "Concluída",
  descartada: "Descartada",
};
export const OPP_PENDENTES = ["identificada", "em_analise", "aprovada", "em_execucao"];
export const PRIORIDADES = { baixa: "Baixa", media: "Média", alta: "Alta" };
export const UNIDADES = { g: "g", kg: "kg", mg: "mg", ml: "ml", l: "L", un: "un" };

// ---------------------------------------------------------------------------------------------
// Permissões
//   ver       — só olha
//   registrar — + registra monitoramento, marketing, oportunidades e atualiza preços
//   editar    — + cadastra/edita concorrentes e produtos, vincula produtos VK, inativa
//   gestor    — + exclui registros individuais (preço, monitoramento, campanha, oportunidade)
//   Administrador (role "admin") — tudo, inclusive excluir um concorrente de vez e dar acessos.
// Atenção: isto controla o que a TELA mostra. As regras do Firestore é que protegem o banco.
// ---------------------------------------------------------------------------------------------
export const NIVEIS = { nenhum: "Sem acesso", ver: "Só visualizar", registrar: "Registrar", editar: "Editar cadastros", gestor: "Gestor (pode excluir registros)" };
const ORDEM = { nenhum: 0, ver: 1, registrar: 2, editar: 3, gestor: 4, admin: 5 };
export function nivelDe(usuario, inteligencia) {
  if (!usuario) return "nenhum";
  if (usuario.role === "admin") return "admin";
  const n = inteligencia && inteligencia.acessos && inteligencia.acessos[usuario.id];
  return ORDEM[n] !== undefined && n !== "admin" ? n : "nenhum";
}
const EXIGE = {
  ver: "ver",
  registrar: "registrar", // monitoramentos, marketing, oportunidades, preços
  atualizarPreco: "registrar",
  cadastrar: "editar",
  editar: "editar",
  inativar: "editar",
  excluirRegistro: "gestor",
  excluirConcorrente: "admin",
  gerirAcessos: "admin",
};
export function pode(nivel, acao) {
  const exigido = EXIGE[acao] || "admin";
  return (ORDEM[nivel] || 0) >= ORDEM[exigido];
}

// ---------------------------------------------------------------------------------------------
// Peso, unidade e preço por kg
// ---------------------------------------------------------------------------------------------
// Lê "130 g", "1,5kg", "500ml" de cadastros antigos. Devolve null se não der para entender.
export function lerPesoTexto(s) {
  const m = /(\d+(?:[.,]\d+)?)\s*(kg|g|mg|ml|l|lt|litros?|un|unid\w*)\b/i.exec(txt(s));
  if (!m) return null;
  const peso = parseFloat(m[1].replace(",", "."));
  let u = m[2].toLowerCase();
  if (u.startsWith("litro") || u === "lt") u = "l";
  if (u.startsWith("unid")) u = "un";
  return Number.isFinite(peso) && peso > 0 ? { peso, unidade: u } : null;
}

// Embalagem do produto: { peso (de cada unidade), unidade, qtd, inferido }
export function embalagemDoProduto(p) {
  const peso = numOuNull(p && p.pesoLiquido);
  const un = p && p.unidade && UNIDADES[p.unidade] ? p.unidade : null;
  const qtd = Math.max(1, Math.floor(numOuNull(p && p.qtdEmbalagem) || 1));
  if (peso !== null && un) return { peso, unidade: un, qtd, inferido: false };
  const lido = lerPesoTexto(p && p.peso);
  if (lido) return { ...lido, qtd, inferido: true };
  return null;
}

// Converte para a base: kg (massa), L (volume) ou un (contagem).
export function pesoNaBase(emb) {
  if (!emb || !(emb.peso > 0) || !UNIDADES[emb.unidade]) return null;
  const total = emb.peso * Math.max(1, emb.qtd || 1);
  switch (emb.unidade) {
    case "g": return { classe: "massa", base: total / 1000, rotulo: "kg" };
    case "kg": return { classe: "massa", base: total, rotulo: "kg" };
    case "mg": return { classe: "massa", base: total / 1e6, rotulo: "kg" };
    case "ml": return { classe: "volume", base: total / 1000, rotulo: "L" };
    case "l": return { classe: "volume", base: total, rotulo: "L" };
    case "un": return { classe: "contagem", base: total, rotulo: "un" };
    default: return null;
  }
}

// Preço por kg (ou por L / por un). Não calcula quando o peso ou o preço não servem.
export function precoPorBase(preco, emb) {
  const p = numOuNull(preco);
  if (p === null || !(p > 0)) return { ok: false, motivo: "Preço ausente ou inválido." };
  if (!emb) return { ok: false, motivo: "Peso não informado." };
  const b = pesoNaBase(emb);
  if (!b) return { ok: false, motivo: "Peso ou unidade inválidos." };
  return { ok: true, valor: p / b.base, rotulo: b.rotulo, classe: b.classe, estimado: !!emb.inferido };
}
export const fmtPorBase = (c) => (c && c.ok ? `${brl(c.valor)}/${c.rotulo}` : "—");

export function descreverEmbalagem(emb) {
  if (!emb) return "—";
  const u = UNIDADES[emb.unidade] || emb.unidade;
  const n = Number(emb.peso).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  return emb.qtd > 1 ? `${emb.qtd} × ${n} ${u}` : `${n} ${u}`;
}

// Compara dois preços por base. Só compara a mesma classe (kg com kg, L com L).
export function compararPrecos(base, outro) {
  const avisos = [];
  if (!base || !base.ok) return { ok: false, motivo: "Preço da VK sem peso válido.", avisos };
  if (!outro || !outro.ok) return { ok: false, motivo: "Preço do concorrente sem peso válido.", avisos };
  if (base.classe !== outro.classe) return { ok: false, motivo: `Unidades incompatíveis (${base.rotulo} × ${outro.rotulo}).`, avisos };
  if (base.estimado || outro.estimado) avisos.push("Peso lido de cadastro antigo — confirme.");
  const difAbs = outro.valor - base.valor;
  return { ok: true, difAbs, difPct: base.valor > 0 ? (difAbs / base.valor) * 100 : null, rotulo: base.rotulo, avisos };
}

// ---------------------------------------------------------------------------------------------
// Normalização (leitura): traduz o formato antigo para o novo SEM alterar o que está gravado.
// ---------------------------------------------------------------------------------------------
export function normalizarProduto(p) {
  const emb = embalagemDoProduto(p);
  const historico = precosDoProduto({ ...p, _emb: emb });
  const ult = historico.length ? historico[historico.length - 1] : null;
  return {
    ...p,
    nome: txt(p.nome),
    marca: txt(p.marca),
    categoria: txt(p.categoria),
    tipoProduto: txt(p.tipoProduto),
    obs: txt(p.obs),
    vkId: p.vkId || null,
    vinculo: p.vinculo || null,
    _emb: emb,
    _precos: historico,
    _ultimo: ult,
  };
}

// Histórico de preços do produto, do mais antigo ao mais novo, com preço por kg e variação.
export function precosDoProduto(p) {
  const embProduto = p._emb !== undefined ? p._emb : embalagemDoProduto(p);
  let h = (Array.isArray(p.historicoPrecos) ? p.historicoPrecos : [])
    .map((x, i) => [x, i])
    .filter(([x]) => x && numOuNull(x.preco) !== null)
    .map(([x, i]) => ({
      id: x.id || `${p.id}-h${i}`,
      data: txt(x.data).slice(0, 10),
      preco: numOuNull(x.preco),
      local: txt(x.local),
      link: txt(x.link),
      obs: txt(x.obs),
      usuario: txt(x.usuario),
      emb: x.emb || null,
      legado: !x.id,
      ordem: i,
    }));
  if (!h.length && numOuNull(p.preco) !== null) {
    h = [{ id: `${p.id}-atual`, data: txt(p.vistoEm).slice(0, 10), preco: numOuNull(p.preco), local: txt(p.onde), link: txt(p.link), obs: "", usuario: "", emb: null, legado: true, ordem: 0 }];
  }
  h.sort((a, b) => (a.data || "").localeCompare(b.data || "") || a.ordem - b.ordem);
  let anterior = null;
  return h.map((x) => {
    const emb = x.emb || embProduto;
    const calc = precoPorBase(x.preco, emb);
    const variacao = anterior && anterior.preco > 0 ? ((x.preco - anterior.preco) / anterior.preco) * 100 : null;
    const out = { ...x, embUsada: emb, calc, variacao, mudou: !!anterior && x.preco !== anterior.preco };
    anterior = x;
    return out;
  });
}

export function normalizarConcorrente(c) {
  const produtos = (Array.isArray(c.produtos) ? c.produtos : []).map(normalizarProduto);
  const diarioLegado = (Array.isArray(c.diario) ? c.diario : []).filter((d) => d && !d.migradoPara);
  return {
    ...c,
    nome: txt(c.nome),
    razaoSocial: txt(c.razaoSocial),
    cnpj: txt(c.cnpj),
    cidade: txt(c.cidade),
    estado: txt(c.estado),
    regiaoAtuacao: txt(c.regiaoAtuacao),
    endereco: txt(c.endereco),
    site: txt(c.site),
    instagram: txt(c.instagram),
    facebook: txt(c.facebook),
    outrosCanais: txt(c.outrosCanais || c.redes), // "redes" é o campo antigo
    classificacao: CLASSIFICACOES[c.classificacao] ? c.classificacao : "",
    porte: txt(c.porte),
    segmento: txt(c.segmento || c.tipo), // "tipo" é o campo antigo
    principaisProdutos: txt(c.principaisProdutos),
    publicoAlvo: txt(c.publicoAlvo),
    regioesAtendidas: txt(c.regioesAtendidas),
    canais: txt(c.canais),
    marcasProprias: txt(c.marcasProprias),
    marcasRevendidas: txt(c.marcasRevendidas),
    fortes: txt(c.fortes),
    fracos: txt(c.fracos),
    diferenciais: txt(c.diferenciais),
    posicionamento: txt(c.posicionamento),
    ameaca: AMEACAS[c.ameaca] ? c.ameaca : "media",
    justificativaAmeaca: txt(c.justificativaAmeaca),
    status: c.status === "inativo" ? "inativo" : "ativo",
    criadoEm: txt(c.criadoEm),
    criadoPor: txt(c.criadoPor),
    atualizadoEm: txt(c.atualizadoEm),
    atualizadoPor: txt(c.atualizadoPor),
    produtos,
    marketing: Array.isArray(c.marketing) ? c.marketing : [],
    eventos: todosEventos({ ...c, diario: diarioLegado }),
    _diarioLegadoQtd: diarioLegado.length,
  };
}

// Radar: eventos novos + anotações do diário antigo traduzidas (categoria "outra", importância média).
export function todosEventos(c) {
  const novos = (Array.isArray(c.eventos) ? c.eventos : []).map((e) => ({
    id: e.id,
    categoria: CATEGORIAS_EVENTO[e.categoria] ? e.categoria : "outra",
    dataFato: txt(e.dataFato || e.dataDescoberta).slice(0, 10),
    dataDescoberta: txt(e.dataDescoberta || e.dataFato).slice(0, 10),
    descricao: txt(e.descricao),
    fonte: txt(e.fonte),
    link: txt(e.link),
    evidencias: Array.isArray(e.evidencias) ? e.evidencias : [],
    responsavel: txt(e.responsavel),
    importancia: IMPORTANCIAS[e.importancia] ? e.importancia : "media",
    legado: false,
  }));
  const antigos = (Array.isArray(c.diario) ? c.diario : [])
    .filter((d) => d && !d.migradoPara)
    .map((d) => ({
      id: d.id,
      categoria: "outra",
      dataFato: txt(d.data).slice(0, 10),
      dataDescoberta: txt(d.data).slice(0, 10),
      descricao: txt(d.texto),
      fonte: "",
      link: txt(d.link),
      evidencias: [],
      responsavel: txt(d.usuario),
      importancia: "media",
      legado: true,
    }));
  return [...novos, ...antigos].sort((a, b) => (b.dataDescoberta || "").localeCompare(a.dataDescoberta || ""));
}

export function normalizarInteligencia(i) {
  const x = i && typeof i === "object" ? i : {};
  return {
    versao: 2,
    oportunidades: Array.isArray(x.oportunidades) ? x.oportunidades : [],
    produtosVK: Array.isArray(x.produtosVK) ? x.produtosVK : [],
    acessos: x.acessos && typeof x.acessos === "object" ? x.acessos : {},
  };
}

export function normalizarProdutoVK(v) {
  const emb = embalagemDoProduto(v);
  const precos = precosDoProduto({ id: v.id, historicoPrecos: v.historicoPrecos, _emb: emb });
  return { ...v, _emb: emb, _precos: precos, _ultimo: precos.length ? precos[precos.length - 1] : null };
}

// ---------------------------------------------------------------------------------------------
// Atividade e atualização
// ---------------------------------------------------------------------------------------------
export function datasDeAtividade(c) {
  const d = [];
  (c.eventos || []).forEach((e) => d.push(e.dataDescoberta));
  (c.marketing || []).forEach((m) => d.push(txt(m.data).slice(0, 10)));
  (c.produtos || []).forEach((p) => {
    (p._precos || []).forEach((x) => d.push(x.data));
    if (p.vistoEm) d.push(txt(p.vistoEm).slice(0, 10));
  });
  return d.filter(Boolean);
}
// Última vez em que alguém olhou esse concorrente; se nunca, vale a data do cadastro.
export function ultimaAtividade(c) {
  const d = datasDeAtividade(c).sort();
  if (d.length) return d[d.length - 1];
  return c.criadoEm ? diaBR(c.criadoEm) : null;
}

// ---------------------------------------------------------------------------------------------
// Painel: indicadores e gráficos (tudo calculado dos registros reais)
// ---------------------------------------------------------------------------------------------
function alteracoesDePreco(concorrentes) {
  const out = [];
  concorrentes.forEach((c) =>
    c.produtos.forEach((p) =>
      p._precos.forEach((x) => {
        if (x.mudou) out.push({ concorrente: c.nome, concorrenteId: c.id, produto: p.nome, produtoId: p.id, data: x.data, preco: x.preco, variacao: x.variacao });
      })
    )
  );
  return out;
}

export function registrosDeMonitoramento(concorrentes) {
  const out = [];
  concorrentes.forEach((c) => {
    c.eventos.forEach((e) => out.push({ tipo: "radar", data: e.dataDescoberta, c: c.id }));
    c.marketing.forEach((m) => out.push({ tipo: "marketing", data: txt(m.data).slice(0, 10), c: c.id }));
    c.produtos.forEach((p) => p._precos.forEach((x) => out.push({ tipo: "preco", data: x.data, c: c.id })));
  });
  return out.filter((r) => r.data);
}

export function calcularPainel(concorrentesBrutos, inteligenciaBruta, hoje) {
  const h = hoje || hojeISO();
  const cs = concorrentesBrutos.map(normalizarConcorrente);
  const ativos = cs.filter((c) => c.status !== "inativo");
  const intel = normalizarInteligencia(inteligenciaBruta);
  const mes = mesDe(h);
  const regs = registrosDeMonitoramento(ativos);
  const alts = alteracoesDePreco(ativos);
  const semAtualizar = (n) => ativos.filter((c) => (diasDesde(ultimaAtividade(c), h) ?? 0) >= n).length;
  const meses = ultimosMeses(12, h);
  const porMes = (tipo) => meses.map((m) => regs.filter((r) => r.tipo === tipo && mesDe(r.data) === m).length);

  const cats = {};
  ativos.forEach((c) => c.eventos.forEach((e) => { cats[e.categoria] = (cats[e.categoria] || 0) + 1; }));
  ativos.forEach((c) => { if (c.marketing.length) cats.marketing = (cats.marketing || 0) + c.marketing.length; });
  if (alts.length) cats.preco = (cats.preco || 0) + alts.length;

  const opps = intel.oportunidades;
  const oppMes = (fn) => meses.map((m) => opps.filter((o) => fn(o) && mesDe(fn(o)) === m).length);

  return {
    cs, ativos, intel, meses,
    total: ativos.length,
    inativos: cs.length - ativos.length,
    diretos: ativos.filter((c) => c.classificacao === "direto").length,
    indiretos: ativos.filter((c) => c.classificacao === "indireto").length,
    ameacaAlta: ativos.filter((c) => c.ameaca === "alta").length,
    produtos: ativos.reduce((s, c) => s + c.produtos.length, 0),
    monitoramentosMes: regs.filter((r) => mesDe(r.data) === mes).length,
    alteracoesPreco: alts.length,
    alteracoesPrecoMes: alts.filter((a) => mesDe(a.data) === mes).length,
    oportunidades: opps.length,
    oportunidadesPendentes: opps.filter((o) => OPP_PENDENTES.includes(o.status)).length,
    sem30: semAtualizar(30),
    sem60: semAtualizar(60),
    sem90: semAtualizar(90),
    serieMonitoramentos: { radar: porMes("radar"), marketing: porMes("marketing"), preco: porMes("preco") },
    ameacas: { baixa: ativos.filter((c) => c.ameaca === "baixa").length, media: ativos.filter((c) => c.ameaca === "media").length, alta: ativos.filter((c) => c.ameaca === "alta").length },
    categorias: cats,
    serieOppIdentificadas: oppMes((o) => diaBR(o.criadoEm)),
    serieOppConcluidas: oppMes((o) => (o.status === "concluida" ? diaBR(o.concluidaEm || o.atualizadoEm) : "")),
    alteracoes: alts,
  };
}

// Principais produtos para o gráfico de evolução: os que têm mais pontos de preço comparáveis.
export function seriesDePrecos(concorrentes, { max = 5, filtro } = {}) {
  const lista = [];
  concorrentes.forEach((c) =>
    c.produtos.forEach((p) => {
      if (filtro && !filtro(c, p)) return;
      const pontos = p._precos
        .map((x) => (x.calc.ok ? { data: x.data, valor: x.calc.valor, rotulo: x.calc.rotulo } : null))
        .filter(Boolean);
      if (pontos.length >= 1) lista.push({ nome: `${c.nome} — ${p.nome}`, pontos, rotulo: pontos[pontos.length - 1].rotulo, n: pontos.length, produtoId: p.id });
    })
  );
  lista.sort((a, b) => b.n - a.n);
  // Só desenha junto o que tem a mesma base (R$/kg com R$/kg); o resto fica de fora, avisado.
  const base = lista.length ? lista[0].rotulo : "kg";
  const mesmaBase = lista.filter((s) => s.rotulo === base);
  return { series: mesmaBase.slice(0, max), rotulo: base, deFora: lista.length - mesmaBase.length };
}

export function movimentacoes(concorrentes, limite = 10) {
  const itens = [];
  concorrentes.forEach((c) => {
    c.eventos.forEach((e) => itens.push({ data: e.dataDescoberta, tipo: CATEGORIAS_EVENTO[e.categoria], texto: e.descricao, c: c.nome, cid: c.id, importancia: e.importancia }));
    c.marketing.forEach((m) => itens.push({ data: txt(m.data).slice(0, 10), tipo: `Campanha — ${txt(m.canal) || "sem canal"}`, texto: txt(m.descricao), c: c.nome, cid: c.id, importancia: "media" }));
    c.produtos.forEach((p) =>
      p._precos.forEach((x) => {
        if (x.mudou) itens.push({ data: x.data, tipo: "Alteração de preço", texto: `${p.nome}: ${brl(x.preco)} (${x.variacao > 0 ? "+" : ""}${x.variacao.toFixed(1).replace(".", ",")}%)`, c: c.nome, cid: c.id, importancia: Math.abs(x.variacao) >= 10 ? "alta" : "media" });
      })
    );
  });
  return itens.filter((i) => i.data).sort((a, b) => b.data.localeCompare(a.data)).slice(0, limite);
}

// Atenção estratégica: o que merece um olhar agora, com o motivo escrito.
export function atencaoEstrategica(concorrentes, hoje) {
  const h = hoje || hojeISO();
  const out = [];
  concorrentes.filter((c) => c.status !== "inativo").forEach((c) => {
    const motivos = [];
    c.eventos.filter((e) => e.importancia === "alta" && diasDesde(e.dataDescoberta, h) <= 30).forEach((e) => motivos.push(`Movimentação importante em ${fmtData(e.dataDescoberta)}: ${CATEGORIAS_EVENTO[e.categoria]}`));
    c.produtos.forEach((p) =>
      p._precos.forEach((x) => {
        if (x.mudou && Math.abs(x.variacao) >= 10 && diasDesde(x.data, h) <= 60) motivos.push(`${p.nome}: preço ${x.variacao > 0 ? "subiu" : "caiu"} ${Math.abs(x.variacao).toFixed(1).replace(".", ",")}% em ${fmtData(x.data)}`);
      })
    );
    const dias = diasDesde(ultimaAtividade(c), h);
    const limite = c.ameaca === "alta" ? 30 : 90;
    if (dias !== null && dias >= limite) motivos.push(`Sem monitoramento há ${dias} dias${c.ameaca === "alta" ? " (ameaça alta)" : ""}`);
    if (motivos.length) out.push({ c, motivos, peso: (c.ameaca === "alta" ? 100 : c.ameaca === "media" ? 50 : 10) + motivos.length });
  });
  return out.sort((a, b) => b.peso - a.peso);
}

// ---------------------------------------------------------------------------------------------
// Comparação com a VK. O vínculo é feito e confirmado por uma pessoa; nada é presumido.
// ---------------------------------------------------------------------------------------------
export function comparacoesVK(concorrentes, produtosVKBrutos) {
  const vks = (produtosVKBrutos || []).map(normalizarProdutoVK);
  const grupos = vks.map((v) => ({ vk: v, linhas: [] }));
  concorrentes.forEach((c) =>
    c.produtos.forEach((p) => {
      if (!p.vkId || !p.vinculo || !p.vinculo.confirmadoPor) return;
      const g = grupos.find((x) => x.vk.id === p.vkId);
      if (!g) return;
      const vkCalc = g.vk._ultimo ? g.vk._ultimo.calc : { ok: false };
      const cCalc = p._ultimo ? p._ultimo.calc : { ok: false };
      const cmp = compararPrecos(vkCalc, cCalc);
      const avisos = [...cmp.avisos];
      if (g.vk._ultimo && p._ultimo) {
        const gap = Math.abs(diasEntre(g.vk._ultimo.data, p._ultimo.data) || 0);
        if (gap > 60) avisos.push(`Datas distantes (${gap} dias entre as consultas).`);
      }
      g.linhas.push({ c, p, cmp, avisos, vkPreco: g.vk._ultimo, cPreco: p._ultimo });
    })
  );
  return grupos;
}

// ---------------------------------------------------------------------------------------------
// Tamanho dos dados (tudo fica num campo só de config/appMeta; limite do Firestore: 1 MiB por documento)
// ---------------------------------------------------------------------------------------------
export function bytesDe(obj) {
  try {
    const s = JSON.stringify(obj);
    return typeof TextEncoder !== "undefined" ? new TextEncoder().encode(s).length : s.length;
  } catch {
    return 0;
  }
}
export const LIMITE_DOC = 1048576;

// ---------------------------------------------------------------------------------------------
// Gráficos em SVG (texto). Os mesmos servem para a tela e para o PDF.
// ---------------------------------------------------------------------------------------------
const esc = (s) => txt(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export { esc };
export const PALETA = ["#12A150", "#C2410C", "#1D7A46", "#7C3AED", "#0E7490", "#B3261E", "#CA8A04", "#6B7280"];

function escalaY(max) {
  if (!(max > 0)) return { max: 4, passo: 1 };
  const bruto = max / 4;
  const pot = Math.pow(10, Math.floor(Math.log10(bruto)));
  const f = bruto / pot;
  const passoBase = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  const passo = passoBase * pot;
  return { max: passo * Math.ceil(max / passo), passo };
}
const fmtNum = (v) => (Math.abs(v) >= 100 || Number.isInteger(v) ? Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 0 }) : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 }));

function legenda(series, largura, tinta) {
  let x = 0, y = 12, out = "";
  series.forEach((s) => {
    const nome = s.nome.length > 34 ? s.nome.slice(0, 33) + "…" : s.nome;
    const w = 18 + nome.length * 6.2 + 14;
    if (x + w > largura && x > 0) { x = 0; y += 16; }
    out += `<rect x="${x}" y="${y - 9}" width="10" height="10" rx="2" fill="${s.cor}"/><text x="${x + 15}" y="${y}" font-size="11" fill="${tinta}">${esc(nome)}</text>`;
    x += w;
  });
  return { svg: out, altura: y + 6 };
}

export function svgBarras({ labels, series, empilhado = false, largura = 640, altura = 220, tinta = "#04241A", suave = "#5B6472", grade = "#E1E4EB", vazio = "Sem registros ainda." }) {
  const total = series.reduce((s, x) => s + x.valores.reduce((a, b) => a + b, 0), 0);
  if (!total) return `<svg viewBox="0 0 ${largura} 90" width="100%" role="img"><text x="${largura / 2}" y="48" text-anchor="middle" font-size="13" fill="${suave}">${esc(vazio)}</text></svg>`;
  const leg = series.length > 1 ? legenda(series, largura, tinta) : { svg: "", altura: 0 };
  const topo = leg.altura + 6, base = altura - 26, esq = 34, dir = largura - 8;
  const maxV = empilhado ? Math.max(...labels.map((_, i) => series.reduce((s, x) => s + x.valores[i], 0))) : Math.max(...series.flatMap((s) => s.valores));
  const { max, passo } = escalaY(maxV);
  const yOf = (v) => base - ((base - topo) * v) / max;
  const larg = (dir - esq) / labels.length;
  let g = "";
  for (let v = 0; v <= max + 1e-9; v += passo) {
    g += `<line x1="${esq}" x2="${dir}" y1="${yOf(v)}" y2="${yOf(v)}" stroke="${grade}" stroke-width="1"/><text x="${esq - 5}" y="${yOf(v) + 4}" text-anchor="end" font-size="10.5" fill="${suave}">${fmtNum(v)}</text>`;
  }
  labels.forEach((lab, i) => {
    const x0 = esq + i * larg;
    if (empilhado) {
      let acc = 0;
      series.forEach((s) => {
        const v = s.valores[i];
        if (!v) return;
        const w = Math.min(larg * 0.62, 34);
        g += `<rect x="${x0 + (larg - w) / 2}" y="${yOf(acc + v)}" width="${w}" height="${yOf(acc) - yOf(acc + v)}" fill="${s.cor}"><title>${esc(s.nome)} — ${esc(lab)}: ${v}</title></rect>`;
        acc += v;
      });
    } else {
      const w = Math.min((larg * 0.78) / series.length, 26);
      series.forEach((s, k) => {
        const v = s.valores[i];
        const x = x0 + (larg - w * series.length) / 2 + k * w;
        if (v) g += `<rect x="${x}" y="${yOf(v)}" width="${w - 2}" height="${base - yOf(v)}" fill="${s.cor}"><title>${esc(s.nome)} — ${esc(lab)}: ${v}</title></rect>`;
      });
    }
    if (larg >= 34 || i % 2 === labels.length % 2) g += `<text x="${x0 + larg / 2}" y="${altura - 9}" text-anchor="middle" font-size="10.5" fill="${suave}">${esc(lab)}</text>`;
  });
  return `<svg viewBox="0 0 ${largura} ${altura}" width="100%" role="img">${leg.svg}${g}</svg>`;
}

export function svgBarrasH({ itens, largura = 640, tinta = "#04241A", suave = "#5B6472", fundo = "#EEF3FD", vazio = "Sem registros ainda." }) {
  const lista = itens.filter((i) => i.valor > 0);
  if (!lista.length) return `<svg viewBox="0 0 ${largura} 90" width="100%" role="img"><text x="${largura / 2}" y="48" text-anchor="middle" font-size="13" fill="${suave}">${esc(vazio)}</text></svg>`;
  const maxV = Math.max(...lista.map((i) => i.valor));
  const linha = 26, rotW = Math.min(190, Math.round(largura * 0.4)), altura = lista.length * linha + 6;
  const maxChars = Math.floor((rotW - 8) / 6.3);
  let g = "";
  lista.forEach((it, i) => {
    const y = 4 + i * linha;
    const w = ((largura - rotW - 46) * it.valor) / maxV;
    const rot = it.rotulo.length > maxChars ? it.rotulo.slice(0, maxChars - 1) + "…" : it.rotulo;
    g += `<text x="${rotW - 8}" y="${y + 15}" text-anchor="end" font-size="11.5" fill="${tinta}">${esc(rot)}</text><rect x="${rotW}" y="${y + 3}" width="${largura - rotW - 46}" height="16" rx="3" fill="${fundo}"/><rect x="${rotW}" y="${y + 3}" width="${Math.max(w, 2)}" height="16" rx="3" fill="${it.cor || PALETA[0]}"><title>${esc(it.rotulo)}: ${it.valor}</title></rect><text x="${rotW + Math.max(w, 2) + 6}" y="${y + 15}" font-size="11.5" font-weight="700" fill="${tinta}">${it.valor}</text>`;
  });
  return `<svg viewBox="0 0 ${largura} ${altura}" width="100%" role="img">${g}</svg>`;
}

export function svgRosca({ fatias, largura = 300, altura = 180, tinta = "#04241A", suave = "#5B6472", vazio = "Sem concorrentes ainda." }) {
  const total = fatias.reduce((s, f) => s + f.valor, 0);
  if (!total) return `<svg viewBox="0 0 ${largura} 90" width="100%" role="img"><text x="${largura / 2}" y="48" text-anchor="middle" font-size="13" fill="${suave}">${esc(vazio)}</text></svg>`;
  const cx = 90, cy = altura / 2, r = 68, r2 = 42;
  let ang = -Math.PI / 2, g = "";
  fatias.filter((f) => f.valor > 0).forEach((f) => {
    const a2 = ang + (f.valor / total) * Math.PI * 2;
    if (f.valor === total) {
      g += `<circle cx="${cx}" cy="${cy}" r="${(r + r2) / 2}" fill="none" stroke="${f.cor}" stroke-width="${r - r2}"><title>${esc(f.rotulo)}: ${f.valor}</title></circle>`;
    } else {
      const p = (a, rad) => `${cx + rad * Math.cos(a)},${cy + rad * Math.sin(a)}`;
      const grande = a2 - ang > Math.PI ? 1 : 0;
      g += `<path d="M ${p(ang, r)} A ${r} ${r} 0 ${grande} 1 ${p(a2, r)} L ${p(a2, r2)} A ${r2} ${r2} 0 ${grande} 0 ${p(ang, r2)} Z" fill="${f.cor}"><title>${esc(f.rotulo)}: ${f.valor}</title></path>`;
    }
    ang = a2;
  });
  g += `<text x="${cx}" y="${cy + 6}" text-anchor="middle" font-size="22" font-weight="700" fill="${tinta}">${total}</text>`;
  fatias.forEach((f, i) => {
    const y = cy - 30 + i * 24;
    g += `<rect x="184" y="${y - 10}" width="11" height="11" rx="2" fill="${f.cor}"/><text x="201" y="${y}" font-size="12" fill="${tinta}">${esc(f.rotulo)}: <tspan font-weight="700">${f.valor}</tspan></text>`;
  });
  return `<svg viewBox="0 0 ${largura} ${altura}" width="100%" role="img">${g}</svg>`;
}

// Linhas no tempo: o eixo horizontal é proporcional às datas.
export function svgLinhasTempo({ series, largura = 640, altura = 240, rotuloY = "R$/kg", tinta = "#04241A", suave = "#5B6472", grade = "#E1E4EB", vazio = "Sem preços comparáveis ainda." }) {
  const todas = series.flatMap((s) => s.pontos);
  if (!todas.length) return `<svg viewBox="0 0 ${largura} 90" width="100%" role="img"><text x="${largura / 2}" y="48" text-anchor="middle" font-size="13" fill="${suave}">${esc(vazio)}</text></svg>`;
  const ser = series.map((s, i) => ({ ...s, cor: s.cor || PALETA[i % PALETA.length] }));
  const leg = legenda(ser, largura, tinta);
  const topo = leg.altura + 16, base = altura - 28, esq = 46, dir = largura - 14;
  const dias = todas.map((p) => diaNum(p.data));
  let d0 = Math.min(...dias), d1 = Math.max(...dias);
  if (d0 === d1) { d0 -= 15; d1 += 15; }
  const vals = todas.map((p) => p.valor);
  const vmin = Math.min(...vals), vmax = Math.max(...vals);
  const folga = (vmax - vmin) * 0.15 || vmax * 0.1 || 1;
  const lo = Math.max(0, vmin - folga), hi = vmax + folga;
  const xOf = (d) => esq + ((d - d0) / (d1 - d0)) * (dir - esq);
  const yOf = (v) => base - ((v - lo) / (hi - lo)) * (base - topo);
  let g = "";
  for (let i = 0; i <= 4; i++) {
    const v = lo + ((hi - lo) * i) / 4;
    g += `<line x1="${esq}" x2="${dir}" y1="${yOf(v)}" y2="${yOf(v)}" stroke="${grade}"/><text x="${esq - 5}" y="${yOf(v) + 4}" text-anchor="end" font-size="10.5" fill="${suave}">${fmtNum(v)}</text>`;
  }
  for (let i = 0; i <= 4; i++) {
    const d = d0 + ((d1 - d0) * i) / 4;
    const dt = new Date(Math.round(d) * 86400000);
    const iso = dt.toISOString().slice(0, 10);
    g += `<text x="${xOf(d)}" y="${altura - 9}" text-anchor="${i === 0 ? "start" : i === 4 ? "end" : "middle"}" font-size="10.5" fill="${suave}">${fmtData(iso).slice(0, 5)}/${iso.slice(2, 4)}</text>`;
  }
  g += `<text x="${dir}" y="${topo - 2}" text-anchor="end" font-size="10.5" fill="${suave}">${esc(rotuloY)}</text>`;
  ser.forEach((s) => {
    const pts = s.pontos.map((p) => [xOf(diaNum(p.data)), yOf(p.valor), p]);
    if (pts.length > 1) g += `<polyline fill="none" stroke="${s.cor}" stroke-width="2" points="${pts.map((p) => p[0] + "," + p[1]).join(" ")}"/>`;
    pts.forEach((p) => { g += `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${s.cor}"><title>${esc(s.nome)} — ${fmtData(p[2].data)}: ${brl(p[2].valor)}/${esc(s.rotulo || "kg")}</title></circle>`; });
  });
  return `<svg viewBox="0 0 ${largura} ${altura}" width="100%" role="img">${leg.svg}${g}</svg>`;
}

// ---------------------------------------------------------------------------------------------
// Filtros
// ---------------------------------------------------------------------------------------------
export function dentroDoPeriodo(data, de, ate) {
  if (!data) return !de && !ate;
  const d = String(data).slice(0, 10);
  return (!de || d >= de) && (!ate || d <= ate);
}

// ---------------------------------------------------------------------------------------------
// Relatórios em PDF (página HTML própria, com aparência fixa, independente do tema do app)
// ---------------------------------------------------------------------------------------------
export const RELATORIOS = {
  cadastro: "Cadastro geral de concorrentes",
  comparativo: "Comparativo estratégico",
  historicoPrecos: "Histórico de preços",
  produtos: "Produtos por concorrente",
  evolucaoPrecos: "Evolução de preços",
  movimentacoes: "Movimentações por período",
  campanhas: "Campanhas registradas",
  oportunidades: "Oportunidades identificadas",
  semAtualizacao: "Concorrentes sem atualização",
  individual: "Histórico individual do concorrente",
};

const tabela = (cols, linhas, vazio = "Nenhum registro no período.") =>
  linhas.length
    ? `<table><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((v) => `<td>${v === null || v === undefined || v === "" ? "—" : v}</td>`).join("")}</tr>`).join("")}</tbody></table>`
    : `<p class="vazio">${esc(vazio)}</p>`;
const PRINT = { tinta: "#111827", suave: "#4B5563", grade: "#D1D5DB", fundo: "#EEF2FF" };
const link = (u) => (u ? `<a href="${esc(u)}">${esc(u.length > 38 ? u.slice(0, 37) + "…" : u)}</a>` : "");

export function montarRelatorio(tipo, { concorrentes: brutos, inteligencia: intelBruta, de = "", ate = "", concorrenteId = "", hoje }) {
  const h = hoje || hojeISO();
  const todos = brutos.map(normalizarConcorrente);
  const intel = normalizarInteligencia(intelBruta);
  const alvo = concorrenteId ? todos.filter((c) => c.id === concorrenteId) : todos;
  const per = de || ate ? `Período: ${de ? fmtData(de) : "início"} a ${ate ? fmtData(ate) : fmtData(h)}` : "Todo o período registrado";
  let corpo = "";
  const sec = (t, html) => `<h2>${esc(t)}</h2>${html}`;

  if (tipo === "cadastro") {
    corpo = tabela(
      ["Concorrente", "Classificação", "Cidade/UF", "Porte", "Ameaça", "Status", "Produtos", "Última atividade"],
      alvo.map((c) => [`<b>${esc(c.nome)}</b>`, esc(CLASSIFICACOES[c.classificacao] || ""), esc([c.cidade, c.estado].filter(Boolean).join("/")), esc(c.porte), esc(AMEACAS[c.ameaca]), c.status === "inativo" ? "Inativo" : "Ativo", c.produtos.length, fmtData(ultimaAtividade(c))])
    );
  } else if (tipo === "comparativo") {
    corpo = sec("Perfil e análise", tabela(
      ["Concorrente", "Classificação", "Pontos fortes", "Pontos fracos", "Diferenciais", "Posicionamento", "Ameaça"],
      alvo.map((c) => [`<b>${esc(c.nome)}</b>`, esc(CLASSIFICACOES[c.classificacao] || ""), esc(c.fortes), esc(c.fracos), esc(c.diferenciais), esc(c.posicionamento), `${esc(AMEACAS[c.ameaca])}${c.justificativaAmeaca ? "<br><small>" + esc(c.justificativaAmeaca) + "</small>" : ""}`])
    ));
    const grupos = comparacoesVK(alvo, intel.produtosVK).filter((g) => g.linhas.length);
    corpo += sec("Comparação com produtos da VK", grupos.length ? grupos.map((g) => `<h3>${esc(g.vk.nome)} ${g.vk._ultimo ? "— " + (g.vk._ultimo.calc.ok ? fmtPorBase(g.vk._ultimo.calc) : "sem preço/kg") : ""}</h3>` + tabela(
      ["Concorrente / produto", "Marca", "Embalagem", "Preço", "Preço/kg", "Diferença", "Consulta", "Confiabilidade"],
      g.linhas.map((l) => [`${esc(l.c.nome)}<br><small>${esc(l.p.nome)}</small>`, esc(l.p.marca), esc(descreverEmbalagem(l.p._emb)), brl(l.cPreco && l.cPreco.preco), fmtPorBase(l.cPreco && l.cPreco.calc), l.cmp.ok ? `${l.cmp.difAbs >= 0 ? "+" : ""}${brl(l.cmp.difAbs)} (${l.cmp.difPct >= 0 ? "+" : ""}${l.cmp.difPct.toFixed(1).replace(".", ",")}%)` : `<i>${esc(l.cmp.motivo)}</i>`, fmtData(l.cPreco && l.cPreco.data), l.avisos.length ? esc(l.avisos.join(" ")) : "Confiável"])
    )).join("") : `<p class="vazio">Nenhum produto vinculado a um produto da VK ainda.</p>`);
  } else if (tipo === "historicoPrecos" || tipo === "produtos") {
    const blocos = alvo.filter((c) => c.produtos.length).map((c) => {
      if (tipo === "produtos") {
        return `<h3>${esc(c.nome)}</h3>` + tabela(["Produto", "Marca", "Categoria", "Embalagem", "Último preço", "Preço/kg", "Visto em", "Onde"], c.produtos.map((p) => [`<b>${esc(p.nome)}</b>`, esc(p.marca), esc(p.categoria), esc(descreverEmbalagem(p._emb)), brl(p._ultimo && p._ultimo.preco), fmtPorBase(p._ultimo && p._ultimo.calc), fmtData(p._ultimo && p._ultimo.data), esc(p._ultimo && p._ultimo.local)]));
      }
      return `<h3>${esc(c.nome)}</h3>` + c.produtos.map((p) => {
        const reg = p._precos.filter((x) => dentroDoPeriodo(x.data, de, ate));
        return `<h4>${esc(p.nome)} <small>${esc(descreverEmbalagem(p._emb))}</small></h4>` + tabela(["Data", "Preço", "Preço/kg", "Variação", "Onde", "Fonte"], reg.map((x) => [fmtData(x.data), brl(x.preco), fmtPorBase(x.calc), x.variacao === null ? "" : `${x.variacao > 0 ? "+" : ""}${x.variacao.toFixed(1).replace(".", ",")}%`, esc(x.local), link(x.link)]), "Sem preços no período.");
      }).join("");
    });
    corpo = blocos.length ? blocos.join("") : `<p class="vazio">Nenhum produto cadastrado.</p>`;
  } else if (tipo === "evolucaoPrecos") {
    const filtroPeriodo = (c, p) => alvo.includes(c);
    const sp = seriesDePrecos(alvo.map((c) => ({ ...c, produtos: c.produtos.map((p) => ({ ...p, _precos: p._precos.filter((x) => dentroDoPeriodo(x.data, de, ate)) })) })), { max: 6, filtro: filtroPeriodo });
    corpo = svgLinhasTempo({ series: sp.series, rotuloY: `R$/${sp.rotulo}`, ...PRINT }) + (sp.deFora ? `<p class="obs">${sp.deFora} produto(s) com outra unidade de medida ficaram fora do gráfico (não são comparáveis).</p>` : "");
    const linhas = [];
    alvo.forEach((c) => c.produtos.forEach((p) => {
      const r = p._precos.filter((x) => dentroDoPeriodo(x.data, de, ate));
      if (r.length < 1) return;
      const a = r[0], b = r[r.length - 1];
      linhas.push([esc(c.nome), esc(p.nome), `${fmtData(a.data)} — ${brl(a.preco)}`, `${fmtData(b.data)} — ${brl(b.preco)}`, r.length > 1 && a.preco > 0 ? `${(((b.preco - a.preco) / a.preco) * 100).toFixed(1).replace(".", ",")}%` : "—", r.length]);
    }));
    corpo += sec("Resumo por produto", tabela(["Concorrente", "Produto", "Primeiro registro", "Último registro", "Variação total", "Registros"], linhas));
  } else if (tipo === "movimentacoes") {
    const ev = [];
    alvo.forEach((c) => c.eventos.forEach((e) => { if (dentroDoPeriodo(e.dataDescoberta, de, ate)) ev.push({ c, e }); }));
    ev.sort((a, b) => b.e.dataDescoberta.localeCompare(a.e.dataDescoberta));
    const cont = {};
    ev.forEach(({ e }) => { cont[e.categoria] = (cont[e.categoria] || 0) + 1; });
    corpo = svgBarrasH({ itens: Object.entries(cont).map(([k, v], i) => ({ rotulo: CATEGORIAS_EVENTO[k], valor: v, cor: PALETA[i % PALETA.length] })), ...PRINT, fundo: PRINT.fundo });
    corpo += tabela(["Descoberta", "Fato", "Concorrente", "Categoria", "Descrição", "Fonte", "Import.", "Responsável"], ev.map(({ c, e }) => [fmtData(e.dataDescoberta), fmtData(e.dataFato), `<b>${esc(c.nome)}</b>`, esc(CATEGORIAS_EVENTO[e.categoria]), esc(e.descricao), esc(e.fonte) + (e.link ? "<br>" + link(e.link) : ""), esc(IMPORTANCIAS[e.importancia]), esc(e.responsavel)]));
  } else if (tipo === "campanhas") {
    const ca = [];
    alvo.forEach((c) => c.marketing.forEach((m) => { if (dentroDoPeriodo(txt(m.data).slice(0, 10), de, ate)) ca.push({ c, m }); }));
    ca.sort((a, b) => txt(b.m.data).localeCompare(txt(a.m.data)));
    const cont = {};
    ca.forEach(({ m }) => { const k = TIPOS_CAMPANHA[m.tipoCampanha] || "Outra"; cont[k] = (cont[k] || 0) + 1; });
    corpo = svgBarrasH({ itens: Object.entries(cont).map(([k, v], i) => ({ rotulo: k, valor: v, cor: PALETA[i % PALETA.length] })), ...PRINT });
    corpo += tabela(["Data", "Concorrente", "Canal", "Tipo", "Produto", "Descrição", "Link", "Observações estratégicas"], ca.map(({ c, m }) => [fmtData(txt(m.data).slice(0, 10)), `<b>${esc(c.nome)}</b>`, esc(m.canal), esc(TIPOS_CAMPANHA[m.tipoCampanha] || ""), esc(m.produto), esc(m.descricao), link(m.link), esc(m.obs)]));
    corpo += `<p class="obs">Este relatório registra ações públicas observadas. Ele não informa valores investidos em publicidade.</p>`;
  } else if (tipo === "oportunidades") {
    const ops = intel.oportunidades.filter((o) => dentroDoPeriodo(diaBR(o.criadoEm), de, ate)).filter((o) => !concorrenteId || o.concorrenteId === concorrenteId);
    const cont = {};
    ops.forEach((o) => { cont[o.status] = (cont[o.status] || 0) + 1; });
    corpo = svgBarrasH({ itens: Object.entries(cont).map(([k, v], i) => ({ rotulo: STATUS_OPP[k] || k, valor: v, cor: PALETA[i % PALETA.length] })), ...PRINT });
    corpo += tabela(["Criada", "Título", "Categoria", "Concorrente", "Prioridade", "Responsável", "Prazo", "Status"], ops.map((o) => [fmtData(diaBR(o.criadoEm)), `<b>${esc(o.titulo)}</b><br><small>${esc(o.descricao)}</small>`, esc(CATEGORIAS_OPP[o.categoria] || ""), esc((todos.find((c) => c.id === o.concorrenteId) || {}).nome), esc(PRIORIDADES[o.prioridade] || ""), esc(o.responsavel), fmtData(o.prazo), esc(STATUS_OPP[o.status] || "") + (o.processoNumero ? `<br><small>${esc(o.processoNumero)}</small>` : "")]));
  } else if (tipo === "semAtualizacao") {
    const l = alvo.filter((c) => c.status !== "inativo").map((c) => ({ c, dias: diasDesde(ultimaAtividade(c), h) })).sort((a, b) => (b.dias || 0) - (a.dias || 0));
    corpo = tabela(["Concorrente", "Ameaça", "Última atividade", "Dias sem atualização", "Situação"], l.map(({ c, dias }) => [`<b>${esc(c.nome)}</b>`, esc(AMEACAS[c.ameaca]), fmtData(ultimaAtividade(c)), dias === null ? "—" : dias, dias >= 90 ? "Mais de 90 dias" : dias >= 60 ? "Mais de 60 dias" : dias >= 30 ? "Mais de 30 dias" : "Em dia"]));
  } else if (tipo === "individual") {
    const c = alvo[0];
    if (!c) corpo = `<p class="vazio">Escolha um concorrente.</p>`;
    else {
      corpo = `<div class="ficha"><div><b>Classificação:</b> ${esc(CLASSIFICACOES[c.classificacao] || "—")}</div><div><b>Cidade/UF:</b> ${esc([c.cidade, c.estado].filter(Boolean).join("/") || "—")}</div><div><b>Porte:</b> ${esc(c.porte || "—")}</div><div><b>Ameaça:</b> ${esc(AMEACAS[c.ameaca])}</div><div><b>Site:</b> ${esc(c.site || "—")}</div><div><b>Status:</b> ${c.status === "inativo" ? "Inativo" : "Ativo"}</div></div>`;
      if (c.fortes || c.fracos || c.posicionamento) corpo += sec("Análise", `<p><b>Fortes:</b> ${esc(c.fortes) || "—"}</p><p><b>Fracos:</b> ${esc(c.fracos) || "—"}</p><p><b>Posicionamento:</b> ${esc(c.posicionamento) || "—"}</p>`);
      corpo += sec("Linha do tempo", tabela(["Data", "Tipo", "Detalhe"], linhaDoTempo(c).filter((i) => dentroDoPeriodo(i.data, de, ate)).map((i) => [fmtData(i.data), esc(i.tipo), esc(i.texto)])));
      corpo += sec("Produtos", tabela(["Produto", "Embalagem", "Último preço", "Preço/kg", "Visto em"], c.produtos.map((p) => [esc(p.nome), esc(descreverEmbalagem(p._emb)), brl(p._ultimo && p._ultimo.preco), fmtPorBase(p._ultimo && p._ultimo.calc), fmtData(p._ultimo && p._ultimo.data)])));
    }
  }

  const titulo = tipo === "individual" && alvo[0] ? `${RELATORIOS[tipo]} — ${alvo[0].nome}` : RELATORIOS[tipo];
  return { titulo, html: paginaRelatorio(titulo, per, h, corpo) };
}

// Tudo o que já aconteceu com um concorrente, do mais novo ao mais velho.
export function linhaDoTempo(c) {
  const it = [];
  if (c.criadoEm) it.push({ data: diaBR(c.criadoEm), tipo: "Cadastro", texto: `Concorrente cadastrado${c.criadoPor ? " por " + c.criadoPor : ""}.` });
  c.eventos.forEach((e) => it.push({ data: e.dataDescoberta, tipo: CATEGORIAS_EVENTO[e.categoria], texto: e.descricao, importancia: e.importancia }));
  c.marketing.forEach((m) => it.push({ data: txt(m.data).slice(0, 10), tipo: `Campanha (${txt(m.canal) || "—"})`, texto: txt(m.descricao) }));
  c.produtos.forEach((p) =>
    p._precos.forEach((x) =>
      it.push({ data: x.data, tipo: x.mudou ? "Alteração de preço" : "Preço observado", texto: `${p.nome}: ${brl(x.preco)}${x.variacao !== null && x.mudou ? ` (${x.variacao > 0 ? "+" : ""}${x.variacao.toFixed(1).replace(".", ",")}%)` : ""}` })
    )
  );
  return it.filter((i) => i.data).sort((a, b) => b.data.localeCompare(a.data));
}

function paginaRelatorio(titulo, periodo, hoje, corpo) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>
@page{size:A4 portrait;margin:14mm 12mm}
*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#111827;font-size:11px;line-height:1.4;margin:0}
.cab{border-bottom:3px solid #12A150;padding-bottom:8px;margin-bottom:14px}
.cab .emp{font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#12A150;font-weight:700}
.cab h1{font-size:20px;margin:3px 0 2px}.cab .sub{color:#4B5563;font-size:11px}
h2{font-size:14px;margin:18px 0 6px;border-bottom:1px solid #D1D5DB;padding-bottom:3px}h3{font-size:12.5px;margin:14px 0 4px}h4{font-size:11.5px;margin:10px 0 3px}
table{width:100%;border-collapse:collapse;margin:6px 0 10px;table-layout:auto}
th{background:#12A150;color:#fff;text-align:left;font-size:10px;padding:5px 6px}
td{border-bottom:1px solid #E5E7EB;padding:4px 6px;vertical-align:top;word-break:break-word}
tr:nth-child(even) td{background:#F8FAFF}tr{page-break-inside:avoid}
small{color:#4B5563}.vazio,.obs{color:#4B5563;font-style:italic}
.ficha{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px 14px;background:#F3F4F6;padding:8px 10px;border-radius:6px}
a{color:#12A150;text-decoration:none}svg{max-width:100%}
.rod{margin-top:18px;border-top:1px solid #D1D5DB;padding-top:6px;color:#6B7280;font-size:9.5px}
@media screen{body{max-width:800px;margin:16px auto;padding:0 14px}.imp{position:fixed;right:14px;top:14px;background:#12A150;color:#fff;border:0;border-radius:8px;padding:10px 16px;font-size:14px;font-weight:700;cursor:pointer}}
@media print{.imp{display:none}}
</style></head><body>
<button class="imp" onclick="window.print()">Salvar em PDF / Imprimir</button>
<div class="cab"><div class="emp">VK · Central de Inteligência Competitiva</div><h1>${esc(titulo)}</h1><div class="sub">${esc(periodo)} · Gerado em ${fmtData(hoje)}</div></div>
${corpo}
<div class="rod">Relatório gerado a partir dos registros do Livro de Processos. Informações de concorrentes são de uso interno e confidencial.</div>
</body></html>`;
}

// Abre o relatório numa aba nova. O botão "Salvar em PDF" da própria página chama a impressão.
export function abrirRelatorio(html) {
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
}
