/**
 * The coach: plain-language reads of a shot against the shots before it, and
 * of each metric over time. Every number in a sentence is computed from the
 * shot log.
 */

import { BALL, GOAL, ZONE_LIST, ZONES, type Zone, type ZoneCol, type ZoneId, type ZoneRow } from './field'
import { formatDay, formatNumber, ordinal, plural } from './format'
import { formatMetric, METRICS, type MetricKey } from './metrics'
import { ANGLE_WINDOW, type Shot, type TrajectoryType, type Vec3 } from './shotModel'
import { bucketShots, mean, percentileRank, type Bucket, type Granularity } from './stats'

export interface Insight {
  title: string
  body: string
}

export type RecommendationTag = 'Power' | 'Technique' | 'Placement'

export interface Recommendation extends Insight {
  tag: RecommendationTag
}

export interface ShotContext {
  shot: Shot
  /** Every shot logged before this one, oldest first. */
  prior: Shot[]
  /** The shots this one is compared with, and what to call their average. */
  baseline: { shots: Shot[]; label: string }
}

const DAY = 86_400_000
/** Below this many earlier shots there is nothing fair to compare against. */
const MIN_HISTORY = 5

export function shotContext(shot: Shot, all: Shot[]): ShotContext {
  const prior = all.filter((other) => other.timestamp < shot.timestamp)
  const lastMonth = prior.filter((other) => other.timestamp >= shot.timestamp - 30 * DAY)
  const baseline =
    lastMonth.length >= MIN_HISTORY
      ? { shots: lastMonth, label: '30-day average' }
      : { shots: prior, label: 'average so far' }
  return { shot, prior, baseline }
}

export const hasHistory = (ctx: ShotContext) => ctx.prior.length >= MIN_HISTORY

/** A zone as it reads after "finished in". */
export const ZONE_PHRASE: Record<ZoneId, string> = {
  'upper-left': 'the upper left corner',
  'upper-middle': 'the upper-middle zone',
  'upper-right': 'the upper right corner',
  'middle-left': 'the middle-left zone',
  center: 'the center of the goal',
  'middle-right': 'the middle-right zone',
  'lower-left': 'the lower left corner',
  'lower-middle': 'the lower-middle zone',
  'lower-right': 'the lower right corner',
}

const TYPE_ADJECTIVE: Record<TrajectoryType, string> = {
  'low-skip': 'low-skipping',
  'low-arch': 'low-arch',
  'high-arch': 'high-arch',
}

/** How far from the recent average a shot must be before the headline says so. */
const RECENT_FORM_GAP_MPH = 2.5

const speedOf = (shot: Shot) => shot.speedMph
const mph = (value: number) => formatNumber(Math.abs(value), 1)
const degrees = (value: number) => `${formatNumber(value, 1)}°`
const height = (value: number) => `${formatNumber(value, 2)} m`
const distance = (value: number) => `${formatNumber(value, 1)} m`

