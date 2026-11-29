import { X } from 'lucide-react'
import { formatTime, relativeDay } from '../lib/format'
import { useShots } from '../state/shotStore'
import { Modal } from './ui/Modal'

const FACTS = [
  {
    title: 'The 100 logged shots are generated.',
    body: 'They follow a fixed ruleset for speed, flight, and placement, and are the same for every visitor.',
  },
  {
    title: 'Adding videos returns a generated shot.',
    body: 'It is not measured from your videos. The videos never leave your browser.',
  },
  {
    title: 'Coach notes are written by rules.',
    body: 'Each one is worked out from the numbers on screen, not by a language model.',
  },
]

/** What a visitor should know about where the numbers come from. */
export function AboutDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { added, removeAddedShot } = useShots()

  return (
    <Modal open={open} onClose={onClose} labelledBy="about-title">
      <div className="px-6 pt-6 pb-6 sm:px-8 sm:pt-7 sm:pb-7">
        <div className="flex items-start justify-between gap-4">
          <h2 id="about-title" className="font-display text-2xl font-semibold tracking-tight">
            This preview runs on sample data
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mt-1 -mr-2 grid size-10 shrink-0 place-items-center rounded-full text-ink-2 transition-colors hover:bg-white/[0.06] hover:text-ink"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-ink-2">
          ShotFoundry measures a shot from two camera views of the same kick. The tracking model is still in
          development, so this preview shows how the app will work using data that stands in for it.
        </p>

        <ul className="mt-5 space-y-3">
          {FACTS.map((fact) => (
            <li key={fact.title} className="rounded-2xl border border-line bg-raised/50 px-4 py-3">
              <p className="text-sm font-semibold">{fact.title}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-ink-2">{fact.body}</p>
            </li>
          ))}
        </ul>

        {added ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <p className="text-sm text-ink-2">
              You added shot {added.number} {relativeDay(added.timestamp).toLowerCase()} at{' '}
              {formatTime(added.timestamp)}.
            </p>
            <button
              type="button"
              onClick={() => {
                removeAddedShot()
                onClose()
              }}
              className="min-h-10 rounded-full border border-line-strong px-4 text-sm font-medium transition-colors hover:border-ink-3 hover:bg-white/[0.04]"
            >
              Remove added shot
            </button>
          </div>
        ) : null}
      </div>
    </Modal>
  )
}
