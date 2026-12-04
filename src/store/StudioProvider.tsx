import { useMemo, type ReactNode } from 'react'
import { StudioContext, type StudioContextValue } from './studioContext'

export function StudioProvider({
  store,
  photos,
  children,
}: StudioContextValue & { children: ReactNode }) {
  const value = useMemo(() => ({ store, photos }), [store, photos])
  return (
    <StudioContext.Provider value={value}>{children}</StudioContext.Provider>
  )
}
