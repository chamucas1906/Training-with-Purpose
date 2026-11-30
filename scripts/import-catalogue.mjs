#!/usr/bin/env node
// Importador do catálogo de exercícios (fonte: openGym, só dados de texto).
//
//   node scripts/import-catalogue.mjs --src <pasta openGym>/catalogue [--out src/data/catalogue] [--check]
//
// - Lê SÓ catalogue/exercises/*.json e catalogue/i18n/pt.json (nomes pt-PT) + NOTICE.md.
// - NUNCA lê, copia nem referencia catalogue/media (Gym visual, sem licença de reutilização).
// - Idempotente: a saída é determinística (ordenada, sem datas de execução). Correr duas vezes
//   produz ficheiros idênticos byte a byte; --check falha se a saída em disco diferir.
// - Os registos usam um esquema independente da fonte: uid = "<fonte>:<id na fonte>".
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'

const args = process.argv.slice(2)
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d }
const SRC = arg('--src')
const OUT = path.resolve(arg('--out', 'src/data/catalogue'))
const CHECK = args.includes('--check')
if (!SRC) { console.error('Uso: --src <pasta openGym>/catalogue'); process.exit(2) }
const src = path.resolve(SRC)
const exDir = path.join(src, 'exercises')
const repoRoot = path.resolve(src, '..')

const problems = []
const say = (m) => problems.push(m)

// Vocabulário controlado documentado em openGym scripts/catalogue/validate.mjs. Um valor novo
// não é adivinhado: falha a importação e acrescenta-se ao mapa de rótulos (src/data/catalogue/labels.ts).
const LABELS_FILE = path.join(OUT, 'labels.ts')
const labelsSrc = fs.existsSync(LABELS_FILE) ? fs.readFileSync(LABELS_FILE, 'utf8') : ''
const known = (key) => {
  const m = labelsSrc.match(new RegExp(`export const ${key}[^=]*=\\s*\\{([\\s\\S]*?)\\n\\}`))
  if (!m) return null
  return new Set([...m[1].matchAll(/^\s*(?:'([^']+)'|([a-zA-Z]+))\s*:/gm)].map((x) => x[1] || x[2]))
}
const vocab = {
  bodyPart: known('BODY_PART_PT'), equipment: known('EQUIPMENT_PT'), target: known('MUSCLE_PT'),
  category: known('CATEGORY_PT'),
}

const files = fs.readdirSync(exDir).filter((f) => f.endsWith('.json')).sort()
const raw = files.map((f) => {
  const e = JSON.parse(fs.readFileSync(path.join(exDir, f), 'utf8'))
  if (e.id !== f.slice(0, -5)) say(`${f}: id não corresponde ao nome do ficheiro`)
  return e
})
const byId = new Map(raw.map((e) => [e.id, e]))
if (byId.size !== raw.length) say('ids duplicados na fonte')

const pt = JSON.parse(fs.readFileSync(path.join(src, 'i18n', 'pt.json'), 'utf8'))

const own = raw.filter((e) => !e.variantOf)
const variants = raw.filter((e) => e.variantOf) // desenhos de outra figura: sem texto, só media → não são exercícios
for (const v of variants) if (!byId.has(v.variantOf) || byId.get(v.variantOf).variantOf) say(`${v.id}: variantOf inválido`)

const LICENSE = { opengym: 'AGPL-3.0-only', exercisedb: 'MIT' }

const exercises = own.map((e) => {
  for (const [k, field] of [['bodyPart', 'bodyPart'], ['equipment', 'equipment'], ['target', 'target'], ['category', 'category']]) {
    if (vocab[k] && !vocab[k].has(e[field])) say(`${e.id}: valor sem rótulo pt-PT em ${field}: "${e[field]}"`)
  }
  if (!LICENSE[e.textSource]) say(`${e.id}: textSource desconhecido "${e.textSource}"`)
  if (!e.name || !Array.isArray(e.instructions)) say(`${e.id}: registo incompleto`)
  const name = { en: e.name }
  if (pt[e.id]?.name) name['pt-PT'] = pt[e.id].name
  const r = {
    uid: `opengym:${e.id}`,
    source: 'opengym',
    sourceId: e.id,
    name,
    description: { en: e.description },
    instructions: { en: e.instructions },
    bodyPart: e.bodyPart,
    primaryMuscle: e.target,
    secondaryMuscles: e.secondaryMuscles,
    equipment: e.equipment,
    category: e.category,
    license: LICENSE[e.textSource],
    textSource: e.textSource,
  }
  if (e.machineKind) r.machineKind = e.machineKind
  if (e.needs) r.needs = e.needs
  if (e.hold) r.hold = true
  if (e.track) r.track = e.track
  // Metadados da fonte preservados sem perda (não usados pela app): ligações a variantes e mapa muscular.
  const extra = {}
  if (e.muscleMap) extra.muscleMap = e.muscleMap
  if (e.femaleVariant) extra.femaleVariant = e.femaleVariant
  if (e.maleVariant) extra.maleVariant = e.maleVariant
  if (Object.keys(extra).length) r.sourceExtra = extra
  return r
}).sort((a, b) => (a.uid < b.uid ? -1 : 1))

if (new Set(exercises.map((e) => e.uid)).size !== exercises.length) say('uid duplicado no resultado')
if (problems.length) { console.error(problems.slice(0, 50).join('\n')); console.error(`\n${problems.length} problema(s). Nada foi escrito.`); process.exit(1) }

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex')
const exercisesJson = JSON.stringify({ schema: 1, exercises }) + '\n'

let rev = 'desconhecido', revDate = null
try {
  rev = execFileSync('git', ['-C', repoRoot, 'rev-parse', 'HEAD']).toString().trim()
  revDate = execFileSync('git', ['-C', repoRoot, 'log', '-1', '--format=%cI']).toString().trim()
} catch { /* sem git */ }

const count = (arr, f) => arr.reduce((m, x) => { const k = f(x); m[k] = (m[k] || 0) + 1; return m }, {})
const sortObj = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)))

