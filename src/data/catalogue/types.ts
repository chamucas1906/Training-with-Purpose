// Esquema do catálogo, independente da fonte. A identidade é `uid` = "<fonte>:<id na fonte>":
// estável entre importações e é a única chave que planos, notas ou favoritos devem guardar.
export type Lang = 'en' | 'pt-PT'

export interface Exercise {
  uid: string
  source: 'opengym' | 'repdb' | 'manual' | (string & {})
  sourceId: string
  name: Partial<Record<Lang, string>> & { en?: string }
  description: Partial<Record<Lang, string>>
  instructions: Partial<Record<Lang, string[]>>
  /** Dicas de execução (só RepDB). */
  tips?: Partial<Record<Lang, string[]>>
  bodyPart: string
  primaryMuscle: string
  secondaryMuscles: string[]
  equipment: string
  category: string
  machineKind?: string
  needs?: string[]
  hold?: boolean
  track?: 'distance'
  /** Só existem em exercícios criados à mão: a fonte importada não traz estes campos e não são inventados. */
  movementPattern?: string
  difficulty?: string
  license: string
  textSource: string
  sourceExtra?: Record<string, unknown>
}

/** Demonstração ligada a um exercício por uid. Vive à parte: trocá-la não toca no exercício nem em planos. */
export interface MediaRef {
  /** `poses`: duas ilustrações (início → pico) animadas por CSS; é uma aproximação visual, não um vídeo. */
  kind: 'image' | 'gif' | 'video' | 'poses'
  url: string
  /** Só em `poses`: imagem da posição de pico. */
  peak?: string
  /** Obrigatório: de quem é e ao abrigo de que licença/autorização se usa. */
  licence: string
  note?: string
}

export interface CatalogueMeta {
  schema: number
  source: { id: string; repository: string; revision: string; revisionDate: string | null; path: string }
  counts: {
    sourceFiles: number; exercisesImported: number; variantDrawingsSkipped: number
    withPtPtName: number; withPtPtInstructions: number
    byLicense: Record<string, number>; byTextSource: Record<string, number>; duplicateNameGroups: number
  }
  duplicateNames: Record<string, string[]>
  media: { imported: number; reason: string; excludedInSource: { stills: number; clips: number } }
  contentSha256: string
}

export interface CatalogueLocal { custom: Exercise[]; media: Record<string, MediaRef> }

export interface RepdbMeta {
  schema: number
  source: { id: string; repository: string; revision: string; license: string; attribution: string }
  counts: { exercisesImported: number; imagesFlat: number; muscleIcons: number; withPoses: number; withSingleImage: number; byCategory: Record<string, number>; duplicateNamesWithOpenGym: number }
  duplicateNamesWithOpenGym: string[]
  contentSha256: string
}
