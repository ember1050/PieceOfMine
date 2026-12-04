import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { createMemoryPhotoStore } from '../photos/photoStore'
import { initialSeed } from '../store/seed'
import { applyChanges, emptyTables } from '../store/tables'
import { BackupError, createBackup, readBackup } from './backup'

const now = new Date('2026-12-04T10:00:00')

describe('backups', () => {
  it('round-trips every table and stored photo', async () => {
    const photos = createMemoryPhotoStore()
    const full = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' })
    const thumb = new Blob([new Uint8Array([4, 5])], { type: 'image/jpeg' })
    await photos.save('photo-1', full, thumb)
    const tables = applyChanges(emptyTables(), {
      ...initialSeed(now, true),
      put: {
        ...initialSeed(now, true).put,
        photos: [
          {
            id: 'photo-1',
            pieceId: 'mug-014',
            mime: 'image/jpeg',
            width: 10,
            height: 10,
            bytes: 3,
            createdAt: now.toISOString(),
          },
        ],
      },
    })

    const backup = await createBackup(tables, photos, now)
    expect(backup.filename).toBe('pieceofmine-backup-2026-12-04.zip')
    expect(backup.photoCount).toBe(1)

    const restored = await readBackup(backup.blob)
    expect(restored.tables).toEqual(tables)
    const restoredPhoto = restored.photos.get('photo-1')!
    expect(
      Array.from(new Uint8Array(await restoredPhoto.full!.arrayBuffer())),
    ).toEqual([1, 2, 3])
    expect(
      Array.from(new Uint8Array(await restoredPhoto.thumb!.arrayBuffer())),
    ).toEqual([4, 5])
  })

  it('rejects files that are not backups or come from a newer version', async () => {
    await expect(readBackup(new Blob(['not a zip']))).rejects.toBeInstanceOf(
      BackupError,
    )

    const newer = zipSync({
      'backup.json': strToU8(
        JSON.stringify({
          format: 'pieceofmine-backup',
          version: 99,
          exportedAt: now.toISOString(),
          tables: emptyTables(),
        }),
      ),
    })
    await expect(
      readBackup(new Blob([newer as BlobPart])),
    ).rejects.toThrow(/newer version/)
  })
})
