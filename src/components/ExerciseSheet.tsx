import { useState } from 'react'
import { Drawer, GoldRule, Tag } from './ui'
import { useStore } from '../store'
import type { Exercise, MediaRef } from '../data/catalogue/types'
import { BODY_PART_PT, CATEGORY_PT, EQUIPMENT_PT, SECONDARY_PT, lab } from '../data/catalogue/labels'
import { nameOf, resolveMedia, muscleIcon, primariesOf, REPDB_ATTRIBUTION } from '../lib/catalogue'
import DemoPlayer from './DemoPlayer'

const DIFFICULTY_PT: Record<string, string> = { beginner: 'Iniciante', intermediate: 'Intermédio', advanced: 'Avançado' }
const NEEDS_PT: Record<string, string> = { bench: 'Banco', 'pull-up bar': 'Barra de elevações' }

function MediaBox({ ex }: { ex: Exercise }) {
  const { catalogo } = useStore()
  const m = resolveMedia(ex.uid, catalogo)
  return (
    <div className="shrink-0 w-[180px]">
      <DemoPlayer media={m} alt={nameOf(ex)} />
      {m?.kind === 'poses' && <div className="text-slate text-[12.5px] leading-snug mt-1.5">Início → pico. Aproximação visual com duas ilustrações, não é um vídeo do movimento.</div>}
    </div>
  )
}

function MediaEditor({ ex }: { ex: Exercise }) {
  const { catalogo, setMedia, toast } = useStore()
  const own = catalogo.media[ex.uid]
  const [open, setOpen] = useState(false)
  const [f, setF] = useState<MediaRef>(own ?? { kind: 'gif', url: '', licence: '' })
  const ok = f.url.trim() && f.licence.trim() && /^(https:\/\/|\/|\.\/)/.test(f.url.trim())
  return (
    <div className="mt-3 w-[180px]">
      {!open && <button className="font-mono text-[11.5px] uppercase tracking-[0.12em] text-slate hover:text-goldink" onClick={() => setOpen(true)}>{own ? '[ ] Alterar demonstração' : '[ ] Associar demonstração'}</button>}
      {open && (
        <div className="border hair p-3 space-y-2 w-[420px] -mr-[240px] relative z-10 bg-navy">
          <div className="text-slate text-[13px]">Só ficheiros de que tens licença ou autorização. Os GIFs do openGym (Gym visual) não podem ser usados.</div>
          <select className="field" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as MediaRef['kind'] })}>
            <option value="gif">GIF</option><option value="image">Imagem</option><option value="video">Vídeo</option>
          </select>
          <input className="field" placeholder="URL (https://… ou /caminho/local)" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} />
          <input className="field" placeholder="Licença / autorização (obrigatório)" value={f.licence} onChange={(e) => setF({ ...f, licence: e.target.value })} />
          <div className="flex gap-2">
            <button className="btn-gold" disabled={!ok} onClick={() => { setMedia(ex.uid, { ...f, url: f.url.trim(), licence: f.licence.trim() }); setOpen(false); toast('Demonstração associada') }}>Guardar</button>
            {own && <button className="btn-line" onClick={() => { setMedia(ex.uid, null); setOpen(false); toast('Demonstração removida') }}>Remover</button>}
            <button className="btn-ghost" onClick={() => setOpen(false)}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  )
}

const Fact = ({ k, children }: { k: string; children: React.ReactNode }) => (
  <div className="grid grid-cols-[130px_1fr] gap-3 py-2 border-b hair"><dt className="label pt-0.5">{k}</dt><dd className="text-[13.5px] flex flex-wrap gap-1.5">{children}</dd></div>
)

export default function ExerciseSheet({ ex, onClose, onEdit, onDelete }: { ex: Exercise | null; onClose: () => void; onEdit: (e: Exercise) => void; onDelete: (e: Exercise) => void }) {
  return (
    <Drawer open={!!ex} onClose={onClose} width={640}>
      {ex && <Body ex={ex} onEdit={onEdit} onDelete={onDelete} />}
    </Drawer>
  )
}

