import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { BUILTIN, OPENGYM, REPDB, REPDB_META, REPDB_ATTRIBUTION, EMPTY_QUERY, buildRows, filterRows, muscleIcon, nameOf, resolveMedia, EMPTY_LOCAL, primariesOf } from '../src/lib/catalogue'
import { BODY_PART_PT, CATEGORY_PT, EQUIPMENT_PT, SECONDARY_PT, TERM_GROUP } from '../src/data/catalogue/labels'

const root = path.resolve(__dirname, '..')
const pub = (u: string) => path.join(root, 'public', u)
const q = (p: Partial<typeof EMPTY_QUERY>) => ({ ...EMPTY_QUERY, ...p })

describe('catálogo RepDB: contagens e identidade', () => {
  it('708 exercícios importados', () => expect(REPDB.length).toBe(708))
  it('meta coincide com os dados', () => expect(REPDB_META.counts.exercisesImported).toBe(REPDB.length))
  it('uids únicos em todo o catálogo', () => expect(new Set(BUILTIN.map((e) => e.uid)).size).toBe(BUILTIN.length))
  it('uid = repdb:<id>', () => expect(REPDB.every((e) => e.uid === `repdb:${e.sourceId}`)).toBe(true))
  it('openGym continua intacto (5 632)', () => expect(OPENGYM.length).toBe(5632))
  it('todos têm nome EN e instruções', () => expect(REPDB.every((e) => e.name.en && (e.instructions.en?.length ?? 0) > 0)).toBe(true))
  it('licença e fonte de texto marcadas', () => expect(REPDB.every((e) => e.license === 'RepDB-Free' && e.textSource === 'repdb')).toBe(true))
})

describe('catálogo RepDB: vocabulário pt-PT', () => {
  it('zona com rótulo', () => expect(REPDB.filter((e) => !BODY_PART_PT[e.bodyPart])).toEqual([]))
  it('categoria com rótulo', () => expect(REPDB.filter((e) => !CATEGORY_PT[e.category])).toEqual([]))
  it('equipamento com rótulo (ou vazio)', () => expect(REPDB.filter((e) => e.equipment && !EQUIPMENT_PT[e.equipment])).toEqual([]))
  it('músculos com rótulo', () => {
    const bad = REPDB.flatMap((e) => [e.primaryMuscle, ...e.secondaryMuscles]).filter((m) => m && !SECONDARY_PT[m])
    expect(bad).toEqual([])
  })
  it('músculo principal pertence a um grupo de filtro', () => expect(REPDB.filter((e) => e.primaryMuscle && !TERM_GROUP[e.primaryMuscle]).map((e) => e.uid)).toEqual([]))
})

describe('catálogo RepDB: media', () => {
  const ms = REPDB.map((e) => resolveMedia(e.uid, EMPTY_LOCAL))
  it('todos os exercícios têm demonstração', () => expect(ms.every(Boolean)).toBe(true))
  it('523 com início+pico e 185 com pose única', () => {
    expect(ms.filter((m) => m?.kind === 'poses').length).toBe(523)
    expect(ms.filter((m) => m?.kind === 'image').length).toBe(185)
  })
  it('poses têm sempre pico', () => expect(ms.filter((m) => m?.kind === 'poses' && !m.peak)).toEqual([]))
  it('todas as imagens existem no disco', () => {
    const urls = ms.flatMap((m) => (m ? [m.url, m.peak].filter(Boolean) as string[] : []))
    expect(urls.filter((u) => !fs.existsSync(pub(u)))).toEqual([])
  })
  it('1 231 imagens e 29 ícones de músculo', () => {
    expect(fs.readdirSync(pub('/media/repdb/flat')).length).toBe(1231)
    expect(fs.readdirSync(pub('/media/repdb/muscles')).length).toBe(29)
  })
  it('ícone do músculo principal existe quando há ícone na pasta', () => {
    expect(fs.existsSync(pub(muscleIcon('hip flexors')))).toBe(true)
  })
  it('cada demonstração traz licença e atribuição', () => expect(ms.every((m) => m?.licence.includes('repdb.co'))).toBe(true))
  it('nada de premium-samples em produção', () => {
    expect(JSON.stringify(ms)).not.toContain('premium')
    expect(fs.existsSync(pub('/media/repdb/premium-samples'))).toBe(false)
  })
})

describe('pesquisa e filtros', () => {
  const rows = buildRows([])
  it('catálogo unificado: 6 340 linhas', () => expect(rows.length).toBe(5632 + 708))
  it('filtra por fonte', () => expect(filterRows(rows, q({ source: 'repdb' })).length).toBe(708))
  it('pesquisa EN encontra RepDB', () => expect(filterRows(rows, q({ text: 'arnold press', source: 'repdb' })).some((r) => r.ex.uid === 'repdb:arnold-press')).toBe(true))
  it('pesquisa ignora acentos e maiúsculas', () => expect(filterRows(rows, q({ text: 'SUPINO' })).length).toBeGreaterThan(0))
  it('filtro de músculo funciona para RepDB', () => {
    const r = filterRows(rows, q({ source: 'repdb', group: 'quadriceps' }))
    expect(r.length).toBe(124)
    expect(r.every((x) => x.ex.source === 'repdb')).toBe(true)
  })
  it('músculos principais múltiplos não aparecem como secundários', () => {
    const e = REPDB.find((x) => (x.sourceExtra?.primaryMuscles as string[]).length > 1)!
    expect(e.secondaryMuscles.includes(e.primaryMuscle)).toBe(false)
    expect(primariesOf(e).length).toBeGreaterThan(1)
  })
  it('nameOf cai para EN quando não há pt-PT', () => expect(nameOf(REPDB[0])).toBe(REPDB[0].name.en))
  it('atribuição RepDB definida', () => expect(REPDB_ATTRIBUTION).toBe('Exercise data by RepDB (repdb.co)'))
})
