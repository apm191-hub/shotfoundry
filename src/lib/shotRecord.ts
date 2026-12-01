/** Recognises a shot record stored locally or returned by the analyzer. */

import { ZONES } from './field'
import type { PathPoint, Shot, TrajectoryType, Vec3 } from './shotModel'

const TYPES = new Set<TrajectoryType>(['low-skip', 'low-arch', 'high-arch'])

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isVec3(value: unknown): value is Vec3 {
  if (typeof value !== 'object' || value === null) return false
  const point = value as Partial<Vec3>
  return isFiniteNumber(point.x) && isFiniteNumber(point.y) && isFiniteNumber(point.z)
}

function isPathPoint(value: unknown): value is PathPoint {
  if (!isVec3(value)) return false
  const point = value as Partial<PathPoint>
  return isFiniteNumber(point.t) && isFiniteNumber(point.speed)
}

export function isShot(value: unknown): value is Shot {
  if (typeof value !== 'object' || value === null) return false
  const shot = value as Partial<Shot>
  return (
    typeof shot.id === 'string' &&
    isFiniteNumber(shot.number) &&
    isFiniteNumber(shot.timestamp) &&
    (shot.source === 'history' || shot.source === 'upload') &&
    typeof shot.type === 'string' &&
    TYPES.has(shot.type) &&
    typeof shot.zone === 'string' &&
    shot.zone in ZONES &&
    isFiniteNumber(shot.speedMph) &&
    isFiniteNumber(shot.speedMs) &&
    isFiniteNumber(shot.accelMs2) &&
    isFiniteNumber(shot.forceN) &&
    isFiniteNumber(shot.launchAngleDeg) &&
    isFiniteNumber(shot.contactMs) &&
    isVec3(shot.start) &&
    isVec3(shot.entry) &&
    isVec3(shot.apex) &&
    isFiniteNumber(shot.distanceM) &&
    isFiniteNumber(shot.flightTimeS) &&
    Array.isArray(shot.bounces) &&
    shot.bounces.every(isVec3) &&
    Array.isArray(shot.path) &&
    shot.path.length > 0 &&
    shot.path.every(isPathPoint)
  )
}
