import { cx } from '../../lib/cx'
import { BALL, GOAL, ZONE_LIST, ZONES } from '../../lib/field'
import { formatNumber } from '../../lib/format'
import { placementNote, placementSplit, zoneShares, type ShotContext } from '../../lib/insights'
import { GoalMap } from '../GoalMap'
import { SplitBar } from '../SplitBar'
import { Card, CardHeading } from '../ui/Card'
import { CoachNote } from '../ui/CoachNote'

/** Where the shot crossed the line, against where earlier shots finished. */
export function PlacementCard({ ctx, className }: { ctx: ShotContext; className?: string }) {
  const { shot, prior } = ctx
  const shares = zoneShares(prior)
  const split = placementSplit(shares, shot.zone)
  const zone = ZONES[shot.zone]
  const offCenter = Math.abs(shot.entry.x)
  const side = offCenter < 0.05 ? 'on center' : shot.entry.x < 0 ? 'left of center' : 'right of center'
  // Gap between the edge of the ball and the nearer post.
  const postGap = GOAL.halfWidth - offCenter - BALL.radius

  const description = [
    `The goal as the shooter sees it. This shot finished in the ${zone.label.toLowerCase()} zone.`,
    prior.length
      ? `Share of earlier shots by zone: ${ZONE_LIST.map((item) => `${item.label.toLowerCase()} ${Math.round(shares[item.id])}%`).join(', ')}.`
      : '',
  ].join(' ')

  return (
    <Card className={cx('flex flex-col p-5 sm:p-6', className)} aria-labelledby="placement-title">
      <CardHeading id="placement-title" title="Placement" detail={`Finished ${zone.label.toLowerCase()}`} />

      <GoalMap shares={shares} highlight={shot} description={description} className="mt-6" />

      <dl className="mt-5 grid grid-cols-2 gap-x-4 border-t border-line pt-4">
        <div>
          <dt className="text-xs text-ink-3">From center</dt>
          <dd className="mt-0.5">
            <span className="figure text-lg font-medium">{formatNumber(offCenter, 2)} m</span>
            <span className="block text-xs text-ink-3">{side}</span>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-3">Inside the post</dt>
          <dd className="mt-0.5">
            <span className="figure text-lg font-medium">{formatNumber(postGap, 2)} m</span>
            <span className="block text-xs text-ink-3">ball to post</span>
          </dd>
        </div>
      </dl>

      {prior.length ? (
        <div className="mt-5 space-y-4 border-t border-line pt-4">
          <p className="text-xs text-ink-3">Where your {prior.length} earlier shots finished</p>
          <SplitBar label="Side" parts={split.side} />
          <SplitBar label="Height" parts={split.height} />
        </div>
      ) : null}

      <div className="mt-auto pt-5">
        <CoachNote key={shot.id} className="animate-fade border-t border-line pt-4">
          {placementNote(ctx)}
        </CoachNote>
      </div>
    </Card>
  )
}
