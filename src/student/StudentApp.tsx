import { useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useStore } from '../store'
import DemoPlayer from '../components/DemoPlayer'
import { BUILTIN, nameOf, resolveMedia } from '../lib/catalogue'
import { MUSCLE_PT, SECONDARY_PT, lab } from '../data/catalogue/labels'
import { getTest, TESTS } from '../data/tests'
import { resultsFor } from '../lib/results'
import { addDays, ageFrom, fmtDate, fmtNum, isoDate, pad, secToMMSS } from '../lib/utils'
import { chartAxis, chartTooltip, L } from '../components/ui'
import type { Assessment, Client } from '../types'
import type { Exercise } from '../data/catalogue/types'
import type { Plan, PlanDay, PlanItem, SetLog, WorkoutSession } from './types'
import {
  bestRecord, bodyPoints, compare, dayOfDate, greeting, groupSessions, isoWeekday, lastLoads, planWeek,
  sessionStats, suggestedKg, weekCells, weekProgress, weekStart,
} from './logic'

// ───────────────────────── auxiliares ─────────────────────────
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const WD = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM']
const toD = (iso: string) => new Date(iso.length <= 10 ? iso + 'T00:00:00' : iso)
const dm = (iso: string) => `${toD(iso).getDate()} ${MES[toD(iso).getMonth()]}`
const nowIso = () => { const d = new Date(); return `${isoDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:00` }
const BUILTIN_EX = new Map(BUILTIN.map((e) => [e.uid, e]))

type Tab = 'hoje' | 'plano' | 'alimentacao' | 'evolucao' | 'perfil'
type View =
  | { v: 'tab'; tab: Tab }
  | { v: 'dia'; dayId: string }
  | { v: 'exercicio'; dayId: string; itemId: string; from?: 'treino' }
  | { v: 'treino'; dayId: string }
  | { v: 'concluido' }
  | { v: 'historico' }
  | { v: 'testes'; from?: string; to?: string }
  | { v: 'medidas' }
  | { v: 'avaliacoes' }

interface Draft { dayId: string; startedAt: number; idx: number; logs: Record<string, SetLog[]>; restEnd: number | null; leaving?: boolean }

interface Ctx {
  s: ReturnType<typeof useStore>
  client: Client
  plan?: Plan
  sessions: WorkoutSession[]
  done: Assessment[]
  today: string
  pt: string
  push: (v: View) => void
  replace: (v: View) => void
  back: () => void
  goTab: (t: Tab) => void
  draft: Draft | null
  setDraft: Dispatch<SetStateAction<Draft | null>>
}

const exOf = (c: Ctx, uid: string): Exercise | undefined => BUILTIN_EX.get(uid) ?? c.s.catalogo.custom.find((e) => e.uid === uid)
const exName = (c: Ctx, uid: string) => { const e = exOf(c, uid); const n = e ? nameOf(e) : uid; return n.charAt(0).toUpperCase() + n.slice(1) }
const rx = (it: PlanItem) => `${it.series} × ${it.reps}${it.unidade === 's' ? ' s' : ''}${it.porLado ? ' cada lado' : ''}`
const dayTitle = (d: PlanDay) => `Treino ${d.letra} · ${d.foco}`

function startWorkout(c: Ctx, day: PlanDay) {
  if (c.draft?.dayId !== day.id) {
    const logs: Record<string, SetLog[]> = {}
    for (const it of day.itens) {
      const kg = suggestedKg(it, c.sessions) ?? it.carga ?? 0
      logs[it.id] = Array.from({ length: it.series }, () => ({ kg, reps: it.reps, feito: false }))
    }
    c.setDraft({ dayId: day.id, startedAt: Date.now(), idx: 0, logs, restEnd: null })
  }
  c.push({ v: 'treino', dayId: day.id })
}

function primaryVal(c: Ctx, a: Assessment, testId: string): number | null {
  const t = getTest(testId)
  if (!t?.primary) return null
  const v = t.primary.get(resultsFor(a, testId), { idade: ageFrom(c.client.nascimento, new Date(a.data)), sexo: c.client.sexo, peso: a.antropo.peso, altura: a.antropo.altura })
  return v == null || isNaN(v) ? null : v
}
function fmtVal(testId: string, v: number | null) {
  const t = getTest(testId)
  if (v == null || !t?.primary) return '—'
  const u = t.primary.unit
  return u === 's' && v >= 60 ? secToMMSS(v) : `${fmtNum(v, Number.isInteger(v) ? 0 : 1)} ${u}`
}
function fmtDelta(testId: string, diff: number) {
  const t = getTest(testId)
  const u = t?.primary?.unit ?? ''
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : ''
  const a = Math.abs(diff)
  return `${sign}${u === 's' && a >= 60 ? secToMMSS(a) : fmtNum(a, Number.isInteger(a) ? 0 : 1)}${u && !(u === 's' && a >= 60) ? ' ' + u : ''}`
}
const deltaTone = (improved: boolean | null) => (improved === true ? 'text-goldink' : improved === false ? 'text-[#9A3412]' : 'text-slate')
/** Testes com resultado principal em pelo menos uma avaliação concluída, pela ordem do catálogo. */
function testsWithData(c: Ctx) {
  const ids = new Set<string>()
  for (const a of c.done) for (const id of [...a.bateria, ...Object.keys(a.resultados)]) if (primaryVal(c, a, id) != null) ids.add(id)
  return TESTS.filter((t) => ids.has(t.id)).map((t) => t.id)
}

// ───────────────────────── primitivas ─────────────────────────
const Kicker = ({ children }: { children: ReactNode }) => <div className="font-mono text-[12px] font-semibold uppercase tracking-[0.18em] text-goldink">{children}</div>
const Title = ({ children }: { children: ReactNode }) => <h1 className="font-display uppercase text-[34px] leading-none text-off mt-2">{children}</h1>
const Sub = ({ children }: { children: ReactNode }) => <p className="text-slate text-[15px] mt-2">{children}</p>
const Section = ({ children }: { children: ReactNode }) => <h2 className="font-mono text-[12px] font-semibold uppercase tracking-[0.18em] text-slate mt-7 mb-3">{children}</h2>
const Back = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button onClick={onClick} className="-ml-2 px-2 min-h-[44px] flex items-center text-[15px] font-semibold text-off"><span aria-hidden className="mr-1">‹</span>{label}</button>
)
const Box = ({ children, className = '' }: { children: ReactNode; className?: string }) => <div className={`rounded-[6px] bg-bone/60 p-4 ${className}`}>{children}</div>
const Note = ({ title, children }: { title: string; children: ReactNode }) => (
  <Box className="mt-5"><div className="font-mono text-[12px] font-semibold uppercase tracking-[0.18em] text-goldink">{title}</div><p className="text-[15px] text-off mt-2">{children}</p></Box>
)
const Cta = ({ children, onClick, disabled, variant = 'gold' }: { children: ReactNode; onClick: () => void; disabled?: boolean; variant?: 'gold' | 'line' }) => (
  <button onClick={onClick} disabled={disabled} className={`w-full min-h-[52px] rounded-[6px] text-[16px] font-semibold disabled:opacity-40 ${variant === 'gold' ? 'bg-gold text-ink' : 'border border-off/40 text-off'}`}>{children}</button>
)
const Footer = ({ children }: { children: ReactNode }) => <div className="shrink-0 border-t hair bg-white px-5 py-3">{children}</div>
const Row = ({ children, onClick, label }: { children: ReactNode; onClick: () => void; label?: string }) => (
  <button onClick={onClick} aria-label={label} className="w-full min-h-[56px] flex items-center gap-4 py-3 border-b hair text-left">{children}</button>
)
const Chev = () => <span aria-hidden className="ml-auto text-slate text-[20px]">›</span>
const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="mt-8 rounded-[6px] border border-dashed hair p-8 text-center">
    <div className="font-display uppercase text-[18px] text-off">{title}</div>
    {children && <p className="text-slate text-[14px] mt-2">{children}</p>}
  </div>
)

