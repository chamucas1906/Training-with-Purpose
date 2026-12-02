import { addDays, daysBetween } from '../lib/utils'
import type { Assessment } from '../types'
import type { BodyMetric, Plan, PlanDay, PlanItem, WorkoutSession } from './types'

export interface BodyPoint { data: string; fonte: 'aluno' | 'avaliacao'; peso?: number; gordura?: number; cintura?: number; anca?: number; braco?: number; coxa?: number }

/** Medidas registadas pelo aluno + antropometria das avaliações concluídas, por ordem de data. */
export function bodyPoints(metrics: BodyMetric[], assessments: Assessment[]): BodyPoint[] {
  const m = metrics.map((x): BodyPoint => ({ data: x.data.slice(0, 10), fonte: 'aluno', peso: x.peso, gordura: x.massaGorda, cintura: x.cintura, anca: x.anca, braco: x.braco, coxa: x.coxa }))
  const a = assessments.filter((x) => x.status === 'concluida').map((x): BodyPoint => ({ data: x.data.slice(0, 10), fonte: 'avaliacao', peso: x.antropo.peso, gordura: x.antropo.gordura, cintura: x.antropo.cintura, anca: x.antropo.anca, braco: x.antropo.braco, coxa: x.antropo.coxa }))
  return [...m, ...a]
    .filter((p) => [p.peso, p.gordura, p.cintura, p.anca, p.braco, p.coxa].some((v) => v != null))
    .sort((x, y) => x.data.localeCompare(y.data))
}

const toDate = (iso: string) => new Date(iso.length <= 10 ? iso + 'T00:00:00' : iso)

/** 1 = segunda … 7 = domingo. */
export const isoWeekday = (iso: string) => toDate(iso).getDay() || 7
export const weekStart = (iso: string) => addDays(iso.slice(0, 10), 1 - isoWeekday(iso))
export const dayOfDate = (plan: Plan, iso: string): PlanDay | undefined => plan.dias.find((d) => d.weekday === isoWeekday(iso))

export function planWeek(plan: Plan, today: string) {
  const n = Math.floor(daysBetween(weekStart(plan.inicio), weekStart(today)) / 7) + 1
  return { n: Math.min(Math.max(n, 1), plan.semanas), total: plan.semanas }
}

export interface WeekCell { date: string; weekday: number; day?: PlanDay; done: boolean; today: boolean }

/** Os 7 dias da semana de `today`, com o treino previsto e se já foi feito. */
export function weekCells(plan: Plan, sessions: WorkoutSession[], today: string): WeekCell[] {
  const start = weekStart(today)
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i)
    const day = dayOfDate(plan, date)
    return {
      date, weekday: i + 1, day, today: date === today.slice(0, 10),
      done: !!day && sessions.some((s) => s.dayId === day.id && s.data.slice(0, 10) === date),
    }
  })
}

export const weekProgress = (cells: WeekCell[]) => ({
  done: cells.filter((c) => c.day && c.done).length,
  planned: cells.filter((c) => c.day).length,
})

const doneSets = (s: WorkoutSession, itemId: string) => (s.series[itemId] ?? []).filter((x) => x.feito)

export function sessionStats(s: WorkoutSession, day: PlanDay) {
  const total = day.itens.reduce((n, it) => n + it.series, 0)
  let done = 0
  let volume = 0
  for (const it of day.itens) for (const x of doneSets(s, it.id)) { done++; volume += x.kg * x.reps }
  return { done, total, volume }
}

export interface LoadRow { data: string; series: number; reps: number; kg: number }

/** Últimas sessões em que o exercício foi feito (mais recentes primeiro). */
export function lastLoads(sessions: WorkoutSession[], itemId: string, n = 3): LoadRow[] {
  return [...sessions]
    .sort((a, b) => b.data.localeCompare(a.data))
    .flatMap((s) => {
      const d = doneSets(s, itemId)
      if (!d.length) return []
      return [{ data: s.data, series: d.length, reps: Math.min(...d.map((x) => x.reps)), kg: Math.max(...d.map((x) => x.kg)) }]
    })
    .slice(0, n)
}

/** Carga sugerida: +2 kg se na última vez fez todas as séries e repetições; senão repete. */
export function suggestedKg(item: PlanItem, sessions: WorkoutSession[]): number | undefined {
  const last = lastLoads(sessions, item.id, 1)[0]
  if (!last) return item.carga
  if (last.kg <= 0) return undefined
  return last.series >= item.series && last.reps >= item.reps ? last.kg + 2 : last.kg
}

/** Maior subida de carga desta sessão face às anteriores (só exercícios que já tinham histórico). */
export function bestRecord(session: WorkoutSession, day: PlanDay, previous: WorkoutSession[]): { itemId: string; delta: number } | null {
  let best: { itemId: string; delta: number } | null = null
  for (const it of day.itens) {
    const now = Math.max(0, ...doneSets(session, it.id).map((x) => x.kg))
    const before = Math.max(0, ...previous.flatMap((p) => doneSets(p, it.id).map((x) => x.kg)))
    const delta = now - before
    if (before > 0 && delta > 0 && (!best || delta > best.delta)) best = { itemId: it.id, delta }
  }
  return best
}

/** Diferença entre duas avaliações. `improved` é null quando não há melhoria nem piora clara (igual, ou valor de referência). */
export function compare(from: number | null, to: number | null, better: 'higher' | 'lower' | 'range') {
  if (from == null || to == null) return null
  const diff = to - from
  const improved = better === 'range' || diff === 0 ? null : (better === 'higher') === diff > 0
  return { diff, improved }
}

export function groupSessions(sessions: WorkoutSession[], today: string) {
  const ws = weekStart(today)
  const prev = addDays(ws, -7)
  const g = { esta: [] as WorkoutSession[], passada: [] as WorkoutSession[], antes: [] as WorkoutSession[] }
  for (const s of [...sessions].sort((a, b) => b.data.localeCompare(a.data))) {
    const w = weekStart(s.data)
    if (w === ws) g.esta.push(s)
    else if (w === prev) g.passada.push(s)
    else g.antes.push(s)
  }
  return [
    { label: 'Esta semana', items: g.esta },
    { label: 'Semana passada', items: g.passada },
    { label: 'Antes', items: g.antes },
  ].filter((x) => x.items.length)
}

export const greeting = (hour: number) => (hour < 12 ? 'Bom dia' : hour < 20 ? 'Boa tarde' : 'Boa noite')