/** The headline read of a shot. */
export function shotHeadline(ctx: ShotContext): Insight {
  const { shot, prior, baseline } = ctx
  const speed = formatMetric('velocity', shot.speedMph)
  const flight: Record<TrajectoryType, string> = {
    'low-skip': `It left your foot at ${degrees(shot.launchAngleDeg)} and skipped along the turf into ${ZONE_PHRASE[shot.zone]}.`,
    'low-arch': `It left your foot at ${degrees(shot.launchAngleDeg)} on a low arch and finished in ${ZONE_PHRASE[shot.zone]}.`,
    'high-arch': `It left your foot at ${degrees(shot.launchAngleDeg)} on a high arch and finished in ${ZONE_PHRASE[shot.zone]}.`,
  }

  if (!hasHistory(ctx)) {
    return {
      title: 'Your baseline is taking shape',
      body: `This one came off at ${speed}. ${flight[shot.type]} Log a few more shots and each one will be read against your own averages.`,
    }
  }

  const speeds = prior.map(speedOf)
  const best = Math.max(...speeds)
  const beats = Math.round(percentileRank(shot.speedMph, speeds))
  const gap = shot.speedMph - mean(baseline.shots.map(speedOf))

  if (shot.speedMph > best) {
    return {
      title: 'A new personal best',
      body: `${speed} beats your previous best of ${formatMetric('velocity', best)}. ${flight[shot.type]}`,
    }
  }

  // Ranked against every logged shot, but the copy below compares with recent form,
  // and recent form is faster than the three-month mix. Keep the two in agreement.
  let title: string
  if (beats >= 85) title = 'One of your hardest strikes yet'
  else if (beats >= 60) title = gap <= -RECENT_FORM_GAP_MPH ? 'Solid, just off your recent pace' : 'A strong strike'
  else if (beats >= 40) {
    if (gap <= -RECENT_FORM_GAP_MPH) title = 'A little under your recent form'
    else if (gap >= RECENT_FORM_GAP_MPH) title = 'Above your recent form'
    else title = 'Right in your usual range'
  } else if (beats >= 15) title = 'A little under your usual power'
  else title = 'A softer strike than usual'

  let power: string
  if (Math.abs(gap) < 0.5) power = `At ${speed}, this one landed right on your ${baseline.label}.`
  else if (gap > 0) {
    power = `At ${speed}, it came off ${mph(gap)} mph faster than your ${baseline.label} and quicker than ${beats}% of your logged shots.`
  } else power = `At ${speed}, it came off ${mph(gap)} mph under your ${baseline.label}.`

  return { title, body: `${power} ${flight[shot.type]}` }
}

/** One line of context under a metric on the shot page. */
export function metricNote(key: MetricKey, ctx: ShotContext): string {
  const { shot, prior, baseline } = ctx
  if (!hasHistory(ctx)) return METRICS[key].about

  if (key === 'velocity') {
    const total = prior.length + 1
    const rank = 1 + prior.filter((other) => other.speedMph > shot.speedMph).length
    if (rank === 1) return `Your fastest of ${total} logged shots.`
    if (rank <= 10) return `Your ${ordinal(rank)} fastest of ${total} logged shots.`
    const beats = Math.round(percentileRank(shot.speedMph, prior.map(speedOf)))
    return beats >= 50 ? `Faster than ${beats}% of your logged shots.` : `Slower than ${100 - beats}% of your logged shots.`
  }

  if (key === 'acceleration') {
    if (shot.contactMs <= 0) return `Peak change in speed along the flight was ${formatNumber(shot.accelMs2, 1)} m/s².`
    const usual = mean(baseline.shots.map((other) => other.contactMs))
    const gap = shot.contactMs - usual
    const contact = `${formatNumber(shot.contactMs, 1)} ms on the ball`
    if (Math.abs(gap) < 0.15) return `${contact}, right at your usual.`
    return gap < 0
      ? `${contact}, crisper than your usual ${formatNumber(usual, 1)}.`
      : `${contact}, longer than your usual ${formatNumber(usual, 1)}.`
  }

  if (key === 'force') {
    const usual = mean(baseline.shots.map((other) => other.forceN))
    const percent = Math.round((100 * (shot.forceN - usual)) / usual)
    if (Math.abs(percent) < 2) return 'In line with your typical strike.'
    return percent > 0 ? `${percent}% more than your typical strike.` : `${-percent}% less than your typical strike.`
  }

  const [low, high] = ANGLE_WINDOW[shot.type]
  const position = (shot.launchAngleDeg - low) / (high - low)
  const where = position < 1 / 3 ? 'Flat end' : position > 2 / 3 ? 'Steep end' : 'Middle'
  return `${where} of the ${TYPE_ADJECTIVE[shot.type]} window, ${low}–${high}°.`
}

