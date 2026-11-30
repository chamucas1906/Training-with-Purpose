import data from '../data/catalogue/exercises.json'
import meta from '../data/catalogue/catalogue.meta.json'
import registry from '../data/catalogue/media.registry.json'
import repdbData from '../data/catalogue/repdb.exercises.json'
import repdbMedia from '../data/catalogue/repdb.media.json'
import repdbMeta from '../data/catalogue/repdb.meta.json'
import type { CatalogueLocal, CatalogueMeta, Exercise, Lang, MediaRef, RepdbMeta } from '../data/catalogue/types'
import { TERM_GROUP } from '../data/catalogue/labels'

export const OPENGYM: Exercise[] = (data as { exercises: Exercise[] }).exercises
export const REPDB: Exercise[] = (repdbData as unknown as { exercises: Exercise[] }).exercises
export const BUILTIN: Exercise[] = [...OPENGYM, ...REPDB]
export const META = meta as unknown as CatalogueMeta
export const REPDB_META = repdbMeta as unknown as RepdbMeta
const BUILTIN_MEDIA: Record<string, MediaRef> = {
  ...(registry as { media: Record<string, MediaRef> }).media,
  ...(repdbMedia as { media: Record<string, MediaRef> }).media,
}
/** Ícone ilustrado de um músculo RepDB (termo canónico com espaços → ficheiro com hífenes). */
export const muscleIcon = (term: string) => `/media/repdb/muscles/${term.replace(/ /g, '-')}.webp`
export const REPDB_ATTRIBUTION = 'Exercise data by RepDB (repdb.co)'

export const EMPTY_LOCAL: CatalogueLocal = { custom: [], media: {} }

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
export const nameOf = (e: Exercise, lang: Lang = 'pt-PT') => e.name[lang] ?? e.name.en ?? e.sourceId
const collator = new Intl.Collator('pt', { sensitivity: 'base' })

export interface Row { ex: Exercise; hay: string; sort: string; primary: string; /** Todos os músculos principais (RepDB pode ter vários). */ allPrimary: Set<string>; secondary: Set<string> }

/** Músculos principais de um exercício: a lista completa da fonte quando existe, senão só o principal. */
export const primariesOf = (ex: Exercise): string[] => ((ex.sourceExtra?.primaryMuscles as string[] | undefined) ?? (ex.primaryMuscle ? [ex.primaryMuscle] : []))

const toRow = (ex: Exercise): Row => ({
  ex,
  hay: norm(`${ex.name['pt-PT'] ?? ''} ${ex.name.en ?? ''} ${ex.sourceId.replace(/-/g, ' ')}`),
  sort: nameOf(ex),
  primary: TERM_GROUP[ex.primaryMuscle] ?? ex.primaryMuscle,
  allPrimary: new Set(primariesOf(ex).map((m) => TERM_GROUP[m] ?? m)),
  secondary: new Set(ex.secondaryMuscles.map((m) => TERM_GROUP[m] ?? m)),
})

let builtinRows: Row[] | null = null
/** Índice em memória: construído uma vez para o catálogo importado; os exercícios manuais juntam-se por cima. */
export function buildRows(custom: Exercise[]): Row[] {
  builtinRows ??= BUILTIN.map(toRow).sort((a, b) => collator.compare(a.sort, b.sort))
  if (!custom.length) return builtinRows
  return [...builtinRows, ...custom.map(toRow)].sort((a, b) => collator.compare(a.sort, b.sort))
}

export interface Query { text: string; bodyPart: string; group: string; equipment: string; category: string; withSecondary: boolean; source: string }
export const EMPTY_QUERY: Query = { text: '', bodyPart: '', group: '', equipment: '', category: '', withSecondary: false, source: '' }

export function filterRows(rows: Row[], q: Query): Row[] {
  const tokens = norm(q.text).split(/\s+/).filter(Boolean)
  return rows.filter((r) => {
    const e = r.ex
    if (q.bodyPart && e.bodyPart !== q.bodyPart) return false
    if (q.equipment && e.equipment !== q.equipment) return false
    if (q.category && e.category !== q.category) return false
    if (q.source && e.source !== q.source) return false
    if (q.group && !r.allPrimary.has(q.group) && !(q.withSecondary && r.secondary.has(q.group))) return false
    return tokens.every((t) => r.hay.includes(t))
  })
}

/** Resolve a demonstração de um exercício. Registo do projeto primeiro, depois o do utilizador; null → placeholder. */
export function resolveMedia(uid: string, local: CatalogueLocal): MediaRef | null {
  return local.media[uid] ?? BUILTIN_MEDIA[uid] ?? null
}

export const mediaCount = (local: CatalogueLocal) => new Set([...Object.keys(BUILTIN_MEDIA), ...Object.keys(local.media)]).size
