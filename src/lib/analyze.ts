/** Sends the two videos and the cone clicks to the local analyzer. */

import type { Shot } from './shotModel'
import { isShot } from './shotRecord'

export type Pixel = [number, number]

/** Click order on each first frame, looking along the shot. */
export const CONE_ORDER = ['Near left', 'Mid left', 'Far left', 'Far right', 'Mid right', 'Near right'] as const

export interface ConeClicks {
  left: Pixel[]
  right: Pixel[]
}

const OFFLINE = 'Start the analyzer with python api/server.py, then try again.'

export async function analyzeShot(left: File, right: File, clicks: ConeClicks, signal?: AbortSignal): Promise<Shot> {
  const body = new FormData()
  body.append('left', left)
  body.append('right', right)
  body.append('clicks', JSON.stringify(clicks))

  let response: Response
  try {
    response = await fetch('/api/analyze', { method: 'POST', body, signal })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new Error(OFFLINE)
  }

  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const detail =
      typeof payload === 'object' && payload !== null && 'detail' in payload && typeof payload.detail === 'string'
        ? payload.detail
        : ''
    throw new Error(detail || OFFLINE)
  }
  if (typeof payload !== 'object' || payload === null || !('shot' in payload) || !isShot(payload.shot)) {
    throw new Error('The analyzer returned a shot the dashboard could not read.')
  }
  return payload.shot
}