/** What the flight did, for the caption under the 3D map. */
export function trajectoryNote(shot: Shot): string {
  const fromLaunch = (point: Vec3) => Math.hypot(point.x - shot.start.x, point.y - shot.start.y)

  if (shot.type === 'low-skip' && shot.bounces.length > 0) {
    const first = distance(fromLaunch(shot.bounces[0]))
    return shot.bounces.length === 1
      ? `Touched down ${first} out, then ran along the turf to the line.`
      : `Touched down ${first} out and skipped ${shot.bounces.length} times before the line, shedding speed on each contact.`
  }

  const drop = shot.apex.z - shot.entry.z
  if (shot.apex.y >= GOAL.y - 1e-6) return `Still climbing as it crossed the line, ${height(shot.entry.z)} off the turf.`
  if (drop < 0.05) return `Leveled off at ${height(shot.apex.z)} just before the line.`
  return `Peaked at ${height(shot.apex.z)}, ${distance(fromLaunch(shot.apex))} out, then dropped ${height(drop)} to cross the line ${height(shot.entry.z)} off the turf.`
}

/** Share of shots finishing in each zone, in percent. */
export function zoneShares(shots: Shot[]): Record<ZoneId, number> {
  const shares = Object.fromEntries(ZONE_LIST.map((zone) => [zone.id, 0])) as Record<ZoneId, number>
  if (!shots.length) return shares
  for (const shot of shots) shares[shot.zone] += 100 / shots.length
  return shares
}

/** One of three parts of the goal, across it or up it. */
export interface SharePart {
  name: string
  /** Share of shots finishing in this part, in percent. */
  share: number
  /** True for the part that holds the zone being picked out. */
  hit: boolean
}

const COLS: { col: ZoneCol; name: string }[] = [
  { col: 'left', name: 'Left' },
  { col: 'middle', name: 'Middle' },
  { col: 'right', name: 'Right' },
]

const ROWS: { row: ZoneRow; name: string }[] = [
  { row: 'lower', name: 'Low' },
  { row: 'middle', name: 'Mid' },
  { row: 'upper', name: 'High' },
]

/** Zone shares rolled up by side and by height, with the parts that hold one zone picked out. */
export function placementSplit(
  shares: Record<ZoneId, number>,
  zoneId: ZoneId,
): { side: SharePart[]; height: SharePart[] } {
  const zone = ZONES[zoneId]
  const total = (keep: (item: Zone) => boolean) =>
    ZONE_LIST.filter(keep).reduce((running, item) => running + shares[item.id], 0)
  return {
    side: COLS.map(({ col, name }) => ({ name, share: total((item) => item.col === col), hit: zone.col === col })),
    height: ROWS.map(({ row, name }) => ({ name, share: total((item) => item.row === row), hit: zone.row === row })),
  }
}

const percent = (value: number) => `${Math.round(value)}%`

/** Zones from most to least used. */
function rankZones(shares: Record<ZoneId, number>): ZoneId[] {
  return ZONE_LIST.map((zone) => zone.id).sort((a, b) => shares[b] - shares[a])
}

/** How often this zone is used, for the caption under the goal. */
export function placementNote(ctx: ShotContext): string {
  const { shot, prior } = ctx
  if (prior.length < 10) return `Finished in ${ZONE_PHRASE[shot.zone]}.`
  const shares = zoneShares(prior)
  const share = shares[shot.zone]
  if (rankZones(shares)[0] === shot.zone) return `${percent(share)} of your shots finish here, more than any other zone.`
  if (share < 5.5) return `Only ${percent(share)} of your shots finish here.`
  return `${percent(share)} of your shots finish here.`
}

