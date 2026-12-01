import { createContext, useContext } from 'react'
import type { Shot } from '../lib/shotModel'

export interface ShotStore {
  /** The 100 logged shots, oldest first. */
  history: Shot[]
  /** The shot added from videos, if there is one. It is always shot 101. */
  added: Shot | null
  /** Every shot, oldest first. */
  shots: Shot[]
  latest: Shot
  /** The day the charts end on: the added shot's day, or today. */
  anchorDay: Date
  /** Replaces the added shot with a newly analyzed one and returns it. */
  addShot: (shot: Shot) => Shot
  removeAddedShot: () => void
}

export const ShotStoreContext = createContext<ShotStore | null>(null)

export function useShots(): ShotStore {
  const store = useContext(ShotStoreContext)
  if (!store) throw new Error('useShots needs a <ShotProvider> above it.')
  return store
}
