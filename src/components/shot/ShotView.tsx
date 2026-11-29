import { CalendarDays, Clock, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ZONES } from '../../lib/field'
import { formatLongDate, formatTime, relativeDay } from '../../lib/format'
import { shotContext, shotHeadline } from '../../lib/insights'
import { METRIC_KEYS } from '../../lib/metrics'
import { TRAJECTORY_LABEL, type Shot } from '../../lib/shotModel'
import { useShots } from '../../state/shotStore'
import { MetricCard } from './MetricCard'
import { PlacementCard } from './PlacementCard'
import { Recommendations } from './Recommendations'
import { TrajectoryMap } from './TrajectoryMap'

interface ShotViewProps {
  shot: Shot
  /** The small line above the headline that says which shot this is. */
  eyebrow: string
}

/** Everything about one shot: when, the coach's read, the four metrics, the flight, and what to do next. */
export function ShotView({ shot, eyebrow }: ShotViewProps) {
  const { shots } = useShots()
  const ctx = useMemo(() => shotContext(shot, shots), [shot, shots])
  const headline = shotHeadline(ctx)
  // The shot on screen when the page opened. A different one means a shot was just added.
  const [openedWith] = useState(shot.id)
  const refreshed = shot.id !== openedWith

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="animate-rise">
        <p className="eyebrow text-volt">{eyebrow}</p>
        <h1
          key={shot.id}
          className="mt-2 animate-fade font-display text-[2rem] leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl"
        >
          {headline.title}
        </h1>
        <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-ink-2">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays aria-hidden className="size-4 text-ink-3" />
            <time dateTime={new Date(shot.timestamp).toISOString()}>
              {relativeDay(shot.timestamp)} · {formatLongDate(shot.timestamp)}
            </time>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock aria-hidden className="size-4 text-ink-3" />
            {formatTime(shot.timestamp)}
          </span>
        </p>
      </header>

      <section
        aria-label="Coach summary"
        className="animate-rise rounded-3xl border border-volt/20 bg-gradient-to-br from-volt/[0.09] via-surface to-surface p-5 [animation-delay:60ms] sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="eyebrow flex items-center gap-1.5 text-volt">
            <Sparkles aria-hidden className="size-4" />
            Coach
          </p>
          <ul className="flex flex-wrap gap-2 text-xs font-medium text-ink-2">
            <li className="rounded-full border border-line-strong px-2.5 py-1">{TRAJECTORY_LABEL[shot.type]}</li>
            <li className="rounded-full border border-line-strong px-2.5 py-1">{ZONES[shot.zone].label}</li>
          </ul>
        </div>
        <p key={shot.id} className="mt-3 max-w-3xl animate-fade text-base leading-relaxed text-pretty sm:text-lg">
          {headline.body}
        </p>
      </section>

      <section aria-labelledby="metrics-title" className="animate-rise [animation-delay:120ms]">
        <h2 id="metrics-title" className="sr-only">
          Key metrics
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {METRIC_KEYS.map((metric) => (
            <MetricCard key={metric} metric={metric} ctx={ctx} refreshed={refreshed} />
          ))}
        </div>
      </section>

      <div className="grid animate-rise gap-4 [animation-delay:180ms] lg:grid-cols-12">
        <TrajectoryMap shot={shot} className="lg:col-span-8" />
        <PlacementCard ctx={ctx} className="lg:col-span-4" />
      </div>

      <div className="pt-3 sm:pt-4">
        <Recommendations ctx={ctx} />
      </div>
    </div>
  )
}
