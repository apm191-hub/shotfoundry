import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ShotView } from '../components/shot/ShotView'
import { ZONES } from '../lib/field'
import { formatDay, formatTime, plural } from '../lib/format'
import { formatMetric } from '../lib/metrics'
import { parseShareParams, resolveShare } from '../lib/share'
import { TRAJECTORY_LABEL, type Shot } from '../lib/shotModel'
import { ShotStoreContext, type ShotStore } from '../state/shotStore'
import { cx } from '../lib/cx'

function BrokenLink() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <h1 className="font-display text-3xl font-semibold tracking-tight">This share link is incomplete</h1>
      <p className="mt-3 text-ink-2">Ask for a new link, or go back to your own shots.</p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-full bg-volt px-5 text-sm font-semibold text-on-volt"
      >
        Your shots
      </Link>
    </div>
  )
}

/** The shots a link names, shown without saving them to this browser. */
export default function SharePage() {
  const [params] = useSearchParams()
  const request = parseShareParams(params)
  const shared = useMemo(() => (request ? resolveShare(request) : null), [request])
  const [picked, setPicked] = useState<string | null>(null)

  if (!request || !shared) return <BrokenLink />

  const selected = shared.focus.find((shot) => shot.id === picked) ?? shared.focus[shared.focus.length - 1]
  const store: ShotStore = {
    history: shared.shots.filter((shot) => shot.source === 'history'),
    added: shared.shots.find((shot) => shot.source === 'upload') ?? null,
    shots: shared.shots,
    latest: shared.shots[shared.shots.length - 1],
    anchorDay: request.anchor,
    addShot: () => selected,
    removeAddedShot: () => {},
  }

  return (
    <ShotStoreContext value={store}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-2">
          {shared.focus.length === 1 ? 'A shared shot.' : `${plural(shared.focus.length, 'shared shot')}.`} Not saved to
          your log.
        </p>
        <Link to="/" className="text-sm font-medium text-ink-2 transition-colors hover:text-ink">
          Your shots
        </Link>
      </div>

      {shared.focus.length > 1 ? (
        <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
          {shared.focus
            .slice()
            .reverse()
            .map((shot) => (
              <ShotChip key={shot.id} shot={shot} selected={shot.id === selected.id} onSelect={() => setPicked(shot.id)} />
            ))}
        </div>
      ) : null}

      <ShotView key={selected.id} shot={selected} eyebrow={`Shared shot · No. ${selected.number}`} />
    </ShotStoreContext>
  )
}

function ShotChip({ shot, selected, onSelect }: { shot: Shot; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cx(
        'shrink-0 rounded-2xl border px-3 py-2 text-left transition-colors',
        selected ? 'border-volt/50 bg-volt/10' : 'border-line bg-surface hover:border-line-strong',
      )}
    >
      <span className="block text-xs text-ink-3">
        {formatDay(shot.timestamp)} · {formatTime(shot.timestamp)}
      </span>
      <span className="mt-0.5 block text-sm font-semibold">{formatMetric('velocity', shot.speedMph)}</span>
      <span className="block text-xs text-ink-2">
        {formatMetric('launchAngle', shot.launchAngleDeg)} · {TRAJECTORY_LABEL[shot.type]} · {ZONES[shot.zone].label}
      </span>
    </button>
  )
}
