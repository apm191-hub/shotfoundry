import { describe, expect, test } from 'vitest'
import { metricTicks, niceTicks, periodStats, timeAxis } from './chart'
import { generateHistory, startOfDay } from './history'
import {
  bucketInsight,
  metricNote,
  metricTrend,
  performanceSummary,
  placementNote,
  placementSummary,
  recommendations,
  shotContext,
  shotHeadline,
  trajectoryMix,
  trajectoryMixNote,
  trajectoryNote,
} from './insights'
import { METRIC_KEYS, METRICS } from './metrics'
import { generateUploadShot } from './newShot'
import type { Shot } from './shotModel'
import { bucketShots, GRANULARITIES, type Bucket } from './stats'

const anchor = new Date(2026, 10, 29)
const history = generateHistory(anchor)
const uploads = Array.from({ length: 60 }, (_, seed) => generateUploadShot(seed + 1, anchor.getTime() + 52_000_000))

/** Every sentence the coach writes about one shot. */
function everySentence(shot: Shot, all: Shot[]): string[] {
  const ctx = shotContext(shot, all)
  const headline = shotHeadline(ctx)
  return [
    headline.title,
    headline.body,
    ...METRIC_KEYS.map((key) => metricNote(key, ctx)),
    trajectoryNote(shot),
    placementNote(ctx),
    ...recommendations(ctx).flatMap((advice) => [advice.title, advice.body]),
  ]
}

const BROKEN = /NaN|undefined|Infinity|null|\s{2,}|\.\.|−0(\.0+)?\b|\s[.,]/

describe('coach', () => {
  test('writes clean sentences for every logged shot', () => {
    for (const shot of history) {
      for (const sentence of everySentence(shot, history)) {
        expect(sentence, `shot ${shot.number}`).not.toMatch(BROKEN)
        expect(sentence.length).toBeGreaterThan(10)
      }
    }
  })

  test('writes clean sentences for an added shot', () => {
    for (const shot of uploads) {
      for (const sentence of everySentence(shot, [...history, shot])) expect(sentence).not.toMatch(BROKEN)
    }
  })

  test('headline agrees with the comparison to recent form', () => {
    for (const shot of uploads) {
      const ctx = shotContext(shot, [...history, shot])
      const recent = ctx.baseline.shots.reduce((total, other) => total + other.speedMph, 0) / ctx.baseline.shots.length
      const { title } = shotHeadline(ctx)
      if (shot.speedMph - recent <= -2.5) expect(title, `upload ${shot.id}`).not.toMatch(/usual range|A strong strike/)
      if (shot.speedMph - recent >= 2.5) expect(title, `upload ${shot.id}`).not.toMatch(/under|softer/)
    }
  })

  test('gives three pieces of advice once there is history', () => {
    const latest = history[history.length - 1]
    const tags = recommendations(shotContext(latest, history)).map((advice) => advice.tag)
    expect(tags).toEqual(['Power', 'Technique', 'Placement'])
    expect(recommendations(shotContext(history[0], history))).toHaveLength(1)
  })

  test('reads each metric at every zoom level', () => {
    for (const shots of [history, [...history, uploads[0]]]) {
      for (const key of METRIC_KEYS) {
        const trend = metricTrend(key, shots, anchor)
        expect(trend.direction).toBe('up')
        expect(trend.text).not.toMatch(BROKEN)
        for (const granularity of GRANULARITIES) {
          expect(bucketInsight(key, granularity, bucketShots(shots, anchor, granularity))).not.toMatch(BROKEN)
        }
      }
      const summary = performanceSummary(shots, anchor)
      expect(summary.title).toBe('Three months of steady gains')
      expect(summary.body).not.toMatch(BROKEN)
    }
  })

  test('reads placement and the trajectory mix across the log', () => {
    for (const shots of [history, [...history, uploads[0]]]) {
      expect(placementSummary(shots)).not.toMatch(BROKEN)
      expect(placementSummary(shots)).toMatch(/^The lower left corner is your go-to target/)

      const mix = trajectoryMix(shots, anchor)
      expect(mix).toHaveLength(3)
      expect(mix.map((period) => period.total).reduce((a, b) => a + b)).toBe(shots.length)
      for (const period of mix) {
        const total = period.shares['low-skip'] + period.shares['low-arch'] + period.shares['high-arch']
        expect(total).toBeCloseTo(100, 6)
      }
      expect(trajectoryMixNote(mix)).not.toMatch(BROKEN)
    }
  })
})

describe('chart axes', () => {
  test('round ticks cover the range they are given', () => {
    for (const [low, high] of [
      [31.2, 58.9],
      [2140, 4390],
      [920, 1890],
      [2.6, 26.8],
      [0, 1],
      [45, 45],
    ]) {
      const ticks = niceTicks(low, high)
      expect(ticks[0]).toBeLessThanOrEqual(low)
      expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(high)
      expect(ticks.length).toBeGreaterThanOrEqual(2)
      expect(ticks.length).toBeLessThanOrEqual(7)
      const steps = ticks.slice(1).map((tick, index) => tick - ticks[index])
      for (const step of steps) expect(step).toBeCloseTo(steps[0], 6)
    }
  })

  test('the value axis holds every shot of every metric', () => {
    for (const key of METRIC_KEYS) {
      const ticks = metricTicks(key, history)
      for (const shot of history) {
        expect(METRICS[key].value(shot)).toBeGreaterThanOrEqual(ticks[0])
        expect(METRICS[key].value(shot)).toBeLessThanOrEqual(ticks[ticks.length - 1])
      }
    }
  })

  test('the three periods are 30 days each, and the anchor day joins the latest', () => {
    const DAY = 86_400_000
    // Clock changes make some days 23 or 25 hours long, so lengths are rounded to whole days.
    const length = (bucket: Bucket) => Math.round((bucket.end - bucket.start) / DAY) + 1
    const months = bucketShots([...history, uploads[0]], anchor, 'monthly')
    expect(months.map(length)).toEqual([30, 30, 31])
    expect(months[2].end).toBe(anchor.getTime())
    expect(months[2].shots).toContain(uploads[0])
    for (const shot of months[2].shots) {
      expect(Math.round((anchor.getTime() - startOfDay(shot.timestamp).getTime()) / DAY)).toBeLessThanOrEqual(30)
    }

    const weeks = bucketShots(history, anchor, 'weekly')
    for (const week of weeks) expect(length(week)).toBe(7)
    expect(weeks.length).toBeLessThanOrEqual(13)
  })

  test('each period reports its own shots', () => {
    for (const granularity of GRANULARITIES) {
      const periods = periodStats('velocity', bucketShots(history, anchor, granularity))
      expect(periods.map((period) => period.count).reduce((a, b) => a + b)).toBe(history.length)
      for (const period of periods) {
        expect(period.low).toBeLessThanOrEqual(period.average)
        expect(period.high).toBeGreaterThanOrEqual(period.average)
      }
      // Oldest first, and inside the time axis.
      const { domain } = timeAxis(anchor)
      const times = periods.map((period) => period.time)
      expect(times).toEqual(times.slice().sort((a, b) => a - b))
      expect(times[0]).toBeGreaterThan(domain[0])
      expect(times[times.length - 1]).toBeLessThan(domain[1])
    }
  })
})
