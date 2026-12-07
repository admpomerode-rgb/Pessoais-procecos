// Modelos de processo padrão + reconhecimento dos pedidos que chegam do VK Industrial.
//
// Este arquivo é LÓGICA PURA (sem React, sem Firebase): só monta dados. Assim dá pra testar
// em Node e o app só precisa chamar as funções abaixo.
//
// Regras importantes:
//  - Os modelos são só uma PROPOSTA inicial. Depois de instalados, ficam na tela "Modelos de
//    Processo" e o administrador pode editar etapas, nomes e obrigatoriedade como quiser.
//  - instalarModelosPadrao() NUNCA sobrescreve um modelo que já existe (mesmo id): se o admin
//    editou, a edição dele vale. Só acrescenta o que ainda não existe.
//  - Nada aqui muda status, responsável ou valor de ninguém automaticamente.

// ---------------------------------------------------------------------------------------
// Catálogo dos modelos. `etapas`: [nome, obrigatoria]. O id de cada etapa é estável
// (`<chave>-eN`), então reinstalar nunca cria etapas duplicadas nem quebra processos em andamento.
// ---------------------------------------------------------------------------------------
const CATALOGO = [
  {
    chave: "ordem-servico",
    nome: "Ordem de Serviço (manutenção)",
    etapas: [
      ["Abertura e avaliação", true],
      ["Cotação do orçamento", false],
      ["Aprovação", false],
      ["Material e agendamento", false],
      ["Execução", true],
      ["Conferência", true],
      ["Conclusão e custo final", true],
    ],
  },
  {
    chave: "desenvolvimento-produto",
    nome: "Desenvolvimento de Produto",
    etapas: [
      ["Ideia e objetivo", true],
      ["Formulação (receita)", true],
      ["Versões e testes", true],
      ["Análise de qualidade", true],
      ["Custo e viabilidade", true],
      ["Decisão (aprovar ou reprovar)", true],
      ["Ficha técnica", true],
      ["Cadastro do produto", true],
      ["Compra de insumos novos", false],
      ["Embalagem e rótulo", false],
      ["Lote piloto", false],
      ["Liberação para fabricação", true],
    ],
  },
  {
    chave: "compra-material",
    nome: "Compra de Material",
    etapas: [
      ["Necessidade registrada", true],
      ["Cotação", true],
      ["Aprovação", true],
      ["Pagamento pelo financeiro", true],
      ["Recebimento do material", true],
      ["Entrada no estoque", true],
    ],
  },
  {
    chave: "qualidade",
    nome: "Qualidade / Não conformidade",
    etapas: [
      ["Registro e contenção", true],
      ["Bloqueio ou recolhimento de lote (caso grave)", false],
      ["Investigação da causa", true],
      ["Ação corretiva", true],
      ["Verificação de eficácia", true],
      ["Fechamento", true],
    ],
  },
  {
    chave: "analise-pedido",
    nome: "Análise de Pedido de Cliente",
    etapas: [
      ["Pedido em análise", true],
      ["Análise (crédito, margem e condição)", true],
      ["Decisão", true],
      ["Retorno ao representante ou cliente", true],
    ],
  },
  {
    chave: "fato-comercial",
    nome: "Fato Comercial (reclamação / devolução)",
    etapas: [
      ["Registro do fato", true],
      ["Apuração", true],
      ["Resolução com o cliente", true],
      ["Fechamento e prevenção", false],
    ],
  },
  {
    chave: "pedido-interno",
    nome: "Pedido Interno",
    etapas: [
      ["Pedido recebido", true],
      ["Conferência dos itens", true],
      ["Encaminhamento (fabricar ou comprar)", true],
      ["Atendimento", true],
      ["Entrega ao solicitante", true],
    ],
  },
  {
    chave: "viagem",
    nome: "Viagem",
    etapas: [
      ["Pedido recebido e dados da viagem", true],
      ["Montar o roteiro", true],
      ["Cotar transporte e hospedagem", true],
      ["Consolidar os custos", true],
      ["Aprovação financeira", true],
      ["Pagamentos programados", true],
      ["Viagem realizada", true],
      ["Prestação de contas", false],
      ["PDF final e entrega", true],
    ],
  },
  {
    chave: "compra-ativo",
    nome: "Compra de Equipamento ou Ativo",
    etapas: [
      ["Justificativa e necessidade", true],
      ["Cotações", true],
      ["Aprovação", true],
      ["Pagamento", true],
      ["Recebimento e instalação", true],
      ["Cadastro do ativo", true],
      ["Plano de manutenção", false],
    ],
  },
  {
    chave: "cobranca",
    nome: "Cobrança em Atraso",
    etapas: [
      ["Aviso de atraso", true],
      ["Contato com o cliente ou representante", true],
      ["Negociação", true],
      ["Acordo registrado", true],
      ["Baixa no financeiro", true],
      ["Encaminhamento externo", false],
    ],
  },
  {
    chave: "renovacao-contrato",
    nome: "Renovação de Contrato",
    etapas: [
      ["Alerta de vencimento", true],
      ["Revisão das condições", true],
      ["Renegociação", true],
      ["Decisão (renovar ou encerrar)", true],
      ["Assinatura e registro", true],
    ],
  },
  {
    chave: "fechamento-mensal",
    nome: "Fechamento Mensal",
    etapas: [
      ["Conferência dos lançamentos", true],
      ["Conciliação bancária", true],
      ["Contas a pagar e a receber do mês", true],
      ["Backup do sistema", true],
      ["Relatórios do mês", true],
      ["Fechamento do mês no sistema", true],
    ],
  },
  {
    chave: "novo-cliente",
    nome: "Novo Cliente ou Representante",
    etapas: [
      ["Cadastro", true],
      ["Análise de crédito", true],
      ["Tabela de preço e condições", true],
      ["Apresentação e treinamento", false],
      ["Primeira venda", true],
    ],
  },
  {
    chave: "recuperacao-cliente",
    nome: "Recuperação de Cliente Inativo",
    etapas: [
      ["Identificar clientes inativos", true],
      ["Contato", true],
      ["Oferta", true],
      ["Acompanhar o retorno", true],
    ],
  },
  {
    chave: "campanha-marketing",
    nome: "Campanha de Marketing",
    etapas: [
      ["Planejamento", true],
      ["Orçamento e aprovação", true],
      ["Execução", true],
      ["Gastos lançados no financeiro", true],
      ["Resultado e lições", true],
    ],
  },
  {
    chave: "inventario",
    nome: "Inventário de Estoque",
    etapas: [
      ["Planejamento da contagem", true],
      ["Contagem", true],
      ["Conferência das diferenças", true],
      ["Aprovação do ajuste", true],
      ["Ajuste no sistema", true],
    ],
  },
  {
    chave: "manutencao-preventiva",
    nome: "Manutenção Preventiva e Limpeza",
    etapas: [
      ["Programar a rodada", true],
      ["Executar o checklist", true],
      ["Registrar problemas encontrados", false],
      ["Conferência", true],
      ["Fechamento", true],
    ],
  },
];

