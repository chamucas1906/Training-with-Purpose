import { Bar as RBar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { clientAssessments, lastDone, openDraft, useStore } from '../store'
import { PageHeader, Panel, SectionTitle, Stat, Tag, chartAxis, chartTooltip } from '../components/ui'
import { ARQUIVO } from '../data/mock'
import { GOALS_SHORT, MESES_LONGOS, STAGES, ageFrom, daysBetween, fmtDate, fmtShort, isoDate, monthLabel, pad } from '../lib/utils'
import type { HealthKey } from '../types'

export default function Dashboard() {
  const s = useStore()
  const { clients, assessments, nav, settings } = s
  const now = new Date()
  const today = isoDate(now)
  const ym = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
  const cName = (id: string) => clients.find((c) => c.id === id)?.nome ?? '—'

  const acompanhados = clients.filter((c) => ['acompanhamento', 'convertido'].includes(c.comercial.estado))
  const doneThisMonth = assessments.filter((a) => a.status === 'concluida' && a.data.startsWith(ym)).length + (ARQUIVO[ym] ?? 0)
  const pendentes = assessments.filter((a) => a.status !== 'concluida')
  const reav = clients.map((c) => ({ c, last: lastDone(s, c.id), draft: openDraft(s, c.id) }))
    .filter((x) => x.last?.plano.reavaliacao && x.c.comercial.estado !== 'inativo')
  const proximas = reav.filter((x) => { const d = daysBetween(today, x.last!.plano.reavaliacao); return d >= 0 && d <= 30 })
  const atrasadas = reav.filter((x) => daysBetween(today, x.last!.plano.reavaliacao) < 0 && !x.draft)

  // série 12 meses
  const series = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1)
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
    const own = assessments.filter((a) => a.status === 'concluida' && a.data.startsWith(key))
    const arq = ARQUIVO[key] ?? 0
    return {
      mes: monthLabel(d.getFullYear(), d.getMonth()),
      Iniciais: own.filter((a) => a.tipo === 'inicial').length + Math.round(arq * 0.45),
      Reavaliações: own.filter((a) => a.tipo === 'reavaliacao').length + (arq - Math.round(arq * 0.45)),
    }
  })
  const total12 = series.reduce((a, b) => a + b.Iniciais + b.Reavaliações, 0)

  // atenção
  type Att = { id: string; nome: string; motivo: string; tag: string; go: () => void }
  const att: Att[] = []
  atrasadas.forEach((x) => att.push({ id: x.c.id + 'r', nome: x.c.nome, motivo: `Reavaliação prevista para ${fmtDate(x.last!.plano.reavaliacao)}`, tag: `${-daysBetween(today, x.last!.plano.reavaliacao)} dias`, go: () => nav({ page: 'cliente', id: x.c.id }) }))
  pendentes.filter((a) => a.status === 'rascunho').forEach((a) => att.push({ id: a.id, nome: cName(a.clientId), motivo: 'Avaliação em rascunho por concluir', tag: 'Rascunho', go: () => nav({ page: 'avaliacao', id: a.id }) }))
  clients.forEach((c) => {
    const miss = (['dorPeito', 'tonturas', 'cardiaca', 'htaNaoControlada'] as HealthKey[]).filter((k) => c.saude[k] == null)
    if (miss.length && c.comercial.estado !== 'inativo') att.push({ id: c.id + 'h', nome: c.nome, motivo: `Rastreio de saúde incompleto (${miss.length} ${miss.length > 1 ? 'itens' : 'item'})`, tag: 'Clarificar', go: () => nav({ page: 'cliente', id: c.id }) })
  })
  clients.filter((c) => ['novo', 'relatorio', 'proposta'].includes(c.comercial.estado)).forEach((c) => {
    const d = daysBetween(c.comercial.dataContacto, today)
    if (d >= 5) att.push({ id: c.id + 'c', nome: c.nome, motivo: c.comercial.proximaAcao || 'Sem próxima ação definida', tag: `${d} dias s/ contacto`, go: () => nav({ page: 'clientes', tab: 'carteira' }) })
  })

  const ultimas = assessments.filter((a) => a.status === 'concluida').sort((a, b) => b.data.localeCompare(a.data)).slice(0, 6)
  const h = now.getHours()
  const saud = h < 12 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite'

  return (
    <>
      <PageHeader n="01 / DASHBOARD" title={`${saud}, ${settings.nome.split(' ')[0]}`}
        sub={`${now.getDate()} de ${MESES_LONGOS[now.getMonth()]} de ${now.getFullYear()} · ${pendentes.length} avaliações por fechar`}
        right={<><button className="btn-line" onClick={() => nav({ page: 'clientes', tab: 'novo' })}>+ Novo cliente</button><button className="btn-gold" onClick={() => nav({ page: 'avaliacoes', tab: 'nova' })}>→ Nova avaliação</button></>} />

      <div className="grid grid-cols-4 gap-4 mb-8">
        <Stat n="01" label="Clientes acompanhados" value={acompanhados.length} foot={`${clients.length} na carteira · ${clients.filter((c) => c.comercial.estado === 'proposta').length} em proposta`} onClick={() => nav({ page: 'clientes' })} />
        <Stat n="02" label="Avaliações este mês" value={doneThisMonth} foot={`${MESES_LONGOS[now.getMonth()]} · inclui arquivo`} onClick={() => nav({ page: 'avaliacoes' })} />
        <Stat n="03" label="Avaliações pendentes" value={pendentes.length} foot={`${pendentes.filter((a) => a.status === 'rascunho').length} rascunho · ${pendentes.filter((a) => a.status === 'agendada').length} agendada`} onClick={() => nav({ page: 'avaliacoes', tab: 'pendentes' })} />
        <Stat n="04" label="Reavaliações previstas" value={proximas.length} unit="30 dias" foot={atrasadas.length ? <span className="text-goldink">{atrasadas.length} em atraso</span> : 'Nenhuma em atraso'} />
      </div>

      <div className="grid grid-cols-3 gap-4 mb-4">
        <Panel className="col-span-2">
          <SectionTitle n="05" title="Avaliações realizadas" right={<div className="flex items-center gap-4 font-mono text-[12px] uppercase tracking-[0.12em] text-slate"><span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-gold" />Iniciais</span><span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-off/70" />Reavaliações</span><span className="text-off">{total12} / 12 meses</span></div>} />
          <div className="h-[250px] -ml-3">
            <ResponsiveContainer>
              <BarChart accessibilityLayer data={series} barCategoryGap="28%">
                <CartesianGrid vertical={false} stroke="rgba(90,107,125,0.2)" />
                <XAxis dataKey="mes" {...chartAxis} axisLine={false} />
                <YAxis {...chartAxis} axisLine={false} width={30} allowDecimals={false} />
                <Tooltip {...chartTooltip} cursor={{ fill: 'rgba(15,27,45,0.05)' }} />
                <RBar dataKey="Iniciais" stackId="a" fill="#C9A961" />
                <RBar dataKey="Reavaliações" stackId="a" fill="rgba(15,27,45,0.65)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel>
          <SectionTitle n="06" title="Precisam de acompanhamento" right={<span className="font-mono text-[12px] text-goldink">{att.length}</span>} />
          <ul className="-mx-2 max-h-[262px] overflow-y-auto">
            {att.slice(0, 7).map((a) => (
              <li key={a.id}>
                <button onClick={a.go} className="w-full text-left px-2 py-2.5 border-b hair row-hover flex items-start gap-3">
                  <span className="font-mono text-goldink text-[13px] mt-0.5">→</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13.5px]">{a.nome}</span>
                    <span className="block text-[13px] text-slate truncate">{a.motivo}</span>
                  </span>
                  <Tag tone="dim">{a.tag}</Tag>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Panel className="col-span-2" pad={false}>
          <div className="p-5 pb-0"><SectionTitle n="07" title="Últimas avaliações" right={<button className="btn-ghost !px-0" onClick={() => nav({ page: 'avaliacoes' })}>Ver todas →</button>} /></div>
          <table className="w-full text-[13px]">
            <thead><tr className="label text-left border-b hair"><th className="px-5 py-2 font-normal">Data</th><th className="font-normal">Cliente</th><th className="font-normal">Tipo</th><th className="font-normal">Testes</th><th className="font-normal">Objetivo</th><th /></tr></thead>
            <tbody>
              {ultimas.map((a) => {
                const c = clients.find((x) => x.id === a.clientId)!
                return (
                  <tr key={a.id} className="border-b hair row-hover cursor-pointer" onClick={() => nav({ page: 'relatorios', id: a.id })}>
                    <td className="px-5 py-3 font-mono text-[13px] text-slate">{fmtShort(a.data)}</td>
                    <td>{c.nome} <span className="text-slate">· {ageFrom(c.nascimento)}</span></td>
                    <td><Tag tone={a.tipo === 'inicial' ? 'gold' : 'line'}>{a.tipo === 'inicial' ? 'Inicial' : 'Reavaliação'}</Tag></td>
                    <td className="font-mono text-[13px]">{a.bateria.length}</td>
                    <td className="text-slate">{GOALS_SHORT[a.objetivos.principal]}</td>
                    <td className="pr-5 text-right font-mono text-[12px] text-slate">Relatório →</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Panel>

        <Panel>
          <SectionTitle n="08" title="Carteira comercial" right={<button className="btn-ghost !px-0" onClick={() => nav({ page: 'clientes', tab: 'carteira' })}>Abrir →</button>} />
          <ul className="space-y-2.5">
            {STAGES.map((st) => {
              const n = clients.filter((c) => c.comercial.estado === st.key).length
              return (
                <li key={st.key} className="flex items-center gap-3">
                  <span className="text-[13px] w-[178px] text-slate truncate" title={st.label}>{st.label}</span>
                  <div className="flex-1 h-[3px] bg-slate/25"><div className="h-full bg-gold" style={{ width: `${(n / clients.length) * 100}%` }} /></div>
                  <span className="font-display text-[16px] w-5 text-right">{n}</span>
                </li>
              )
            })}
          </ul>
          <div className="mt-6 pt-4 border-t hair">
            <div className="label mb-2">Próximas reavaliações</div>
            {proximas.length ? proximas.map((x) => (
              <button key={x.c.id} onClick={() => nav({ page: 'cliente', id: x.c.id })} className="w-full flex justify-between text-[13px] py-1 hover:text-goldink">
                <span>{x.c.nome}</span><span className="font-mono text-[12.5px] text-slate">{fmtShort(x.last!.plano.reavaliacao)}</span>
              </button>
            )) : <div className="text-slate text-[13px]">Sem reavaliações nos próximos 30 dias.</div>}
            {pendentes.filter((a) => a.status === 'agendada').map((a) => (
              <button key={a.id} onClick={() => nav({ page: 'avaliacao', id: a.id })} className="w-full flex justify-between text-[13px] py-1 hover:text-goldink">
                <span>{cName(a.clientId)} <span className="text-slate">· agendada</span></span><span className="font-mono text-[12.5px] text-slate">{fmtShort(a.data)}</span>
              </button>
            ))}
          </div>
        </Panel>
      </div>
    </>
  )
}
