import { format } from 'date-fns'
import { strFromU8, strToU8, unzip, zip, type Zippable } from 'fflate'
import type { PhotoStore } from '../photos/photoStore'
import { tableNames, type StudioTables } from '../store/tables'

export const BACKUP_FORMAT = 'pieceofmine-backup'
export const BACKUP_VERSION = 1

interface BackupManifest {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  tables: StudioTables
}

export interface BackupContents {
  exportedAt: string
  tables: StudioTables
  photos: Map<string, { full?: Blob; thumb?: Blob }>
}

export class BackupError extends Error {}

const MANIFEST = 'backup.json'
const photoPath = (id: string, variant: 'full' | 'thumb') =>
  `photos/${id}${variant === 'thumb' ? '.thumb' : ''}.jpg`

const zipAsync = (files: Zippable) =>
  new Promise<Uint8Array>((resolve, reject) =>
    zip(files, (error, data) => (error ? reject(error) : resolve(data))),
  )

const unzipAsync = (data: Uint8Array) =>
  new Promise<Record<string, Uint8Array>>((resolve, reject) =>
    unzip(data, (error, files) => (error ? reject(error) : resolve(files))),
  )

const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer())

/** Packs every table plus each stored photo into a single zip file. */
export async function createBackup(
  tables: StudioTables,
  photos: PhotoStore,
  now: Date,
) {
  const manifest: BackupManifest = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    tables,
  }
  const files: Zippable = { [MANIFEST]: strToU8(JSON.stringify(manifest)) }
  let photoCount = 0
  for (const photo of tables.photos) {
    for (const variant of ['full', 'thumb'] as const) {
      const blob = await photos.load(photo.id, variant)
      if (!blob) continue
      // JPEGs are already compressed; storing them avoids wasted work.
      files[photoPath(photo.id, variant)] = [await bytesOf(blob), { level: 0 }]
      if (variant === 'full') photoCount += 1
    }
  }
  const data = await zipAsync(files)
  return {
    blob: new Blob([data as BlobPart], { type: 'application/zip' }),
    filename: `pieceofmine-backup-${format(now, 'yyyy-MM-dd')}.zip`,
    pieceCount: tables.pieces.length,
    photoCount,
  }
}

/** Reads and validates a backup zip without changing any stored data. */
export async function readBackup(file: Blob): Promise<BackupContents> {
  let files: Record<string, Uint8Array>
  try {
    files = await unzipAsync(await bytesOf(file))
  } catch {
    throw new BackupError('That file isn’t a PieceOfMine backup.')
  }
  const manifestBytes = files[MANIFEST]
  if (!manifestBytes) {
    throw new BackupError('That file isn’t a PieceOfMine backup.')
  }
  let manifest: BackupManifest
  try {
    manifest = JSON.parse(strFromU8(manifestBytes)) as BackupManifest
  } catch {
    throw new BackupError('The backup file is damaged and can’t be read.')
  }
  if (manifest.format !== BACKUP_FORMAT) {
    throw new BackupError('That file isn’t a PieceOfMine backup.')
  }
  if (typeof manifest.version !== 'number' || manifest.version > BACKUP_VERSION) {
    throw new BackupError(
      'This backup was made by a newer version of PieceOfMine. Update the app and try again.',
    )
  }
  for (const name of tableNames) {
    if (!Array.isArray(manifest.tables?.[name])) {
      throw new BackupError('The backup file is damaged and can’t be read.')
    }
  }

  const photos: BackupContents['photos'] = new Map()
  for (const photo of manifest.tables.photos) {
    const full = files[photoPath(photo.id, 'full')]
    const thumb = files[photoPath(photo.id, 'thumb')]
    photos.set(photo.id, {
      full: full ? new Blob([full as BlobPart], { type: photo.mime }) : undefined,
      thumb: thumb ? new Blob([thumb as BlobPart], { type: photo.mime }) : undefined,
    })
  }
  return { exportedAt: manifest.exportedAt, tables: manifest.tables, photos }
}

/**
 * Opens the share sheet on phones (Save to Files, AirDrop) and downloads the
 * file elsewhere. Call it straight from a tap: browsers require a fresh gesture.
 */
export async function saveFile(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type })
  const touch = window.matchMedia?.('(pointer: coarse)').matches
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'PieceOfMine backup' })
      return 'saved'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'cancelled'
      }
    }
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'saved'
}
