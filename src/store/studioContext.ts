import { createContext } from 'react'
import type { PhotoStore } from '../photos/photoStore'
import type { StudioStore } from './store'

export interface StudioContextValue {
  store: StudioStore
  photos: PhotoStore
}

export const StudioContext = createContext<StudioContextValue | null>(null)

export const newId = (prefix: string) =>
  `${prefix}-${
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  }`
