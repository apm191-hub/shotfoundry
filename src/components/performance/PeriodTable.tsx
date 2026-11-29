import { useState } from 'react'
import type { PeriodStat } from '../../lib/chart'
import { formatMetric, type MetricKey } from '../../lib/metrics'
import type { Granularity } from '../../lib/stats'
import { Card, CardHeading } from '../ui/Card'
import { Delta } from '../ui/Delta'
import { PERIOD_WORDS, periodLabel } from './periods'

/** Rows shown before the table is opened up. */
const PREVIEW = 8

interface PeriodTableProps {
  metric: MetricKey
  granularity: Granularity
  /** Oldest first. */
  periods: PeriodStat[]
}

/** The chart's numbers as a table, newest period first. */
export function PeriodTable({ metric, granularity, periods }: PeriodTableProps) {
  const [expanded, setExpanded] = useState(false)
  const words = PERIOD_WORDS[granularity]
  const newestFirst = periods.map((period, index) => ({ period, previous: periods[index - 1] })).reverse()
  const rows = expanded ? newestFirst : newestFirst.slice(0, PREVIEW)

  return (
    <Card aria-labelledby="periods-title" className="overflow-hidden">
      <div className="p-5 pb-4 sm:p-6 sm:pb-4">
        <CardHeading
          id="periods-title"
          title={words.heading}
          detail={`${periods.length} ${periods.length === 1 ? words.one : words.many}, newest first`}
        />
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-y border-line text-xs text-ink-3">
            <th scope="col" className="py-2.5 pr-3 pl-5 text-left font-normal sm:pl-6">
              {granularity === 'daily' ? 'Day' : 'Dates'}
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-normal">
              Shots
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-normal">
              Average
            </th>
            <th scope="col" className="hidden px-3 py-2.5 text-right font-normal sm:table-cell">
              Lowest
            </th>
            <th scope="col" className="hidden px-3 py-2.5 text-right font-normal sm:table-cell">
              Highest
            </th>
            <th scope="col" className="py-2.5 pr-5 pl-3 text-right font-normal sm:pr-6">
              Change
            </th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {rows.map(({ period, previous }) => (
            <tr key={period.key} className="border-b border-line last:border-b-0">
              <th scope="row" className="py-3 pr-3 pl-5 text-left font-medium whitespace-nowrap sm:pl-6">
                {periodLabel(period, granularity)}
              </th>
              <td className="px-3 py-3 text-right text-ink-2">{period.count}</td>
              <td className="px-3 py-3 text-right whitespace-nowrap">{formatMetric(metric, period.average)}</td>
              <td className="hidden px-3 py-3 text-right whitespace-nowrap text-ink-2 sm:table-cell">
                {formatMetric(metric, period.low)}
              </td>
              <td className="hidden px-3 py-3 text-right whitespace-nowrap text-ink-2 sm:table-cell">
                {formatMetric(metric, period.high)}
              </td>
              <td className="py-3 pr-5 pl-3 text-right sm:pr-6">
                {previous ? (
                  <Delta metric={metric} change={period.average - previous.average} withUnit={false} />
                ) : (
                  <span className="text-ink-3">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {periods.length > PREVIEW ? (
        <div className="border-t border-line p-3 text-center">
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
            className="min-h-10 rounded-full px-4 text-sm font-medium text-ink-2 transition-colors hover:bg-white/[0.05] hover:text-ink"
          >
            {expanded ? `Show the latest ${PREVIEW}` : `Show all ${periods.length} ${words.many}`}
          </button>
        </div>
      ) : null}
    </Card>
  )
}
