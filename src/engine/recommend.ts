import type { Category, EquipKey, Experience, Goal, Health, HealthKey, Injury, InjuryZone, Rec, Sex, TestDef } from '../types'
import { TESTS } from '../data/tests'
import { CATEGORY_ORDER, EQUIP, GOALS_SHORT, HEALTH_Q, clamp } from '../lib/utils'

export interface EngineInput {
  idade: number
  sexo: Sex
  experiencia: Experience
  objetivo: Goal
  secundarios: Goal[]
  saude: Health
  lesoes: Injury[]
  equipamento: Record<EquipKey, boolean>
  tempo: number
}

export type SafetyLevel = 'apto' | 'condicionado' | 'clarificar' | 'encaminhar'

export interface EngineOutput {
  perfil: string[]
  seguranca: { nivel: SafetyLevel; alertas: string[]; emFalta: HealthKey[] }
  elegiveis: number
  recs: Rec[]
  recomendados: string[]
}

const W: Record<Goal, Record<Category, number>> = {
  performance: { potencia: 90, agilidade: 82, cardio: 85, funcional: 82, forca: 72, mobilidade: 62, equilibrio: 35, composicao: 60 },
  hipertrofia: { forca: 85, composicao: 90, mobilidade: 66, potencia: 50, cardio: 52, funcional: 50, agilidade: 25, equilibrio: 30 },
  saude: { equilibrio: 82, cardio: 80, forca: 80, composicao: 78, mobilidade: 70, funcional: 66, potencia: 35, agilidade: 25 },
  'perda-gordura': { composicao: 95, cardio: 85, forca: 70, mobilidade: 58, funcional: 55, equilibrio: 40, potencia: 30, agilidade: 30 },
  cardio: { cardio: 95, composicao: 72, forca: 60, funcional: 58, mobilidade: 52, potencia: 40, agilidade: 40, equilibrio: 35 },
  'equilibrio-mobilidade': { equilibrio: 95, mobilidade: 95, forca: 72, funcional: 58, composicao: 58, cardio: 55, potencia: 30, agilidade: 30 },
  forca: { forca: 95, potencia: 75, composicao: 70, mobilidade: 62, funcional: 72, cardio: 45, agilidade: 35, equilibrio: 30 },
}

const CARDIO_KEYS: HealthKey[] = ['dorPeito', 'tonturas', 'cardiaca', 'htaNaoControlada']
const injured = (l: Injury[], z: InjuryZone[], estado?: 'ativa' | 'historico') => l.filter((i) => z.includes(i.zona) && (!estado || i.estado === estado))

interface Fit { delta: number; reasons: string[]; cond: string[]; ask: HealthKey[]; block?: string; low?: string }