// ───────────────────────── Hoje (28) ─────────────────────────
function Hoje({ c }: { c: Ctx }) {
  const { plan, sessions, today } = c
  const cells = plan ? weekCells(plan, sessions, today) : []
  const prog = weekProgress(cells)
  const tc = cells.find((x) => x.today)
  const day = tc?.day
  const next = cells.find((x) => x.day && !x.done && x.date > today)
  const agendada = c.s.assessments.filter((a) => a.clientId === c.client.id && a.status === 'agendada').sort((a, b) => a.data.localeCompare(b.data))[0]
  const last = c.done[c.done.length - 1]
  const prev = c.done[c.done.length - 2]
  const hl = last ? [...new Set([...last.bateria, ...Object.keys(last.resultados)])].filter((id) => primaryVal(c, last, id) != null).slice(0, 2) : []
  const date = new Date().toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <>
      <Kicker>RC · HPPA</Kicker>
      <h1 className="font-display uppercase text-[34px] leading-none text-off mt-2">{greeting(new Date().getHours())}, {c.client.nome.split(' ')[0]}</h1>
      <Sub>{date.charAt(0).toUpperCase() + date.slice(1)}</Sub>

      {!plan ? <Empty title="Sem plano ainda">{c.pt} ainda não te atribuiu um plano de treino.</Empty> : (
        <div className="mt-6 rounded-[8px] bg-ink text-bone p-5">
          {day && !tc?.done ? (
            <>
              <div className="font-mono text-[12px] font-semibold uppercase tracking-[0.18em] text-gold">Treino de hoje</div>
              <div className="font-display uppercase text-[28px] leading-tight mt-2">{dayTitle(day)}</div>
              <p className="text-[15px] mt-2 text-bone/90">{day.itens.length} exercícios · cerca de {day.duracao} min</p>
              <button onClick={() => startWorkout(c, day)} className="mt-4 w-full min-h-[52px] rounded-[6px] bg-gold text-ink text-[16px] font-semibold">{c.draft?.dayId === day.id ? 'Continuar treino' : 'Começar treino'} →</button>
            </>
          ) : (
            <>
              <div className="font-mono text-[12px] font-semibold uppercase tracking-[0.18em] text-gold">{tc?.done ? 'Treino de hoje' : 'Hoje'}</div>
              <div className="font-display uppercase text-[28px] leading-tight mt-2">{tc?.done ? 'Concluído ✓' : 'Dia de descanso'}</div>
              <p className="text-[15px] mt-2 text-bone/90">{next?.day ? `Próximo: ${dayTitle(next.day)} · ${WD[next.weekday - 1].toLowerCase()} ${toD(next.date).getDate()}` : 'Sem mais treinos previstos esta semana.'}</p>
            </>
          )}
        </div>
      )}

      {plan && (
        <>
          <div className="flex items-baseline justify-between mt-7 mb-3">
            <h2 className="font-mono text-[12px] font-semibold uppercase tracking-[0.18em] text-slate">Esta semana</h2>
            <span className="text-[14px] text-slate">{prog.done} de {prog.planned} treinos feitos</span>
          </div>
          <ul className="grid grid-cols-7 gap-1 text-center">
            {cells.map((x) => {
              const st = x.done ? 'feito' : x.day ? (x.today ? 'hoje' : 'por fazer') : 'descanso'
              return (
                <li key={x.date} aria-label={`${WD[x.weekday - 1]} ${toD(x.date).getDate()}: ${x.day ? dayTitle(x.day) + ', ' + st : 'descanso'}`}>
                  <div aria-hidden className={`text-[12px] ${x.today ? 'font-bold text-off' : 'text-slate'}`}>{WD[x.weekday - 1]}</div>
                  <div aria-hidden className={`mx-auto mt-1 h-10 w-10 rounded-full flex items-center justify-center text-[14px] ${x.done ? 'bg-ink text-gold' : x.today && x.day ? 'border-2 border-gold text-off' : x.day ? 'border border-off/50 text-off' : 'bg-bone/70 text-slate'}`}>
                    {x.done ? '✓' : x.day ? toD(x.date).getDate() : '–'}
                  </div>
                </li>
              )
            })}
          </ul>
          <div className="mt-4 h-1 rounded-full bg-bone"><div className="h-full rounded-full bg-gold" style={{ width: `${prog.planned ? (prog.done / prog.planned) * 100 : 0}%` }} /></div>
        </>
      )}

      {agendada && (
        <Box className="mt-6 border hair bg-white">
          <div className="font-mono text-[12px] font-semibold uppercase tracking-[0.18em] text-slate">Próxima avaliação</div>
          <div className="text-[17px] font-semibold text-off mt-1">{dm(agendada.data)}, {agendada.data.slice(11, 16)} · com {c.pt}</div>
        </Box>
      )}

      {last && hl.length > 0 && (
        <>
          <div className="flex items-baseline justify-between mt-7 mb-3">
            <h2 className="font-mono text-[12px] font-semibold uppercase tracking-[0.18em] text-slate">Última avaliação · {dm(last.data)}</h2>
            <button onClick={() => c.push({ v: 'testes', to: last.id, from: prev?.id })} className="shrink-0 whitespace-nowrap text-[15px] font-semibold text-goldink min-h-[44px]">Ver resultados →</button>
          </div>
          <ul className="grid grid-cols-2 gap-3">
            {hl.map((id) => {
              const v = primaryVal(c, last, id)
              const cmp = prev ? compare(primaryVal(c, prev, id), v, getTest(id)!.primary!.better) : null
              return (
                <li key={id} className="rounded-[6px] border hair p-4">
                  <div className="text-[14px] text-slate">{getTest(id)!.nome}</div>
                  <div className="font-mono text-[22px] text-off mt-1 whitespace-nowrap">{fmtVal(id, v)}</div>
                  {cmp && cmp.diff !== 0 && <div className={`text-[14px] font-semibold ${deltaTone(cmp.improved)}`}>{cmp.diff > 0 ? '↑' : '↓'} {fmtDelta(id, Math.abs(cmp.diff)).replace('+', '')}</div>}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}

// ───────────────────────── Plano (29), Dia (30), Exercício (31) ─────────────────────────
function PlanoTab({ c }: { c: Ctx }) {
  const { plan, sessions, today } = c
  if (!plan) return (<><Kicker>RC · HPPA</Kicker><Title>O meu plano</Title><Empty title="Sem plano ainda">{c.pt} ainda não te atribuiu um plano.</Empty></>)
  const w = planWeek(plan, today)
  const cells = weekCells(plan, sessions, today).filter((x) => x.day)
  const start = weekStart(today)
  return (
    <>
      <Kicker>RC · HPPA</Kicker>
      <Title>O meu plano</Title>
      <Sub>{plan.nome} · semana {w.n} de {w.total}</Sub>
      <Section>Semana de {toD(start).getDate()} a {dm(addDays(start, 6))}</Section>
      <ul>
        {cells.map((x) => {
          const hoje = x.today && !x.done
          return (
            <li key={x.date}>
              <button onClick={() => c.push({ v: 'dia', dayId: x.day!.id })} className={`w-full min-h-[64px] flex items-center gap-4 text-left py-3 ${hoje ? 'rounded-[6px] bg-ink text-bone px-4 my-1' : 'border-b hair'}`}>
                <span className={`font-mono text-[14px] w-[64px] shrink-0 ${hoje ? 'text-gold' : 'text-slate'}`}>{WD[x.weekday - 1]} {toD(x.date).getDate()}</span>
                <span className="flex-1">
                  <span className="block text-[17px] font-semibold">{dayTitle(x.day!)}</span>
                  <span className={`block text-[14px] ${hoje ? 'text-bone/90' : 'text-slate'}`}>{x.day!.itens.length} exercícios{hoje ? ' · hoje' : ''}</span>
                </span>
                <span className={`text-[15px] font-semibold ${hoje ? 'text-gold' : x.done ? 'text-goldink' : 'text-slate'}`}>{x.done ? '✓ Feito' : hoje ? 'Abrir →' : x.date < today ? 'Não feito' : 'Por fazer'}</span>
              </button>
            </li>
          )
        })}
      </ul>
      {plan.nota && <Note title={`Nota do ${c.pt}`}>{plan.nota}</Note>}
      <ul className="flex flex-wrap gap-2 mt-5 text-[14px] text-off">
        <li className="rounded-full bg-bone/70 px-4 py-2">{dm(plan.inicio)} – {dm(addDays(plan.inicio, plan.semanas * 7 - 1))}</li>
        <li className="rounded-full bg-bone/70 px-4 py-2">{plan.dias.length} treinos por semana</li>
        {plan.extra && <li className="rounded-full bg-bone/70 px-4 py-2">{plan.extra}</li>}
      </ul>
      <div className="mt-6"><Cta variant="line" onClick={() => c.push({ v: 'historico' })}>Histórico de treinos</Cta></div>
    </>
  )
}

function Dia({ c, day }: { c: Ctx; day: PlanDay }) {
  const w = planWeek(c.plan!, c.today)
  return (
    <>
      <Back label="Plano" onClick={c.back} />
      <Kicker>Treino {day.letra} · semana {w.n}</Kicker>
      <Title>{day.foco}</Title>
      <Sub>{day.itens.length} exercícios · cerca de {day.duracao} min</Sub>
      <Note title="Aquecimento">{day.aquecimento}</Note>
      <Section>Exercícios</Section>
      <ul>
        {day.itens.map((it) => (
          <li key={it.id}>
            <Row onClick={() => c.push({ v: 'exercicio', dayId: day.id, itemId: it.id })} label={`${exName(c, it.uid)}, ${rx(it)}`}>
              <DemoPlayer media={resolveMedia(it.uid, c.s.catalogo)} alt="" size={64} compact />
              <span>
                <span className="block text-[17px] font-semibold text-off">{exName(c, it.uid)}</span>
                <span className="block text-[14px] text-slate">{rx(it)} · {it.descanso} s{it.carga !== undefined ? ` · ${it.carga} kg` : ''}</span>
              </span>
              <Chev />
            </Row>
          </li>
        ))}
      </ul>
    </>
  )
}

function ExercicioView({ c, day, item, from }: { c: Ctx; day: PlanDay; item: PlanItem; from?: 'treino' }) {
  const ex = exOf(c, item.uid)
  const idx = day.itens.findIndex((x) => x.id === item.id)
  const steps = ex ? (ex.instructions['pt-PT'] ?? ex.instructions.en ?? []) : []
  const inPt = !!ex?.instructions['pt-PT']
  const muscles = ex ? [lab(MUSCLE_PT, ex.primaryMuscle), ...(ex.secondaryMuscles?.[0] ? [lab(SECONDARY_PT, ex.secondaryMuscles[0])] : [])].filter(Boolean).join(' · ') : ''
  const loads = lastLoads(c.sessions, item.id)
  return (
    <>
      <Back label={from === 'treino' ? 'Treino' : `Treino ${day.letra}`} onClick={c.back} />
      <Kicker>Exercício {idx + 1} de {day.itens.length}</Kicker>
      <Title>{exName(c, item.uid)}</Title>
      {muscles && <Sub>{muscles}</Sub>}
      <div className="mt-5 flex justify-center"><DemoPlayer media={resolveMedia(item.uid, c.s.catalogo)} alt={exName(c, item.uid)} size={220} /></div>
      {ex && <p className="text-[12px] text-slate mt-2">Demonstração aproximada (início → pico) · {ex.textSource}</p>}
      <Box className="mt-5 flex items-center justify-between gap-3">
        <span className="font-mono text-[20px] text-off">{rx(item)}</span>
        <span className="text-[14px] text-slate">Descanso {item.descanso} s</span>
        {item.carga !== undefined && <span className="text-[15px] font-semibold text-goldink">Carga {item.carga} kg</span>}
      </Box>
      {item.nota && <Note title={`Nota do ${c.pt}`}>{item.nota}</Note>}
      {steps.length > 0 && (
        <>
          <Section>Como fazer</Section>
          <ol className="space-y-3">
            {steps.map((t, i) => <li key={i} className="flex gap-4 text-[15px] text-off"><span className="font-mono text-goldink w-4 shrink-0">{i + 1}</span><span>{t}</span></li>)}
          </ol>
          {!inPt && <p className="text-[12px] text-slate mt-3">Instruções em inglês: a fonte do catálogo ainda não tem tradução para português.</p>}
        </>
      )}
      {loads.length > 0 && (
        <>
          <Section>As tuas últimas cargas</Section>
          <ul>
            {loads.map((l) => (
              <li key={l.data} className="flex items-baseline gap-4 py-3 border-b hair">
                <span className="font-mono text-[14px] text-slate w-[64px]">{dm(l.data).toUpperCase()}</span>
                <span className="text-[17px] font-semibold text-off">{l.series} × {l.reps}</span>
                <span className="ml-auto text-[17px] font-semibold text-off">{l.kg > 0 ? `${fmtNum(l.kg, Number.isInteger(l.kg) ? 0 : 1)} kg` : 'peso corporal'}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

// ───────────────────────── Treino em curso (32) e concluído (33) ─────────────────────────
function Treino({ c, day }: { c: Ctx; day: PlanDay }) {
  const d = c.draft!
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 500); return () => window.clearInterval(t) }, [])
  const item = day.itens[d.idx]
  const sets = d.logs[item.id]
  const restLeft = d.restEnd ? Math.max(0, Math.ceil((d.restEnd - now) / 1000)) : 0
  const last = d.idx === day.itens.length - 1
  const showKg = item.unidade !== 's' && (item.carga !== undefined || sets.some((x) => x.kg > 0))
  const patch = (i: number, p: Partial<SetLog>) => c.setDraft((cur) => (cur ? { ...cur, logs: { ...cur.logs, [item.id]: cur.logs[item.id].map((x, j) => (j === i ? { ...x, ...p } : x)) } } : cur))
  const toggle = (i: number) => {
    const was = sets[i].feito
    patch(i, { feito: !was })
    if (!was) c.setDraft((cur) => (cur ? { ...cur, restEnd: Date.now() + item.descanso * 1000 } : cur))
  }
  const finishedSets = Object.values(d.logs).flat().filter((x) => x.feito).length
  const totalSets = Object.values(d.logs).flat().length
  const elapsed = Math.floor((now - d.startedAt) / 1000)
  const cols = showKg ? 'grid-cols-[32px_1fr_1fr_56px]' : 'grid-cols-[32px_1fr_56px]'
  return (
    <>
      <div className="flex items-center justify-between">
        <Back label="Terminar" onClick={() => c.setDraft((cur) => (cur ? { ...cur, leaving: true } : cur))} />
        <span className="font-mono text-[13px] tracking-[0.1em] text-slate">EXERCÍCIO {d.idx + 1} / {day.itens.length} · {secToMMSS(elapsed)}</span>
      </div>
      <div className="mt-1 h-1 rounded-full bg-bone" role="progressbar" aria-label="Progresso do treino" aria-valuemin={0} aria-valuemax={totalSets} aria-valuenow={finishedSets}>
        <div className="h-full rounded-full bg-gold" style={{ width: `${totalSets ? (finishedSets / totalSets) * 100 : 0}%` }} />
      </div>

      {d.leaving && (
        <Box className="mt-4 border hair bg-white">
          <p className="text-[16px] font-semibold text-off">Sair do treino?</p>
          <p className="text-[14px] text-slate mt-1">O que registaste até agora não fica guardado.</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Cta variant="line" onClick={() => c.setDraft((cur) => (cur ? { ...cur, leaving: false } : cur))}>Continuar</Cta>
            <Cta onClick={() => { c.setDraft(null); c.back() }}>Sair</Cta>
          </div>
        </Box>
      )}

      <div className="mt-4"><Kicker>{dayTitle(day)}</Kicker></div>
      <Title>{exName(c, item.uid)}</Title>
      <div className="mt-4 flex justify-center"><DemoPlayer media={resolveMedia(item.uid, c.s.catalogo)} alt={exName(c, item.uid)} size={150} compact /></div>
      <Box className="mt-4 flex items-center justify-between gap-3">
        <span className="font-mono text-[18px] text-off">{rx(item)}</span>
        <span className="text-[14px] text-slate">Descanso {item.descanso} s</span>
        {showKg && sets[0].kg > 0 && <span className="text-[14px] font-semibold text-goldink">Sugerido {sets[0].kg} kg</span>}
      </Box>

      {restLeft > 0 && (
        <div role="timer" aria-label="Tempo de descanso" className="mt-4 rounded-[8px] bg-ink text-bone p-4 flex items-center gap-3">
          <div className="flex-1">
            <div className="font-mono text-[12px] font-semibold uppercase tracking-[0.18em] text-gold">Descanso</div>
            <div className="font-mono text-[34px] leading-none mt-1">{pad(Math.floor(restLeft / 60))}:{pad(restLeft % 60)}</div>
          </div>
          <button onClick={() => c.setDraft((cur) => (cur ? { ...cur, restEnd: (cur.restEnd ?? Date.now()) + 15000 } : cur))} className="min-h-[48px] px-4 rounded-[6px] border border-bone/60 text-[15px] font-semibold">+15 s</button>
          <button onClick={() => c.setDraft((cur) => (cur ? { ...cur, restEnd: null } : cur))} className="min-h-[48px] px-4 rounded-[6px] bg-gold text-ink text-[15px] font-semibold">Saltar</button>
        </div>
      )}

      <div className={`mt-5 grid ${cols} gap-x-3 gap-y-2 items-center font-mono text-[12px] uppercase tracking-[0.14em] text-slate`}>
        <span>Série</span>{showKg && <span className="text-center">kg</span>}<span className="text-center">{item.unidade === 's' ? 'seg' : 'reps'}</span><span />
      </div>
      <ul className="mt-1 space-y-2">
        {sets.map((x, i) => (
          <li key={i} className={`grid ${cols} gap-x-3 items-center`}>
            <span className="font-mono text-[16px] text-slate">{i + 1}</span>
            {showKg && <input type="number" inputMode="decimal" step="0.5" min="0" aria-label={`Série ${i + 1}: carga em kg`} value={x.kg} onChange={(e) => patch(i, { kg: Number(e.target.value) })} className="field text-center font-mono text-[18px] min-h-[48px] rounded-[6px]" />}
            <input type="number" inputMode="numeric" min="0" aria-label={`Série ${i + 1}: ${item.unidade === 's' ? 'segundos' : 'repetições'}`} value={x.reps} onChange={(e) => patch(i, { reps: Number(e.target.value) })} className="field text-center font-mono text-[18px] min-h-[48px] rounded-[6px]" />
            <button onClick={() => toggle(i)} aria-pressed={x.feito} aria-label={`Série ${i + 1} feita`} className={`h-12 w-12 justify-self-end rounded-full border-2 flex items-center justify-center text-[18px] ${x.feito ? 'bg-ink border-ink text-gold' : 'border-off/60 text-slate'}`}>✓</button>
          </li>
        ))}
      </ul>
      <button onClick={() => c.push({ v: 'exercicio', dayId: day.id, itemId: item.id, from: 'treino' })} className="mt-5 min-h-[44px] text-[15px] font-semibold text-goldink">Ver instruções e nota do {c.pt} →</button>
    </>
  )
}

function Concluido({ c }: { c: Ctx }) {
  const d = c.draft
  const day = c.plan?.dias.find((x) => x.id === d?.dayId)
  const [ws] = useState<WorkoutSession | null>(() => (d && day ? { id: `ws-${c.client.id}-${Date.now()}`, clientId: c.client.id, dayId: day.id, data: nowIso(), duracaoMin: Math.max(1, Math.round((Date.now() - d.startedAt) / 60000)), series: d.logs } : null))
  const [dif, setDif] = useState<number>()
  const [nota, setNota] = useState('')
  const notaId = 'nota-treino'
  if (!ws || !day) return <Empty title="Sem treino para guardar"><button className="underline" onClick={() => c.goTab('hoje')}>Voltar ao início</button></Empty>
  const st = sessionStats(ws, day)
  const rec = bestRecord(ws, day, c.sessions)
  const recItem = rec ? day.itens.find((i) => i.id === rec.itemId) : undefined
  const stats: [string, string, string?][] = [
    ['Duração', `${ws.duracaoMin} min`], ['Séries', `${st.done} / ${st.total}`],
    ['Volume', `${fmtNum(st.volume, 0)} kg`], ['Recorde', rec ? `+${fmtNum(rec.delta, Number.isInteger(rec.delta) ? 0 : 1)} kg` : '—', recItem ? exName(c, recItem.uid) : undefined],
  ]
  const save = () => {
    c.s.saveSession({ ...ws, dificuldade: dif, nota: nota.trim() || undefined })
    c.setDraft(null)
    c.s.toast('Treino guardado')
    c.goTab('hoje')
  }
  return (
    <>
      <div className="mx-auto mt-4 h-[72px] w-[72px] rounded-full bg-ink text-gold flex items-center justify-center text-[32px]" aria-hidden>✓</div>
      <div className="mt-5"><Kicker>{dayTitle(day)}</Kicker></div>
      <Title>Treino concluído</Title>
      <Sub>Bom trabalho. O {c.pt} vê este registo.</Sub>
      <ul className="grid grid-cols-2 gap-3 mt-5">
        {stats.map(([k, v, extra]) => (
          <li key={k} className="rounded-[6px] border hair p-4">
            <div className="text-[14px] text-slate">{k}</div>
            <div className="font-mono text-[22px] text-off mt-1">{v}</div>
            {extra && <div className="text-[14px] font-semibold text-goldink">{extra}</div>}
          </li>
        ))}
      </ul>
      <div className="mt-6">
        <div id="dif-l" className="text-[15px] font-semibold text-off">Quão difícil foi? (1 a 10)</div>
        <div role="radiogroup" aria-labelledby="dif-l" className="mt-2 grid grid-cols-10 gap-1">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button key={n} role="radio" aria-checked={dif === n} onClick={() => setDif(n)} className={`min-h-[44px] rounded-[4px] border text-[16px] font-mono ${dif === n ? 'bg-ink text-gold border-ink' : 'border-off/30 text-off'}`}>{n}</button>
          ))}
        </div>
      </div>
      <div className="mt-6">
        <label htmlFor={notaId} className="text-[15px] font-semibold text-off block mb-2">Nota para o {c.pt}</label>
        <textarea id={notaId} rows={4} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Dores, dificuldades, o que correu bem…" className="field rounded-[6px] text-[16px]" />
      </div>
      <div className="mt-6"><Cta onClick={save}>Guardar treino</Cta></div>
    </>
  )
}

// ───────────────────────── Histórico (34) ─────────────────────────
function Historico({ c }: { c: Ctx }) {
  const plan = c.plan!
  const groups = groupSessions(c.sessions, c.today)
  const [sel, setSel] = useState<string | undefined>(groups[0]?.items[0]?.id)
  const cur = c.sessions.find((x) => x.id === sel)
  const curDay = plan.dias.find((x) => x.id === cur?.dayId)
  let planned = 0
  let did = 0
  for (let k = 1; k <= 28; k++) {
    const date = addDays(c.today, -k)
    const d = dayOfDate(plan, date)
    if (!d) continue
    planned++
    if (c.sessions.some((s) => s.dayId === d.id && s.data.slice(0, 10) === date)) did++
  }
  return (
    <>
      <Back label="Plano" onClick={c.back} />
      <Kicker>Histórico</Kicker>
      <Title>Treinos</Title>
      <Sub>{did} de {planned} feitos nas últimas 4 semanas</Sub>
      {groups.length === 0 && <Empty title="Ainda sem treinos registados">Quando guardares o primeiro treino, aparece aqui.</Empty>}
      {groups.map((g) => (
        <section key={g.label}>
          <Section>{g.label}</Section>
          <ul>
            {g.items.map((x) => {
              const d = plan.dias.find((y) => y.id === x.dayId)!
              const st = sessionStats(x, d)
              return (
                <li key={x.id}>
                  <button onClick={() => setSel(x.id)} aria-pressed={sel === x.id} className={`w-full min-h-[64px] flex items-center gap-4 text-left py-3 border-b hair ${sel === x.id ? 'bg-bone/50 -mx-2 px-2' : ''}`}>
                    <span className="font-mono text-[14px] text-slate w-[64px] shrink-0">{WD[isoWeekday(x.data) - 1]} {toD(x.data).getDate()}</span>
                    <span className="flex-1"><span className="block text-[17px] font-semibold text-off">{dayTitle(d)}</span><span className="block text-[14px] text-slate">{st.done}/{st.total} séries · {x.duracaoMin} min</span></span>
                    <span aria-hidden className="text-goldink">✓</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {cur && curDay && (
        <>
          <Section>{WD[isoWeekday(cur.data) - 1]} {toD(cur.data).getDate()} · Detalhe</Section>
          <table className="w-full text-[15px]">
            <thead><tr className="font-mono text-[12px] uppercase tracking-[0.14em] text-slate text-left"><th className="font-normal pb-2">Exercício</th><th className="font-normal pb-2 text-right">Séries</th></tr></thead>
            <tbody>
              {curDay.itens.map((it) => {
                const ss = (cur.series[it.id] ?? []).filter((x) => x.feito)
                return (
                  <tr key={it.id} className="border-t hair align-top">
                    <th scope="row" className="py-3 pr-3 text-left font-semibold text-off">{exName(c, it.uid)}</th>
                    <td className="py-3 text-right font-mono text-off">{ss.length ? `${ss.map((x) => (it.unidade === 's' ? `${x.reps} s` : x.kg > 0 ? x.kg : x.reps)).join(' · ')}${ss.some((x) => x.kg > 0) && it.unidade !== 's' ? ' kg' : ''}` : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {cur.nota && <Note title="A tua nota">{cur.nota}</Note>}
        </>
      )}
    </>
  )
}

// ───────────────────────── Evolução (35), Testes (36), Medidas (37), Avaliações (38) ─────────────────────────
function Spark({ pts, label }: { pts: { label: string; v: number; lbl: string }[]; label: string }) {
  if (pts.length < 2) return <p className="text-[14px] text-slate mt-4">Precisas de pelo menos dois registos para ver o gráfico.</p>
  return (
    <div role="group" aria-label={label} className="mt-3">
      <ResponsiveContainer width="100%" height={170}>
        <LineChart accessibilityLayer data={pts} margin={{ top: 22, right: 18, left: 18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="rgba(70,86,104,0.2)" />
          <XAxis dataKey="label" {...chartAxis} />
          <YAxis hide domain={['dataMin - 1', 'dataMax + 1']} />
          <Tooltip {...chartTooltip} formatter={(_v, _n, p) => [(p.payload as { lbl: string }).lbl, label]} />
          <Line type="linear" dataKey="v" stroke="#C9A961" strokeWidth={2.5} dot={{ r: 4, fill: '#0F1B2D', stroke: '#0F1B2D' }} activeDot={{ r: 6 }} isAnimationActive={false}>
            <LabelList dataKey="lbl" position="top" style={{ fontFamily: 'JetBrains Mono', fontSize: 12, fill: '#0F1B2D' }} />
          </Line>
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function EvolucaoTab({ c }: { c: Ctx }) {
  const [tab, setTab] = useState<'testes' | 'peso' | 'medidas'>('testes')
  const ids = testsWithData(c)
  const [feat, setFeat] = useState<string | undefined>(ids[0])
  const body = bodyPoints(c.s.metrics.filter((m) => m.clientId === c.client.id), c.s.assessments.filter((a) => a.clientId === c.client.id))
  const featId = feat ?? ids[0]
  const series = (id: string) => c.done.map((a) => ({ a, v: primaryVal(c, a, id) })).filter((x): x is { a: Assessment; v: number } => x.v != null)
  const tabs = [['testes', 'Testes'], ['peso', 'Peso'], ['medidas', 'Medidas']] as const
  const peso = body.filter((p) => p.peso != null)
  return (
    <>
      <Kicker>RC · HPPA</Kicker>
      <Title>A minha evolução</Title>
      <Sub>{c.done.length} {c.done.length === 1 ? 'avaliação' : 'avaliações'}{c.done[0] ? ` desde ${dm(c.done[0].data)}` : ''}</Sub>
      <div role="tablist" aria-label="Tipo de evolução" className="mt-5 grid grid-cols-3 rounded-[6px] bg-bone/70 p-1">
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-[44px] rounded-[4px] text-[16px] ${tab === k ? 'bg-white font-semibold text-off border hair' : 'text-slate'}`}>{l}</button>)}
      </div>

      {tab === 'testes' && (ids.length === 0 ? <Empty title="Ainda sem resultados">Depois da primeira avaliação, os teus testes aparecem aqui.</Empty> : featId && (
        <>
          <div className="mt-5 rounded-[6px] border hair p-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="feat" className="sr-only">Teste</label>
              <select id="feat" value={featId} onChange={(e) => setFeat(e.target.value)} className="field rounded-[6px] text-[17px] font-semibold min-h-[48px]">{ids.map((id) => <option key={id} value={id}>{getTest(id)!.nome}</option>)}</select>
              <span className="font-mono text-[28px] text-off whitespace-nowrap">{fmtVal(featId, series(featId).slice(-1)[0]?.v ?? null)}</span>
            </div>
            <Spark label={getTest(featId)!.nome} pts={series(featId).map(({ a, v }) => ({ label: dm(a.data).split(' ')[1].toUpperCase(), v, lbl: fmtVal(featId, v) }))} />
            {(() => { const s = series(featId); if (s.length < 2) return null; const cmp = compare(s[0].v, s[s.length - 1].v, getTest(featId)!.primary!.better); return cmp && cmp.diff !== 0 ? <p className={`text-[15px] font-semibold ${deltaTone(cmp.improved)}`}>{cmp.diff > 0 ? '↑' : '↓'} {fmtDelta(featId, Math.abs(cmp.diff)).replace('+', '')} desde a primeira avaliação</p> : null })()}
          </div>
          <Section>Outros resultados</Section>
          <ul>
            {ids.filter((id) => id !== featId).map((id) => {
              const s = series(id)
              const l = s[s.length - 1]
              const cmp = s.length > 1 ? compare(s[s.length - 2].v, l.v, getTest(id)!.primary!.better) : null
              return (
                <li key={id}>
                  <Row onClick={() => { setFeat(id); window.scrollTo({ top: 0 }) }} label={`Ver gráfico de ${getTest(id)!.nome}`}>
                    <span className="flex-1"><span className="block text-[17px] font-semibold text-off">{getTest(id)!.nome}</span><span className="block text-[14px] text-slate">{dm(l.a.data)}</span></span>
                    <span className="text-right"><span className="block font-mono text-[17px] font-semibold text-off">{fmtVal(id, l.v)}</span>{cmp && cmp.diff !== 0 && <span className={`block text-[14px] ${deltaTone(cmp.improved)}`}>{cmp.diff > 0 ? '↑' : '↓'} {fmtDelta(id, Math.abs(cmp.diff)).replace('+', '')}</span>}</span>
                    <Chev />
                  </Row>
                </li>
              )
            })}
          </ul>
        </>
      ))}

      {tab === 'peso' && (peso.length === 0 ? <Empty title="Ainda sem peso registado">Regista o teu peso para acompanhares a evolução.</Empty> : (
        <div className="mt-5 rounded-[6px] border hair p-4">
          <div className="flex items-baseline justify-between"><span className="text-[17px] font-semibold text-off">Peso corporal</span><span className="font-mono text-[24px] text-off">{fmtNum(peso[peso.length - 1].peso!, 1)} kg</span></div>
          <Spark label="Peso corporal" pts={peso.map((p) => ({ label: dm(p.data).toUpperCase(), v: p.peso!, lbl: `${fmtNum(p.peso!, 1)} kg` }))} />
          <ul className="mt-2">{[...peso].reverse().map((p, i) => <li key={p.data + i} className="flex justify-between py-2 border-t hair text-[14px]"><span className="text-slate">{fmtDate(p.data)} · {p.fonte === 'aluno' ? 'registado por ti' : 'avaliação'}</span><span className="font-mono text-off">{fmtNum(p.peso!, 1)} kg</span></li>)}</ul>
        </div>
      ))}

      {tab === 'medidas' && (() => {
        const rows: [string, 'gordura' | 'cintura' | 'anca' | 'braco' | 'coxa', string][] = [['Massa gorda', 'gordura', '%'], ['Cintura', 'cintura', 'cm'], ['Anca', 'anca', 'cm'], ['Braço', 'braco', 'cm'], ['Coxa', 'coxa', 'cm']]
        const have = rows.filter(([, k]) => body.some((p) => p[k] != null))
        return have.length === 0 ? <Empty title="Ainda sem medidas">Regista a cintura, anca, braço e coxa.</Empty> : (
          <ul className="mt-5">
            {have.map(([nome, k, u]) => {
              const s = body.filter((p) => p[k] != null)
              const l = s[s.length - 1][k]!
              const diff = s.length > 1 ? l - s[s.length - 2][k]! : 0
              return <li key={k} className="flex items-baseline gap-3 py-3 border-b hair"><span className="flex-1 text-[17px] font-semibold text-off">{nome}</span><span className="font-mono text-[17px] text-off">{fmtNum(l, 1)} {u}</span>{diff !== 0 && <span className="font-mono text-[14px] text-slate">{diff > 0 ? '+' : '−'}{fmtNum(Math.abs(diff), 1)}</span>}</li>
            })}
          </ul>
        )
      })()}

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Cta variant="line" onClick={() => c.push({ v: 'medidas' })}>Registar medidas</Cta>
        <Cta variant="line" onClick={() => c.push({ v: 'avaliacoes' })}>Avaliações</Cta>
      </div>
    </>
  )
}

function Testes({ c, from, to }: { c: Ctx; from?: string; to?: string }) {
  const last = c.done[c.done.length - 1]
  const toA = c.done.find((a) => a.id === to) ?? last
  const [toId, setToId] = useState(toA?.id)
  const [fromId, setFromId] = useState(from ?? c.done[Math.max(0, c.done.findIndex((a) => a.id === toA?.id) - 1)]?.id)
  const A = c.done.find((a) => a.id === fromId)
  const B = c.done.find((a) => a.id === toId)
  const ids = testsWithData(c).filter((id) => (A && primaryVal(c, A, id) != null) || (B && primaryVal(c, B, id) != null))
  return (
    <>
      <Back label="Evolução" onClick={c.back} />
      <Kicker>Avaliações</Kicker>
      <Title>Resultados dos testes</Title>
      {c.done.length === 0 ? <Empty title="Ainda sem avaliações concluídas" /> : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div><L>De</L><select value={fromId} onChange={(e) => setFromId(e.target.value)} className="field rounded-[6px] text-[17px] min-h-[48px]">{c.done.map((a) => <option key={a.id} value={a.id}>{dm(a.data)}</option>)}</select></div>
            <div><L>Para</L><select value={toId} onChange={(e) => setToId(e.target.value)} className="field rounded-[6px] text-[17px] min-h-[48px]">{c.done.map((a) => <option key={a.id} value={a.id}>{dm(a.data)}</option>)}</select></div>
          </div>
          <table className="w-full mt-5 text-[15px]">
            <thead><tr className="font-mono text-[12px] text-slate text-right"><th className="font-normal text-left pb-2">Teste</th><th className="font-normal pb-2">{A ? dm(A.data) : '—'}</th><th className="font-normal pb-2">{B ? dm(B.data) : '—'}</th><th className="font-normal pb-2">Δ</th></tr></thead>
            <tbody>
              {ids.map((id) => {
                const v1 = A ? primaryVal(c, A, id) : null
                const v2 = B ? primaryVal(c, B, id) : null
                const cmp = compare(v1, v2, getTest(id)!.primary!.better)
                return (
                  <tr key={id} className="border-t hair">
                    <th scope="row" className="py-3 pr-2 text-left font-semibold text-off">{getTest(id)!.nome}</th>
                    <td className="py-3 pl-2 text-right font-mono text-off whitespace-nowrap">{fmtVal(id, v1)}</td>
                    <td className="py-3 pl-2 text-right font-mono text-off whitespace-nowrap">{fmtVal(id, v2)}</td>
                    <td className={`py-3 pl-2 text-right font-mono font-semibold whitespace-nowrap ${deltaTone(cmp?.improved ?? null)}`}>{cmp ? fmtDelta(id, cmp.diff) : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <Note title="O que significa">Cada valor é comparado com a avaliação que escolheste. {c.pt} explica-te os resultados na sessão.</Note>
        </>
      )}
    </>
  )
}

function Medidas({ c }: { c: Ctx }) {
  const prev = bodyPoints(c.s.metrics.filter((m) => m.clientId === c.client.id), c.s.assessments.filter((a) => a.clientId === c.client.id))
  const lastPeso = [...prev].reverse().find((p) => p.peso != null)?.peso
  const [f, setF] = useState({ data: c.today, peso: lastPeso != null ? String(lastPeso) : '', gordura: '', cintura: '', anca: '', braco: '', coxa: '' })
  const n = (k: keyof typeof f) => (f[k].trim() === '' ? undefined : Number(f[k].replace(',', '.')))
  const nums = (['peso', 'gordura', 'cintura', 'anca', 'braco', 'coxa'] as const).map((k) => n(k))
  const invalid = nums.some((v) => v !== undefined && (!Number.isFinite(v) || v <= 0)) || nums.every((v) => v === undefined) || !f.data
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  const fld = (k: keyof typeof f, label: string, unit?: string) => (
    <div><L>{label}</L><div className="relative"><input type="text" inputMode="decimal" value={f[k]} placeholder="—" onChange={(e) => set(k, e.target.value)} className="field rounded-[6px] font-mono text-[18px] min-h-[48px] pr-10" />{unit && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[14px] text-slate pointer-events-none">{unit}</span>}</div></div>
  )
  return (
    <>
      <Back label="Evolução" onClick={c.back} />
      <Kicker>Medidas</Kicker>
      <Title>Registar medidas</Title>
      <Sub>Mede à mesma hora do dia e com a mesma fita para comparares bem.</Sub>
      <div className="mt-5 space-y-4">
        <div><L>Data</L><input type="date" value={f.data} max={c.today} onChange={(e) => set('data', e.target.value)} className="field rounded-[6px] font-mono text-[18px] min-h-[48px]" /></div>
        <div className="grid grid-cols-2 gap-3">{fld('peso', 'Peso', 'kg')}{fld('gordura', 'Massa gorda', '%')}</div>
        <div className="font-mono text-[12px] font-semibold uppercase tracking-[0.18em] text-slate pt-2">Perímetros (cm)</div>
        <div className="grid grid-cols-2 gap-3">{fld('cintura', 'Cintura')}{fld('anca', 'Anca')}{fld('braco', 'Braço dir.')}{fld('coxa', 'Coxa dir.')}</div>
      </div>
      <div className="mt-6"><Cta disabled={invalid} onClick={() => {
        c.s.addMetric({ id: `bm-${c.client.id}-${Date.now()}`, clientId: c.client.id, data: f.data, peso: n('peso'), massaGorda: n('gordura'), cintura: n('cintura'), anca: n('anca'), braco: n('braco'), coxa: n('coxa') })
        c.s.toast('Medidas guardadas')
        c.back()
      }}>Guardar</Cta></div>
      {invalid && <p className="text-[13px] text-slate mt-2 text-center">Preenche pelo menos um valor (números positivos).</p>}
    </>
  )
}

function Avaliacoes({ c }: { c: Ctx }) {
  const agendadas = c.s.assessments.filter((a) => a.clientId === c.client.id && a.status === 'agendada')
  return (
    <>
      <Back label="Evolução" onClick={c.back} />
      <Kicker>Avaliações</Kicker>
      <Title>Finalizadas</Title>
      {agendadas.map((a) => <Box key={a.id} className="mt-5 border hair bg-white"><div className="font-mono text-[12px] uppercase tracking-[0.18em] text-slate">Agendada</div><div className="text-[17px] font-semibold text-off mt-1">{dm(a.data)}, {a.data.slice(11, 16)}</div></Box>)}
      {c.done.length === 0 ? <Empty title="Ainda sem avaliações concluídas" /> : (
        <ul className="mt-4">
          {[...c.done].reverse().map((a) => {
            const i = c.done.findIndex((x) => x.id === a.id)
            return (
              <li key={a.id}>
                <Row onClick={() => c.push({ v: 'testes', to: a.id, from: c.done[Math.max(0, i - 1)].id })} label={`Ver resultados de ${fmtDate(a.data)}`}>
                  <span className="flex-1"><span className="block text-[17px] font-semibold text-off">{fmtDate(a.data)}</span><span className="block text-[14px] text-slate">{a.tipo === 'inicial' ? 'Avaliação inicial' : 'Reavaliação'} · {a.bateria.length} testes</span></span>
                  <Chev />
                </Row>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

// ───────────────────────── Perfil (40) ─────────────────────────
function Perfil({ c, onExit }: { c: Ctx; onExit: () => void }) {
  const ini = c.client.nome.split(' ').map((p) => p[0]).slice(0, 2).join('')
  return (
    <>
      <div className="flex items-center gap-4">
        <span aria-hidden className="h-[72px] w-[72px] shrink-0 rounded-full bg-bone flex items-center justify-center font-display text-[24px] text-off">{ini}</span>
        <div><h1 className="font-display uppercase text-[30px] leading-none text-off">{c.client.nome}</h1><p className="text-slate text-[15px] mt-1 break-all">{c.client.email}</p></div>
      </div>
      <Section>O meu treinador</Section>
      <div className="flex items-center gap-4 pb-4 border-b hair">
        <span aria-hidden className="h-12 w-12 rounded-full bg-bone flex items-center justify-center font-display text-[16px] text-off">{c.pt.slice(0, 1)}{c.s.settings.nome.split(' ').slice(-1)[0].slice(0, 1)}</span>
        <div><div className="text-[18px] font-semibold text-off">{c.s.settings.nome}</div><div className="text-[14px] text-slate">{c.s.settings.titulo}</div></div>
      </div>
      <Section>A minha conta</Section>
      <Row onClick={() => c.push({ v: 'avaliacoes' })}><span className="text-[18px] font-semibold text-off">Avaliações</span><Chev /></Row>
      <p className="text-[13px] text-slate mt-4">Mensalidade, relatórios em PDF e consentimentos chegam nas próximas fases.</p>
      <div className="mt-8"><Cta variant="line" onClick={onExit}>Terminar pré-visualização</Cta></div>
    </>
  )
}

// ───────────────────────── shell ─────────────────────────
const TABS: { k: Tab; l: string; i: string }[] = [
  { k: 'hoje', l: 'Hoje', i: '◉' }, { k: 'plano', l: 'Plano', i: '▤' }, { k: 'alimentacao', l: 'Alimentação', i: '◇' },
  { k: 'evolucao', l: 'Evolução', i: '↗' }, { k: 'perfil', l: 'Perfil', i: '○' },
]

export default function StudentApp({ clientId, onExit }: { clientId: string; onExit: () => void }) {
  const s = useStore()
  const client = s.clients.find((x) => x.id === clientId)
  const [stack, setStack] = useState<View[]>([{ v: 'tab', tab: 'hoje' }])
  const [draft, setDraft] = useState<Draft | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }) }, [stack])

  const today = isoDate(new Date())
  const plan = s.plans.find((p) => p.clientId === clientId)
  const sessions = useMemo(() => s.sessions.filter((x) => x.clientId === clientId), [s.sessions, clientId])
  const done = useMemo(() => s.assessments.filter((a) => a.clientId === clientId && a.status === 'concluida').sort((a, b) => a.data.localeCompare(b.data)), [s.assessments, clientId])

  if (!client) return <div className="p-8"><p>Cliente não encontrado.</p><button className="btn-gold mt-4" onClick={onExit}>Sair</button></div>

  const c: Ctx = {
    s, client, plan, sessions, done, today, pt: s.settings.nome.split(' ')[0], draft, setDraft,
    push: (v) => setStack((st) => [...st, v]),
    replace: (v) => setStack((st) => [...st.slice(0, -1), v]),
    back: () => setStack((st) => (st.length > 1 ? st.slice(0, -1) : st)),
    goTab: (t) => setStack([{ v: 'tab', tab: t }]),
  }
  const cur = stack[stack.length - 1]
  const dayOf = (id: string) => plan?.dias.find((d) => d.id === id)
  const showNav = cur.v === 'tab' || cur.v === 'historico'
  const activeTab: Tab = cur.v === 'tab' ? cur.tab : 'plano'

  let body: ReactNode
  let footer: ReactNode = null
  if (cur.v === 'tab') {
    body = cur.tab === 'hoje' ? <Hoje c={c} /> : cur.tab === 'plano' ? <PlanoTab c={c} /> : cur.tab === 'evolucao' ? <EvolucaoTab c={c} />
      : cur.tab === 'perfil' ? <Perfil c={c} onExit={onExit} />
      : (<><Kicker>RC · HPPA</Kicker><Title>Alimentação</Title><Empty title="Em breve">O registo de refeições e as recomendações do {c.pt} chegam numa próxima versão.</Empty></>)
  } else if (cur.v === 'dia' && dayOf(cur.dayId)) {
    const d = dayOf(cur.dayId)!
    body = <Dia c={c} day={d} />
    footer = <Footer><Cta onClick={() => startWorkout(c, d)}>{draft?.dayId === d.id ? 'Continuar treino' : 'Começar treino'}</Cta></Footer>
  } else if (cur.v === 'exercicio' && dayOf(cur.dayId)) {
    const d = dayOf(cur.dayId)!
    const it = d.itens.find((x) => x.id === cur.itemId)
    body = it ? <ExercicioView c={c} day={d} item={it} from={cur.from} /> : null
  } else if (cur.v === 'treino' && dayOf(cur.dayId) && draft) {
    const d = dayOf(cur.dayId)!
    const last = draft.idx === d.itens.length - 1
    body = <Treino c={c} day={d} />
    footer = (
      <Footer>
        <div className="flex gap-3">
          {draft.idx > 0 && <button onClick={() => setDraft((x) => (x ? { ...x, idx: x.idx - 1, restEnd: null } : x))} aria-label="Exercício anterior" className="min-h-[52px] min-w-[52px] rounded-[6px] border border-off/40 text-[20px]">‹</button>}
          <Cta onClick={() => (last ? c.replace({ v: 'concluido' }) : setDraft((x) => (x ? { ...x, idx: x.idx + 1, restEnd: null } : x)))}>{last ? 'Terminar treino' : 'Próximo exercício →'}</Cta>
        </div>
      </Footer>
    )
  } else if (cur.v === 'concluido') {
    body = <Concluido c={c} />
  } else if (cur.v === 'historico' && plan) {
    body = <Historico c={c} />
  } else if (cur.v === 'testes') {
    body = <Testes c={c} from={cur.from} to={cur.to} />
  } else if (cur.v === 'medidas') {
    body = <Medidas c={c} />
  } else if (cur.v === 'avaliacoes') {
    body = <Avaliacoes c={c} />
  } else {
    body = <Empty title="Ecrã indisponível"><button className="underline" onClick={() => c.goTab('hoje')}>Voltar ao início</button></Empty>
  }

  return (
    <div className="min-h-screen bg-[#E9E6E0] flex justify-center">
      <div className="student relative flex h-[100dvh] w-full max-w-[430px] flex-col bg-white md:border-x hair">
        <div className="shrink-0 flex items-center justify-between gap-3 bg-ink text-bone px-4 py-1 font-mono text-[12px] uppercase tracking-[0.12em]">
          <span>Pré-visualização · {client.nome}</span>
          <button onClick={onExit} className="min-h-[32px] px-2 underline">Sair</button>
        </div>
        <main id="student-main" ref={scroller} className="flex-1 overflow-y-auto px-5 pt-5 pb-8">{body}</main>
        {footer}
        {showNav && (
          <nav aria-label="Principal" className="shrink-0 grid grid-cols-5 border-t hair bg-white">
            {TABS.map((t) => (
              <button key={t.k} onClick={() => c.goTab(t.k)} aria-current={activeTab === t.k ? 'page' : undefined} className={`relative min-h-[60px] flex flex-col items-center justify-center gap-0.5 text-[13px] ${activeTab === t.k ? 'font-bold text-off' : 'text-slate'}`}>
                {activeTab === t.k && <span aria-hidden className="absolute left-2 right-2 top-0 h-[3px] bg-gold" />}
                <span aria-hidden className="text-[18px] leading-none">{t.i}</span>{t.l}
              </button>
            ))}
          </nav>
        )}
      </div>
    </div>
  )
}
