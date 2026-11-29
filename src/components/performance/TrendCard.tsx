import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { cx } from '../../lib/cx'
import { formatNumber } from '../../lib/format'
import { metricTrend } from '../../lib/insights'
import { METRICS, type MetricKey } from '../../lib/metrics'
import type { Shot } from '../../lib/shotModel'
import { METRIC_ICON } from '../metricIcons'
import { CARD } from '../ui/Card'
import { CoachNote } from '../ui/CoachNote'
import { Delta } from '../ui/Delta'
import { TrendChart } from './TrendChart'

interface TrendCardProps {
  metric: MetricKey
  shots: Shot[]
  anchorDay: Date
}

/** One metric over the three months. The whole card opens its daily, weekly, and monthly view. */
export function TrendCard({ metric, shots, anchorDay }: TrendCardProps) {
  const def = METRICS[metric]
  const Icon = METRIC_ICON[metric]
  const trend = metricTrend(metric, shots, anchorDay)

  return (
    <article className={cx(CARD, 'group relative flex flex-col p-5 transition-colors hover:border-line-strong sm:p-6')}>
      <div className="flex items-center gap-2.5">
        <span
          className="grid size-8 shrink-0 place-items-center rounded-full"
          style={{ color: def.color, backgroundColor: `color-mix(in srgb, ${def.color} 15%, transparent)` }}
        >
          <Icon aria-hidden className="size-4" />
        </span>
        <h3 className="min-w-0 flex-1 font-display text-lg font-semibold tracking-tight">
          <Link
            to={`/performance/${def.slug}`}
            className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-volt"
          >
            {def.label}
            <span className="sr-only">: open the daily, weekly, and monthly view</span>
          </Link>
        </h3>
        <span
          aria-hidden
          className="flex items-center gap-1 text-xs font-medium text-ink-3 transition-colors group-hover:text-ink"
        >
          <span className="hidden sm:inline">Daily · Weekly · Monthly</span>
          <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <p>
          <span className="figure text-4xl leading-none font-semibold">
            {formatNumber(trend.last, def.decimals)}
            {def.tightUnit ? def.unit : null}
          </span>
          {def.tightUnit ? null : <span className="ml-1.5 text-base font-medium text-ink-2">{def.unit}</span>}
          <span className="mt-1.5 block text-xs text-ink-3">Average over the last 30 days</span>
        </p>
        <p className="flex items-center gap-2 text-xs text-ink-3">
          <Delta metric={metric} change={trend.change} />
          vs first 30 days
        </p>
      </div>

      <div
        role="img"
        aria-label={`${def.label} of every shot over three months, with the weekly average. ${trend.text}`}
        className="pointer-events-none mt-5 h-44 sm:h-48"
      >
        <TrendChart metric={metric} shots={shots} anchorDay={anchorDay} />
      </div>
      <ul aria-hidden className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.6875rem] text-ink-3">
        <li className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full opacity-50" style={{ backgroundColor: def.color }} />
          Each shot
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 rounded-full" style={{ backgroundColor: def.color }} />
          Weekly average
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2 rounded-full border-[1.5px] border-ink" style={{ backgroundColor: def.color }} />
          Latest shot
        </li>
      </ul>

      <div className="mt-auto pt-4">
        <CoachNote className="border-t border-line pt-4">{trend.text}</CoachNote>
      </div>
    </article>
  )
}
