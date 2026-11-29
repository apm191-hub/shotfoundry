import { useId } from 'react'
import { cx } from '../../lib/cx'

const WIDTH = 120
const HEIGHT = 40
const PAD = 5

/** A small line of recent readings, oldest to newest, with the newest marked. */
export function Sparkline({ values, color, className }: { values: number[]; color: string; className?: string }) {
  const gradient = useId()
  if (values.length < 2) return null

  const low = Math.min(...values)
  const span = Math.max(...values) - low || 1
  const x = (index: number) => PAD + (index / (values.length - 1)) * (WIDTH - 2 * PAD)
  const y = (value: number) => PAD + (1 - (value - low) / span) * (HEIGHT - 2 * PAD)
  const line = values.map((value, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)} ${y(value).toFixed(1)}`).join(' ')
  const last = values.length - 1

  return (
    <div aria-hidden className={cx('relative', className)}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="size-full overflow-visible">
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.28" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${line} L${x(last)} ${HEIGHT} L${x(0)} ${HEIGHT} Z`} fill={`url(#${gradient})`} />
        <path
          d={line}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {/* Drawn outside the stretched drawing, so it stays round. */}
      <span
        className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface"
        style={{
          left: `${(x(last) / WIDTH) * 100}%`,
          top: `${(y(values[last]) / HEIGHT) * 100}%`,
          backgroundColor: color,
        }}
      />
    </div>
  )
}
