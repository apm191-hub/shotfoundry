import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ZONES } from '../../lib/field'
import { formatDay, formatTime, formatWeekday } from '../../lib/format'
import { formatMetric } from '../../lib/metrics'
import { TRAJECTORY_LABEL, type Shot } from '../../lib/shotModel'
import { Card, CardHeading } from '../ui/Card'

/** Rows shown before the log is opened up. */
const PREVIEW = 8

const NUMERIC = 'px-3 py-3 text-right whitespace-nowrap tabular-nums'

/** Every shot, newest first. Each row opens the shot. */
export function ShotLog({ shots }: { shots: Shot[] }) {
  const [expanded, setExpanded] = useState(false)
  const navigate = useNavigate()
  const newestFirst = shots.slice().reverse()
  const rows = expanded ? newestFirst : newestFirst.slice(0, PREVIEW)

  return (
    <Card aria-labelledby="log-title" className="overflow-hidden">
      <div className="p-5 pb-4 sm:p-6 sm:pb-4">
        <CardHeading id="log-title" title="Shot log" detail={`${shots.length} shots, newest first`} />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[21rem] text-sm">
          <thead>
            <tr className="border-y border-line text-xs text-ink-3">
              <th scope="col" className="py-2.5 pr-3 pl-5 text-left font-normal sm:pl-6">
                Shot
              </th>
              <th scope="col" className="hidden px-3 py-2.5 text-left font-normal md:table-cell">
                Trajectory
              </th>
              <th scope="col" className="hidden px-3 py-2.5 text-left font-normal md:table-cell">
                Zone
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-normal whitespace-nowrap">
                Velocity<span className="sm:hidden"> · angle</span>
              </th>
              <th scope="col" className="hidden px-3 py-2.5 text-right font-normal sm:table-cell">
                Acceleration
              </th>
              <th scope="col" className="hidden px-3 py-2.5 text-right font-normal sm:table-cell">
                Force
              </th>
              <th scope="col" className="hidden px-3 py-2.5 text-right font-normal sm:table-cell">
                Angle
              </th>
              <th scope="col" className="w-10 py-2.5 pr-4 sm:pr-5">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((shot) => {
              const to = `/performance/shots/${shot.number}`
              return (
                <tr
                  key={shot.id}
                  onClick={() => navigate(to)}
                  className="group cursor-pointer border-b border-line transition-colors last:border-b-0 hover:bg-white/[0.03]"
                >
                  <th scope="row" className="py-3 pr-3 pl-5 text-left font-normal sm:pl-6">
                    <Link
                      to={to}
                      onClick={(event) => event.stopPropagation()}
                      className="flex items-center gap-3 rounded-md"
                    >
                      <span className="figure w-8 shrink-0 text-base font-semibold">{shot.number}</span>
                      {/* Below the wide layout, the trajectory and zone move in here from their own columns. */}
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 font-medium whitespace-nowrap">
                          <span className="md:hidden">
                            {formatDay(shot.timestamp)}, {formatTime(shot.timestamp)}
                          </span>
                          <span className="hidden md:inline">{formatWeekday(shot.timestamp)}</span>
                          {shot.source === 'upload' ? (
                            <span className="rounded-full bg-volt px-1.5 py-px text-[0.625rem] font-semibold tracking-wide text-on-volt uppercase">
                              New
                            </span>
                          ) : null}
                        </span>
                        <span className="block text-xs text-ink-3">
                          <span className="md:hidden">
                            {TRAJECTORY_LABEL[shot.type]} · {ZONES[shot.zone].label}
                          </span>
                          <span className="hidden md:inline">{formatTime(shot.timestamp)}</span>
                        </span>
                      </span>
                    </Link>
                  </th>
                  <td className="hidden px-3 py-3 text-ink-2 md:table-cell">{TRAJECTORY_LABEL[shot.type]}</td>
                  <td className="hidden px-3 py-3 text-ink-2 md:table-cell">{ZONES[shot.zone].label}</td>
                  <td className={NUMERIC}>
                    {formatMetric('velocity', shot.speedMph)}
                    <span className="block text-xs text-ink-3 sm:hidden">
                      {formatMetric('launchAngle', shot.launchAngleDeg)}
                    </span>
                  </td>
                  <td className={`${NUMERIC} hidden text-ink-2 sm:table-cell`}>
                    {formatMetric('acceleration', shot.accelMs2)}
                  </td>
                  <td className={`${NUMERIC} hidden text-ink-2 sm:table-cell`}>{formatMetric('force', shot.forceN)}</td>
                  <td className={`${NUMERIC} hidden sm:table-cell`}>
                    {formatMetric('launchAngle', shot.launchAngleDeg)}
                  </td>
                  <td className="py-3 pr-4 sm:pr-5">
                    <ChevronRight
                      aria-hidden
                      className="ml-auto size-4 text-ink-3 transition group-hover:translate-x-0.5 group-hover:text-ink"
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {shots.length > PREVIEW ? (
        <div className="border-t border-line p-3 text-center">
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
            className="min-h-10 rounded-full px-4 text-sm font-medium text-ink-2 transition-colors hover:bg-white/[0.05] hover:text-ink"
          >
            {expanded ? `Show the latest ${PREVIEW}` : `Show all ${shots.length} shots`}
          </button>
        </div>
      ) : null}
    </Card>
  )
}
