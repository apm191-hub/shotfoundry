import { describe, expect, test } from 'vitest'
import { BALL, GOAL, HISTORY_ZONE_SHARE, NEW_SHOT_ZONE_SHARE, START_RADIUS, ZONE_LIST, ZONES, zoneAt, type ZoneId } from './field'
import { dayOffsetOf, generateHistory, HISTORY_COUNT, HISTORY_DAYS } from './history'
import { generateUploadShot, UPLOAD_SHOT_NUMBER } from './newShot'
import { ANGLE_WINDOW, type Shot } from './shotModel'
import { bucketShots, linearFit, mean, stdev, sum } from './stats'

const anchor = new Date(2026, 10, 29)
const history = generateHistory(anchor)

const metrics: Record<string, (shot: Shot) => number> = {
  velocity: (shot) => shot.speedMph,
  acceleration: (shot) => shot.accelMs2,
  force: (shot) => shot.forceN,
  launchAngle: (shot) => shot.launchAngleDeg,
}

function expectValidGeometry(shot: Shot) {
  // Starts on the turf, inside the pitch, within a meter of the back line's midpoint.
  expect(Math.hypot(shot.start.x, shot.start.y)).toBeLessThanOrEqual(START_RADIUS)
  expect(shot.start.y).toBeGreaterThanOrEqual(0)
  expect(shot.start.z).toBeCloseTo(BALL.radius)

  // Finishes on the goal line, inside the goal, in the zone it is labeled with.
  expect(shot.entry.y).toBeCloseTo(GOAL.y)
  expect(zoneAt(shot.entry.x, shot.entry.z)).toBe(shot.zone)
  expect(Math.abs(shot.entry.x)).toBeLessThan(GOAL.halfWidth - BALL.radius)
  expect(shot.entry.z).toBeLessThan(GOAL.height - BALL.radius)

  // The path is continuous, moves forward in time, and never dips under the turf.
  const path = shot.path
  expect(path[0]).toMatchObject({ t: 0, x: shot.start.x, y: shot.start.y, z: shot.start.z })
  for (let i = 1; i < path.length; i += 1) {
    expect(path[i].t).toBeGreaterThan(path[i - 1].t)
    expect(path[i].z).toBeGreaterThanOrEqual(BALL.radius - 1e-9)
    expect(Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y, path[i].z - path[i - 1].z)).toBeLessThan(0.12)
  }
  expect(Math.max(...path.map((point) => point.z))).toBeCloseTo(shot.apex.z, 2)

  // Peak speed is the launch speed, and the launch angle sits in the type's window.
  expect(Math.max(...path.map((point) => point.speed))).toBeCloseTo(shot.speedMs, 6)
  const [low, high] = ANGLE_WINDOW[shot.type]
  expect(shot.launchAngleDeg).toBeGreaterThanOrEqual(low)
  expect(shot.launchAngleDeg).toBeLessThanOrEqual(high)
  expect(shot.forceN).toBeCloseTo(BALL.massKg * shot.accelMs2)
}

