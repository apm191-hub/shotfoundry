import { GOAL } from '../../lib/field'
import type { Shot } from '../../lib/shotModel'

const WIDTH = 640
const HEIGHT = 240
const LEFT = 28
const RIGHT = 44
const GROUND = HEIGHT - 34
/** Tallest height the drawing has room for, in meters. */
const CEILING = 3

/** The flight seen from the side: distance along the ground against height. */
export function TrajectoryProfile({ shot }: { shot: Shot }) {
  const along = (point: { x: number; y: number }) => Math.hypot(point.x - shot.start.x, point.y - shot.start.y)
  const x = (meters: number) => LEFT + (meters / shot.distanceM) * (WIDTH - LEFT - RIGHT)
  const y = (meters: number) => GROUND - (meters / CEILING) * (GROUND - 16)
  const line = shot.path
    .map((point, index) => `${index ? 'L' : 'M'}${x(along(point)).toFixed(1)} ${y(point.z).toFixed(1)}`)
    .join(' ')
  const goalX = x(shot.distanceM)

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label="Side view of the ball's flight from the launch spot to the goal line."
      className="absolute inset-0 size-full"
    >
      <line x1={LEFT - 12} x2={WIDTH - 12} y1={GROUND} y2={GROUND} stroke="var(--color-line-strong)" strokeWidth="2" />
      <path
        d={`M${goalX} ${GROUND} V${y(GOAL.height)} h22`}
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d={line} fill="none" stroke="var(--color-volt)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {shot.bounces.map((bounce, index) => (
        <circle key={index} cx={x(along(bounce))} cy={GROUND} r="4" fill="none" stroke="var(--color-ink-2)" strokeWidth="2" />
      ))}
      <circle cx={x(0)} cy={y(shot.start.z)} r="5" fill="var(--color-ink)" />
      <circle cx={goalX} cy={y(shot.entry.z)} r="6" fill="var(--color-volt)" stroke="var(--color-bg)" strokeWidth="2" />
      <text x={x(0)} y={HEIGHT - 10} textAnchor="middle" fontSize="12" fill="var(--color-ink-3)">
        Launch
      </text>
      <text x={goalX} y={HEIGHT - 10} textAnchor="middle" fontSize="12" fill="var(--color-ink-3)">
        Goal line
      </text>
    </svg>
  )
}
