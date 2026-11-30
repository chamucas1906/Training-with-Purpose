import { useEffect, useState } from 'react'
import { clientAssessments, useStore } from '../store'
import { Empty, Logo, Modal, PageHeader } from '../components/ui'
import { TEST_MAP, classify } from '../data/tests'
import { CATEGORIES, CATEGORY_ORDER, EXPERIENCE, GOALS, ageFrom, fmtDate, fmtMetric, fmtNum, fmtShort } from '../lib/utils'
import { VERDICT_LABEL, metricsFor, verdict } from '../lib/metrics'
import { resultsFor } from '../lib/results'
import type { Assessment, Category, Client } from '../types'

export default function Relatorios() {
  const s = useStore()
  const done = s.assessments.filter((a) => a.status === 'concluida').sort((a, b) => b.data.localeCompare(a.data))
  const [id, setId] = useState(s.route.id && done.some((a) => a.id === s.route.id) ? s.route.id : done[0]?.id)
  const [exp, setExp] = useState<0 | 1 | 2>(0)
  const a = done.find((x) => x.id === id)
  const c = a && s.clients.find((x) => x.id === a.clientId)
  useEffect(() => { if (exp === 1) { const t = window.setTimeout(() => setExp(2), 1400); return () => window.clearTimeout(t) } }, [exp])
  if (!a || !c) return <Empty title="Sem relatórios disponíveis">Conclui uma avaliação para gerar o primeiro relatório.</Empty>
  const prev = clientAssessments(s, c.id).filter((x) => x.status === 'concluida' && x.data < a.data).pop()
  const fname = `RC_Relatorio_${c.nome.replace(/\s+/g, '-')}_${a.data.slice(0, 10)}.pdf`
  const copy = async () => {
    const txt = `Relatório de avaliação física — ${c.nome}\n${fmtDate(a.data)}\n\nPontos fortes:\n${a.sintese.fortes.map((x) => '· ' + x).join('\n')}\n\nÁreas a desenvolver:\n${a.sintese.desenvolver.map((x) => '· ' + x).join('\n')}\n\nPróxima reavaliação: ${fmtDate(a.plano.reavaliacao)}\n${s.settings.handle}`
    try { await navigator.clipboard.writeText(txt); s.toast('Resumo copiado para a área de transferência') } catch { s.toast('Não foi possível copiar neste ambiente') }
  }
  return (
    <>
      <PageHeader n="06 / RELATÓRIOS" title="Relatórios" sub="Relatórios individuais com a tua identidade visual"
        right={<><button className="btn-line" onClick={copy}>Copiar resumo</button><button className="btn-line" onClick={() => s.nav({ page: 'avaliacao', id: a.id })}>Editar síntese</button><button className="btn-gold" onClick={() => setExp(1)}>↓ Exportar PDF</button></>} />
      <div className="grid grid-cols-[260px_1fr] gap-6 items-start">
        <aside className="sticky top-6 border hair max-h-[calc(100vh-60px)] overflow-y-auto">
          {done.map((x) => {
            const cc = s.clients.find((y) => y.id === x.clientId)!
            return (
              <button key={x.id} onClick={() => setId(x.id)} className={`w-full text-left px-4 py-3 border-b hair relative ${x.id === id ? 'text-off' : 'text-slate hover:text-off'}`}>
                {x.id === id && <span className="absolute left-0 top-0 bottom-0 w-px bg-gold" />}
                <div className="flex justify-between"><span className="text-[13px]">{cc.nome}</span><span className="font-mono text-[11.5px]">{fmtShort(x.data)}</span></div>
                <div className="font-mono text-[11px] uppercase tracking-[0.1em] mt-0.5">{x.id} · {x.tipo === 'inicial' ? 'Inicial' : 'Reavaliação'}</div>
              </button>
            )
          })}
        </aside>
        <div className="overflow-x-auto pb-10"><Report a={a} c={c} prev={prev} /></div>
      </div>
      <Modal open={exp > 0} onClose={() => setExp(0)} n="PDF" title="Exportar relatório" width={520}
        footer={exp === 2 && <button className="btn-gold" onClick={() => setExp(0)}>Fechar</button>}>
        {exp === 1 ? (
          <div className="py-4">
            <div className="label mb-3">A gerar documento</div>
            <div className="h-[3px] bg-slate/30 overflow-hidden"><div className="h-full bg-gold grow" /></div>
            <div className="font-mono text-[12px] text-slate mt-3">{fname}</div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-3"><span className="font-mono text-goldink text-[18px]">[×]</span><span className="font-display uppercase text-[17px]">PDF pronto · demonstração</span></div>
            <div className="font-mono text-[13px] border hair px-3 py-2">{fname} · 2 páginas · A4</div>
            <p className="text-[13px] text-slate">Neste protótipo a exportação é simulada: não é criado nenhum ficheiro. Na versão final, o PDF replica a pré-visualização ao lado.</p>
          </div>
        )}
      </Modal>
    </>
  )
}