function specific(t: TestDef, x: EngineInput): Fit {
  const f: Fit = { delta: 0, reasons: [], cond: [], ask: [] }
  const sed = x.experiencia === 'sedentario'
  const beg = sed || x.experiencia === 'iniciante'
  const adv = x.experiencia === 'avancado'
  const s = x.saude
  const ativa = (z: InjuryZone[]) => injured(x.lesoes, z, 'ativa')
  const hist = (z: InjuryZone[]) => injured(x.lesoes, z, 'historico')

  switch (t.id) {
    case 'sts30':
      if (x.idade >= 60 || beg) { f.delta += 20; f.reasons.push('Referência para força funcional dos membros inferiores em adultos mais velhos e iniciantes.') }
      if (adv) f.low = 'Efeito teto: em praticantes avançados o teste discrimina pouco.'
      if (ativa(['joelho', 'anca']).length) f.cond.push('Confirmar dor ≤ 3/10 no gesto de levantar.')
      else if (hist(['joelho']).length) f.cond.push('Historial de joelho: observar dor durante a familiarização.')
      break
    case 'handgrip':
      if (x.idade >= 50 || x.objetivo === 'saude') { f.delta += 18; f.reasons.push('Indicador global de força com forte associação a saúde e autonomia.') }
      if (x.objetivo === 'performance' || x.objetivo === 'hipertrofia') f.delta -= 10
      if (ativa(['punho']).length) f.block = 'Lesão ativa do punho.'
      if (s.htaNaoControlada === 'sim') f.cond.push('Esforço isométrico: confirmar pressão arterial controlada.')
      break
    case 'pushup':
      if (x.objetivo === 'hipertrofia' || x.objetivo === 'performance') { f.delta += 10; f.reasons.push('Resistência de empurrar relevante para o objetivo.') }
      if (ativa(['ombro']).length) f.block = 'Lesão ativa do ombro.'
      else if (hist(['ombro']).length) f.cond.push('Historial de ombro: confirmar ausência de dor em carga.')
      if (sed && x.idade >= 55) { f.delta -= 25; f.reasons.push('Pouco relevante para o objetivo funcional; o handgrip cobre a força de membros superiores.') }
      else if (beg) f.cond.push('Usar variante com joelhos apoiados.')
      break
    case 'plank':
      if (ativa(['lombar']).length) f.cond.push('Lombalgia ativa: confirmar tolerância à posição.')
      if (s.htaNaoControlada === 'sim') f.block = 'Esforço isométrico prolongado com HTA não controlada.'
      if (x.idade >= 60 && sed) f.delta -= 15
      break
    case 'ktw':
      if (x.lesoes.some((i) => i.zona === 'tornozelo' || i.zona === 'joelho')) { f.delta += 18; f.reasons.push('Historial de tornozelo/joelho: a dorsiflexão condiciona agachamento e aterragens.') }
      if (x.objetivo === 'performance') { f.delta += 10; f.reasons.push('Dorsiflexão relevante para corrida, saltos e mudanças de direção.') }
      break
    case 'sitreach':
      if (ativa(['lombar']).length) f.cond.push('Evitar flexão máxima com dor lombar.')
      if (s.osteo === 'sim') f.block = 'Osteoporose/osteopenia: flexão lombar forçada desaconselhada.'
      break
    case 'ohs':
      if (x.objetivo === 'hipertrofia' || x.objetivo === 'performance' || x.objetivo === 'forca') { f.delta += 15; f.reasons.push('Rastreio do padrão de agachamento antes de progressões com carga.') }
      if (ativa(['ombro']).length) f.cond.push('Ombro: executar com mãos na anca.')
      if (x.idade >= 60 && sed) { f.delta -= 12 }
      break
    case 'sls':
      if (x.idade >= 55 || s.quedas === 'sim' || x.objetivo === 'equilibrio-mobilidade') { f.delta += 22; f.reasons.push('Equilíbrio estático relevante para a idade, o historial de quedas ou o objetivo.') }
      if (adv && x.objetivo === 'performance') f.low = 'Efeito teto em atletas com olhos abertos.'
      if (s.tonturas === null || s.tonturas === undefined) f.ask.push('tonturas')
      break
    case 'tug':
      if ((x.idade >= 60 && beg) || s.quedas === 'sim') { f.delta += 30; f.reasons.push('Mobilidade funcional e risco de queda são prioritários neste perfil.') }
      else if (x.experiencia !== 'sedentario') f.low = 'Discrimina pouco em adultos ativos sem historial de quedas.'
      break
    case '6mwt':
      if (sed || x.idade >= 60 || x.objetivo === 'saude') { f.delta += 24; f.reasons.push('Avalia a capacidade aeróbia funcional sem depender da FC — adequado com medicação cronotrópica.') }
      if (adv) f.low = 'Intensidade demasiado baixa para discriminar a capacidade de um atleta.'
      break
    case 'ymca':
    case 'treadmill':
      if (s.betabloq === 'sim') f.block = 'Estimativa baseada na FC: inválida com medicação que altera a frequência cardíaca.'
      else if (s.betabloq == null) f.ask.push('betabloq')
      if (x.experiencia === 'iniciante' || x.experiencia === 'intermedio' || (sed && x.idade < 60)) { f.delta += 12; f.reasons.push('Protocolo submáximo adequado ao nível de treino.') }
      if (adv) f.low = 'Teto submáximo: num atleta, um protocolo de remo ou SkiErg é mais informativo.'
      if (t.id === 'treadmill' && x.idade >= 60) f.cond.push('Equação validada até 59 anos: interpretar com cautela.')
      if (t.id === 'treadmill' && x.lesoes.some((i) => i.zona === 'joelho')) f.cond.push('Joelho: confirmar tolerância à marcha com 5% de inclinação.')
      if (t.id === 'ymca') f.delta -= 4
      break
    case 'row':
    case 'skierg':
      if (beg) f.low = 'Esforço máximo sem base de treino: preferir protocolo submáximo.'
      if (x.objetivo === 'performance') { f.delta += 18; f.reasons.push('Ergómetro específico de provas híbridas.') }
      if (x.objetivo === 'cardio' && !beg) { f.delta += 8; f.reasons.push('Esforço máximo informativo para quem já tem base de treino.') }
      if (t.id === 'row') { if (ativa(['lombar']).length) f.block = 'Lombalgia ativa.'; else if (hist(['lombar']).length) f.cond.push('Historial lombar: confirmar técnica e ausência de dor.') }
      if (t.id === 'skierg') { if (ativa(['ombro']).length) f.block = 'Lesão ativa do ombro.'; else if (hist(['ombro']).length) f.cond.push('Historial de ombro: confirmar ausência de dor no gesto.') }
      if (x.experiencia === 'intermedio' && x.objetivo !== 'performance') f.cond.push('Confirmar experiência técnica no ergómetro.')
      break
    case 'cmj':
    case 'sj':
      if (ativa(['joelho', 'tornozelo']).length) f.block = 'Lesão ativa do joelho ou tornozelo: impacto contraindicado.'
      if (s.osteo === 'sim') f.cond.push('Impacto com osteopenia/osteoporose: confirmar autorização clínica.')
      if (sed) f.low = 'Pouca base para impacto e baixa relevância para o objetivo atual.'
      if (x.objetivo === 'performance') { f.delta += 10; f.reasons.push('Potência reativa é determinante no objetivo de performance.') }
      if (hist(['tornozelo', 'joelho']).length && !f.block) f.cond.push('Historial de lesão: confirmar aterragem sem dor no aquecimento.')
      if (t.id === 'sj') { f.delta -= 12; f.reasons.push('Complementa o CMJ quando se pretende calcular o índice de elasticidade.') }
      break
    case 'mbt':
      if (x.idade >= 55 || sed || s.osteo === 'sim') { f.delta += 28; f.reasons.push('Avalia potência sem impacto — alternativa segura aos saltos.') }
      if (ativa(['ombro']).length) f.block = 'Lesão ativa do ombro.'
      break
    case 'ttest':
    case 'illinois':
    case 'shuttle':
      if (ativa(['joelho', 'tornozelo']).length) f.block = 'Lesão ativa do joelho ou tornozelo.'
      else if (hist(['joelho', 'tornozelo']).length) f.cond.push('Historial de lesão: aquecimento específico com mudanças de direção.')
      if (beg) f.low = 'Exige base de condição física e preparação para travagens.'
      if (x.objetivo === 'performance') { f.delta += 8; f.reasons.push('Mudanças de direção relevantes para a performance.') }
      if (t.id === 'illinois') f.delta -= 8
      if (t.id === 'shuttle') f.delta -= 4
      break
    case 'farmer':
      if (ativa(['lombar']).length) f.cond.push('Lombar: carga reduzida e postura controlada.')
      if (ativa(['punho', 'ombro']).length) f.block = 'Lesão ativa do punho ou ombro.'
      if (x.idade >= 55 || x.objetivo === 'saude') { f.delta += 10; f.reasons.push('Transporte de carga representa tarefas do dia a dia.') }
      if (x.objetivo === 'performance') { f.delta += 8; f.reasons.push('Estação presente em provas híbridas.') }
      break
    case 'sled':
      if (ativa(['lombar']).length) f.block = 'Lombalgia ativa.'
      if (beg) f.low = 'Esforço de alta intensidade sem base de treino de força.'
      if (x.objetivo === 'performance') { f.delta += 16; f.reasons.push('Estação específica de provas híbridas.') }
      break
    case 'carry':
      if (x.idade >= 55 || x.objetivo === 'saude' || x.objetivo === 'equilibrio-mobilidade') { f.delta += 22; f.reasons.push('Simula tarefas reais: transporte, mudança de direção e degrau.') }
      else f.delta -= 20
      if (s.quedas === 'sim') f.cond.push('Quedas recentes: supervisão próxima e apoio junto ao degrau.')
      if (s.quedas == null) f.ask.push('quedas')
      break
    case 'peso':
    case 'imc':
      f.delta += 30; f.reasons.push('Medição base de qualquer avaliação.')
      break
    case 'perimetros':
      if (x.objetivo === 'perda-gordura' || x.objetivo === 'hipertrofia') { f.delta += 20; f.reasons.push('Perímetros acompanham alterações que o peso não mostra.') }
      else f.delta += 8
      break
    case 'bia':
      if (s.implante === 'sim') f.block = 'Dispositivo eletrónico implantado: bioimpedância contraindicada.'
      else if (s.implante == null) f.ask.push('implante')
      if (s.gravidez === 'sim') f.block = 'Gravidez: bioimpedância não recomendada.'
      if (x.objetivo === 'perda-gordura' || x.objetivo === 'hipertrofia') { f.delta += 15; f.reasons.push('Diferencia massa gorda de massa muscular, essencial para o objetivo.') }
      break
  }
  return f
}

