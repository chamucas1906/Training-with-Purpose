import { useEffect, useMemo, useState } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { clientAssessments, useStore } from '../store'
import { Empty, PageHeader, Panel, SectionTitle, Seg, chartAxis, chartTooltip } from '../components/ui'
import { CATEGORIES, GOALS, fmtDate, fmtMetric, fmtShort } from '../lib/utils'
import { VERDICT_LABEL, metricsFor, verdict, type Metric, type Verdict } from '../lib/metrics'
import type { Assessment, Category } from '../types'

const vTone = (v: Verdict) => (v === 'melhoria' ? 'border-gold text-goldink' : v === 'regressao' ? 'border-off/70 text-off' : 'hair text-slate')
const SHORT: Record<Verdict, string> = { melhoria: '↑ Melhoria', regressao: '↓ Regressão', estavel: '= Estável', neutro: '· Variação', 'sem-dados': '— Sem dados' }
const lineColors = ['#C9A961', '#0F1B2D', '#5A6B7D', 'rgba(201,169,97,0.55)']

export default function Evolucao() {
  const s = useStore()
  const eligible = s.clients.filter((c) => clientAssessments(s, c.id).filter((a) => a.status === 'concluida').length >= 1)
  const [cid, setCid] = useState(s.route.id && eligible.some((c) => c.id === s.route.id) ? s.route.id : eligible.find((c) => clientAssessments(s, c.id).filter((a) => a.status === 'concluida').length > 1)?.id ?? eligible[0]?.id)
  const c = s.clients.find((x) => x.id === cid)
  const list = c ? clientAssessments(s, c.id).filter((a) => a.status === 'concluida') : []
  const [A, setA] = useState<string>(list[0]?.id)
  const [B, setB] = useState<string>(list[list.length - 1]?.id)
  const [grp, setGrp] = useState<'todos' | 'fisicos' | 'antropo'>('todos')
  useEffect(() => { setA(list[0]?.id); setB(list[list.length - 1]?.id) }, [cid])
  const metrics = useMemo(() => (c ? metricsFor(c, c.objetivo, list) : []), [c, list])
  if (!c) return <Empty title="Sem avaliações concluídas" />
  const a = list.find((x) => x.id === A) ?? list[0]
  const b = list.find((x) => x.id === B) ?? list[list.length - 1]
  const series = (keys: string[]) => list.map((x) => ({ d: fmtShort(x.data), ...Object.fromEntries(keys.map((k) => [metrics.find((m) => m.key === k)?.label ?? k, (() => { const v = metrics.find((m) => m.key === k)?.get(x); return v == null ? undefined : Math.round(v * 100) / 100 })()])) }))
  const kpis = ['peso', 'gordura', 'cintura', 'muscular'].map((k) => metrics.find((m) => m.key === k)!).filter((m) => m && (m.get(a) != null || m.get(b) != null))
  const testMetrics = metrics.filter((m) => m.group !== 'Antropometria' && m.group !== 'Composição' && list.filter((x) => m.get(x) != null).length >= 1)
  const cats = [...new Set(testMetrics.map((m) => m.group as Category))]
  const rows = metrics.filter((m) => grp === 'todos' || (grp === 'antropo' ? m.group === 'Antropometria' || m.group === 'Composição' : m.group !== 'Antropometria' && m.group !== 'Composição'))
  const counts = metrics.reduce((acc, m) => { const v = verdict(m, m.get(a), m.get(b)); acc[v] = (acc[v] ?? 0) + 1; return acc }, {} as Record<Verdict, number>)

  return (
    <>
      <PageHeader n="05 / EVOLUÇÃO" title="Evolução" sub={`${GOALS[c.objetivo]} · ${list.length} avaliações concluídas`}
        right={<select aria-label="Cliente" className="field !w-[260px]" value={cid} onChange={(e) => setCid(e.target.value)}>{eligible.map((x) => <option key={x.id} value={x.id}>{x.nome} · {clientAssessments(s, x.id).filter((y) => y.status === 'concluida').length} aval.</option>)}</select>} />

      {list.length < 2 && <div className="border border-gold p-4 mb-6 text-[13px]">Este cliente tem apenas uma avaliação concluída. A comparação fica disponível após a primeira reavaliação.</div>}

      <div className="flex items-end gap-4 mb-6">
        <div><div className="label mb-1.5">Avaliação base · A</div><Picker label="Avaliação base" list={list} v={a.id} onChange={setA} /></div>
        <span className="font-mono text-goldink pb-2">→</span>
        <div><div className="label mb-1.5">Comparar com · B</div><Picker label="Comparar com" list={list} v={b.id} onChange={setB} /></div>
        <div className="ml-auto flex gap-5 text-[13px] pb-1.5">
          <span><span className="font-display text-[22px] text-goldink mr-1.5">{counts.melhoria ?? 0}</span>melhorias</span>
          <span><span className="font-display text-[22px] mr-1.5">{counts.regressao ?? 0}</span>regressões</span>
          <span><span className="font-display text-[22px] text-slate mr-1.5">{(counts.estavel ?? 0) + (counts.neutro ?? 0)}</span>sem alteração relevante</span>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-6">
        {kpis.map((m) => {
          const va = m.get(a), vb = m.get(b), v = verdict(m, va, vb)
          return (
            <div key={m.key} className="border hair p-5">
              <div className="label">{m.label}</div>
              <div className="flex items-baseline gap-2 mt-3"><span className="font-display text-[40px] leading-none">{fmtMetric(vb, m.unit)}</span><span className="font-mono text-[12px] text-slate">{m.unit}</span></div>
              <div className="flex items-center justify-between mt-3">
                <span className="font-mono text-[12.5px] text-slate">{va != null && vb != null ? `${vb - va > 0 ? '+' : ''}${fmtMetric(vb - va, m.unit === 's' ? 'x' : m.unit)} desde A` : '—'}</span>
                <span className={`border px-1.5 py-0.5 font-mono text-[12px] uppercase tracking-[0.1em] ${vTone(v)}`}>{SHORT[v]}</span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <ChartPanel n="01" title="Peso corporal" data={series(['peso'])} keys={['Peso corporal']} unit="kg" a={a} b={b} />
        <ChartPanel n="02" title="Composição corporal" data={series(['gordura', 'muscular'])} keys={['Massa gorda', 'Massa muscular']} unit="" a={a} b={b} dual />
      </div>
      <div className="grid grid-cols-2 gap-4 mb-8">
        <ChartPanel n="03" title="Perímetros" data={series(['cintura', 'anca', 'braco', 'coxa'])} keys={['Perímetro da cintura', 'Perímetro da anca', 'Perímetro do braço', 'Perímetro da coxa']} unit="cm" a={a} b={b} legend />
        <Panel>
          <SectionTitle n="04" title="Resultados dos testes físicos" right={<span className="label">variação A → B</span>} />
          <div className="space-y-4 max-h-[250px] overflow-y-auto pr-1">
            {cats.map((k) => (
              <div key={k}>
                <div className="label mb-1.5">{CATEGORIES[k]}</div>
                {testMetrics.filter((m) => m.group === k).map((m) => <TestRow key={m.key} m={m} list={list} a={a} b={b} />)}
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {(['forca', 'cardio'] as Category[]).map((k, ix) => {
        const ms = testMetrics.filter((m) => m.group === k)
        if (!ms.length) return null
        return (
          <div key={k} className="mb-4">
            <SectionTitle n={`0${5 + ix}`} title={k === 'forca' ? 'Evolução da força' : 'Evolução da capacidade cardiorrespiratória'} />
            <div className="grid grid-cols-3 gap-4">
              {ms.map((m) => <ChartPanel key={m.key} title={m.label} data={series([m.key])} keys={[m.label]} unit={m.unit} a={a} b={b} small note={m.nota} />)}
            </div>
          </div>
        )
      })}

      <Panel pad={false} className="mt-6">
        <div className="p-5 pb-3 flex items-center justify-between">
          <SectionTitle n="07" title={`Comparação ${fmtShort(a.data)} → ${fmtShort(b.data)}`} className="!mb-0" />
          <Seg value={grp} onChange={setGrp} options={[{ v: 'todos', l: 'Todos' }, { v: 'antropo', l: 'Antropometria' }, { v: 'fisicos', l: 'Testes físicos' }]} />
        </div>
        <table className="w-full text-[13px]">
          <thead><tr className="label text-left border-y hair"><th className="px-5 py-2.5 font-normal">Indicador</th><th className="font-normal text-right">A</th><th className="font-normal text-right">B</th><th className="font-normal text-right">Δ</th><th className="font-normal pl-8">Interpretação</th><th className="font-normal pr-5">Critério</th></tr></thead>
          <tbody>
            {rows.map((m) => {
              const va = m.get(a), vb = m.get(b), v = verdict(m, va, vb)
              if (va == null && vb == null) return null
              const d = va != null && vb != null ? vb - va : null
              return (
                <tr key={m.key} className="border-b hair row-hover">
                  <td className="px-5 py-2.5">{m.label} <span className="text-slate text-[12.5px]">{m.unit}</span></td>
                  <td className="font-mono text-right text-slate">{fmtMetric(va, m.unit)}</td>
                  <td className="font-mono text-right">{fmtMetric(vb, m.unit)}</td>
                  <td className="font-mono text-right">{d == null ? '—' : `${d > 0 ? '+' : ''}${fmtMetric(d, m.unit === 's' ? 'x' : m.unit)}`}</td>
                  <td className="pl-8"><span className={`border px-2 py-0.5 font-mono text-[12px] uppercase tracking-[0.1em] ${vTone(v)}`}>{VERDICT_LABEL[v]}</span></td>
                  <td className="pr-5 text-[12.5px] text-slate">{m.nota} · limiar {fmtMetric(m.mcid, m.unit === 's' ? 'x' : m.unit)} {m.unit}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="px-5 py-3 text-[12.5px] text-slate">A interpretação depende do indicador e do objetivo. Diferenças abaixo do limiar são tratadas como sem alteração relevante. Limiares demonstrativos.</p>
      </Panel>
    </>
  )
}

function Picker({ list, v, onChange, label }: { list: Assessment[]; v: string; onChange: (v: string) => void; label: string }) {
  return <select aria-label={label} className="field !w-[240px] font-mono text-[13px]" value={v} onChange={(e) => onChange(e.target.value)}>{list.map((x) => <option key={x.id} value={x.id}>{fmtDate(x.data)} · {x.tipo === 'inicial' ? 'Inicial' : 'Reaval.'}</option>)}</select>
}

function TestRow({ m, list, a, b }: { m: Metric; list: Assessment[]; a: Assessment; b: Assessment }) {
  const va = m.get(a), vb = m.get(b), v = verdict(m, va, vb)
  const vals = list.map((x) => m.get(x)).filter((x): x is number => x != null)
  return (
    <div className="flex items-center gap-3 py-1.5 border-b hair text-[13px]">
      <span className="flex-1 truncate">{m.label}</span>
      <span className="font-mono text-slate w-[54px] text-right">{fmtMetric(va, m.unit)}</span>
      <span className="font-mono text-goldink">→</span>
      <span className="font-mono w-[54px]">{fmtMetric(vb, m.unit)}</span>
      <Spark vals={vals} />
      <span className={`border px-1.5 py-0.5 font-mono text-[12px] uppercase tracking-[0.08em] w-[92px] text-center ${vTone(v)}`}>{SHORT[v]}</span>
    </div>
  )
}

function Spark({ vals }: { vals: number[] }) {
  if (vals.length < 2) return <span className="w-[54px]" />
  const mn = Math.min(...vals), mx = Math.max(...vals), w = 54, h = 16
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * w},${h - (mx === mn ? h / 2 : ((v - mn) / (mx - mn)) * h)}`).join(' ')
  return <svg width={w} height={h} className="shrink-0"><polyline points={pts} fill="none" stroke="#C9A961" strokeWidth={1.25} /></svg>
}

function ChartPanel({ n, title, data, keys, unit, a, b, dual, legend, small, note }: { n?: string; title: string; data: Record<string, unknown>[]; keys: string[]; unit: string; a: Assessment; b: Assessment; dual?: boolean; legend?: boolean; small?: boolean; note?: string }) {
  const has = data.some((d) => keys.some((k) => d[k] != null))
  const da = fmtShort(a.data), db = fmtShort(b.data)
  return (
    <Panel>
      <SectionTitle n={n} title={title} right={unit && <span className="label">{unit}</span>} className={small ? '!mb-2' : ''} />
      {note && <div className="text-[12px] text-slate -mt-1 mb-2">{note}</div>}
      {has ? (
        <div className={small ? 'h-[130px] -ml-3' : 'h-[210px] -ml-3'}>
          <ResponsiveContainer>
            <LineChart accessibilityLayer data={data}>
              <CartesianGrid vertical={false} stroke="rgba(90,107,125,0.2)" />
              <XAxis dataKey="d" {...chartAxis} axisLine={false} />
              <YAxis yAxisId="a" {...chartAxis} axisLine={false} width={38} domain={['auto', 'auto']} />
              {dual && <YAxis yAxisId="b" orientation="right" {...chartAxis} axisLine={false} width={34} domain={['auto', 'auto']} />}
              <Tooltip {...chartTooltip} />
              {legend && <Legend wrapperStyle={{ fontFamily: 'JetBrains Mono', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#465668' }} iconType="plainline" />}
              {keys.map((k, i) => (
                <Line key={k} yAxisId={dual && i === 1 ? 'b' : 'a'} dataKey={k} stroke={lineColors[i]} strokeWidth={i === 0 ? 2 : 1.5} strokeDasharray={i === 2 ? '4 3' : undefined} connectNulls
                  dot={(p: { cx?: number; cy?: number; payload?: { d: string }; index?: number }) => { const sel = p.payload?.d === da || p.payload?.d === db; return <circle key={`${k}-${p.index}`} cx={p.cx} cy={p.cy} r={sel ? 4.5 : 2.5} fill={sel ? '#0F1B2D' : lineColors[i]} stroke={lineColors[i]} strokeWidth={sel ? 2 : 0} /> }}
                  activeDot={{ r: 5, fill: '#C9A961' }} animationDuration={500} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : <div className="text-[13px] text-slate py-8">Sem dados registados.</div>}
    </Panel>
  )
}
