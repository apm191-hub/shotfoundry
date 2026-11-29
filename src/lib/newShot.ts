/**
 * The shot that appears after someone adds a left and a right video.
 *
 * It does not depend on the videos. It is drawn from a fixed ruleset: always a
 * low arch, speed from a normal distribution around 45 mph, and a finish zone
 * from the six-zone heatmap guide.
 */

import { NEW_SHOT_ZONE_SHARE, type ZoneId } from './field'
import { HISTORY_COUNT, SPEED_MEAN_MPH, SPEED_SD_MPH } from './history'
import { createRng } from './rng'
import { buildShot, type Shot } from './shotModel'

/** The added shot always takes this slot, so a new one replaces the last. */
export const UPLOAD_SHOT_NUMBER = HISTORY_COUNT + 1

const SLOWEST_MPH = SPEED_MEAN_MPH - 3 * SPEED_SD_MPH
const FASTEST_MPH = SPEED_MEAN_MPH + 3 * SPEED_SD_MPH

export function generateUploadShot(seed: number, timestamp: number): Shot {
  const rng = createRng(seed)
  const speedMph = Math.min(FASTEST_MPH, Math.max(SLOWEST_MPH, rng.normal(SPEED_MEAN_MPH, SPEED_SD_MPH)))
  const zone = rng.weighted(
    Object.entries(NEW_SHOT_ZONE_SHARE).map(([id, weight]) => ({ value: id as ZoneId, weight })),
  )
  return buildShot(
    {
      id: `upload-${seed}`,
      number: UPLOAD_SHOT_NUMBER,
      timestamp,
      source: 'upload',
      type: 'low-arch',
      zone,
      speedMph,
    },
    rng,
  )
}
