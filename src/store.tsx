import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { Assessment, Client, Settings } from './types'
import { ASSESSMENTS, CLIENTS, DEFAULT_SETTINGS } from './data/mock'
import { ageFrom, isoDate, pad } from './lib/utils'
import type { BodyMetric, Plan, WorkoutSession } from './student/types'
import { buildStudentDemo } from './student/data'
import type { EngineInput } from './engine/recommend'
import type { CatalogueLocal, Exercise, MediaRef } from './data/catalogue/types'
import { EMPTY_LOCAL } from './lib/catalogue'

export type Page = 'dashboard' | 'clientes' | 'cliente' | 'avaliacoes' | 'avaliacao' | 'motor' | 'execucao' | 'evolucao' | 'relatorios' | 'definicoes' | 'perfil' | 'exercicios'
export interface Route { page: Page; id?: string; tab?: string }

interface Data {
  clients: Client[]; assessments: Assessment[]; settings: Settings; catalogo: CatalogueLocal
  // Modo aluno (Fase 1: dados de demonstração; a Fase 3 troca isto por Supabase)
  plans: Plan[]; sessions: WorkoutSession[]; metrics: BodyMetric[]
}
type SaveState = { state: 'idle' | 'saving' | 'saved'; at?: string }

interface Store extends Data {
  route: Route
  nav: (r: Route) => void
  upsertClient: (c: Client) => void
  upsertAssessment: (a: Assessment, silent?: boolean) => void
  deleteAssessment: (id: string) => void
  setSettings: (s: Settings) => void
  saveSession: (s: WorkoutSession) => void
  addMetric: (m: BodyMetric) => void
  /** Id do cliente cujo modo aluno está a ser pré-visualizado (null = modo PT). Não é persistido. */
  studentPreview: string | null
  setStudentPreview: (clientId: string | null) => void
  saveExercise: (e: Exercise) => void
  deleteExercise: (uid: string) => void
  setMedia: (uid: string, m: MediaRef | null) => void
  reset: () => void
  save: SaveState
  toast: (msg: string) => void
  toasts: { id: number; msg: string }[]
  nextClientId: () => string
  nextAssessmentId: (clientId: string) => string
}

const KEY = 'rc-hppa-v3'
const Ctx = createContext<Store>(null as unknown as Store)

const initial = (): Data => ({
  clients: CLIENTS, assessments: ASSESSMENTS, settings: DEFAULT_SETTINGS, catalogo: EMPTY_LOCAL,
  ...buildStudentDemo(CLIENTS, ASSESSMENTS, isoDate(new Date())),
})
// Estado antigo (sem `catalogo`) continua válido: o que falta vem dos valores por omissão.
function load(): Data | null {
  try { const raw = localStorage.getItem(KEY); return raw ? { ...initial(), ...JSON.parse(raw) } : null } catch { return null }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data>(() => load() ?? initial())
  const [route, setRoute] = useState<Route>({ page: 'dashboard' })
  const [save, setSave] = useState<SaveState>({ state: 'idle' })
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([])
  const [studentPreview, setStudentPreview] = useState<string | null>(() => new URLSearchParams(window.location.search).get('aluno'))
  const timer = useRef<number>()

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(data)) } catch { /* sem armazenamento */ } }, [data])

  const markSaving = useCallback(() => {
    setSave({ state: 'saving' })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setSave({ state: 'saved', at: new Date().toISOString() }), 650)
  }, [])

  const toast = useCallback((msg: string) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, msg }])
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  const store = useMemo<Store>(() => ({
    ...data, route, save, toasts, toast, studentPreview, setStudentPreview,
    saveSession: (s) => setData((d) => ({ ...d, sessions: d.sessions.some((x) => x.id === s.id) ? d.sessions.map((x) => (x.id === s.id ? s : x)) : [...d.sessions, s] })),
    addMetric: (m) => setData((d) => ({ ...d, metrics: [...d.metrics, m] })),
    nav: (r) => { setRoute(r); document.getElementById('main')?.scrollTo({ top: 0 }) },
    upsertClient: (c) => { setData((d) => ({ ...d, clients: d.clients.some((x) => x.id === c.id) ? d.clients.map((x) => (x.id === c.id ? c : x)) : [...d.clients, c] })); markSaving() },
    upsertAssessment: (a, silent) => {
      const stamped = { ...a, atualizadoEm: new Date().toISOString() }
      setData((d) => ({ ...d, assessments: d.assessments.some((x) => x.id === a.id) ? d.assessments.map((x) => (x.id === a.id ? stamped : x)) : [...d.assessments, stamped] }))
      if (!silent) markSaving()
    },
    deleteAssessment: (id) => setData((d) => ({ ...d, assessments: d.assessments.filter((a) => a.id !== id) })),
    setSettings: (s) => { setData((d) => ({ ...d, settings: s })); markSaving() },
    saveExercise: (e) => { setData((d) => ({ ...d, catalogo: { ...d.catalogo, custom: d.catalogo.custom.some((x) => x.uid === e.uid) ? d.catalogo.custom.map((x) => (x.uid === e.uid ? e : x)) : [...d.catalogo.custom, e] } })); markSaving() },
    deleteExercise: (uid) => { setData((d) => ({ ...d, catalogo: { custom: d.catalogo.custom.filter((x) => x.uid !== uid), media: Object.fromEntries(Object.entries(d.catalogo.media).filter(([k]) => k !== uid)) } })); markSaving() },
    setMedia: (uid, m) => { setData((d) => { const media = { ...d.catalogo.media }; if (m) media[uid] = m; else delete media[uid]; return { ...d, catalogo: { ...d.catalogo, media } } }); markSaving() },
    // Repor demonstração não apaga exercícios manuais nem demonstrações associadas: não são dados de demonstração.
    reset: () => { setData((d) => ({ ...initial(), catalogo: d.catalogo })); setRoute({ page: 'dashboard' }) },
    nextClientId: () => {
      const n = Math.max(0, ...data.clients.map((c) => parseInt(c.id.split('-')[1]) || 0)) + 1
      return `RC-${pad(n, 4)}`
    },
    nextAssessmentId: (clientId) => {
      const cn = parseInt(clientId.split('-')[1]) || 0
      const n = data.assessments.filter((a) => a.clientId === clientId).length + 1
      let id = `AV-${pad(cn, 2)}${pad(n, 2)}`
      while (data.assessments.some((a) => a.id === id)) id = id + 'b'
      return id
    },
  }), [data, route, save, toasts, toast, markSaving, studentPreview])

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export const useStore = () => useContext(Ctx)

