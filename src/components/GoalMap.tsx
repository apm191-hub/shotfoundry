import { GOAL, ZONE_LIST, type ZoneId } from '../lib/field'
import { cx } from '../lib/cx'
import type { Shot } from '../lib/shotModel'

interface GoalMapProps {
  /** Share of shots finishing in each zone, in percent. */
  shares: Record<ZoneId, number>
  /** The shot to mark on the goal. */
  highlight?: Shot
  /** Shots to plot as small dots where they crossed the line. */
  dots?: Shot[]
  /** A sentence describing the picture, for screen readers. */
  description: string
  className?: string
}

/** Where a ball center sits on the goal face, as percentages from the top left. */
const place = (shot: Shot) => ({
  left: `${((shot.entry.x + GOAL.halfWidth) / GOAL.width) * 100}%`,
  top: `${((GOAL.height - shot.entry.z) / GOAL.height) * 100}%`,
})

/** The goal as the shooter sees it, shaded by how often each zone is hit. */
export function GoalMap({ shares, highlight, dots, description, className }: GoalMapProps) {
  const busiest = Math.max(...Object.values(shares), 1)

  return (
    <div role="img" aria-label={description} className={cx('select-none', className)}>
      <div className="relative rounded-t-md border-x-[5px] border-t-[5px] border-ink/90">
        <div className="relative grid aspect-[3/1] grid-cols-3 grid-rows-3">
          {ZONE_LIST.map((zone, index) => {
            const share = shares[zone.id]
            const hit = highlight?.zone === zone.id
            return (
              <div
                key={zone.id}
                className={cx(
                  'relative flex items-start justify-start',
                  index % 3 !== 2 && 'border-r border-white/[0.09]',
                  index < 6 && 'border-b border-white/[0.09]',
                )}
              >
                <span
                  className="absolute inset-0"
                  style={{ backgroundColor: 'var(--color-volt)', opacity: 0.03 + 0.42 * (share / busiest) }}
                />
                {hit ? <span className="absolute inset-0 ring-2 ring-volt ring-inset" /> : null}
                {/* Above the shot marks, on a dark chip, so it stays readable where shots cluster. */}
                <span className="relative z-10 m-1 rounded bg-black/55 px-1 py-0.5 text-[0.6875rem] leading-none font-semibold text-ink tabular-nums">
                  {Math.round(share)}%
                </span>
              </div>
            )
          })}

          {dots?.map((shot) =>
            shot === highlight ? null : (
              <span
                key={shot.id}
                className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/55"
                style={place(shot)}
              />
            ),
          )}

          {highlight ? (
            <span className="absolute -translate-x-1/2 -translate-y-1/2" style={place(highlight)}>
              <span className="absolute inset-0 animate-halo rounded-full bg-volt" />
              <span className="relative block size-3.5 rounded-full border-2 border-bg bg-volt shadow-[0_0_14px_rgb(198_241_53/0.9)]" />
            </span>
          ) : null}
        </div>
      </div>
      <div className="h-px bg-white/25" />
      <div className="mt-2 flex justify-between text-[0.6875rem] text-ink-3">
        <span>Left</span>
        <span>Shooter’s view</span>
        <span>Right</span>
      </div>
    </div>
  )
}
