import { Sparkles } from 'lucide-react'
import { ShotLog } from '../components/performance/ShotLog'
import { ShotMapCard } from '../components/performance/ShotMapCard'
import { TrajectoryMixCard } from '../components/performance/TrajectoryMixCard'
import { TrendCard } from '../components/performance/TrendCard'
import { formatRange } from '../lib/format'
import { performanceSummary } from '../lib/insights'
import { formatMetric, METRIC_KEYS } from '../lib/metrics'
import { bucketShots } from '../lib/stats'
import { useShots } from '../state/shotStore'

/** Page 2: how the four metrics have moved over the last three months. */
export default function PerformancePage() {
  const { shots, latest, anchorDay } = useShots()
  const summary = performanceSummary(shots, anchorDay)
  const sessions = bucketShots(shots, anchorDay, 'daily')
  const fastest = shots.reduce((best, shot) => (shot.speedMph > best.speedMph ? shot : best))

  const totals = [
    { label: 'Shots', value: String(shots.length) },
    { label: 'Sessions', value: String(sessions.length) },
    { label: 'Fastest shot', value: formatMetric('velocity', fastest.speedMph) },
  ]

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="animate-rise">
        <p className="eyebrow text-volt">Performance</p>
        <h1 className="mt-2 font-display text-[2rem] leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl">
          {summary.title}
        </h1>
        <p className="mt-3 text-sm text-ink-2">
          {formatRange(shots[0].timestamp, latest.timestamp)} · the last three months
        </p>
      </header>

      <section
        aria-label="Coach summary"
        className="animate-rise rounded-3xl border border-volt/20 bg-gradient-to-br from-volt/[0.09] via-surface to-surface p-5 [animation-delay:60ms] sm:p-6"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-10">
          <div className="min-w-0 flex-1">
            <p className="eyebrow flex items-center gap-1.5 text-volt">
              <Sparkles aria-hidden className="size-4" />
              Coach
            </p>
            <p className="mt-3 text-base leading-relaxed text-pretty sm:text-lg">{summary.body}</p>
          </div>
          <dl className="flex shrink-0 justify-between gap-6 border-t border-white/10 pt-4 lg:justify-start lg:gap-10 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
            {totals.map((total) => (
              <div key={total.label}>
                <dt className="text-xs text-ink-3">{total.label}</dt>
                <dd className="figure mt-1 text-2xl font-semibold whitespace-nowrap">{total.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="trends-title" className="animate-rise [animation-delay:120ms]">
        <h2 id="trends-title" className="sr-only">
          Key metrics over time
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {METRIC_KEYS.map((metric) => (
            <TrendCard key={metric} metric={metric} shots={shots} anchorDay={anchorDay} />
          ))}
        </div>
      </section>

      <div className="grid animate-rise gap-4 [animation-delay:180ms] lg:grid-cols-2">
        <ShotMapCard shots={shots} latest={latest} />
        <TrajectoryMixCard shots={shots} anchorDay={anchorDay} />
      </div>

      <ShotLog shots={shots} />
    </div>
  )
}