function Body({ ex, onEdit, onDelete }: { ex: Exercise; onEdit: (e: Exercise) => void; onDelete: (e: Exercise) => void }) {
  const pt = ex.name['pt-PT']
  const steps = ex.instructions['pt-PT'] ?? ex.instructions.en ?? []
  const stepsEn = !ex.instructions['pt-PT'] && !!ex.instructions.en
  const desc = ex.description['pt-PT'] ?? ex.description.en
  const descEn = !ex.description['pt-PT'] && !!ex.description.en
  const manual = ex.source === 'manual'
  return (
    <div className="p-8 pt-10">
      <div className="label">{ex.uid}</div>
      <h2 className="h-display text-[28px] leading-tight mt-2 pr-8">{nameOf(ex)}</h2>
      {pt && ex.name.en && <div className="text-slate text-[13px] mt-1">{ex.name.en}</div>}
      <GoldRule className="my-6" />
      <div className="flex gap-6">
        <div><MediaBox ex={ex} /><MediaEditor ex={ex} /></div>
        <dl className="flex-1 min-w-0">
          <Fact k="Zona">{lab(BODY_PART_PT, ex.bodyPart)}</Fact>
          <Fact k="Principal">{primariesOf(ex).length ? primariesOf(ex).map((m) => <span key={m} className="inline-flex items-center gap-1.5">{ex.source === 'repdb' && <img src={muscleIcon(m)} alt="" className="w-7 h-7 bg-white border hair" loading="lazy" />}<Tag tone="gold">{lab(SECONDARY_PT, m)}</Tag></span>) : <span className="text-slate">—</span>}</Fact>
          <Fact k="Secundários">{ex.secondaryMuscles.length ? ex.secondaryMuscles.map((m) => <Tag key={m} tone="dim">{lab(SECONDARY_PT, m)}</Tag>) : <span className="text-slate">—</span>}</Fact>
          <Fact k="Equipamento">{ex.equipment ? lab(EQUIPMENT_PT, ex.equipment) : <span className="text-slate">Não indicado</span>}</Fact>
          <Fact k="Categoria">{lab(CATEGORY_PT, ex.category)}</Fact>
          {ex.movementPattern && <Fact k="Padrão">{ex.movementPattern}</Fact>}
          {ex.difficulty && <Fact k="Dificuldade">{DIFFICULTY_PT[ex.difficulty] ?? ex.difficulty}</Fact>}
          {(ex.hold || ex.track) && <Fact k="Registo">{ex.hold ? 'Isométrico, registado por tempo' : 'Registado por distância'}</Fact>}
          {ex.needs && <Fact k="Requer">{ex.needs.map((n) => <Tag key={n}>{NEEDS_PT[n] ?? n}</Tag>)}</Fact>}
        </dl>
      </div>

      {desc && <section className="mt-8">
        <div className="label mb-2">Descrição{descEn && <span className="ml-2 text-goldink">EN</span>}</div>
        <p className="text-[14px] leading-relaxed">{desc}</p>
      </section>}

      <section className="mt-8">
        <div className="label mb-3">Execução{stepsEn && <span className="ml-2 text-goldink">EN</span>}</div>
        {steps.length ? (
          <ol className="space-y-3">
            {steps.map((s, i) => (
              <li key={i} className="grid grid-cols-[28px_1fr] gap-2 text-[14px] leading-relaxed"><span className="font-mono text-[12px] text-goldink pt-1">{String(i + 1).padStart(2, '0')}</span><span>{s}</span></li>
            ))}
          </ol>
        ) : <div className="text-slate text-[13px]">Sem instruções.</div>}
        {stepsEn && <p className="text-slate text-[13px] mt-4">Descrição e passos vêm da fonte em inglês. Só o nome tem tradução pt-PT; as instruções ainda não foram traduzidas nem revistas.</p>}
      </section>

      {(ex.tips?.en?.length ?? 0) > 0 && <section className="mt-8">
        <div className="label mb-3">Dicas<span className="ml-2 text-goldinkink">EN</span></div>
        <ul className="space-y-2">{ex.tips!.en!.map((t, i) => <li key={i} className="text-[14px] leading-relaxed grid grid-cols-[20px_1fr]"><span className="text-goldinkink">·</span><span>{t}</span></li>)}</ul>
      </section>}

      <GoldRule className="my-8" />
      <div className="flex items-end justify-between gap-4">
        <div className="text-slate text-[13px] leading-relaxed">
          {manual ? 'Exercício criado por ti.'
            : ex.source === 'repdb' ? <>Texto e ilustrações: {REPDB_ATTRIBUTION}, licença Free Tier (uso dentro da app).</>
            : ex.license === 'MIT' ? 'Texto: MIT · ExerciseDB v1 via hasaneyldrm/exercises-dataset, em openGym.'
              : 'Texto: AGPL-3.0 · openGym (Duarte Santos).'}
          <br />Referência: {ex.source} #{ex.sourceId}
        </div>
        {manual && <div className="flex gap-2 shrink-0"><button className="btn-line" onClick={() => onEdit(ex)}>Editar</button><button className="btn-ghost" onClick={() => onDelete(ex)}>Apagar</button></div>}
      </div>
    </div>
  )
}
