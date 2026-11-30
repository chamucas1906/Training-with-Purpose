import type { Category, CommercialStage, EquipKey, Experience, Goal, HealthKey, InjuryZone, RecStatus } from '../types'

export const pad = (n: number, l = 2) => String(n).padStart(l, '0')

export function ageFrom(nasc: string, ref: Date = new Date()): number {
  if (!nasc) return NaN
  const b = new Date(nasc + 'T00:00:00')
  let a = ref.getFullYear() - b.getFullYear()
  const m = ref.getMonth() - b.getMonth()
  if (m < 0 || (m === 0 && ref.getDate() < b.getDate())) a--
  return a
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export function fmtDate(iso?: string) {
  if (!iso) return '—'
  const d = new Date(iso.length <= 10 ? iso + 'T00:00:00' : iso)
  if (isNaN(+d)) return '—'
  return `${pad(d.getDate())} ${MESES[d.getMonth()]} ${d.getFullYear()}`
}
export function fmtShort(iso?: string) {
  if (!iso) return '—'
  const d = new Date(iso.length <= 10 ? iso + 'T00:00:00' : iso)
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${String(d.getFullYear()).slice(2)}`
}
export function fmtTime(iso?: string) {
  if (!iso) return ''
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export function fmtDateTime(iso?: string) {
  return `${fmtDate(iso)} · ${fmtTime(iso)}`
}
export const monthLabel = (y: number, m: number) => `${MESES[m]} ${String(y).slice(2)}`

export function isoDate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export function addDays(iso: string, days: number) {
  const d = new Date(iso.length <= 10 ? iso + 'T00:00:00' : iso)
  d.setDate(d.getDate() + days)
  return isoDate(d)
}
export function daysBetween(a: string, b: string) {
  const da = new Date(a.length <= 10 ? a + 'T00:00:00' : a)
  const db = new Date(b.length <= 10 ? b + 'T00:00:00' : b)
  return Math.round((+db - +da) / 86400000)
}

export const uid = (p = '') => p + Math.random().toString(36).slice(2, 8)

export const fmtNum = (v: number | null | undefined, d = 1) =>
  v == null || isNaN(v) ? '—' : v.toLocaleString('pt-PT', { minimumFractionDigits: d, maximumFractionDigits: d })

export const secToMMSS = (s: number) => `${Math.floor(s / 60)}:${pad(Math.round(s % 60))}`

export const GOALS: Record<Goal, string> = {
  performance: 'Performance',
  hipertrofia: 'Hipertrofia',
  saude: 'Saúde e capacidade funcional',
  'perda-gordura': 'Perda de gordura',
  cardio: 'Capacidade cardiorrespiratória',
  'equilibrio-mobilidade': 'Equilíbrio e mobilidade',
  forca: 'Força',
}
export const GOALS_SHORT: Record<Goal, string> = {
  performance: 'Performance',
  hipertrofia: 'Hipertrofia',
  saude: 'Saúde',
  'perda-gordura': 'Perda de gordura',
  cardio: 'Cardio',
  'equilibrio-mobilidade': 'Equilíbrio / mobilidade',
  forca: 'Força',
}
export const EXPERIENCE: Record<Experience, string> = {
  sedentario: 'Sedentário',
  iniciante: 'Iniciante',
  intermedio: 'Intermédio',
  avancado: 'Avançado',
}
export const CATEGORIES: Record<Category, string> = {
  forca: 'Força e resistência muscular',
  mobilidade: 'Mobilidade e flexibilidade',
  equilibrio: 'Equilíbrio e capacidade funcional',
  cardio: 'Capacidade cardiorrespiratória',
  potencia: 'Potência',
  agilidade: 'Agilidade e coordenação',
  funcional: 'Capacidade funcional',
  composicao: 'Composição corporal',
}
export const CATEGORY_SHORT: Record<Category, string> = {
  forca: 'Força',
  mobilidade: 'Mobilidade',
  equilibrio: 'Equilíbrio',
  cardio: 'Cardio',
  potencia: 'Potência',
  agilidade: 'Agilidade',
  funcional: 'Funcional',
  composicao: 'Composição',
}
export const CATEGORY_ORDER: Category[] = ['composicao', 'mobilidade', 'equilibrio', 'potencia', 'agilidade', 'forca', 'funcional', 'cardio']

export const HEALTH_Q: Record<HealthKey, { q: string; short: string; group: 'cardio' | 'clinico' | 'funcional' }> = {
  dorPeito: { q: 'Dor ou desconforto no peito, em repouso ou em esforço', short: 'Dor no peito', group: 'cardio' },
  tonturas: { q: 'Tonturas, desmaios ou perda de equilíbrio recentes', short: 'Tonturas / desmaios', group: 'cardio' },
  cardiaca: { q: 'Doença cardiovascular diagnosticada', short: 'Doença cardiovascular', group: 'cardio' },
  htaNaoControlada: { q: 'Hipertensão arterial não controlada', short: 'HTA não controlada', group: 'cardio' },
  betabloq: { q: 'Medicação que altera a frequência cardíaca (ex.: betabloqueantes)', short: 'Medicação que altera a FC', group: 'cardio' },
  diabetes: { q: 'Diabetes', short: 'Diabetes', group: 'clinico' },
  respiratoria: { q: 'Doença respiratória (asma, DPOC)', short: 'Doença respiratória', group: 'clinico' },
  osteo: { q: 'Osteoporose ou osteopenia', short: 'Osteoporose / osteopenia', group: 'clinico' },
  gravidez: { q: 'Gravidez atual', short: 'Gravidez', group: 'clinico' },
  cirurgia: { q: 'Cirurgia nos últimos 6 meses', short: 'Cirurgia recente', group: 'clinico' },
  implante: { q: 'Dispositivo eletrónico implantado (ex.: pacemaker)', short: 'Dispositivo implantado', group: 'clinico' },
  quedas: { q: 'Quedas nos últimos 12 meses', short: 'Quedas recentes', group: 'funcional' },
  dorAtual: { q: 'Dor musculoesquelética atual ≥ 4/10', short: 'Dor atual ≥ 4/10', group: 'funcional' },
}
export const HEALTH_KEYS = Object.keys(HEALTH_Q) as HealthKey[]

export const ZONES: Record<InjuryZone, string> = {
  joelho: 'Joelho', lombar: 'Lombar', ombro: 'Ombro', tornozelo: 'Tornozelo', anca: 'Anca', punho: 'Punho', cervical: 'Cervical',
}

export const STAGES: { key: CommercialStage; label: string }[] = [
  { key: 'novo', label: 'Novo contacto' },
  { key: 'avaliacao', label: 'Avaliação inicial realizada' },
  { key: 'relatorio', label: 'Relatório apresentado' },
  { key: 'proposta', label: 'Proposta de acompanhamento' },
  { key: 'convertido', label: 'Cliente convertido' },
  { key: 'acompanhamento', label: 'Cliente em acompanhamento' },
  { key: 'inativo', label: 'Cliente inativo' },
]
export const stageLabel = (k: CommercialStage) => STAGES.find((s) => s.key === k)?.label ?? k

export const SERVICOS = [
  'Acompanhamento presencial · 2x/semana',
  'Acompanhamento presencial · 3x/semana',
  'Plano híbrido · presencial + online',
  'Coaching online · 3 meses',
  'Coaching online · 6 meses',
  'Pack de sessões avulsas',
]

export const EQUIP: Record<EquipKey, { label: string; grupo: 'Cardio e ergómetros' | 'Carga e funcional' | 'Material de avaliação' | 'Espaço' }> = {
  'passadeira-esforco': { label: 'Passadeira para testes de esforço', grupo: 'Cardio e ergómetros' },
  passadeira: { label: 'Passadeiras convencionais', grupo: 'Cardio e ergómetros' },
  remo: { label: 'Remo ergométrico', grupo: 'Cardio e ergómetros' },
  skierg: { label: 'SkiErg', grupo: 'Cardio e ergómetros' },
  stairmaster: { label: 'StairMaster', grupo: 'Cardio e ergómetros' },
  cicloergometro: { label: 'Cicloergómetro com carga calibrada', grupo: 'Cardio e ergómetros' },
  'bolas-med': { label: 'Bolas medicinais', grupo: 'Carga e funcional' },
  caixas: { label: 'Caixas pliométricas', grupo: 'Carga e funcional' },
  kettlebells: { label: 'Kettlebells', grupo: 'Carga e funcional' },
  sled: { label: 'Sled / trenó de resistência', grupo: 'Carga e funcional' },
  halteres: { label: 'Halteres e trap bar', grupo: 'Carga e funcional' },
  dinamometro: { label: 'Dinamómetro manual', grupo: 'Material de avaliação' },
  bia: { label: 'Balança de bioimpedância', grupo: 'Material de avaliação' },
  balanca: { label: 'Balança e estadiómetro', grupo: 'Material de avaliação' },
  fita: { label: 'Fita métrica antropométrica', grupo: 'Material de avaliação' },
  cronometro: { label: 'Cronómetro', grupo: 'Material de avaliação' },
  cardiofreq: { label: 'Monitor de frequência cardíaca', grupo: 'Material de avaliação' },
  'banco-wells': { label: 'Banco de Wells (sit-and-reach)', grupo: 'Material de avaliação' },
  salto: { label: 'Sistema de medição de salto (plataforma / app)', grupo: 'Material de avaliação' },
  cones: { label: 'Cones e fita de marcação', grupo: 'Espaço' },
  cadeira: { label: 'Cadeira sem braços (43 cm)', grupo: 'Espaço' },
  corredor: { label: 'Corredor livre de 30 m', grupo: 'Espaço' },
  parede: { label: 'Parede livre e régua', grupo: 'Espaço' },
}

export const STATUS_LABEL: Record<RecStatus, string> = {
  RECOMENDADO: 'Recomendado',
  CONDICIONAL: 'Condicional',
  NAO_PRIORITARIO: 'Não prioritário',
  BLOQUEADO: 'Bloqueado',
}

export const initials = (n: string) => n.split(' ').filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
export const firstLast = (n: string) => { const p = n.split(' '); return p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : n }
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const num = (v: unknown): number | null => {
  if (v === '' || v == null) return null
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'))
  return isNaN(n) ? null : n
}

export function fmtMetric(v: number | null | undefined, unit: string) {
  if (v == null || isNaN(v)) return '—'
  if (unit === 's' && v >= 100) return secToMMSS(v)
  const d = unit === 'reps' || unit === '/5' || unit === '% PC' ? 0 : unit === 'm' ? (v >= 50 ? 0 : 2) : unit === 's' ? (v < 20 ? 2 : 0) : 1
  return fmtNum(v, d)
}