function powerAdvice(ctx: ShotContext): Recommendation {
  const { shot, prior, baseline } = ctx
  const usual = mean(baseline.shots.map(speedOf))
  const gap = shot.speedMph - usual
  const fastest = prior
    .slice()
    .sort((a, b) => b.speedMph - a.speedMph)
    .slice(0, 10)
  const crisp = mean(fastest.map((other) => other.contactMs))
  const contact = `${formatNumber(shot.contactMs, 1)} ms`
  const crispText = `${formatNumber(crisp, 1)} ms`
  const best = Math.max(...prior.map(speedOf))
  const firm = shot.contactMs <= crisp + 0.2

  if (shot.speedMph > best) {
    const contactPhrase = shot.contactMs <= 0 ? '' : `, with your foot on the ball for ${contact}`
    return {
      tag: 'Power',
      title: 'Bottle this strike',
      body: `${formatMetric('velocity', shot.speedMph)} is your fastest shot on record, ${mph(shot.speedMph - best)} mph past your old best${contactPhrase}. Replay the 3D path, then repeat the same run-up on your next rep.`,
    }
  }
  if (shot.contactMs <= 0) {
    if (gap >= 1.5) {
      return {
        tag: 'Power',
        title: 'Repeat this contact',
        body: `This strike beat your ${baseline.label} by ${mph(gap)} mph. Replay the path and repeat the same run-up on your next rep.`,
      }
    }
    if (gap <= -1.5) {
      return {
        tag: 'Power',
        title: 'Bring more speed into the ball',
        body: `This strike came in ${mph(gap)} mph under your ${baseline.label}. The missing speed is in the approach: lengthen your last stride and plant level with the ball.`,
      }
    }
  }
  if (gap >= 1.5) {
    return {
      tag: 'Power',
      title: 'Repeat this contact',
      body: firm
        ? `This strike beat your ${baseline.label} by ${mph(gap)} mph with ${contact} on the ball. That matches your 10 fastest shots, which average ${crispText}. Short, firm contact is the pattern to repeat.`
        : `This strike beat your ${baseline.label} by ${mph(gap)} mph with ${contact} on the ball. Your 10 fastest shots average ${crispText}, so there is still more speed in a firmer strike.`,
    }
  }
  if (gap <= -1.5) {
    return firm
      ? {
          tag: 'Power',
          title: 'Bring more speed into the ball',
          body: `This strike came in ${mph(gap)} mph under your ${baseline.label}, even though ${contact} on the ball is as crisp as your best. The missing speed is in the approach: lengthen your last stride and plant level with the ball.`,
        }
      : {
          tag: 'Power',
          title: 'Shorten the contact',
          body: `This strike came in ${mph(gap)} mph under your ${baseline.label}, with ${contact} on the ball. Your 10 fastest shots average ${crispText}. Lock your ankle and strike through the middle of the ball to get there.`,
        }
  }
  return {
    tag: 'Power',
    title: 'Power is steady',
    body: `This strike was within ${mph(gap)} mph of your ${baseline.label} of ${formatMetric('velocity', usual)}. To move the average itself, lengthen your last stride so your hips come through faster.`,
  }
}

function techniqueAdvice(ctx: ShotContext): Recommendation {
  const { shot, prior } = ctx
  const angle = degrees(shot.launchAngleDeg)
  const [low, high] = ANGLE_WINDOW[shot.type]
  const position = (shot.launchAngleDeg - low) / (high - low)
  const sameType = prior.filter((other) => other.type === shot.type)
  const usual =
    sameType.length >= MIN_HISTORY ? degrees(mean(sameType.map((other) => other.launchAngleDeg))) : null

  if (shot.type === 'low-skip' && shot.bounces.length > 0) {
    const first = distance(Math.hypot(shot.bounces[0].x - shot.start.x, shot.bounces[0].y - shot.start.y))
    const [arch] = ANGLE_WINDOW['low-arch']
    return {
      tag: 'Technique',
      title: 'Get it off the turf',
      body: `At ${angle}, the ball touched down ${first} out and lost speed on every skip. Strike lower on the ball: a low arch starts at ${arch}° and carries its speed to the line.`,
    }
  }

  if (shot.type === 'low-skip') {
    const [arch] = ANGLE_WINDOW['low-arch']
    return {
      tag: 'Technique',
      title: 'Get it off the turf',
      body: `At ${angle}, this is a low skipping launch. Strike lower on the ball: a low arch starts at ${arch}° and carries its speed to the line.`,
    }
  }

  if (shot.type === 'low-arch') {
    if (position > 2 / 3) {
      return {
        tag: 'Technique',
        title: 'Keep it down',
        body: `${angle} is at the steep end of a low arch, which runs ${low} to ${high}°. Get your chest over the ball and strike through its middle to flatten the flight.`,
      }
    }
    if (position < 1 / 3) {
      return {
        tag: 'Technique',
        title: 'Add a touch of lift',
        body: `${angle} is at the flat end of a low arch, which runs ${low} to ${high}°. Strike just under the middle of the ball so it clears a diving keeper’s hands.`,
      }
    }
    return {
      tag: 'Technique',
      title: 'Launch angle is dialed in',
      body: `${angle} sits in the middle of the low-arch window of ${low} to ${high}°.${usual ? ` Your low arches average ${usual}, so this is a flight you can repeat.` : ''}`,
    }
  }

  const underBar = Math.round(100 * (GOAL.height - shot.entry.z - BALL.radius))
  if (position > 2 / 3) {
    return {
      tag: 'Technique',
      title: 'Bring the peak down',
      body:
        ZONES[shot.zone].row === 'upper'
          ? `${angle} is steep even for a high arch, and the ball crossed ${underBar} cm under the crossbar. Lean over the ball a little more to leave yourself margin.`
          : `${angle} is at the steep end of a high arch, which runs ${low} to ${high}°. Lean over the ball a little more to keep the flight under control.`,
    }
  }
  if (position < 1 / 3) {
    return {
      tag: 'Technique',
      title: 'Room for more height',
      body: `${angle} is at the flat end of a high arch, which runs ${low} to ${high}°. Leaning back a touch at contact will lift the ball over a set keeper.`,
    }
  }
  return {
    tag: 'Technique',
    title: 'A controlled high arch',
    body: `${angle} sits in the middle of the high-arch window of ${low} to ${high}°, and the ball peaked at ${height(shot.apex.z)}.${usual ? ` Your high arches average ${usual}.` : ''}`,
  }
}

