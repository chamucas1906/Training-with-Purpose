import { useEffect, useRef, useState } from 'react'
import { engineInputFrom, useStore } from '../store'
import { Empty, L, SaveIndicator, Tag } from '../components/ui'
import TestSheet from '../components/TestSheet'
import { TEST_MAP, classify } from '../data/tests'
import { runEngine } from '../engine/recommend'
import { CATEGORIES, EQUIP, ageFrom, fmtMetric, num } from '../lib/utils'
import type { ResultValue } from '../types'
import { hasData, resultsFor } from '../lib/results'


export default function Execucao() {
  const s = useStore()
  const a = s.assessments.find((x) => x.id === s.route.id)
  const c = a && s.clients.find((x) => x.id === a.clientId)
  const [i, setI] = useState(() => { const k = a ? a.bateria.findIndex((id) => !hasData(a, id)) : 0; return k < 0 ? 0 : k })
  const [sheet, setSheet] = useState(false)
  if (!a || !c) return <Empty title="Avaliação não encontrada" />
  if (!a.bateria.length) return (
    <Empty title="Bateria por definir">
      <button className="btn-gold mt-4" onClick={() => s.nav({ page: 'motor', id: a.id })}>Abrir motor de testes →</button>
    </Empty>
  )
  const id = a.bateria[Math.min(i, a.bateria.length - 1)]
  const t = TEST_MAP[id]
  const r = a.resultados[id] ?? {}
  const ctx = { idade: ageFrom(c.nascimento, new Date(a.data)), sexo: c.sexo, peso: a.antropo.peso ?? num(a.resultados.peso?.peso) ?? undefined, altura: a.antropo.altura ?? num(a.resultados.imc?.altura) ?? undefined }
  const rec = runEngine(engineInputFrom(c, a, s.settings)).recs.find((x) => x.test.id === id)
  const doneN = a.bateria.filter((x) => hasData(a, x)).length

  const setField = (k: string, v: ResultValue) => {
    const nr = { ...full, [k]: v }
    const antropo = { ...a.antropo }
    const nv = typeof v === 'number' ? v : undefined
    if ((id === 'peso' || id === 'imc') && k === 'peso') antropo.peso = nv
    if (id === 'imc' && k === 'altura') antropo.altura = nv
    if (id === 'perimetros' && ['cintura', 'anca', 'braco', 'coxa'].includes(k)) (antropo as Record<string, number | undefined>)[k] = nv
    if (id === 'bia' && k === 'gordura') antropo.gordura = nv
    if (id === 'bia' && k === 'muscular') antropo.massaMuscular = nv
    s.upsertAssessment({ ...a, antropo, resultados: { ...a.resultados, [id]: nr } })
  }
  // pré-preenche composição a partir da antropometria
  const full = resultsFor(a, id)
  const val = (k: string) => full[k] ?? ''
  const outs = t.calc ? t.calc(Object.fromEntries(t.campos.map((f) => [f.key, val(f.key)])), ctx) : []
  const cl = classify(t, Object.fromEntries(t.campos.map((f) => [f.key, val(f.key)])), ctx)
  const ref = t.ref?.(ctx)

  return (
    <>
      <header className="flex items-end justify-between pb-5 mb-6 border-b hair">
        <div>
          <div className="label mb-2">03 / AVALIAÇÕES / {a.id} / EXECUÇÃO</div>
          <h1 className="h-display text-[34px] leading-none font-medium">Execução dos testes</h1>
          <div className="text-slate mt-2 text-[13.5px]">{c.nome} · {ctx.idade} anos · {doneN} de {a.bateria.length} testes registados</div>
        </div>
        <div className="text-right">
          <SaveIndicator />
          <div className="flex gap-2 mt-3">
            <button className="btn-line" onClick={() => s.nav({ page: 'motor', id: a.id })}>← Bateria</button>
            <button className="btn-gold" onClick={() => s.nav({ page: 'avaliacao', id: a.id })}>Síntese e planeamento →</button>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-[230px_1fr_260px] gap-6 items-start">
        <nav className="sticky top-6">
          <div className="h-[3px] bg-slate/30 mb-4"><div className="h-full bg-gold transition-all" style={{ width: `${(doneN / a.bateria.length) * 100}%` }} /></div>
          <ol className="border hair">
            {a.bateria.map((x, k) => (
              <li key={x}>
                <button onClick={() => setI(k)} className={`w-full flex items-center gap-3 px-3 py-2.5 border-b hair last:border-0 text-left relative ${k === i ? 'text-off' : 'text-slate hover:text-off'}`}>
                  {k === i && <span className="absolute left-0 top-0 bottom-0 w-px bg-gold" />}
                  <span className={`font-mono text-[11.5px] ${k === i ? 'text-goldink' : ''}`}>{String(k + 1).padStart(2, '0')}</span>
                  <span className="flex-1 text-[13px] leading-tight">{TEST_MAP[x].nome}</span>
                  <span className={`font-mono text-[11px] ${hasData(a, x) ? 'text-goldink' : ''}`}>{hasData(a, x) ? '[×]' : '[ ]'}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <section key={id} className="fade-in min-w-0">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-baseline gap-3"><span className="font-display text-[46px] leading-none text-goldink">{String(i + 1).padStart(2, '0')}</span><span className="label">/ {String(a.bateria.length).padStart(2, '0')} · {CATEGORIES[t.categoria]}</span></div>
              <h2 className="font-display uppercase text-[28px] tracking-[0.02em] mt-2">{t.nome}</h2>
              <p className="text-[13.5px] text-slate mt-1 max-w-[560px]">{t.objetivo}</p>
            </div>
            <button className="btn-ghost shrink-0" onClick={() => setSheet(true)}>[ ] Ficha completa</button>
          </div>
          {rec && (rec.status === 'CONDICIONAL' || rec.status === 'BLOQUEADO') && (
            <div className="mt-4 border border-gold p-3 text-[13px]">
              <span className="label !text-goldink mr-2">{rec.status === 'BLOQUEADO' ? '× Bloqueado' : '? Condicional'}</span>
              {rec.motivo ?? [...rec.condicoes, ...rec.esclarecer.map((k) => `confirmar dado de saúde em falta (${k})`)].join(' · ')}
            </div>
          )}
          <div className="h-px bg-gold/60 my-6" />
          <div className="grid grid-cols-2 gap-8">
            <div>
              <div className="label mb-3">Protocolo</div>
              <ol className="space-y-2">{t.protocolo.map((p, k) => <li key={k} className="flex gap-3 text-[13px]"><span className="font-mono text-[11.5px] text-goldink pt-0.5">{String(k + 1).padStart(2, '0')}</span><span>{p}</span></li>)}</ol>
              <div className="label mt-6 mb-2">Equipamento</div>
              <div className="flex flex-wrap gap-1.5">{t.equipamento.length ? t.equipamento.map((e) => <Tag key={e} tone="dim">{EQUIP[e].label}</Tag>) : <span className="text-[13px] text-slate">Nenhum</span>}</div>
            </div>
            <div>
              <div className="label mb-3">Resultados</div>
              <div className="grid grid-cols-2 gap-3">
                {t.campos.map((f) => (
                  <div key={f.key} className={t.campos.length === 1 ? 'col-span-2' : ''}>
                    <L>{f.label}</L>
                    {f.type === 'select' ? (
                      <div className="flex gap-1">{f.options!.map((o) => <button key={o} onClick={() => setField(f.key, o)} className={`flex-1 border py-1.5 font-mono text-[11.5px] uppercase ${val(f.key) === o ? 'border-gold text-goldink' : 'hair text-slate hover:text-off'}`}>{o}</button>)}</div>
                    ) : (
                      <div className="relative">
                        <input type="number" step={f.step ?? 0.1} className="field pr-14 font-mono text-[15px]" value={val(f.key) as number | string}
                          onChange={(e) => setField(f.key, e.target.value === '' ? '' : parseFloat(e.target.value))} />
                        {f.unit && <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11.5px] text-slate">{f.unit}</span>}
                      </div>
                    )}
                    {f.hint && <div className="font-mono text-[11px] text-slate mt-1">{f.hint}</div>}
                  </div>
                ))}
              </div>
              {(outs.length > 0 || cl.value != null) && (
                <div className="mt-5 border hair p-4">
                  <div className="label mb-3">Cálculo automático · demonstrativo</div>
                  <dl className="space-y-1.5">
                    {outs.map((o) => <div key={o.label} className="flex justify-between items-baseline text-[13px]"><dt className="text-slate">{o.label}</dt><dd className={o.strong ? 'font-display text-[22px] text-goldink' : 'font-mono'}>{o.value} <span className="font-mono text-[11.5px] text-slate">{o.unit}</span></dd></div>)}
                  </dl>
                  {cl.band && ref && t.primary && (
                    <div className="mt-3 pt-3 border-t hair flex items-center justify-between text-[13px]">
                      <span className="text-slate">Referência demonstrativa {fmtMetric(ref.lo, t.primary.unit)}–{fmtMetric(ref.hi, t.primary.unit)} {t.primary.unit}</span>
                      <span className={`font-mono text-[12px] uppercase ${cl.band === 'acima' ? 'text-goldink' : ''}`}>{cl.band === 'acima' ? '↑ Acima' : cl.band === 'abaixo' ? '↓ Abaixo' : '= Dentro'}</span>
                    </div>
                  )}
                </div>
              )}
              <div className="mt-5"><L>Observações do Personal Trainer</L>
                <textarea rows={3} className="field resize-none" value={a.obs[id] ?? ''} onChange={(e) => s.upsertAssessment({ ...a, obs: { ...a.obs, [id]: e.target.value } })} placeholder="Técnica, dor, compensações, esforço percebido…" /></div>
            </div>
          </div>
          <div className="flex justify-between mt-10 pt-5 border-t hair">
            <button className="btn-ghost" disabled={i === 0} onClick={() => setI(i - 1)}>← Anterior</button>
            {i < a.bateria.length - 1 ? <button className="btn-line" onClick={() => setI(i + 1)}>Seguinte · {TEST_MAP[a.bateria[i + 1]].nome} →</button>
              : <button className="btn-gold" onClick={() => s.nav({ page: 'avaliacao', id: a.id })}>Concluir testes → Síntese</button>}
          </div>
        </section>

        <aside className="sticky top-6 space-y-4">
          <Stopwatch key={id} preset={id === 'sts30' ? 30 : id === '6mwt' ? 360 : undefined} onUse={(sec) => {
            const f = t.campos.find((x) => x.unit === 's' && (val(x.key) === '' || val(x.key) == null)) ?? t.campos.find((x) => x.unit === 's')
            if (f) { setField(f.key, Math.round(sec * 100) / 100); s.toast(`${f.label}: ${sec.toFixed(2)} s`) }
          }} canUse={t.campos.some((x) => x.unit === 's')} />
          <div className="border hair p-4">
            <div className="label mb-3">Dados usados nos cálculos</div>
            <dl className="grid grid-cols-2 gap-y-1.5 text-[13px]">
              <dt className="text-slate">Idade</dt><dd className="font-mono text-right">{ctx.idade}</dd>
              <dt className="text-slate">Sexo</dt><dd className="font-mono text-right">{c.sexo}</dd>
              <dt className="text-slate">Peso</dt><dd className="font-mono text-right">{ctx.peso ?? '—'} kg</dd>
              <dt className="text-slate">Altura</dt><dd className="font-mono text-right">{ctx.altura ?? '—'} cm</dd>
            </dl>
            {(!ctx.peso || !ctx.altura) && <button className="text-[12.5px] text-goldink mt-3 text-left" onClick={() => s.nav({ page: 'avaliacao', id: a.id })}>? Peso/altura em falta — preencher em Antropometria</button>}
          </div>
        </aside>
      </div>
      {sheet && <TestSheet t={t} rec={rec} onClose={() => setSheet(false)} />}
    </>
  )
}

function Stopwatch({ preset, onUse, canUse }: { preset?: number; onUse: (s: number) => void; canUse: boolean }) {
  const [ms, setMs] = useState(0)
  const [run, setRun] = useState(false)
  const start = useRef(0)
  const base = useRef(0)
  useEffect(() => {
    if (!run) return
    start.current = performance.now()
    const id = window.setInterval(() => {
      const v = base.current + (performance.now() - start.current)
      setMs(v)
      if (preset && v >= preset * 1000) { setRun(false); setMs(preset * 1000) }
    }, 33)
    return () => { window.clearInterval(id); const v = base.current + (performance.now() - start.current); base.current = preset ? Math.min(preset * 1000, v) : v }
  }, [run])
  const shown = preset ? Math.max(0, preset * 1000 - ms) : ms
  const sec = shown / 1000
  const mm = Math.floor(sec / 60), ss = Math.floor(sec % 60), cs = Math.floor((sec * 100) % 100)
  return (
    <div className="border border-gold/70 p-4">
      <div className="label mb-2">{preset ? `Temporizador · ${preset >= 60 ? preset / 60 + ' min' : preset + ' s'}` : 'Cronómetro'}</div>
      <div className="font-display text-[46px] leading-none tabular-nums">{String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}<span className="text-[22px] text-slate">.{String(cs).padStart(2, '0')}</span></div>
      <div className="flex gap-1 mt-3">
        <button className={run ? 'btn-line flex-1 justify-center' : 'btn-gold flex-1 justify-center'} onClick={() => setRun(!run)}>{run ? 'Parar' : ms ? 'Retomar' : 'Iniciar'}</button>
        <button className="btn-ghost" onClick={() => { setRun(false); base.current = 0; setMs(0) }}>Repor</button>
      </div>
      {!preset && canUse && ms > 0 && !run && <button className="btn-line w-full justify-center mt-2" onClick={() => onUse(ms / 1000)}>Usar {(ms / 1000).toFixed(2)} s →</button>}
    </div>
  )
}
