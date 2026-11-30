#!/usr/bin/env node
// Importador do RepDB (free tier): texto + ilustrações WebP, para uso DENTRO da app.
//
//   node scripts/import-repdb.mjs --src <clone de RepDB/exercise-dataset> [--check]
//
// Escreve: src/data/catalogue/repdb.exercises.json, repdb.media.json, repdb.meta.json
//          public/media/repdb/flat/*.webp e public/media/repdb/muscles/*.webp
// Idempotente e determinístico (ordenado, sem datas). --check falha se a saída em disco diferir.
// Licença (LICENSE-DATA.md): uso em aplicações, com atribuição "Exercise data by RepDB (repdb.co)";
// sem redistribuir como dataset/API; sem IA generativa; premium-samples/ nunca é lido nem copiado.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'

const args = process.argv.slice(2)
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d }
const CHECK = args.includes('--check')
const SRC = arg('--src')
if (!SRC) { console.error('Uso: --src <clone de RepDB/exercise-dataset> [--check]'); process.exit(2) }
const src = path.resolve(SRC)
const OUT = path.resolve(arg('--out', 'src/data/catalogue'))
const PUB = path.resolve(arg('--pub', 'public/media/repdb'))

const problems = []
const say = (m) => problems.push(m)

const dataset = JSON.parse(fs.readFileSync(path.join(src, 'exercises.json'), 'utf8'))
const raw = [...dataset.exercises].sort((a, b) => (a.id < b.id ? -1 : 1))
if (new Set(raw.map((e) => e.id)).size !== raw.length) say('ids duplicados na fonte')

