import { describe, expect, it } from 'vitest'
import {
  createPieces,
  logProgress,
  removeSampleData,
  removeShelf,
  updatePieceDetails,
  type CommandContext,
} from './commands'
import { initialSeed } from './seed'
import {
  applyChanges,
  emptyTables,
  fromDbRecord,
  toDbRecord,
  type StudioTables,
} from './tables'

const now = new Date('2026-12-04T10:00:00')
let counter = 0
const ctx = (at = now): CommandContext => ({
  now: at,
  newId: (prefix) => `${prefix}-${++counter}`,
})
const seeded = (withSamples = false) =>
  applyChanges(emptyTables(), initialSeed(now, withSamples))

describe('studio commands', () => {
  it('numbers new pieces per type and starts today’s studio day', () => {
    const tables = seeded()
    const result = createPieces(tables, ctx(), { type: 'mug', quantity: 2 })
    const next = applyChanges(tables, result!.changes)

    expect(next.pieces.map((piece) => piece.autoName)).toEqual([
      'Mug 001',
      'Mug 002',
    ])
    expect(next.logEntries).toHaveLength(1)
    expect(next.logEntries[0].date).toBe('2026-12-04')
    expect(next.activities[0].pieceIds).toEqual(
      next.pieces.map((piece) => piece.id),
    )
  })

  it('restarts the stage clock only when the ceramic stage changes', () => {
    let tables: StudioTables = seeded()
    tables = applyChanges(
      tables,
      createPieces(tables, ctx(), { type: 'bowl', quantity: 1 })!.changes,
    )
    const piece = tables.pieces[0]
    const later = new Date('2026-12-09T10:00:00')

    const sameStage = logProgress(tables, ctx(later), {
      pieceId: piece.id,
      shelfId: piece.shelfId,
      stage: piece.stage,
      note: '',
      measurements: { weight: 500 },
    })!
    expect(sameStage.piece.stageSince).toBe('2026-12-04')

    const newStage = logProgress(tables, ctx(later), {
      pieceId: piece.id,
      shelfId: piece.shelfId,
      stage: 'bone-dry',
      note: 'Dry',
      measurements: {},
    })!
    expect(newStage.piece.stageSince).toBe('2026-12-09')
  })

  it('edits details without adding history or logbook activity', () => {
    let tables: StudioTables = seeded()
    tables = applyChanges(
      tables,
      createPieces(tables, ctx(), { type: 'vase', quantity: 1 })!.changes,
    )
    const changes = updatePieceDetails(tables, ctx(), {
      pieceId: tables.pieces[0].id,
      customName: 'Tall one',
      tags: [],
    })

    expect(changes.put?.events ?? []).toHaveLength(0)
    expect(changes.put?.activities ?? []).toHaveLength(0)
    expect(changes.put?.pieces?.[0].customName).toBe('Tall one')
  })

  it('moves pieces off a removed shelf and keeps at least one shelf', () => {
    let tables: StudioTables = seeded()
    tables = applyChanges(
      tables,
      createPieces(tables, ctx(), { type: 'cup', quantity: 1 })!.changes,
    )
    tables = applyChanges(
      tables,
      removeShelf(tables, ctx(), 'greenware', 'bisque'),
    )

    expect(tables.shelves.map((shelf) => shelf.id)).not.toContain('greenware')
    expect(tables.pieces[0].shelfId).toBe('bisque')

    const onlyOne = { ...tables, shelves: tables.shelves.slice(0, 1) }
    expect(removeShelf(onlyOne, ctx(), onlyOne.shelves[0].id, 'x')).toEqual({})
  })

  it('removes sample data along with progress logged on sample pieces', () => {
    let tables: StudioTables = seeded(true)
    tables = applyChanges(
      tables,
      createPieces(tables, ctx(), { type: 'plate', quantity: 1 })!.changes,
    )
    const realPiece = tables.pieces.find((piece) => !piece.isSample)!
    tables = applyChanges(
      tables,
      logProgress(tables, ctx(), {
        pieceId: 'mug-014',
        shelfId: 'greenware',
        stage: 'bone-dry',
        note: '',
        measurements: {},
      })!.changes,
    )

    tables = applyChanges(tables, removeSampleData(tables).changes)

    expect(tables.pieces.map((piece) => piece.id)).toEqual([realPiece.id])
    expect(tables.events.every((event) => event.pieceId === realPiece.id)).toBe(
      true,
    )
    expect(tables.activities.map((activity) => activity.title)).toEqual([
      'Created Plate 010',
    ])
  })
})

describe('database records', () => {
  it('round-trips JSON, boolean, and optional fields', () => {
    const tables = seeded(true)
    const piece = tables.pieces[0]
    const record = toDbRecord('pieces', piece)

    expect(record.tags).toBe(JSON.stringify(piece.tags))
    expect(record.is_sample).toBe(1)
    expect(record.cover_photo_id).toBeNull()
    expect(fromDbRecord('pieces', record)).toEqual(
      Object.fromEntries(
        Object.entries(piece).filter(([, value]) => value !== undefined),
      ),
    )
  })
})
