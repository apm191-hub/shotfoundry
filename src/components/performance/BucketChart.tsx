import type { PointerEvent } from 'react'
import {
  CartesianGrid,
  ComposedChart,
  Line,
  usePlotArea,
  useXAxisScale,
  useYAxisScale,
  XAxis,
  YAxis,
  ZIndexLayer,
} from 'recharts'
import type { PeriodStat, TimeAxis } from '../../lib/chart'
import { formatNumber } from '../../lib/format'
import type { Granularity } from '../../lib/stats'
import { TimeTick } from './TimeTick'

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/** Width of a range bar, from how many periods share the plot. */
function barWidth(granularity: Granularity, plotWidth: number): number {
  if (granularity === 'daily') return clamp((plotWidth / 91) * 0.7, 3, 8)
  if (granularity === 'weekly') return clamp((plotWidth / 13) * 0.42, 10, 30)
  return clamp((plotWidth / 3) * 0.2, 28, 64)
}

/** Narrow bars get fully round ends. Wide ones stop at this corner radius. */
const MAX_CORNER = 14

const DOT_RADIUS: Record<Granularity, number> = { daily: 2.5, weekly: 3.5, monthly: 5 }

interface LayerProps {
  periods: PeriodStat[]
  granularity: Granularity
  color: string
  active: number
}

/** A rounded bar per period, from its lowest shot to its highest. */
function Ranges({ periods, granularity, color, active }: LayerProps) {
  const x = useXAxisScale()
  const y = useYAxisScale()
  const plot = usePlotArea()
  if (!x || !y || !plot) return null
  const width = barWidth(granularity, plot.width)

  return (
    <ZIndexLayer zIndex={150}>
      <g>
        {periods.map((period, index) => {
          const center = x(period.time)
          const top = y(period.high)
          const bottom = y(period.low)
          if (center === undefined || top === undefined || bottom === undefined) return null
          // A period with one shot still shows as a round mark.
          const height = Math.max(bottom - top, width)
          return (
            <rect
              key={period.key}
              x={center - width / 2}
              y={(top + bottom - height) / 2}
              width={width}
              height={height}
              rx={Math.min(width / 2, MAX_CORNER)}
              fill={color}
              opacity={index === active ? 0.6 : 0.24}
            />
          )
        })}
      </g>
    </ZIndexLayer>
  )
}

/** A guide line and an enlarged dot on the period in focus. */
function Focus({ periods, granularity, color, active }: LayerProps) {
  const x = useXAxisScale()
  const y = useYAxisScale()
  const plot = usePlotArea()
  const period = periods[active]
  if (!x || !y || !plot || !period) return null
  const center = x(period.time)
  const level = y(period.average)
  if (center === undefined || level === undefined) return null

  return (
    <ZIndexLayer zIndex={900}>
      <g>
        <line
          x1={center}
          x2={center}
          y1={plot.y}
          y2={plot.y + plot.height}
          stroke="var(--color-ink-3)"
          strokeWidth={1}
          strokeDasharray="3 4"
        />
        <circle
          cx={center}
          cy={level}
          r={DOT_RADIUS[granularity] + 2.5}
          fill={color}
          stroke="var(--color-ink)"
          strokeWidth={2}
        />
      </g>
    </ZIndexLayer>
  )
}

interface PointerHandlers {
  /** A press or a touch drag: the period stays in focus. */
  onSelect: (index: number) => void
  /** A mouse passing over: the period is in focus until the mouse leaves, which sends null. */
  onHover: (index: number | null) => void
}

/** Covers the plot and reports the period nearest the pointer. */
function PointerLayer({ periods, onSelect, onHover }: PointerHandlers & { periods: PeriodStat[] }) {
  const x = useXAxisScale()
  const plot = usePlotArea()
  if (!x || !plot) return null

  const nearest = (event: PointerEvent<SVGRectElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const position = plot.x + ((event.clientX - bounds.left) / bounds.width) * plot.width
    let pick = 0
    let gap = Infinity
    periods.forEach((period, index) => {
      const distance = Math.abs((x(period.time) ?? Infinity) - position)
      if (distance < gap) {
        gap = distance
        pick = index
      }
    })
    return pick
  }

  return (
    <ZIndexLayer zIndex={3000}>
      <rect
        x={plot.x}
        y={plot.y}
        width={plot.width}
        height={plot.height}
        fill="transparent"
        // Sideways drags scrub the chart. Vertical ones still scroll the page.
        style={{ touchAction: 'pan-y', cursor: 'pointer' }}
        onPointerDown={(event) => onSelect(nearest(event))}
        onPointerMove={(event) => {
          if (event.pointerType === 'mouse') onHover(nearest(event))
          else onSelect(nearest(event))
        }}
        onPointerLeave={() => onHover(null)}
      />
    </ZIndexLayer>
  )
}

interface BucketChartProps extends PointerHandlers {
  periods: PeriodStat[]
  granularity: Granularity
  color: string
  axis: TimeAxis
  /** Value-axis ticks. The first and last set the range. */
  ticks: number[]
  /** Index of the period in focus. */
  active: number
}

/** Each period's average, with a bar spanning its lowest and highest shot. */
export function BucketChart({ periods, granularity, color, axis, ticks, active, onSelect, onHover }: BucketChartProps) {
  const layer = { periods, granularity, color, active }

  return (
    <ComposedChart
      responsive
      accessibilityLayer={false}
      margin={{ top: 10, right: 10, bottom: 0, left: 0 }}
      className="size-full"
    >
      <CartesianGrid vertical={false} stroke="var(--color-line)" />
      <XAxis
        type="number"
        dataKey="time"
        domain={axis.domain}
        ticks={axis.ticks}
        tick={<TimeTick count={axis.ticks.length} />}
        interval={0}
        axisLine={false}
        tickLine={false}
        height={24}
      />
      <YAxis
        type="number"
        domain={[ticks[0], ticks[ticks.length - 1]]}
        ticks={ticks}
        tickFormatter={(tick: number) => formatNumber(tick)}
        tick={{ fill: 'var(--color-ink-3)', fontSize: 11 }}
        axisLine={false}
        tickLine={false}
        width={44}
      />
      <Ranges {...layer} />
      <Line
        data={periods}
        dataKey="average"
        type="linear"
        stroke={color}
        strokeWidth={2}
        dot={{ r: DOT_RADIUS[granularity], fill: color, stroke: 'var(--color-surface)', strokeWidth: 1.5 }}
        activeDot={false}
        isAnimationActive={false}
      />
      <Focus {...layer} />
      <PointerLayer periods={periods} onSelect={onSelect} onHover={onHover} />
    </ComposedChart>
  )
}
