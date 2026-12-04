import type {
  CeramicStage,
  LogActivityType,
  Measurements,
  PieceStatus,
  PieceType,
} from '../types'

// Rows are the storage shape of studio data. The same rows back the
// on-device SQLite database and the in-memory store used by tests.

export interface ShelfRow {
  id: string
  name: string
  color: string
  stageIds: CeramicStage[]
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface PieceRow {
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
  color: string
  accent: string
  tags: string[]
  measurements: Measurements
  stageSince: string
  isSample: boolean
  createdAt: string
  updatedAt: string
}

export interface EventRow {
  id: string
  pieceId: string
  date: string
  title: string
  detail?: string
  stage: CeramicStage
  shelfId: string
  measurements?: Measurements
  photoId?: string
  isSample: boolean
  createdAt: string
}

export interface LogEntryRow {
  id: string
  date: string
  title?: string
  location?: string
  notes: string
  status: 'draft' | 'complete'
  isSample: boolean
  createdAt: string
  updatedAt: string
}

export interface ActivityRow {
  id: string
  logEntryId: string
  type: LogActivityType
  title: string
  detail: string
  occurredAt: string
  pieceIds: string[]
  isSample: boolean
}

export interface PhotoRow {
  id: string
  pieceId?: string
  eventId?: string
  logEntryId?: string
  mime: string
  width: number
  height: number
  bytes: number
  createdAt: string
}

export interface SettingRow {
  id: string
  value: string
}

export interface StudioTables {
  shelves: ShelfRow[]
  pieces: PieceRow[]
  events: EventRow[]
  logEntries: LogEntryRow[]
  activities: ActivityRow[]
  photos: PhotoRow[]
  settings: SettingRow[]
}

export type TableName = keyof StudioTables
export type RowOf<T extends TableName> = StudioTables[T][number]
type AnyRow = { id: string }

export interface ChangeSet {
  clear?: TableName[]
  remove?: { [T in TableName]?: string[] }
  put?: { [T in TableName]?: RowOf<T>[] }
}

export const tableNames: TableName[] = [
  'shelves',
  'pieces',
  'events',
  'logEntries',
  'activities',
  'photos',
  'settings',
]

export const emptyTables = (): StudioTables => ({
  shelves: [],
  pieces: [],
  events: [],
  logEntries: [],
  activities: [],
  photos: [],
  settings: [],
})

export function getSetting(tables: StudioTables, key: string) {
  return tables.settings.find((setting) => setting.id === key)?.value
}

/** Combines change sets in order; a later put of the same row wins. */
export function mergeChanges(...sets: ChangeSet[]): ChangeSet {
  const merged: ChangeSet = {}
  for (const set of sets) {
    for (const name of set.clear ?? []) {
      merged.clear = [...(merged.clear ?? []), name]
    }
    for (const name of tableNames) {
      const removed = set.remove?.[name]
      if (removed?.length) {
        merged.remove = merged.remove ?? {}
        merged.remove[name] = [...(merged.remove[name] ?? []), ...removed]
      }
      const puts = set.put?.[name] as AnyRow[] | undefined
      if (puts?.length) {
        const mergedPuts = (merged.put ?? {}) as Record<TableName, AnyRow[]>
        const replaced = new Set(puts.map((row) => row.id))
        mergedPuts[name] = [
          ...(mergedPuts[name] ?? []).filter((row) => !replaced.has(row.id)),
          ...puts,
        ]
        merged.put = mergedPuts as ChangeSet['put']
      }
    }
  }
  return merged
}

export function applyChanges(
  tables: StudioTables,
  changes: ChangeSet,
): StudioTables {
  const next = { ...tables } as unknown as Record<TableName, AnyRow[]>
  for (const name of changes.clear ?? []) next[name] = []
  for (const name of tableNames) {
    const removed = changes.remove?.[name]
    const puts = changes.put?.[name] as AnyRow[] | undefined
    if (!removed?.length && !puts?.length) continue
    const removedIds = new Set(removed)
    const rows = next[name].filter((row) => !removedIds.has(row.id))
    const positions = new Map(rows.map((row, index) => [row.id, index]))
    for (const row of puts ?? []) {
      const position = positions.get(row.id)
      if (position === undefined) {
        positions.set(row.id, rows.length)
        rows.push(row)
      } else {
        rows[position] = row
      }
    }
    next[name] = rows
  }
  return next as unknown as StudioTables
}

// Storage layout. Table names are prefixed with local_ and must never change:
// PowerSync deletes a local-only table's data if its name or local-only flag
// changes. Phase 2 sync adds separate synced tables and copies rows across.
export type FieldKind = 'text' | 'integer' | 'real' | 'json' | 'boolean'

type FieldSpec<T extends TableName> = {
  [K in Exclude<keyof RowOf<T>, 'id'>]-?: FieldKind
}

export interface TableSpec<T extends TableName> {
  table: string
  view: string
  fields: FieldSpec<T>
}

export const tableSpecs: { [T in TableName]: TableSpec<T> } = {
  shelves: {
    table: 'local_shelves',
    view: 'shelves',
    fields: {
      name: 'text',
      color: 'text',
      stageIds: 'json',
      sortOrder: 'integer',
      createdAt: 'text',
      updatedAt: 'text',
    },
  },
  pieces: {
    table: 'local_pieces',
    view: 'pieces',
    fields: {
      sequence: 'integer',
      autoName: 'text',
      customName: 'text',
      type: 'text',
      shelfId: 'text',
      stage: 'text',
      status: 'text',
      clay: 'text',
      glaze: 'text',
      coverPhotoId: 'text',
      batchId: 'text',
      batchName: 'text',
      color: 'text',
      accent: 'text',
      tags: 'json',
      measurements: 'json',
      stageSince: 'text',
      isSample: 'boolean',
      createdAt: 'text',
      updatedAt: 'text',
    },
  },
  events: {
    table: 'local_piece_events',
    view: 'piece_events',
    fields: {
      pieceId: 'text',
      date: 'text',
      title: 'text',
      detail: 'text',
      stage: 'text',
      shelfId: 'text',
      measurements: 'json',
      photoId: 'text',
      isSample: 'boolean',
      createdAt: 'text',
    },
  },
  logEntries: {
    table: 'local_log_entries',
    view: 'log_entries',
    fields: {
      date: 'text',
      title: 'text',
      location: 'text',
      notes: 'text',
      status: 'text',
      isSample: 'boolean',
      createdAt: 'text',
      updatedAt: 'text',
    },
  },
  activities: {
    table: 'local_log_activities',
    view: 'log_activities',
    fields: {
      logEntryId: 'text',
      type: 'text',
      title: 'text',
      detail: 'text',
      occurredAt: 'text',
      pieceIds: 'json',
      isSample: 'boolean',
    },
  },
  photos: {
    table: 'local_photos',
    view: 'photos',
    fields: {
      pieceId: 'text',
      eventId: 'text',
      logEntryId: 'text',
      mime: 'text',
      width: 'integer',
      height: 'integer',
      bytes: 'integer',
      createdAt: 'text',
    },
  },
  settings: {
    table: 'local_settings',
    view: 'settings',
    fields: { value: 'text' },
  },
}

export const columnName = (field: string) =>
  field.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)

