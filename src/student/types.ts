// Modelo do modo aluno. Espelha as tabelas training_plans / plan_days / plan_items /
// workout_sessions / set_logs / body_metrics de 0001_init.sql, para a Fase 3 (Supabase) ser só trocar a fonte dos dados.

export interface PlanItem {
  id: string
  /** uid do exercício no catálogo (openGym, RepDB ou manual). */
  uid: string
  series: number
  /** Repetições alvo, ou segundos quando `unidade` é 's'. */
  reps: number
  unidade?: 'reps' | 's'
  porLado?: boolean
  /** Descanso entre séries, em segundos. */
  descanso: number
  /** Carga prescrita (kg). Ausente em exercícios de peso corporal. */
  carga?: number
  nota?: string
}

export interface PlanDay {
  id: string
  /** "A", "B", "C"… */
  letra: string
  foco: string
  /** 1 = segunda … 7 = domingo. */
  weekday: number
  aquecimento: string
  /** Minutos, estimativa. */
  duracao: number
  itens: PlanItem[]
}

export interface Plan {
  id: string
  clientId: string
  nome: string
  /** YYYY-MM-DD, início da 1.ª semana. */
  inicio: string
  semanas: number
  nota: string
  extra: string
  dias: PlanDay[]
}

export interface SetLog { kg: number; reps: number; feito: boolean }

export interface WorkoutSession {
  id: string
  clientId: string
  dayId: string
  /** ISO com hora. */
  data: string
  duracaoMin: number
  series: Record<string, SetLog[]>
  dificuldade?: number
  nota?: string
}

export interface BodyMetric {
  id: string
  clientId: string
  data: string
  peso?: number
  massaGorda?: number
  cintura?: number
  anca?: number
  braco?: number
  coxa?: number
}