// Vocabulário: um valor sem rótulo pt-PT falha a importação (não se adivinha).
const labelsSrc = fs.readFileSync(path.join(OUT, 'labels.ts'), 'utf8')
const known = (key) => {
  const m = labelsSrc.match(new RegExp(`export const ${key}[^=]*=\\s*\\{([\\s\\S]*?)\\n\\}`))
  if (!m) return null
  return new Set([...m[1].matchAll(/^\s*(?:'([^']+)'|([a-zA-Z]+))\s*:/gm)].map((x) => x[1] || x[2]))
}
const vocab = { bodyPart: known('BODY_PART_PT'), equipment: known('EQUIPMENT_PT'), category: known('CATEGORY_PT'), muscle: new Set([...(known('MUSCLE_PT') ?? []), ...(known('SECONDARY_PT') ?? [])]) }
for (const [k, v] of Object.entries(vocab)) if (!v) say(`labels.ts sem mapa para ${k}`)

const sp = (s) => String(s).replace(/_/g, ' ')                     // pull_up_bar → pull up bar
const need = (set, v, what, id) => { if (v && set && !set.has(v)) say(`${id}: ${what} sem rótulo pt-PT: "${v}"`) }
const rev = execFileSync('git', ['-C', src, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()

const exercises = []
const media = {}
const copies = new Map()                                           // destino → origem
for (const e of raw) {
  const uid = `repdb:${e.id}`
  const bodyPart = sp(e.body_part)
  const primary = (e.primary_muscles ?? []).map(sp)
  const secondary = (e.secondary_muscles ?? []).map(sp)
  const equipment = e.equipment ? sp(e.equipment) : e.is_bodyweight ? 'body weight' : ''
  need(vocab.bodyPart, bodyPart, 'zona', e.id); need(vocab.category, e.category, 'categoria', e.id)
  need(vocab.equipment, equipment, 'equipamento', e.id)
  for (const m of [...primary, ...secondary]) need(vocab.muscle, m, 'músculo', e.id)
  exercises.push({
    uid, source: 'repdb', sourceId: e.id,
    name: { en: e.name_en }, description: { en: e.description_en }, instructions: { en: e.instructions_en ?? [] },
    tips: { en: e.tips_en ?? [] },
    bodyPart, primaryMuscle: primary[0] ?? '', secondaryMuscles: secondary,
    equipment, category: e.category, license: 'RepDB-Free', textSource: 'repdb',
    difficulty: e.difficulty, movementPattern: undefined,
    sourceExtra: { primaryMuscles: primary, forceType: e.force_type, mechanic: e.mechanic, goals: e.goals ?? [], tags: e.tags ?? [], unilateral: !!e.is_unilateral, bodyweight: !!e.is_bodyweight, met: e.met ?? null, variationGroup: e.variation_group ?? null, nameDe: e.name_de, nameEs: e.name_es },
  })
  const f = e.images?.flat ?? {}
  const cp = (rel) => { const to = `flat/${path.basename(rel)}`; copies.set(to, path.join(src, rel)); return `/media/repdb/${to}` }
  if (f.start && f.peak) media[uid] = { kind: 'poses', url: cp(f.start), peak: cp(f.peak), licence: 'RepDB free tier · Exercise data by RepDB (repdb.co)' }
  else if (f.main) media[uid] = { kind: 'image', url: cp(f.main), licence: 'RepDB free tier · Exercise data by RepDB (repdb.co)' }
  else say(`${e.id}: sem imagens`)
}
// Ícones de músculo (só os que existem na fonte)
const muscleDir = path.join(src, 'images', 'muscles')
const muscleIcons = fs.readdirSync(muscleDir).filter((f) => f.endsWith('.webp')).sort()
for (const f of muscleIcons) copies.set(`muscles/${f}`, path.join(muscleDir, f))
for (const [, from] of copies) if (!fs.existsSync(from)) say(`ficheiro em falta na fonte: ${from}`)
if (problems.length) { console.error(problems.slice(0, 40).join('\n') + (problems.length > 40 ? `\n… +${problems.length - 40}` : '')); process.exit(1) }

// Duplicados de nome EN face ao openGym (informativo; não se fundem)
let dup = []
try {
  const og = JSON.parse(fs.readFileSync(path.join(OUT, 'exercises.json'), 'utf8')).exercises
  const ogNames = new Set(og.map((x) => (x.name.en ?? '').toLowerCase().trim()))
  dup = exercises.filter((x) => ogNames.has(x.name.en.toLowerCase().trim())).map((x) => x.uid)
} catch { /* sem openGym importado */ }

const count = (k) => exercises.reduce((a, x) => ((a[x[k]] = (a[x[k]] ?? 0) + 1), a), {})
const sortKeys = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)))
const body = JSON.stringify({ exercises }, null, 1) + '\n'
const meta = {
  schema: 1,
  source: { id: 'repdb', repository: 'https://github.com/RepDB/exercise-dataset', revision: rev, license: 'RepDB Free Tier License v1.0', attribution: 'Exercise data by RepDB (repdb.co)' },
  counts: {
    exercisesImported: exercises.length,
    imagesFlat: [...copies.keys()].filter((k) => k.startsWith('flat/')).length,
    muscleIcons: muscleIcons.length,
    withPoses: Object.values(media).filter((m) => m.kind === 'poses').length,
    withSingleImage: Object.values(media).filter((m) => m.kind === 'image').length,
    byCategory: sortKeys(count('category')),
    duplicateNamesWithOpenGym: dup.length,
  },
  duplicateNamesWithOpenGym: dup,
  excluded: ['premium-samples/ (evaluation-only, proibido em produção)', 'images/equipment/', 'nomes e textos DE/ES (a app usa EN)'],
  contentSha256: crypto.createHash('sha256').update(body).digest('hex'),
}
const outputs = {
  'repdb.exercises.json': body,
  'repdb.media.json': JSON.stringify({ schema: 1, media }, null, 1) + '\n',
  'repdb.meta.json': JSON.stringify(meta, null, 1) + '\n',
}

let diff = 0
for (const [name, text] of Object.entries(outputs)) {
  const p = path.join(OUT, name)
  const cur = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null
  if (cur !== text) { diff++; if (!CHECK) fs.writeFileSync(p, text) ; else console.error(`difere: ${name}`) }
}
for (const [to, from] of [...copies].sort()) {
  const dest = path.join(PUB, to)
  const same = fs.existsSync(dest) && fs.statSync(dest).size === fs.statSync(from).size && fs.readFileSync(dest).equals(fs.readFileSync(from))
  if (!same) { diff++; if (!CHECK) { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(from, dest) } else console.error(`difere: ${to}`) }
}
if (CHECK) { if (diff) { console.error(`--check: ${diff} ficheiro(s) diferem`); process.exit(1) } console.log('--check: tudo igual') }
else console.log(`RepDB ${rev.slice(0, 7)}: ${exercises.length} exercícios, ${copies.size} ficheiros de imagem (${diff} escritos/atualizados)`)
