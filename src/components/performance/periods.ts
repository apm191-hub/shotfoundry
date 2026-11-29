import type { PeriodStat } from '../../lib/chart'
import { formatRange, formatWeekday } from '../../lib/format'
import type { Granularity } from '../../lib/stats'

/** What the periods of each view are called. */
export const PERIOD_WORDS: Record<Granularity, { one: string; many: string; heading: string }> = {
  daily: { one: 'session', many: 'sessions', heading: 'By session' },
  weekly: { one: 'week', many: 'weeks', heading: 'By week' },
  monthly: { one: '30-day period', many: '30-day periods', heading: 'By 30-day period' },
}

export const GRANULARITY_OPTIONS = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
] as const satisfies readonly { value: Granularity; label: string }[]

/** "Sun, Nov 29" for a day, "Nov 23 – 29" for a longer period. */
export const periodLabel = (period: PeriodStat, granularity: Granularity) =>
  granularity === 'daily' ? formatWeekday(period.start) : formatRange(period.start, period.end)
