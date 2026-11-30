import type { Client } from '../types'
import { daysBetween, isoDate } from './utils'
import { lastDone, openDraft } from '../store'
import type { useStore } from '../store'

type S = ReturnType<typeof useStore>

export function clientStatus(s: S, c: Client): { label: string; tone: 'gold' | 'line' | 'dim' | 'solid'; key: string } {
  const last = lastDone(s, c.id)
  const draft = openDraft(s, c.id)
  const today = isoDate(new Date())
  if (c.comercial.estado === 'inativo') return { label: 'Inativo', tone: 'dim', key: 'inativo' }
  if (draft) return { label: draft.status === 'agendada' ? 'Avaliação agendada' : 'Avaliação pendente', tone: 'gold', key: 'pendente' }
  if (!last) return { label: 'Sem avaliação', tone: 'gold', key: 'novo' }
  if (last.plano.reavaliacao && daysBetween(today, last.plano.reavaliacao) < 0) return { label: 'Reavaliação em atraso', tone: 'solid', key: 'atraso' }
  return { label: 'Em dia', tone: 'line', key: 'emdia' }
}
