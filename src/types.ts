export type AppTab = 'pieces' | 'logbook' | 'library' | 'firings' | 'insights'

export type PieceType =
  | 'mug'
  | 'bowl'
  | 'plate'
  | 'vase'
  | 'jar'
  | 'cup'
  | 'planter'
  | 'sculpture'
  | 'tile'

export type CeramicStage =
  | 'wet'
  | 'leather-hard'
  | 'bone-dry'
  | 'bisque-fired'
  | 'glaze-applied'
  | 'glaze-fired'
  | 'failed'

export type PieceStatus = 'wip' | 'finished' | 'failed'

export interface ShelfDefinition {
  id: string
  name: string
  color: string
  stageIds: CeramicStage[]
}

export interface Measurements {
  weight?: number
  height?: number
  width?: number
  diameter?: number
}

export interface PieceEvent {
  id: string
  date: string
  title: string
  detail?: string
  stage: CeramicStage
  shelfId: string
  measurements?: Measurements
  photoId?: string
}

export interface Piece {
  id: string
  sequence: number
  autoName: string
  customName?: string
  type: PieceType
  shelfId: string
  stage: CeramicStage
  status: PieceStatus
  clay?: string
  glaze?: string
  coverPhotoId?: string
  batchId?: string
  batchName?: string
  daysInStage: number
  color: string
  accent: string
  tags: string[]
  measurements: Measurements
  history: PieceEvent[]
}

export type LogActivityType =
  | 'created'
  | 'progress'
  | 'glaze'
  | 'firing'
  | 'note'

export interface LogActivity {
  id: string
  type: LogActivityType
  title: string
  detail: string
  time: string
  pieceIds: string[]
}

export interface LogEntry {
  id: string
  date: string
  title?: string
  location?: string
  notes: string
  status: 'draft' | 'complete'
  activities: LogActivity[]
  photoIds?: string[]
}

export interface ClayBody {
  id: string
  name: string
  maker: string
  type: string
  cone: string
  shrinkage: number
  absorption: number
  color: string
  notes: string
}

export interface Glaze {
  id: string
  name: string
  maker: string
  cone: string
  finish: string
  foodSafe: boolean
  color: string
  notes: string
}

export interface TestTile {
  id: string
  label: string
  clay: string
  glaze: string
  cone: string
  atmosphere: string
  colors: string[]
}

export interface Firing {
  id: string
  title: string
  date: string
  kiln: string
  cone: string
  atmosphere: string
  status: 'scheduled' | 'cooling' | 'complete'
  pieceIds: string[]
  note: string
}

export interface ProgressDraft {
  pieceId: string
  destinationShelfId?: string
}

export const pieceTypeLabels: Record<PieceType, string> = {
  mug: 'Mug',
  bowl: 'Bowl',
  plate: 'Plate',
  vase: 'Vase',
  jar: 'Jar',
  cup: 'Cup',
  planter: 'Planter',
  sculpture: 'Sculpture',
  tile: 'Test tile',
}

export const stageLabels: Record<CeramicStage, string> = {
  wet: 'Wet / forming',
  'leather-hard': 'Leather-hard',
  'bone-dry': 'Bone-dry',
  'bisque-fired': 'Bisque-fired',
  'glaze-applied': 'Glaze applied',
  'glaze-fired': 'Glaze-fired',
  failed: 'Failed / recycle',
}
