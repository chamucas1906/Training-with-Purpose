import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { Modal, PageHeader, Tag } from '../components/ui'
import ExerciseSheet from '../components/ExerciseSheet'
import ExerciseForm from '../components/ExerciseForm'
import { BODY_PART_PT, CATEGORY_PT, EQUIPMENT_PT, MUSCLE_GROUPS, SECONDARY_PT, lab } from '../data/catalogue/labels'
import type { Exercise, MediaRef } from '../data/catalogue/types'
import DemoPlayer from '../components/DemoPlayer'
import { EMPTY_QUERY, META, REPDB_ATTRIBUTION, REPDB_META, buildRows, filterRows, mediaCount, nameOf, resolveMedia, type Query } from '../lib/catalogue'
import notices from '../data/catalogue/THIRD_PARTY_NOTICES.md?raw'

const PAGE = 60
const SOURCES: [string, string][] = [['', 'Todas'], ['opengym', 'openGym (texto)'], ['repdb', 'RepDB (com ilustrações)']]
/** Miniatura: nas listas mostra só a posição inicial (sem animação). */
const thumb = (m: MediaRef | null): MediaRef | null => (m && m.kind === 'poses' ? { ...m, kind: 'image', peak: undefined } : m)
const fmt = (n: number) => n.toLocaleString('pt-PT').replace(/ /g, ' ')

