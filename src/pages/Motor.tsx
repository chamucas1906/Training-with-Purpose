import { useEffect, useMemo, useState } from 'react'
import { engineInputFrom, newAssessmentFor, lastDone, openDraft, useStore } from '../store'
import { Bar, Modal, PageHeader, Seg, StatusTag, Tag } from '../components/ui'
import TestSheet from '../components/TestSheet'
import { checkBattery, orderBattery, runEngine } from '../engine/recommend'
import { TESTS, TEST_MAP } from '../data/tests'
import { CATEGORIES, CATEGORY_ORDER, CATEGORY_SHORT, EQUIP, EXPERIENCE, GOALS, HEALTH_Q, STATUS_LABEL, ZONES, ageFrom } from '../lib/utils'
import type { Category, EquipKey, HealthKey, Rec, RecStatus, TestDef, Tri } from '../types'

const SAFETY = { apto: 'Apto', condicionado: 'Condicionado', clarificar: 'Clarificar', encaminhar: 'Encaminhar' }

export default function Motor() {
  const s = useStore()
  const [view, setView] = useState<'motor' | 'catalogo'>(s.route.tab === 'catalogo' ? 'catalogo' : 'motor')
  return (
    <>
      <PageHeader n="04 / MOTOR DE TESTES" title="Motor de testes" sub="Seleção assistida: o sistema sugere, explica e justifica. A decisão final é tua."
        right={<Seg value={view} onChange={setView} options={[{ v: 'motor', l: 'Recomendação' }, { v: 'catalogo', l: `Catálogo · ${TESTS.length}` }]} />} />
      {view === 'motor' ? <Engine /> : <Catalogo />}
    </>
  )
}

