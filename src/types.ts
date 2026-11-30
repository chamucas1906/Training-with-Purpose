export type Experience = 'sedentario' | 'iniciante' | 'intermedio' | 'avancado'
export type Goal = 'performance' | 'hipertrofia' | 'saude' | 'perda-gordura' | 'cardio' | 'equilibrio-mobilidade' | 'forca'
export type Sex = 'M' | 'F'
export type Tri = 'sim' | 'nao' | null

export type HealthKey =
  | 'dorPeito' | 'tonturas' | 'cardiaca' | 'htaNaoControlada' | 'betabloq'
  | 'diabetes' | 'respiratoria' | 'osteo' | 'gravidez' | 'cirurgia'
  | 'quedas' | 'implante' | 'dorAtual'

export type Health = Partial<Record<HealthKey, Tri>>

export type InjuryZone = 'joelho' | 'lombar' | 'ombro' | 'tornozelo' | 'anca' | 'punho' | 'cervical'
export interface Injury { zona: InjuryZone; estado: 'ativa' | 'historico'; nota?: string }

export type CommercialStage =
  | 'novo' | 'avaliacao' | 'relatorio' | 'proposta' | 'convertido' | 'acompanhamento' | 'inativo'

export interface Commercial {
  estado: CommercialStage
  servico: string
  proximaAcao: string
  dataContacto: string
  notas: string
}

export interface Client {
  id: string
  nome: string
  nascimento: string
  sexo: Sex
  telefone: string
  email: string
  profissao: string
  objetivo: Goal
  objetivosSec: Goal[]
  experiencia: Experience
  modalidades: string
  anosTreino: number
  freqSemanal: number
  saude: Health
  lesoes: Injury[]
  notasSaude: string
  comercial: Commercial
  criadoEm: string
}

export interface Anthropometry {
  peso?: number
  altura?: number
  cintura?: number
  anca?: number
  braco?: number
  coxa?: number
  gordura?: number
  massaMuscular?: number
}

export type ResultValue = number | string
export type TestResults = Record<string, ResultValue>

export interface Assessment {
  id: string
  clientId: string
  data: string
  tipo: 'inicial' | 'reavaliacao'
  status: 'rascunho' | 'agendada' | 'concluida'
  historico: { experiencia: Experience; modalidades: string; anosTreino: number; freqSemanal: number; notas: string }
  objetivos: { principal: Goal; secundarios: Goal[]; motivacao: number; prazo: string; notas: string }
  saude: { health: Health; lesoes: Injury[]; notas: string }
  estilo: { sono?: number; stress?: number; passos?: number; trabalhoSentado?: Tri; alimentacao: string; notas: string }
  antropo: Anthropometry
  tempoDisponivel: number
  bateria: string[]
  resultados: Record<string, TestResults>
  obs: Record<string, string>
  sintese: { fortes: string[]; desenvolver: string[]; notas: string }
  plano: { reavaliacao: string; servico: string; frequencia: string; proximaAcao: string; notas: string }
  atualizadoEm: string
}

export type EquipKey =
  | 'passadeira-esforco' | 'passadeira' | 'remo' | 'skierg' | 'stairmaster' | 'cicloergometro'
  | 'bolas-med' | 'caixas' | 'kettlebells' | 'sled' | 'halteres' | 'dinamometro' | 'bia'
  | 'balanca' | 'fita' | 'cronometro' | 'cones' | 'cardiofreq' | 'banco-wells' | 'salto'
  | 'cadeira' | 'corredor' | 'parede'

export type Category = 'forca' | 'mobilidade' | 'equilibrio' | 'cardio' | 'potencia' | 'agilidade' | 'funcional' | 'composicao'
export type Intensity = 'baixa' | 'moderada' | 'alta' | 'maxima'

export interface Field {
  key: string
  label: string
  unit?: string
  type?: 'number' | 'select'
  options?: string[]
  step?: number
  hint?: string
}

export interface CalcOut { label: string; value: string; unit?: string; strong?: boolean }

export interface EvalCtx {
  idade: number
  sexo: Sex
  peso?: number
  altura?: number
}

export interface TestDef {
  id: string
  nome: string
  categoria: Category
  intensidade: Intensity
  objetivo: string
  capacidade: string
  equipamento: EquipKey[]
  duracao: number
  protocolo: string[]
  variaveis: string[]
  elegibilidade: string[]
  exclusao: string[]
  limitacoes: string[]
  alternativas: string[]
  campos: Field[]
  calc?: (r: TestResults, ctx: EvalCtx) => CalcOut[]
  primary?: { label: string; unit: string; better: 'higher' | 'lower' | 'range'; mcid: number; get: (r: TestResults, ctx: EvalCtx) => number | null }
  ref?: (ctx: EvalCtx) => { lo: number; hi: number }
}

export type RecStatus = 'RECOMENDADO' | 'CONDICIONAL' | 'NAO_PRIORITARIO' | 'BLOQUEADO'

export interface Criterion { label: string; ok: boolean | null }

export interface Rec {
  test: TestDef
  status: RecStatus
  score: number
  razoes: string[]
  criterios: Criterion[]
  condicoes: string[]
  esclarecer: HealthKey[]
  motivo?: string
  bloqueioTipo?: 'seguranca' | 'equipamento'
}

export interface Settings {
  equipamento: Record<EquipKey, boolean>
  tempoPadrao: number
  nome: string
  titulo: string
  handle: string
}
