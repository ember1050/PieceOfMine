import { differenceInCalendarDays, format, parseISO } from 'date-fns'
import type {
  LogEntry,
  Piece,
  PieceEvent,
  ShelfDefinition,
} from '../types'
import { hasSampleData } from './commands'
import type { StudioTables } from './tables'

export interface StudioView {
  shelves: ShelfDefinition[]
  pieces: Piece[]
  logEntries: LogEntry[]
  hasSampleData: boolean
  realPieceCount: number
}

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** Builds the UI's domain objects from stored rows. */
export function assembleStudio(tables: StudioTables, today: Date): StudioView {
  const shelves = [...tables.shelves]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ id, name, color, stageIds }) => ({ id, name, color, stageIds }))

  const historyByPiece = new Map<string, PieceEvent[]>()
  const events = [...tables.events].sort(
    (a, b) => byText(a.date, b.date) || byText(a.createdAt, b.createdAt),
  )
  for (const event of events) {
    const list = historyByPiece.get(event.pieceId) ?? []
    list.push({
      id: event.id,
      date: event.date,
      title: event.title,
      detail: event.detail,
      stage: event.stage,
      shelfId: event.shelfId,
      measurements: event.measurements,
      photoId: event.photoId,
    })
    historyByPiece.set(event.pieceId, list)
  }

  const pieces: Piece[] = [...tables.pieces]
    .sort(
      (a, b) => byText(b.createdAt, a.createdAt) || a.sequence - b.sequence,
    )
    .map((row) => ({
      id: row.id,
      sequence: row.sequence,
      autoName: row.autoName,
      customName: row.customName,
      type: row.type,
      shelfId: row.shelfId,
      stage: row.stage,
      status: row.status,
      clay: row.clay,
      glaze: row.glaze,
      coverPhotoId: row.coverPhotoId,
      batchId: row.batchId,
      batchName: row.batchName,
      daysInStage: Math.max(
        0,
        differenceInCalendarDays(today, parseISO(row.stageSince)),
      ),
      color: row.color,
      accent: row.accent,
      tags: row.tags ?? [],
      measurements: row.measurements ?? {},
      history: historyByPiece.get(row.id) ?? [],
    }))

  const activitiesByEntry = new Map<string, LogEntry['activities']>()
  const activities = [...tables.activities].sort((a, b) =>
    byText(a.occurredAt, b.occurredAt),
  )
  for (const activity of activities) {
    const list = activitiesByEntry.get(activity.logEntryId) ?? []
    list.push({
      id: activity.id,
      type: activity.type,
      title: activity.title,
      detail: activity.detail,
      time: format(parseISO(activity.occurredAt), 'h:mm a'),
      pieceIds: activity.pieceIds ?? [],
    })
    activitiesByEntry.set(activity.logEntryId, list)
  }

  const photosByEntry = new Map<string, string[]>()
  for (const photo of [...tables.photos].sort((a, b) =>
    byText(a.createdAt, b.createdAt),
  )) {
    if (!photo.logEntryId) continue
    photosByEntry.set(photo.logEntryId, [
      ...(photosByEntry.get(photo.logEntryId) ?? []),
      photo.id,
    ])
  }

  const logEntries: LogEntry[] = [...tables.logEntries]
    .sort((a, b) => byText(b.date, a.date) || byText(b.createdAt, a.createdAt))
    .map((row) => ({
      id: row.id,
      date: row.date,
      title: row.title,
      location: row.location,
      notes: row.notes,
      status: row.status,
      activities: activitiesByEntry.get(row.id) ?? [],
      photoIds: photosByEntry.get(row.id) ?? [],
    }))

  return {
    shelves,
    pieces,
    logEntries,
    hasSampleData: hasSampleData(tables),
    realPieceCount: tables.pieces.filter((piece) => !piece.isSample).length,
  }
}
