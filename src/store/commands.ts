import { format } from 'date-fns'
import { piecePalette, shelfPalette } from '../data'
import {
  pieceTypeLabels,
  stageLabels,
  type CeramicStage,
  type LogActivityType,
  type Measurements,
  type PieceType,
} from '../types'
import { initialSeed, sampleChanges, SETTING_INITIALIZED } from './seed'
import {
  mergeChanges,
  tableNames,
  type ActivityRow,
  type ChangeSet,
  type LogEntryRow,
  type PhotoRow,
  type PieceRow,
  type ShelfRow,
  type StudioTables,
} from './tables'

// Pure studio commands: each reads the current tables and returns the rows to
// write. Stores apply the result, so UI logic is shared and testable.

export interface CommandContext {
  now: Date
  newId: (prefix: string) => string
}

export const dateKey = (date: Date) => format(date, 'yyyy-MM-dd')

export const displayName = (piece: Pick<PieceRow, 'customName' | 'autoName'>) =>
  piece.customName || piece.autoName

export const statusForStage = (stage: CeramicStage): PieceRow['status'] => {
  if (stage === 'failed') return 'failed'
  if (stage === 'glaze-fired') return 'finished'
  return 'wip'
}

const sortedShelves = (tables: StudioTables) =>
  [...tables.shelves].sort((a, b) => a.sortOrder - b.sortOrder)

/** Today's studio-day entry, created on first use. Sample days are skipped. */
export function ensureTodayEntry(
  tables: StudioTables,
  ctx: CommandContext,
): { entry: LogEntryRow; changes: ChangeSet } {
  const date = dateKey(ctx.now)
  const existing = tables.logEntries.find(
    (entry) => entry.date === date && !entry.isSample,
  )
  if (existing) return { entry: existing, changes: {} }
  const stamp = ctx.now.toISOString()
  const entry: LogEntryRow = {
    id: ctx.newId('log'),
    date,
    title: 'Studio day',
    notes: '',
    status: 'draft',
    isSample: false,
    createdAt: stamp,
    updatedAt: stamp,
  }
  return { entry, changes: { put: { logEntries: [entry] } } }
}

function addActivity(
  tables: StudioTables,
  ctx: CommandContext,
  activity: {
    type: LogActivityType
    title: string
    detail: string
    pieceIds: string[]
  },
): ChangeSet {
  const { entry } = ensureTodayEntry(tables, ctx)
  const row: ActivityRow = {
    id: ctx.newId('activity'),
    logEntryId: entry.id,
    occurredAt: ctx.now.toISOString(),
    isSample: false,
    ...activity,
  }
  return {
    put: {
      logEntries: [
        { ...entry, status: 'draft', updatedAt: ctx.now.toISOString() },
      ],
      activities: [row],
    },
  }
}

export interface CreatePiecesInput {
  type: PieceType
  quantity: number
  batchName?: string
  clay?: string
  photo?: PhotoRow
}

export function createPieces(
  tables: StudioTables,
  ctx: CommandContext,
  input: CreatePiecesInput,
): { changes: ChangeSet; created: PieceRow[]; shelf: ShelfRow } | undefined {
  const shelf = sortedShelves(tables)[0]
  if (!shelf || input.quantity < 1) return undefined
  const stamp = ctx.now.toISOString()
  const today = dateKey(ctx.now)
  const stage = shelf.stageIds[0] ?? 'wet'
  const maxSequence = tables.pieces
    .filter((piece) => piece.type === input.type)
    .reduce((max, piece) => Math.max(max, piece.sequence), 0)
  const batchId = input.quantity > 1 ? ctx.newId('batch') : undefined

  const created: PieceRow[] = Array.from(
    { length: input.quantity },
    (_, index) => {
      const sequence = maxSequence + index + 1
      const [color, accent] =
        piecePalette[(maxSequence + index) % piecePalette.length]
      return {
        id: ctx.newId('piece'),
        sequence,
        autoName: `${pieceTypeLabels[input.type]} ${String(sequence).padStart(3, '0')}`,
        type: input.type,
        shelfId: shelf.id,
        stage,
        status: 'wip',
        clay: input.clay || undefined,
        coverPhotoId: input.photo?.id,
        batchId,
        batchName: input.batchName || undefined,
        color,
        accent,
        tags: [],
        measurements: {},
        stageSince: today,
        isSample: false,
        createdAt: stamp,
        updatedAt: stamp,
      }
    },
  )

  const events = created.map((piece) => ({
    id: ctx.newId('event'),
    pieceId: piece.id,
    date: today,
    title: 'Created',
    detail:
      input.quantity > 1 && input.batchName
        ? `Part of ${input.batchName}`
        : 'Added to the studio',
    stage,
    shelfId: shelf.id,
    isSample: false,
    createdAt: stamp,
  }))

  const activity = addActivity(tables, ctx, {
    type: 'created',
    title:
      created.length === 1
        ? `Created ${created[0].autoName}`
        : `Created ${created.length} ${pieceTypeLabels[input.type].toLowerCase()} pieces`,
    detail:
      input.clay || input.batchName
        ? [input.batchName, input.clay].filter(Boolean).join(' · ')
        : 'Starting details can be added at any time.',
    pieceIds: created.map((piece) => piece.id),
  })

  const photos = input.photo
    ? [{ ...input.photo, pieceId: created[0].id }]
    : []

  return {
    changes: mergeChanges({ put: { pieces: created, events, photos } }, activity),
    created,
    shelf,
  }
}

