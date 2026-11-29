/**
 * The logged history: 100 sample shots over the three months before today.
 *
 * The table is generated from a fixed seed, so every visitor sees the same
 * shots. Only the dates move: they are counted back from an anchor day, so the
 * history always ends yesterday.
 */

import { HISTORY_ZONE_SHARE, ZONE_LIST, type ZoneId, type ZoneRow } from './field'
import { createRng, type Rng } from './rng'
import { buildShot, ROWS_FOR_TYPE, type Shot, type TrajectoryType } from './shotModel'

export const HISTORY_COUNT = 100
/** Sessions fall on days -90 to -1, counted from the anchor day. */
export const HISTORY_DAYS = 90
export const SESSION_COUNT = 29
export const MIN_SHOTS_PER_SESSION = 2
export const MAX_SHOTS_PER_SESSION = 5
export const SPEED_MEAN_MPH = 45
export const SPEED_SD_MPH = 5

export const HISTORY_SEED = 366

/** How much of a shot's speed comes from steady improvement rather than day-to-day variation. */
const TREND_STRENGTH = 1.9

const TYPES_SLOW_TO_FAST: TrajectoryType[] = ['low-skip', 'low-arch', 'high-arch']
const ROWS_LOW_TO_HIGH: ZoneRow[] = ['lower', 'middle', 'upper']

