import { useState } from 'react'
import { Modal } from './ui'
import type { Exercise } from '../data/catalogue/types'
import { BODY_PART_PT, CATEGORY_PT, EQUIPMENT_PT, MUSCLE_PT, SECONDARY_PT } from '../data/catalogue/labels'

const PATTERNS = ['Empurrar', 'Puxar', 'Agachar', 'Dobrar a anca', 'Avanço', 'Rotação', 'Anti-rotação', 'Transporte', 'Locomoção']
const LEVELS = ['Iniciante', 'Intermédio', 'Avançado']

const blank = (): Exercise => ({
  uid: `manual:${Date.now().toString(36)}`, source: 'manual', sourceId: '', name: { 'pt-PT': '' }, description: {}, instructions: {},
  bodyPart: 'chest', primaryMuscle: 'pectorals', secondaryMuscles: [], equipment: 'body weight', category: 'strength',
  license: 'Próprio', textSource: 'manual',
})

const Field = ({ k, children }: { k: string; children: React.ReactNode }) => <label className="block"><span className="label block mb-1.5">{k}</span>{children}</label>

export default function ExerciseForm({ open, initial, onClose, onSave }: { open: boolean; initial: Exercise | null; onClose: () => void; onSave: (e: Exercise) => void }) {
  const [e, setE] = useState<Exercise>(() => initial ?? blank())
  const [steps, setSteps] = useState(() => (initial?.instructions['pt-PT'] ?? []).join('\n'))
  const set = (p: Partial<Exercise>) => setE((x) => ({ ...x, ...p }))
  const ok = !!e.name['pt-PT']?.trim()
  const opts = (m: Record<string, string>) => Object.entries(m).map(([k, v]) => <option key={k} value={k}>{v}</option>)
  const save = () => {
    const lines = steps.split('\n').map((s) => s.trim()).filter(Boolean)
    const out: Exercise = { ...e, sourceId: e.sourceId || e.uid.split(':')[1], name: { ...e.name, 'pt-PT': e.name['pt-PT']!.trim() },
      description: e.description['pt-PT']?.trim() ? { 'pt-PT': e.description['pt-PT']!.trim() } : {},
      instructions: lines.length ? { 'pt-PT': lines } : {}, movementPattern: e.movementPattern || undefined, difficulty: e.difficulty || undefined }
    onSave(out)
  }
  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Editar exercício' : 'Novo exercício'} n="07" width={720}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancelar</button><button className="btn-gold" disabled={!ok} onClick={save}>Guardar</button></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field k="Nome (pt-PT)"><input className="field" autoFocus value={e.name['pt-PT'] ?? ''} onChange={(v) => set({ name: { ...e.name, 'pt-PT': v.target.value } })} /></Field>
        <Field k="Nome (inglês, opcional)"><input className="field" value={e.name.en ?? ''} onChange={(v) => set({ name: { ...e.name, en: v.target.value } })} /></Field>
        <Field k="Zona"><select className="field" value={e.bodyPart} onChange={(v) => set({ bodyPart: v.target.value })}>{opts(BODY_PART_PT)}</select></Field>
        <Field k="Músculo principal"><select className="field" value={e.primaryMuscle} onChange={(v) => set({ primaryMuscle: v.target.value })}>{opts(MUSCLE_PT)}</select></Field>
        <Field k="Equipamento"><select className="field" value={e.equipment} onChange={(v) => set({ equipment: v.target.value })}>{opts(EQUIPMENT_PT)}</select></Field>
        <Field k="Categoria"><select className="field" value={e.category} onChange={(v) => set({ category: v.target.value })}>{opts(CATEGORY_PT)}</select></Field>
        <Field k="Padrão de movimento (opcional)"><select className="field" value={e.movementPattern ?? ''} onChange={(v) => set({ movementPattern: v.target.value })}><option value="">—</option>{PATTERNS.map((p) => <option key={p}>{p}</option>)}</select></Field>
        <Field k="Dificuldade (opcional)"><select className="field" value={e.difficulty ?? ''} onChange={(v) => set({ difficulty: v.target.value })}><option value="">—</option>{LEVELS.map((p) => <option key={p}>{p}</option>)}</select></Field>
      </div>
      <div className="mt-4"><span className="label block mb-1.5">Músculos secundários</span>
        <div className="flex flex-wrap gap-1.5 max-h-[110px] overflow-y-auto">
          {Object.entries(SECONDARY_PT).map(([k, v]) => {
            const on = e.secondaryMuscles.includes(k)
            return <button key={k} type="button" className={`chip ${on ? 'chip-on' : ''}`} onClick={() => set({ secondaryMuscles: on ? e.secondaryMuscles.filter((x) => x !== k) : [...e.secondaryMuscles, k] })}>{v}</button>
          })}
        </div>
      </div>
      <div className="mt-4"><Field k="Descrição"><textarea className="field h-[70px]" value={e.description['pt-PT'] ?? ''} onChange={(v) => set({ description: { 'pt-PT': v.target.value } })} /></Field></div>
      <div className="mt-4"><Field k="Passos de execução (um por linha)"><textarea className="field h-[120px]" value={steps} onChange={(v) => setSteps(v.target.value)} /></Field></div>
    </Modal>
  )
}