export interface LogProgressInput {
  pieceId: string
  shelfId: string
  stage: CeramicStage
  note: string
  measurements: Measurements
  photo?: PhotoRow
}

export function logProgress(
  tables: StudioTables,
  ctx: CommandContext,
  input: LogProgressInput,
): { changes: ChangeSet; piece: PieceRow } | undefined {
  const piece = tables.pieces.find((row) => row.id === input.pieceId)
  const destination = tables.shelves.find((row) => row.id === input.shelfId)
  if (!piece || !destination) return undefined
  const stamp = ctx.now.toISOString()
  const today = dateKey(ctx.now)
  const eventId = ctx.newId('event')

  const updated: PieceRow = {
    ...piece,
    shelfId: input.shelfId,
    stage: input.stage,
    status: statusForStage(input.stage),
    stageSince: input.stage === piece.stage ? piece.stageSince : today,
    coverPhotoId: input.photo?.id ?? piece.coverPhotoId,
    measurements: { ...piece.measurements, ...input.measurements },
    updatedAt: stamp,
  }

  const activity = addActivity(tables, ctx, {
    type:
      input.stage === 'glaze-applied'
        ? 'glaze'
        : input.stage === 'glaze-fired'
          ? 'firing'
          : 'progress',
    title: `${displayName(piece)} · ${stageLabels[input.stage]}`,
    detail: input.note || `Moved to ${destination.name}.`,
    pieceIds: [piece.id],
  })

  return {
    changes: mergeChanges(
      {
        put: {
          pieces: [updated],
          events: [
            {
              id: eventId,
              pieceId: piece.id,
              date: today,
              title: stageLabels[input.stage],
              detail: input.note || `Moved to ${destination.name}`,
              stage: input.stage,
              shelfId: input.shelfId,
              measurements: input.measurements,
              photoId: input.photo?.id,
              isSample: false,
              createdAt: stamp,
            },
          ],
          photos: input.photo
            ? [{ ...input.photo, pieceId: piece.id, eventId }]
            : [],
        },
      },
      activity,
    ),
    piece: updated,
  }
}

export interface PieceDetailsInput {
  pieceId: string
  customName?: string
  clay?: string
  batchName?: string
  tags: string[]
  photo?: PhotoRow
}

/** Edits piece details only: no timeline event and no logbook activity. */
export function updatePieceDetails(
  tables: StudioTables,
  ctx: CommandContext,
  input: PieceDetailsInput,
): ChangeSet {
  const piece = tables.pieces.find((row) => row.id === input.pieceId)
  if (!piece) return {}
  return {
    put: {
      pieces: [
        {
          ...piece,
          customName: input.customName,
          clay: input.clay,
          batchName: input.batchName,
          tags: input.tags,
          coverPhotoId: input.photo?.id ?? piece.coverPhotoId,
          updatedAt: ctx.now.toISOString(),
        },
      ],
      photos: input.photo ? [{ ...input.photo, pieceId: piece.id }] : [],
    },
  }
}

export function renameShelf(
  tables: StudioTables,
  ctx: CommandContext,
  id: string,
  name: string,
): ChangeSet {
  const shelf = tables.shelves.find((row) => row.id === id)
  if (!shelf) return {}
  return {
    put: {
      shelves: [{ ...shelf, name, updatedAt: ctx.now.toISOString() }],
    },
  }
}

export function addShelf(tables: StudioTables, ctx: CommandContext): ChangeSet {
  const count = tables.shelves.length
  const stamp = ctx.now.toISOString()
  return {
    put: {
      shelves: [
        {
          id: ctx.newId('shelf'),
          name: `Shelf ${count + 1}`,
          color: shelfPalette[count % shelfPalette.length],
          stageIds: ['wet'],
          sortOrder:
            Math.max(-1, ...tables.shelves.map((shelf) => shelf.sortOrder)) + 1,
          createdAt: stamp,
          updatedAt: stamp,
        },
      ],
    },
  }
}

