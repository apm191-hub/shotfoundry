import { cx } from '../../lib/cx'
import { ZONE_LIST } from '../../lib/field'
import { placementSplit, placementSummary, zoneShares } from '../../lib/insights'
import type { Shot } from '../../lib/shotModel'
import { GoalMap } from '../GoalMap'
import { SplitBar } from '../SplitBar'
import { Card, CardHeading } from '../ui/Card'
import { CoachNote } from '../ui/CoachNote'

/** Where every shot crossed the goal line. */
export function ShotMapCard({ shots, latest, className }: { shots: Shot[]; latest: Shot; className?: string }) {
  const shares = zoneShares(shots)
  const split = placementSplit(shares, latest.zone)
  const description = `The goal as the shooter sees it, with every shot marked where it crossed the line. Share of shots by zone: ${ZONE_LIST.map(
    (zone) => `${zone.label.toLowerCase()} ${Math.round(shares[zone.id])}%`,
  ).join(', ')}.`

  return (
    <Card className={cx('flex flex-col p-5 sm:p-6', className)} aria-labelledby="shot-map-title">
      <CardHeading id="shot-map-title" title="Shot map" detail={`Where your ${shots.length} shots crossed the line`} />
      <GoalMap shares={shares} dots={shots} highlight={latest} description={description} className="mt-6" />
      <ul aria-hidden className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.6875rem] text-ink-3">
        <li className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-white/55" />
          Each shot
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-volt" />
          Latest shot
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-2 w-3.5 rounded-sm bg-volt/40" />
          Share of shots
        </li>
      </ul>

      <div className="mt-5 space-y-4 border-t border-line pt-4">
        <SplitBar label="Side" parts={split.side} />
        <SplitBar label="Height" parts={split.height} />
      </div>

      <div className="mt-auto pt-5">
        <CoachNote className="border-t border-line pt-4">{placementSummary(shots)}</CoachNote>
      </div>
    </Card>
  )
}
