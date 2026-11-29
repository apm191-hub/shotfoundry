/** Axis and series helpers shared by the charts. */

import { dayAt, HISTORY_DAYS } from './history'
import { METRICS, type MetricKey } from './metrics'
import type { Shot } from './shotModel'
import { mean, type Bucket } from './stats'

/** Evenly spaced round numbers that cover a range. */
export function niceTicks(low: number, high: number, intervals = 4): number[] {
  const rough = (high - low || 1) / intervals
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((multiple) => multiple * power).find((candidate) => candidate >= rough) as number
  const first = Math.floor(low / step) * step
  // At least one step, so a flat range still gets an axis with some height.
  const count = Math.max(1, Math.ceil((high - first) / step - 1e-9))
  return Array.from({ length: count + 1 }, (_, index) => Number((first + index * step).toFixed(6)))
}

/** Value-axis ticks that cover every shot's reading of a metric. */
export function metricTicks(metric: MetricKey, shots: Shot[]): number[] {
  const values = shots.map(METRICS[metric].value)
  return niceTicks(Math.min(...values), Math.max(...values))
}

export interface TimeAxis {
  domain: [number, number]
  ticks: number[]
}

/** The time axis of the three-month charts: from the first logged day to the end of the anchor day. */
export function timeAxis(anchorDay: Date): TimeAxis {
  return {
    domain: [dayAt(anchorDay, -HISTORY_DAYS).getTime(), dayAt(anchorDay, 1).getTime()],
    // The first day of each 30-day period, and the anchor day.
    ticks: [-HISTORY_DAYS, -60, -30, 0].map((offset) => dayAt(anchorDay, offset).getTime()),
  }
}

/** One metric over one day, week, or 30-day period. */
export interface PeriodStat {
  key: string
  /** First and last day of the period, at midnight. */
  start: number
  end: number
  /** Where the period sits on the time axis. */
  time: number
  count: number
  average: number
  low: number
  high: number
}

export function periodStats(metric: MetricKey, buckets: Bucket[]): PeriodStat[] {
  return buckets.map((bucket) => {
    const values = bucket.shots.map(METRICS[metric].value)
    return {
      key: bucket.key,
      start: bucket.start,
      end: bucket.end,
      time: bucket.center,
      count: values.length,
      average: mean(values),
      low: Math.min(...values),
      high: Math.max(...values),
    }
  })
}
