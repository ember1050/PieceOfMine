import { clear, createStore, delMany, get, keys, setMany } from 'idb-keyval'

export type PhotoVariant = 'full' | 'thumb'

export interface PhotoStore {
  save(id: string, full: Blob, thumb: Blob): Promise<void>
  load(id: string, variant: PhotoVariant): Promise<Blob | undefined>
  remove(ids: string[]): Promise<void>
  clear(): Promise<void>
  /** IDs of every stored photo. */
  ids(): Promise<string[]>
}

const key = (id: string, variant: PhotoVariant) => `${id}:${variant}`
const idsOf = (storedKeys: Iterable<unknown>) => [
  ...new Set(
    [...storedKeys].map((stored) =>
      String(stored).slice(0, String(stored).lastIndexOf(':')),
    ),
  ),
]

interface StoredBlob {
  type: string
  data: ArrayBuffer
}

// Blobs are stored as ArrayBuffers: older Safari versions fail to store Blobs
// in IndexedDB in some situations, but always accept ArrayBuffers.
const toStored = async (blob: Blob): Promise<StoredBlob> => ({
  type: blob.type,
  data: await blob.arrayBuffer(),
})

export function createIdbPhotoStore(): PhotoStore {
  const store = createStore('pieceofmine-photos', 'photos')
  return {
    async save(id, full, thumb) {
      await setMany(
        [
          [key(id, 'full'), await toStored(full)],
          [key(id, 'thumb'), await toStored(thumb)],
        ],
        store,
      )
    },
    async load(id, variant) {
      const stored = await get<StoredBlob>(key(id, variant), store)
      return stored ? new Blob([stored.data], { type: stored.type }) : undefined
    },
    remove: (ids) =>
      delMany(
        ids.flatMap((id) => [key(id, 'full'), key(id, 'thumb')]),
        store,
      ),
    clear: () => clear(store),
    ids: async () => idsOf(await keys(store)),
  }
}

export function createMemoryPhotoStore(): PhotoStore {
  const blobs = new Map<string, Blob>()
  return {
    async save(id, full, thumb) {
      blobs.set(key(id, 'full'), full)
      blobs.set(key(id, 'thumb'), thumb)
    },
    async load(id, variant) {
      return blobs.get(key(id, variant))
    },
    async remove(ids) {
      for (const id of ids) {
        blobs.delete(key(id, 'full'))
        blobs.delete(key(id, 'thumb'))
      }
    },
    async clear() {
      blobs.clear()
    },
    async ids() {
      return idsOf(blobs.keys())
    },
  }
}

export interface ProcessedPhoto {
  full: Blob
  thumb: Blob
  width: number
  height: number
}

const FULL_MAX_SIDE = 1600
const THUMB_MAX_SIDE = 480

/** Downscales a camera photo to a stored JPEG and a shelf thumbnail. */
export async function processPhoto(file: Blob): Promise<ProcessedPhoto> {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  })
  try {
    const full = await encode(bitmap, FULL_MAX_SIDE, 0.85)
    const thumb = await encode(bitmap, THUMB_MAX_SIDE, 0.8)
    return {
      full: full.blob,
      thumb: thumb.blob,
      width: full.width,
      height: full.height,
    }
  } finally {
    bitmap.close()
  }
}

function encode(
  bitmap: ImageBitmap,
  maxSide: number,
  quality: number,
): Promise<{ blob: Blob; width: number; height: number }> {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return Promise.reject(new Error('Canvas is unavailable'))
  context.drawImage(bitmap, 0, 0, width, height)
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve({ blob, width, height })
          : reject(new Error('Could not encode the photo')),
      'image/jpeg',
      quality,
    ),
  )
}
