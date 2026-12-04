import { applyChanges, type ChangeSet, type StudioTables } from './tables'

export type Persistence = 'device' | 'memory'

export interface StudioSnapshot {
  tables: StudioTables
  revision: number
}

export interface StudioStore {
  readonly persistence: Persistence
  getSnapshot(): StudioSnapshot
  subscribe(listener: () => void): () => void
  /** Updates the snapshot immediately, then persists the changes. */
  apply(changes: ChangeSet): Promise<void>
}

export function createMemoryStore(initial: StudioTables): StudioStore {
  let snapshot: StudioSnapshot = { tables: initial, revision: 0 }
  const listeners = new Set<() => void>()
  return {
    persistence: 'memory',
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    async apply(changes) {
      snapshot = {
        tables: applyChanges(snapshot.tables, changes),
        revision: snapshot.revision + 1,
      }
      listeners.forEach((listener) => listener())
    },
  }
}