export function runEngine(x: EngineInput): EngineOutput {
  const s = x.saude
  // Fase 1 — perfil
  const perfil: string[] = []
  perfil.push(`${x.idade} anos · ${x.sexo === 'M' ? 'masculino' : 'feminino'}`)
  perfil.push(`Objetivo: ${GOALS_SHORT[x.objetivo]}${x.secundarios.length ? ' + ' + x.secundarios.map((g) => GOALS_SHORT[g]).join(', ') : ''}`)
  if (x.lesoes.length) perfil.push(`Lesões: ${x.lesoes.map((l) => `${l.zona} (${l.estado === 'ativa' ? 'ativa' : 'historial'})`).join(', ')}`)

  // Fase 2 — segurança
  const alertas: string[] = []
  const emFalta = CARDIO_KEYS.filter((k) => s[k] == null)
  const redFlag = CARDIO_KEYS.filter((k) => k !== 'htaNaoControlada' && s[k] === 'sim')
  if (redFlag.length) alertas.push(`${redFlag.map((k) => HEALTH_Q[k].short).join(', ')}: encaminhar para avaliação médica antes de testes de esforço.`)
  if (s.htaNaoControlada === 'sim') alertas.push('HTA não controlada: evitar esforços vigorosos e isométricos prolongados.')
  if (s.betabloq === 'sim') alertas.push('Medicação cronotrópica: protocolos baseados na FC são inválidos.')
  if (s.osteo === 'sim') alertas.push('Osteopenia/osteoporose: evitar impacto e flexão lombar forçada.')
  if (s.cirurgia === 'sim') alertas.push('Cirurgia recente: evitar esforços de alta intensidade.')
  if (s.gravidez === 'sim') alertas.push('Gravidez: excluir esforço máximo e bioimpedância.')
  if (s.dorAtual === 'sim') alertas.push('Dor atual ≥ 4/10: adiar testes de alta intensidade na zona afetada.')
  x.lesoes.filter((l) => l.estado === 'ativa').forEach((l) => alertas.push(`Lesão ativa — ${l.zona}: testes com carga nessa zona são condicionados ou bloqueados.`))
  const nivel: SafetyLevel = redFlag.length ? 'encaminhar' : emFalta.length ? 'clarificar' : alertas.length ? 'condicionado' : 'apto'

  // Fases 3 e 4 — elegibilidade e recomendação
  const recs: Rec[] = TESTS.map((t) => {
    const f = specific(t, x)
    let base = W[x.objetivo][t.categoria]
    if (x.secundarios.some((g) => W[g][t.categoria] >= 80)) base += 8
    const score = clamp(Math.round(base * 0.85 + f.delta * 0.8), 0, 99)
    const criterios: Rec['criterios'] = []
    const missingEq = t.equipamento.filter((e) => !x.equipamento[e])
    criterios.push({ label: missingEq.length ? `Equipamento em falta: ${missingEq.map((e) => EQUIP[e].label).join(', ')}` : 'Equipamento disponível', ok: !missingEq.length })

    let block = f.block
    let bloqueioTipo: Rec['bloqueioTipo'] = block ? 'seguranca' : undefined
    const ask = [...f.ask]
    const cond = [...f.cond]
    const intense = t.intensidade !== 'baixa'
    if (intense) {
      if (redFlag.length) { block = 'Sinal de alerta cardiovascular: requer autorização médica.'; bloqueioTipo = 'seguranca' }
      CARDIO_KEYS.forEach((k) => { if (s[k] == null && !ask.includes(k)) ask.push(k) })
      criterios.push({ label: 'Rastreio cardiovascular sem alertas', ok: redFlag.length ? false : emFalta.length ? null : true })
    }
    if ((t.intensidade === 'alta' || t.intensidade === 'maxima') && !block) {
      if (s.htaNaoControlada === 'sim') { block = 'HTA não controlada: esforço vigoroso contraindicado.'; bloqueioTipo = 'seguranca' }
      if (s.cirurgia === 'sim') { block = 'Cirurgia recente: alta intensidade contraindicada.'; bloqueioTipo = 'seguranca' }
      if (s.gravidez === 'sim') { block = 'Gravidez: esforço máximo excluído.'; bloqueioTipo = 'seguranca' }
      if (s.dorAtual === 'sim') cond.push('Dor atual ≥ 4/10: confirmar que a zona afetada não é solicitada.')
      if (s.cirurgia == null) ask.push('cirurgia')
    }
    if (missingEq.length) { block = `Equipamento indisponível: ${missingEq.map((e) => EQUIP[e].label).join(', ')}.`; bloqueioTipo = 'equipamento' }
    if (t.exclusao.length && !missingEq.length) criterios.push({ label: 'Sem critérios de exclusão identificados', ok: block ? false : cond.length || ask.length ? null : true })
    criterios.push({ label: `Relevância para ${GOALS_SHORT[x.objetivo].toLowerCase()}`, ok: score >= 52 })

    const razoes = [...f.reasons]
    if (!razoes.length && score >= 52) razoes.push(`Categoria com peso elevado para o objetivo de ${GOALS_SHORT[x.objetivo].toLowerCase()}.`)

    let status: Rec['status']
    let motivo: string | undefined
    if (block) { status = 'BLOQUEADO'; motivo = block }
    else if (f.low) { status = 'NAO_PRIORITARIO'; motivo = f.low }
    else if (score < 52) { status = 'NAO_PRIORITARIO'; motivo = `Acrescenta pouco valor ao objetivo de ${GOALS_SHORT[x.objetivo].toLowerCase()}.` }
    else if (cond.length || ask.length) status = 'CONDICIONAL'
    else status = 'RECOMENDADO'

    return { test: t, status, score: f.low ? Math.min(score, 45) : score, razoes, criterios, condicoes: cond, esclarecer: [...new Set(ask)], motivo, bloqueioTipo }
  })

  // redundância e orçamento de tempo
  const perCat: Record<string, number> = {}
  let used = 0
  let maximal = 0
  const rec = recs.filter((r) => r.status === 'RECOMENDADO').sort((a, b) => b.score - a.score)
  for (const r of rec) {
    const cap = r.test.categoria === 'composicao' ? 4 : 2
    const n = perCat[r.test.categoria] ?? 0
    if (n >= cap) { r.status = 'NAO_PRIORITARIO'; r.motivo = 'Redundante: a categoria já está coberta por testes com maior relevância.'; continue }
    if (r.test.intensidade === 'maxima' && maximal >= 1) { r.status = 'NAO_PRIORITARIO'; r.motivo = 'Segundo esforço máximo na mesma sessão: agendar noutro dia ou substituir.'; continue }
    if (used + r.test.duracao > x.tempo) { r.status = 'NAO_PRIORITARIO'; r.motivo = `Excede o tempo disponível (${x.tempo} min). Pode ser adicionado manualmente.`; continue }
    perCat[r.test.categoria] = n + 1
    used += r.test.duracao
    if (r.test.intensidade === 'maxima') maximal++
  }

  const order: Record<string, number> = { RECOMENDADO: 0, CONDICIONAL: 1, NAO_PRIORITARIO: 2, BLOQUEADO: 3 }
  recs.sort((a, b) => order[a.status] - order[b.status] || b.score - a.score)
  const recomendados = recs.filter((r) => r.status === 'RECOMENDADO').map((r) => r.test.id)
  const elegiveis = recs.filter((r) => r.status !== 'BLOQUEADO').length

  return { perfil, seguranca: { nivel, alertas, emFalta }, elegiveis, recs, recomendados }
}

