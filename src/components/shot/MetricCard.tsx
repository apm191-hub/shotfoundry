import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { cx } from '../../lib/cx'
import { formatNumber } from '../../lib/format'
import { hasHistory, metricNote, type ShotContext } from '../../lib/insights'
import { METRICS, type MetricKey } from '../../lib/metrics'
import { mean } from '../../lib/stats'
import { METRIC_ICON } from '../metricIcons'
import { AnimatedNumber } from '../ui/AnimatedNumber'
import { CARD } from '../ui/Card'
import { CoachNote } from '../ui/CoachNote'
import { Delta } from '../ui/Delta'
import { Sparkline } from './Sparkline'

/** How many readings the small trend line shows, ending with this shot. */
const RECENT = 12

interface MetricCardProps {
  metric: MetricKey
  ctx: ShotContext
  /** True once this card has been updated by a newly added shot. */
  refreshed: boolean
}

/** One key metric of a shot: the reading, how it compares, and what the coach makes of it. */
export function MetricCard({ metric, ctx, refreshed }: MetricCardProps) {
  const def = METRICS[metric]
  const Icon = METRIC_ICON[metric]
  const { shot, prior, baseline } = ctx
  const value = def.value(shot)
  const recent = [...prior.slice(-(RECENT - 1)), shot].map(def.value)

  return (
    <article className={cx(CARD, 'group relative flex flex-col p-4 transition-colors hover:border-line-strong sm:p-5')}>
      {refreshed ? (
        <span key={shot.id} aria-hidden className="pointer-events-none absolute inset-0 animate-glow rounded-3xl" />
      ) : null}

      {/* On a phone the name takes its own line under the icon, so it never has to wrap. */}
      <div className="flex flex-wrap items-center gap-2.5">
        <span
          className="grid size-8 shrink-0 place-items-center rounded-full"
          style={{ color: def.color, backgroundColor: `color-mix(in srgb, ${def.color} 15%, transparent)` }}
        >
          <Icon aria-hidden className="size-4" />
        </span>
        <h3 className="order-last w-full text-sm font-medium text-ink-2 sm:order-none sm:w-auto sm:min-w-0 sm:flex-1">
          <Link
            to={`/performance/${def.slug}`}
            className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-volt"
          >
            {def.label}
            <span className="sr-only">: see the trend</span>
          </Link>
        </h3>
        <ChevronRight
          aria-hidden
          className="ml-auto size-4 shrink-0 text-ink-3 transition group-hover:translate-x-0.5 group-hover:text-ink sm:ml-0"
        />
      </div>

      <p className="mt-3 flex items-baseline gap-1.5 sm:mt-4">
        <span className="figure text-[2rem] leading-none font-semibold sm:text-5xl">
          <AnimatedNumber value={value} format={(shown) => formatNumber(shown, def.decimals)} />
          {def.tightUnit ? def.unit : null}
        </span>
        {def.tightUnit ? null : <span className="text-sm font-medium text-ink-2 sm:text-base">{def.unit}</span>}
      </p>
      <p className="mt-1.5 text-xs text-ink-3">{def.secondary(shot)}</p>

      {hasHistory(ctx) ? (
        <>
          <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-3">
            <Delta metric={metric} change={value - mean(baseline.shots.map(def.value))} />
            <span>vs {baseline.label}</span>
          </p>
          <Sparkline values={recent} color={def.color} className="mt-4 h-10" />
          <p className="mt-1.5 text-[0.6875rem] text-ink-3">Last {recent.length} shots</p>
        </>
      ) : null}

      <div className="mt-auto pt-4">
        <CoachNote key={shot.id} className="animate-fade border-t border-line pt-4 text-[0.8125rem]">
          {metricNote(metric, ctx)}
        </CoachNote>
      </div>
    </article>
  )
}
