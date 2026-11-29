/** Number helpers and time buckets for the charts and the coach. */

import { dayAt, dayOffsetOf, HISTORY_DAYS } from './history'
import type { Shot } from './shotModel'

export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

export const mean = (values: number[]) => (values.length ? sum(values) / values.length : Number.NaN)

/** Sample standard deviation. */
export function stdev(values: number[]): number {
  if (values.length < 2) return 0
  const center = mean(values)
  return Math.sqrt(sum(values.map((value) => (value - center) ** 2)) / (values.length - 1))
}

export interface LinearFit {
  slope: number
  intercept: number
  /** Correlation between x and y, from -1 to 1. */
  r: number
}

export function linearFit(xs: number[], ys: number[]): LinearFit {
  const xMean = mean(xs)
  const yMean = mean(ys)
  let sxy = 0
  let sxx = 0
  let syy = 0
  for (let i = 0; i < xs.length; i += 1) {
    sxy += (xs[i] - xMean) * (ys[i] - yMean)
    sxx += (xs[i] - xMean) ** 2
    syy += (ys[i] - yMean) ** 2
  }
  const slope = sxx ? sxy / sxx : 0
  return { slope, intercept: yMean - slope * xMean, r: sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0 }
}

/** Share of `values` that `value` beats, 0 to 100. Ties count as half. */
export function percentileRank(value: number, values: number[]): number {
  if (!values.length) return 50
  let below = 0
  let equal = 0
  for (const other of values) {
    if (other < value) below += 1
    else if (other === value) equal += 1
  }
  return (100 * (below + equal / 2)) / values.length
}

export type Granularity = 'daily' | 'weekly' | 'monthly'

export const GRANULARITIES: Granularity[] = ['daily', 'weekly', 'monthly']

export interface Bucket {
  key: string
  /** First instant covered. */
  start: number
  /** Last day covered, at midnight. */
  end: number
  /** Where the bucket sits on a time axis. */
  center: number
  shots: Shot[]
}

export const WEEK_COUNT = Math.ceil((HISTORY_DAYS + 1) / 7)
export const MONTH_COUNT = 3

/**
 * Which bucket a day belongs to, counting back from the anchor day. 0 is the most recent.
 * The 30-day periods cover 1 to 30 days back, 31 to 60, and 61 to 90. The anchor day
 * itself joins the most recent one.
 */
function bucketIndex(offset: number, granularity: Granularity): number {
  if (granularity === 'daily') return -offset
  if (granularity === 'weekly') return Math.floor(-offset / 7)
  return Math.min(MONTH_COUNT - 1, Math.floor(Math.max(0, -offset - 1) / 30))
}

/** First and last day offsets of a bucket. */
function bucketSpan(index: number, granularity: Granularity): [number, number] {
  if (granularity === 'daily') return [-index, -index]
  if (granularity === 'weekly') return [-7 * index - 6, -7 * index]
  const first = index === MONTH_COUNT - 1 ? -HISTORY_DAYS : -30 * (index + 1)
  return [first, index === 0 ? 0 : -30 * index - 1]
}

/**
 * Groups shots into days, weeks, or months that end on the anchor day, oldest
 * first. Buckets without shots are left out.
 */
export function bucketShots(shots: Shot[], anchorDay: Date, granularity: Granularity): Bucket[] {
  const groups = new Map<number, Shot[]>()
  for (const shot of shots) {
    const offset = Math.min(0, dayOffsetOf(shot.timestamp, anchorDay))
    const index = bucketIndex(offset, granularity)
    const group = groups.get(index)
    if (group) group.push(shot)
    else groups.set(index, [shot])
  }
  return [...groups.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([index, group]) => {
      const [first, last] = bucketSpan(index, granularity)
      const start = dayAt(anchorDay, first).getTime()
      const end = dayAt(anchorDay, last).getTime()
      return {
        key: `${granularity}-${index}`,
        start,
        end,
        center: granularity === 'daily' ? start + 43_200_000 : (start + end + 86_400_000) / 2,
        shots: group,
      }
    })
}
