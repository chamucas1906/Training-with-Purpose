import { useMemo, useState } from 'react'
import { clientAssessments, engineInputFrom, useStore } from '../store'
import { Empty, L, NumInput, Panel, SaveIndicator, SectionTitle, Seg, StatusTag, Tag, TriToggle } from '../components/ui'
import { runEngine } from '../engine/recommend'
import { TEST_MAP, classify } from '../data/tests'
import { CATEGORY_SHORT, EXPERIENCE, GOALS, HEALTH_KEYS, HEALTH_Q, SERVICOS, ZONES, addDays, ageFrom, fmtDate, fmtMetric, fmtNum, fmtTime, isoDate, num, stageLabel } from '../lib/utils'
import { hasData, resultsFor } from '../lib/results'
import type { Assessment, Client, Experience, Goal, HealthKey, InjuryZone, Sex, Tri } from '../types'

const SECTIONS = ['Identificação', 'Histórico desportivo', 'Objetivos e motivação', 'Saúde e segurança', 'Estilo de vida', 'Antropometria', 'Avaliação funcional e física', 'Síntese', 'Planeamento']
type Comp = 'done' | 'partial' | 'empty'
const toLocalInput = (iso: string) => { const d = new Date(iso); const p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}` }
const SAFETY = { apto: 'Apto', condicionado: 'Apto com condicionantes', clarificar: 'Requer clarificação', encaminhar: 'Encaminhar para médico' }

export default function AvaliacaoFlow() {
  const s = useStore()
  const a = s.assessments.find((x) => x.id === s.route.id)
  const c = a && s.clients.find((x) => x.id === a.clientId)
  const [sec, setSec] = useState(0)
  if (!a || !c) return <Empty title="Avaliação não encontrada" />
  const prev = clientAssessments(s, c.id).filter((x) => x.status === 'concluida' && x.id !== a.id && x.data < a.data).pop()
  const out = runEngine(engineInputFrom(c, a, s.settings))

  const upA = (fn: (x: Assessment) => Assessment) => s.upsertAssessment(fn(a))
  const upC = (fn: (x: Client) => Client) => s.upsertClient(fn(c))

  const comp: Comp[] = [
    c.nome && c.nascimento ? 'done' : 'partial',
    a.historico.modalidades || a.historico.anosTreino > 0 ? 'done' : 'partial',
    a.objetivos.principal && (a.objetivos.prazo || a.objetivos.notas) ? 'done' : 'partial',
    HEALTH_KEYS.every((k) => a.saude.health[k] != null) ? 'done' : HEALTH_KEYS.some((k) => a.saude.health[k] != null) ? 'partial' : 'empty',
    a.estilo.sono && a.estilo.stress && a.estilo.passos ? 'done' : a.estilo.sono || a.estilo.stress || a.estilo.passos ? 'partial' : 'empty',
    a.antropo.peso && a.antropo.altura && a.antropo.cintura ? 'done' : Object.values(a.antropo).some(Boolean) ? 'partial' : 'empty',
    a.bateria.length && a.bateria.every((id) => hasData(a, id)) ? 'done' : a.bateria.length ? 'partial' : 'empty',
    a.sintese.fortes.length || a.sintese.desenvolver.length ? 'done' : 'empty',
    a.plano.reavaliacao && a.plano.servico ? 'done' : a.plano.reavaliacao || a.plano.servico ? 'partial' : 'empty',
  ]
  const pct = Math.round((comp.filter((x) => x === 'done').length / 9) * 100)
  const idade = ageFrom(c.nascimento, new Date(a.data))
  const imc = a.antropo.peso && a.antropo.altura ? a.antropo.peso / Math.pow(a.antropo.altura / 100, 2) : null

  return (
    <>
      <header className="flex items-end justify-between pb-5 mb-6 border-b hair">
        <div>
          <div className="label mb-2">03 / AVALIAÇÕES / {a.id}</div>
          <h1 className="h-display text-[34px] leading-none font-medium">{c.nome}</h1>
          <div className="text-slate mt-2 text-[13.5px] flex items-center gap-3">
            <Tag tone={a.status === 'concluida' ? 'dim' : 'gold'}>{a.status === 'concluida' ? 'Concluída' : 'Rascunho'}</Tag>
            {a.tipo === 'inicial' ? 'Avaliação inicial' : `Reavaliação${prev ? ` · associada a ${prev.id} (${fmtDate(prev.data)})` : ''}`}
          </div>
        </div>
        <div className="text-right">
          <SaveIndicator />
          <div className="flex gap-2 mt-3">
            <button className="btn-line" onClick={() => { s.toast('Rascunho guardado'); s.nav({ page: 'avaliacoes' }) }}>Guardar e sair</button>
            <button className="btn-gold" onClick={() => s.nav({ page: 'motor', id: a.id })}>Motor de testes →</button>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-[210px_1fr_250px] gap-6">
        {/* navegação de secções */}
        <nav className="sticky top-6 self-start">
          <div className="flex justify-between mb-2"><span className="label">Progresso</span><span className="font-mono text-[12px] text-goldink">{pct}%</span></div>
          <div className="h-[3px] bg-slate/30 mb-5"><div className="h-full bg-gold transition-all" style={{ width: `${pct}%` }} /></div>
          <ol className="space-y-0.5">
            {SECTIONS.map((t, i) => (
              <li key={t}>
                <button onClick={() => setSec(i)} className={`w-full flex items-center gap-3 px-2 py-2 text-left relative ${sec === i ? 'text-off' : 'text-slate hover:text-off'}`}>
                  {sec === i && <span className="absolute left-0 top-1.5 bottom-1.5 w-px bg-gold" />}
                  <span className={`font-mono text-[11.5px] ${sec === i ? 'text-goldink' : ''}`}>{String(i + 1).padStart(2, '0')}</span>
                  <span className="text-[13px] flex-1 leading-tight">{t}</span>
                  <span className={`font-mono text-[11px] ${comp[i] === 'done' ? 'text-goldink' : 'text-slate'}`}>{comp[i] === 'done' ? '[×]' : comp[i] === 'partial' ? '[–]' : '[ ]'}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        {/* conteúdo */}
        <div className="min-w-0">
          <div className="flex items-baseline gap-3 mb-6">
            <span className="font-display text-[42px] leading-none text-goldink">{String(sec + 1).padStart(2, '0')}</span>
            <h2 className="font-display uppercase text-[22px] tracking-[0.03em]">{SECTIONS[sec]}</h2>
          </div>
          <div key={sec} className="fade-in">
            {sec === 0 && <S1 c={c} a={a} upC={upC} upA={upA} idade={idade} />}
            {sec === 1 && <S2 a={a} upA={upA} upC={upC} />}
            {sec === 2 && <S3 a={a} upA={upA} upC={upC} />}
            {sec === 3 && <S4 a={a} upA={upA} upC={upC} out={out} />}
            {sec === 4 && <S5 a={a} upA={upA} />}
            {sec === 5 && <S6 a={a} upA={upA} prev={prev} />}
            {sec === 6 && <S7 a={a} c={c} out={out} />}
            {sec === 7 && <S8 a={a} c={c} prev={prev} upA={upA} />}
            {sec === 8 && <S9 a={a} c={c} upA={upA} />}
          </div>
          <div className="flex justify-between mt-10 pt-5 border-t hair">
            <button className="btn-ghost" disabled={sec === 0} onClick={() => setSec(sec - 1)}>← {sec > 0 ? SECTIONS[sec - 1] : ''}</button>
            {sec < 8 && <button className="btn-line" onClick={() => setSec(sec + 1)}>{SECTIONS[sec + 1]} →</button>}
          </div>
        </div>

        {/* resumo vivo */}
        <aside className="sticky top-6 self-start space-y-4">
          <Panel>
            <div className="label mb-3">Registo</div>
            <dl className="grid grid-cols-[86px_1fr] gap-y-2 text-[13px]">
              <dt className="label pt-0.5">Cliente</dt><dd className="font-mono text-goldink">{c.id}</dd>
              <dt className="label pt-0.5">Avaliação</dt><dd className="font-mono">{a.id}</dd>
              <dt className="label pt-0.5">Data</dt><dd className="font-mono">{fmtDate(a.data)}</dd>
              <dt className="label pt-0.5">Hora</dt><dd className="font-mono">{fmtTime(a.data)}</dd>
              <dt className="label pt-0.5">Idade</dt><dd className="font-mono">{idade} anos</dd>
              <dt className="label pt-0.5">IMC</dt><dd className="font-mono">{fmtNum(imc)}</dd>
            </dl>
          </Panel>
          <Panel>
            <div className="label mb-2">Rastreio de segurança</div>
            <div className={`font-display uppercase text-[17px] leading-tight ${out.seguranca.nivel === 'apto' ? 'text-off' : 'text-goldink'}`}>{SAFETY[out.seguranca.nivel]}</div>
            {out.seguranca.emFalta.length > 0 && <button className="text-[13px] text-slate mt-2 text-left hover:text-goldink" onClick={() => setSec(3)}>? {out.seguranca.emFalta.length} pergunta(s) cardiovascular(es) por responder →</button>}
          </Panel>
          <Panel>
            <div className="label mb-3">Motor de testes</div>
            <div className="grid grid-cols-[1fr_auto] gap-y-2 items-center text-[13px]">
              {(['RECOMENDADO', 'CONDICIONAL', 'NAO_PRIORITARIO', 'BLOQUEADO'] as const).map((st) => (
                <div key={st} className="contents"><span><StatusTag s={st} small /></span><span className="font-display text-[16px] text-right">{out.recs.filter((r) => r.status === st).length}</span></div>
              ))}
            </div>
            <div className="mt-4 pt-3 border-t hair flex justify-between text-[13px]"><span className="text-slate">Bateria confirmada</span><span className="font-mono">{a.bateria.length} testes</span></div>
          </Panel>
        </aside>
      </div>
    </>
  )
}

type UpA = (fn: (x: Assessment) => Assessment) => void
type UpC = (fn: (x: Client) => Client) => void

function S1({ c, a, upC, upA, idade }: { c: Client; a: Assessment; upC: UpC; upA: UpA; idade: number }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-6 gap-4">
        <div className="col-span-4"><L>Nome completo</L><input className="field" value={c.nome} onChange={(e) => upC((x) => ({ ...x, nome: e.target.value }))} /></div>
        <div className="col-span-2"><L>ID cliente · auto</L><div className="field font-mono text-goldink border-dashed">{c.id}</div></div>
        <div className="col-span-2"><L>Data de nascimento</L><input type="date" className="field font-mono" value={c.nascimento} onChange={(e) => upC((x) => ({ ...x, nascimento: e.target.value }))} /></div>
        <div className="col-span-1"><L>Idade · auto</L><div className="field font-mono">{isNaN(idade) ? '—' : idade}</div></div>
        <div className="col-span-3"><L>Sexo</L><Seg<Sex> value={c.sexo} onChange={(v) => upC((x) => ({ ...x, sexo: v }))} options={[{ v: 'F', l: 'Feminino' }, { v: 'M', l: 'Masculino' }]} /></div>
        <div className="col-span-2"><L>Telefone</L><input className="field font-mono" value={c.telefone} onChange={(e) => upC((x) => ({ ...x, telefone: e.target.value }))} /></div>
        <div className="col-span-2"><L>Email</L><input className="field" value={c.email} onChange={(e) => upC((x) => ({ ...x, email: e.target.value }))} /></div>
        <div className="col-span-2"><L>Profissão</L><input className="field" value={c.profissao} onChange={(e) => upC((x) => ({ ...x, profissao: e.target.value }))} /></div>
      </div>
      <div className="grid grid-cols-3 gap-4 pt-5 border-t hair">
        <div><L>Data e hora · auto</L><input type="datetime-local" className="field font-mono" value={toLocalInput(a.data)} onChange={(e) => upA((x) => ({ ...x, data: new Date(e.target.value).toISOString() }))} /></div>
        <div><L>Tipo</L><div className="field">{a.tipo === 'inicial' ? 'Avaliação inicial' : 'Reavaliação'}</div></div>
        <div><L>Tempo para testes</L>
          <Seg value={String(a.tempoDisponivel)} onChange={(v) => upA((x) => ({ ...x, tempoDisponivel: +v }))} options={['30', '45', '60', '90'].map((v) => ({ v, l: `${v}′` }))} /></div>
      </div>
    </div>
  )
}

function S2({ a, upA, upC }: { a: Assessment; upA: UpA; upC: UpC }) {
  const h = a.historico
  const set = (p: Partial<Assessment['historico']>) => { upA((x) => ({ ...x, historico: { ...x.historico, ...p } })); upC((c) => ({ ...c, ...(p.experiencia ? { experiencia: p.experiencia } : {}), ...(p.modalidades !== undefined ? { modalidades: p.modalidades } : {}), ...(p.anosTreino !== undefined ? { anosTreino: p.anosTreino } : {}), ...(p.freqSemanal !== undefined ? { freqSemanal: p.freqSemanal } : {}) })) }
  return (
    <div className="space-y-6">
      <div><L>Experiência de treino</L>
        <div className="grid grid-cols-4 gap-2">
          {(Object.keys(EXPERIENCE) as Experience[]).map((k) => (
            <button key={k} onClick={() => set({ experiencia: k })} className={`border p-3 text-left transition-colors ${h.experiencia === k ? 'border-gold' : 'hair hover:border-off/40'}`}>
              <div className={`font-display uppercase text-[15px] ${h.experiencia === k ? 'text-goldink' : ''}`}>{EXPERIENCE[k]}</div>
              <div className="text-[12.5px] text-slate mt-1">{{ sedentario: 'Sem prática regular', iniciante: '< 1 ano consistente', intermedio: '1–4 anos consistentes', avancado: '> 4 anos, treino estruturado' }[k]}</div>
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-4 gap-4">
        <div className="col-span-2"><L>Modalidades praticadas</L><input className="field" value={h.modalidades} onChange={(e) => set({ modalidades: e.target.value })} placeholder="ex.: musculação, corrida, natação" /></div>
        <div><L>Anos de treino</L><NumInput value={h.anosTreino} step={0.5} unit="anos" onChange={(v) => set({ anosTreino: v ?? 0 })} /></div>
        <div><L>Sessões por semana</L><NumInput value={h.freqSemanal} step={1} unit="/sem" onChange={(v) => set({ freqSemanal: v ?? 0 })} /></div>
      </div>
      <div><L>Notas da conversa</L><textarea rows={4} className="field resize-none" value={h.notas} onChange={(e) => upA((x) => ({ ...x, historico: { ...x.historico, notas: e.target.value } }))} placeholder="Experiências anteriores, desportos de equipa, competições, interrupções…" /></div>
    </div>
  )
}

function S3({ a, upA, upC }: { a: Assessment; upA: UpA; upC: UpC }) {
  const o = a.objetivos
  const setPrincipal = (g: Goal) => { upA((x) => ({ ...x, objetivos: { ...x.objetivos, principal: g, secundarios: x.objetivos.secundarios.filter((y) => y !== g) } })); upC((c) => ({ ...c, objetivo: g, objetivosSec: c.objetivosSec.filter((y) => y !== g) })) }
  const toggleSec = (g: Goal) => { const sec = o.secundarios.includes(g) ? o.secundarios.filter((y) => y !== g) : [...o.secundarios, g].slice(0, 2); upA((x) => ({ ...x, objetivos: { ...x.objetivos, secundarios: sec } })); upC((c) => ({ ...c, objetivosSec: sec })) }
  return (
    <div className="space-y-6">
      <div><L>Objetivo principal</L>
        <div className="flex flex-wrap gap-2">{(Object.keys(GOALS) as Goal[]).map((g) => <button key={g} className={`chip !py-2 !px-3 ${o.principal === g ? 'chip-on' : ''}`} onClick={() => setPrincipal(g)}>{GOALS[g]}</button>)}</div></div>
      <div><L>Objetivos secundários · até 2</L>
        <div className="flex flex-wrap gap-2">{(Object.keys(GOALS) as Goal[]).filter((g) => g !== o.principal).map((g) => <button key={g} className={`chip ${o.secundarios.includes(g) ? 'chip-on' : ''}`} onClick={() => toggleSec(g)}>{o.secundarios.includes(g) ? '× ' : '+ '}{GOALS[g]}</button>)}</div></div>
      <div className="grid grid-cols-2 gap-6">
        <div><L>Motivação · 1 a 10</L>
          <div className="flex items-center gap-4"><input type="range" min={1} max={10} value={o.motivacao} onChange={(e) => upA((x) => ({ ...x, objetivos: { ...x.objetivos, motivacao: +e.target.value } }))} className="flex-1" /><span className="font-display text-[28px] text-goldink w-8 text-right">{o.motivacao}</span></div></div>
        <div><L>Prazo ou marco</L><input className="field" value={o.prazo} onChange={(e) => upA((x) => ({ ...x, objetivos: { ...x.objetivos, prazo: e.target.value } }))} placeholder="ex.: prova em março, casamento em junho" /></div>
      </div>
      <div><L>Porquê agora? · motivação nas palavras do cliente</L><textarea rows={4} className="field resize-none" value={o.notas} onChange={(e) => upA((x) => ({ ...x, objetivos: { ...x.objetivos, notas: e.target.value } }))} /></div>
    </div>
  )
}

function S4({ a, upA, upC, out }: { a: Assessment; upA: UpA; upC: UpC; out: ReturnType<typeof runEngine> }) {
  const hs = a.saude.health
  const setH = (k: HealthKey, v: Tri) => { upA((x) => ({ ...x, saude: { ...x.saude, health: { ...x.saude.health, [k]: v } } })); upC((c) => ({ ...c, saude: { ...c.saude, [k]: v } })) }
  const cycle = (z: InjuryZone) => {
    const cur = a.saude.lesoes.find((l) => l.zona === z)
    const next = !cur ? [...a.saude.lesoes, { zona: z, estado: 'historico' as const }] : cur.estado === 'historico' ? a.saude.lesoes.map((l) => (l.zona === z ? { ...l, estado: 'ativa' as const } : l)) : a.saude.lesoes.filter((l) => l.zona !== z)
    upA((x) => ({ ...x, saude: { ...x.saude, lesoes: next } })); upC((c) => ({ ...c, lesoes: next }))
  }
  const groups = [{ g: 'cardio', t: 'Cardiovascular' }, { g: 'clinico', t: 'Condições clínicas' }, { g: 'funcional', t: 'Funcional' }] as const
  const missing = HEALTH_KEYS.filter((k) => hs[k] == null)
  return (
    <div className="space-y-6">
      <div className={`border p-4 flex items-center gap-4 ${out.seguranca.nivel === 'apto' ? 'hair' : 'border-gold'}`}>
        <span className="font-mono text-goldink text-[18px]">{out.seguranca.nivel === 'apto' ? '→' : out.seguranca.nivel === 'encaminhar' ? '×' : '?'}</span>
        <div className="flex-1">
          <div className="font-display uppercase text-[16px]">{SAFETY[out.seguranca.nivel]}</div>
          <div className="text-[13px] text-slate">{missing.length ? `${missing.length} pergunta(s) sem resposta. O motor não assume aptidão sem dados.` : 'Rastreio completo.'}</div>
        </div>
        <button className="btn-ghost" onClick={() => { const h = { ...hs }; missing.forEach((k) => (h[k] = 'nao')); upA((x) => ({ ...x, saude: { ...x.saude, health: h } })); upC((c) => ({ ...c, saude: h })) }} disabled={!missing.length}>Marcar restantes como Não</button>
      </div>
      {out.seguranca.alertas.length > 0 && <ul className="space-y-1.5">{out.seguranca.alertas.map((t) => <li key={t} className="text-[13px] flex gap-2"><span className="font-mono text-goldink">×</span>{t}</li>)}</ul>}
      {groups.map(({ g, t }) => (
        <div key={g}>
          <div className="label mb-2">{t}</div>
          <ul className="border hair">
            {HEALTH_KEYS.filter((k) => HEALTH_Q[k].group === g).map((k) => (
              <li key={k} className="flex items-center gap-4 px-4 py-2.5 border-b hair last:border-b-0">
                <span className={`font-mono text-[12px] w-3 ${hs[k] == null ? 'text-goldink' : 'text-slate'}`}>{hs[k] == null ? '?' : hs[k] === 'sim' ? '×' : '–'}</span>
                <span className="flex-1 text-[13.5px]">{HEALTH_Q[k].q}</span>
                <TriToggle value={hs[k]} onChange={(v) => setH(k, v)} />
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div>
        <div className="label mb-2">Lesões e limitações · clica para alternar: sem → historial → ativa</div>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(ZONES) as InjuryZone[]).map((z) => {
            const l = a.saude.lesoes.find((x) => x.zona === z)
            return <button key={z} onClick={() => cycle(z)} className={`chip !py-2 ${l?.estado === 'ativa' ? '!bg-gold !text-ink !border-gold' : l ? 'chip-on' : ''}`}>{l?.estado === 'ativa' ? '× ' : l ? '– ' : '+ '}{ZONES[z]}{l && <span className="opacity-80">· {l.estado === 'ativa' ? 'ativa' : 'historial'}</span>}</button>
          })}
        </div>
      </div>
      <div><L>Notas de saúde · medicação, diagnósticos, indicações médicas</L><textarea rows={3} className="field resize-none" value={a.saude.notas} onChange={(e) => { upA((x) => ({ ...x, saude: { ...x.saude, notas: e.target.value } })); upC((c) => ({ ...c, notasSaude: e.target.value })) }} /></div>
    </div>
  )
}

function S5({ a, upA }: { a: Assessment; upA: UpA }) {
  const e = a.estilo
  const set = (p: Partial<Assessment['estilo']>) => upA((x) => ({ ...x, estilo: { ...x.estilo, ...p } }))
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <div><L>Sono médio</L><NumInput value={e.sono} step={0.5} unit="h/noite" onChange={(v) => set({ sono: v })} /></div>
        <div><L>Passos diários (estimativa)</L><NumInput value={e.passos} step={500} unit="passos" onChange={(v) => set({ passos: v })} /></div>
        <div><L>Trabalho maioritariamente sentado</L><TriToggle value={e.trabalhoSentado} onChange={(v) => set({ trabalhoSentado: v })} /></div>
      </div>
      <div><L>Stress percebido</L>
        <div className="grid grid-cols-5 gap-2">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => set({ stress: n })} className={`border py-3 font-display text-[18px] ${e.stress === n ? 'border-gold text-goldink' : 'hair text-slate hover:text-off'}`}>{n}<span className="block font-mono text-[11px] tracking-[0.1em] uppercase mt-1">{['Muito baixo', 'Baixo', 'Moderado', 'Elevado', 'Muito elevado'][n - 1]}</span></button>)}</div></div>
      <div><L>Alimentação</L><textarea rows={3} className="field resize-none" value={e.alimentacao} onChange={(ev) => set({ alimentacao: ev.target.value })} placeholder="Número de refeições, hábitos, hidratação, álcool…" /></div>
      <div><L>Outras notas</L><textarea rows={2} className="field resize-none" value={e.notas} onChange={(ev) => set({ notas: ev.target.value })} /></div>
    </div>
  )
}

function S6({ a, upA, prev }: { a: Assessment; upA: UpA; prev?: Assessment }) {
  const an = a.antropo
  const set = (k: keyof typeof an, v: number | undefined) => upA((x) => {
    const antropo = { ...x.antropo, [k]: v }
    // sincroniza com os testes de composição, se estiverem na bateria
    const r = { ...x.resultados }
    if (x.bateria.includes('peso') && k === 'peso') r.peso = { ...r.peso, peso: v ?? '' }
    if (x.bateria.includes('imc') && (k === 'peso' || k === 'altura')) r.imc = { ...r.imc, [k]: v ?? '' }
    if (x.bateria.includes('perimetros') && ['cintura', 'anca', 'braco', 'coxa'].includes(k)) r.perimetros = { ...r.perimetros, [k]: v ?? '' }
    return { ...x, antropo, resultados: r }
  })
  const F: { k: keyof typeof an; l: string; u: string; step?: number }[] = [
    { k: 'peso', l: 'Peso', u: 'kg' }, { k: 'altura', l: 'Altura', u: 'cm', step: 0.5 }, { k: 'cintura', l: 'Perímetro da cintura', u: 'cm', step: 0.5 }, { k: 'anca', l: 'Perímetro da anca', u: 'cm', step: 0.5 },
    { k: 'braco', l: 'Perímetro do braço', u: 'cm', step: 0.5 }, { k: 'coxa', l: 'Perímetro da coxa', u: 'cm', step: 0.5 }, { k: 'gordura', l: 'Massa gorda (BIA)', u: '%' }, { k: 'massaMuscular', l: 'Massa muscular (BIA)', u: 'kg' },
  ]
  const imc = an.peso && an.altura ? an.peso / Math.pow(an.altura / 100, 2) : null
  const rca = an.cintura && an.anca ? an.cintura / an.anca : null
  const rcalt = an.cintura && an.altura ? an.cintura / an.altura : null
  return (
    <div className="space-y-6">
      {prev && <div className="text-[13px] text-slate">Valores anteriores recuperados de {prev.id} · {fmtDate(prev.data)}</div>}
      <div className="grid grid-cols-4 gap-4">
        {F.map((f) => {
          const pv = prev?.antropo[f.k]
          const d = pv != null && an[f.k] != null ? (an[f.k] as number) - pv : null
          return (
            <div key={f.k}>
              <L>{f.l}</L>
              <NumInput value={an[f.k]} step={f.step ?? 0.1} unit={f.u} onChange={(v) => set(f.k, v)} />
              <div className="font-mono text-[11.5px] text-slate mt-1 h-4">{pv != null && <>anterior {fmtNum(pv)}{d != null && <span className="text-off"> · Δ {d > 0 ? '+' : ''}{fmtNum(d)}</span>}</>}</div>
            </div>
          )
        })}
      </div>
      <div className="grid grid-cols-3 gap-4 pt-5 border-t hair">
        {[{ l: 'IMC', v: imc, u: 'kg/m²', note: imc ? (imc < 18.5 ? 'Abaixo do intervalo' : imc < 25 ? 'Dentro do intervalo' : imc < 30 ? 'Acima do intervalo' : 'Bastante acima do intervalo') : '' },
          { l: 'Relação cintura/anca', v: rca, u: '', note: '' }, { l: 'Relação cintura/altura', v: rcalt, u: '', note: rcalt ? (rcalt <= 0.5 ? 'Até 0,50' : 'Acima de 0,50') : '' }].map((x) => (
          <div key={x.l} className="border hair p-4">
            <div className="label">{x.l} · calculado</div>
            <div className="font-display text-[32px] text-goldink mt-2 leading-none">{fmtNum(x.v, x.l === 'IMC' ? 1 : 2)} <span className="font-mono text-[12px] text-slate">{x.u}</span></div>
            {x.note && <div className="text-[13px] text-slate mt-2">{x.note}</div>}
          </div>
        ))}
      </div>
      <p className="text-[12.5px] text-slate">Intervalos de leitura demonstrativos. Os valores são sincronizados com os testes de composição corporal da bateria.</p>
    </div>
  )
}

function S7({ a, c, out }: { a: Assessment; c: Client; out: ReturnType<typeof runEngine> }) {
  const s = useStore()
  const done = a.bateria.filter((id) => hasData(a, id))
  return (
    <div className="space-y-6">
      <p className="text-[13.5px] text-slate max-w-[620px]">O motor analisou o perfil de {c.nome.split(' ')[0]} e classificou {out.recs.length} testes. A bateria final é decidida por ti no motor; a execução e o registo de resultados seguem a ordem recomendada.</p>
      <div className="grid grid-cols-2 gap-4">
        <button onClick={() => s.nav({ page: 'motor', id: a.id })} className="border hair p-5 text-left hover:border-gold group">
          <div className="label">Passo 1</div>
          <div className="font-display uppercase text-[20px] mt-2 group-hover:text-goldink">Selecionar bateria →</div>
          <div className="text-[13px] text-slate mt-1">{out.recomendados.length} recomendados · {out.recs.filter((r) => r.status === 'CONDICIONAL').length} condicionais · {out.recs.filter((r) => r.status === 'BLOQUEADO').length} bloqueados</div>
        </button>
        <button disabled={!a.bateria.length} onClick={() => s.nav({ page: 'execucao', id: a.id })} className="border hair p-5 text-left hover:border-gold group disabled:opacity-40">
          <div className="label">Passo 2</div>
          <div className="font-display uppercase text-[20px] mt-2 group-hover:text-goldink">Executar e registar →</div>
          <div className="text-[13px] text-slate mt-1">{a.bateria.length ? `${done.length} de ${a.bateria.length} testes com resultados` : 'Confirma primeiro a bateria'}</div>
        </button>
      </div>
      {a.bateria.length > 0 && (
        <div className="border hair">
          {a.bateria.map((id, i) => {
            const t = TEST_MAP[id]
            const ok = done.includes(id)
            return (
              <div key={id} className="flex items-center gap-4 px-4 py-2.5 border-b hair last:border-0 text-[13px]">
                <span className="font-mono text-[11.5px] text-slate w-6">{String(i + 1).padStart(2, '0')}</span>
                <span className="flex-1">{t.nome}</span>
                <span className="label">{CATEGORY_SHORT[t.categoria]}</span>
                <span className="font-mono text-[11.5px] w-[60px] text-right">{t.duracao} min</span>
                <span className={`font-mono text-[11.5px] w-[30px] text-right ${ok ? 'text-goldink' : 'text-slate'}`}>{ok ? '[×]' : '[ ]'}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function suggestSynthesis(a: Assessment, c: Client, prev?: Assessment) {
  const ctx = { idade: ageFrom(c.nascimento, new Date(a.data)), sexo: c.sexo, peso: a.antropo.peso, altura: a.antropo.altura }
  const pctx = prev && { idade: ageFrom(c.nascimento, new Date(prev.data)), sexo: c.sexo, peso: prev.antropo.peso, altura: prev.antropo.altura }
  const fortes: string[] = []; const desenvolver: string[] = []
  a.bateria.forEach((id) => {
    const t = TEST_MAP[id]; if (!t?.primary || t.categoria === 'composicao') return
    const cl = classify(t, resultsFor(a, id), ctx)
    if (cl.band === 'acima') fortes.push(`${t.nome}: acima da referência`)
    if (cl.band === 'abaixo') desenvolver.push(`${t.capacidade} (${t.nome} abaixo da referência)`)
    if (prev && pctx && hasData(prev, id)) {
      const pv = t.primary.get(resultsFor(prev, id), pctx)
      if (cl.value != null && pv != null && t.primary.better !== 'range') {
        const d = cl.value - pv
        const better = t.primary.better === 'higher' ? d >= t.primary.mcid : -d >= t.primary.mcid
        const worse = t.primary.better === 'higher' ? -d >= t.primary.mcid : d >= t.primary.mcid
        if (better) fortes.push(`Melhoria relevante em ${t.nome} (${d > 0 ? '+' : ''}${fmtMetric(Math.abs(d), t.primary.unit === 's' && Math.abs(d) >= 100 ? 's' : t.primary.unit)} ${t.primary.unit})`)
        if (worse) desenvolver.push(`Regressão em ${t.nome} face à avaliação anterior`)
      }
    }
  })
  const imc = a.antropo.peso && a.antropo.altura ? a.antropo.peso / Math.pow(a.antropo.altura / 100, 2) : null
  if (imc && imc >= 25 && c.experiencia !== 'avancado') desenvolver.push('Composição corporal (IMC acima do intervalo)')
  if (a.antropo.cintura && a.antropo.altura && a.antropo.cintura / a.antropo.altura > 0.5) desenvolver.push('Perímetro da cintura (relação cintura/altura > 0,50)')
  if (prev?.antropo.cintura && a.antropo.cintura && prev.antropo.cintura - a.antropo.cintura >= 2) fortes.push(`Redução de ${fmtNum(prev.antropo.cintura - a.antropo.cintura)} cm no perímetro da cintura`)
  return { fortes, desenvolver }
}

function S8({ a, c, prev, upA }: { a: Assessment; c: Client; prev?: Assessment; upA: UpA }) {
  const sug = useMemo(() => suggestSynthesis(a, c, prev), [a, c, prev])
  const [nf, setNf] = useState(''); const [nd, setNd] = useState('')
  const toggle = (k: 'fortes' | 'desenvolver', t: string) => upA((x) => ({ ...x, sintese: { ...x.sintese, [k]: x.sintese[k].includes(t) ? x.sintese[k].filter((y) => y !== t) : [...x.sintese[k], t] } }))
  const col = (k: 'fortes' | 'desenvolver', title: string, val: string, setVal: (v: string) => void) => {
    const all = [...new Set([...sug[k], ...a.sintese[k]])]
    return (
      <Panel>
        <SectionTitle title={title} right={<span className="font-mono text-[12px] text-goldink">{a.sintese[k].length}</span>} />
        <ul className="space-y-1">
          {all.map((t) => {
            const on = a.sintese[k].includes(t)
            return <li key={t}><button onClick={() => toggle(k, t)} className="w-full flex gap-3 text-left text-[13px] py-1.5 hover:text-goldink"><span className={`font-mono text-[12px] whitespace-nowrap shrink-0 ${on ? 'text-goldink' : 'text-slate'}`}>{on ? '[×]' : '[ ]'}</span><span className={on ? '' : 'text-slate'}>{t}</span>{!a.sintese[k].includes(t) || !sug[k].includes(t) ? null : <span className="ml-auto label">auto</span>}</button></li>
          })}
          {!all.length && <li className="text-slate text-[13px]">Sem sugestões automáticas. Regista os resultados dos testes ou escreve abaixo.</li>}
        </ul>
        <form className="flex gap-2 mt-3" onSubmit={(e) => { e.preventDefault(); if (val.trim()) { upA((x) => ({ ...x, sintese: { ...x.sintese, [k]: [...x.sintese[k], val.trim()] } })); setVal('') } }}>
          <input className="field" value={val} onChange={(e) => setVal(e.target.value)} placeholder="Adicionar manualmente" /><button className="btn-line">+</button>
        </form>
      </Panel>
    )
  }
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <p className="text-[13px] text-slate flex-1">Sugestões geradas a partir dos resultados e das referências demonstrativas{prev ? ' e da comparação com a avaliação anterior' : ''}. Seleciona as que entram no relatório.</p>
        <button className="btn-line shrink-0" disabled={!sug.fortes.length && !sug.desenvolver.length} onClick={() => upA((x) => ({ ...x, sintese: { ...x.sintese, fortes: [...new Set([...x.sintese.fortes, ...sug.fortes])], desenvolver: [...new Set([...x.sintese.desenvolver, ...sug.desenvolver])] } }))}>Aceitar todas as sugestões</button>
      </div>
      <div className="grid grid-cols-2 gap-4">{col('fortes', 'Pontos fortes', nf, setNf)}{col('desenvolver', 'Áreas a desenvolver', nd, setNd)}</div>
      <div><L>Resumo da condição física · para o relatório</L><textarea rows={4} className="field resize-none" value={a.sintese.notas} onChange={(e) => upA((x) => ({ ...x, sintese: { ...x.sintese, notas: e.target.value } }))} placeholder="Leitura global em linguagem simples para o cliente." /></div>
    </div>
  )
}

function S9({ a, c, upA }: { a: Assessment; c: Client; upA: UpA }) {
  const s = useStore()
  const p = a.plano
  const set = (q: Partial<Assessment['plano']>) => upA((x) => ({ ...x, plano: { ...x.plano, ...q } }))
  const base = isoDate(new Date(a.data))
  const pending = a.bateria.filter((id) => !hasData(a, id))
  const conclude = () => {
    s.upsertAssessment({ ...a, status: 'concluida' })
    const estado = c.comercial.estado === 'novo' ? 'avaliacao' : c.comercial.estado
    s.upsertClient({ ...c, comercial: { ...c.comercial, estado, servico: p.servico || c.comercial.servico, proximaAcao: p.proximaAcao || (estado === 'avaliacao' ? 'Apresentar relatório e proposta' : c.comercial.proximaAcao), dataContacto: base } })
    s.toast(`Avaliação ${a.id} concluída`)
    s.nav({ page: 'relatorios', id: a.id })
  }
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-6">
        <div><L>Data de reavaliação</L>
          <input type="date" className="field font-mono" value={p.reavaliacao} onChange={(e) => set({ reavaliacao: e.target.value })} />
          <div className="flex gap-2 mt-2">{[6, 8, 12].map((w) => <button key={w} className="chip" onClick={() => set({ reavaliacao: addDays(base, w * 7) })}>+{w} semanas</button>)}</div></div>
        <div><L>Serviço proposto</L>
          <select className="field" value={p.servico} onChange={(e) => set({ servico: e.target.value })}><option value="">—</option>{SERVICOS.map((x) => <option key={x}>{x}</option>)}</select>
          <div className="text-[13px] text-slate mt-2">Estado comercial atual: {stageLabel(c.comercial.estado)}</div></div>
        <div><L>Frequência recomendada</L><input className="field" value={p.frequencia} onChange={(e) => set({ frequencia: e.target.value })} placeholder="ex.: 3 sessões/semana" /></div>
        <div><L>Próxima ação</L><input className="field" value={p.proximaAcao} onChange={(e) => set({ proximaAcao: e.target.value })} placeholder="ex.: apresentar relatório e proposta" /></div>
      </div>
      <div><L>Recomendações para o relatório</L><textarea rows={4} className="field resize-none" value={p.notas} onChange={(e) => set({ notas: e.target.value })} placeholder="Prioridades de treino, hábitos, próximos passos." /></div>
      <div className="border border-gold p-5 flex items-center gap-5">
        <div className="flex-1">
          <div className="font-display uppercase text-[18px]">Concluir avaliação</div>
          <div className="text-[13px] text-slate mt-1">{pending.length ? `${pending.length} teste(s) da bateria ainda sem resultados. Podes concluir na mesma.` : 'Todos os dados essenciais registados.'} O relatório fica disponível de imediato.</div>
        </div>
        <button className="btn-gold" disabled={a.status === 'concluida'} onClick={conclude}>{a.status === 'concluida' ? 'Concluída' : 'Concluir e gerar relatório →'}</button>
      </div>
    </div>
  )
}
