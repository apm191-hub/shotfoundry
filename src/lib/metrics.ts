/** The four key metrics, and how each one is read off a shot and printed. */

import { formatNumber, formatSigned } from './format'
import { ANGLE_WINDOW, G, TRAJECTORY_LABEL, type Shot } from './shotModel'

export type MetricKey = 'velocity' | 'acceleration' | 'force' | 'launchAngle'

export interface MetricDef {
  key: MetricKey
  /** Address segment for the metric's detail page. */
  slug: string
  label: string
  /** The metric inside a sentence. */
  noun: string
  unit: string
  /** True when the unit sits tight against the number, like a degree sign. */
  tightUnit: boolean
  decimals: number
  /** False when a higher reading means a different kind of shot rather than a better one. */
  higherIsBetter: boolean
  /** CSS color for charts, icons, and accents. */
  color: string
  value: (shot: Shot) => number
  /** The same reading in a second unit or with context. */
  secondary: (shot: Shot) => string
  about: string
}

export const METRICS: Record<MetricKey, MetricDef> = {
  velocity: {
    key: 'velocity',
    slug: 'velocity',
    label: 'Max velocity',
    noun: 'velocity',
    unit: 'mph',
    tightUnit: false,
    decimals: 1,
    higherIsBetter: true,
    color: 'var(--color-velocity)',
    value: (shot) => shot.speedMph,
    secondary: (shot) => `${formatNumber(shot.speedMph * 1.609344, 1)} km/h`,
    about: 'Peak speed of the ball, reached as it leaves your foot.',
  },
  acceleration: {
    key: 'acceleration',
    slug: 'acceleration',
    label: 'Max acceleration',
    noun: 'acceleration',
    unit: 'm/s²',
    tightUnit: false,
    decimals: 0,
    higherIsBetter: true,
    color: 'var(--color-acceleration)',
    value: (shot) => shot.accelMs2,
    secondary: (shot) => `${formatNumber(shot.accelMs2 / G)} g`,
    about: 'Peak acceleration of the ball while your foot is on it, about a hundredth of a second.',
  },
  force: {
    key: 'force',
    slug: 'force',
    label: 'Force on ball',
    noun: 'force',
    unit: 'N',
    tightUnit: false,
    decimals: 0,
    higherIsBetter: true,
    color: 'var(--color-force)',
    value: (shot) => shot.forceN,
    secondary: (shot) => `${formatNumber(shot.forceN * 0.2248089)} lbf`,
    about: 'Peak force on the ball at contact: its mass, 0.43 kg, times its peak acceleration.',
  },
  launchAngle: {
    key: 'launchAngle',
    slug: 'launch-angle',
    label: 'Launch angle',
    noun: 'launch angle',
    unit: '°',
    tightUnit: true,
    decimals: 1,
    higherIsBetter: false,
    color: 'var(--color-angle)',
    value: (shot) => shot.launchAngleDeg,
    secondary: (shot) => {
      const [low, high] = ANGLE_WINDOW[shot.type]
      return `${TRAJECTORY_LABEL[shot.type]} runs ${low}–${high}°`
    },
    about: 'Angle between the ball’s path and the turf as it leaves your foot.',
  },
}

export const METRIC_KEYS: MetricKey[] = ['velocity', 'acceleration', 'force', 'launchAngle']

export const metricFromSlug = (slug: string | undefined) => METRIC_KEYS.find((key) => METRICS[key].slug === slug)

/** "45.2 mph", "3,292 m/s²", "12.1°" */
export function formatMetric(key: MetricKey, value: number, withUnit = true): string {
  const metric = METRICS[key]
  const number = formatNumber(value, metric.decimals)
  if (!withUnit) return number
  return metric.tightUnit ? `${number}${metric.unit}` : `${number} ${metric.unit}`
}

/** "+3.1 mph", "−120 N" */
export function formatMetricChange(key: MetricKey, change: number, withUnit = true): string {
  const metric = METRICS[key]
  const number = formatSigned(change, metric.decimals)
  if (!withUnit) return number
  return metric.tightUnit ? `${number}${metric.unit}` : `${number} ${metric.unit}`
}
