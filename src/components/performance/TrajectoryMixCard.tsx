import { cx } from '../../lib/cx'
import { formatRange } from '../../lib/format'
import { trajectoryMix, trajectoryMixNote } from '../../lib/insights'
import { formatMetric } from '../../lib/metrics'
import { TRAJECTORY_LABEL, type Shot, type TrajectoryType } from '../../lib/shotModel'
import { mean } from '../../lib/stats'
import { Card, CardHeading } from '../ui/Card'
import { CoachNote } from '../ui/CoachNote'

/** Lowest flight to highest. The shading deepens as the ball leaves the turf. */
const TYPES: { type: TrajectoryType; bar: string; text: string }[] = [
  { type: 'low-skip', bar: 'bg-white/20', text: 'text-ink' },
  { type: 'low-arch', bar: 'bg-volt/45', text: 'text-ink' },
  { type: 'high-arch', bar: 'bg-volt', text: 'text-on-volt' },
]

/** How the split between skips, low arches, and high arches has shifted. */
export function TrajectoryMixCard({ shots, anchorDay, className }: { shots: Shot[]; anchorDay: Date; className?: string }) {
  const mix = trajectoryMix(shots, anchorDay)

  return (
    <Card className={cx('flex flex-col p-5 sm:p-6', className)} aria-labelledby="mix-title">
      <CardHeading id="mix-title" title="Trajectory mix" detail="Share of shots in each 30-day period" />

      <ul className="mt-6 space-y-3.5">
        {mix.map((period) => (
          <li key={period.start}>
            <p className="flex justify-between text-xs text-ink-3">
              <span>{formatRange(period.start, period.end)}</span>
              <span>{period.total} shots</span>
            </p>
            <div className="mt-1.5 flex h-7 gap-0.5 overflow-hidden rounded-lg">
              {TYPES.map(({ type, bar, text }) => {
                const share = Math.round(period.shares[type])
                return share ? (
                  <span
                    key={type}
                    className={cx('flex min-w-0 items-center justify-center text-xs font-semibold tabular-nums', bar, text)}
                    style={{ flexGrow: period.shares[type], flexBasis: 0 }}
                  >
                    <span className="sr-only">{TRAJECTORY_LABEL[type]} </span>
                    {/* Thin slices keep their share for screen readers only. */}
                    <span className={share < 9 ? 'sr-only' : undefined}>{share}%</span>
                  </span>
                ) : null
              })}
            </div>
          </li>
        ))}
      </ul>

      <table className="mt-5 w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-ink-3">
            <th scope="col" className="pb-2 font-normal">
              Trajectory
            </th>
            <th scope="col" className="pb-2 text-right font-normal">
              Shots
            </th>
            <th scope="col" className="pb-2 text-right font-normal">
              Avg velocity
            </th>
            <th scope="col" className="pb-2 text-right font-normal">
              Avg angle
            </th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {TYPES.map(({ type, bar }) => {
            const group = shots.filter((shot) => shot.type === type)
            return (
              <tr key={type} className="border-t border-line">
                <th scope="row" className="py-2.5 text-left font-medium">
                  <span className="flex items-center gap-2">
                    <span aria-hidden className={cx('size-2.5 rounded-sm', bar)} />
                    {TRAJECTORY_LABEL[type]}
                  </span>
                </th>
                <td className="py-2.5 text-right text-ink-2">{group.length}</td>
                <td className="py-2.5 text-right text-ink-2">
                  {formatMetric('velocity', mean(group.map((shot) => shot.speedMph)))}
                </td>
                <td className="py-2.5 text-right text-ink-2">
                  {formatMetric('launchAngle', mean(group.map((shot) => shot.launchAngleDeg)))}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <div className="mt-auto pt-4">
        <CoachNote className="border-t border-line pt-4">{trajectoryMixNote(mix)}</CoachNote>
      </div>
    </Card>
  )
}
