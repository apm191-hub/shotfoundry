import { BicepsFlexed, Gauge, TriangleRight, Zap, type LucideIcon } from 'lucide-react'
import type { MetricKey } from '../lib/metrics'

export const METRIC_ICON: Record<MetricKey, LucideIcon> = {
  velocity: Gauge,
  acceleration: Zap,
  force: BicepsFlexed,
  launchAngle: TriangleRight,
}
