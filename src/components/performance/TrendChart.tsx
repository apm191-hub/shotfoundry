import { useMemo } from 'react'
import { CartesianGrid, ComposedChart, Line, ReferenceDot, Scatter, XAxis, YAxis, ZAxis } from 'recharts'
import { metricTicks, timeAxis } from '../../lib/chart'
import { formatNumber } from '../../lib/format'
import { METRICS, type MetricKey } from '../../lib/metrics'
import type { Shot } from '../../lib/shotModel'
import { bucketShots, mean } from '../../lib/stats'
import { TimeTick } from './TimeTick'

interface TrendChartProps {
  metric: MetricKey
  shots: Shot[]
  anchorDay: Date
}

/** Every shot as a dot, the weekly average as a line, and the latest shot ringed. */
export function TrendChart({ metric, shots, anchorDay }: TrendChartProps) {
  const { color, value } = METRICS[metric]

  const { points, weekly, axis, ticks } = useMemo(
    () => ({
      points: shots.map((shot) => ({ time: shot.timestamp, value: value(shot) })),
      weekly: bucketShots(shots, anchorDay, 'weekly').map((week) => ({
        time: week.center,
        value: mean(week.shots.map(value)),
      })),
      axis: timeAxis(anchorDay),
      ticks: metricTicks(metric, shots),
    }),
    [metric, shots, anchorDay, value],
  )
  const latest = points[points.length - 1]

  return (
    <ComposedChart
      responsive
      accessibilityLayer={false}
      margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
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
        height={22}
      />
      <YAxis
        type="number"
        dataKey="value"
        domain={[ticks[0], ticks[ticks.length - 1]]}
        ticks={ticks}
        tickFormatter={(tick: number) => formatNumber(tick)}
        tick={{ fill: 'var(--color-ink-3)', fontSize: 11 }}
        axisLine={false}
        tickLine={false}
        width={40}
      />
      {/* Sets the size of the dots: an area in square pixels. */}
      <ZAxis range={[22, 22]} />
      <Scatter data={points} fill={color} fillOpacity={0.34} shape="circle" zIndex={100} isAnimationActive={false} />
      <Line
        data={weekly}
        dataKey="value"
        type="monotone"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        dot={false}
        activeDot={false}
        animationDuration={900}
      />
      <ReferenceDot
        x={latest.time}
        y={latest.value}
        r={5}
        fill={color}
        stroke="var(--color-ink)"
        strokeWidth={2}
        zIndex={700}
      />
    </ComposedChart>
  )
}
