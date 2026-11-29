import { formatDay } from '../../lib/format'

interface TimeTickProps {
  /** Supplied by the chart. */
  x?: number
  y?: number
  payload?: { value: number }
  index?: number
  /** How many ticks the axis has, so the last one can be told apart. */
  count: number
}

/** A date under the time axis. The first and last sit inside the chart instead of hanging off its edges. */
export function TimeTick({ x = 0, y = 0, payload, index = 0, count }: TimeTickProps) {
  if (!payload) return null
  const anchor = index === 0 ? 'start' : index === count - 1 ? 'end' : 'middle'
  return (
    <text x={x} y={y + 12} textAnchor={anchor} fontSize={11} fill="var(--color-ink-3)">
      {formatDay(payload.value)}
    </text>
  )
}
