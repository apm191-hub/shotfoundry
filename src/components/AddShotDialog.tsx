import { Check, Lock, Video, X } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState, type DragEvent } from 'react'
import { analyzeShot, CONE_ORDER, type ConeClicks as ClickSet, type Pixel } from '../lib/analyze'
import { cx } from '../lib/cx'
import { formatNumber } from '../lib/format'
import type { Shot } from '../lib/shotModel'
import { ConeClicks } from './ConeClicks'
import { Modal } from './ui/Modal'

const STEPS = [
  'Syncing the two views',
  'Finding the ball in each frame',
  'Locating the ball in 3D',
  'Fitting the trajectory',
  'Measuring speed, force, and launch angle',
]

type Side = 'left' | 'right'

const SIDE_LABEL: Record<Side, string> = { left: 'Left view', right: 'Right view' }

const VIDEO_NAME = /\.(mp4|mov|m4v|webm|avi|mkv)$/i

const isVideo = (file: File) => file.type.startsWith('video/') || VIDEO_NAME.test(file.name)

function fileSize(bytes: number): string {
  if (bytes >= 1e9) return `${formatNumber(bytes / 1e9, 1)} GB`
  if (bytes >= 1e6) return `${formatNumber(bytes / 1e6, 1)} MB`
  return `${formatNumber(Math.max(1, bytes / 1e3))} KB`
}

/** A still from a local video. The file is read in place, through a temporary address that is released after use. */
function VideoStill({ file }: { file: File }) {
  const attach = useCallback(
    (video: HTMLVideoElement | null) => {
      if (!video) return
      const address = URL.createObjectURL(file)
      // Just past the start, where there is a frame to show.
      video.src = `${address}#t=0.1`
      return () => URL.revokeObjectURL(address)
    },
    [file],
  )
  return (
    <video ref={attach} muted playsInline preload="metadata" aria-hidden className="absolute inset-0 size-full object-cover" />
  )
}

interface ViewDropProps {
  side: Side
  file: File | null
  onFile: (file: File | null) => void
}

/** One camera view: drop a video on it, or click to browse. */
function ViewDrop({ side, file, onFile }: ViewDropProps) {
  const inputId = useId()
  const errorId = useId()
  const [over, setOver] = useState(false)
  const [rejected, setRejected] = useState<string | null>(null)
  const label = SIDE_LABEL[side]

  const take = (candidate: File | undefined) => {
    if (!candidate) return
    if (isVideo(candidate)) {
      setRejected(null)
      onFile(candidate)
    } else {
      setRejected(`${candidate.name} is not a video. Use an MP4 or MOV file.`)
    }
  }

  const handleDrop = (event: DragEvent) => {
    event.preventDefault()
    setOver(false)
    take(event.dataTransfer.files[0])
  }

  return (
    <div>
      <div className="relative">
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault()
            setOver(true)
          }}
          onDragLeave={() => setOver(false)}
          onDrop={handleDrop}
          className={cx(
            'relative flex aspect-[4/3] flex-col items-center justify-center overflow-hidden rounded-2xl border text-center transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-volt',
            file
              ? 'border-line-strong bg-black'
              : over
                ? 'border-dashed border-volt bg-volt/[0.07]'
                : 'border-dashed border-line-strong bg-raised/60 hover:border-volt/60 hover:bg-raised',
          )}
        >
          <input
            id={inputId}
            type="file"
            accept="video/*"
            className="sr-only"
            aria-describedby={rejected ? errorId : undefined}
            onChange={(event) => {
              take(event.target.files?.[0])
              // Let the same file be picked again after it is removed.
              event.target.value = ''
            }}
          />
          {file ? (
            <>
              <VideoStill file={file} />
              <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/30" />
              <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-volt py-0.5 pr-2 pl-1 text-xs font-semibold text-on-volt">
                <Check aria-hidden className="size-3.5" strokeWidth={3} />
                {label}
              </span>
              <span className="absolute inset-x-3 bottom-2.5 text-left">
                <span className="block truncate text-sm font-medium">{file.name}</span>
                <span className="block text-xs text-ink-2">{fileSize(file.size)}</span>
              </span>
            </>
          ) : (
            <>
              <span className="grid size-11 place-items-center rounded-full bg-white/[0.06] text-ink-2">
                <Video aria-hidden className="size-5" />
              </span>
              <span className="mt-3 font-display text-base font-semibold">{label}</span>
              <span className="mt-0.5 px-3 text-xs text-ink-3">
                <span className="pointer-coarse:hidden">Drop a video or browse</span>
                <span className="hidden pointer-coarse:inline">Tap to choose a video</span>
              </span>
            </>
          )}
        </label>
        {file ? (
          <button
            type="button"
            onClick={() => onFile(null)}
            aria-label={`Remove the ${label.toLowerCase()}`}
            className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-black/60 text-ink backdrop-blur transition-colors hover:bg-black/80"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>
      {rejected ? (
        <p id={errorId} role="alert" className="mt-2 text-xs text-down">
          {rejected}
        </p>
      ) : null}
    </div>
  )
}

