import { addMinutes, format, parse, subDays } from 'date-fns'
import { initialLogEntries, initialPieces, initialShelves } from '../data'
import type {
  ActivityRow,
  ChangeSet,
  EventRow,
  LogEntryRow,
  PieceRow,
  ShelfRow,
  StudioTables,
} from './tables'

export const SETTING_INITIALIZED = 'initialized'

export function defaultShelfRows(now: Date): ShelfRow[] {
  const stamp = now.toISOString()
  return initialShelves.map((shelf, index) => ({
    id: shelf.id,
    name: shelf.name,
    color: shelf.color,
    stageIds: shelf.stageIds,
    sortOrder: index,
    createdAt: stamp,
    updatedAt: stamp,
  }))
}

/** Sample pieces and studio days, marked isSample so they can be removed. */
export function sampleChanges(tables: StudioTables, now: Date): ChangeSet {
  const shelfIds = new Set(tables.shelves.map((shelf) => shelf.id))
  const fallbackShelf = [...tables.shelves].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  )[0]?.id
  const shelfFor = (id: string) =>
    shelfIds.has(id) ? id : (fallbackShelf ?? id)

  const pieces: PieceRow[] = initialPieces.map((piece, index) => {
    const createdAt = addMinutes(now, -(index + 1)).toISOString()
    return {
      id: piece.id,
      sequence: piece.sequence,
      autoName: piece.autoName,
      customName: piece.customName,
      type: piece.type,
      shelfId: shelfFor(piece.shelfId),
      stage: piece.stage,
      status: piece.status,
      clay: piece.clay,
      glaze: piece.glaze,
      batchId: piece.batchId,
      batchName: piece.batchName,
      color: piece.color,
      accent: piece.accent,
      tags: piece.tags,
      measurements: piece.measurements,
      stageSince: format(subDays(now, piece.daysInStage), 'yyyy-MM-dd'),
      isSample: true,
      createdAt,
      updatedAt: createdAt,
    }
  })

  const events: EventRow[] = initialPieces.flatMap((piece) =>
    piece.history.map((event, index) => ({
      id: event.id,
      pieceId: piece.id,
      date: event.date,
      title: event.title,
      detail: event.detail,
      stage: event.stage,
      shelfId: shelfFor(event.shelfId),
      measurements: event.measurements,
      isSample: true,
      createdAt: addMinutes(
        parse(event.date, 'yyyy-MM-dd', now),
        index,
      ).toISOString(),
    })),
  )

  const logEntries: LogEntryRow[] = []
  const activities: ActivityRow[] = []
  for (const entry of initialLogEntries) {
    const createdAt = parse(entry.date, 'yyyy-MM-dd', now).toISOString()
    logEntries.push({
      id: entry.id,
      date: entry.date,
      title: entry.title,
      location: entry.location,
      notes: entry.notes,
      status: entry.status,
      isSample: true,
      createdAt,
      updatedAt: createdAt,
    })
    for (const activity of entry.activities) {
      activities.push({
        id: activity.id,
        logEntryId: entry.id,
        type: activity.type,
        title: activity.title,
        detail: activity.detail,
        occurredAt: parse(
          `${entry.date} ${activity.time}`,
          'yyyy-MM-dd h:mm a',
          now,
        ).toISOString(),
        pieceIds: activity.pieceIds,
        isSample: true,
      })
    }
  }

  return { put: { pieces, events, logEntries, activities } }
}

/** First launch: default shelves, the initialized flag, and sample data. */
export function initialSeed(now: Date, withSamples: boolean): ChangeSet {
  const shelves = defaultShelfRows(now)
  const base: ChangeSet = {
    put: {
      shelves,
      settings: [{ id: SETTING_INITIALIZED, value: now.toISOString() }],
    },
  }
  if (!withSamples) return base
  const samples = sampleChanges({ ...emptyTablesWith(shelves) }, now)
  return { put: { ...base.put, ...samples.put } }
}

function emptyTablesWith(shelves: ShelfRow[]): StudioTables {
  return {
    shelves,
    pieces: [],
    events: [],
    logEntries: [],
    activities: [],
    photos: [],
    settings: [],
  }
}