export default function Exercicios() {
  const { catalogo, saveExercise, deleteExercise, toast } = useStore()
  const [q, setQ] = useState<Query>(EMPTY_QUERY)
  const [shown, setShown] = useState(PAGE)
  const [sel, setSel] = useState<string | null>(null)
  const [form, setForm] = useState<{ open: boolean; ex: Exercise | null }>({ open: false, ex: null })
  const [src, setSrc] = useState(false)
  const [view, setView] = useState<'lista' | 'cartoes'>('lista')

  const rows = useMemo(() => buildRows(catalogo.custom), [catalogo.custom])
  const list = useMemo(() => filterRows(rows, q), [rows, q])
  const selected = useMemo(() => rows.find((r) => r.ex.uid === sel)?.ex ?? null, [rows, sel])
  const set = (p: Partial<Query>) => { setQ((x) => ({ ...x, ...p })); setShown(PAGE) }
  const active = JSON.stringify(q) !== JSON.stringify(EMPTY_QUERY)
  const media = mediaCount(catalogo)
  const sel2 = 'field !w-auto min-w-[170px]'

  return (
    <div>
      <PageHeader n="07" title="Exercícios"
        sub={<>{fmt(rows.length)} exercícios · {fmt(media)} {media === 1 ? 'demonstração' : 'demonstrações'} · fontes openGym (texto) e RepDB (texto + ilustrações)</>}
        right={<><button className="btn-line" onClick={() => setSrc(true)}>Fontes e licenças</button><button className="btn-gold" onClick={() => setForm({ open: true, ex: null })}>[ + ] Novo exercício</button></>} />

      <div className="flex gap-3 items-center">
        <input aria-label="Pesquisar exercícios" className="field !w-[360px]" placeholder="Pesquisar (ex.: supino, remo)" value={q.text} autoFocus onChange={(e) => set({ text: e.target.value })} />
        <select aria-label="Grupo muscular" className={sel2} value={q.group} onChange={(e) => set({ group: e.target.value })}>
          <option value="">Músculo: todos</option>{MUSCLE_GROUPS.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
        </select>
        <select aria-label="Equipamento" className={sel2} value={q.equipment} onChange={(e) => set({ equipment: e.target.value })}>
          <option value="">Equipamento: todo</option>{Object.entries(EQUIPMENT_PT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select aria-label="Categoria" className={sel2} value={q.category} onChange={(e) => set({ category: e.target.value })}>
          <option value="">Categoria: todas</option>{Object.entries(CATEGORY_PT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div className="flex flex-wrap gap-1.5 mt-3 items-center">
        <span className="label mr-2">Fonte</span>
        {SOURCES.map(([k, v]) => <button key={k} className={`chip ${q.source === k ? 'chip-on' : ''}`} onClick={() => set({ source: k })}>{v}</button>)}
        {catalogo.custom.length > 0 && <button className={`chip ${q.source === 'manual' ? 'chip-on' : ''}`} onClick={() => set({ source: q.source === 'manual' ? '' : 'manual' })}>Só os meus</button>}
        <span className="label mx-2 ml-6">Vista</span>
        <button className={`chip ${view === 'lista' ? 'chip-on' : ''}`} onClick={() => setView('lista')}>Lista</button>
        <button className={`chip ${view === 'cartoes' ? 'chip-on' : ''}`} onClick={() => setView('cartoes')}>Cartões</button>
      </div>
      <div className="flex flex-wrap gap-1.5 mt-3 items-center">
        <span className="label mr-2">Zona</span>
        <button className={`chip ${!q.bodyPart ? 'chip-on' : ''}`} onClick={() => set({ bodyPart: '' })}>Todas</button>
        {Object.entries(BODY_PART_PT).map(([k, v]) => <button key={k} className={`chip ${q.bodyPart === k ? 'chip-on' : ''}`} onClick={() => set({ bodyPart: q.bodyPart === k ? '' : k })}>{v}</button>)}
        <label className="ml-auto flex items-center gap-2 cursor-pointer text-[13px] text-slate hover:text-off">
          <input type="checkbox" checked={q.withSecondary} onChange={(e) => set({ withSecondary: e.target.checked })} className="accent-[#8A6A1F]" />
          Incluir músculos secundários
        </label>
      </div>

      <div className="flex items-center justify-between mt-6 mb-2">
        <div className="label">{fmt(list.length)} {list.length === 1 ? 'resultado' : 'resultados'}{active && ` de ${fmt(rows.length)}`}</div>
        {active && <button className="font-mono text-[11.5px] uppercase tracking-[0.12em] text-slate hover:text-goldink" onClick={() => { setQ(EMPTY_QUERY); setShown(PAGE) }}>[×] Limpar filtros</button>}
      </div>

      {view === 'lista' ? (
        <div className="border-t hair">
          {list.slice(0, shown).map((r, i) => (
            <button key={r.ex.uid} onClick={() => setSel(r.ex.uid)} className="row-hover w-full text-left grid grid-cols-[36px_56px_1fr_190px_170px_150px] gap-4 items-center px-1 py-2 border-b hair">
              <span className="font-mono text-[11.5px] text-slate">{String(i + 1).padStart(2, '0')}</span>
              <DemoPlayer media={thumb(resolveMedia(r.ex.uid, catalogo))} alt="" size={56} compact />
              <span className="min-w-0"><span className="block truncate text-[14.5px]">{nameOf(r.ex)}</span>{r.ex.name['pt-PT'] && r.ex.name.en && <span className="block truncate text-slate text-[12.5px]">{r.ex.name.en}</span>}</span>
              <span>{r.ex.primaryMuscle ? <Tag tone="gold">{lab(SECONDARY_PT, r.ex.primaryMuscle)}</Tag> : <span className="text-slate">—</span>}</span>
              <span className="text-[13px] text-slate truncate">{r.ex.equipment ? lab(EQUIPMENT_PT, r.ex.equipment) : '—'}</span>
              <span className="text-[13px] text-slate truncate">{lab(CATEGORY_PT, r.ex.category)}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-5 gap-3 border-t hair pt-4">
          {list.slice(0, shown).map((r) => (
            <button key={r.ex.uid} onClick={() => setSel(r.ex.uid)} className="row-hover text-left border hair p-2.5 flex flex-col gap-2">
              <DemoPlayer media={resolveMedia(r.ex.uid, catalogo)} alt={nameOf(r.ex)} size={190} compact />
              <span className="block text-[13.5px] leading-snug min-h-[2.6em]">{nameOf(r.ex)}</span>
              <span className="flex items-center justify-between gap-2 text-[12px] text-slate"><span className="truncate">{r.ex.primaryMuscle ? lab(SECONDARY_PT, r.ex.primaryMuscle) : '—'}</span><span className="font-mono shrink-0">{r.ex.source === 'repdb' ? 'RepDB' : r.ex.source === 'manual' ? 'meu' : 'openGym'}</span></span>
            </button>
          ))}
        </div>
      )}
      {list.length === 0 && <div className="py-16 text-center"><div className="font-mono text-[28px] text-slate">[ ]</div><div className="text-slate mt-3">Nenhum exercício com estes filtros.</div></div>}
      {shown < list.length && (
        <div className="flex justify-center py-6"><button className="btn-line" onClick={() => setShown((s) => s + PAGE)}>Mostrar mais {Math.min(PAGE, list.length - shown)} →</button></div>
      )}

      <footer className="mt-10 pt-4 border-t hair text-[12.5px] text-slate">
        <a href="https://repdb.co" target="_blank" rel="noopener nofollow" className="hover:text-goldink underline underline-offset-2">{REPDB_ATTRIBUTION}</a> · ilustrações e textos RepDB usados dentro da app, ao abrigo da licença Free Tier.
      </footer>

      <ExerciseSheet ex={selected} onClose={() => setSel(null)}
        onEdit={(e) => { setSel(null); setForm({ open: true, ex: e }) }}
        onDelete={(e) => { deleteExercise(e.uid); setSel(null); toast('Exercício apagado') }} />
      {form.open && <ExerciseForm open initial={form.ex} onClose={() => setForm({ open: false, ex: null })}
        onSave={(e) => { saveExercise(e); setForm({ open: false, ex: null }); setSel(e.uid); toast('Exercício guardado') }} />}

      <Modal open={src} onClose={() => setSrc(false)} title="Fontes e licenças" n="07" width={760}>
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[['Exercícios openGym', fmt(META.counts.exercisesImported)], ['Texto MIT (ExerciseDB)', fmt(META.counts.byLicense['MIT'] ?? 0)], ['Texto AGPL-3.0 (openGym)', fmt(META.counts.byLicense['AGPL-3.0-only'] ?? 0)]].map(([k, v]) => (
            <div key={k} className="border hair p-3"><div className="label">{k}</div><div className="font-display text-[26px] mt-1">{v}</div></div>
          ))}
        </div>
        <div className="text-[13.5px] leading-relaxed space-y-2 mb-6">
          <p>Fonte: openGym, revisão <span className="font-mono text-[13px]">{META.source.revision.slice(0, 8)}</span>. Importado só o texto do catálogo; o código da app não foi usado.</p>
          <p><span className="text-goldink">Demonstrações: {fmt(media)}.</span> Os {fmt(META.media.excludedInSource.clips)} GIFs/animações do openGym pertencem à Gym visual e não podem ser reutilizados noutras apps. Não foram lidos nem copiados.</p>
          <p className="text-slate">{fmt(META.counts.variantDrawingsSkipped)} ficheiros da fonte são só desenhos de variante feminina, sem dados próprios, por isso não contam como exercícios. Nomes em pt-PT: {fmt(META.counts.withPtPtName)}. Descrições e passos: só em inglês.</p>
        </div>
        <div className="border hair p-4 mb-6">
          <div className="label mb-2">RepDB · Free Tier</div>
          <div className="grid grid-cols-3 gap-3 mb-3">
            {[['Exercícios', fmt(REPDB_META.counts.exercisesImported)], ['Início + pico', fmt(REPDB_META.counts.withPoses)], ['Pose única', fmt(REPDB_META.counts.withSingleImage)]].map(([k, v]) => (
              <div key={k}><div className="label">{k}</div><div className="font-display text-[22px] mt-0.5">{v}</div></div>
            ))}
          </div>
          <div className="text-[13.5px] leading-relaxed space-y-2">
            <p>Revisão <span className="font-mono text-[13px]">{REPDB_META.source.revision.slice(0, 7)}</span>. Texto em inglês (sem pt-PT) e ilustrações WebP usadas só dentro da app. {fmt(REPDB_META.counts.duplicateNamesWithOpenGym)} nomes coincidem com exercícios do openGym e não foram fundidos.</p>
            <p className="text-slate">Licença: uso comercial dentro de aplicações com atribuição ({REPDB_ATTRIBUTION}); proibido redistribuir como dataset ou API e usar as imagens em IA generativa. A pasta <span className="font-mono text-[12.5px]">premium-samples/</span> não é usada.</p>
          </div>
        </div>
        <div className="label mb-2">Avisos preservados (texto original)</div>
        <pre className="border hair p-4 text-[12.5px] leading-relaxed whitespace-pre-wrap font-mono text-off/80 max-h-[280px] overflow-y-auto">{notices}</pre>
      </Modal>
    </div>
  )
}