export const PREFIXO_ID_MODELO = "modelo-padrao-";
export const idDoModelo = (chave) => `${PREFIXO_ID_MODELO}${chave}`;

// Mesmo formato que a tela "Modelos de Processo" já usa: { id, nome, etapas: [{ id, nome, obrigatoria }] }.
export const MODELOS_PADRAO = CATALOGO.map((m) => ({
  id: idDoModelo(m.chave),
  nome: m.nome,
  padrao: true,
  etapas: m.etapas.map(([nome, obrigatoria], i) => ({ id: `${m.chave}-e${i + 1}`, nome, obrigatoria })),
}));

// Instala os modelos que ainda NÃO existem. Nunca altera nem remove um modelo existente.
// `chaves` (opcional) limita a quais modelos instalar; sem ele, instala o catálogo todo.
export function instalarModelosPadrao(existentes, chaves) {
  const atuais = Array.isArray(existentes) ? existentes : [];
  const jaTem = new Set(atuais.map((t) => t.id));
  const alvo = chaves && chaves.length ? new Set(chaves.map(idDoModelo)) : null;
  const novos = MODELOS_PADRAO.filter((m) => !jaTem.has(m.id) && (!alvo || alvo.has(m.id)));
  return novos.length ? [...atuais, ...novos.map((m) => ({ ...m, etapas: m.etapas.map((e) => ({ ...e })) }))] : atuais;
}

// ---------------------------------------------------------------------------------------
// Pedidos do VK Industrial (coleção os_processos). O Industrial já manda 7 tipos; antes o
// Livro de Processos tratava todos como "O.S. de manutenção".
// ---------------------------------------------------------------------------------------
export const ORIGENS_PEDIDO_VK = {
  ordemServico: { rotulo: "O.S.", modelo: "ordem-servico", categoria: "Manutenção", setorFixo: "manutencao", setorPalavras: [] },
  desenvolvimentoProduto: { rotulo: "Desenvolvimento de produto", modelo: "desenvolvimento-produto", categoria: "Desenvolvimento de Produto", setorFixo: null, setorPalavras: ["desenvolv", "pesquisa", "laborat", "produto"] },
  necessidadeMaterial: { rotulo: "Compra de material", modelo: "compra-material", categoria: "Compras", setorFixo: null, setorPalavras: ["compra", "suprimento"] },
  qualidade: { rotulo: "Qualidade", modelo: "qualidade", categoria: "Qualidade", setorFixo: null, setorPalavras: ["qualidade", "laborat"] },
  analisePedido: { rotulo: "Análise de pedido de cliente", modelo: "analise-pedido", categoria: "Comercial", setorFixo: null, setorPalavras: ["comercial", "venda"] },
  registroFato: { rotulo: "Fato comercial", modelo: "fato-comercial", categoria: "Comercial", setorFixo: null, setorPalavras: ["comercial", "venda", "atendimento"] },
  viagem: { rotulo: "Viagem", modelo: "viagem", categoria: "Viagem", setorFixo: null, setorPalavras: ["administr"] },
  cobranca: { rotulo: "Cobrança em atraso", modelo: "cobranca", categoria: "Cobrança", setorFixo: "financeiro", setorPalavras: [] },
  fechamentoMensal: { rotulo: "Fechamento mensal", modelo: "fechamento-mensal", categoria: "Fechamento", setorFixo: "financeiro", setorPalavras: [] },
  pedidoInterno: { rotulo: "Pedido interno", modelo: "pedido-interno", categoria: "Pedido interno", setorFixo: null, setorPalavras: ["pcp", "produc"] },
};