function H({ n, t }: { n: string; t: string }) {
  return <div className="flex items-baseline gap-3 mb-4 mt-9"><span className="font-mono text-[11px] text-goldink">{n}</span><h3 className="font-display uppercase tracking-[0.05em] text-[15px] text-off">{t}</h3><span className="flex-1 h-px bg-gold/50" /></div>
}

function Report({ a, c, prev }: { a: Assessment; c: Client; prev?: Assessment }) {
  const { settings } = useStore()
  const idade = ageFrom(c.nascimento, new Date(a.data))
  const ctx = { idade, sexo: c.sexo, peso: a.antropo.peso, altura: a.antropo.altura }
  const tests = a.bateria.filter((id) => TEST_MAP[id]?.primary && TEST_MAP[id].categoria !== 'composicao')
  const rows = tests.map((id) => { const t = TEST_MAP[id]; const cl = classify(t, resultsFor(a, id), ctx); return { t, cl, ref: t.ref?.(ctx) } })
  const bandScore = { acima: 100, dentro: 66, abaixo: 33 }
  const catProfile = CATEGORY_ORDER.filter((k) => k !== 'composicao').map((k) => {
    const rs = rows.filter((r) => r.t.categoria === k && r.cl.band)
    return { k, n: rs.length, v: rs.length ? Math.round(rs.reduce((x, r) => x + bandScore[r.cl.band!], 0) / rs.length) : null }
  }).filter((x) => x.n)
  const metrics = metricsFor(c, a.objetivos.principal, prev ? [prev, a] : [a])
  const comp = prev ? metrics.map((m) => ({ m, va: m.get(prev), vb: m.get(a) })).filter((x) => x.va != null && x.vb != null) : []
  const n = { acima: rows.filter((r) => r.cl.band === 'acima').length, dentro: rows.filter((r) => r.cl.band === 'dentro').length, abaixo: rows.filter((r) => r.cl.band === 'abaixo').length }
  const imc = a.antropo.peso && a.antropo.altura ? a.antropo.peso / Math.pow(a.antropo.altura / 100, 2) : null
  const resumo = a.sintese.notas || `Avaliação com ${rows.length} testes físicos: ${n.acima} acima da referência, ${n.dentro} dentro e ${n.abaixo} abaixo. ${n.abaixo > n.acima ? 'O ponto de partida tem margem clara de progressão nas capacidades assinaladas.' : 'O perfil mostra uma base sólida; o foco está em afinar as áreas a desenvolver.'}`

  return (
    <article className="w-[794px] mx-auto border hair-strong bg-navy relative grain">
      <div className="px-14 pt-12 pb-10">
        <div className="flex justify-between items-start">
          <div className="font-mono text-[11px] text-slate tracking-[0.14em]">01 / 02 · RELATÓRIO DE AVALIAÇÃO FÍSICA</div>
          <Logo size={26} descriptor={false} />
        </div>
        <div className="mt-14">
          <div className="font-mono text-[11.5px] text-goldink tracking-[0.16em]">HYBRID PHYSICAL PERFORMANCE ASSESSMENT</div>
          <h1 className="font-display uppercase text-[54px] leading-[0.95] mt-3">{c.nome}</h1>
          <div className="h-px bg-gold mt-6 w-24" />
        </div>
        <dl className="grid grid-cols-4 gap-6 mt-7 text-[13px]">
          {[['ID', c.id], ['Idade', `${idade} anos`], ['Data', fmtDate(a.data)], ['Tipo', a.tipo === 'inicial' ? 'Avaliação inicial' : 'Reavaliação']].map(([k, v]) => <div key={k}><dt className="font-mono text-[11px] tracking-[0.14em] text-slate uppercase">{k}</dt><dd className="mt-1">{v}</dd></div>)}
        </dl>

        <H n="01" t="Objetivos" />
        <div className="grid grid-cols-[1fr_200px] gap-8">
          <div>
            <div className="font-display uppercase text-[24px] text-goldink leading-tight">{GOALS[a.objetivos.principal]}</div>
            {a.objetivos.secundarios.length > 0 && <div className="text-[13px] text-slate mt-1">Secundários: {a.objetivos.secundarios.map((g) => GOALS[g]).join(', ')}</div>}
            {a.objetivos.notas && <p className="text-[13px] mt-3 leading-relaxed"><span className="text-goldink font-display text-[22px] leading-none mr-1">"</span>{a.objetivos.notas}</p>}
          </div>
          <dl className="text-[13px] space-y-2">
            <div className="flex justify-between"><dt className="text-slate">Experiência</dt><dd>{EXPERIENCE[a.historico.experiencia]}</dd></div>
            <div className="flex justify-between"><dt className="text-slate">Motivação</dt><dd className="font-mono">{a.objetivos.motivacao}/10</dd></div>
            {a.objetivos.prazo && <div className="flex justify-between"><dt className="text-slate">Marco</dt><dd>{a.objetivos.prazo}</dd></div>}
          </dl>
        </div>

        <H n="02" t="Resumo da condição física" />
        <p className="text-[13.5px] leading-relaxed">{resumo}</p>
        {catProfile.length > 0 && (
          <div className="mt-5 space-y-2.5">
            {catProfile.map((x) => (
              <div key={x.k} className="grid grid-cols-[190px_1fr_54px] items-center gap-4">
                <span className="text-[13px] text-slate">{CATEGORIES[x.k as Category]}</span>
                <div className="h-[6px] bg-slate/25 relative">
                  <div className="h-full bg-gold" style={{ width: `${x.v}%` }} />
                  {[33, 66].map((p) => <span key={p} className="absolute top-[-3px] bottom-[-3px] w-px bg-navy" style={{ left: `${p}%` }} />)}
                </div>
                <span className="font-mono text-[11px] text-right uppercase">{x.v! >= 90 ? 'Acima' : x.v! >= 60 ? 'Dentro' : 'Abaixo'}</span>
              </div>
            ))}
            <div className="grid grid-cols-[190px_1fr_54px] gap-4"><span /><div className="flex justify-between font-mono text-[11px] text-slate uppercase tracking-[0.1em]"><span>Abaixo</span><span>Dentro</span><span>Acima</span></div></div>
          </div>
        )}

        <H n="03" t="Indicadores antropométricos" />
        <div className="grid grid-cols-4 border-t border-l hair">
          {[['Peso', a.antropo.peso, 'kg', prev?.antropo.peso], ['IMC', imc, 'kg/m²', prev?.antropo.peso && prev.antropo.altura ? prev.antropo.peso / Math.pow(prev.antropo.altura / 100, 2) : undefined], ['Cintura', a.antropo.cintura, 'cm', prev?.antropo.cintura], ['Anca', a.antropo.anca, 'cm', prev?.antropo.anca],
            ['Braço', a.antropo.braco, 'cm', prev?.antropo.braco], ['Coxa', a.antropo.coxa, 'cm', prev?.antropo.coxa], ['Massa gorda', a.antropo.gordura, '%', prev?.antropo.gordura], ['Massa muscular', a.antropo.massaMuscular, 'kg', prev?.antropo.massaMuscular]].map(([l, v, u, p]) => (
            <div key={l as string} className="border-r border-b hair p-3">
              <div className="font-mono text-[11px] tracking-[0.12em] uppercase text-slate">{l as string}</div>
              <div className="font-display text-[24px] mt-1 leading-none">{fmtNum(v as number | null)}<span className="font-mono text-[11px] text-slate ml-1">{u as string}</span></div>
              {p != null && v != null && <div className="font-mono text-[11px] text-slate mt-1">{(v as number) - (p as number) > 0 ? '+' : ''}{fmtNum((v as number) - (p as number))} vs anterior</div>}
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-dashed hair-strong" />
      <div className="px-14 pt-10 pb-12">
        <div className="flex justify-between items-start"><div className="font-mono text-[11px] text-slate tracking-[0.14em]">02 / 02 · {c.nome.toUpperCase()}</div><span className="font-mono text-[11px] text-slate">{a.id}</span></div>

        <H n="04" t="Resultados dos testes" />
        <table className="w-full text-[13px]">
          <thead><tr className="font-mono text-[11px] uppercase tracking-[0.12em] text-slate text-left border-b hair"><th className="py-2 font-normal">Teste</th><th className="font-normal text-right">Resultado</th><th className="font-normal text-right">Referência*</th><th className="font-normal text-right">Leitura</th></tr></thead>
          <tbody>
            {rows.map(({ t, cl, ref }) => (
              <tr key={t.id} className="border-b hair">
                <td className="py-2">{t.nome}<span className="block text-[11.5px] text-slate">{t.capacidade}</span></td>
                <td className="text-right font-mono">{fmtMetric(cl.value, t.primary!.unit)} <span className="text-slate text-[11px]">{t.primary!.unit}</span></td>
                <td className="text-right font-mono text-slate text-[12px]">{ref ? `${fmtMetric(ref.lo, t.primary!.unit)}–${fmtMetric(ref.hi, t.primary!.unit)}` : '—'}</td>
                <td className={`text-right font-mono text-[11.5px] uppercase ${cl.band === 'acima' ? 'text-goldink' : cl.band === 'abaixo' ? 'text-off' : 'text-slate'}`}>{cl.band === 'acima' ? '↑ Acima' : cl.band === 'abaixo' ? '↓ Abaixo' : cl.band === 'dentro' ? '= Dentro' : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="grid grid-cols-2 gap-10">
          <div><H n="05" t="Pontos fortes" /><ul className="space-y-2">{(a.sintese.fortes.length ? a.sintese.fortes : ['—']).map((x) => <li key={x} className="flex gap-3 text-[13px]"><span className="font-mono text-goldink">→</span>{x}</li>)}</ul></div>
          <div><H n="06" t="Áreas a desenvolver" /><ul className="space-y-2">{(a.sintese.desenvolver.length ? a.sintese.desenvolver : ['—']).map((x) => <li key={x} className="flex gap-3 text-[13px]"><span className="font-mono text-goldink">×</span>{x}</li>)}</ul></div>
        </div>

        <H n="07" t="Recomendações" />
        <div className="grid grid-cols-3 gap-6 text-[13px] mb-4">
          <div><div className="font-mono text-[11px] uppercase tracking-[0.12em] text-slate">Frequência</div><div className="mt-1">{a.plano.frequencia || '—'}</div></div>
          <div><div className="font-mono text-[11px] uppercase tracking-[0.12em] text-slate">Acompanhamento</div><div className="mt-1">{a.plano.servico || '—'}</div></div>
          <div><div className="font-mono text-[11px] uppercase tracking-[0.12em] text-slate">Próxima reavaliação</div><div className="mt-1 font-display text-[20px] text-goldink leading-none">{fmtDate(a.plano.reavaliacao)}</div></div>
        </div>
        <p className="text-[13px] leading-relaxed">{a.plano.notas || `Prioridade às áreas a desenvolver identificadas, mantendo o trabalho que sustenta os pontos fortes. A reavaliação permite medir o efeito do plano nos mesmos testes e nas mesmas condições.`}</p>

        {prev && comp.length > 0 && (
          <>
            <H n="08" t={`Comparação com ${fmtDate(prev.data)}`} />
            <div className="grid grid-cols-2 gap-x-8">
              {comp.slice(0, 12).map(({ m, va, vb }) => {
                const v = verdict(m, va, vb)
                return (
                  <div key={m.key} className="flex items-center gap-3 py-1.5 border-b hair text-[13px]">
                    <span className="flex-1 truncate">{m.label}</span>
                    <span className="font-mono text-slate">{fmtMetric(va, m.unit)}</span><span className="font-mono text-goldink text-[11px]">→</span><span className="font-mono">{fmtMetric(vb, m.unit)}</span>
                    <span className={`font-mono text-[11px] uppercase w-[78px] text-right ${v === 'melhoria' ? 'text-goldink' : v === 'regressao' ? 'text-off' : 'text-slate'}`}>{VERDICT_LABEL[v].replace('Sem alteração relevante', 'Estável').replace('Variação sem juízo', 'Variação')}</span>
                  </div>
                )
              })}
            </div>
          </>
        )}

        <div className="mt-12 pt-5 border-t border-gold/70 flex items-end justify-between">
          <div>
            <div className="font-display uppercase text-[15px]">{settings.nome}</div>
            <div className="font-mono text-[11px] text-slate mt-0.5 tracking-[0.1em]">{settings.titulo.toUpperCase()}</div>
          </div>
          <div className="flex gap-4 font-mono text-[11px] text-slate"><span className="text-goldink">01</span><span>02</span><span>03</span></div>
          <div className="font-mono text-[12px] text-goldink">{settings.handle}</div>
        </div>
        <p className="font-mono text-[11px] text-slate mt-4 leading-relaxed">* Valores de referência e cálculos demonstrativos, sem validação científica. Este relatório não substitui avaliação médica.</p>
      </div>
    </article>
  )
}
