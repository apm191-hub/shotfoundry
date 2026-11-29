import { Check, Share2, X } from 'lucide-react'
import { useState } from 'react'
import { formatRange, plural } from '../lib/format'
import { formatMetric } from '../lib/metrics'
import { shareRequest, shareUrl, type ShareRequest } from '../lib/share'
import { TRAJECTORY_LABEL, type Shot } from '../lib/shotModel'
import { useShots } from '../state/shotStore'
import { Segmented } from './ui/Segmented'
import { Modal } from './ui/Modal'

type Mode = 'latest' | 'recent'

const canNativeShare = () => typeof navigator.share === 'function'

async function writeClipboard(text: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return
    }
  } catch {
    // The page blocked the clipboard. The older copy path below still works in some browsers.
  }
  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.style.position = 'fixed'
  field.style.left = '-9999px'
  document.body.append(field)
  field.select()
  const copied = document.execCommand('copy')
  field.remove()
  if (!copied) throw new Error('copy failed')
}

function summary(shots: Shot[], mode: Mode, count: number): string {
  if (mode === 'latest') {
    const shot = shots[shots.length - 1]
    return `${formatMetric('velocity', shot.speedMph)} · ${formatMetric('launchAngle', shot.launchAngleDeg)} · ${TRAJECTORY_LABEL[shot.type].toLowerCase()}`
  }
  const window = shots.slice(-count)
  const span = formatRange(window[0].timestamp, window[window.length - 1].timestamp)
  return `${plural(window.length, 'shot')} · ${span}`
}

function ShareBody({ onClose }: { onClose: () => void }) {
  const { shots, anchorDay } = useShots()
  const [mode, setMode] = useState<Mode>('latest')
  const [count, setCount] = useState(10)
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false)

  const request: ShareRequest = shareRequest(shots, anchorDay, mode === 'latest' ? 1 : count)
  const line = summary(shots, mode, request.count)

  const copy = async () => {
    try {
      await writeClipboard(shareUrl(request))
      setFailed(false)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setFailed(true)
    }
  }

  const nativeShare = async () => {
    try {
      await navigator.share({ title: 'ShotFoundry', text: line, url: shareUrl(request) })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      await copy()
    }
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-4 px-6 pt-6 sm:px-8 sm:pt-7">
        <div>
          <h2 id="share-title" className="font-display text-2xl font-semibold tracking-tight">
            Share
          </h2>
          <p className="mt-1 text-sm text-ink-2">Send a link to this shot data. It opens in ShotFoundry.</p>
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

      <div className="px-6 pt-5 sm:px-8">
        <Segmented
          label="What to share"
          value={mode}
          onChange={setMode}
          className="flex w-full"
          options={[
            { value: 'latest', label: 'Latest shot' },
            { value: 'recent', label: 'Last shots' },
          ]}
        />

        {mode === 'recent' ? (
          <div className="mt-5">
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor="share-count" className="text-sm font-medium">
                Number of shots
              </label>
              <span className="figure text-2xl font-semibold">{request.count}</span>
            </div>
            <input
              id="share-count"
              type="range"
              min={1}
              max={100}
              value={request.count}
              onChange={(event) => setCount(Number(event.target.value))}
              className="mt-3 w-full accent-volt"
            />
            <div className="flex justify-between text-xs text-ink-3">
              <span>1</span>
              <span>100</span>
            </div>
          </div>
        ) : null}

        <p className="mt-5 rounded-2xl border border-line bg-bg/50 px-4 py-3 text-sm text-ink-2">{line}</p>
        <input
          readOnly
          value={shareUrl(request)}
          aria-label="Share link"
          onFocus={(event) => event.currentTarget.select()}
          className="mt-3 w-full truncate rounded-2xl border border-line bg-bg/50 px-4 py-3 text-sm text-ink-2 outline-none focus:border-line-strong"
        />
        {failed ? (
          <p role="alert" className="mt-3 text-xs text-down">
            The link could not be copied. Select it above and copy it yourself.
          </p>
        ) : null}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-line px-6 py-4 sm:px-8">
        {canNativeShare() ? (
          <button
            type="button"
            onClick={() => void nativeShare()}
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-ink-2 transition-colors hover:text-ink"
          >
            <Share2 aria-hidden className="size-4" />
            Share
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-volt px-5 text-sm font-semibold text-on-volt transition hover:bg-volt-deep active:scale-[0.98]"
        >
          {copied ? <Check aria-hidden className="size-4" strokeWidth={3} /> : null}
          {copied ? 'Link copied' : 'Copy link'}
        </button>
      </div>
    </div>
  )
}

/** Choose the latest shot or the last 1 to 100, then copy or share a link. */
export function ShareDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} labelledBy="share-title">
      <ShareBody onClose={onClose} />
    </Modal>
  )
}
