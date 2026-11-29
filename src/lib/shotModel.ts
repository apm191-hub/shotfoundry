/**
 * Turns a shot's speed, trajectory type, and target zone into everything the
 * interface shows: launch angle, acceleration, force, and the 3D path.
 *
 * The path uses the same form the tracker's smoother fits: straight along the
 * ground, quadratic in height. Units are SI unless a name says otherwise.
 */

import { BALL, GOAL, START_RADIUS, ZONES, type ZoneId, type ZoneRow } from './field'
import type { Rng } from './rng'

export type TrajectoryType = 'low-skip' | 'low-arch' | 'high-arch'

export const TRAJECTORY_LABEL: Record<TrajectoryType, string> = {
  'low-skip': 'Low skipping',
  'low-arch': 'Low arch',
  'high-arch': 'High arch',
}

/** Launch angles each trajectory type can take, in degrees. */
export const ANGLE_WINDOW: Record<TrajectoryType, readonly [number, number]> = {
  'low-skip': [2.5, 7.5],
  'low-arch': [8, 16],
  'high-arch': [17, 27],
}

export const MPH_TO_MS = 0.44704
export const G = 9.80665

export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface PathPoint extends Vec3 {
  /** Seconds since the ball left the foot. */
  t: number
  /** Ball speed at this point, m/s. */
  speed: number
}

export interface Shot {
  id: string
  /** 1 to 100 for the logged history, 101 for the shot added from videos. */
  number: number
  /** Milliseconds since the epoch, local clock. */
  timestamp: number
  source: 'history' | 'upload'
  type: TrajectoryType
  zone: ZoneId
  /** Peak ball speed, reached as it leaves the foot. */
  speedMph: number
  speedMs: number
  /** Peak acceleration of the ball during foot contact, m/s². */
  accelMs2: number
  /** Peak force on the ball during foot contact, newtons. */
  forceN: number
  launchAngleDeg: number
  /** Foot contact time behind the acceleration figure, milliseconds. */
  contactMs: number
  start: Vec3
  /** Ball center as it crosses the goal line. */
  entry: Vec3
  /** Highest point of the flight. */
  apex: Vec3
  /** Ground distance from the launch point to the goal line. */
  distanceM: number
  flightTimeS: number
  /** Ground contacts before the goal line. Empty unless the shot skips. */
  bounces: Vec3[]
  path: PathPoint[]
}

export interface ShotInput {
  id: string
  number: number
  timestamp: number
  source: 'history' | 'upload'
  type: TrajectoryType
  zone: ZoneId
  speedMph: number
}

const PATH_STEP = 0.05

interface ArcRule {
  /** Launch angle at `atMph`, for a mid-height target. */
  base: number
  atMph: number
  /** Degrees added per extra mph. */
  perMph: number
  /** Degrees between the lowest and highest target in the type's rows. */
  heightSpan: number
  noise: number
  /** How far past the goal line the peak of the arc may sit, as a share of the distance. */
  maxApexShare: number
  /** Target heights this type can reach on the goal plane. */
  zLow: number
  zHigh: number
}

const ZONE_EDGE = 0.1
const LOWEST_ENTRY = BALL.radius + 0.05
const HIGHEST_ENTRY = GOAL.height - BALL.radius - 0.08
const ROW_HEIGHT = GOAL.height / 3

const ARC_RULES: Record<'low-arch' | 'high-arch', ArcRule> = {
  'low-arch': {
    base: 12,
    atMph: 45,
    perMph: 0.27,
    heightSpan: 2.6,
    noise: 0.5,
    maxApexShare: 1.3,
    zLow: LOWEST_ENTRY,
    zHigh: 2 * ROW_HEIGHT - ZONE_EDGE,
  },
  'high-arch': {
    base: 21.5,
    atMph: 51,
    perMph: 0.42,
    heightSpan: 3.4,
    noise: 0.6,
    maxApexShare: 1.08,
    zLow: ROW_HEIGHT + ZONE_EDGE,
    zHigh: HIGHEST_ENTRY,
  },
}

