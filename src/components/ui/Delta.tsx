import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { cx } from '../../lib/cx'
import { formatMetricChange, METRICS, type MetricKey } from '../../lib/metrics'

interface DeltaProps {
  metric: MetricKey
  /** Difference from the comparison value, in the metric's unit. */
  change: number
  /** False to leave the unit off where a column heading already implies it. */
  withUnit?: boolean
  className?: string
}

/** How far a reading sits from what it is compared with. */
export function Delta({ metric, change, withUnit = true, className }: DeltaProps) {
  const { decimals, higherIsBetter } = METRICS[metric]
  const rounded = Number(change.toFixed(decimals))
  const Icon = rounded > 0 ? ArrowUpRight : rounded < 0 ? ArrowDownRight : Minus
  // Only metrics where more is better get a verdict color.
  const tone =
    rounded === 0 || !higherIsBetter
      ? 'bg-white/[0.06] text-ink-2'
      : rounded > 0
        ? 'bg-volt/[0.12] text-volt'
        : 'bg-down/[0.12] text-down'

  return (
    <span
      className={cx(
        'inline-flex items-center gap-0.5 rounded-full py-0.5 pr-2 pl-1.5 text-xs font-semibold tabular-nums',
        tone,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" strokeWidth={2.5} />
      {formatMetricChange(metric, change, withUnit)}
    </span>
  )
}
