import { useState } from 'react'
import { lastDone, openDraft, useStore } from '../store'
import { Modal, PageHeader, Seg, Tag } from '../components/ui'
import ClientModal from '../components/ClientModal'
import { startAssessment } from '../lib/actions'
import { GOALS_SHORT, ageFrom, fmtDateTime, fmtShort } from '../lib/utils'

export default function Avaliacoes() {
  const s = useStore()
  const [f, setF] = useState<'todas' | 'pendentes' | 'concluidas'>(s.route.tab === 'pendentes' ? 'pendentes' : 'todas')
  const [pick, setPick] = useState(s.route.tab === 'nova')
  const [creating, setCreating] = useState(false)
  const [q, setQ] = useState('')
  const list = s.assessments
    .filter((a) => f === 'todas' || (f === 'pendentes' ? a.status !== 'concluida' : a.status === 'concluida'))
    .filter((a) => !q || (s.clients.find((c) => c.id === a.clientId)?.nome + a.id).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (a.status === 'concluida' ? 1 : 0) - (b.status === 'concluida' ? 1 : 0) || b.data.localeCompare(a.data))

  return (
    <>
      <PageHeader n="03 / AVALIAÇÕES" title="Avaliações" sub="Hybrid Physical Performance Assessment · registo conduzido presencialmente"
        right={<button className="btn-gold" onClick={() => setPick(true)}>→ Nova avaliação</button>} />
      <div className="flex items-center gap-3 mb-5">
        <Seg value={f} onChange={setF} options={[{ v: 'todas', l: `Todas · ${s.assessments.length}` }, { v: 'pendentes', l: `Pendentes · ${s.assessments.filter((a) => a.status !== 'concluida').length}` }, { v: 'concluidas', l: 'Concluídas' }]} />
        <input aria-label="Pesquisar avaliações" className="field !w-[300px] ml-auto" placeholder="Pesquisar cliente ou ID" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="border hair">
        <table className="w-full text-[13.5px]">
          <thead><tr className="label text-left border-b hair"><th className="px-5 py-3 font-normal">ID</th><th className="font-normal">Data</th><th className="font-normal">Cliente</th><th className="font-normal">Tipo</th><th className="font-normal">Objetivo</th><th className="font-normal">Bateria</th><th className="font-normal">Estado</th><th /></tr></thead>
          <tbody>
            {list.map((a) => {
              const c = s.clients.find((x) => x.id === a.clientId)!
              const done = Object.keys(a.resultados).filter((k) => a.bateria.includes(k)).length
              return (
                <tr key={a.id} className="border-b hair row-hover cursor-pointer" onClick={() => s.nav({ page: a.status === 'concluida' ? 'relatorios' : 'avaliacao', id: a.id })}>
                  <td className="px-5 py-3.5 font-mono text-[12.5px] text-slate">{a.id}</td>
                  <td className="font-mono text-[13px]">{fmtDateTime(a.data)}</td>
                  <td><button className="text-left py-1">{c.nome} <span className="text-slate">· {ageFrom(c.nascimento)}</span></button></td>
                  <td className="text-slate">{a.tipo === 'inicial' ? 'Inicial' : 'Reavaliação'}</td>
                  <td>{GOALS_SHORT[a.objetivos.principal]}</td>
                  <td className="font-mono text-[13px]">{a.bateria.length ? `${done}/${a.bateria.length}` : '—'}</td>
                  <td><Tag tone={a.status === 'concluida' ? 'dim' : a.status === 'rascunho' ? 'gold' : 'line'}>{a.status === 'concluida' ? 'Concluída' : a.status === 'rascunho' ? 'Rascunho' : 'Agendada'}</Tag></td>
                  <td className="pr-5 text-right font-mono text-[12px] uppercase tracking-[0.12em] text-slate">{a.status === 'concluida' ? 'Relatório →' : 'Continuar →'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <Modal open={pick} onClose={() => setPick(false)} n="03 / NOVA" title="Nova avaliação" width={620}
        footer={<button className="btn-line" onClick={() => { setPick(false); setCreating(true) }}>+ Cliente novo</button>}>
        <p className="text-slate text-[13px] mb-4">Seleciona o cliente. Se já tiver avaliações, a nova fica associada como reavaliação e recupera os dados anteriores.</p>
        <ul className="border hair max-h-[420px] overflow-y-auto">
          {s.clients.map((c) => {
            const last = lastDone(s, c.id); const d = openDraft(s, c.id)
            return (
              <li key={c.id}>
                <button className="w-full flex items-center gap-4 px-4 py-3 border-b hair row-hover text-left" onClick={() => { setPick(false); startAssessment(s, c) }}>
                  <span className="font-mono text-[12px] text-slate w-[64px]">{c.id}</span>
                  <span className="flex-1">{c.nome} <span className="text-slate">· {ageFrom(c.nascimento)} · {GOALS_SHORT[c.objetivo]}</span></span>
                  <span className="font-mono text-[12px] text-slate">{d ? <span className="text-goldink">Rascunho aberto</span> : last ? `Reavaliação · última ${fmtShort(last.data)}` : 'Inicial'}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </Modal>
      <ClientModal open={creating} onClose={() => setCreating(false)} onCreated={(c) => startAssessment(s, c)} />
    </>
  )
}