/** Rows each trajectory type can finish in, lowest first. */
export const ROWS_FOR_TYPE: Record<TrajectoryType, readonly ZoneRow[]> = {
  'low-skip': ['lower'],
  'low-arch': ['lower', 'middle'],
  'high-arch': ['middle', 'upper'],
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const toRadians = (degrees: number) => (degrees * Math.PI) / 180
const toDegrees = (radians: number) => (radians * 180) / Math.PI

function sampleStart(rng: Rng): Vec3 {
  // Inside the pitch, within one meter of the midpoint of the back line.
  const radius = (START_RADIUS - 0.05) * Math.sqrt(rng.next())
  const bearing = Math.PI * rng.next()
  return { x: radius * Math.cos(bearing), y: radius * Math.sin(bearing), z: BALL.radius }
}

function sampleTarget(zoneId: ZoneId, rng: Rng): { x: number; z: number } {
  const zone = ZONES[zoneId]
  const postGap = BALL.radius + 0.14
  const xMin = zone.xMin + (zone.col === 'left' ? postGap : ZONE_EDGE + 0.04)
  const xMax = zone.xMax - (zone.col === 'right' ? postGap : ZONE_EDGE + 0.04)
  const zMin = zone.row === 'lower' ? LOWEST_ENTRY : zone.zMin + ZONE_EDGE
  const zMax = zone.row === 'upper' ? HIGHEST_ENTRY : zone.zMax - ZONE_EDGE
  return { x: rng.range(xMin, xMax), z: rng.range(zMin, zMax) }
}

interface Flight {
  launchAngleDeg: number
  path: PathPoint[]
  apex: Vec3
  bounces: Vec3[]
  distanceM: number
}

/** A single arc from the launch point to the target on the goal plane. */
function buildArc(
  type: 'low-arch' | 'high-arch',
  speedMs: number,
  speedMph: number,
  start: Vec3,
  target: { x: number; z: number },
  rng: Rng,
): Flight {
  const rule = ARC_RULES[type]
  const dx = target.x - start.x
  const dy = GOAL.y - start.y
  const distance = Math.hypot(dx, dy)
  const rise = target.z - start.z

  // Launch angle follows speed and how high the shot is aimed.
  const aim = clamp((target.z - rule.zLow) / (rule.zHigh - rule.zLow), 0, 1)
  const [minAngle, maxAngle] = ANGLE_WINDOW[type]
  const ruled = clamp(
    rule.base + rule.perMph * (speedMph - rule.atMph) + rule.heightSpan * (aim - 0.5) + rng.normal(0, rule.noise),
    minAngle,
    maxAngle,
  )
  // The path must bend downward, with its peak no further than a little past the goal line.
  const share = rule.maxApexShare
  const slope = Math.max(Math.tan(toRadians(ruled)), (rise / distance) * ((2 * share) / (2 * share - 1)))
  const bend = (slope * distance - rise) / (distance * distance)
  const launchAngle = Math.atan(slope)

  // A little sideways curl, so the path is not a ruler line from above.
  const curl = clamp(rng.normal(0, 0.12), -0.3, 0.3)
  const ux = dx / distance
  const uy = dy / distance
  const groundSpeed = speedMs * Math.cos(launchAngle)

  const steps = Math.ceil(distance / PATH_STEP)
  const path: PathPoint[] = []
  for (let i = 0; i <= steps; i += 1) {
    const s = (distance * i) / steps
    const along = s / distance
    const sideways = curl * 4 * along * (1 - along)
    const climb = groundSpeed * (slope - 2 * bend * s)
    path.push({
      t: s / groundSpeed,
      x: start.x + ux * s + uy * sideways,
      y: start.y + uy * s - ux * sideways,
      z: start.z + slope * s - bend * s * s,
      speed: Math.hypot(groundSpeed, climb),
    })
  }

  const peakAt = slope / (2 * bend)
  const apex = peakAt < distance ? path[Math.round((peakAt / distance) * steps)] : path[path.length - 1]

  return {
    launchAngleDeg: toDegrees(launchAngle),
    path,
    apex: { x: apex.x, y: apex.y, z: peakAt < distance ? start.z + (slope * slope) / (4 * bend) : apex.z },
    bounces: [],
    distanceM: distance,
  }
}

/** A low drive that lands short and skips along the turf to the goal line. */
function buildSkip(speedMs: number, speedMph: number, start: Vec3, targetX: number, rng: Rng): Flight {
  const dx = targetX - start.x
  const dy = GOAL.y - start.y
  const distance = Math.hypot(dx, dy)
  const ux = dx / distance
  const uy = dy / distance

  const [minAngle, maxAngle] = ANGLE_WINDOW['low-skip']
  const launchAngleDeg = clamp(4.6 + 0.26 * (speedMph - 39) + rng.normal(0, 0.45), minAngle, maxAngle)
  const launchAngle = toRadians(launchAngleDeg)

  const restitution = 0.58
  const grip = 0.86
  const rollDrag = 0.9
  const smallestHop = 0.25

  let groundSpeed = speedMs * Math.cos(launchAngle)
  let climb = speedMs * Math.sin(launchAngle)
  let travelled = 0
  let clock = 0

  const at = (s: number, z: number): Vec3 => ({ x: start.x + ux * s, y: start.y + uy * s, z })
  const path: PathPoint[] = [{ ...at(0, start.z), t: 0, speed: speedMs }]
  const bounces: Vec3[] = []
  let apex: Vec3 = at(0, start.z)

  while (travelled < distance - 1e-9) {
    const remaining = distance - travelled
    if (climb >= smallestHop) {
      const hopTime = (2 * climb) / G
      const hopLength = groundSpeed * hopTime
      const reach = Math.min(hopLength, remaining)
      const steps = Math.max(2, Math.ceil(reach / PATH_STEP))
      for (let i = 1; i <= steps; i += 1) {
        const s = (reach * i) / steps
        const t = s / groundSpeed
        const z = Math.max(start.z, start.z + climb * t - 0.5 * G * t * t)
        const point = at(travelled + s, z)
        path.push({ ...point, t: clock + t, speed: Math.hypot(groundSpeed, climb - G * t) })
        if (z > apex.z) apex = point
      }
      if (hopLength >= remaining) break
      travelled += hopLength
      clock += hopTime
      bounces.push(at(travelled, 0))
      climb *= restitution
      groundSpeed *= grip
    } else {
      // Too little bounce left: the ball rolls the rest of the way.
      const drag = Math.min(rollDrag, (0.8 * groundSpeed * groundSpeed) / (2 * remaining))
      const rollTime = (groundSpeed - Math.sqrt(groundSpeed * groundSpeed - 2 * drag * remaining)) / drag
      const steps = Math.max(2, Math.ceil(remaining / PATH_STEP))
      for (let i = 1; i <= steps; i += 1) {
        const t = (rollTime * i) / steps
        const s = groundSpeed * t - 0.5 * drag * t * t
        path.push({ ...at(travelled + s, start.z), t: clock + t, speed: groundSpeed - drag * t })
      }
      break
    }
  }

  const last = path[path.length - 1]
  last.x = targetX
  last.y = GOAL.y

  return { launchAngleDeg, path, apex, bounces, distanceM: distance }
}

export function buildShot(input: ShotInput, rng: Rng): Shot {
  const zone = ZONES[input.zone]
  if (!ROWS_FOR_TYPE[input.type].includes(zone.row)) {
    throw new Error(`A ${input.type} shot cannot finish in the ${zone.row} row.`)
  }

  const speedMs = input.speedMph * MPH_TO_MS
  const start = sampleStart(rng)
  const target = sampleTarget(input.zone, rng)
  const flight =
    input.type === 'low-skip'
      ? buildSkip(speedMs, input.speedMph, start, target.x, rng)
      : buildArc(input.type, speedMs, input.speedMph, start, target, rng)

  // Foot contact lasts about a hundredth of a second, a little less on harder
  // strikes. With a half-sine force pulse, the peak is pi/2 times the average.
  const contactMs = clamp(9.6 - 0.05 * (input.speedMph - 45) + rng.normal(0, 0.3), 8, 11.2)
  const accelMs2 = ((Math.PI / 2) * speedMs) / (contactMs / 1000)
  const forceN = BALL.massKg * accelMs2

  const last = flight.path[flight.path.length - 1]

  return {
    ...input,
    speedMs,
    accelMs2,
    forceN,
    launchAngleDeg: flight.launchAngleDeg,
    contactMs,
    start,
    entry: { x: last.x, y: last.y, z: last.z },
    apex: flight.apex,
    distanceM: flight.distanceM,
    flightTimeS: last.t,
    bounces: flight.bounces,
    path: flight.path,
  }
}

/** Index of the last path point reached by a time since launch. */
export function indexAt(path: PathPoint[], time: number): number {
  if (time <= 0) return 0
  if (time >= path[path.length - 1].t) return path.length - 1
  let low = 0
  let high = path.length - 1
  while (high - low > 1) {
    const mid = (low + high) >> 1
    if (path[mid].t <= time) low = mid
    else high = mid
  }
  return low
}

/** Ball position and speed at a time since launch, by interpolating the path. */
export function stateAt(path: PathPoint[], time: number): PathPoint {
  const low = indexAt(path, time)
  const a = path[low]
  if (time <= 0 || low === path.length - 1) return a
  const b = path[low + 1]
  const mix = (time - a.t) / (b.t - a.t || 1)
  const blend = (from: number, to: number) => from + (to - from) * mix
  return { x: blend(a.x, b.x), y: blend(a.y, b.y), z: blend(a.z, b.z), t: time, speed: blend(a.speed, b.speed) }
}