// Pedido antigo (antes de existir `origemTipo`) sempre foi O.S.
export function tipoDoPedido(pedido) {
  const t = pedido && pedido.origemTipo;
  return t && ORIGENS_PEDIDO_VK[t] ? t : "ordemServico";
}

export function numeroDoPedido(pedido) {
  if (!pedido) return null;
  return pedido.numeroOS || pedido.numeroProjeto || pedido.numeroRegistro || pedido.numeroNecessidade || null;
}

export function tituloDoPedido(pedido) {
  return (pedido && (pedido.titulo || pedido.tituloOS)) || "";
}

// Texto do aviso que aparece no Livro de Processos.
export function rotuloPedidoVK(pedido) {
  const cfg = ORIGENS_PEDIDO_VK[tipoDoPedido(pedido)];
  return { rotulo: cfg.rotulo, numero: numeroDoPedido(pedido), titulo: tituloDoPedido(pedido) };
}

const semAcento = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Escolhe o setor do processo. Setores fixos (Manutenção) vêm por id; os demais são achados
// pelo NOME do setor (os setores comuns são criados pelo usuário, então não têm id conhecido).
// Se nada combinar, cai no Administrativo (sempre existe) — o admin move depois, se quiser.
export function escolherSetorId(setores, cfg, ids) {
  if (cfg.setorFixo === "manutencao") return ids.manutencao;
  if (cfg.setorFixo === "financeiro") return ids.financeiro || ids.administrativo;
  const palavras = cfg.setorPalavras || [];
  const achado = (setores || []).find((s) => {
    const nome = semAcento(s.name || s.nome);
    return palavras.some((p) => nome.includes(p));
  });
  return achado ? achado.id : ids.administrativo;
}

export function prioridadeDoPedido(pedido) {
  const bruto = semAcento((pedido && (pedido.prioridade || pedido.gravidade)) || "");
  if (["alta", "urgente", "critica", "grave", "alto"].includes(bruto)) return "alta";
  if (["baixa", "leve", "baixo"].includes(bruto)) return "baixa";
  return "media";
}

// Monta os dados do processo a partir de um pedido. Não cria nada: só devolve os campos.
// ctx: { setores, ids: { manutencao, administrativo } }
export function montarProcessoDePedidoVK(pedido, ctx) {
  const tipo = tipoDoPedido(pedido);
  const cfg = ORIGENS_PEDIDO_VK[tipo];
  const numero = numeroDoPedido(pedido);
  const titulo = tituloDoPedido(pedido);
  const prefixo = tipo === "ordemServico" ? `O.S. ${numero || ""}: ` : `${cfg.rotulo}${numero ? " " + numero : ""}: `;
  return {
    tipo,
    modeloId: idDoModelo(cfg.modelo),
    modeloChave: cfg.modelo,
    title: `${prefixo}${titulo}`.trim(),
    description: (pedido && pedido.descricao) || "",
    category: cfg.categoria,
    priority: prioridadeDoPedido(pedido),
    sectorId: escolherSetorId(ctx.setores, cfg, ctx.ids),
    primeiroAndamento:
      `Processo aberto a partir de ${tipo === "ordemServico" ? "a O.S." : "um pedido de " + cfg.rotulo.toLowerCase()}${numero ? " " + numero : ""} do ${pedido && pedido._col === "pedidos_caixa" ? "Livro Caixa" : "VK Industrial"}.` +
      (pedido && pedido.valorEstimado ? ` Custo estimado: R$ ${Number(pedido.valorEstimado).toFixed(2)}.` : ""),
    origem: {
      tipo,
      numero,
      pedidoDocId: pedido && pedido.id,
      // campos que a O.S. já guardava — mantidos pra não mudar o que existe hoje
      osId: (pedido && pedido.osId) || null,
      numeroOS: (pedido && pedido.numeroOS) || null,
      equipamentoNome: (pedido && pedido.equipamentoNome) || null,
      setor: (pedido && pedido.setor) || null,
      local: (pedido && pedido.local) || null,
    },
  };
}

// Status da O.S. (VK Industrial) -> etapa do modelo "Ordem de Serviço" (índice, 0 a 6).
// Cancelada não mexe na etapa. Status desconhecido também não.
const ETAPA_POR_STATUS_OS = {
  aberta: 0, em_avaliacao: 0,
  aguardando_orcamento: 1, orcamento_recebido: 1,
  aguardando_aprovacao: 2, aprovada: 2,
  aguardando_material: 3, agendada: 3,
  em_execucao: 4,
  aguardando_conferencia: 5,
  concluida: 6,
};
export function etapaDaOS(statusOS) {
  const i = ETAPA_POR_STATUS_OS[statusOS];
  return i === undefined ? null : i;
}
