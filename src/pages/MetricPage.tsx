import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { METRIC_ICON } from '../components/metricIcons'
import { BucketChart } from '../components/performance/BucketChart'
import { GRANULARITY_OPTIONS, PERIOD_WORDS, periodLabel } from '../components/performance/periods'
import { PeriodTable } from '../components/performance/PeriodTable'
import { Card, CARD } from '../components/ui/Card'
import { CoachNote } from '../components/ui/CoachNote'
import { Delta } from '../components/ui/Delta'
import { Segmented } from '../components/ui/Segmented'
import { metricTicks, periodStats, timeAxis } from '../lib/chart'
import { cx } from '../lib/cx'
import { formatDay, formatNumber, plural } from '../lib/format'
import { bucketInsight } from '../lib/insights'
import { formatMetric, METRIC_KEYS, metricFromSlug, METRICS, type MetricKey } from '../lib/metrics'
import type { Shot } from '../lib/shotModel'
import { bucketShots, mean, type Granularity } from '../lib/stats'
import { useShots } from '../state/shotStore'

/** The detail view behind each graph: one metric by day, week, or 30-day period. */
export default function MetricPage() {
  const metric = metricFromSlug(useParams().slug)
  return metric ? <MetricDetail metric={metric} /> : <Navigate to="/performance" replace />
}

interface TileProps {
  label: string
  value: string
  detail: ReactNode
  /** Where the tile leads, when it stands for a single shot. */
  to?: string
}

function Tile({ label, value, detail, to }: TileProps) {
  const body = (
    <>
      <p className="flex items-center justify-between text-xs text-ink-3">
        {label}
        {to ? (
          <ChevronRight
            aria-hidden
            className="size-4 transition group-hover:translate-x-0.5 group-hover:text-ink"
          />
        ) : null}
      </p>
      <p className="figure mt-2 text-2xl font-semibold whitespace-nowrap sm:text-[1.75rem]">{value}</p>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-3">{detail}</p>
    </>
  )
  return to ? (
    <Link to={to} className={cx(CARD, 'group block p-4 transition-colors hover:border-line-strong sm:p-5')}>
      {body}
    </Link>
  ) : (
    <div className={cx(CARD, 'p-4 sm:p-5')}>{body}</div>
  )
}

