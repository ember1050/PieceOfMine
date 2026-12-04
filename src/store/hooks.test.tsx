import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { createMemoryPhotoStore } from '../photos/photoStore'
import { useStudioActions } from './hooks'
import { initialSeed } from './seed'
import { createMemoryStore } from './store'
import { StudioProvider } from './StudioProvider'
import { applyChanges, emptyTables } from './tables'

const now = new Date('2026-12-04T10:00:00')
const jpeg = (byte: number) =>
  new Blob([new Uint8Array([byte])], { type: 'image/jpeg' })

describe('restoreBackup', () => {
  it('stores photos before restored rows appear and drops photos not in the backup', async () => {
    const store = createMemoryStore(
      applyChanges(emptyTables(), initialSeed(now, false)),
    )
    const photos = createMemoryPhotoStore()
    await photos.save('photo-old', jpeg(1), jpeg(1))
    const { result } = renderHook(() => useStudioActions(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <StudioProvider store={store} photos={photos}>
          {children}
        </StudioProvider>
      ),
    })
    let photoWhenRowsAppeared: Blob | undefined
    store.subscribe(() => {
      void photos.load('photo-new', 'full').then((blob) => {
        photoWhenRowsAppeared = blob
      })
    })

    await result.current.restoreBackup({
      exportedAt: now.toISOString(),
      tables: applyChanges(emptyTables(), {
        put: {
          photos: [
            {
              id: 'photo-new',
              mime: 'image/jpeg',
              width: 1,
              height: 1,
              bytes: 1,
              createdAt: now.toISOString(),
            },
          ],
        },
      }),
      photos: new Map([['photo-new', { full: jpeg(2), thumb: jpeg(3) }]]),
    })

    expect(photoWhenRowsAppeared).toBeDefined()
    expect(await photos.ids()).toEqual(['photo-new'])
    expect(store.getSnapshot().tables.photos.map((photo) => photo.id)).toEqual(
      ['photo-new'],
    )
  })
})
