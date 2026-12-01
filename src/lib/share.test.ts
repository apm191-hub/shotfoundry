import { describe, expect, test } from 'vitest'
import { generateHistory } from './history'
import type { Shot } from './shotModel'
import { parseShareParams, resolveShare, shareHash, shareRequest } from './share'

const anchor = new Date(2026, 10, 29)

function measuredShot(timestamp: number): Shot {
  return {
    id: 'upload-measured',
    number: 101,
    timestamp,
    source: 'upload',
    type: 'low-arch',
    zone: 'lower-right',
    speedMph: 28.4,
    speedMs: 12.7,
    accelMs2: 9.2,
    forceN: 3.96,
    launchAngleDeg: 12.1,
    contactMs: 0,
    start: { x: 1, y: 0.2, z: 0.2 },
    entry: { x: 3.1, y: 11, z: 0.3 },
    apex: { x: 2, y: 6, z: 1.5 },
    distanceM: 11.2,
    flightTimeS: 1.4,
    bounces: [],
    path: Array.from({ length: 8 }, (_, index) => ({
      x: 1 + index * 0.25,
      y: index * 1.4,
      z: 0.4,
      t: index / 10,
      speed: 12,
    })),
  }
}

describe('share links', () => {
  test('reproduces the latest logged shot from the anchor day alone', () => {
    const history = generateHistory(anchor)
    const request = shareRequest(history, anchor, 1)
    expect(request.upload).toBeNull()

    const shared = resolveShare(parseShareParams(new URLSearchParams(shareHash(request).split('?')[1]))!)
    expect(shared.focus).toHaveLength(1)
    expect(shared.focus[0].id).toBe(history[history.length - 1].id)
    expect(shared.focus[0].speedMph).toBeCloseTo(history[history.length - 1].speedMph)
  })

  test('includes an added shot without changing the logged hundred', () => {
    const history = generateHistory(anchor)
    const added = measuredShot(new Date(2026, 10, 29, 16, 45).getTime())
    const request = shareRequest([...history, added], anchor, 100)
    expect(request.upload?.shot).toMatchObject({ id: added.id, speedMph: added.speedMph, zone: added.zone })

    const shared = resolveShare(parseShareParams(new URLSearchParams(shareHash(request).split('?')[1]))!)
    expect(shared.shots).toHaveLength(101)
    expect(shared.focus).toHaveLength(100)
    expect(shared.focus[0].number).toBe(2)
    expect(shared.focus[shared.focus.length - 1]).toMatchObject({ id: added.id, speedMph: added.speedMph, zone: added.zone })
  })

  test('rejects a count outside 1 to 100 and a damaged link', () => {
    const history = generateHistory(anchor)
    expect(shareRequest(history, anchor, 0).count).toBe(1)
    expect(shareRequest(history, anchor, 250).count).toBe(100)
    expect(parseShareParams(new URLSearchParams('n=10'))).toBeNull()
    expect(parseShareParams(new URLSearchParams('n=10&a=20261131'))).toBeNull()
    expect(parseShareParams(new URLSearchParams('n=10&a=20261129&u=nope'))).toBeNull()
  })
})