const renumber = (shelves: ShelfRow[], stamp: string) =>
  shelves.map((shelf, index) =>
    shelf.sortOrder === index
      ? shelf
      : { ...shelf, sortOrder: index, updatedAt: stamp },
  )

export function moveShelf(
  tables: StudioTables,
  ctx: CommandContext,
  id: string,
  direction: -1 | 1,
): ChangeSet {
  const ordered = sortedShelves(tables)
  const index = ordered.findIndex((shelf) => shelf.id === id)
  const nextIndex = index + direction
  if (index < 0 || nextIndex < 0 || nextIndex >= ordered.length) return {}
  const [shelf] = ordered.splice(index, 1)
  ordered.splice(nextIndex, 0, shelf)
  return { put: { shelves: renumber(ordered, ctx.now.toISOString()) } }
}

/** Removes a shelf after moving its pieces; at least one shelf must remain. */
export function removeShelf(
  tables: StudioTables,
  ctx: CommandContext,
  id: string,
  destinationId: string,
): ChangeSet {
  if (tables.shelves.length <= 1 || id === destinationId) return {}
  if (!tables.shelves.some((shelf) => shelf.id === destinationId)) return {}
  const stamp = ctx.now.toISOString()
  const remaining = sortedShelves(tables).filter((shelf) => shelf.id !== id)
  return {
    remove: { shelves: [id] },
    put: {
      shelves: renumber(remaining, stamp),
      pieces: tables.pieces
        .filter((piece) => piece.shelfId === id)
        .map((piece) => ({ ...piece, shelfId: destinationId, updatedAt: stamp })),
    },
  }
}

export function updateLogEntry(
  tables: StudioTables,
  ctx: CommandContext,
  id: string,
  updates: Partial<Pick<LogEntryRow, 'title' | 'location' | 'notes' | 'status'>>,
): ChangeSet {
  const entry = tables.logEntries.find((row) => row.id === id)
  if (!entry) return {}
  return {
    put: {
      logEntries: [{ ...entry, ...updates, updatedAt: ctx.now.toISOString() }],
    },
  }
}

export function addLogPhoto(
  tables: StudioTables,
  ctx: CommandContext,
  logEntryId: string,
  photo: PhotoRow,
): ChangeSet {
  const entry = tables.logEntries.find((row) => row.id === logEntryId)
  if (!entry) return {}
  return {
    put: {
      photos: [{ ...photo, logEntryId }],
      logEntries: [{ ...entry, updatedAt: ctx.now.toISOString() }],
    },
  }
}

export const hasSampleData = (tables: StudioTables) =>
  tables.pieces.some((piece) => piece.isSample) ||
  tables.logEntries.some((entry) => entry.isSample)

export function loadSampleData(
  tables: StudioTables,
  ctx: CommandContext,
): ChangeSet {
  const changes = sampleChanges(tables, ctx.now)
  const existing = new Set(tables.pieces.map((piece) => piece.id))
  return {
    put: {
      ...changes.put,
      pieces: changes.put?.pieces?.filter((piece) => !existing.has(piece.id)),
    },
  }
}

/** Removes sample rows plus anything that only describes sample pieces. */
export function removeSampleData(tables: StudioTables): {
  changes: ChangeSet
  photoIds: string[]
} {
  const samplePieces = new Set(
    tables.pieces.filter((piece) => piece.isSample).map((piece) => piece.id),
  )
  const events = tables.events.filter(
    (event) => event.isSample || samplePieces.has(event.pieceId),
  )
  const activities = tables.activities.filter(
    (activity) =>
      activity.isSample ||
      (activity.pieceIds.length > 0 &&
        activity.pieceIds.every((id) => samplePieces.has(id))),
  )
  const photos = tables.photos.filter(
    (photo) => photo.pieceId && samplePieces.has(photo.pieceId),
  )
  return {
    changes: {
      remove: {
        pieces: [...samplePieces],
        events: events.map((event) => event.id),
        logEntries: tables.logEntries
          .filter((entry) => entry.isSample)
          .map((entry) => entry.id),
        activities: activities.map((activity) => activity.id),
        photos: photos.map((photo) => photo.id),
      },
    },
    photoIds: photos.map((photo) => photo.id),
  }
}

/** Erases everything and restores the default shelves. */
export function eraseAllData(ctx: CommandContext): ChangeSet {
  return mergeChanges({ clear: [...tableNames] }, initialSeed(ctx.now, false))
}

/** Replaces all data, e.g. when restoring a backup. */
export function replaceAllData(tables: StudioTables): ChangeSet {
  const settings = tables.settings.some(
    (setting) => setting.id === SETTING_INITIALIZED,
  )
    ? tables.settings
    : [
        ...tables.settings,
        { id: SETTING_INITIALIZED, value: new Date(0).toISOString() },
      ]
  return {
    clear: [...tableNames],
    put: { ...tables, settings },
  }
}
