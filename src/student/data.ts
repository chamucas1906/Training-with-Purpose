import type { Assessment, Client } from '../types'
import { addDays } from '../lib/utils'
import { dayOfDate, weekStart } from './logic'
import type { BodyMetric, Plan, PlanDay, PlanItem, SetLog, WorkoutSession } from './types'

const it = (id: string, uid: string, series: number, reps: number, descanso: number, carga?: number, extra: Partial<PlanItem> = {}): PlanItem =>
  ({ id, uid, series, reps, descanso, carga, ...extra })

const A: Omit<PlanDay, 'id' | 'weekday'> = {
  letra: 'A', foco: 'Superiores', duracao: 50,
  aquecimento: '5 min de bicicleta ou corda e 2 séries leves do primeiro exercício.',
  itens: [
    it('a1', 'opengym:0314', 3, 10, 90, 10),
    it('a2', 'opengym:0293', 3, 12, 90, 12),
    it('a3', 'opengym:0405', 3, 10, 75, 8),
    it('a4', 'opengym:0294', 3, 12, 60, 8),
    it('a5', 'opengym:0430', 3, 12, 60, 6),
  ],
}
const B: Omit<PlanDay, 'id' | 'weekday'> = {
  letra: 'B', foco: 'Inferiores', duracao: 55,
  aquecimento: '5 min de bicicleta ou corda e 2 séries leves do primeiro exercício.',
  itens: [
    it('b1', 'opengym:1760', 3, 10, 90, 12, { nota: 'Calcanhares no chão, desce em 3 s. Se o joelho fugir para dentro, baixa a carga.' }),
    it('b2', 'opengym:1060', 3, 12, 90, 30),
    it('b3', 'opengym:1459', 3, 10, 90, 14),
    it('b4', 'opengym:2290', 3, 8, 60, 10, { porLado: true }),
    it('b5', 'opengym:0417', 3, 15, 45, 12),
    it('b6', 'opengym:0715', 3, 30, 45, undefined, { unidade: 's', porLado: true }),
  ],
}
const C: Omit<PlanDay, 'id' | 'weekday'> = {
  letra: 'C', foco: 'Corpo inteiro', duracao: 55,
  aquecimento: '5 min de remo ou corda e mobilidade de anca e ombros.',
  itens: [
    it('c1', 'opengym:0413', 3, 10, 90, 14),
    it('c2', 'opengym:0662', 3, 10, 60),
    it('c3', 'opengym:0300', 3, 8, 90, 16),
    it('c4', 'opengym:0293', 3, 10, 75, 12),
    it('c5', 'opengym:0334', 3, 12, 45, 4),
    it('c6', 'opengym:0463', 3, 40, 45, undefined, { unidade: 's' }),
  ],
}

/** Plano de exemplo: A segunda, B terça, C quinta, A sábado. Na semana 2 de 4. */
export function samplePlan(clientId: string, today: string): Plan {
  return {
    id: `pl-${clientId}`, clientId, nome: 'Força base', inicio: addDays(weekStart(today), -7), semanas: 4,
    nota: 'Prioriza a técnica antes de aumentares a carga. Se alguma série correr mal, escreve nas notas do treino.',
    extra: 'Corrida longa ao domingo, à parte',
    dias: [
      { id: 'd-seg', weekday: 1, ...A }, { id: 'd-ter', weekday: 2, ...B },
      { id: 'd-qui', weekday: 4, ...C }, { id: 'd-sab', weekday: 6, ...A },
    ],
  }
}

/** Histórico das últimas 3 semanas, determinístico (sem aleatoriedade): cargas a subir e uma falta de vez em quando. */
export function sampleSessions(plan: Plan, today: string): WorkoutSession[] {
  const out: WorkoutSession[] = []
  const seed = [...plan.clientId].reduce((n, c) => n + c.charCodeAt(0), 0)
  for (let k = 1; k <= 21; k++) {
    const date = addDays(today, -k)
    const day = dayOfDate(plan, date)
    if (!day || (k * 7 + seed) % 11 === 0) continue
    const series: Record<string, SetLog[]> = {}
    for (const item of day.itens) {
      const kg = item.carga === undefined ? 0 : Math.max(2, item.carga - 2 - 2 * Math.floor(k / 8))
      series[item.id] = Array.from({ length: item.series }, () => ({ kg, reps: item.reps, feito: true }))
    }
    out.push({
      id: `ws-${plan.clientId}-${date}`, clientId: plan.clientId, dayId: day.id, data: `${date}T18:30:00`,
      duracaoMin: 45 + ((k * 3) % 11), series, dificuldade: 6 + (k % 3),
      nota: k === 9 ? 'Senti o ombro direito no press inclinado na 3.ª série. Baixei a carga.' : undefined,
    })
  }
  return out
}

export function sampleMetrics(clientId: string, assessments: Assessment[], today: string): BodyMetric[] {
  const peso = assessments.filter((a) => a.clientId === clientId && a.status === 'concluida' && a.antropo.peso).sort((a, b) => b.data.localeCompare(a.data))[0]?.antropo.peso
  if (!peso) return []
  return [[-28, 0.8], [-14, 0.4], [-3, 0]].map(([d, off]) => ({ id: `bm-${clientId}-${d}`, clientId, data: addDays(today, d), peso: Math.round((peso + off) * 10) / 10 }))
}

export function buildStudentDemo(clients: Client[], assessments: Assessment[], today: string) {
  const plans = clients.map((c) => samplePlan(c.id, today))
  return {
    plans,
    sessions: plans.flatMap((p) => sampleSessions(p, today)),
    metrics: clients.flatMap((c) => sampleMetrics(c.id, assessments, today)),
  }
}