export function orderBattery(ids: string[]) {
  const byId = Object.fromEntries(TESTS.map((t) => [t.id, t]))
  return [...ids].sort((a, b) => CATEGORY_ORDER.indexOf(byId[a].categoria) - CATEGORY_ORDER.indexOf(byId[b].categoria))
}

export interface Issue { tipo: 'erro' | 'aviso' | 'info'; texto: string }

export function checkBattery(ids: string[], out: EngineOutput, tempo: number): Issue[] {
  const issues: Issue[] = []
  const recMap = Object.fromEntries(out.recs.map((r) => [r.test.id, r]))
  ids.forEach((id) => {
    const r = recMap[id]
    if (!r) return
    if (r.status === 'BLOQUEADO') issues.push({ tipo: 'erro', texto: `${r.test.nome}: ${r.motivo}` })
    if (r.status === 'CONDICIONAL') issues.push({ tipo: 'aviso', texto: `${r.test.nome}: confirmar ${r.esclarecer.length ? 'dados em falta' : r.condicoes[0]?.toLowerCase()}` })
  })
  if (ids.includes('cmj') && ids.includes('sj')) issues.push({ tipo: 'info', texto: 'CMJ + Squat Jump: útil apenas se pretendes o índice de elasticidade.' })
  const agil = ids.filter((i) => ['ttest', 'illinois', 'shuttle'].includes(i))
  if (agil.length > 1) issues.push({ tipo: 'info', texto: `${agil.length} testes de agilidade na mesma sessão: risco de fadiga a contaminar resultados.` })
  const max = ids.filter((i) => recMap[i]?.test.intensidade === 'maxima')
  if (max.length > 1) issues.push({ tipo: 'aviso', texto: 'Dois esforços máximos na mesma sessão: considerar separar em dias distintos.' })
  const dur = ids.reduce((a, i) => a + (recMap[i]?.test.duracao ?? 0), 0)
  if (dur > tempo) issues.push({ tipo: 'aviso', texto: `Duração estimada (${dur} min) excede o tempo disponível (${tempo} min).` })
  if (ids.length && !ids.some((i) => recMap[i]?.test.categoria === 'composicao')) issues.push({ tipo: 'info', texto: 'Sem indicadores de composição corporal na bateria.' })
  if (!issues.length && ids.length) issues.push({ tipo: 'info', texto: 'Sem incompatibilidades detetadas. Ordem de execução ajustada automaticamente.' })
  return issues
}
