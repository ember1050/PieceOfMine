import {
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  createBackup,
  readBackup,
  type BackupContents,
} from '../backup/backup'
import { useToday } from '../hooks/useToday'
import { processPhoto, type PhotoVariant } from '../photos/photoStore'
import { assembleStudio } from './assemble'
import * as commands from './commands'
import { newId, StudioContext } from './studioContext'
import {
  getSetting,
  type ChangeSet,
  type LogEntryRow,
  type PhotoRow,
  type SettingRow,
} from './tables'

export const SETTING_LAST_BACKUP = 'lastBackupAt'

function useStudioContext() {
  const value = useContext(StudioContext)
  if (!value) throw new Error('useStudio* hooks need a StudioProvider')
  return value
}


export function useStudioTables() {
  const { store } = useStudioContext()
  return useSyncExternalStore(
    store.subscribe,
    () => store.getSnapshot().tables,
  )
}

export function useStudioView() {
  const tables = useStudioTables()
  const today = useToday()
  return useMemo(() => assembleStudio(tables, today), [tables, today])
}

export function useStudioSetting(key: string) {
  return getSetting(useStudioTables(), key)
}

export function useStudioPersistence() {
  return useStudioContext().store.persistence
}

export function useStudioActions() {
  const { store, photos } = useStudioContext()
  return useMemo(() => {
    const context = (): commands.CommandContext => ({
      now: new Date(),
      newId,
    })
    const tables = () => store.getSnapshot().tables
    const apply = (changes: ChangeSet) => store.apply(changes)

    return {
      /** Compresses a photo, stores it on the device, and returns its row. */
      async savePhoto(file: Blob): Promise<PhotoRow> {
        const processed = await processPhoto(file)
        const id = newId('photo')
        await photos.save(id, processed.full, processed.thumb)
        return {
          id,
          mime: processed.full.type || 'image/jpeg',
          width: processed.width,
          height: processed.height,
          bytes: processed.full.size,
          createdAt: new Date().toISOString(),
        }
      },
      createPieces(input: commands.CreatePiecesInput) {
        const result = commands.createPieces(tables(), context(), input)
        if (result) void apply(result.changes)
        return result
      },
      logProgress(input: commands.LogProgressInput) {
        const result = commands.logProgress(tables(), context(), input)
        if (result) void apply(result.changes)
        return result
      },
      updatePieceDetails(input: commands.PieceDetailsInput) {
        void apply(commands.updatePieceDetails(tables(), context(), input))
      },
      renameShelf(id: string, name: string) {
        void apply(commands.renameShelf(tables(), context(), id, name))
      },
      addShelf() {
        void apply(commands.addShelf(tables(), context()))
      },
      moveShelf(id: string, direction: -1 | 1) {
        void apply(commands.moveShelf(tables(), context(), id, direction))
      },
      removeShelf(id: string, destinationId: string) {
        void apply(
          commands.removeShelf(tables(), context(), id, destinationId),
        )
      },
      openTodayLog(): LogEntryRow {
        const { entry, changes } = commands.ensureTodayEntry(
          tables(),
          context(),
        )
        void apply(changes)
        return entry
      },
      updateLogEntry(
        id: string,
        updates: Parameters<typeof commands.updateLogEntry>[3],
      ) {
        void apply(commands.updateLogEntry(tables(), context(), id, updates))
      },
      addLogPhoto(logEntryId: string, photo: PhotoRow) {
        void apply(commands.addLogPhoto(tables(), context(), logEntryId, photo))
      },
      async loadSampleData() {
        await apply(commands.loadSampleData(tables(), context()))
      },
      async removeSampleData() {
        const { changes, photoIds } = commands.removeSampleData(tables())
        await apply(changes)
        await photos.remove(photoIds)
      },
      async eraseAllData() {
        await apply(commands.eraseAllData(context()))
        await photos.clear()
      },
      async setSetting(id: string, value: string) {
        const row: SettingRow = { id, value }
        await apply({ put: { settings: [row] } })
      },
      createBackup: () => createBackup(tables(), photos, new Date()),
      readBackup: (file: Blob) => readBackup(file),
      /** Replaces all data and photos with the backup's contents. */
      async restoreBackup(backup: BackupContents) {
        // Photos go in before the rows that show them, so views find them.
        for (const [id, files] of backup.photos) {
          if (files.full) await photos.save(id, files.full, files.thumb ?? files.full)
        }
        await apply(commands.replaceAllData(backup.tables))
        const kept = new Set(backup.tables.photos.map((photo) => photo.id))
        await photos.remove((await photos.ids()).filter((id) => !kept.has(id)))
      },
    }
  }, [store, photos])
}

export type StudioActions = ReturnType<typeof useStudioActions>

/** Object URL for a stored photo, revoked when no longer used. */
export function usePhotoUrl(
  id: string | undefined,
  variant: PhotoVariant = 'thumb',
) {
  const { photos } = useStudioContext()
  const [loaded, setLoaded] = useState<{ key: string; url: string }>()
  const key = id ? `${id}:${variant}` : undefined

  useEffect(() => {
    if (!id) return
    let cancelled = false
    let url: string | undefined
    photos
      .load(id, variant)
      .then((blob) => {
        if (cancelled || !blob) return
        url = URL.createObjectURL(blob)
        setLoaded({ key: `${id}:${variant}`, url })
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [id, variant, photos])

  return loaded && loaded.key === key ? loaded.url : undefined
}