describe('logged history', () => {
  test('is 100 timestamped shots in order', () => {
    expect(history).toHaveLength(HISTORY_COUNT)
    history.forEach((shot, index) => {
      expect(shot.number).toBe(index + 1)
      if (index > 0) expect(shot.timestamp).toBeGreaterThan(history[index - 1].timestamp)
    })
  })

  test('covers the three months before the anchor day, 2 to 5 shots per practice day', () => {
    const days = bucketShots(history, anchor, 'daily')
    const offsets = days.map((day) => dayOffsetOf(day.start, anchor))
    expect(offsets[0]).toBe(-HISTORY_DAYS)
    expect(offsets[offsets.length - 1]).toBe(-1)
    for (const day of days) {
      expect(day.shots.length).toBeGreaterThanOrEqual(2)
      expect(day.shots.length).toBeLessThanOrEqual(5)
    }
    // Consistent practice: never a full week without a session.
    for (let i = 1; i < offsets.length; i += 1) expect(offsets[i] - offsets[i - 1]).toBeLessThanOrEqual(7)
    // Spread evenly: each of the three periods holds about a third of the sessions.
    for (const month of bucketShots(history, anchor, 'monthly')) {
      const sessions = new Set(month.shots.map((shot) => dayOffsetOf(shot.timestamp, anchor))).size
      expect(sessions).toBeGreaterThanOrEqual(8)
      expect(sessions).toBeLessThanOrEqual(11)
    }
  })

  test('speed is normal around 45 mph with a standard deviation of 5', () => {
    const speeds = history.map(metrics.velocity)
    expect(mean(speeds)).toBeCloseTo(45, 6)
    expect(stdev(speeds)).toBeCloseTo(5, 6)
    const z = speeds.map((speed) => (speed - 45) / 5)
    expect(Math.max(...z.map(Math.abs))).toBeLessThan(3)
    expect(Math.abs(mean(z.map((value) => value ** 3)))).toBeLessThan(0.5)
    const withinOne = z.filter((value) => Math.abs(value) < 1).length
    expect(withinOne).toBeGreaterThanOrEqual(60)
    expect(withinOne).toBeLessThanOrEqual(76)
  })

  test('trajectory types are thirds of the speed distribution, slowest to fastest', () => {
    const byType = (type: Shot['type']) => history.filter((shot) => shot.type === type).map(metrics.velocity)
    const skip = byType('low-skip')
    const low = byType('low-arch')
    const high = byType('high-arch')
    expect([skip.length, low.length, high.length]).toEqual([33, 34, 33])
    expect(Math.max(...skip)).toBeLessThanOrEqual(Math.min(...low))
    expect(Math.max(...low)).toBeLessThanOrEqual(Math.min(...high))
  })

  test('finish zones follow the nine-zone heatmap', () => {
    for (const zone of ZONE_LIST) {
      const count = history.filter((shot) => shot.zone === zone.id).length
      expect(Math.abs(count - HISTORY_ZONE_SHARE[zone.id])).toBeLessThan(1)
    }
  })

  test('every shot starts by the back line and finishes in its zone', () => {
    history.forEach(expectValidGeometry)
  })

  test('skips bounce and arcs do not', () => {
    for (const shot of history) {
      if (shot.type === 'low-skip') expect(shot.bounces.length).toBeGreaterThan(0)
      else expect(shot.bounces).toHaveLength(0)
    }
  })

  test('every metric trends upward over the three months', () => {
    const days = history.map((shot) => shot.timestamp / 86_400_000)
    const months = bucketShots(history, anchor, 'monthly')
    expect(months).toHaveLength(3)
    for (const get of Object.values(metrics)) {
      const fit = linearFit(days, history.map(get))
      expect(fit.slope).toBeGreaterThan(0)
      // Loosely linear: a clear trend with plenty of scatter around it.
      expect(fit.r).toBeGreaterThan(0.35)
      expect(fit.r).toBeLessThan(0.75)
      const averages = months.map((month) => mean(month.shots.map(get)))
      expect(averages[1]).toBeGreaterThan(averages[0])
      expect(averages[2]).toBeGreaterThan(averages[1])
    }
  })

  test('is the same table on every load, with dates that follow the anchor day', () => {
    const later = generateHistory(new Date(2027, 0, 15))
    later.forEach((shot, index) => {
      expect(shot.speedMph).toBe(history[index].speedMph)
      expect(shot.zone).toBe(history[index].zone)
      expect(shot.entry).toEqual(history[index].entry)
    })
    expect(dayOffsetOf(later[later.length - 1].timestamp, new Date(2027, 0, 15))).toBe(-1)
    expect(new Date(later[0].timestamp).getHours()).toBe(new Date(history[0].timestamp).getHours())
  })

  test('weeks and months add back up to the whole history', () => {
    const weeks = bucketShots(history, anchor, 'weekly')
    expect(weeks).toHaveLength(13)
    expect(sum(weeks.map((week) => week.shots.length))).toBe(HISTORY_COUNT)
    expect(sum(bucketShots(history, anchor, 'monthly').map((month) => month.shots.length))).toBe(HISTORY_COUNT)
  })
})

describe('a newly added shot', () => {
  const now = new Date(2026, 10, 29, 14, 41).getTime()
  const samples = Array.from({ length: 6000 }, (_, index) => generateUploadShot(index * 7919 + 13, now))

  test('is always a low arch in the 101st slot, stamped with the time it was added', () => {
    for (const shot of samples.slice(0, 500)) {
      expect(shot.type).toBe('low-arch')
      expect(shot.number).toBe(UPLOAD_SHOT_NUMBER)
      expect(shot.number).toBe(101)
      expect(shot.timestamp).toBe(now)
      expect(shot.source).toBe('upload')
    }
  })

  test('speed is normal around 45 mph with a standard deviation of 5', () => {
    const speeds = samples.map(metrics.velocity)
    expect(Math.abs(mean(speeds) - 45)).toBeLessThan(0.2)
    expect(Math.abs(stdev(speeds) - 5)).toBeLessThan(0.2)
    expect(Math.min(...speeds)).toBeGreaterThanOrEqual(30)
    expect(Math.max(...speeds)).toBeLessThanOrEqual(60)
  })

  test('finish zones follow the six-zone heatmap', () => {
    const total = sum(Object.values(NEW_SHOT_ZONE_SHARE))
    for (const zone of ZONE_LIST) {
      const share = (100 * samples.filter((shot) => shot.zone === zone.id).length) / samples.length
      const expected = (100 * (NEW_SHOT_ZONE_SHARE[zone.id] ?? 0)) / total
      expect(Math.abs(share - expected)).toBeLessThan(1.5)
      if (ZONES[zone.id as ZoneId].row === 'upper') expect(share).toBe(0)
    }
  })

  test('starts by the back line and finishes in its zone', () => {
    samples.slice(0, 800).forEach(expectValidGeometry)
  })

  test('the same seed gives the same shot', () => {
    expect(generateUploadShot(42, now)).toEqual(generateUploadShot(42, now))
  })
})
