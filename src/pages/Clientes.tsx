import { useMemo, useState } from 'react'
import { lastDone, useStore } from '../store'
import { Modal, PageHeader, Seg, Tag, L } from '../components/ui'
import ClientModal from '../components/ClientModal'
import { clientStatus } from '../lib/status'
import { startAssessment } from '../lib/actions'
import { EXPERIENCE, GOALS, GOALS_SHORT, SERVICOS, STAGES, ageFrom, daysBetween, fmtDate, fmtShort, isoDate } from '../lib/utils'
import type { Client, CommercialStage, Goal } from '../types'

export default function Clientes() {
  const s = useStore()
  const [tab, setTab] = useState<'lista' | 'carteira'>(s.route.tab === 'carteira' ? 'carteira' : 'lista')
  const [creating, setCreating] = useState(s.route.tab === 'novo')
  return (
    <>
      <PageHeader n="02 / CLIENTES" title="Clientes" sub={`${s.clients.length} clientes na carteira`}
        right={<><Seg value={tab} onChange={setTab} options={[{ v: 'lista', l: 'Lista' }, { v: 'carteira', l: 'Carteira comercial' }]} /><button className="btn-gold ml-2" onClick={() => setCreating(true)}>+ Novo cliente</button></>} />
      {tab === 'lista' ? <Lista /> : <Carteira />}
      <ClientModal open={creating} onClose={() => setCreating(false)} onCreated={(c, start) => (start ? startAssessment(s, c) : s.nav({ page: 'cliente', id: c.id }))} />
    </>
  )
}

