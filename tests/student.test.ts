import { describe, expect, it } from 'vitest'
import { bestRecord, compare, groupSessions, isoWeekday, lastLoads, planWeek, sessionStats, suggestedKg, weekCells, weekProgress, weekStart } from '../src/student/logic'
import { sampleSessions, samplePlan } from '../src/student/data'
import type { WorkoutSession } from '../src/student/types'

const TODAY = '2026-11-24' // terça-feira
const plan = samplePlan('RC-0001', TODAY)
const dayB = plan.dias.find((d) => d.id === 'd-ter')!
const b1 = dayB.itens[0] // agachamento goblet, 3 × 10, 12 kg

const session = (data: string, kg: number, reps = 10, n = 3, dayId = 'd-ter'): WorkoutSession => ({
  id: 's-' + data, clientId: 'RC-0001', dayId, data, duracaoMin: 50,
  series: { [b1.id]: Array.from({ length: n }, () => ({ kg, reps, feito: true })) },
})

describe('semana', () => {
  it('segunda-feira é o início da semana', () => {
    expect(isoWeekday(TODAY)).toBe(2)
    expect(weekStart(TODAY)).toBe('2026-11-23')
    expect(isoWeekday('2026-11-29')).toBe(7)
    expect(weekStart('2026-11-29')).toBe('2026-11-23')
  })

  it('plano na semana 2 de 4', () => {
    expect(planWeek(plan, TODAY)).toEqual({ n: 2, total: 4 })
    expect(planWeek(plan, '2027-03-01')).toEqual({ n: 4, total: 4 })
  })

  it('marca feito só o treino do dia certo e conta o progresso', () => {
    const cells = weekCells(plan, [session('2026-11-23T18:00:00', 10, 10, 3, 'd-seg')], TODAY)
    expect(cells.map((c) => c.day?.letra ?? '–')).toEqual(['A', 'B', '–', 'C', '–', 'A', '–'])
    expect(cells[0].done).toBe(true)
    expect(cells[1]).toMatchObject({ today: true, done: false })
    expect(weekProgress(cells)).toEqual({ done: 1, planned: 4 })
  })
})

describe('carga', () => {
  it('sem histórico usa a carga do plano', () => {
    expect(suggestedKg(b1, [])).toBe(12)
  })
  it('sobe 2 kg quando fez tudo na última vez', () => {
    expect(suggestedKg(b1, [session('2026-11-17T18:00:00', 10)])).toBe(12)
    expect(suggestedKg(b1, [session('2026-11-17T18:00:00', 12)])).toBe(14)
  })
  it('repete a carga quando ficou aquém', () => {
    expect(suggestedKg(b1, [session('2026-11-17T18:00:00', 12, 8)])).toBe(12)
    expect(suggestedKg(b1, [session('2026-11-17T18:00:00', 12, 10, 2)])).toBe(12)
  })
  it('não sugere carga em peso corporal', () => {
    const plank = dayB.itens.find((i) => i.unidade === 's')!
    expect(suggestedKg(plank, [])).toBeUndefined()
  })
  it('lastLoads devolve as mais recentes primeiro', () => {
    const rows = lastLoads([session('2026-11-03T18:00:00', 8), session('2026-11-17T18:00:00', 10), session('2026-11-10T18:00:00', 10)], b1.id)
    expect(rows.map((r) => r.data.slice(0, 10))).toEqual(['2026-11-17', '2026-11-10', '2026-11-03'])
    expect(rows[0]).toMatchObject({ series: 3, reps: 10, kg: 10 })
  })
})

describe('sessão', () => {
  it('estatísticas: séries feitas, total e volume', () => {
    const s = session('2026-11-24T18:00:00', 12)
    expect(sessionStats(s, dayB)).toEqual({ done: 3, total: 18, volume: 3 * 12 * 10 })
  })
  it('recorde só existe se já havia histórico e a carga subiu', () => {
    const now = session('2026-11-24T18:00:00', 14)
    expect(bestRecord(now, dayB, [session('2026-11-17T18:00:00', 12)])).toEqual({ itemId: b1.id, delta: 2 })
    expect(bestRecord(now, dayB, [])).toBeNull()
    expect(bestRecord(now, dayB, [session('2026-11-17T18:00:00', 14)])).toBeNull()
  })
})

describe('comparação de avaliações', () => {
  it('melhor = mais alto ou mais baixo, conforme o teste', () => {
    expect(compare(34, 36, 'higher')).toEqual({ diff: 2, improved: true })
    expect(compare(12, 10.5, 'lower')).toEqual({ diff: -1.5, improved: true })
    expect(compare(12, 13, 'lower')).toEqual({ diff: 1, improved: false })
    expect(compare(5, 5, 'higher')).toEqual({ diff: 0, improved: null })
    expect(compare(5, 7, 'range')).toEqual({ diff: 2, improved: null })
    expect(compare(null, 7, 'higher')).toBeNull()
  })
})

describe('histórico', () => {
  it('agrupa por semana', () => {
    const g = groupSessions([session('2026-11-23T18:00:00', 10), session('2026-11-19T18:00:00', 10), session('2026-11-05T18:00:00', 10)], TODAY)
    expect(g.map((x) => [x.label, x.items.length])).toEqual([['Esta semana', 1], ['Semana passada', 1], ['Antes', 1]])
  })
  it('demonstração: nunca cria sessão no dia de hoje nem fora do plano', () => {
    const s = sampleSessions(plan, TODAY)
    expect(s.length).toBeGreaterThan(5)
    expect(s.every((x) => x.data.slice(0, 10) < TODAY)).toBe(true)
    expect(s.every((x) => plan.dias.some((d) => d.id === x.dayId && d.weekday === isoWeekday(x.data)))).toBe(true)
    expect(sampleSessions(plan, TODAY)).toEqual(s)
  })
})