function placementAdvice(ctx: ShotContext): Recommendation {
  const { shot, prior } = ctx
  const zone = ZONES[shot.zone]
  const shares = zoneShares(prior)
  const ranked = rankZones(shares)
  const corners = ranked.filter((id) => ZONES[id].row !== 'middle' && ZONES[id].col !== 'middle')
  const onSide = (row: string, col: string) => ZONE_LIST.find((other) => other.row === row && other.col === col) ?? zone

  if (zone.col === 'middle') {
    return {
      tag: 'Placement',
      title: 'Pick a side',
      body: `This one went down the middle, where a set keeper has the least to do. Your most-used corner is ${ZONE_PHRASE[corners[0]]}, at ${percent(shares[corners[0]])} of your shots. Commit to it early in your run-up.`,
    }
  }
  if (ranked[0] === shot.zone) {
    const mirror = onSide(zone.row, zone.col === 'left' ? 'right' : 'left')
    return {
      tag: 'Placement',
      title: 'Mix up your target',
      body: `${percent(shares[shot.zone])} of your shots finish in ${ZONE_PHRASE[shot.zone]}, more than any other zone. A keeper who has watched you will lean that way. Send the next one to ${ZONE_PHRASE[mirror.id]}, where you place ${percent(shares[mirror.id])}.`,
    }
  }
  if (zone.row === 'middle') {
    const lowCorner = onSide('lower', zone.col)
    return {
      tag: 'Placement',
      title: 'Go lower or higher',
      body: `Mid-height to the side is a keeper’s most comfortable dive. You already find ${ZONE_PHRASE[lowCorner.id]} with ${percent(shares[lowCorner.id])} of your shots, so take this one a little lower next time.`,
    }
  }
  return {
    tag: 'Placement',
    title: 'A corner worth using more',
    body: `${percent(shares[shot.zone])} of your shots finish in ${ZONE_PHRASE[shot.zone]}. Corners are the hardest saves, and going here more often keeps a keeper from leaning toward ${ZONE_PHRASE[ranked[0]]}, your usual target.`,
  }
}

/** Three pieces of advice for the next rep: power, technique, placement. */
export function recommendations(ctx: ShotContext): Recommendation[] {
  if (!hasHistory(ctx)) return [techniqueAdvice(ctx)]
  return [powerAdvice(ctx), techniqueAdvice(ctx), placementAdvice(ctx)]
}

export interface Trend {
  /** Average over the oldest 30-day period. */
  first: number
  /** Average over the most recent 30-day period. */
  last: number
  change: number
  /** Change as a percent of the first period. */
  percent: number
  direction: 'up' | 'down' | 'flat'
  text: string
}

