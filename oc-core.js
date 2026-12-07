// ============================================================================
// OCORRÊNCIAS FINANCEIRAS — regras puras (sem acesso a banco, sem DOM).
// ESTE ARQUIVO É A ÚNICA FONTE da lógica: é importado como módulo no Livro de Processos e copiado
// sem alteração para dentro do Livro Caixa (index.html). Assim as duas pontas aplicam exatamente as
// mesmas regras de estado, decisão, execução e histórico.
// Registro único: coleção Firestore "ocorrencias_financeiras" do projeto do Livro de Processos
// (subcoleção "andamentos" = histórico imutável). Cada função devolve { ok, erro } ou
// { ok:true, docPatch, andamento } — quem chama grava ambos NA MESMA TRANSAÇÃO.
// ============================================================================
export const OC_ESTADOS = {
  aberta:'Aberta', em_analise:'Em análise', aguardando_informacao:'Aguardando informação',
  decisao_tomada:'Decisão tomada', em_execucao:'Em execução', resolvida:'Resolvida', encerrada:'Encerrada'
};
export const OC_TIPOS = ['Divergência de valor','Cobrança indevida','Pagamento em duplicidade','Documento ausente ou incorreto','Atraso de recebimento','Lançamento incorreto','Outro'];
export const OC_PRIORIDADES = ['Baixa','Média','Alta','Urgente'];
export const OC_TIPOS_ACAO = { corrigir_lancamento:'Corrigir o lançamento', cobrar:'Cobrar / negociar com a contraparte', manter:'Manter como está (sem ação financeira)', estornar:'Estornar / cancelar', outro:'Outra ação' };
export const OC_TIPOS_ANDAMENTO = {
  abertura:'Abertura', comentario:'Comentário / atualização', pedido_informacao:'Pedido de informação', resposta:'Resposta / esclarecimento',
  evidencia:'Evidência anexada', encaminhamento:'Encaminhamento', mudanca_responsavel:'Mudança de responsável', prazo:'Prazo / tarefa',
  acompanhamento:'Ação de acompanhamento', mudanca_estado:'Mudança de estado', decisao:'Decisão', decisao_alterada:'Decisão alterada',
  decisao_anulada:'Decisão anulada', execucao_iniciada:'Execução iniciada', execucao_concluida:'Execução concluída', encerramento:'Encerramento', reabertura:'Reabertura'
};
// tipos que qualquer participante pode registrar (não mudam decisão nem execução)
export const OC_TIPOS_LIVRES = ['comentario','pedido_informacao','resposta','evidencia','encaminhamento','prazo','acompanhamento'];
const ABERTOS = ['aberta','em_analise','aguardando_informacao'];
const TRANSICOES_MANUAIS = {
  aberta:['em_analise','aguardando_informacao'], em_analise:['aberta','aguardando_informacao'], aguardando_informacao:['em_analise','aberta']
};

