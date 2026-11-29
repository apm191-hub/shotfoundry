import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { ShotView } from '../components/shot/ShotView'
import type { Shot } from '../lib/shotModel'
import { useShots } from '../state/shotStore'

const address = (shot: Shot) => `/performance/shots/${shot.number}`

/** A step to the shot before or after. It is dimmed at either end of the log. */
function Step({ shot, label, icon: Icon }: { shot: Shot | undefined; label: string; icon: LucideIcon }) {
  const frame = 'grid size-10 place-items-center rounded-full border border-line'
  return shot ? (
    <Link
      to={address(shot)}
      replace
      aria-label={`${label}, number ${shot.number}`}
      title={label}
      className={`${frame} text-ink-2 transition-colors hover:border-line-strong hover:text-ink`}
    >
      <Icon aria-hidden className="size-5" />
    </Link>
  ) : (
    <span aria-hidden className={`${frame} text-ink-3 opacity-40`}>
      <Icon className="size-5" />
    </span>
  )
}

/** Any shot from the log, shown the same way as the latest one. */
export function ShotPage() {
  const { number } = useParams()
  const { shots } = useShots()
  const index = shots.findIndex((shot) => String(shot.number) === number)
  if (index < 0) return <Navigate to="/performance" replace />
  const shot = shots[index]

  return (
    <>
      <div className="mb-4 flex items-center justify-between sm:mb-5">
        <Link
          to="/performance"
          className="-ml-1.5 inline-flex min-h-9 items-center gap-1 rounded-full pr-3 pl-1 text-sm font-medium text-ink-2 transition-colors hover:text-ink"
        >
          <ChevronLeft aria-hidden className="size-4" />
          Performance
        </Link>
        <div className="flex gap-2">
          <Step shot={shots[index - 1]} label="Earlier shot" icon={ChevronLeft} />
          <Step shot={shots[index + 1]} label="Later shot" icon={ChevronRight} />
        </div>
      </div>
      {/* A fresh view per shot, so nothing carries over from the one before. */}
      <ShotView key={shot.id} shot={shot} eyebrow={`Shot No. ${shot.number} of ${shots.length}`} />
    </>
  )
}