function MetricDetail({ metric }: { metric: MetricKey }) {
  const { shots, latest, anchorDay } = useShots()
  const def = METRICS[metric]
  const Icon = METRIC_ICON[metric]
  const [granularity, setGranularity] = useState<Granularity>('weekly')
  // The period picked with a press or the arrows, and the one under the mouse. Neither means the latest.
  const [selected, setSelected] = useState<number | null>(null)
  const [hovered, setHovered] = useState<number | null>(null)

  const buckets = useMemo(() => bucketShots(shots, anchorDay, granularity), [shots, anchorDay, granularity])
  const periods = useMemo(() => periodStats(metric, buckets), [metric, buckets])
  const axis = useMemo(() => timeAxis(anchorDay), [anchorDay])
  const ticks = useMemo(() => metricTicks(metric, shots), [metric, shots])

  const words = PERIOD_WORDS[granularity]
  const newest = periods.length - 1
  const active = Math.min(hovered ?? selected ?? newest, newest)
  const period = periods[active]
  const previous = periods[active - 1]
  const label = periodLabel(period, granularity)
  const spread =
    period.count === 1
      ? 'One shot'
      : `Average of ${period.count} shots, from ${formatMetric(metric, period.low, false)} to ${formatMetric(metric, period.high)}`

  // On a phone the row of metrics scrolls sideways. Keep the open one in view.
  const tabs = useRef<HTMLElement>(null)
  useEffect(() => {
    const row = tabs.current
    const current = row?.querySelector('[aria-current="page"]')
    if (!row || !current) return
    const rowBox = row.getBoundingClientRect()
    const box = current.getBoundingClientRect()
    if (box.left < rowBox.left + 16) row.scrollLeft += box.left - rowBox.left - 16
    else if (box.right > rowBox.right - 16) row.scrollLeft += box.right - rowBox.right + 16
  }, [metric])

  const changeView = (view: Granularity) => {
    setGranularity(view)
    setSelected(null)
    setHovered(null)
  }
  const step = (by: number) => {
    setSelected(Math.min(newest, Math.max(0, active + by)))
    setHovered(null)
  }

  const values = shots.map(def.value)
  const average = mean(values)
  const byValue = (pick: (...numbers: number[]) => number): Shot => shots[values.indexOf(pick(...values))]
  const highest = byValue(Math.max)
  const lowest = byValue(Math.min)
  const when = (shot: Shot) => `Shot ${shot.number} · ${formatDay(shot.timestamp)}`

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="animate-rise space-y-4">
        <Link
          to="/performance"
          className="-ml-1.5 inline-flex min-h-9 items-center gap-1 rounded-full pr-3 pl-1 text-sm font-medium text-ink-2 transition-colors hover:text-ink"
        >
          <ChevronLeft aria-hidden className="size-4" />
          Performance
        </Link>

        <nav
          ref={tabs}
          aria-label="Metric"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:px-0"
        >
          {METRIC_KEYS.map((key) => {
            const item = METRICS[key]
            const current = key === metric
            return (
              <Link
                key={key}
                to={`/performance/${item.slug}`}
                replace
                aria-current={current ? 'page' : undefined}
                className={cx(
                  'flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors',
                  current
                    ? 'border-transparent bg-white/10 text-ink'
                    : 'border-line text-ink-2 hover:border-line-strong hover:text-ink',
                )}
              >
                <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
                {item.label}
              </Link>
            )
          })}
        </nav>
      </div>

      <header className="animate-rise [animation-delay:60ms]">
        <div className="flex items-center gap-3.5">
          <span
            className="grid size-11 shrink-0 place-items-center rounded-full sm:size-14"
            style={{ color: def.color, backgroundColor: `color-mix(in srgb, ${def.color} 15%, transparent)` }}
          >
            <Icon aria-hidden className="size-5 sm:size-7" />
          </span>
          <h1 className="font-display text-[2rem] leading-[1.1] font-semibold tracking-tight sm:text-5xl">
            {def.label}
          </h1>
        </div>
        <p className="mt-3 max-w-2xl text-sm text-ink-2 sm:text-base">{def.about}</p>
      </header>

      <Card aria-labelledby="chart-title" className="animate-rise p-5 [animation-delay:120ms] sm:p-6">
        <h2 id="chart-title" className="sr-only">
          {def.label} by {words.one}
        </h2>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <Segmented
            label="Time view"
            options={GRANULARITY_OPTIONS}
            value={granularity}
            onChange={changeView}
            className="flex sm:order-2 sm:inline-flex"
          />

          <div className="sm:order-1">
            <div className="-ml-2.5 flex items-center">
              <button
                type="button"
                aria-label={`Previous ${words.one}`}
                disabled={active === 0}
                onClick={() => step(-1)}
                className="grid size-9 place-items-center rounded-full text-ink-2 transition-colors hover:bg-white/[0.06] hover:text-ink disabled:pointer-events-none disabled:opacity-30"
              >
                <ChevronLeft aria-hidden className="size-5" />
              </button>
              <p className="min-w-[8.25rem] text-center text-sm font-medium">{label}</p>
              <button
                type="button"
                aria-label={`Next ${words.one}`}
                disabled={active === newest}
                onClick={() => step(1)}
                className="grid size-9 place-items-center rounded-full text-ink-2 transition-colors hover:bg-white/[0.06] hover:text-ink disabled:pointer-events-none disabled:opacity-30"
              >
                <ChevronRight aria-hidden className="size-5" />
              </button>
            </div>
            <p className="mt-2 flex items-baseline gap-1.5">
              <span className="figure text-5xl leading-none font-semibold">
                {formatNumber(period.average, def.decimals)}
                {def.tightUnit ? def.unit : null}
              </span>
              {def.tightUnit ? null : <span className="text-base font-medium text-ink-2">{def.unit}</span>}
            </p>
            <p className="mt-2 text-xs text-ink-3">{spread}</p>
            <p className="mt-3 flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-3">
              {previous ? (
                <>
                  <Delta metric={metric} change={period.average - previous.average} />
                  vs the {words.one} before
                </>
              ) : (
                `Your first ${words.one} on record`
              )}
            </p>
            <p aria-live="polite" className="sr-only">
              {label}: {formatMetric(metric, period.average)} on average over {plural(period.count, 'shot')}.
            </p>
          </div>
        </div>

        <div
          role="img"
          aria-label={`${def.label}: the average of each ${words.one}, with a bar from its lowest shot to its highest. The table further down lists the same numbers.`}
          className="mt-5 h-64 select-none sm:h-80"
        >
          <BucketChart
            periods={periods}
            granularity={granularity}
            color={def.color}
            axis={axis}
            ticks={ticks}
            active={active}
            onSelect={setSelected}
            onHover={setHovered}
          />
        </div>
        <ul aria-hidden className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.6875rem] text-ink-3">
          <li className="flex items-center gap-1.5">
            <span className="relative h-0.5 w-4 rounded-full" style={{ backgroundColor: def.color }}>
              <span
                className="absolute top-1/2 left-1/2 size-1.5 -translate-1/2 rounded-full"
                style={{ backgroundColor: def.color }}
              />
            </span>
            Average per {words.one}
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-3 w-1.5 rounded-full opacity-45" style={{ backgroundColor: def.color }} />
            Lowest to highest shot
          </li>
        </ul>

        <CoachNote key={granularity} className="mt-4 animate-fade border-t border-line pt-4">
          {bucketInsight(metric, granularity, buckets)}
        </CoachNote>
      </Card>

      <section aria-labelledby="numbers-title" className="animate-rise [animation-delay:180ms]">
        <h2 id="numbers-title" className="sr-only">
          Three-month numbers
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Tile
            label="Three-month average"
            value={formatMetric(metric, average)}
            detail={`Across ${plural(shots.length, 'shot')}`}
          />
          <Tile
            label="Highest"
            value={formatMetric(metric, def.value(highest))}
            detail={when(highest)}
            to={`/performance/shots/${highest.number}`}
          />
          <Tile
            label="Lowest"
            value={formatMetric(metric, def.value(lowest))}
            detail={when(lowest)}
            to={`/performance/shots/${lowest.number}`}
          />
          <Tile
            label="Latest shot"
            value={formatMetric(metric, def.value(latest))}
            detail={
              <>
                <Delta metric={metric} change={def.value(latest) - average} />
                vs average
              </>
            }
            to="/"
          />
        </div>
      </section>

      <PeriodTable key={granularity} metric={metric} granularity={granularity} periods={periods} />
    </div>
  )
}