function Lista() {
  const s = useStore()
  const [q, setQ] = useState('')
  const [goal, setGoal] = useState<Goal | ''>('')
  const [st, setSt] = useState('')
  const [sort, setSort] = useState<'nome' | 'idade' | 'data'>('nome')
  const rows = useMemo(() => s.clients.map((c) => ({ c, last: lastDone(s, c.id), status: clientStatus(s, c), idade: ageFrom(c.nascimento) }))
    .filter((r) => (!q || (r.c.nome + r.c.id + r.c.email).toLowerCase().includes(q.toLowerCase())) && (!goal || r.c.objetivo === goal) && (!st || r.status.key === st))
    .sort((a, b) => sort === 'nome' ? a.c.nome.localeCompare(b.c.nome) : sort === 'idade' ? a.idade - b.idade : (b.last?.data ?? '').localeCompare(a.last?.data ?? '')), [s, q, goal, st, sort])
  const stOpts = [['', 'Todos os estados'], ['emdia', 'Em dia'], ['pendente', 'Avaliação pendente'], ['atraso', 'Reavaliação em atraso'], ['novo', 'Sem avaliação'], ['inativo', 'Inativo']]
  return (
    <>
      <div className="flex gap-3 mb-5">
        <div className="relative flex-1 max-w-[360px]">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-slate text-[13px]">→</span>
          <input aria-label="Pesquisar clientes" className="field pl-8" placeholder="Pesquisar por nome, ID ou email" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select aria-label="Filtrar por objetivo" className="field !w-[230px]" value={goal} onChange={(e) => setGoal(e.target.value as Goal | '')}><option value="">Todos os objetivos</option>{Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select aria-label="Filtrar por estado" className="field !w-[210px]" value={st} onChange={(e) => setSt(e.target.value)}>{stOpts.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <div className="ml-auto flex items-center gap-2"><span className="label">Ordenar</span><Seg value={sort} onChange={setSort} options={[{ v: 'nome', l: 'Nome' }, { v: 'idade', l: 'Idade' }, { v: 'data', l: 'Avaliação' }]} /></div>
      </div>
      <div className="border hair">
        <table className="w-full text-[13.5px]">
          <thead><tr className="label text-left border-b hair">
            <th className="px-5 py-3 font-normal w-[90px]">ID</th><th className="font-normal">Nome</th><th className="font-normal">Idade</th><th className="font-normal">Objetivo principal</th><th className="font-normal">Experiência</th><th className="font-normal">Última avaliação</th><th className="font-normal">Estado</th><th />
          </tr></thead>
          <tbody>
            {rows.map(({ c, last, status, idade }) => (
              <tr key={c.id} className="border-b hair row-hover cursor-pointer" onClick={() => s.nav({ page: 'cliente', id: c.id })}>
                <td className="px-5 py-3.5 font-mono text-[12.5px] text-slate">{c.id}</td>
                <td><button className="text-left"><span className="text-off">{c.nome}</span><span className="block text-[12.5px] text-slate">{c.profissao}</span></button></td>
                <td className="font-mono">{idade}</td>
                <td>{GOALS_SHORT[c.objetivo]}</td>
                <td className="text-slate">{EXPERIENCE[c.experiencia]}</td>
                <td className="font-mono text-[13px]">{last ? fmtShort(last.data) : <span className="text-slate">—</span>}</td>
                <td><Tag tone={status.tone}>{status.label}</Tag></td>
                <td className="pr-5 text-right"><span className="font-mono text-[12px] uppercase tracking-[0.12em] text-slate hover:text-goldink">Perfil →</span></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={8} className="p-10 text-center text-slate">Nenhum cliente corresponde aos filtros.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  )
}

export function CommercialModal({ c, onClose }: { c: Client | null; onClose: () => void }) {
  const s = useStore()
  const [m, setM] = useState(c?.comercial)
  if (!c || !m) return null
  const set = (k: keyof typeof m, v: string) => setM({ ...m, [k]: v })
  return (
    <Modal open onClose={onClose} n={c.id} title={c.nome} width={600}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancelar</button><button className="btn-gold" onClick={() => { s.upsertClient({ ...c, comercial: m }); s.toast('Estado comercial atualizado'); onClose() }}>Guardar</button></>}>
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2"><L>Estado</L>
          <div className="flex flex-wrap gap-2">{STAGES.map((st) => <button key={st.key} className={`chip ${m.estado === st.key ? 'chip-on' : ''}`} onClick={() => set('estado', st.key)}>{st.label}</button>)}</div></div>
        <div className="col-span-2"><L>Serviço proposto</L>
          <select className="field" value={m.servico} onChange={(e) => set('servico', e.target.value)}><option value="">—</option>{SERVICOS.map((x) => <option key={x}>{x}</option>)}</select></div>
        <div><L>Próxima ação</L><input className="field" value={m.proximaAcao} onChange={(e) => set('proximaAcao', e.target.value)} /></div>
        <div><L>Data de contacto</L><input type="date" className="field font-mono" value={m.dataContacto} onChange={(e) => set('dataContacto', e.target.value)} /></div>
        <div className="col-span-2"><L>Observações comerciais</L><textarea rows={3} className="field resize-none" value={m.notas} onChange={(e) => set('notas', e.target.value)} /></div>
      </div>
    </Modal>
  )
}

function Carteira() {
  const s = useStore()
  const [edit, setEdit] = useState<Client | null>(null)
  const today = isoDate(new Date())
  const move = (c: Client, dir: -1 | 1) => {
    const i = STAGES.findIndex((x) => x.key === c.comercial.estado)
    const n = STAGES[i + dir]
    if (!n) return
    s.upsertClient({ ...c, comercial: { ...c.comercial, estado: n.key as CommercialStage, dataContacto: today } })
    s.toast(`${c.nome} → ${n.label}`)
  }
  const conv = s.clients.filter((c) => ['convertido', 'acompanhamento'].includes(c.comercial.estado)).length
  const aval = s.clients.filter((c) => lastDone(s, c.id)).length
  return (
    <>
      <div className="flex items-center gap-8 mb-5 text-[13px] text-slate">
        <span>Taxa de conversão avaliação → acompanhamento <span className="font-display text-[20px] text-goldink ml-2">{aval ? Math.round((conv / aval) * 100) : 0}%</span></span>
        <span className="font-mono text-[12px]">Clica num cartão para editar · ← → para mover de fase</span>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {STAGES.map((st, i) => {
          const cs = s.clients.filter((c) => c.comercial.estado === st.key)
          return (
            <div key={st.key} className="min-h-[460px] border hair flex flex-col">
              <div className="px-3 py-3 border-b hair">
                <div className="font-mono text-[11px] text-goldink mb-1">{String(i + 1).padStart(2, '0')}</div>
                <div className="font-display uppercase text-[13px] leading-tight tracking-[0.04em] h-[32px]">{st.label}</div>
                <div className="font-mono text-[11.5px] text-slate mt-1">{cs.length}</div>
              </div>
              <div className="p-2 space-y-2 flex-1">
                {cs.map((c) => {
                  const d = daysBetween(c.comercial.dataContacto, today)
                  return (
                    <div key={c.id} className="border hair p-2.5 hover:border-gold/70 cursor-pointer group" onClick={() => setEdit(c)}>
                      <button className="text-[13px] leading-tight text-left">{c.nome}</button>
                      <div className="text-[12px] text-slate mt-1 leading-snug">{c.comercial.servico || 'Sem serviço definido'}</div>
                      {c.comercial.proximaAcao && <div className="text-[12px] mt-2 leading-snug"><span className="text-goldink font-mono">→ </span>{c.comercial.proximaAcao}</div>}
                      <div className="flex items-center justify-between mt-2 pt-2 border-t hair">
                        <span className={`font-mono text-[11px] ${d > 7 && !['acompanhamento', 'inativo'].includes(st.key) ? 'text-goldink' : 'text-slate'}`}>{fmtDate(c.comercial.dataContacto).slice(0, 6)} · {d}d</span>
                        <span className="flex gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
                          <button aria-label="Mover para a etapa anterior" className="font-mono text-[12px] text-slate hover:text-goldink px-1" onClick={(e) => { e.stopPropagation(); move(c, -1) }}>←</button>
                          <button aria-label="Mover para a etapa seguinte" className="font-mono text-[12px] text-slate hover:text-goldink px-1" onClick={(e) => { e.stopPropagation(); move(c, 1) }}>→</button>
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
      {edit && <CommercialModal c={edit} onClose={() => setEdit(null)} />}
    </>
  )
}