export const ocCodigo = (n)=>'OF-'+String(Number(n)||0).padStart(6,'0');
export const ocNumeroDeTexto = (t)=>{ const m = String(t||'').trim().match(/^(?:OF[-\s]?)?0*(\d{1,9})$/i); return m ? Number(m[1]) : null; };
const txt = (v)=>String(v==null?'':v).trim();
const erro = (e)=>({ ok:false, erro:e });
const autorDe = (u)=>({ nome:txt(u&&u.nome)||txt(u&&u.email)||'(sem identificação)', email:txt(u&&u.email).toLowerCase() });
function patchBase(doc, now, andId){ return { versao:(doc.versao||0)+1, atualizadoEm:now, ultimoSeq:(doc.ultimoSeq||0)+1, ultimoAndamentoId:andId }; }
function andamento(doc, id, tipo, textoLivre, user, now, sistema, meta){
  return { id, seq:(doc.ultimoSeq||0)+1, tipo, texto:txt(textoLivre), autor:autorDe(user), em:now, sistema:sistema||'', meta:meta||{} };
}
export function ocEhAberta(doc){ return ABERTOS.includes(doc.estado); }
export function ocGrupoEstado(doc){
  if(doc.estado==='aguardando_informacao') return 'aguardando';
  if(doc.estado==='aberta'||doc.estado==='em_analise') return 'abertas';
  if(doc.estado==='decisao_tomada'||doc.estado==='em_execucao') return 'decididas';
  if(doc.estado==='resolvida') return 'resolvidas';
  return 'encerradas';
}
// ---- criação ---------------------------------------------------------------------------------------
export function ocValidarNova(inp){
  if(!txt(inp.processoId)) return 'Escolha o processo ao qual a ocorrência ficará vinculada.';
  if(!txt(inp.titulo)) return 'Informe o título da ocorrência.';
  if(txt(inp.titulo).length>160) return 'O título pode ter no máximo 160 caracteres.';
  if(!txt(inp.descricao)) return 'Descreva a ocorrência.';
  if(!OC_PRIORIDADES.includes(inp.prioridade)) return 'Escolha a prioridade.';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(txt(inp.dataOcorrencia))) return 'Informe a data da ocorrência.';
  if(!txt(inp.requestId)) return 'Identificador da operação ausente (recarregue a tela).';
  return null;
}
export function ocMontarNova(inp, numero, user, now, origem){
  const e = ocValidarNova(inp); if(e) return erro(e);
  const v = inp.vinculos||{};
  const doc = {
    numero, codigo:ocCodigo(numero), titulo:txt(inp.titulo), descricao:txt(inp.descricao), tipo:txt(inp.tipo)||'Outro', prioridade:inp.prioridade,
    dataOcorrencia:inp.dataOcorrencia,
    processoId:txt(inp.processoId), processoNumero:txt(inp.processoNumero), processoTitulo:txt(inp.processoTitulo),
    estado:'aberta',
    responsavel:{ nome:txt(inp.responsavel&&inp.responsavel.nome)||autorDe(user).nome, email:txt(inp.responsavel&&inp.responsavel.email).toLowerCase() },
    vinculos:{ lancamentoId:txt(v.lancamentoId)||null, lancamentoDescricao:txt(v.lancamentoDescricao), lancamentoValor:(v.lancamentoValor==null||v.lancamentoValor==='')?null:Number(v.lancamentoValor), lancamentoData:txt(v.lancamentoData)||null,
      fornecedor:txt(v.fornecedor), cliente:txt(v.cliente), documento:txt(v.documento) },
    observacoes:txt(inp.observacoes),
    evidencias:(inp.evidencias||[]).filter(x=>txt(x.url)).map(x=>({ nome:txt(x.nome)||'Evidência', url:txt(x.url) })),
    decisaoAtual:null, execucao:null,
    origem:{ sistema:'livro-caixa', url:txt(origem&&origem.url), criadoPor:autorDe(user) },
    criadoEm:now, atualizadoEm:now, versao:1, ultimoSeq:1, ultimoAndamentoId:'ab_'+inp.requestId
  };
  const ab = { id:'ab_'+inp.requestId, seq:1, tipo:'abertura', texto:'Ocorrência registrada: '+doc.titulo, autor:autorDe(user), em:now, sistema:'livro-caixa', meta:{ numero, codigo:doc.codigo } };
  return { ok:true, doc, andamento:ab };
}
// ---- andamentos livres -----------------------------------------------------------------------------
export function ocRegistrarAndamento(doc, inp, user, now, sistema){
  if(!OC_TIPOS_LIVRES.includes(inp.tipo)) return erro('Tipo de andamento inválido.');
  if(!txt(inp.texto)) return erro('Escreva o conteúdo do andamento.');
  if(!txt(inp.andId)) return erro('Identificador da operação ausente.');
  if(doc.estado==='encerrada') return erro('Ocorrência encerrada: reabra antes de registrar novos andamentos.');
  const and = andamento(doc, inp.andId, inp.tipo, inp.texto, user, now, sistema, inp.url?{ url:txt(inp.url) }:{});
  const patch = patchBase(doc, now, inp.andId);
  if(inp.tipo==='pedido_informacao' && (doc.estado==='aberta'||doc.estado==='em_analise')) patch.estado = 'aguardando_informacao';
  if(inp.tipo==='resposta' && doc.estado==='aguardando_informacao') patch.estado = 'em_analise';
  if(inp.tipo==='evidencia' && txt(inp.url)) patch.evidencias = [...(doc.evidencias||[]), { nome:txt(inp.texto).slice(0,80), url:txt(inp.url) }];
  return { ok:true, docPatch:patch, andamento:and };
}
export function ocMudarResponsavel(doc, inp, user, now, sistema){
  if(!txt(inp.nome)) return erro('Informe o novo responsável.');
  if(doc.estado==='encerrada') return erro('Ocorrência encerrada.');
  const novo = { nome:txt(inp.nome), email:txt(inp.email).toLowerCase() };
  const and = andamento(doc, inp.andId, 'mudanca_responsavel', `Responsável: ${doc.responsavel&&doc.responsavel.nome||'—'} → ${novo.nome}${txt(inp.motivo)?'. Motivo: '+txt(inp.motivo):''}`, user, now, sistema, { de:doc.responsavel||null, para:novo });
  return { ok:true, docPatch:{ ...patchBase(doc, now, inp.andId), responsavel:novo }, andamento:and };
}
export function ocMudarEstado(doc, inp, user, now, sistema){
  const de = doc.estado, para = inp.estado;
  if(!(TRANSICOES_MANUAIS[de]||[]).includes(para)) return erro(`Não é possível ir de "${OC_ESTADOS[de]}" para "${OC_ESTADOS[para]||para}" por aqui. Use decisão, execução, encerramento ou reabertura.`);
  const and = andamento(doc, inp.andId, 'mudanca_estado', `Estado: ${OC_ESTADOS[de]} → ${OC_ESTADOS[para]}${txt(inp.motivo)?'. '+txt(inp.motivo):''}`, user, now, sistema, { de, para });
  return { ok:true, docPatch:{ ...patchBase(doc, now, inp.andId), estado:para }, andamento:and };
}
// ---- decisão (≠ execução) --------------------------------------------------------------------------
function validarDecisao(inp){
  if(!txt(inp.decisao)) return 'Descreva a decisão tomada.';
  if(!txt(inp.fundamentacao)) return 'Informe a fundamentação (motivo) da decisão.';
  if(!OC_TIPOS_ACAO[inp.tipoAcao]) return 'Escolha o tipo de ação decorrente da decisão.';
  return null;
}
function decisaoObj(inp, user, now, andId, sistema){
  return { andamentoId:andId, decisao:txt(inp.decisao), fundamentacao:txt(inp.fundamentacao), proximaAcao:txt(inp.proximaAcao), tipoAcao:inp.tipoAcao,
    responsavel:autorDe(user), em:now, sistema:sistema||'', status:'vigente' };
}
export function ocDecidir(doc, inp, user, now, sistema){
  const e = validarDecisao(inp); if(e) return erro(e);
  if(doc.decisaoAtual && doc.decisaoAtual.status==='vigente') return erro('Já existe uma decisão vigente. Use "Alterar decisão" (exige motivo) para preservar a anterior.');
  if(!ABERTOS.includes(doc.estado)) return erro(`Não é possível decidir uma ocorrência "${OC_ESTADOS[doc.estado]}".`);
  const d = decisaoObj(inp, user, now, inp.andId, sistema);
  const and = andamento(doc, inp.andId, 'decisao', `${d.decisao}\nFundamentação: ${d.fundamentacao}${d.proximaAcao?'\nPróxima ação: '+d.proximaAcao:''}`, user, now, sistema, { tipoAcao:d.tipoAcao, decisao:d });
  return { ok:true, docPatch:{ ...patchBase(doc, now, inp.andId), estado:'decisao_tomada', decisaoAtual:d, execucao:{ status: d.tipoAcao==='manter'?'nao_necessaria':'pendente', por:null, em:null, observacao:'' } }, andamento:and };
}
export function ocAlterarDecisao(doc, inp, user, now, sistema){
  const e = validarDecisao(inp); if(e) return erro(e);
  if(!txt(inp.motivo)) return erro('Informe o motivo da alteração da decisão.');
  if(!doc.decisaoAtual || doc.decisaoAtual.status!=='vigente') return erro('Não há decisão vigente para alterar.');
  if(!['decisao_tomada','em_execucao'].includes(doc.estado)) return erro(`Não é possível alterar a decisão de uma ocorrência "${OC_ESTADOS[doc.estado]}". Reabra primeiro.`);
  const d = { ...decisaoObj(inp, user, now, inp.andId, sistema), substitui:doc.decisaoAtual.andamentoId, motivoAlteracao:txt(inp.motivo) };
  const and = andamento(doc, inp.andId, 'decisao_alterada', `Nova decisão: ${d.decisao}\nFundamentação: ${d.fundamentacao}\nMotivo da alteração: ${d.motivoAlteracao}\n(Decisão anterior preservada no histórico: "${doc.decisaoAtual.decisao}")`, user, now, sistema, { tipoAcao:d.tipoAcao, decisao:d, anterior:doc.decisaoAtual });
  return { ok:true, docPatch:{ ...patchBase(doc, now, inp.andId), estado:'decisao_tomada', decisaoAtual:d, execucao:{ status: d.tipoAcao==='manter'?'nao_necessaria':'pendente', por:null, em:null, observacao:'Decisão alterada; execução anterior desconsiderada.' } }, andamento:and };
}
export function ocAnularDecisao(doc, inp, user, now, sistema){
  if(!txt(inp.motivo)) return erro('Informe o motivo da anulação.');
  if(!doc.decisaoAtual || doc.decisaoAtual.status!=='vigente') return erro('Não há decisão vigente para anular.');
  if(!['decisao_tomada','em_execucao'].includes(doc.estado)) return erro(`Não é possível anular a decisão de uma ocorrência "${OC_ESTADOS[doc.estado]}". Reabra primeiro.`);
  const and = andamento(doc, inp.andId, 'decisao_anulada', `Decisão anulada: "${doc.decisaoAtual.decisao}". Motivo: ${txt(inp.motivo)}`, user, now, sistema, { anterior:doc.decisaoAtual });
  return { ok:true, docPatch:{ ...patchBase(doc, now, inp.andId), estado:'em_analise', decisaoAtual:null, execucao:null }, andamento:and };
}
// ---- execução (ação efetivamente realizada) --------------------------------------------------------
export function ocIniciarExecucao(doc, inp, user, now, sistema){
  if(doc.estado!=='decisao_tomada') return erro('A execução só pode ser iniciada depois de uma decisão tomada.');
  if(!doc.decisaoAtual || doc.decisaoAtual.status!=='vigente') return erro('Não há decisão vigente.');
  const and = andamento(doc, inp.andId, 'execucao_iniciada', txt(inp.observacao)||'Execução da decisão iniciada.', user, now, sistema, { tipoAcao:doc.decisaoAtual.tipoAcao });
  return { ok:true, docPatch:{ ...patchBase(doc, now, inp.andId), estado:'em_execucao', execucao:{ status:'em_andamento', por:autorDe(user), em:now, observacao:txt(inp.observacao) } }, andamento:and };
}
export function ocConcluirExecucao(doc, inp, user, now, sistema){
  if(!['decisao_tomada','em_execucao'].includes(doc.estado)) return erro('Só se conclui a execução de uma ocorrência com decisão tomada.');
  if(!doc.decisaoAtual || doc.decisaoAtual.status!=='vigente') return erro('Não há decisão vigente.');
  const exigeRef = doc.decisaoAtual.tipoAcao!=='manter';
  if(exigeRef && !txt(inp.observacao)) return erro('Descreva o que foi efetivamente executado (ex.: "lançamento corrigido em dd/mm por fulano").');
  const and = andamento(doc, inp.andId, 'execucao_concluida', txt(inp.observacao)||'Decisão sem ação financeira: encerrada sem execução.', user, now, sistema, { tipoAcao:doc.decisaoAtual.tipoAcao });
  return { ok:true, docPatch:{ ...patchBase(doc, now, inp.andId), estado:'resolvida', execucao:{ status: exigeRef?'executada':'nao_necessaria', por:autorDe(user), em:now, observacao:txt(inp.observacao) } }, andamento:and };
}
export function ocEncerrar(doc, inp, user, now, sistema){
  if(!txt(inp.motivo)) return erro('Informe o motivo do encerramento.');
  if(doc.estado==='encerrada') return erro('Ocorrência já encerrada.');
  if(['decisao_tomada','em_execucao'].includes(doc.estado)) return erro('Há decisão sem execução concluída. Conclua a execução ou anule a decisão antes de encerrar.');
  const and = andamento(doc, inp.andId, 'encerramento', `Ocorrência encerrada. Motivo: ${txt(inp.motivo)}`, user, now, sistema, {});
  return { ok:true, docPatch:{ ...patchBase(doc, now, inp.andId), estado:'encerrada' }, andamento:and };
}
export function ocReabrir(doc, inp, user, now, sistema){
  if(!txt(inp.motivo)) return erro('Informe o motivo da reabertura.');
  if(!['resolvida','encerrada'].includes(doc.estado)) return erro('Só ocorrências resolvidas ou encerradas podem ser reabertas.');
  const and = andamento(doc, inp.andId, 'reabertura', `Ocorrência reaberta. Motivo: ${txt(inp.motivo)}`, user, now, sistema, { de:doc.estado });
  return { ok:true, docPatch:{ ...patchBase(doc, now, inp.andId), estado:'em_analise', decisaoAtual:doc.estado==='resolvida'&&doc.decisaoAtual?{ ...doc.decisaoAtual, status:'encerrada_por_reabertura' }:doc.decisaoAtual, execucao:null }, andamento:and };
}
// ações do Livro de Processos/Caixa → função (usado pelas duas pontas)
export const OC_ACOES = { andamento:ocRegistrarAndamento, responsavel:ocMudarResponsavel, estado:ocMudarEstado, decidir:ocDecidir, alterar_decisao:ocAlterarDecisao, anular_decisao:ocAnularDecisao, iniciar_execucao:ocIniciarExecucao, concluir_execucao:ocConcluirExecucao, encerrar:ocEncerrar, reabrir:ocReabrir };
// Quem pode o quê — ver também as regras de segurança do Firestore (rascunho). "livre" = qualquer usuário autenticado
export const OC_PERMISSAO_ACAO = { andamento:'editar', responsavel:'editar', estado:'editar', decidir:'decidir_ocorrencia', alterar_decisao:'decidir_ocorrencia', anular_decisao:'decidir_ocorrencia', iniciar_execucao:'executar_ocorrencia', concluir_execucao:'executar_ocorrencia', encerrar:'decidir_ocorrencia', reabrir:'decidir_ocorrencia' };