function Engine() {
  const s = useStore()
  const routeA = s.assessments.find((a) => a.id === s.route.id)
  const fallbackClient = s.clients.find((c) => openDraft(s, c.id)?.status === 'rascunho') ?? s.clients[0]
  const [previewClient, setPreviewClient] = useState<string>(routeA?.clientId ?? fallbackClient.id)
  const a = routeA ?? (s.route.id ? undefined : openDraft(s, previewClient))
  const c = s.clients.find((x) => x.id === (a?.clientId ?? previewClient))!
  const input = engineInputFrom(c, a, s.settings)
  const out = useMemo(() => runEngine(input), [JSON.stringify(input)])

  const [sel, setSel] = useState<string[]>(a?.bateria.length ? a.bateria : out.recomendados)
  const [touched, setTouched] = useState(!!a?.bateria.length)
  const [rejected, setRejected] = useState<string[]>([])
  const [filter, setFilter] = useState<RecStatus | 'TODOS'>('TODOS')
  const [cat, setCat] = useState<Category | ''>('')
  const [sheet, setSheet] = useState<TestDef | null>(null)
  const [adding, setAdding] = useState(false)
  const [swap, setSwap] = useState<string | null>(null)
  const [showLow, setShowLow] = useState(false)

  useEffect(() => { setSel(a?.bateria.length ? a.bateria : out.recomendados); setTouched(!!a?.bateria.length); setRejected([]) }, [c.id, a?.id])
  useEffect(() => { if (!touched) setSel(out.recomendados) }, [out.recomendados.join()])

  const recMap = Object.fromEntries(out.recs.map((r) => [r.test.id, r])) as Record<string, Rec>
  const ordered = orderBattery(sel)
  const dur = sel.reduce((x, id) => x + TEST_MAP[id].duracao, 0)
  const equip = [...new Set(sel.flatMap((id) => TEST_MAP[id].equipamento))] as EquipKey[]
  const issues = checkBattery(sel, out, input.tempo)
  const hasErr = issues.some((i) => i.tipo === 'erro')
  const allAsk = [...new Set(out.recs.flatMap((r) => r.esclarecer))] as HealthKey[]

  const add = (id: string) => { setTouched(true); setSel((x) => (x.includes(id) ? x : [...x, id])); setRejected((r) => r.filter((y) => y !== id)) }
  const remove = (id: string) => { setTouched(true); setSel((x) => x.filter((y) => y !== id)) }
  const reject = (id: string) => { remove(id); setRejected((r) => [...new Set([...r, id])]) }
  const replace = (from: string, to: string) => { setTouched(true); setSel((x) => (x.includes(from) ? x.map((y) => (y === from ? to : y)) : [...x, to]).filter((v, i, arr) => arr.indexOf(v) === i)); setSwap(null); s.toast(`${TEST_MAP[from].nome} substituído por ${TEST_MAP[to].nome}`) }

  const answer = (k: HealthKey, v: Tri) => {
    s.upsertClient({ ...c, saude: { ...c.saude, [k]: v } })
    if (a) s.upsertAssessment({ ...a, saude: { ...a.saude, health: { ...a.saude.health, [k]: v } } })
  }
  const setTempo = (t: number) => { if (a) s.upsertAssessment({ ...a, tempoDisponivel: t }); else s.setSettings({ ...s.settings, tempoPadrao: t }) }

  const confirm = () => {
    let target = a
    if (!target) { target = newAssessmentFor(c, s.nextAssessmentId(c.id), lastDone(s, c.id), input.tempo) }
    s.upsertAssessment({ ...target, status: target.status === 'agendada' ? 'rascunho' : target.status, bateria: orderBattery(sel) })
    s.toast(`Bateria confirmada · ${sel.length} testes · ${dur} min`)
    s.nav({ page: 'execucao', id: target.id })
  }

  const visible = out.recs.filter((r) => (filter === 'TODOS' || r.status === filter) && (!cat || r.test.categoria === cat))
  const groups: RecStatus[] = ['RECOMENDADO', 'CONDICIONAL', 'NAO_PRIORITARIO', 'BLOQUEADO']
  const phaseN = [out.perfil.length ? '×' : ' ', '', '', '', '']

  return (
    <>
      {/* fases */}
      <ol className="grid grid-cols-5 border hair mb-6">
        {[
          { t: 'Perfil', v: `${input.idade} anos`, d: EXPERIENCE[input.experiencia] },
          { t: 'Segurança', v: SAFETY[out.seguranca.nivel], d: `${out.seguranca.alertas.length} alertas · ${out.seguranca.emFalta.length} em falta` },
          { t: 'Elegibilidade', v: `${out.elegiveis}/${TESTS.length}`, d: 'testes elegíveis' },
          { t: 'Recomendação', v: `${out.recomendados.length}`, d: `${out.recs.filter((r) => r.status === 'CONDICIONAL').length} condicionais` },
          { t: 'Decisão', v: `${sel.length}`, d: touched ? 'bateria editada por ti' : 'proposta do motor' },
        ].map((p, i) => (
          <li key={p.t} className={`px-4 py-3.5 ${i < 4 ? 'border-r hair' : ''} relative`}>
            {i < 4 && <span className="absolute -right-[7px] top-1/2 -translate-y-1/2 font-mono text-[12px] text-goldink bg-navy">→</span>}
            <div className="flex items-baseline gap-2"><span className="font-mono text-[11.5px] text-goldink">{String(i + 1).padStart(2, '0')}</span><span className="label">{p.t}</span></div>
            <div className="font-display uppercase text-[20px] mt-1.5 leading-none">{p.v}</div>
            <div className="text-[12.5px] text-slate mt-1">{p.d}</div>
          </li>
        ))}
      </ol>
      {phaseN && null}

      <div className="grid grid-cols-[250px_1fr_290px] gap-5 items-start">
        {/* PAINEL ESQUERDO — perfil */}
        <aside className="sticky top-6 space-y-4">
          <div className="border hair p-4">
            <div className="label mb-2">Cliente</div>
            <select aria-label="Cliente" className="field" value={c.id} onChange={(e) => { const d = openDraft(s, e.target.value); if (d) s.nav({ page: 'motor', id: d.id }); else { setPreviewClient(e.target.value); if (s.route.id) s.nav({ page: 'motor' }) } }}>
              {s.clients.map((x) => <option key={x.id} value={x.id}>{x.nome}{openDraft(s, x.id) ? ' · rascunho' : ''}</option>)}
            </select>
            <div className="mt-2 font-mono text-[11.5px] text-slate">{a ? `${a.id} · ${a.status === 'rascunho' ? 'rascunho' : a.status}` : 'Pré-visualização com o perfil atual'}</div>
          </div>
          <div className="border hair p-4 space-y-4">
            <div className="flex items-end justify-between">
              <div><div className="label">Idade</div><div className="font-display text-[40px] leading-none text-goldink mt-1">{input.idade}</div></div>
              <div className="text-right"><div className="label">Sexo</div><div className="mt-1">{c.sexo === 'M' ? 'Masculino' : 'Feminino'}</div></div>
            </div>
            <div><div className="label">Objetivo</div><div className="mt-1 font-display uppercase text-[15px] leading-tight">{GOALS[input.objetivo]}</div>{input.secundarios.length > 0 && <div className="text-[13px] text-slate mt-0.5">+ {input.secundarios.map((g) => GOALS[g]).join(', ')}</div>}</div>
            <div><div className="label">Experiência</div><div className="mt-1 text-[13px]">{EXPERIENCE[input.experiencia]}</div></div>
            <div>
              <div className="label mb-1.5">Limitações relevantes</div>
              <ul className="space-y-1 text-[13px]">
                {(Object.keys(input.saude) as HealthKey[]).filter((k) => input.saude[k] === 'sim').map((k) => <li key={k} className="flex gap-2"><span className="font-mono text-goldink">×</span>{HEALTH_Q[k].short}</li>)}
                {input.lesoes.map((l) => <li key={l.zona} className="flex gap-2"><span className="font-mono text-goldink">×</span>{ZONES[l.zona]} · {l.estado === 'ativa' ? 'ativa' : 'historial'}</li>)}
                {!input.lesoes.length && !(Object.keys(input.saude) as HealthKey[]).some((k) => input.saude[k] === 'sim') && <li className="text-slate">Nenhuma assinalada</li>}
              </ul>
            </div>
            <div>
              <div className="label mb-1.5">Tempo disponível</div>
              <div className="flex gap-1">{[30, 45, 60, 90].map((t) => <button key={t} onClick={() => setTempo(t)} className={`flex-1 border py-1 font-mono text-[12px] ${input.tempo === t ? 'border-gold text-goldink' : 'hair text-slate hover:text-off'}`}>{t}′</button>)}</div>
            </div>
          </div>
          {allAsk.length > 0 && (
            <div className="border border-gold p-4">
              <div className="flex items-center justify-between mb-2"><span className="label !text-goldink">? Pedidos de esclarecimento</span><span className="font-mono text-[12px] text-goldink">{allAsk.length}</span></div>
              <p className="text-[12.5px] text-slate mb-3">Sem estes dados o motor não assume que o cliente está apto.</p>
              <ul className="space-y-3">
                {allAsk.map((k) => (
                  <li key={k}>
                    <div className="text-[13px] leading-snug mb-1.5">{HEALTH_Q[k].q}?</div>
                    <div className="flex gap-1">
                      <button className="btn-line !px-3 !py-1" onClick={() => answer(k, 'nao')}>Não</button>
                      <button className="btn-line !px-3 !py-1" onClick={() => answer(k, 'sim')}>Sim</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {out.seguranca.alertas.length > 0 && (
            <div className="border hair p-4">
              <div className="label mb-2">Critérios de segurança</div>
              <ul className="space-y-1.5 text-[13px]">{out.seguranca.alertas.map((t) => <li key={t} className="flex gap-2"><span className="font-mono text-goldink">×</span><span>{t}</span></li>)}</ul>
            </div>
          )}
        </aside>

        {/* PAINEL CENTRAL — recomendações */}
        <section className="min-w-0">
          <div className="flex items-center gap-1.5 mb-4 flex-wrap">
            {(['TODOS', ...groups] as const).map((g) => (
              <button key={g} onClick={() => setFilter(g)} className={`chip !px-2 !text-[11px] !tracking-[0.08em] ${filter === g ? 'chip-on' : ''}`}>
                {g === 'TODOS' ? 'Todos' : STATUS_LABEL[g]} <span className="text-slate">{g === 'TODOS' ? out.recs.length : out.recs.filter((r) => r.status === g).length}</span>
              </button>
            ))}
            <select aria-label="Filtrar por categoria" className="field !w-[130px] !py-1 !px-2 ml-auto !text-[13px]" value={cat} onChange={(e) => setCat(e.target.value as Category | '')}>
              <option value="">Todas as categorias</option>{CATEGORY_ORDER.map((k) => <option key={k} value={k}>{CATEGORY_SHORT[k]}</option>)}
            </select>
          </div>

          {groups.map((g) => {
            const list = visible.filter((r) => r.status === g)
            if (!list.length) return null
            const compact = (g === 'NAO_PRIORITARIO' || g === 'BLOQUEADO') && filter !== g
            return (
              <div key={g} className="mb-6">
                <div className="flex items-center gap-3 mb-3">
                  <StatusTag s={g} />
                  <span className="text-[13px] text-slate">{{ RECOMENDADO: 'Adequados ao perfil e ao objetivo', CONDICIONAL: 'Adequados após confirmar critérios', NAO_PRIORITARIO: 'Acrescentam pouco valor a esta avaliação', BLOQUEADO: 'Contraindicação, segurança ou equipamento' }[g]}</span>
                  <span className="flex-1 h-px bg-slate/30" />
                  {compact && <button className="font-mono text-[11.5px] text-slate hover:text-goldink" onClick={() => setShowLow(!showLow)}>{showLow ? 'Recolher' : `Mostrar ${list.length}`}</button>}
                </div>
                {compact && !showLow ? null : compact ? (
                  <div className="border hair">
                    {list.map((r) => <CompactRow key={r.test.id} r={r} inB={sel.includes(r.test.id)} onAdd={() => add(r.test.id)} onRemove={() => remove(r.test.id)} onSheet={() => setSheet(r.test)} />)}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {list.map((r) => (
                      <RecCard key={r.test.id} r={r} recMap={recMap} inB={sel.includes(r.test.id)} rejected={rejected.includes(r.test.id)}
                        onAdd={() => add(r.test.id)} onReject={() => reject(r.test.id)} onRemove={() => remove(r.test.id)} onSheet={() => setSheet(r.test)}
                        onAlt={(alt) => replace(r.test.id, alt)} onAnswer={answer} />
                    ))}
                  </div>
                )}
              </div>
            )
          })}
          {!visible.length && <div className="border hair p-8 text-center text-slate">Sem testes com estes filtros.</div>}
        </section>

        {/* PAINEL DIREITO — bateria */}
        <aside className="sticky top-6 border border-gold/70">
          <div className="p-4 border-b hair">
            <div className="label !text-goldink">Bateria selecionada</div>
            <div className="flex items-end gap-6 mt-3">
              <div><div className="font-display text-[44px] leading-none">{sel.length}</div><div className="label mt-1">testes</div></div>
              <div><div className={`font-display text-[44px] leading-none ${dur > input.tempo ? 'text-goldink' : ''}`}>{dur}<span className="text-[18px] text-slate">′</span></div><div className="label mt-1">de {input.tempo}′ disponíveis</div></div>
            </div>
            <Bar value={dur} max={input.tempo} className="mt-3" />
          </div>
          <ol className="max-h-[300px] overflow-y-auto">
            {ordered.map((id, i) => {
              const r = recMap[id]
              return (
                <li key={id} className="flex items-center gap-2 px-4 py-2 border-b hair text-[13px] group">
                  <span className="font-mono text-[11px] text-slate w-5">{String(i + 1).padStart(2, '0')}</span>
                  <button className="flex-1 text-left truncate hover:text-goldink" onClick={() => setSheet(r.test)}>{r.test.nome}</button>
                  {r.status === 'CONDICIONAL' && <span className="font-mono text-goldink text-[12px]" title="Condicional">?</span>}
                  {r.status === 'BLOQUEADO' && <span className="font-mono text-off text-[12px]" title="Bloqueado">×</span>}
                  <span className="font-mono text-[11px] text-slate">{r.test.duracao}′</span>
                  <button className="font-mono text-[11.5px] text-slate hover:text-goldink px-1" title="Substituir" onClick={() => setSwap(id)}>⇄</button>
                  <button className="font-mono text-[13px] text-slate hover:text-goldink px-1" title="Remover" onClick={() => remove(id)}>×</button>
                </li>
              )
            })}
            {!sel.length && <li className="px-4 py-6 text-[13px] text-slate text-center">Sem testes selecionados.</li>}
          </ol>
          <div className="p-4 border-b hair"><button className="btn-line w-full justify-center" onClick={() => setAdding(true)}>+ Adicionar teste manualmente</button></div>
          <div className="p-4 border-b hair">
            <div className="label mb-2">Equipamento necessário</div>
            <div className="flex flex-wrap gap-1.5">{equip.length ? equip.map((e) => <Tag key={e} tone="dim">{EQUIP[e].label.split(' (')[0]}</Tag>) : <span className="text-[13px] text-slate">—</span>}</div>
          </div>
          <div className="p-4 border-b hair">
            <div className="label mb-2">Cobertura</div>
            <div className="grid grid-cols-4 gap-1">{CATEGORY_ORDER.map((k) => { const n = sel.filter((id) => TEST_MAP[id].categoria === k).length; return <div key={k} title={CATEGORIES[k]} className={`border text-center py-1 ${n ? 'border-gold/70' : 'hair'}`}><div className={`font-display text-[14px] leading-none ${n ? 'text-goldink' : 'text-slate'}`}>{n}</div><div className="font-mono text-[8.5px] uppercase text-slate mt-0.5 tracking-[0.06em]">{CATEGORY_SHORT[k].slice(0, 5)}</div></div> })}</div>
          </div>
          <div className="p-4 border-b hair">
            <div className="label mb-2">Verificação de incompatibilidades</div>
            <ul className="space-y-1.5 text-[13px]">{issues.map((x, i) => <li key={i} className="flex gap-2"><span className={`font-mono ${x.tipo === 'erro' ? 'text-off' : x.tipo === 'aviso' ? 'text-goldink' : 'text-slate'}`}>{x.tipo === 'erro' ? '×' : x.tipo === 'aviso' ? '?' : '→'}</span><span className={x.tipo === 'info' ? 'text-slate' : ''}>{x.texto}</span></li>)}</ul>
          </div>
          <div className="p-4 space-y-2">
            {touched && <button className="btn-ghost w-full justify-center !text-[11px]" onClick={() => { setSel(out.recomendados); setTouched(false); setRejected([]) }}>Repor proposta do motor</button>}
            <button className="btn-gold w-full justify-center" disabled={!sel.length || hasErr} onClick={confirm}>Confirmar bateria final →</button>
            {hasErr && <div className="text-[12px] text-slate text-center">Remove os testes bloqueados para confirmar.</div>}
            {!a && <div className="text-[12px] text-slate text-center">Será criado um rascunho de avaliação para {c.nome.split(' ')[0]}.</div>}
          </div>
        </aside>
      </div>

      {sheet && <TestSheet t={sheet} rec={recMap[sheet.id]} onClose={() => setSheet(null)} onAdd={(id) => { add(id); setSheet(null) }} inBattery={sel.includes(sheet.id)} />}
      {swap && (
        <Modal open onClose={() => setSwap(null)} n="⇄" title={`Substituir ${TEST_MAP[swap].nome}`} width={560}>
          <p className="text-[13px] text-slate mb-4">Alternativas com a mesma finalidade, avaliadas para este cliente:</p>
          <ul className="border hair">
            {[...new Set([...TEST_MAP[swap].alternativas, ...TESTS.filter((t) => t.categoria === TEST_MAP[swap].categoria && t.id !== swap).map((t) => t.id)])].map((id) => {
              const r = recMap[id]
              return (
                <li key={id} className="flex items-center gap-3 px-4 py-3 border-b hair last:border-0">
                  <span className="flex-1"><span className="text-[13.5px]">{r.test.nome}</span><span className="block text-[12.5px] text-slate">{CATEGORY_SHORT[r.test.categoria]} · {r.test.duracao} min{r.motivo ? ` · ${r.motivo}` : ''}</span></span>
                  <StatusTag s={r.status} small />
                  <button className="btn-line !px-3 !py-1" disabled={r.status === 'BLOQUEADO' || sel.includes(id)} onClick={() => replace(swap, id)}>{sel.includes(id) ? 'Na bateria' : 'Usar'}</button>
                </li>
              )
            })}
          </ul>
        </Modal>
      )}
      {adding && <AddModal recMap={recMap} sel={sel} onAdd={add} onClose={() => setAdding(false)} onSheet={setSheet} />}
    </>
  )
}

function RecCard({ r, recMap, inB, rejected, onAdd, onReject, onRemove, onSheet, onAlt, onAnswer }: {
  r: Rec; recMap: Record<string, Rec>; inB: boolean; rejected: boolean; onAdd: () => void; onReject: () => void; onRemove: () => void; onSheet: () => void; onAlt: (id: string) => void; onAnswer: (k: HealthKey, v: Tri) => void
}) {
  const t = r.test
  return (
    <article className={`border transition-colors ${inB ? 'border-gold' : rejected ? 'hair opacity-50' : 'hair hover:border-off/30'}`}>
      <div className="p-4 flex gap-4">
        <div className="w-[52px] shrink-0 text-center">
          <div className="font-display text-[28px] leading-none text-goldink">{r.score}</div>
          <div className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-slate mt-1">relevância</div>
          <Bar value={r.score} className="mt-2" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <button onClick={onSheet} className="font-display uppercase text-[17px] tracking-[0.02em] text-left hover:text-goldink leading-tight">{t.nome}</button>
              <div className="text-[12.5px] text-slate mt-0.5 font-mono uppercase tracking-[0.08em]">{CATEGORY_SHORT[t.categoria]} · {t.duracao} min · {t.capacidade}</div>
            </div>
            <StatusTag s={r.status} small />
          </div>
          <ul className="mt-3 space-y-1">
            {r.razoes.map((x) => <li key={x} className="text-[13px] flex gap-2"><span className="font-mono text-goldink text-[12px] pt-0.5">→</span>{x}</li>)}
            {r.condicoes.map((x) => <li key={x} className="text-[13px] flex gap-2"><span className="font-mono text-goldink text-[12px] pt-0.5">?</span>{x}</li>)}
          </ul>
          {r.esclarecer.length > 0 && (
            <div className="mt-3 border border-dashed border-gold/60 p-3">
              <div className="label !text-goldink mb-2">Confirmar antes de aceitar</div>
              <div className="space-y-2">
                {r.esclarecer.map((k) => (
                  <div key={k} className="flex items-center gap-3 text-[13px]">
                    <span className="flex-1">{HEALTH_Q[k].q}?</span>
                    <button className="font-mono text-[11.5px] uppercase border hair-strong px-2 py-0.5 hover:border-gold hover:text-goldink" onClick={() => onAnswer(k, 'nao')}>Não</button>
                    <button className="font-mono text-[11.5px] uppercase border hair-strong px-2 py-0.5 hover:border-gold hover:text-goldink" onClick={() => onAnswer(k, 'sim')}>Sim</button>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4 mt-3 pt-3 border-t hair">
            <div>
              <div className="label mb-1.5">Critérios</div>
              <ul className="space-y-0.5">{r.criterios.map((x) => <li key={x.label} className="text-[13px] flex gap-2"><span className={`font-mono w-3 ${x.ok === true ? 'text-goldink' : x.ok === false ? 'text-off' : 'text-goldink'}`}>{x.ok === true ? '→' : x.ok === false ? '×' : '?'}</span><span className={x.ok === null ? 'text-off' : 'text-slate'}>{x.label}</span></li>)}</ul>
            </div>
            <div>
              <div className="label mb-1.5">Alternativas</div>
              <div className="flex flex-wrap gap-1.5">
                {t.alternativas.map((id) => { const ar = recMap[id]; return (
                  <button key={id} disabled={ar.status === 'BLOQUEADO'} onClick={() => onAlt(id)} title={inB ? 'Substituir por esta' : 'Adicionar esta'}
                    className="border hair px-2 py-0.5 text-[12.5px] hover:border-gold hover:text-goldink disabled:opacity-40 disabled:line-through">{ar.test.nome.split(' · ')[0]}</button>
                ) })}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="flex border-t hair">
        {inB ? <button className="flex-1 py-2 font-mono text-[11.5px] uppercase tracking-[0.12em] text-goldink hover:bg-gold/10" onClick={onRemove}>[×] Na bateria</button>
          : <button className="flex-1 py-2 font-mono text-[11.5px] uppercase tracking-[0.12em] text-off hover:text-goldink" onClick={onAdd}>+ Aceitar</button>}
        <button className="flex-1 py-2 font-mono text-[11.5px] uppercase tracking-[0.12em] text-slate hover:text-off border-l hair" onClick={onReject}>{rejected ? 'Rejeitado' : '× Rejeitar'}</button>
        <button className="flex-1 py-2 font-mono text-[11.5px] uppercase tracking-[0.12em] text-slate hover:text-off border-l hair" onClick={onSheet}>[ ] Protocolo</button>
      </div>
    </article>
  )
}

function CompactRow({ r, inB, onAdd, onRemove, onSheet }: { r: Rec; inB: boolean; onAdd: () => void; onRemove: () => void; onSheet: () => void }) {
  return (
    <div className="flex items-center gap-4 px-4 py-2.5 border-b hair last:border-0">
      <span className="font-mono text-[12px] text-slate w-6 text-right">{r.score}</span>
      <button onClick={onSheet} className="w-[220px] text-left text-[13px] hover:text-goldink truncate">{r.test.nome}</button>
      <span className="flex-1 text-[13px] text-slate truncate" title={r.motivo}>{r.motivo}</span>
      {r.status !== 'BLOQUEADO' && (inB ? <button className="font-mono text-[11.5px] text-goldink" onClick={onRemove}>[×]</button> : <button className="font-mono text-[11.5px] text-slate hover:text-goldink" onClick={onAdd}>+ Adicionar</button>)}
      {r.status === 'BLOQUEADO' && <span className="font-mono text-[11px] text-slate uppercase">{r.bloqueioTipo === 'equipamento' ? 'Equipamento' : 'Segurança'}</span>}
    </div>
  )
}

function AddModal({ recMap, sel, onAdd, onClose, onSheet }: { recMap: Record<string, Rec>; sel: string[]; onAdd: (id: string) => void; onClose: () => void; onSheet: (t: TestDef) => void }) {
  const [q, setQ] = useState('')
  const list = TESTS.filter((t) => !q || (t.nome + t.capacidade).toLowerCase().includes(q.toLowerCase()))
  return (
    <Modal open onClose={onClose} n="+" title="Adicionar teste manualmente" width={680}>
      <input aria-label="Pesquisar teste ou capacidade" autoFocus className="field mb-4" placeholder="Pesquisar teste ou capacidade" value={q} onChange={(e) => setQ(e.target.value)} />
      {CATEGORY_ORDER.map((k) => {
        const ts = list.filter((t) => t.categoria === k)
        if (!ts.length) return null
        return (
          <div key={k} className="mb-4">
            <div className="label mb-1.5">{CATEGORIES[k]}</div>
            <ul className="border hair">
              {ts.map((t) => { const r = recMap[t.id]; const inB = sel.includes(t.id); return (
                <li key={t.id} className="flex items-center gap-3 px-3 py-2 border-b hair last:border-0 text-[13px]">
                  <button className="flex-1 text-left hover:text-goldink" onClick={() => onSheet(t)}>{t.nome}</button>
                  <span className="font-mono text-[11.5px] text-slate">{t.duracao}′</span>
                  <StatusTag s={r.status} small />
                  <button className="btn-line !px-2.5 !py-0.5" disabled={inB || r.status === 'BLOQUEADO'} onClick={() => onAdd(t.id)}>{inB ? '[×]' : '+'}</button>
                </li>
              ) })}
            </ul>
          </div>
        )
      })}
    </Modal>
  )
}

function Catalogo() {
  const s = useStore()
  const [sheet, setSheet] = useState<TestDef | null>(null)
  const [q, setQ] = useState('')
  const list = TESTS.filter((t) => !q || (t.nome + t.capacidade + t.objetivo).toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <div className="flex items-center gap-3 mb-6">
        <input aria-label="Pesquisar no catálogo" className="field !w-[340px]" placeholder="Pesquisar no catálogo" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="text-[13px] text-slate ml-auto">{TESTS.filter((t) => t.equipamento.every((e) => s.settings.equipamento[e])).length} de {TESTS.length} disponíveis com o equipamento configurado ·</span>
        <button className="btn-ghost !px-0" onClick={() => s.nav({ page: 'definicoes' })}>Configurar equipamento →</button>
      </div>
      {CATEGORY_ORDER.map((k, ci) => {
        const ts = list.filter((t) => t.categoria === k)
        if (!ts.length) return null
        return (
          <section key={k} className="mb-8">
            <div className="flex items-baseline gap-3 mb-3"><span className="font-mono text-[11.5px] text-goldink">{String(ci + 1).padStart(2, '0')}</span><h3 className="font-display uppercase text-[16px] tracking-[0.04em]">{CATEGORIES[k]}</h3><span className="flex-1 h-px bg-gold/40 ml-2" /></div>
            <div className="grid grid-cols-3 gap-3">
              {ts.map((t) => {
                const avail = t.equipamento.every((e) => s.settings.equipamento[e])
                return (
                  <button key={t.id} onClick={() => setSheet(t)} className={`border hair p-4 text-left hover:border-gold group ${avail ? '' : 'opacity-50'}`}>
                    <div className="flex justify-between items-start gap-2">
                      <div className="font-display uppercase text-[15px] leading-tight group-hover:text-goldink">{t.nome}</div>
                      <span className="font-mono text-[11.5px] text-slate shrink-0">{t.duracao}′</span>
                    </div>
                    <div className="text-[13px] text-slate mt-2 leading-snug">{t.objetivo}</div>
                    <div className="flex items-center justify-between mt-3 pt-2 border-t hair">
                      <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-slate">{t.variaveis.length} variáveis · {t.alternativas.length} alternativas</span>
                      <span className={`font-mono text-[11px] uppercase ${avail ? 'text-goldink' : 'text-off'}`}>{avail ? '→ Disponível' : '× Equipamento'}</span>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}
      {sheet && <TestSheet t={sheet} onClose={() => setSheet(null)} />}
    </>
  )
}
