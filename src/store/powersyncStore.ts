import {
  column,
  PowerSyncDatabase,
  Schema,
  Table,
  WASQLiteVFS,
} from '@powersync/web'
import type { StudioSnapshot, StudioStore } from './store'
import {
  applyChanges,
  columnName,
  emptyTables,
  fromDbRecord,
  tableNames,
  tableSpecs,
  toDbRecord,
  type ChangeSet,
  type FieldKind,
  type StudioTables,
  type TableName,
} from './tables'

const DB_FILENAME = 'pieceofmine.db'
const OPEN_TIMEOUT_MS = 15_000

const columnType = (kind: FieldKind) =>
  kind === 'integer' || kind === 'boolean'
    ? column.integer
    : kind === 'real'
      ? column.real
      : column.text

export function buildSchema() {
  const tables: Record<string, Table> = {}
  for (const name of tableNames) {
    const spec = tableSpecs[name]
    const columns = Object.fromEntries(
      Object.entries(spec.fields).map(([field, kind]) => [
        columnName(field),
        columnType(kind),
      ]),
    )
    tables[spec.table] = new Table(columns, {
      localOnly: true,
      viewName: spec.view,
    })
  }
  return new Schema(tables)
}

const quote = (identifier: string) => `"${identifier}"`

const VFS_STORAGE_KEY = 'pieceofmine:vfs'
const knownVfs = [WASQLiteVFS.OPFSCoopSyncVFS, WASQLiteVFS.IDBBatchAtomicVFS]

// Checks for OPFS sync access handles, which OPFSCoopSyncVFS needs. Some
// embedded browsers (in-app web views) expose IndexedDB but not OPFS.
function supportsOpfsSyncAccess(): Promise<boolean> {
  if (typeof Worker === 'undefined' || !navigator.storage?.getDirectory) {
    return Promise.resolve(false)
  }
  const source = `self.onmessage = async () => {
    try {
      const root = await navigator.storage.getDirectory()
      const file = await root.getFileHandle('.pieceofmine-probe', { create: true })
      const access = await file.createSyncAccessHandle()
      access.close()
      await root.removeEntry('.pieceofmine-probe')
      postMessage(true)
    } catch {
      postMessage(false)
    }
  }`
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
  const worker = new Worker(url)
  return new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), 3_000)
    worker.onmessage = (event) => {
      clearTimeout(timer)
      resolve(event.data === true)
    }
    worker.onerror = () => {
      clearTimeout(timer)
      resolve(false)
    }
    worker.postMessage('probe')
  }).finally(() => {
    worker.terminate()
    URL.revokeObjectURL(url)
  })
}

const readSavedVfs = () => {
  try {
    const saved = localStorage.getItem(VFS_STORAGE_KEY)
    return knownVfs.find((vfs) => vfs === saved)
  } catch {
    return undefined
  }
}

const saveVfs = (vfs: WASQLiteVFS) => {
  try {
    localStorage.setItem(VFS_STORAGE_KEY, vfs)
  } catch {
    // Storage is unavailable; the probe simply runs again next launch.
  }
}

/**
 * Picks the storage engine once per device and keeps it: PowerSync does not
 * migrate data between engines, so switching later would hide saved data.
 */
async function chooseVfs() {
  return (
    readSavedVfs() ??
    ((await supportsOpfsSyncAccess())
      ? WASQLiteVFS.OPFSCoopSyncVFS
      : WASQLiteVFS.IDBBatchAtomicVFS)
  )
}

let openDatabase: PowerSyncDatabase | undefined

/** Opens the on-device database, preferring the OPFS engine PowerSync recommends for Safari. */
export async function openPowerSyncStore(options: {
  onError: (error: unknown) => void
}): Promise<StudioStore> {
  if (openDatabase) {
    await openDatabase.close().catch(() => undefined)
    openDatabase = undefined
  }
  const vfs = await chooseVfs()
  const db = new PowerSyncDatabase({
    schema: buildSchema(),
    database: {
      dbFilename: DB_FILENAME,
      vfs,
    },
  })
  openDatabase = db

  let timer: ReturnType<typeof setTimeout> | undefined
  await Promise.race([
    db.init(),
    new Promise((_, reject) => {
      timer = setTimeout(
        () => reject(new Error('Timed out opening the studio database')),
        OPEN_TIMEOUT_MS,
      )
    }),
  ]).finally(() => clearTimeout(timer))

  const load = async (): Promise<StudioTables> => {
    const tables = emptyTables() as unknown as Record<TableName, unknown[]>
    for (const name of tableNames) {
      const rows = await db.getAll<Record<string, unknown>>(
        `SELECT * FROM ${quote(tableSpecs[name].view)}`,
      )
      tables[name] = rows.map((row) => fromDbRecord(name, row))
    }
    return tables as unknown as StudioTables
  }

  const persist = (changes: ChangeSet) =>
    db.writeTransaction(async (tx) => {
      for (const name of changes.clear ?? []) {
        await tx.execute(`DELETE FROM ${quote(tableSpecs[name].view)}`)
      }
      for (const name of tableNames) {
        const view = quote(tableSpecs[name].view)
        for (const id of changes.remove?.[name] ?? []) {
          await tx.execute(`DELETE FROM ${view} WHERE id = ?`, [id])
        }
        for (const row of changes.put?.[name] ?? []) {
          const record = toDbRecord(name, row)
          const columns = Object.keys(record).filter((key) => key !== 'id')
          const values = columns.map((key) => record[key])
          const existing = await tx.getOptional(
            `SELECT id FROM ${view} WHERE id = ?`,
            [row.id],
          )
          if (existing) {
            await tx.execute(
              `UPDATE ${view} SET ${columns.map((key) => `${quote(key)} = ?`).join(', ')} WHERE id = ?`,
              [...values, row.id],
            )
          } else {
            await tx.execute(
              `INSERT INTO ${view} (id, ${columns.map(quote).join(', ')}) VALUES (?, ${columns.map(() => '?').join(', ')})`,
              [row.id, ...values],
            )
          }
        }
      }
    })

  let snapshot: StudioSnapshot = { tables: await load(), revision: 0 }
  saveVfs(vfs)
  const listeners = new Set<() => void>()
  const publish = (tables: StudioTables) => {
    snapshot = { tables, revision: snapshot.revision + 1 }
    listeners.forEach((listener) => listener())
  }

  // Writes show up immediately from memory. Reloads from disk (for example
  // after another tab writes) wait until local writes finish so they can't
  // overwrite newer in-memory state.
  let pending = 0
  let reloadWanted = false
  let queue: Promise<unknown> = Promise.resolve()
  const reload = () => load().then(publish).catch(options.onError)
  const requestReload = () => {
    if (pending > 0) {
      reloadWanted = true
    } else {
      void reload()
    }
  }
  db.onChange({ onChange: requestReload }, { throttleMs: 150 })

  return {
    persistence: 'device',
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    apply(changes) {
      publish(applyChanges(snapshot.tables, changes))
      pending += 1
      const run = queue.then(() => persist(changes))
      queue = run.catch(() => undefined)
      return run
        .catch((error: unknown) => {
          reloadWanted = true
          options.onError(error)
        })
        .finally(() => {
          pending -= 1
          if (pending === 0 && reloadWanted) {
            reloadWanted = false
            void reload()
          }
        })
    },
  }
}
