import type { Assessment, Category, Client, Goal } from '../types'
import { TEST_MAP } from '../data/tests'
import { ageFrom } from './utils'
import { hasData, resultsFor } from './results'

export type Better = 'higher' | 'lower' | 'range' | 'neutral'
export interface Metric {
  key: string
  label: string
  unit: string
  better: Better
  mcid: number
  group: 'Antropometria' | 'Composição' | Category
  get: (a: Assessment) => number | null
  range?: [number, number]
  nota: string
}

const imcOf = (a: Assessment) => (a.antropo.peso && a.antropo.altura ? a.antropo.peso / Math.pow(a.antropo.altura / 100, 2) : null)

export function metricsFor(c: Client, goal: Goal, list: Assessment[]): Metric[] {
  const m: Metric[] = [
    {
      key: 'peso', label: 'Peso corporal', unit: 'kg', group: 'Antropometria', mcid: goal === 'hipertrofia' ? 0.5 : 1, get: (a) => a.antropo.peso ?? null,
      better: goal === 'perda-gordura' ? 'lower' : goal === 'hipertrofia' ? 'higher' : 'neutral',
      nota: goal === 'perda-gordura' ? 'Descida é melhoria (objetivo de perda de gordura)' : goal === 'hipertrofia' ? 'Subida é melhoria se a massa gorda não aumentar' : 'Sem juízo direcional para este objetivo',
    },
    { key: 'imc', label: 'IMC', unit: 'kg/m²', group: 'Antropometria', mcid: 0.5, better: 'range', range: [18.5, 24.9], get: imcOf, nota: 'Aproximação ao intervalo 18,5–24,9 é melhoria' },
    { key: 'cintura', label: 'Perímetro da cintura', unit: 'cm', group: 'Antropometria', mcid: 1.5, better: 'lower', get: (a) => a.antropo.cintura ?? null, nota: 'Descida é melhoria' },
    { key: 'anca', label: 'Perímetro da anca', unit: 'cm', group: 'Antropometria', mcid: 1.5, better: goal === 'perda-gordura' ? 'lower' : 'neutral', get: (a) => a.antropo.anca ?? null, nota: goal === 'perda-gordura' ? 'Descida é melhoria' : 'Sem juízo direcional' },
    { key: 'braco', label: 'Perímetro do braço', unit: 'cm', group: 'Antropometria', mcid: 0.5, better: goal === 'hipertrofia' ? 'higher' : 'neutral', get: (a) => a.antropo.braco ?? null, nota: goal === 'hipertrofia' ? 'Subida é melhoria (hipertrofia)' : 'Sem juízo direcional' },
    { key: 'coxa', label: 'Perímetro da coxa', unit: 'cm', group: 'Antropometria', mcid: 0.5, better: goal === 'hipertrofia' ? 'higher' : 'neutral', get: (a) => a.antropo.coxa ?? null, nota: goal === 'hipertrofia' ? 'Subida é melhoria (hipertrofia)' : 'Sem juízo direcional' },
    { key: 'gordura', label: 'Massa gorda', unit: '%', group: 'Composição', mcid: 1, better: 'lower', get: (a) => a.antropo.gordura ?? null, nota: 'Descida é melhoria' },
    { key: 'muscular', label: 'Massa muscular', unit: 'kg', group: 'Composição', mcid: 0.5, better: 'higher', get: (a) => a.antropo.massaMuscular ?? null, nota: 'Subida é melhoria' },
  ]
  const ids = [...new Set(list.flatMap((a) => a.bateria))].filter((id) => TEST_MAP[id]?.primary && TEST_MAP[id].categoria !== 'composicao')
  ids.forEach((id) => {
    const t = TEST_MAP[id]
    const p = t.primary!
    m.push({
      key: id, label: t.nome, unit: p.unit, group: t.categoria, mcid: p.mcid, better: p.better === 'range' ? 'neutral' : p.better,
      get: (a) => (hasData(a, id) ? p.get(resultsFor(a, id), { idade: ageFrom(c.nascimento, new Date(a.data)), sexo: c.sexo, peso: a.antropo.peso, altura: a.antropo.altura }) : null),
      nota: p.better === 'lower' ? `Valor mais baixo é melhor (${p.label.toLowerCase()})` : `Valor mais alto é melhor (${p.label.toLowerCase()})`,
    })
  })
  return m
}

export type Verdict = 'melhoria' | 'regressao' | 'estavel' | 'neutro' | 'sem-dados'

export function verdict(m: Metric, a: number | null, b: number | null): Verdict {
  if (a == null || b == null) return 'sem-dados'
  const d = b - a
  if (Math.abs(d) < m.mcid) return m.better === 'neutral' ? 'neutro' : 'estavel'
  if (m.better === 'neutral') return 'neutro'
  if (m.better === 'higher') return d > 0 ? 'melhoria' : 'regressao'
  if (m.better === 'lower') return d < 0 ? 'melhoria' : 'regressao'
  const [lo, hi] = m.range!
  const dist = (v: number) => (v < lo ? lo - v : v > hi ? v - hi : 0)
  const da = dist(a), db = dist(b)
  if (da === db) return 'estavel'
  return db < da ? 'melhoria' : 'regressao'
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  melhoria: '↑ Melhoria', regressao: '↓ Regressão', estavel: '= Sem alteração relevante', neutro: '· Variação sem juízo', 'sem-dados': '— Sem dados',
}
