import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { generateHistory, startOfDay } from '../lib/history'
import { generateUploadShot } from '../lib/newShot'
import { randomSeed } from '../lib/rng'
import { ShotStoreContext, type ShotStore } from './shotStore'

const STORAGE_KEY = 'shotfoundry:added-shot'

/** Enough to rebuild the added shot exactly: shots are generated from a seed. */
interface AddedShotRecord {
  seed: number
  timestamp: number
}

function isRecord(value: unknown): value is AddedShotRecord {
  if (typeof value !== 'object' || value === null) return false
  const { seed, timestamp } = value as Partial<AddedShotRecord>
  return Number.isInteger(seed) && Number.isFinite(timestamp)
}

function readRecord(): AddedShotRecord | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    return isRecord(stored) ? { seed: stored.seed, timestamp: stored.timestamp } : null
  } catch {
    // Storage is blocked or the entry is damaged: start from the logged history alone.
    return null
  }
}

function writeRecord(record: AddedShotRecord | null) {
  try {
    if (record) localStorage.setItem(STORAGE_KEY, JSON.stringify(record))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage is blocked: the change still holds until the page is closed.
  }
}

export function ShotProvider({ children }: { children: ReactNode }) {
  const [record, setRecord] = useState(readRecord)
  const [today] = useState(() => startOfDay(Date.now()))

  const addShot = useCallback(() => {
    const next = { seed: randomSeed(), timestamp: Date.now() }
    writeRecord(next)
    setRecord(next)
    return generateUploadShot(next.seed, next.timestamp)
  }, [])

  const removeAddedShot = useCallback(() => {
    writeRecord(null)
    setRecord(null)
  }, [])

  const store = useMemo<ShotStore>(() => {
    const added = record ? generateUploadShot(record.seed, record.timestamp) : null
    // The history always ends the day before the newest shot.
    const anchorDay = added ? startOfDay(added.timestamp) : today
    const history = generateHistory(anchorDay)
    const shots = added ? [...history, added] : history
    return { history, added, shots, latest: shots[shots.length - 1], anchorDay, addShot, removeAddedShot }
  }, [record, today, addShot, removeAddedShot])

  return <ShotStoreContext value={store}>{children}</ShotStoreContext>
}
