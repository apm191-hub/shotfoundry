import { GOAL } from '../../lib/field'
import type { Shot } from '../../lib/shotModel'

export type CameraView = 'wide' | 'side' | 'top' | 'behind'

export const CAMERA_VIEWS: { value: CameraView; label: string }[] = [
  { value: 'wide', label: 'Wide' },
  { value: 'side', label: 'Side' },
  { value: 'top', label: 'Top' },
  { value: 'behind', label: 'Behind' },
]

/** The replay runs at this share of real speed, so a half-second flight can be followed. */
export const REPLAY_SPEED = 0.3

/** A peak is worth labeling when the ball clearly rises, then comes back down well before the line. */
export const marksPeak = (shot: Shot) =>
  shot.bounces.length === 0 &&
  shot.apex.z > 0.35 &&
  shot.apex.y < GOAL.y - 1 &&
  shot.apex.z - shot.entry.z > 0.1
