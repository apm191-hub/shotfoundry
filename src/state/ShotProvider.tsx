import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { generateHistory, startOfDay } from '../lib/history'
import { UPLOAD_SHOT_NUMBER } from '../lib/newShot'
import { isShot } from '../lib/shotRecord'
import type { Shot } from '../lib/shotModel'
import { ShotStoreContext, type ShotStore } from './shotStore'

const STORAGE_KEY = 'shotfoundry:added-shot'

function readShot(): Shot | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    // A seed from the old random shot cannot be rebuilt, so it is ignored.
    return isShot(stored) && stored.source === 'upload' ? stored : null
  } catch {
    return null
  }
}

function writeShot(shot: Shot | null) {
  try {
    if (shot) localStorage.setItem(STORAGE_KEY, JSON.stringify(shot))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage is blocked: the change still holds until the page is closed.
  }
}

export function ShotProvider({ children }: { children: ReactNode }) {
  const [added, setAdded] = useState(readShot)
  const [today] = useState(() => startOfDay(Date.now()))

  const addShot = useCallback((shot: Shot) => {
    const next = { ...shot, number: UPLOAD_SHOT_NUMBER, source: 'upload' as const }
    writeShot(next)
    setAdded(next)
    return next
  }, [])

  const removeAddedShot = useCallback(() => {
    writeShot(null)
    setAdded(null)
  }, [])

  const store = useMemo<ShotStore>(() => {
    const anchorDay = added ? startOfDay(added.timestamp) : today
    const history = generateHistory(anchorDay)
    const shots = added ? [...history, added] : history
    return { history, added, shots, latest: shots[shots.length - 1], anchorDay, addShot, removeAddedShot }
  }, [added, today, addShot, removeAddedShot])

  return <ShotStoreContext value={store}>{children}</ShotStoreContext>
}
