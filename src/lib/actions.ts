import type { Client } from '../types'
import { lastDone, newAssessmentFor, openDraft, useStore } from '../store'

type S = ReturnType<typeof useStore>

/** Abre o rascunho existente do cliente ou cria um novo (reavaliação associada se já houver avaliações). */
export function startAssessment(s: S, c: Client, go: 'avaliacao' | 'motor' = 'avaliacao') {
  const draft = openDraft(s, c.id)
  if (draft) {
    if (draft.status === 'agendada') s.upsertAssessment({ ...draft, status: 'rascunho', data: new Date().toISOString() })
    s.nav({ page: go, id: draft.id })
    return draft.id
  }
  const a = newAssessmentFor(c, s.nextAssessmentId(c.id), lastDone(s, c.id), s.settings.tempoPadrao)
  s.upsertAssessment(a)
  s.toast(`${a.tipo === 'inicial' ? 'Avaliação inicial' : 'Reavaliação'} ${a.id} criada em rascunho`)
  s.nav({ page: go, id: a.id })
  return a.id
}
