import type { Rec, TestDef } from '../types'
import { CATEGORIES, EQUIP } from '../lib/utils'
import { TEST_MAP } from '../data/tests'
import { Drawer, StatusTag, Tag } from './ui'
import { useStore } from '../store'

const INT = { baixa: 'Baixa', moderada: 'Moderada', alta: 'Alta', maxima: 'Máxima' }

export default function TestSheet({ t, rec, onClose, onAdd, inBattery }: { t: TestDef | null; rec?: Rec; onClose: () => void; onAdd?: (id: string) => void; inBattery?: boolean }) {
  const { settings } = useStore()
  if (!t) return null
  const blocks: [string, string[]][] = [
    ['Protocolo de execução', t.protocolo], ['Variáveis recolhidas', t.variaveis], ['Critérios de elegibilidade', t.elegibilidade],
    ['Critérios de exclusão', t.exclusao.length ? t.exclusao : ['Sem critérios de exclusão específicos']], ['Limitações', t.limitacoes],
  ]
  return (
    <Drawer open onClose={onClose} width={560}>
      <div className="p-8">
        <div className="label mb-3">Ficha técnica · {t.id.toUpperCase()}</div>
        <h2 className="h-display text-[30px] leading-[1.05]">{t.nome}</h2>
        <div className="flex flex-wrap gap-2 mt-4">
          <Tag tone="gold">{CATEGORIES[t.categoria]}</Tag><Tag>Intensidade {INT[t.intensidade]}</Tag><Tag>{t.duracao} min</Tag>
          {rec && <StatusTag s={rec.status} />}
        </div>
        {rec?.motivo && <p className="mt-4 text-[13px] border-l border-gold pl-3">{rec.motivo}</p>}
        <div className="h-px bg-gold/60 my-6" />
        <div className="grid grid-cols-2 gap-5 mb-6 text-[13px]">
          <div><div className="label mb-1">Objetivo</div>{t.objetivo}</div>
          <div><div className="label mb-1">Capacidade avaliada</div>{t.capacidade}</div>
        </div>
        <div className="mb-6">
          <div className="label mb-2">Equipamento necessário</div>
          {t.equipamento.length ? (
            <ul className="space-y-1 text-[13px]">{t.equipamento.map((e) => <li key={e} className="flex gap-2"><span className={`font-mono ${settings.equipamento[e] ? 'text-goldink' : 'text-off'}`}>{settings.equipamento[e] ? '→' : '×'}</span>{EQUIP[e].label}{!settings.equipamento[e] && <span className="text-slate">· indisponível</span>}</li>)}</ul>
          ) : <div className="text-[13px] text-slate">Sem equipamento específico.</div>}
        </div>
        {blocks.map(([title, items]) => (
          <div key={title} className="mb-6">
            <div className="label mb-2">{title}</div>
            <ol className="space-y-1.5 text-[13px]">
              {items.map((x, i) => <li key={i} className="flex gap-3"><span className="font-mono text-[11.5px] text-slate pt-0.5 w-5">{String(i + 1).padStart(2, '0')}</span><span>{x}</span></li>)}
            </ol>
          </div>
        ))}
        <div className="mb-6">
          <div className="label mb-2">Alternativas</div>
          <div className="flex flex-wrap gap-2">{t.alternativas.map((id) => <Tag key={id}>{TEST_MAP[id]?.nome}</Tag>)}</div>
        </div>
        <p className="text-[12.5px] text-slate border-t hair pt-4">Protocolos e valores de referência demonstrativos. Não constituem evidência científica validada.</p>
        {onAdd && (
          <div className="mt-6">
            <button className="btn-gold w-full justify-center" disabled={inBattery || rec?.status === 'BLOQUEADO'} onClick={() => onAdd(t.id)}>
              {inBattery ? '[×] Já está na bateria' : rec?.status === 'BLOQUEADO' ? '× Bloqueado para este cliente' : '+ Adicionar à bateria'}
            </button>
          </div>
        )}
      </div>
    </Drawer>
  )
}