/** How a metric moved from the first 30 days to the last 30. */
export function metricTrend(key: MetricKey, shots: Shot[], anchorDay: Date): Trend {
  const months = bucketShots(shots, anchorDay, 'monthly')
  const average = (bucket: Bucket) => mean(bucket.shots.map(METRICS[key].value))
  const first = average(months[0])
  const last = average(months[months.length - 1])
  const change = last - first
  const percentChange = (100 * change) / first
  const direction = Math.abs(percentChange) < 1.5 ? 'flat' : change > 0 ? 'up' : 'down'
  const now = formatMetric(key, last)
  const then = formatMetric(key, first)

  let text: string
  if (direction === 'flat') text = `Holding steady: ${now} over the last 30 days, ${then} in your first 30.`
  else if (direction === 'down') text = `Averaging ${now} over the last 30 days, down from ${then} in your first 30.`
  else if (METRICS[key].higherIsBetter) {
    text = `Averaging ${now} over the last 30 days, up from ${then} in your first 30. That is a ${Math.round(percentChange)}% gain.`
  } else {
    text = `Averaging ${now} over the last 30 days, up from ${then} in your first 30. More of your shots are leaving the turf.`
  }

  return { first, last, change, percent: percentChange, direction, text }
}

/** A read of the chart at one zoom level: sessions, weeks, or 30-day periods. */
export function bucketInsight(key: MetricKey, granularity: Granularity, buckets: Bucket[]): string {
  const value = METRICS[key].value
  // Launch angle describes the kind of shot, so a higher one is "steeper", not "better".
  const scored = METRICS[key].higherIsBetter
  const averages = buckets.map((bucket) => mean(bucket.shots.map(value)))
  const print = (amount: number) => formatMetric(key, amount)
  const count = averages.length
  if (count < 2) return `Averaging ${print(averages[0])} so far.`

  if (granularity === 'daily') {
    const overall = mean(buckets.flatMap((bucket) => bucket.shots.map(value)))
    const topIndex = averages.indexOf(Math.max(...averages))
    const top = buckets[topIndex]
    const lately = averages.slice(-10)
    const above = lately.filter((average) => average > overall).length
    return `Your ${scored ? 'best' : 'steepest'} session was ${formatDay(top.start)}, averaging ${print(averages[topIndex])} over ${plural(top.shots.length, 'shot')}. ${above} of your last ${lately.length} sessions ${scored ? 'beat' : 'came in above'} your three-month average of ${print(overall)}.`
  }

  if (granularity === 'weekly') {
    const change = averages[count - 1] - averages[count - 2]
    const rounded = Number(Math.abs(change).toFixed(METRICS[key].decimals))
    const versus =
      rounded === 0
        ? 'level with the week before'
        : `${change > 0 ? 'up' : 'down'} ${print(Math.abs(change))} on the week before`
    const higher = averages.filter((average, index) => index > 0 && average > averages[index - 1]).length
    return `Your latest week averages ${print(averages[count - 1])}, ${versus}. ${higher} of the last ${count - 1} weeks ${scored ? 'improved on' : 'came in steeper than'} the one before.`
  }

  const steps = averages.map(print).join(', then ')
  const rising = averages.every((average, index) => index === 0 || average > averages[index - 1])
  if (rising) return `Each 30-day period ${scored ? 'beat' : 'came in steeper than'} the one before: ${steps}.`
  const falling = averages.every((average, index) => index === 0 || average < averages[index - 1])
  if (falling) return `Each 30-day period came in ${scored ? 'under' : 'flatter than'} the one before: ${steps}.`
  return `Your 30-day periods ran ${steps}.`
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** A read of where shots finish, for the shot map. */
export function placementSummary(shots: Shot[]): string {
  const shares = zoneShares(shots)
  const ranked = rankZones(shares)
  const most = ranked[0]
  const least = ranked[ranked.length - 1]
  const low = ZONE_LIST.filter((zone) => zone.row === 'lower').reduce((total, zone) => total + shares[zone.id], 0)
  return `${sentence(ZONE_PHRASE[most])} is your go-to target, with ${percent(shares[most])} of your shots. ${sentence(ZONE_PHRASE[least])} is your rarest, at ${percent(shares[least])}. ${percent(low)} of all shots finish in the lower third of the goal.`
}

const TRAJECTORY_TYPES: TrajectoryType[] = ['low-skip', 'low-arch', 'high-arch']

const TYPE_PLURAL: Record<TrajectoryType, string> = {
  'low-skip': 'low skips',
  'low-arch': 'low arches',
  'high-arch': 'high arches',
}

export interface TrajectoryMix {
  /** First and last day of the period. */
  start: number
  end: number
  total: number
  /** Share of the period's shots with each trajectory, in percent. */
  shares: Record<TrajectoryType, number>
}

/** The split between trajectory types in each 30-day period, oldest first. */
export function trajectoryMix(shots: Shot[], anchorDay: Date): TrajectoryMix[] {
  return bucketShots(shots, anchorDay, 'monthly').map((bucket) => ({
    start: bucket.start,
    end: bucket.end,
    total: bucket.shots.length,
    shares: Object.fromEntries(
      TRAJECTORY_TYPES.map((type) => [
        type,
        (100 * bucket.shots.filter((shot) => shot.type === type).length) / bucket.shots.length,
      ]),
    ) as Record<TrajectoryType, number>,
  }))
}

/** How the mix of trajectories moved from the first 30 days to the last. */
export function trajectoryMixNote(mix: TrajectoryMix[]): string {
  const first = mix[0].shares
  const last = mix[mix.length - 1].shares
  const byChange = TRAJECTORY_TYPES.slice().sort((a, b) => last[b] - first[b] - (last[a] - first[a]))
  const up = byChange[0]
  const down = byChange[byChange.length - 1]
  if (last[up] - first[up] < 5) return 'Your mix of trajectories has held steady across the three months.'
  return `${sentence(TYPE_PLURAL[up])} grew from ${percent(first[up])} of your shots in the first 30 days to ${percent(last[up])} in the last, while ${TYPE_PLURAL[down]} fell from ${percent(first[down])} to ${percent(last[down])}.`
}

/** The three-month review at the top of the performance page. */
export function performanceSummary(shots: Shot[], anchorDay: Date): Insight {
  const months = bucketShots(shots, anchorDay, 'monthly')
  const firstMonth = months[0].shots
  const lastMonth = months[months.length - 1].shots
  const speed = metricTrend('velocity', shots, anchorDay)
  const sessions = bucketShots(shots, anchorDay, 'daily').length
  const days = Math.round((shots[shots.length - 1].timestamp - shots[0].timestamp) / DAY) + 1
  const highShare = (group: Shot[]) => (100 * group.filter((shot) => shot.type === 'high-arch').length) / group.length
  const angle = metricTrend('launchAngle', shots, anchorDay)

  const lift =
    highShare(lastMonth) > highShare(firstMonth) + 5
      ? ` More of your shots are getting airborne too: high arches were ${percent(highShare(firstMonth))} of your first 30 days and ${percent(highShare(lastMonth))} of your last.`
      : angle.direction === 'up'
        ? ` Your launch angle rose with it, from ${degrees(angle.first)} to ${degrees(angle.last)}.`
        : ''
  const habit = ` ${sessions} sessions in ${days} days is the consistency behind it.`

  const milestone = Math.floor(speed.last / 5) * 5 + 5
  const next = ` Next milestone: a ${milestone} mph 30-day average, ${mph(milestone - speed.last)} mph away.`

  if (speed.direction === 'up') {
    return {
      title: 'Three months of steady gains',
      body: `Your average shot is ${mph(speed.change)} mph faster than it was three months ago.${lift}${habit}${next}`,
    }
  }
  if (speed.direction === 'down') {
    return {
      title: 'A dip worth turning around',
      body: `Your average shot is ${mph(speed.change)} mph slower than it was three months ago. You have kept showing up, with ${sessions} sessions in ${days} days, so the base is there.${next}`,
    }
  }
  return {
    title: 'Holding your level',
    body: `Your average shot speed has held at ${formatMetric('velocity', speed.last)} across three months and ${sessions} sessions.${next}`,
  }
}
