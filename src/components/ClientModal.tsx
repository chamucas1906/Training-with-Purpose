import { useEffect, useState } from 'react'
import type { Client, Experience, Goal, Sex } from '../types'
import { EXPERIENCE, GOALS, ageFrom, isoDate } from '../lib/utils'
import { L, Modal, Seg } from './ui'
import { useStore } from '../store'

export function blankClient(id: string): Client {
  return {
    id, nome: '', nascimento: '', sexo: 'F', telefone: '', email: '', profissao: '',
    objetivo: 'saude', objetivosSec: [], experiencia: 'iniciante', modalidades: '', anosTreino: 0, freqSemanal: 0,
    saude: {}, lesoes: [], notasSaude: '',
    comercial: { estado: 'novo', servico: '', proximaAcao: 'Marcar avaliação inicial', dataContacto: isoDate(new Date()), notas: '' },
    criadoEm: isoDate(new Date()),
  }
}

export default function ClientModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated?: (c: Client, startAssessment: boolean) => void }) {
  const { nextClientId, upsertClient, toast } = useStore()
  const [c, setC] = useState<Client>(() => blankClient(nextClientId()))
  useEffect(() => { if (open) setC(blankClient(nextClientId())) }, [open])
  const idade = ageFrom(c.nascimento)
  const valid = c.nome.trim().length > 2 && !!c.nascimento && idade > 10 && idade < 100
  const set = <K extends keyof Client>(k: K, v: Client[K]) => setC((x) => ({ ...x, [k]: v }))
  const submit = (start: boolean) => {
    if (!valid) return
    upsertClient(c)
    toast(`Cliente ${c.nome} criado · ${c.id}`)
    onCreated?.(c, start)
    onClose()
  }
  return (
    <Modal open={open} onClose={onClose} n={c.id} title="Novo cliente" width={680}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancelar</button><button className="btn-line" disabled={!valid} onClick={() => submit(false)}>Guardar</button><button className="btn-gold" disabled={!valid} onClick={() => submit(true)}>Guardar e iniciar avaliação →</button></>}>
      <div className="grid grid-cols-6 gap-4">
        <div className="col-span-4"><L>Nome completo</L><input autoFocus className="field" value={c.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Nome e apelido" /></div>
        <div className="col-span-2"><L>ID de cliente</L><div className="field font-mono text-goldink border-dashed">{c.id}</div></div>
        <div className="col-span-2"><L>Data de nascimento</L><input type="date" className="field font-mono" value={c.nascimento} onChange={(e) => set('nascimento', e.target.value)} /></div>
        <div className="col-span-1"><L>Idade</L><div className="field font-mono">{isNaN(idade) ? '—' : idade}</div></div>
        <div className="col-span-3"><L>Sexo</L><Seg<Sex> value={c.sexo} onChange={(v) => set('sexo', v)} options={[{ v: 'F', l: 'Feminino' }, { v: 'M', l: 'Masculino' }]} /></div>
        <div className="col-span-2"><L>Telefone</L><input className="field font-mono" value={c.telefone} onChange={(e) => set('telefone', e.target.value)} placeholder="9xx xxx xxx" /></div>
        <div className="col-span-2"><L>Email</L><input className="field" value={c.email} onChange={(e) => set('email', e.target.value)} /></div>
        <div className="col-span-2"><L>Profissão</L><input className="field" value={c.profissao} onChange={(e) => set('profissao', e.target.value)} /></div>
        <div className="col-span-3"><L>Objetivo principal</L>
          <select className="field" value={c.objetivo} onChange={(e) => set('objetivo', e.target.value as Goal)}>{Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="col-span-3"><L>Experiência de treino</L>
          <select className="field" value={c.experiencia} onChange={(e) => set('experiencia', e.target.value as Experience)}>{Object.entries(EXPERIENCE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      </div>
      <p className="text-slate text-[13px] mt-5">Os dados de saúde, histórico e antropometria são recolhidos durante a avaliação presencial.</p>
    </Modal>
  )
}
