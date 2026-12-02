import { useState } from 'react'
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts'
import { clientAssessments, lastDone, useStore } from '../store'
import { Empty, L, PageHeader, Panel, SectionTitle, Tag, chartAxis, chartTooltip } from '../components/ui'
import { CommercialModal } from './Clientes'
import { clientStatus } from '../lib/status'
import { startAssessment } from '../lib/actions'
import { EXPERIENCE, GOALS, HEALTH_KEYS, HEALTH_Q, ZONES, ageFrom, fmtDate, fmtMetric, fmtShort, stageLabel } from '../lib/utils'
import { TEST_MAP, classify } from '../data/tests'
import type { Client } from '../types'
import { resultsFor } from '../lib/results'

const bandTxt = { acima: '↑ Acima', dentro: '= Dentro', abaixo: '↓ Abaixo' } as const

export default function ClientePerfil() {
  const s = useStore()
  const c = s.clients.find((x) => x.id === s.route.id)
  const [edit, setEdit] = useState(false)
  const [draft, setDraft] = useState<Client | null>(null)
  const [com, setCom] = useState(false)
  if (!c) return <Empty title="Cliente não encontrado" />
  const hist = clientAssessments(s, c.id)
  const last = lastDone(s, c.id)
  const st = clientStatus(s, c)
  const idade = ageFrom(c.nascimento)
  const done = hist.filter((a) => a.status === 'concluida')
  const evo = done.map((a) => ({ d: fmtShort(a.data), Peso: a.antropo.peso, Gordura: a.antropo.gordura, Cintura: a.antropo.cintura }))
  const flags = HEALTH_KEYS.filter((k) => c.saude[k] === 'sim')
  const miss = HEALTH_KEYS.filter((k) => c.saude[k] == null)
  const e = draft ?? c

  return (
    <>
      <PageHeader n={`02 / CLIENTES / ${c.id}`} title={c.nome}
        sub={<span className="flex items-center gap-3">{idade} anos · {c.sexo === 'M' ? 'Masculino' : 'Feminino'} · {GOALS[c.objetivo]} <Tag tone={st.tone}>{st.label}</Tag></span>}
        right={<>
          <button className="btn-line" onClick={() => s.nav({ page: 'evolucao', id: c.id })} disabled={done.length < 1}>Evolução</button>
          {last && <button className="btn-line" onClick={() => s.nav({ page: 'relatorios', id: last.id })}>Relatório</button>}
          <button className="btn-gold" onClick={() => startAssessment(s, c)}>→ {hist.some((a) => a.status !== 'concluida') ? 'Continuar avaliação' : done.length ? 'Nova reavaliação' : 'Iniciar avaliação'}</button>
        </>} />

      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-4">
          <Panel>
            <SectionTitle n="01" title="Dados pessoais" right={edit
              ? <span className="flex gap-1"><button className="btn-ghost !px-2" onClick={() => { setEdit(false); setDraft(null) }}>×</button><button className="btn-line !px-3 !py-1" onClick={() => { s.upsertClient(e); setEdit(false); setDraft(null); s.toast('Dados atualizados') }}>Guardar</button></span>
              : <button className="btn-ghost !px-0" onClick={() => { setDraft(c); setEdit(true) }}>Editar</button>} />
            {edit ? (
              <div className="space-y-3">
                {(['nome', 'telefone', 'email', 'profissao'] as const).map((k) => (
                  <div key={k}><L>{k === 'profissao' ? 'Profissão' : k[0].toUpperCase() + k.slice(1)}</L><input className="field" value={e[k]} onChange={(ev) => setDraft({ ...e, [k]: ev.target.value })} /></div>
                ))}
                <div><L>Data de nascimento</L><input type="date" className="field font-mono" value={e.nascimento} onChange={(ev) => setDraft({ ...e, nascimento: ev.target.value })} /></div>
              </div>
            ) : (
              <dl className="grid grid-cols-[110px_1fr] gap-y-2.5 text-[13px]">
                <dt className="label pt-0.5">ID</dt><dd className="font-mono text-goldink">{c.id}</dd>
                <dt className="label pt-0.5">Nascimento</dt><dd>{fmtDate(c.nascimento)} <span className="text-slate">· {idade} anos</span></dd>
                <dt className="label pt-0.5">Telefone</dt><dd className="font-mono">{c.telefone || '—'}</dd>
                <dt className="label pt-0.5">Email</dt><dd className="truncate">{c.email || '—'}</dd>
                <dt className="label pt-0.5">Profissão</dt><dd>{c.profissao || '—'}</dd>
                <dt className="label pt-0.5">Cliente desde</dt><dd>{fmtDate(c.criadoEm)}</dd>
              </dl>
            )}
          </Panel>

          <Panel>
            <SectionTitle n="02" title="Objetivos e histórico desportivo" />
            <div className="font-display text-[22px] uppercase text-goldink leading-tight">{GOALS[c.objetivo]}</div>
            {c.objetivosSec.length > 0 && <div className="text-slate text-[13px] mt-1">+ {c.objetivosSec.map((g) => GOALS[g]).join(', ')}</div>}
            <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t hair">
              <div><div className="label">Nível</div><div className="mt-1 text-[13px]">{EXPERIENCE[c.experiencia]}</div></div>
              <div><div className="label">Anos</div><div className="mt-1 font-display text-[18px]">{c.anosTreino}</div></div>
              <div><div className="label">Sessões/sem</div><div className="mt-1 font-display text-[18px]">{c.freqSemanal}</div></div>
            </div>
            <div className="mt-3 text-[13px] text-slate">{c.modalidades || 'Sem prática regular registada.'}</div>
          </Panel>

          <Panel>
            <SectionTitle n="03" title="Saúde relevante" right={miss.length ? <Tag tone="gold">? {miss.length} por confirmar</Tag> : <Tag tone="dim">Completo</Tag>} />
            {flags.length || c.lesoes.length ? (
              <ul className="space-y-2 text-[13px]">
                {flags.map((k) => <li key={k} className="flex gap-2"><span className="font-mono text-goldink">×</span>{HEALTH_Q[k].short}</li>)}
                {c.lesoes.map((l, i) => <li key={i} className="flex gap-2"><span className="font-mono text-goldink">×</span>{ZONES[l.zona]} · {l.estado === 'ativa' ? 'lesão ativa' : 'historial'}{l.nota && <span className="text-slate">— {l.nota}</span>}</li>)}
              </ul>
            ) : <div className="text-[13px] text-slate">Sem condições ou lesões assinaladas.</div>}
            {miss.length > 0 && <div className="mt-3 pt-3 border-t hair text-[13px] text-slate">Por confirmar: {miss.map((k) => HEALTH_Q[k].short).join(', ')}</div>}
            {c.notasSaude && <p className="mt-3 text-[13px] text-slate leading-relaxed">"{c.notasSaude}"</p>}
          </Panel>
        </div>

        <div className="col-span-2 space-y-4">
          <Panel>
            <SectionTitle n="04" title="Evolução física" right={<span className="label">{done.length} avaliações concluídas</span>} />
            {evo.length > 1 ? (
              <div className="h-[190px] -ml-3">
                <ResponsiveContainer>
                  <LineChart accessibilityLayer data={evo}>
                    <CartesianGrid vertical={false} stroke="rgba(90,107,125,0.2)" />
                    <XAxis dataKey="d" {...chartAxis} axisLine={false} />
                    <YAxis yAxisId="a" {...chartAxis} axisLine={false} width={34} domain={['dataMin - 3', 'dataMax + 3']} />
                    <YAxis yAxisId="b" orientation="right" {...chartAxis} axisLine={false} width={30} domain={['dataMin - 3', 'dataMax + 3']} />
                    <Tooltip {...chartTooltip} />
                    <Line yAxisId="a" dataKey="Peso" stroke="#C9A961" strokeWidth={2} dot={{ r: 3, fill: '#C9A961' }} unit=" kg" />
                    <Line yAxisId="b" dataKey="Gordura" stroke="#EDEAE5" strokeWidth={1.5} strokeDasharray="4 3" dot={{ r: 2.5, fill: '#0F1B2D' }} unit=" %" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : <div className="text-slate text-[13px] py-6">São necessárias pelo menos duas avaliações para mostrar evolução.</div>}
          </Panel>

          <div className="grid grid-cols-2 gap-4">
            <Panel>
              <SectionTitle n="05" title="Histórico de avaliações" />
              <ol className="relative border-l hair ml-1">
                {[...hist].reverse().map((a) => (
                  <li key={a.id} className="pl-4 pb-4 relative">
                    <span className={`absolute -left-[4px] top-1.5 w-[7px] h-[7px] ${a.status === 'concluida' ? 'bg-gold' : 'border border-gold bg-navy'}`} />
                    <button className="text-left w-full group" onClick={() => s.nav({ page: a.status === 'concluida' ? 'relatorios' : 'avaliacao', id: a.id })}>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[12.5px] text-slate">{fmtDate(a.data)}</span>
                        <Tag tone={a.status === 'concluida' ? 'dim' : 'gold'}>{a.status === 'concluida' ? (a.tipo === 'inicial' ? 'Inicial' : 'Reavaliação') : a.status === 'agendada' ? 'Agendada' : 'Rascunho'}</Tag>
                      </div>
                      <div className="text-[13px] mt-1 group-hover:text-goldink">{a.id} · {a.bateria.length} testes {a.status === 'concluida' ? '→ relatório' : '→ continuar'}</div>
                    </button>
                  </li>
                ))}
                {!hist.length && <li className="pl-4 text-slate text-[13px]">Sem avaliações registadas.</li>}
              </ol>
            </Panel>

            <Panel>
              <SectionTitle n="06" title="Resultados anteriores" right={last && <span className="font-mono text-[12px] text-slate">{fmtShort(last.data)}</span>} />
              {last ? (
                <ul className="text-[13px]">
                  {last.bateria.filter((id) => TEST_MAP[id]?.primary && TEST_MAP[id].categoria !== 'composicao').slice(0, 8).map((id) => {
                    const t = TEST_MAP[id]
                    const ctx = { idade: ageFrom(c.nascimento, new Date(last.data)), sexo: c.sexo, peso: last.antropo.peso, altura: last.antropo.altura }
                    const cl = classify(t, resultsFor(last, id), ctx)
                    return (
                      <li key={id} className="flex items-center justify-between py-1.5 border-b hair">
                        <span className="truncate pr-2">{t.nome}</span>
                        <span className="flex items-center gap-3 shrink-0">
                          <span className="font-mono text-[13px]">{fmtMetric(cl.value, t.primary!.unit)} <span className="text-slate">{t.primary!.unit}</span></span>
                          {cl.band && <span className={`font-mono text-[12px] w-[64px] text-right ${cl.band === 'acima' ? 'text-goldink' : cl.band === 'abaixo' ? 'text-off' : 'text-slate'}`}>{bandTxt[cl.band]}</span>}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              ) : <div className="text-slate text-[13px]">Sem resultados.</div>}
            </Panel>
          </div>

          <Panel>
            <SectionTitle n="07" title="Acompanhamento comercial" right={<button className="btn-ghost !px-0" onClick={() => setCom(true)}>Editar</button>} />
            <div className="grid grid-cols-4 gap-4 text-[13px]">
              <div><div className="label mb-1">Estado</div>{stageLabel(c.comercial.estado)}</div>
              <div><div className="label mb-1">Serviço</div>{c.comercial.servico || '—'}</div>
              <div><div className="label mb-1">Próxima ação</div>{c.comercial.proximaAcao || '—'}</div>
              <div><div className="label mb-1">Último contacto</div><span className="font-mono">{fmtDate(c.comercial.dataContacto)}</span></div>
            </div>
            {c.comercial.notas && <p className="mt-3 pt-3 border-t hair text-[13px] text-slate">{c.comercial.notas}</p>}
          </Panel>
        </div>
      </div>
      {com && <CommercialModal c={c} onClose={() => setCom(false)} />}
    </>
  )
}