type DbValue = string | number | null

export function toDbRecord<T extends TableName>(
  name: T,
  row: RowOf<T>,
): Record<string, DbValue> {
  const record: Record<string, DbValue> = { id: row.id }
  const source = row as unknown as Record<string, unknown>
  for (const [field, kind] of Object.entries(tableSpecs[name].fields)) {
    const value = source[field]
    const column = columnName(field)
    if (value === undefined || value === null) {
      record[column] = null
    } else if (kind === 'json') {
      record[column] = JSON.stringify(value)
    } else if (kind === 'boolean') {
      record[column] = value ? 1 : 0
    } else {
      record[column] = value as string | number
    }
  }
  return record
}

export function fromDbRecord<T extends TableName>(
  name: T,
  record: Record<string, unknown>,
): RowOf<T> {
  const row: Record<string, unknown> = { id: String(record.id) }
  for (const [field, kind] of Object.entries(tableSpecs[name].fields)) {
    const value = record[columnName(field)]
    if (value === null || value === undefined) {
      if (kind === 'boolean') row[field] = false
      continue
    }
    if (kind === 'json') {
      try {
        row[field] = JSON.parse(String(value))
      } catch {
        row[field] = undefined
      }
    } else if (kind === 'boolean') {
      row[field] = Number(value) === 1
    } else if (kind === 'integer' || kind === 'real') {
      row[field] = Number(value)
    } else {
      row[field] = String(value)
    }
  }
  return row as unknown as RowOf<T>
}