export const clientAssessments = (s: Data, clientId: string) =>
  s.assessments.filter((a) => a.clientId === clientId).sort((a, b) => a.data.localeCompare(b.data))

export const lastDone = (s: Data, clientId: string) => clientAssessments(s, clientId).filter((a) => a.status === 'concluida').pop()

export const openDraft = (s: Data, clientId: string) => clientAssessments(s, clientId).filter((a) => a.status !== 'concluida').pop()

export function engineInputFrom(c: Client, a: Assessment | undefined, s: Settings): EngineInput {
  const ref = a ? new Date(a.data) : new Date()
  return {
    idade: ageFrom(c.nascimento, ref),
    sexo: c.sexo,
    experiencia: a?.historico.experiencia ?? c.experiencia,
    objetivo: a?.objetivos.principal ?? c.objetivo,
    secundarios: a?.objetivos.secundarios ?? c.objetivosSec,
    saude: a?.saude.health ?? c.saude,
    lesoes: a?.saude.lesoes ?? c.lesoes,
    equipamento: s.equipamento,
    tempo: a?.tempoDisponivel ?? s.tempoPadrao,
  }
}

export function newAssessmentFor(c: Client, id: string, prev: Assessment | undefined, tempo: number): Assessment {
  return {
    id, clientId: c.id, data: new Date().toISOString(), tipo: prev ? 'reavaliacao' : 'inicial', status: 'rascunho',
    historico: { experiencia: c.experiencia, modalidades: c.modalidades, anosTreino: c.anosTreino, freqSemanal: c.freqSemanal, notas: '' },
    objetivos: { principal: c.objetivo, secundarios: c.objetivosSec, motivacao: 7, prazo: '', notas: '' },
    saude: { health: { ...c.saude }, lesoes: [...c.lesoes], notas: c.notasSaude },
    estilo: { ...(prev?.estilo ?? { alimentacao: '', notas: '' }) },
    antropo: prev?.antropo.altura ? { altura: prev.antropo.altura } : {},
    tempoDisponivel: tempo, bateria: [], resultados: {}, obs: {},
    sintese: { fortes: [], desenvolver: [], notas: '' },
    plano: { reavaliacao: '', servico: c.comercial.servico, frequencia: '', proximaAcao: '', notas: '' },
    atualizadoEm: new Date().toISOString(),
  }
}