interface Slot {
  session: number
  dayOffset: number
  secondsOfDay: number
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

/** One practice day in each three-day stretch, with 2 to 5 shots per day. */
function buildSchedule(rng: Rng): Slot[] {
  const days: number[] = []
  for (let i = 0; i < SESSION_COUNT; i += 1) {
    const first = -HISTORY_DAYS + Math.floor((i * HISTORY_DAYS) / SESSION_COUNT)
    const last = -HISTORY_DAYS + Math.floor(((i + 1) * HISTORY_DAYS) / SESSION_COUNT) - 1
    if (i === 0) days.push(first)
    else if (i === SESSION_COUNT - 1) days.push(last)
    else days.push(rng.int(first, last))
  }

  const counts = days.map(() => rng.int(MIN_SHOTS_PER_SESSION, MAX_SHOTS_PER_SESSION))
  let total = sum(counts)
  while (total !== HISTORY_COUNT) {
    const i = rng.int(0, counts.length - 1)
    if (total > HISTORY_COUNT && counts[i] > MIN_SHOTS_PER_SESSION) {
      counts[i] -= 1
      total -= 1
    } else if (total < HISTORY_COUNT && counts[i] < MAX_SHOTS_PER_SESSION) {
      counts[i] += 1
      total += 1
    }
  }

  const slots: Slot[] = []
  days.forEach((dayOffset, session) => {
    // Mostly late-afternoon practice, with the odd morning session.
    let clock = rng.next() < 0.2 ? rng.range(9.5 * 3600, 11.5 * 3600) : rng.range(16 * 3600, 19.5 * 3600)
    for (let shot = 0; shot < counts[session]; shot += 1) {
      slots.push({ session, dayOffset, secondsOfDay: Math.round(clock) })
      clock += rng.range(50, 160)
    }
  })
  return slots
}

/** Normal speeds around 45 mph with a standard deviation of 5, drifting upward over the period. */
function buildSpeeds(slots: Slot[], rng: Rng): number[] {
  const sessionForm = Array.from({ length: SESSION_COUNT }, () => rng.normal())
  const raw = slots.map((slot) => {
    const progress = (slot.dayOffset + HISTORY_DAYS) / (HISTORY_DAYS - 1)
    return TREND_STRENGTH * (progress - 0.5) + 0.5 * sessionForm[slot.session] + 0.866 * rng.normal()
  })
  const mean = sum(raw) / raw.length
  const sd = Math.sqrt(sum(raw.map((value) => (value - mean) ** 2)) / (raw.length - 1))
  return raw.map((value) => SPEED_MEAN_MPH + (SPEED_SD_MPH * (value - mean)) / sd)
}

/** Slowest third skips, middle third is a low arch, fastest third is a high arch. */
function assignTypes(speeds: number[]): TrajectoryType[] {
  const order = speeds.map((_, index) => index).sort((a, b) => speeds[a] - speeds[b])
  const types = new Array<TrajectoryType>(speeds.length)
  const third = Math.floor(speeds.length / 3)
  order.forEach((index, rank) => {
    types[index] = rank < third ? 'low-skip' : rank < speeds.length - third ? 'low-arch' : 'high-arch'
  })
  return types
}

/** Whole-shot counts per zone that add to `count` and stay as close to the heatmap as possible. */
export function zoneQuotas(count: number): Record<ZoneId, number> {
  const totalShare = sum(Object.values(HISTORY_ZONE_SHARE))
  const exact = ZONE_LIST.map((zone) => ({ id: zone.id, value: (HISTORY_ZONE_SHARE[zone.id] / totalShare) * count }))
  const quotas = Object.fromEntries(exact.map((entry) => [entry.id, Math.floor(entry.value)])) as Record<ZoneId, number>
  const short = count - sum(Object.values(quotas))
  exact
    .slice()
    .sort((a, b) => (b.value % 1) - (a.value % 1))
    .slice(0, short)
    .forEach((entry) => {
      quotas[entry.id] += 1
    })
  return quotas
}

/**
 * Hands out zones so the totals match the heatmap and each trajectory finishes
 * at a height it can reach: skips stay low, high arches finish highest.
 */
function assignZones(types: TrajectoryType[], rng: Rng): ZoneId[] {
  const quotas = zoneQuotas(types.length)
  const pools = Object.fromEntries(
    ROWS_LOW_TO_HIGH.map((row) => [
      row,
      rng.shuffle(ZONE_LIST.filter((zone) => zone.row === row).flatMap((zone) => Array<ZoneId>(quotas[zone.id]).fill(zone.id))),
    ]),
  ) as Record<ZoneRow, ZoneId[]>

  const zones = new Array<ZoneId>(types.length)
  for (const type of TYPES_SLOW_TO_FAST) {
    const shots = rng.shuffle(types.map((value, index) => (value === type ? index : -1)).filter((index) => index >= 0))
    for (const index of shots) {
      const row = ROWS_FOR_TYPE[type].find((candidate) => pools[candidate].length > 0)
      if (!row) throw new Error(`No zone left for a ${type} shot.`)
      zones[index] = pools[row].pop() as ZoneId
    }
  }
  return zones
}

interface TemplateShot {
  shot: Shot
  dayOffset: number
  secondsOfDay: number
}

function buildTemplate(seed: number): TemplateShot[] {
  const rng = createRng(seed)
  const slots = buildSchedule(rng)
  const speeds = buildSpeeds(slots, rng)
  const types = assignTypes(speeds)
  const zones = assignZones(types, rng)

  return slots.map((slot, index) => ({
    dayOffset: slot.dayOffset,
    secondsOfDay: slot.secondsOfDay,
    shot: buildShot(
      {
        id: `shot-${index + 1}`,
        number: index + 1,
        timestamp: 0,
        source: 'history',
        type: types[index],
        zone: zones[index],
        speedMph: speeds[index],
      },
      createRng(seed + 7919 * (index + 1)),
    ),
  }))
}

let cached: { seed: number; template: TemplateShot[] } | null = null

/** Midnight at the start of a day, local time. */
export function startOfDay(time: number | Date): Date {
  const date = new Date(time)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

/** The 100 logged shots, oldest first, dated back from the anchor day. */
export function generateHistory(anchorDay: Date, seed: number = HISTORY_SEED): Shot[] {
  if (cached?.seed !== seed) cached = { seed, template: buildTemplate(seed) }
  const anchor = startOfDay(anchorDay)
  return cached.template.map(({ shot, dayOffset, secondsOfDay }) => ({
    ...shot,
    timestamp: new Date(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate() + dayOffset,
      0,
      0,
      secondsOfDay,
    ).getTime(),
  }))
}

/** Whole days from the anchor day to a timestamp. Yesterday is -1. */
export function dayOffsetOf(timestamp: number, anchorDay: Date): number {
  return Math.round((startOfDay(timestamp).getTime() - startOfDay(anchorDay).getTime()) / 86_400_000)
}

/** Midnight at the start of the day `offset` days from the anchor day. */
export function dayAt(anchorDay: Date, offset: number): Date {
  const anchor = startOfDay(anchorDay)
  return new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + offset)
}