// Mesma duplicação de nomes na fonte: mantida (ids nunca se reutilizam), apenas reportada.
const nameGroups = {}
for (const e of exercises) (nameGroups[e.name.en] ||= []).push(e.sourceId)
const duplicateNames = Object.fromEntries(Object.entries(nameGroups).filter(([, v]) => v.length > 1).sort(([a], [b]) => (a < b ? -1 : 1)))

const meta = {
  schema: 1,
  source: {
    id: 'opengym', repository: 'https://github.com/DuarteSantos8/openGym', revision: rev, revisionDate: revDate,
    path: 'catalogue/exercises + catalogue/i18n/pt.json',
  },
  counts: {
    sourceFiles: raw.length,
    exercisesImported: exercises.length,
    variantDrawingsSkipped: variants.length,
    withPtPtName: exercises.filter((e) => e.name['pt-PT']).length,
    withPtPtInstructions: 0,
    byLicense: sortObj(count(exercises, (e) => e.license)),
    byTextSource: sortObj(count(exercises, (e) => e.textSource)),
    duplicateNameGroups: Object.keys(duplicateNames).length,
  },
  duplicateNames,
  languages: { name: ['en', 'pt-PT'], description: ['en'], instructions: ['en'] },
  media: {
    imported: 0,
    reason: 'Gym visual: reutilização proibida fora da app openGym (catalogue/media/NOTICE.md). Nada foi lido nem copiado.',
    excludedInSource: { stills: raw.length, clips: raw.length },
  },
  licenses: {
    'AGPL-3.0-only': 'Texto escrito para o openGym (copyright Duarte Santos). Ver THIRD_PARTY_NOTICES.md.',
    MIT: 'Texto originário de ExerciseDB v1 via hasaneyldrm/exercises-dataset (copyright Hasan Emir Yıldırım). Aviso preservado em THIRD_PARTY_NOTICES.md.',
  },
  contentSha256: sha(exercisesJson),
}
const metaJson = JSON.stringify(meta, null, 2) + '\n'

// Avisos de terceiros: copiados textualmente de NOTICE.md (secções do texto e da exclusão de media).
const notice = fs.readFileSync(path.join(repoRoot, 'NOTICE.md'), 'utf8')
const section = (title) => {
  const i = notice.indexOf(`## ${title}`)
  if (i < 0) { say(`NOTICE.md: secção "${title}" não encontrada`); return '' }
  const j = notice.indexOf('\n## ', i + 3)
  return notice.slice(i, j < 0 ? undefined : j).trimEnd()
}
const noticeOut = [
  '# Avisos de terceiros — catálogo de exercícios',
  '',
  `Origem: ${meta.source.repository} @ ${rev}`,
  'openGym — Copyright (C) 2026 Duarte Santos. O código do openGym (AGPL-3.0) NÃO foi importado.',
  'Secções abaixo copiadas textualmente de NOTICE.md do openGym.',
  '',
  section('Exercise media (stills and animations)'),
  '',
  section('Exercise text (names, muscles, descriptions, instructions)'),
  '',
].join('\n')
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }

const outputs = { 'exercises.json': exercisesJson, 'catalogue.meta.json': metaJson, 'THIRD_PARTY_NOTICES.md': noticeOut }
fs.mkdirSync(OUT, { recursive: true })
let changed = 0
for (const [name, content] of Object.entries(outputs)) {
  const p = path.join(OUT, name)
  const prev = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null
  if (prev === content) { console.log(`= ${name} (sem alterações)`); continue }
  changed++
  if (CHECK) { console.error(`≠ ${name} difere do que está em disco`); continue }
  fs.writeFileSync(p, content)
  console.log(`+ ${name} (${(content.length / 1024).toFixed(0)} KB)`)
}
console.log(`\nFicheiros na fonte: ${raw.length} | exercícios importados: ${exercises.length} | variantes (só desenho) ignoradas: ${variants.length}`)
console.log(`Licenças: ${JSON.stringify(meta.counts.byLicense)} | nomes pt-PT: ${meta.counts.withPtPtName} | media importada: 0`)
if (CHECK && changed) process.exit(1)