/** The wait while a shot is analyzed. It stays up until the analyzer responds. */
function Analysis() {
  const [progress, setProgress] = useState(0)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const began = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      // Climbs toward 90% and holds there. The dialog closes when the shot arrives.
      setProgress((1 - Math.exp(-(now - began) / 12000)) * 0.9)
      frame = requestAnimationFrame(step)
    })
    const clock = window.setInterval(() => setTick((current) => current + 1), 4000)
    return () => {
      cancelAnimationFrame(frame)
      window.clearInterval(clock)
    }
  }, [])

  const active = tick % STEPS.length
  const radius = 52
  const circumference = 2 * Math.PI * radius

  return (
    <div className="flex flex-col items-center px-6 pt-10 pb-9 sm:px-8">
      <div className="relative grid size-36 place-items-center">
        <svg viewBox="0 0 120 120" aria-hidden className="absolute inset-0 -rotate-90">
          <circle cx="60" cy="60" r={radius} fill="none" stroke="var(--color-line)" strokeWidth="6" />
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="var(--color-volt)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
          />
        </svg>
        <p className="figure text-4xl font-semibold" aria-hidden>
          {Math.round(progress * 100)}
          <span className="ml-0.5 text-lg text-ink-3">%</span>
        </p>
      </div>

      <h2 id="add-shot-title" className="mt-6 font-display text-xl font-semibold tracking-tight">
        Analyzing your shot
      </h2>
      <p role="status" className="mt-1 text-sm text-ink-2">
        {STEPS[active]}…
      </p>

      <ol className="mt-7 w-full max-w-xs space-y-2.5">
        {STEPS.map((step, index) => {
          const done = index < active
          const current = index === active
          return (
            <li
              key={step}
              className={cx('flex items-center gap-3 text-sm transition-colors', done || current ? 'text-ink' : 'text-ink-3')}
            >
              <span
                className={cx(
                  'grid size-5 shrink-0 place-items-center rounded-full border transition-colors',
                  done ? 'border-volt bg-volt text-on-volt' : current ? 'border-volt' : 'border-line-strong',
                )}
              >
                {done ? <Check aria-hidden className="size-3" strokeWidth={3.5} /> : null}
                {current ? <span className="size-2 animate-pulse rounded-full bg-volt" /> : null}
              </span>
              {step}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

interface AddShotDialogProps {
  open: boolean
  onClose: () => void
  /** Called when the analysis has finished and the new shot should appear. */
  onAnalyzed: (shot: Shot) => void
  /** True when a shot added earlier will be replaced. */
  replaces: boolean
}

function AddShotBody({ onClose, onAnalyzed, replaces }: Omit<AddShotDialogProps, 'open'>) {
  const [files, setFiles] = useState<Record<Side, File | null>>({ left: null, right: null })
  const [clicks, setClicks] = useState<ClickSet>({ left: [], right: [] })
  const [stage, setStage] = useState<'files' | 'clicks' | 'analyzing'>('files')
  const [view, setView] = useState<Side>('left')
  const [error, setError] = useState<string | null>(null)
  const hintId = useId()
  const abort = useRef<AbortController | null>(null)

  useEffect(() => () => abort.current?.abort(), [])

  const missing = (['left', 'right'] as const).filter((side) => !files[side])
  const hint =
    missing.length === 2
      ? 'Attach both views to analyze the shot.'
      : missing.length === 1
        ? `Attach the ${missing[0]} view to analyze the shot.`
        : null

  const ready = clicks.left.length === CONE_ORDER.length && clicks.right.length === CONE_ORDER.length
  const fileFor = files[view]

  const run = () => {
    const left = files.left
    const right = files.right
    if (!left || !right || !ready) return
    const controller = new AbortController()
    abort.current = controller
    setError(null)
    setStage('analyzing')
    analyzeShot(left, right, clicks, controller.signal)
      .then((shot) => {
        if (!controller.signal.aborted) onAnalyzed(shot)
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted || (caught instanceof DOMException && caught.name === 'AbortError')) return
        setError(caught instanceof Error ? caught.message : 'The analyzer could not read this shot.')
        setStage('clicks')
      })
  }

  if (stage === 'analyzing') {
    return (
      <>
        <Analysis />
        <div className="border-t border-line px-6 py-4 text-center sm:px-8">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-full px-4 text-sm font-medium text-ink-2 transition-colors hover:text-ink"
          >
            Cancel
          </button>
        </div>
      </>
    )
  }

  if (stage === 'clicks' && fileFor) {
    const count = clicks[view].length
    const prompt =
      count < CONE_ORDER.length
        ? `${SIDE_LABEL[view]}: click ${count + 1} of 6, ${CONE_ORDER[count].toLowerCase()}.`
        : `${SIDE_LABEL[view]}: all six cones marked.`
    return (
      <div>
        <div className="flex items-start justify-between gap-4 px-6 pt-6 sm:px-8 sm:pt-7">
          <div>
            <h2 id="add-shot-title" className="font-display text-2xl font-semibold tracking-tight">
              Mark the cones
            </h2>
            <p className="mt-1 text-sm text-ink-2">{prompt}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mt-1 -mr-2 grid size-10 shrink-0 place-items-center rounded-full text-ink-2 transition-colors hover:bg-white/[0.06] hover:text-ink"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>

        <div className="flex gap-2 px-6 pt-4 sm:px-8">
          {(['left', 'right'] as const).map((side) => (
            <button
              key={side}
              type="button"
              onClick={() => setView(side)}
              className={cx(
                'min-h-9 rounded-full px-4 text-sm font-medium transition-colors',
                view === side ? 'bg-white/10 text-ink' : 'text-ink-2 hover:text-ink',
              )}
            >
              {SIDE_LABEL[side]} ({clicks[side].length}/6)
            </button>
          ))}
        </div>

        <div className="px-6 pt-4 sm:px-8">
          <ConeClicks
            key={view}
            file={fileFor}
            points={clicks[view]}
            onChange={(points: Pixel[]) => {
              setClicks((current) => ({ ...current, [view]: points }))
              if (points.length === CONE_ORDER.length) {
                const other: Side = view === 'left' ? 'right' : 'left'
                if (clicks[other].length < CONE_ORDER.length) setView(other)
              }
            }}
          />
        </div>

        {error ? (
          <p role="alert" className="px-6 pt-3 text-sm text-down sm:px-8">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-line px-6 py-4 sm:px-8">
          <button
            type="button"
            onClick={() => setClicks((current) => ({ ...current, [view]: current[view].slice(0, -1) }))}
            disabled={count === 0}
            className="min-h-11 rounded-full px-4 text-sm font-medium text-ink-2 transition-colors hover:text-ink disabled:text-ink-3"
          >
            Undo
          </button>
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              onClick={() => setStage('files')}
              className="min-h-11 rounded-full px-4 text-sm font-medium text-ink-2 transition-colors hover:text-ink"
            >
              Back
            </button>
            <button
              type="button"
              onClick={run}
              disabled={!ready}
              className="min-h-11 rounded-full bg-volt px-5 text-sm font-semibold text-on-volt transition hover:bg-volt-deep active:scale-[0.98] disabled:bg-raised disabled:text-ink-3"
            >
              Analyze shot
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (!missing.length) {
          setView('left')
          setStage('clicks')
        }
      }}
    >
      <div className="flex items-start justify-between gap-4 px-6 pt-6 sm:px-8 sm:pt-7">
        <div>
          <h2 id="add-shot-title" className="font-display text-2xl font-semibold tracking-tight">
            Add a shot
          </h2>
          <p className="mt-1 text-sm text-ink-2">Attach the left and right camera views of the same kick.</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mt-1 -mr-2 grid size-10 shrink-0 place-items-center rounded-full text-ink-2 transition-colors hover:bg-white/[0.06] hover:text-ink"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 px-6 pt-5 sm:gap-4 sm:px-8">
        {(['left', 'right'] as const).map((side) => (
          <ViewDrop
            key={side}
            side={side}
            file={files[side]}
            onFile={(file) => {
              setFiles((current) => ({ ...current, [side]: file }))
              setClicks((current) => ({ ...current, [side]: [] }))
            }}
          />
        ))}
      </div>

      <div className="space-y-1.5 px-6 pt-4 text-xs text-ink-3 sm:px-8">
        <p className="flex items-center gap-1.5">
          <Lock aria-hidden className="size-3.5 shrink-0" />
          Your videos stay on this device.
        </p>
        {replaces ? <p>This takes the place of the shot you added earlier.</p> : null}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-line px-6 py-4 sm:px-8">
        <p id={hintId} className="text-sm text-ink-2">
          {hint ?? 'Both views attached.'}
        </p>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-full px-4 text-sm font-medium text-ink-2 transition-colors hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={missing.length > 0}
            aria-describedby={hintId}
            className="min-h-11 rounded-full bg-volt px-5 text-sm font-semibold text-on-volt transition hover:bg-volt-deep active:scale-[0.98] disabled:bg-raised disabled:text-ink-3"
          >
            Mark the cones
          </button>
        </div>
      </div>
    </form>
  )
}

/** Attach the two camera views, wait for the analysis, and the new shot appears. */
export function AddShotDialog({ open, ...body }: AddShotDialogProps) {
  return (
    <Modal open={open} onClose={body.onClose} labelledBy="add-shot-title">
      <AddShotBody {...body} />
    </Modal>
  )
}
