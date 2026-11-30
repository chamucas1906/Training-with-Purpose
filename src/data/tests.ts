import type { CalcOut, EvalCtx, TestDef, TestResults } from '../types'
import { fmtNum, num, secToMMSS } from '../lib/utils'

const best = (r: TestResults, keys: string[]) => {
  const v = keys.map((k) => num(r[k])).filter((x): x is number => x != null)
  return v.length ? Math.max(...v) : null
}
const minOf = (r: TestResults, keys: string[]) => {
  const v = keys.map((k) => num(r[k])).filter((x): x is number => x != null)
  return v.length ? Math.min(...v) : null
}
const asym = (a: number | null, b: number | null) => (a && b ? (Math.abs(a - b) / Math.max(a, b)) * 100 : null)
const vo2Ref = (c: EvalCtx) => {
  const base = c.idade < 40 ? [38, 48] : c.idade < 60 ? [33, 42] : [26, 35]
  const off = c.sexo === 'F' ? 6 : 0
  return { lo: base[0] - off, hi: base[1] - off }
}
const heightFromFlight = (ms: number | null) => (ms ? (9.81 * Math.pow(ms / 1000, 2)) / 8 * 100 : null)

export const TESTS: TestDef[] = [
  // ───────── FORÇA E RESISTÊNCIA MUSCULAR
  {
    id: 'sts30', nome: '30-Second Sit-to-Stand', categoria: 'forca', intensidade: 'moderada',
    objetivo: 'Avaliar a força e a resistência funcional dos membros inferiores.',
    capacidade: 'Força-resistência dos membros inferiores',
    equipamento: ['cadeira', 'cronometro'], duracao: 4,
    protocolo: ['Cadeira encostada à parede, assento a 43 cm.', 'Braços cruzados sobre o peito, pés à largura da anca.', 'Ao sinal, levantar e sentar o maior número de vezes em 30 s.', 'Contar apenas repetições com extensão completa da anca e joelhos.', 'Uma tentativa após uma familiarização de 2–3 repetições.'],
    variaveis: ['Repetições completas em 30 s', 'Uso de apoio (sim/não)'],
    elegibilidade: ['Capacidade de levantar de uma cadeira sem ajuda', 'Dor ≤ 3/10 no gesto'],
    exclusao: ['Dor aguda no joelho ou anca durante o gesto', 'Tonturas posturais não esclarecidas'],
    limitacoes: ['Efeito teto em praticantes treinados', 'Sensível à altura da cadeira'],
    alternativas: ['handgrip', 'tug'],
    campos: [{ key: 'reps', label: 'Repetições', unit: 'reps', step: 1 }, { key: 'apoio', label: 'Apoio dos braços', type: 'select', options: ['Não', 'Sim'] }],
    primary: { label: 'Repetições', unit: 'reps', better: 'higher', mcid: 2, get: (r) => num(r.reps) },
    ref: (c) => (c.idade >= 60 ? (c.sexo === 'M' ? { lo: 14, hi: 19 } : { lo: 12, hi: 17 }) : { lo: 16, hi: 22 }),
  },
  {
    id: 'handgrip', nome: 'Handgrip Dynamometry', categoria: 'forca', intensidade: 'baixa',
    objetivo: 'Medir a força de preensão manual como indicador global de força.',
    capacidade: 'Força isométrica máxima de preensão',
    equipamento: ['dinamometro'], duracao: 5,
    protocolo: ['Sentado, cotovelo a 90°, antebraço neutro.', 'Ajustar a pega à mão do cliente.', 'Três tentativas por mão, 3–5 s de esforço máximo.', 'Alternar mãos com 30–60 s de pausa.', 'Registar o melhor valor de cada mão.'],
    variaveis: ['Força máxima mão direita (kg)', 'Força máxima mão esquerda (kg)', 'Assimetria (%)'],
    elegibilidade: ['Sem dor aguda no punho ou mão'],
    exclusao: ['Lesão ativa do punho ou mão', 'Cirurgia recente ao membro superior'],
    limitacoes: ['Não substitui avaliação de força dos membros inferiores'],
    alternativas: ['pushup', 'sts30'],
    campos: [
      { key: 'd1', label: 'Direita · T1', unit: 'kg' }, { key: 'd2', label: 'Direita · T2', unit: 'kg' }, { key: 'd3', label: 'Direita · T3', unit: 'kg' },
      { key: 'e1', label: 'Esquerda · T1', unit: 'kg' }, { key: 'e2', label: 'Esquerda · T2', unit: 'kg' }, { key: 'e3', label: 'Esquerda · T3', unit: 'kg' },
    ],
    calc: (r, c) => {
      const d = best(r, ['d1', 'd2', 'd3']); const e = best(r, ['e1', 'e2', 'e3'])
      const out: CalcOut[] = [
        { label: 'Melhor direita', value: fmtNum(d), unit: 'kg' },
        { label: 'Melhor esquerda', value: fmtNum(e), unit: 'kg' },
        { label: 'Assimetria', value: fmtNum(asym(d, e)), unit: '%' },
      ]
      if (c.peso && (d || e)) out.push({ label: 'Força relativa', value: fmtNum(Math.max(d ?? 0, e ?? 0) / c.peso, 2), unit: 'kg/kg', strong: true })
      return out
    },
    primary: { label: 'Melhor valor', unit: 'kg', better: 'higher', mcid: 2, get: (r) => best(r, ['d1', 'd2', 'd3', 'e1', 'e2', 'e3']) },
    ref: (c) => (c.sexo === 'M' ? (c.idade < 40 ? { lo: 40, hi: 52 } : c.idade < 60 ? { lo: 36, hi: 48 } : { lo: 30, hi: 40 }) : c.idade < 40 ? { lo: 25, hi: 33 } : c.idade < 60 ? { lo: 22, hi: 30 } : { lo: 18, hi: 25 }),
  },
  {
    id: 'pushup', nome: 'Push-up Test', categoria: 'forca', intensidade: 'moderada',
    objetivo: 'Avaliar a resistência muscular dos membros superiores e do core.',
    capacidade: 'Resistência muscular de empurrar',
    equipamento: [], duracao: 4,
    protocolo: ['Posição de prancha alta, mãos à largura dos ombros.', 'Descer até o peito ficar a um punho do solo.', 'Repetições contínuas com técnica correta, sem pausas.', 'Terminar à primeira falha técnica ou pausa > 2 s.', 'Variante com joelhos apoiados quando indicado.'],
    variaveis: ['Repetições válidas', 'Variante utilizada'],
    elegibilidade: ['Sem dor no ombro, cotovelo ou punho em carga'],
    exclusao: ['Lesão ativa do ombro', 'Hipertensão não controlada'],
    limitacoes: ['Critério de amplitude varia entre avaliadores', 'Influenciado pelo peso corporal'],
    alternativas: ['handgrip', 'mbt'],
    campos: [{ key: 'reps', label: 'Repetições válidas', unit: 'reps', step: 1 }, { key: 'variante', label: 'Variante', type: 'select', options: ['Standard', 'Joelhos apoiados'] }],
    primary: { label: 'Repetições', unit: 'reps', better: 'higher', mcid: 3, get: (r) => num(r.reps) },
    ref: (c) => (c.sexo === 'M' ? (c.idade < 30 ? { lo: 22, hi: 35 } : c.idade < 50 ? { lo: 17, hi: 29 } : { lo: 10, hi: 20 }) : c.idade < 30 ? { lo: 15, hi: 29 } : c.idade < 50 ? { lo: 11, hi: 23 } : { lo: 5, hi: 14 }),
  },
  {
    id: 'plank', nome: 'Prancha isométrica', categoria: 'forca', intensidade: 'moderada',
    objetivo: 'Avaliar a resistência isométrica da musculatura do tronco.',
    capacidade: 'Resistência muscular do core',
    equipamento: ['cronometro'], duracao: 4,
    protocolo: ['Apoio nos antebraços e pontas dos pés.', 'Alinhar ombros, anca e tornozelos.', 'Manter a posição o máximo tempo possível.', 'Terminar quando a anca descer ou subir de forma evidente.'],
    variaveis: ['Tempo em posição (s)'],
    elegibilidade: ['Sem dor lombar ativa em carga'],
    exclusao: ['Hipertensão não controlada (esforço isométrico)', 'Lombalgia aguda'],
    limitacoes: ['Critério de término subjetivo', 'Componente motivacional elevado'],
    alternativas: ['ohs'],
    campos: [{ key: 'tempo', label: 'Tempo', unit: 's' }],
    primary: { label: 'Tempo', unit: 's', better: 'higher', mcid: 10, get: (r) => num(r.tempo) },
    ref: () => ({ lo: 60, hi: 120 }),
  },

  // ───────── MOBILIDADE E FLEXIBILIDADE
  {
    id: 'ktw', nome: 'Knee-to-Wall', categoria: 'mobilidade', intensidade: 'baixa',
    objetivo: 'Medir a amplitude de dorsiflexão do tornozelo em carga.',
    capacidade: 'Mobilidade do tornozelo',
    equipamento: ['parede'], duracao: 4,
    protocolo: ['Pé perpendicular à parede, calcanhar sempre em contacto com o solo.', 'Avançar o joelho até tocar na parede.', 'Afastar o pé progressivamente até à distância máxima.', 'Medir a distância do dedo grande à parede.', 'Repetir no lado contrário.'],
    variaveis: ['Distância direita (cm)', 'Distância esquerda (cm)', 'Assimetria'],
    elegibilidade: ['Capacidade de apoio unipodal parcial'],
    exclusao: ['Entorse aguda do tornozelo'],
    limitacoes: ['Não distingue restrição articular de muscular'],
    alternativas: ['ohs'],
    campos: [{ key: 'dir', label: 'Direita', unit: 'cm', step: 0.5 }, { key: 'esq', label: 'Esquerda', unit: 'cm', step: 0.5 }],
    calc: (r) => [{ label: 'Assimetria', value: fmtNum(Math.abs((num(r.dir) ?? 0) - (num(r.esq) ?? 0))), unit: 'cm', strong: true }],
    primary: { label: 'Média', unit: 'cm', better: 'higher', mcid: 1.5, get: (r) => { const a = num(r.dir), b = num(r.esq); return a != null && b != null ? (a + b) / 2 : a ?? b } },
    ref: () => ({ lo: 8, hi: 11 }),
  },
  {
    id: 'sitreach', nome: 'Sit-and-Reach', categoria: 'mobilidade', intensidade: 'baixa',
    objetivo: 'Estimar a flexibilidade da cadeia posterior.',
    capacidade: 'Flexibilidade isquiotibiais e lombar',
    equipamento: ['banco-wells'], duracao: 4,
    protocolo: ['Sentado, pernas estendidas, pés apoiados no banco.', 'Mãos sobrepostas, avançar lentamente sem balanço.', 'Manter a posição final 2 s.', 'Melhor de três tentativas.'],
    variaveis: ['Alcance (cm, 0 = pontas dos pés)'],
    elegibilidade: ['Sem dor lombar em flexão'],
    exclusao: ['Lombalgia aguda', 'Osteoporose com risco de fratura vertebral'],
    limitacoes: ['Influenciado pela proporção membros/tronco'],
    alternativas: ['ohs', 'ktw'],
    campos: [{ key: 't1', label: 'Tentativa 1', unit: 'cm' }, { key: 't2', label: 'Tentativa 2', unit: 'cm' }, { key: 't3', label: 'Tentativa 3', unit: 'cm' }],
    calc: (r) => [{ label: 'Melhor alcance', value: fmtNum(best(r, ['t1', 't2', 't3'])), unit: 'cm', strong: true }],
    primary: { label: 'Alcance', unit: 'cm', better: 'higher', mcid: 2, get: (r) => best(r, ['t1', 't2', 't3']) },
    ref: (c) => (c.sexo === 'M' ? { lo: -2, hi: 6 } : { lo: 1, hi: 9 }),
  },
  {
    id: 'ohs', nome: 'Overhead Squat Assessment', categoria: 'mobilidade', intensidade: 'baixa',
    objetivo: 'Observar o padrão de agachamento e identificar compensações.',
    capacidade: 'Qualidade de movimento e mobilidade global',
    equipamento: [], duracao: 5,
    protocolo: ['Pés à largura dos ombros, braços estendidos acima da cabeça.', '5 agachamentos lentos até à profundidade confortável.', 'Observar de frente e de perfil.', 'Registar cada compensação observada.'],
    variaveis: ['Compensações observadas (0–5)'],
    elegibilidade: ['Capacidade de agachar sem dor'],
    exclusao: ['Lesão ativa do ombro (adaptar braços)', 'Dor aguda no joelho'],
    limitacoes: ['Avaliação qualitativa, dependente do observador'],
    alternativas: ['ktw', 'sts30'],
    campos: [
      { key: 'calc', label: 'Calcanhares levantam', type: 'select', options: ['Não', 'Sim'] },
      { key: 'valgo', label: 'Valgo dos joelhos', type: 'select', options: ['Não', 'Sim'] },
      { key: 'tronco', label: 'Inclinação excessiva do tronco', type: 'select', options: ['Não', 'Sim'] },
      { key: 'bracos', label: 'Braços caem para a frente', type: 'select', options: ['Não', 'Sim'] },
      { key: 'lombar', label: 'Retroversão / arredondamento lombar', type: 'select', options: ['Não', 'Sim'] },
    ],
    calc: (r) => { const n = ['calc', 'valgo', 'tronco', 'bracos', 'lombar'].filter((k) => r[k] === 'Sim').length; return [{ label: 'Compensações', value: `${n} / 5`, strong: true }] },
    primary: { label: 'Compensações', unit: '/5', better: 'lower', mcid: 1, get: (r) => (Object.keys(r).length ? ['calc', 'valgo', 'tronco', 'bracos', 'lombar'].filter((k) => r[k] === 'Sim').length : null) },
    ref: () => ({ lo: 1, hi: 2 }),
  },

  // ───────── EQUILÍBRIO E CAPACIDADE FUNCIONAL
  {
    id: 'sls', nome: 'Single-Leg Stance', categoria: 'equilibrio', intensidade: 'baixa',
    objetivo: 'Avaliar o equilíbrio estático unipodal.',
    capacidade: 'Equilíbrio estático',
    equipamento: ['cronometro'], duracao: 4,
    protocolo: ['Descalço, braços cruzados, olhar num ponto fixo.', 'Elevar um pé sem o apoiar na perna contrária.', 'Cronometrar até perder a posição ou 45 s.', 'Repetir no lado contrário. Melhor de duas tentativas.'],
    variaveis: ['Tempo direita (s)', 'Tempo esquerda (s)'],
    elegibilidade: ['Apoio próximo disponível em clientes com risco de queda'],
    exclusao: ['Tonturas não esclarecidas sem supervisão próxima'],
    limitacoes: ['Efeito teto em indivíduos ativos com olhos abertos'],
    alternativas: ['tug'],
    campos: [{ key: 'dir', label: 'Apoio direito', unit: 's' }, { key: 'esq', label: 'Apoio esquerdo', unit: 's' }, { key: 'olhos', label: 'Condição', type: 'select', options: ['Olhos abertos', 'Olhos fechados'] }],
    calc: (r) => [{ label: 'Assimetria', value: fmtNum(asym(num(r.dir), num(r.esq))), unit: '%', strong: true }],
    primary: { label: 'Média', unit: 's', better: 'higher', mcid: 4, get: (r) => { const a = num(r.dir), b = num(r.esq); return a != null && b != null ? (a + b) / 2 : a ?? b } },
    ref: (c) => (c.idade >= 60 ? { lo: 15, hi: 30 } : { lo: 20, hi: 35 }),
  },
  {
    id: 'tug', nome: 'Timed Up and Go', categoria: 'equilibrio', intensidade: 'baixa',
    objetivo: 'Avaliar a mobilidade funcional e o risco de queda.',
    capacidade: 'Mobilidade funcional e equilíbrio dinâmico',
    equipamento: ['cadeira', 'cones', 'cronometro'], duracao: 3,
    protocolo: ['Sentado numa cadeira com braços apoiados nas coxas.', 'Ao sinal, levantar, caminhar 3 m até ao cone, contornar e voltar a sentar.', 'Ritmo rápido mas seguro, sem correr.', 'Melhor de duas tentativas.'],
    variaveis: ['Tempo (s)'],
    elegibilidade: ['Marcha independente, com ou sem auxiliar'],
    exclusao: ['Incapacidade de marcha independente'],
    limitacoes: ['Discrimina pouco em adultos jovens e ativos'],
    alternativas: ['sls', 'sts30'],
    campos: [{ key: 't1', label: 'Tentativa 1', unit: 's', step: 0.1 }, { key: 't2', label: 'Tentativa 2', unit: 's', step: 0.1 }],
    calc: (r) => { const t = minOf(r, ['t1', 't2']); return [{ label: 'Melhor tempo', value: fmtNum(t), unit: 's', strong: true }, { label: 'Leitura demonstrativa', value: t == null ? '—' : t < 10 ? 'Mobilidade preservada' : t < 13.5 ? 'Vigiar' : 'Risco de queda aumentado' }] },
    primary: { label: 'Tempo', unit: 's', better: 'lower', mcid: 0.8, get: (r) => minOf(r, ['t1', 't2']) },
    ref: () => ({ lo: 9, hi: 12 }),
  },
  {
    id: '6mwt', nome: 'Six-Minute Walk Test', categoria: 'equilibrio', intensidade: 'moderada',
    objetivo: 'Avaliar a capacidade funcional de marcha submáxima.',
    capacidade: 'Capacidade aeróbia funcional',
    equipamento: ['corredor', 'cones', 'cronometro'], duracao: 10,
    protocolo: ['Percurso de 30 m marcado com cones.', 'Caminhar o mais longe possível em 6 min, sem correr.', 'Encorajamento padronizado a cada minuto.', 'Registar distância, FC final e perceção de esforço (Borg).'],
    variaveis: ['Distância (m)', 'FC final (bpm)', 'Borg (6–20)'],
    elegibilidade: ['Ausência de sintomas cardiovasculares em esforço'],
    exclusao: ['Dor no peito ou tonturas não esclarecidas', 'HTA não controlada'],
    limitacoes: ['Efeito de aprendizagem entre aplicações', 'Pouco discriminativo em atletas'],
    alternativas: ['treadmill', 'ymca'],
    campos: [{ key: 'dist', label: 'Distância', unit: 'm', step: 1 }, { key: 'fc', label: 'FC final', unit: 'bpm', step: 1 }, { key: 'borg', label: 'Borg', unit: '6–20', step: 1 }],
    calc: (r, c) => {
      const d = num(r.dist)
      if (!d || !c.altura || !c.peso) return [{ label: '% do previsto', value: '—' }]
      const pred = c.sexo === 'M' ? 7.57 * c.altura - 5.02 * c.idade - 1.76 * c.peso - 309 : 2.11 * c.altura - 2.29 * c.peso - 5.78 * c.idade + 667
      return [{ label: 'Distância prevista', value: fmtNum(pred, 0), unit: 'm' }, { label: '% do previsto', value: fmtNum((d / pred) * 100, 0), unit: '%', strong: true }]
    },
    primary: { label: 'Distância', unit: 'm', better: 'higher', mcid: 30, get: (r) => num(r.dist) },
    ref: (c) => (c.idade >= 60 ? { lo: 500, hi: 600 } : { lo: 550, hi: 680 }),
  },

  // ───────── CAPACIDADE CARDIORRESPIRATÓRIA
  {
    id: 'ymca', nome: 'YMCA Submaximal Cycle Ergometer', categoria: 'cardio', intensidade: 'moderada',
    objetivo: 'Estimar o VO₂máx a partir da resposta da FC a cargas submáximas.',
    capacidade: 'Aptidão cardiorrespiratória',
    equipamento: ['cicloergometro', 'cardiofreq'], duracao: 15,
    protocolo: ['Ajustar o selim; cadência de 50 rpm.', 'Estágios de 3 min com carga definida pela FC do 1.º estágio.', 'Registar a FC nos últimos 15 s de cada estágio.', 'Terminar quando dois estágios consecutivos estiverem entre 110 bpm e 85% da FC máx estimada.', 'Retorno à calma de 3 min.'],
    variaveis: ['Carga e FC de dois estágios', 'VO₂máx estimado'],
    elegibilidade: ['Rastreio cardiovascular sem alertas', 'Sem medicação que altere a FC'],
    exclusao: ['Betabloqueantes ou medicação cronotrópica', 'Sintomas cardiovasculares não esclarecidos'],
    limitacoes: ['Erro de estimativa considerável', 'Depende da FC máxima prevista pela idade'],
    alternativas: ['6mwt', 'treadmill'],
    campos: [{ key: 'w2', label: 'Carga estágio A', unit: 'W' }, { key: 'fc2', label: 'FC estágio A', unit: 'bpm' }, { key: 'w3', label: 'Carga estágio B', unit: 'W' }, { key: 'fc3', label: 'FC estágio B', unit: 'bpm' }],
    calc: (r, c) => {
      const w2 = num(r.w2), w3 = num(r.w3), f2 = num(r.fc2), f3 = num(r.fc3)
      if (!w2 || !w3 || !f2 || !f3 || f3 === f2 || !c.peso) return [{ label: 'VO₂máx estimado', value: '—' }]
      const fcmax = 208 - 0.7 * c.idade
      const wmax = w3 + ((w3 - w2) / (f3 - f2)) * (fcmax - f3)
      const vo2 = (1.8 * wmax * 6.12) / c.peso + 7
      return [{ label: 'FC máx estimada', value: fmtNum(fcmax, 0), unit: 'bpm' }, { label: 'Carga máx extrapolada', value: fmtNum(wmax, 0), unit: 'W' }, { label: 'VO₂máx estimado', value: fmtNum(vo2), unit: 'ml/kg/min', strong: true }]
    },
    primary: {
      label: 'VO₂máx est.', unit: 'ml/kg/min', better: 'higher', mcid: 2, get: (r, c) => {
        const w2 = num(r.w2), w3 = num(r.w3), f2 = num(r.fc2), f3 = num(r.fc3)
        if (!w2 || !w3 || !f2 || !f3 || f3 === f2 || !c.peso) return null
        const wmax = w3 + ((w3 - w2) / (f3 - f2)) * (208 - 0.7 * c.idade - f3)
        return (1.8 * wmax * 6.12) / c.peso + 7
      },
    },
    ref: vo2Ref,
  },
  {
    id: 'treadmill', nome: 'Passadeira submáxima · marcha em estágio único', categoria: 'cardio', intensidade: 'moderada',
    objetivo: 'Estimar o VO₂máx através de marcha submáxima com inclinação.',
    capacidade: 'Aptidão cardiorrespiratória',
    equipamento: ['passadeira-esforco', 'cardiofreq'], duracao: 12,
    protocolo: ['Aquecimento de 4 min a 0% numa velocidade confortável (3,2–7,2 km/h) que eleve a FC a 50–70% da FC máx.', 'Elevar a inclinação para 5% e manter a velocidade 4 min.', 'Registar a FC média do último minuto.', 'Retorno à calma.'],
    variaveis: ['Velocidade (km/h)', 'FC em estado estável (bpm)', 'VO₂máx estimado'],
    elegibilidade: ['Marcha segura em passadeira', 'Rastreio cardiovascular sem alertas'],
    exclusao: ['Betabloqueantes', 'Sintomas cardiovasculares não esclarecidos'],
    limitacoes: ['Validado em adultos 20–59 anos', 'Uso do corrimão invalida a estimativa'],
    alternativas: ['ymca', '6mwt'],
    campos: [{ key: 'vel', label: 'Velocidade', unit: 'km/h', step: 0.1 }, { key: 'fc', label: 'FC estado estável', unit: 'bpm' }],
    calc: (r, c) => {
      const v = num(r.vel), hr = num(r.fc)
      if (!v || !hr) return [{ label: 'VO₂máx estimado', value: '—' }]
      const mph = v / 1.609
      const vo2 = 15.1 + 21.8 * mph - 0.327 * hr - 0.263 * mph * c.idade + 0.00504 * hr * c.idade + 5.98 * (c.sexo === 'M' ? 1 : 0)
      return [{ label: 'VO₂máx estimado', value: fmtNum(vo2), unit: 'ml/kg/min', strong: true }]
    },
    primary: {
      label: 'VO₂máx est.', unit: 'ml/kg/min', better: 'higher', mcid: 2, get: (r, c) => {
        const v = num(r.vel), hr = num(r.fc); if (!v || !hr) return null
        const mph = v / 1.609
        return 15.1 + 21.8 * mph - 0.327 * hr - 0.263 * mph * c.idade + 0.00504 * hr * c.idade + 5.98 * (c.sexo === 'M' ? 1 : 0)
      },
    },
    ref: vo2Ref,
  },
  {
    id: 'row', nome: 'Remo ergométrico · 2000 m', categoria: 'cardio', intensidade: 'maxima',
    objetivo: 'Avaliar a capacidade aeróbia e de potência sustentada em esforço máximo.',
    capacidade: 'Potência aeróbia e resistência',
    equipamento: ['remo', 'cardiofreq'], duracao: 15,
    protocolo: ['Aquecimento de 8–10 min com acelerações progressivas.', 'Damper entre 4 e 6.', '2000 m no menor tempo possível.', 'Registar tempo total, split médio e FC máxima.'],
    variaveis: ['Tempo (s)', 'Split /500 m', 'Potência média estimada (W)', 'FC máx'],
    elegibilidade: ['Experiência técnica no remo', 'Base de treino cardiovascular', 'Rastreio sem alertas'],
    exclusao: ['Lombalgia ativa', 'Sintomas cardiovasculares', 'Sem experiência técnica'],
    limitacoes: ['Esforço máximo: exige motivação e técnica', 'Influenciado pela gestão de ritmo'],
    alternativas: ['skierg', 'ymca'],
    campos: [{ key: 'tempo', label: 'Tempo total', unit: 's', hint: 'ex.: 445 = 7:25' }, { key: 'fcmax', label: 'FC máxima', unit: 'bpm' }],
    calc: (r) => { const t = num(r.tempo); if (!t) return [{ label: 'Split /500 m', value: '—' }]; const pace = t / 2000; return [{ label: 'Tempo', value: secToMMSS(t) }, { label: 'Split /500 m', value: secToMMSS(t / 4), strong: true }, { label: 'Potência média est.', value: fmtNum(2.8 / Math.pow(pace, 3), 0), unit: 'W' }] },
    primary: { label: 'Tempo 2000 m', unit: 's', better: 'lower', mcid: 5, get: (r) => num(r.tempo) },
    ref: (c) => (c.sexo === 'M' ? { lo: 420, hi: 480 } : { lo: 480, hi: 540 }),
  },
  {
    id: 'skierg', nome: 'SkiErg · 1000 m', categoria: 'cardio', intensidade: 'maxima',
    objetivo: 'Avaliar a capacidade de trabalho de alta intensidade com predominância do tronco e membros superiores.',
    capacidade: 'Potência aeróbia e resistência do tronco',
    equipamento: ['skierg', 'cardiofreq'], duracao: 10,
    protocolo: ['Aquecimento de 6–8 min com acelerações.', 'Damper entre 4 e 6.', '1000 m no menor tempo possível.', 'Registar tempo total e FC máxima.'],
    variaveis: ['Tempo (s)', 'Split /500 m', 'FC máx'],
    elegibilidade: ['Técnica de SkiErg consolidada', 'Rastreio sem alertas'],
    exclusao: ['Lesão ativa do ombro', 'Sintomas cardiovasculares'],
    limitacoes: ['Fortemente dependente da técnica'],
    alternativas: ['row'],
    campos: [{ key: 'tempo', label: 'Tempo total', unit: 's' }, { key: 'fcmax', label: 'FC máxima', unit: 'bpm' }],
    calc: (r) => { const t = num(r.tempo); return [{ label: 'Tempo', value: t ? secToMMSS(t) : '—' }, { label: 'Split /500 m', value: t ? secToMMSS(t / 2) : '—', strong: true }] },
    primary: { label: 'Tempo 1000 m', unit: 's', better: 'lower', mcid: 4, get: (r) => num(r.tempo) },
    ref: (c) => (c.sexo === 'M' ? { lo: 210, hi: 240 } : { lo: 240, hi: 280 }),
  },

  // ───────── POTÊNCIA
  {
    id: 'cmj', nome: 'Countermovement Jump', categoria: 'potencia', intensidade: 'alta',
    objetivo: 'Avaliar a potência dos membros inferiores com ciclo de alongamento-encurtamento.',
    capacidade: 'Potência reativa dos membros inferiores',
    equipamento: ['salto'], duracao: 5,
    protocolo: ['Mãos na anca durante todo o salto.', 'Contramovimento rápido até profundidade auto-selecionada.', 'Saltar o mais alto possível, aterrar com pernas estendidas.', '3 tentativas com 30–60 s de pausa.'],
    variaveis: ['Tempo de voo (ms)', 'Altura estimada (cm)'],
    elegibilidade: ['Sem dor em impacto', 'Base mínima de treino'],
    exclusao: ['Lesão ativa do joelho ou tornozelo', 'Osteoporose sem autorização clínica'],
    limitacoes: ['Apps de vídeo têm erro de alguns cm'],
    alternativas: ['sj', 'mbt'],
    campos: [{ key: 'v1', label: 'Voo · T1', unit: 'ms' }, { key: 'v2', label: 'Voo · T2', unit: 'ms' }, { key: 'v3', label: 'Voo · T3', unit: 'ms' }],
    calc: (r) => { const b = best(r, ['v1', 'v2', 'v3']); return [{ label: 'Melhor voo', value: fmtNum(b, 0), unit: 'ms' }, { label: 'Altura estimada', value: fmtNum(heightFromFlight(b)), unit: 'cm', strong: true }] },
    primary: { label: 'Altura', unit: 'cm', better: 'higher', mcid: 2, get: (r) => heightFromFlight(best(r, ['v1', 'v2', 'v3'])) },
    ref: (c) => (c.sexo === 'M' ? { lo: 35, hi: 45 } : { lo: 25, hi: 33 }),
  },
  {
    id: 'sj', nome: 'Squat Jump', categoria: 'potencia', intensidade: 'alta',
    objetivo: 'Avaliar a potência concêntrica dos membros inferiores.',
    capacidade: 'Potência concêntrica',
    equipamento: ['salto'], duracao: 5,
    protocolo: ['Posição estática de agachamento a 90° durante 2 s.', 'Saltar sem contramovimento.', 'Mãos na anca.', '3 tentativas.'],
    variaveis: ['Tempo de voo (ms)', 'Altura (cm)', 'Índice de elasticidade (com CMJ)'],
    elegibilidade: ['Mesmos critérios do CMJ'],
    exclusao: ['Lesão ativa do joelho ou tornozelo'],
    limitacoes: ['Difícil eliminar o contramovimento em iniciantes'],
    alternativas: ['cmj'],
    campos: [{ key: 'v1', label: 'Voo · T1', unit: 'ms' }, { key: 'v2', label: 'Voo · T2', unit: 'ms' }, { key: 'v3', label: 'Voo · T3', unit: 'ms' }],
    calc: (r) => { const b = best(r, ['v1', 'v2', 'v3']); return [{ label: 'Altura estimada', value: fmtNum(heightFromFlight(b)), unit: 'cm', strong: true }] },
    primary: { label: 'Altura', unit: 'cm', better: 'higher', mcid: 2, get: (r) => heightFromFlight(best(r, ['v1', 'v2', 'v3'])) },
    ref: (c) => (c.sexo === 'M' ? { lo: 32, hi: 42 } : { lo: 23, hi: 30 }),
  },
  {
    id: 'mbt', nome: 'Medicine Ball Throw', categoria: 'potencia', intensidade: 'moderada',
    objetivo: 'Avaliar a potência dos membros superiores sem impacto.',
    capacidade: 'Potência de membros superiores',
    equipamento: ['bolas-med', 'fita'], duracao: 5,
    protocolo: ['Sentado, costas apoiadas na parede, pernas estendidas.', 'Bola de 3 kg (F) ou 4 kg (M) junto ao peito.', 'Lançamento de peito o mais longe possível, sem afastar as costas.', 'Melhor de três tentativas.'],
    variaveis: ['Distância (m)', 'Massa da bola (kg)'],
    elegibilidade: ['Sem dor no ombro em empurrar'],
    exclusao: ['Lesão ativa do ombro'],
    limitacoes: ['Técnica de lançamento influencia o resultado'],
    alternativas: ['pushup', 'cmj'],
    campos: [{ key: 'bola', label: 'Massa da bola', unit: 'kg' }, { key: 't1', label: 'Tentativa 1', unit: 'm', step: 0.05 }, { key: 't2', label: 'Tentativa 2', unit: 'm', step: 0.05 }, { key: 't3', label: 'Tentativa 3', unit: 'm', step: 0.05 }],
    calc: (r) => [{ label: 'Melhor lançamento', value: fmtNum(best(r, ['t1', 't2', 't3']), 2), unit: 'm', strong: true }],
    primary: { label: 'Distância', unit: 'm', better: 'higher', mcid: 0.3, get: (r) => best(r, ['t1', 't2', 't3']) },
    ref: (c) => (c.sexo === 'M' ? { lo: 4.5, hi: 6 } : { lo: 3, hi: 4.2 }),
  },

  // ───────── AGILIDADE E COORDENAÇÃO
  {
    id: 'ttest', nome: 'T-Test', categoria: 'agilidade', intensidade: 'alta',
    objetivo: 'Avaliar a agilidade com deslocamentos multidirecionais.',
    capacidade: 'Agilidade e mudança de direção',
    equipamento: ['cones', 'cronometro'], duracao: 6,
    protocolo: ['Quatro cones em T: 10 m em frente, 5 m para cada lado.', 'Sprint em frente, deslocamento lateral à esquerda, à direita, regresso ao centro, corrida de costas.', 'Tocar na base de cada cone.', 'Melhor de duas tentativas.'],
    variaveis: ['Tempo (s)'],
    elegibilidade: ['Sem lesão ativa dos membros inferiores', 'Experiência com deslocamentos rápidos'],
    exclusao: ['Lesão ativa do joelho ou tornozelo', 'Sedentários sem preparação'],
    limitacoes: ['Superfície e calçado influenciam o tempo'],
    alternativas: ['shuttle', 'illinois'],
    campos: [{ key: 't1', label: 'Tentativa 1', unit: 's', step: 0.01 }, { key: 't2', label: 'Tentativa 2', unit: 's', step: 0.01 }],
    calc: (r) => [{ label: 'Melhor tempo', value: fmtNum(minOf(r, ['t1', 't2']), 2), unit: 's', strong: true }],
    primary: { label: 'Tempo', unit: 's', better: 'lower', mcid: 0.3, get: (r) => minOf(r, ['t1', 't2']) },
    ref: (c) => (c.sexo === 'M' ? { lo: 9.5, hi: 10.5 } : { lo: 10.5, hi: 11.5 }),
  },
  {
    id: 'illinois', nome: 'Illinois Agility Test', categoria: 'agilidade', intensidade: 'alta',
    objetivo: 'Avaliar agilidade com corrida, mudanças de direção e slalom.',
    capacidade: 'Agilidade e coordenação',
    equipamento: ['cones', 'cronometro'], duracao: 7,
    protocolo: ['Percurso de 10 × 5 m com quatro cones centrais.', 'Partida deitado em decúbito ventral.', 'Percorrer o circuito com slalom no centro.', 'Melhor de duas tentativas.'],
    variaveis: ['Tempo (s)'],
    elegibilidade: ['Sem lesão ativa dos membros inferiores', 'Boa base de condição física'],
    exclusao: ['Lesão ativa do joelho ou tornozelo'],
    limitacoes: ['Componente cardiorrespiratória confunde o resultado'],
    alternativas: ['ttest', 'shuttle'],
    campos: [{ key: 't1', label: 'Tentativa 1', unit: 's', step: 0.01 }, { key: 't2', label: 'Tentativa 2', unit: 's', step: 0.01 }],
    calc: (r) => [{ label: 'Melhor tempo', value: fmtNum(minOf(r, ['t1', 't2']), 2), unit: 's', strong: true }],
    primary: { label: 'Tempo', unit: 's', better: 'lower', mcid: 0.4, get: (r) => minOf(r, ['t1', 't2']) },
    ref: (c) => (c.sexo === 'M' ? { lo: 15.2, hi: 16.2 } : { lo: 17, hi: 18 }),
  },
  {
    id: 'shuttle', nome: 'Shuttle Run 5-10-5', categoria: 'agilidade', intensidade: 'alta',
    objetivo: 'Avaliar aceleração, travagem e mudança de direção.',
    capacidade: 'Mudança de direção lateral',
    equipamento: ['cones', 'cronometro'], duracao: 5,
    protocolo: ['Três linhas separadas por 5 m.', 'Partir do centro, 5 m para um lado, 10 m para o outro, 5 m de volta.', 'Tocar cada linha com a mão.', 'Duas tentativas, uma para cada lado.'],
    variaveis: ['Tempo (s)'],
    elegibilidade: ['Sem lesão ativa dos membros inferiores'],
    exclusao: ['Lesão ativa do joelho ou tornozelo'],
    limitacoes: ['Cronometragem manual com erro de ±0,2 s'],
    alternativas: ['ttest'],
    campos: [{ key: 't1', label: 'Para a direita', unit: 's', step: 0.01 }, { key: 't2', label: 'Para a esquerda', unit: 's', step: 0.01 }],
    calc: (r) => [{ label: 'Melhor tempo', value: fmtNum(minOf(r, ['t1', 't2']), 2), unit: 's', strong: true }],
    primary: { label: 'Tempo', unit: 's', better: 'lower', mcid: 0.15, get: (r) => minOf(r, ['t1', 't2']) },
    ref: (c) => (c.sexo === 'M' ? { lo: 4.6, hi: 5 } : { lo: 5, hi: 5.5 }),
  },

  // ───────── CAPACIDADE FUNCIONAL
  {
    id: 'farmer', nome: "Farmer's Carry", categoria: 'funcional', intensidade: 'moderada',
    objetivo: 'Avaliar a força de preensão, estabilidade do tronco e transporte de carga.',
    capacidade: 'Força funcional e resistência de preensão',
    equipamento: ['kettlebells', 'cones', 'cronometro'], duracao: 6,
    protocolo: ['Uma carga em cada mão (kettlebells ou halteres).', 'Percurso de 20 m ida e volta (40 m).', 'Postura neutra, passos controlados.', 'Registar carga total, distância e tempo.'],
    variaveis: ['Carga total (kg)', 'Distância (m)', 'Tempo (s)', 'Carga relativa (% peso corporal)'],
    elegibilidade: ['Sem dor lombar em carga'],
    exclusao: ['Lombalgia aguda', 'Lesão ativa do punho ou ombro'],
    limitacoes: ['Sem protocolo de carga universal'],
    alternativas: ['carry', 'handgrip'],
    campos: [{ key: 'carga', label: 'Carga total', unit: 'kg' }, { key: 'dist', label: 'Distância', unit: 'm' }, { key: 'tempo', label: 'Tempo', unit: 's' }],
    calc: (r, c) => { const k = num(r.carga); return [{ label: 'Carga relativa', value: k && c.peso ? fmtNum((k / c.peso) * 100, 0) : '—', unit: '% PC', strong: true }] },
    primary: { label: 'Carga relativa', unit: '% PC', better: 'higher', mcid: 5, get: (r, c) => { const k = num(r.carga); return k && c.peso ? (k / c.peso) * 100 : null } },
    ref: (c) => (c.sexo === 'M' ? { lo: 75, hi: 100 } : { lo: 50, hi: 75 }),
  },
  {
    id: 'sled', nome: 'Sled Push', categoria: 'funcional', intensidade: 'alta',
    objetivo: 'Avaliar a força-potência horizontal e a capacidade de trabalho.',
    capacidade: 'Força horizontal e resistência anaeróbia',
    equipamento: ['sled', 'cronometro'], duracao: 8,
    protocolo: ['Carga total definida em função do peso corporal (ex.: 100% PC).', 'Empurrar 20 m no menor tempo possível.', 'Braços estendidos, tronco inclinado, passos curtos.', 'Melhor de duas tentativas, 3 min de pausa.'],
    variaveis: ['Carga (kg)', 'Distância (m)', 'Tempo (s)', 'Velocidade (m/s)'],
    elegibilidade: ['Base de treino de força', 'Rastreio sem alertas'],
    exclusao: ['Lombalgia ativa', 'Sintomas cardiovasculares'],
    limitacoes: ['Atrito do piso varia entre sessões'],
    alternativas: ['farmer', 'cmj'],
    campos: [{ key: 'carga', label: 'Carga total', unit: 'kg' }, { key: 'dist', label: 'Distância', unit: 'm' }, { key: 'tempo', label: 'Tempo', unit: 's', step: 0.1 }],
    calc: (r) => { const d = num(r.dist), t = num(r.tempo); return [{ label: 'Velocidade média', value: d && t ? fmtNum(d / t, 2) : '—', unit: 'm/s', strong: true }] },
    primary: { label: 'Tempo', unit: 's', better: 'lower', mcid: 0.8, get: (r) => num(r.tempo) },
    ref: () => ({ lo: 10, hi: 14 }),
  },
  {
    id: 'carry', nome: 'Deslocamento com transporte de carga', categoria: 'funcional', intensidade: 'moderada',
    objetivo: 'Simular tarefas diárias de transporte com mudança de direção e degrau.',
    capacidade: 'Capacidade funcional para tarefas diárias',
    equipamento: ['kettlebells', 'caixas', 'cones', 'cronometro'], duracao: 6,
    protocolo: ['Percurso de 10 m com contorno de cone e subida/descida de degrau de 20 cm.', 'Carga num só lado (tipo saco de compras), 10% PC.', 'Duas voltas, trocar de mão a meio.', 'Registar tempo e qualidade do movimento.'],
    variaveis: ['Tempo (s)', 'Carga (kg)', 'Qualidade (1–5)'],
    elegibilidade: ['Marcha independente', 'Capacidade de subir degrau sem apoio'],
    exclusao: ['Quedas recentes sem supervisão próxima'],
    limitacoes: ['Protocolo interno, sem valores normativos'],
    alternativas: ['farmer', 'tug'],
    campos: [{ key: 'tempo', label: 'Tempo', unit: 's', step: 0.1 }, { key: 'carga', label: 'Carga', unit: 'kg' }, { key: 'qual', label: 'Qualidade', unit: '1–5', step: 1 }],
    primary: { label: 'Tempo', unit: 's', better: 'lower', mcid: 2, get: (r) => num(r.tempo) },
    ref: () => ({ lo: 25, hi: 35 }),
  },

  // ───────── COMPOSIÇÃO CORPORAL
  {
    id: 'peso', nome: 'Peso corporal', categoria: 'composicao', intensidade: 'baixa',
    objetivo: 'Registar a massa corporal total.',
    capacidade: 'Massa corporal',
    equipamento: ['balanca'], duracao: 1,
    protocolo: ['Em jejum ou sempre nas mesmas condições.', 'Roupa leve, sem calçado.', 'Registar com precisão de 0,1 kg.'],
    variaveis: ['Peso (kg)'],
    elegibilidade: ['Universal'],
    exclusao: [],
    limitacoes: ['Não distingue massa gorda de massa magra'],
    alternativas: ['bia'],
    campos: [{ key: 'peso', label: 'Peso', unit: 'kg', step: 0.1 }],
    primary: { label: 'Peso', unit: 'kg', better: 'range', mcid: 1, get: (r) => num(r.peso) },
  },
  {
    id: 'imc', nome: 'IMC', categoria: 'composicao', intensidade: 'baixa',
    objetivo: 'Calcular o índice de massa corporal.',
    capacidade: 'Relação peso / altura',
    equipamento: ['balanca'], duracao: 1,
    protocolo: ['Medir a altura sem calçado, em posição de Frankfort.', 'IMC = peso (kg) / altura² (m).'],
    variaveis: ['Altura (cm)', 'IMC (kg/m²)'],
    elegibilidade: ['Universal'],
    exclusao: [],
    limitacoes: ['Pouco válido em indivíduos com muita massa muscular'],
    alternativas: ['perimetros', 'bia'],
    campos: [{ key: 'altura', label: 'Altura', unit: 'cm', step: 0.5 }, { key: 'peso', label: 'Peso', unit: 'kg', step: 0.1 }],
    calc: (r) => { const a = num(r.altura), p = num(r.peso); return [{ label: 'IMC', value: a && p ? fmtNum(p / Math.pow(a / 100, 2)) : '—', unit: 'kg/m²', strong: true }] },
    primary: { label: 'IMC', unit: 'kg/m²', better: 'range', mcid: 0.5, get: (r) => { const a = num(r.altura), p = num(r.peso); return a && p ? p / Math.pow(a / 100, 2) : null } },
    ref: () => ({ lo: 18.5, hi: 24.9 }),
  },
  {
    id: 'perimetros', nome: 'Perímetros corporais', categoria: 'composicao', intensidade: 'baixa',
    objetivo: 'Registar perímetros para acompanhamento da composição e distribuição corporal.',
    capacidade: 'Distribuição corporal',
    equipamento: ['fita'], duracao: 5,
    protocolo: ['Fita sem compressão da pele, paralela ao solo.', 'Cintura: ponto médio entre última costela e crista ilíaca.', 'Anca: maior perímetro glúteo.', 'Braço e coxa: lado dominante, ponto médio.', 'Duas medições; repetir se a diferença for > 1 cm.'],
    variaveis: ['Cintura, anca, braço, coxa (cm)', 'Relação cintura/altura'],
    elegibilidade: ['Universal'],
    exclusao: [],
    limitacoes: ['Variabilidade entre avaliadores'],
    alternativas: ['bia'],
    campos: [{ key: 'cintura', label: 'Cintura', unit: 'cm', step: 0.5 }, { key: 'anca', label: 'Anca', unit: 'cm', step: 0.5 }, { key: 'braco', label: 'Braço', unit: 'cm', step: 0.5 }, { key: 'coxa', label: 'Coxa', unit: 'cm', step: 0.5 }],
    calc: (r, c) => { const w = num(r.cintura), h = num(r.anca); return [{ label: 'Relação cintura/anca', value: w && h ? fmtNum(w / h, 2) : '—' }, { label: 'Relação cintura/altura', value: w && c.altura ? fmtNum(w / c.altura, 2) : '—', strong: true }] },
    primary: { label: 'Cintura', unit: 'cm', better: 'lower', mcid: 1.5, get: (r) => num(r.cintura) },
  },
  {
    id: 'bia', nome: 'Bioimpedância', categoria: 'composicao', intensidade: 'baixa',
    objetivo: 'Estimar a percentagem de massa gorda e a massa muscular.',
    capacidade: 'Composição corporal',
    equipamento: ['bia'], duracao: 3,
    protocolo: ['Sem exercício intenso nas 12 h anteriores.', 'Bexiga vazia, sem metais, pés e mãos limpos.', 'Mesmo horário em todas as reavaliações.'],
    variaveis: ['Massa gorda (%)', 'Massa muscular (kg)', 'Água corporal (%)'],
    elegibilidade: ['Sem dispositivo eletrónico implantado', 'Sem gravidez'],
    exclusao: ['Pacemaker ou dispositivo implantado', 'Gravidez'],
    limitacoes: ['Muito sensível à hidratação'],
    alternativas: ['perimetros'],
    campos: [{ key: 'gordura', label: 'Massa gorda', unit: '%', step: 0.1 }, { key: 'muscular', label: 'Massa muscular', unit: 'kg', step: 0.1 }, { key: 'agua', label: 'Água corporal', unit: '%', step: 0.1 }],
    calc: (r, c) => { const g = num(r.gordura); return [{ label: 'Massa gorda', value: g && c.peso ? fmtNum((g / 100) * c.peso) : '—', unit: 'kg', strong: true }] },
    primary: { label: 'Massa gorda', unit: '%', better: 'lower', mcid: 1, get: (r) => num(r.gordura) },
    ref: (c) => (c.sexo === 'M' ? { lo: 15, hi: 22 } : { lo: 23, hi: 31 }),
  },
]

export const TEST_MAP: Record<string, TestDef> = Object.fromEntries(TESTS.map((t) => [t.id, t]))
export const getTest = (id: string) => TEST_MAP[id]

export function classify(t: TestDef, r: TestResults | undefined, ctx: EvalCtx): { value: number | null; band: 'acima' | 'dentro' | 'abaixo' | null } {
  if (!r || !t.primary) return { value: null, band: null }
  const v = t.primary.get(r, ctx)
  if (v == null || !t.ref) return { value: v, band: null }
  const { lo, hi } = t.ref(ctx)
  if (t.primary.better === 'higher') return { value: v, band: v >= hi ? 'acima' : v < lo ? 'abaixo' : 'dentro' }
  if (t.primary.better === 'lower') return { value: v, band: v <= lo ? 'acima' : v > hi ? 'abaixo' : 'dentro' }
  return { value: v, band: v >= lo && v <= hi ? 'dentro' : 'abaixo' }
}
