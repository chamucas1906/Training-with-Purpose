import { useState } from 'react'
import { useStore } from '../store'
import { L, Logo, Modal, PageHeader, Panel, SectionTitle, Seg } from '../components/ui'
import { EQUIP } from '../lib/utils'
import { TESTS } from '../data/tests'
import type { EquipKey } from '../types'

export default function Definicoes() {
  const s = useStore()
  const isPerfil = s.route.page === 'perfil'
  const [confirmReset, setConfirmReset] = useState(false)
  const [aluno, setAluno] = useState(s.clients[0]?.id ?? '')
  const eq = s.settings.equipamento
  const toggle = (k: EquipKey) => s.setSettings({ ...s.settings, equipamento: { ...eq, [k]: !eq[k] } })
  const grupos = [...new Set(Object.values(EQUIP).map((e) => e.grupo))]
  const avail = TESTS.filter((t) => t.equipamento.every((e) => eq[e])).length
  const affected = (k: EquipKey) => TESTS.filter((t) => t.equipamento.includes(k)).length

  return (
    <>
      <PageHeader n={isPerfil ? '— / PERFIL' : '— / DEFINIÇÕES'} title={isPerfil ? 'Perfil do Personal Trainer' : 'Definições'}
        sub={isPerfil ? 'Dados apresentados nos relatórios' : 'Equipamento disponível, preferências de avaliação e dados de demonstração'}
        right={<Seg value={isPerfil ? 'perfil' : 'def'} onChange={(v) => s.nav({ page: v === 'perfil' ? 'perfil' : 'definicoes' })} options={[{ v: 'def', l: 'Definições' }, { v: 'perfil', l: 'Perfil' }]} />} />

      {isPerfil ? (
        <div className="grid grid-cols-2 gap-4">
          <Panel>
            <SectionTitle n="01" title="Identificação" />
            <div className="space-y-4">
              <div><L>Nome</L><input className="field" value={s.settings.nome} onChange={(e) => s.setSettings({ ...s.settings, nome: e.target.value })} /></div>
              <div><L>Título profissional</L><input className="field" value={s.settings.titulo} onChange={(e) => s.setSettings({ ...s.settings, titulo: e.target.value })} /></div>
              <div><L>Handle</L><input className="field font-mono" value={s.settings.handle} onChange={(e) => s.setSettings({ ...s.settings, handle: e.target.value })} /></div>
            </div>
          </Panel>
          <Panel>
            <SectionTitle n="02" title="Identidade visual" />
            <div className="py-4"><Logo size={48} /></div>
            <div className="grid grid-cols-4 gap-2 mt-4">
              {[['Navy', '#0F1B2D', '70%'], ['Off-white', '#0F1B2D', '20%'], ['Dourado', '#C9A961', '8%'], ['Ardósia', '#5A6B7D', '2%']].map(([n, h, p]) => (
                <div key={h}><div className="h-14 border hair" style={{ background: h }} /><div className="text-[13px] mt-1.5">{n}</div><div className="font-mono text-[12px] text-slate">{h} · {p}</div></div>
              ))}
            </div>
            <div className="mt-5 pt-4 border-t hair space-y-1.5">
              <div className="font-display uppercase text-[22px]">Oswald · títulos e números</div>
              <div className="text-[14px]">Inter · texto corrido</div>
              <div className="font-mono text-[12px] uppercase tracking-[0.14em] text-slate">JetBrains Mono · etiquetas e numeração</div>
            </div>
            <p className="text-[12.5px] text-slate mt-4">Monograma RC reconstruído a partir da especificação (Black Ops One, sobreposição 0,30). Substituir pelo ficheiro final quando o pacote de ativos estiver fechado.</p>
          </Panel>
        </div>
      ) : (
        <div className="grid grid-cols-[1fr_320px] gap-6 items-start">
          <Panel>
            <SectionTitle n="01" title="Equipamento disponível" right={<span className="font-mono text-[12px]"><span className="text-goldink">{avail}</span> / {TESTS.length} testes disponíveis</span>} />
            <p className="text-[13px] text-slate mb-5">O motor nunca recomenda testes que dependam de equipamento desligado aqui. Os testes afetados passam a Bloqueado · Equipamento.</p>
            {grupos.map((g) => (
              <div key={g} className="mb-5">
                <div className="label mb-2">{g}</div>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(EQUIP) as EquipKey[]).filter((k) => EQUIP[k].grupo === g).map((k) => (
                    <button key={k} onClick={() => toggle(k)} className={`flex items-center gap-3 border px-3 py-2.5 text-left transition-colors ${eq[k] ? 'border-gold/70' : 'hair opacity-60 hover:opacity-100'}`}>
                      <span className={`font-mono text-[12px] ${eq[k] ? 'text-goldink' : 'text-slate'}`}>{eq[k] ? '[×]' : '[ ]'}</span>
                      <span className="flex-1 text-[13px]">{EQUIP[k].label}</span>
                      <span className="font-mono text-[12px] text-slate">{affected(k)} testes</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div className="text-[13px] text-slate border-t hair pt-4">Inclui mais de 200 máquinas de musculação e cardio. Listadas apenas as relevantes para os protocolos do catálogo.</div>
          </Panel>
          <div className="space-y-4">
            <Panel>
              <SectionTitle n="02" title="Avaliação" />
              <L>Tempo disponível por defeito</L>
              <div className="flex gap-1">{[30, 45, 60, 90].map((t) => <button key={t} onClick={() => s.setSettings({ ...s.settings, tempoPadrao: t })} className={`flex-1 border py-1.5 font-mono text-[12px] ${s.settings.tempoPadrao === t ? 'border-gold text-goldink' : 'hair text-slate hover:text-off'}`}>{t}′</button>)}</div>
              <p className="text-[13px] text-slate mt-3">Ajustável em cada avaliação. O motor usa este valor para limitar a bateria recomendada.</p>
            </Panel>
            <Panel>
              <SectionTitle n="03" title="Modo aluno" />
              <p className="text-[13px] text-slate mb-4">Vê a app como a vê um aluno, em formato de telemóvel, com os dados de exemplo do cliente escolhido.</p>
              <L>Aluno</L>
              <select className="field mb-3" value={aluno} onChange={(e) => setAluno(e.target.value)}>{s.clients.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
              <button className="btn-gold w-full justify-center" disabled={!aluno} onClick={() => s.setStudentPreview(aluno)}>Pré-visualizar como aluno</button>
            </Panel>
            <Panel>
              <SectionTitle n="04" title="Dados de demonstração" />
              <p className="text-[13px] text-slate mb-4">Todos os clientes, avaliações e resultados são fictícios e ficam guardados apenas neste navegador.</p>
              <button className="btn-line w-full justify-center" onClick={() => setConfirmReset(true)}>Repor dados de demonstração</button>
            </Panel>
            <Panel>
              <SectionTitle n="05" title="Sobre o motor" />
              <ul className="text-[13px] text-slate space-y-1.5">
                <li className="flex gap-2"><span className="font-mono text-goldink">→</span>Regras demonstrativas e transparentes</li>
                <li className="flex gap-2"><span className="font-mono text-goldink">→</span>Idade nunca usada isoladamente para excluir</li>
                <li className="flex gap-2"><span className="font-mono text-goldink">→</span>Dados em falta geram pedidos de esclarecimento</li>
                <li className="flex gap-2"><span className="font-mono text-goldink">→</span>A decisão final é sempre do Personal Trainer</li>
              </ul>
            </Panel>
          </div>
        </div>
      )}
      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Repor dados de demonstração" width={480}
        footer={<><button className="btn-ghost" onClick={() => setConfirmReset(false)}>Cancelar</button><button className="btn-gold" onClick={() => { s.reset(); s.toast('Dados de demonstração repostos'); setConfirmReset(false) }}>Repor</button></>}>
        <p className="text-[13px]">Os clientes e avaliações criados durante o teste do protótipo serão apagados e os dados iniciais restaurados.</p>
      </Modal>
    </>
  )
}
