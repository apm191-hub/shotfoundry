import { RotateCcw } from 'lucide-react'
import { lazy, Suspense, useCallback, useRef, useState } from 'react'
import { cx } from '../../lib/cx'
import { formatNumber } from '../../lib/format'
import { trajectoryNote } from '../../lib/insights'
import { MPH_TO_MS, type PathPoint, type Shot } from '../../lib/shotModel'
import { Card, CardHeading } from '../ui/Card'
import { CoachNote } from '../ui/CoachNote'
import { Segmented } from '../ui/Segmented'
import { SceneBoundary } from './SceneBoundary'
import { TrajectoryProfile } from './TrajectoryProfile'
import { CAMERA_VIEWS, marksPeak, REPLAY_SPEED, type CameraView } from './trajectoryViews'

// The 3D code is large, so it loads on its own after the page is up.
const TrajectoryScene = lazy(() => import('./TrajectoryScene'))

/** Whether this browser can draw the 3D scene. The test context is released straight away. */
function webglAvailable(): boolean {
  const context = document.createElement('canvas').getContext('webgl2')
  context?.getExtension('WEBGL_lose_context')?.loseContext()
  return context !== null
}

const meters = (value: number, decimals: number) => `${formatNumber(value, decimals)} m`

/** Facts about the flight, shown under the map. */
function flightFacts(shot: Shot): { label: string; value: string }[] {
  const facts = [
    { label: 'Distance', value: meters(shot.distanceM, 1) },
    { label: 'Flight time', value: `${formatNumber(shot.flightTimeS, 2)} s` },
  ]
  if (shot.bounces.length) {
    const first = Math.hypot(shot.bounces[0].x - shot.start.x, shot.bounces[0].y - shot.start.y)
    facts.push({ label: 'First touch', value: meters(first, 1) }, { label: 'Skips', value: String(shot.bounces.length) })
  } else {
    facts.push(
      { label: 'Peak height', value: meters(shot.apex.z, 2) },
      { label: 'Height at the line', value: meters(shot.entry.z, 2) },
    )
  }
  return facts
}

/** The shot's flight over the pitch in 3D, with a slow-motion replay. */
export function TrajectoryMap({ shot, className }: { shot: Shot; className?: string }) {
  const [view, setView] = useState<CameraView>('wide')
  const [replay, setReplay] = useState(0)
  // Turns false for good if the scene fails after starting, which takes its controls away too.
  const [canRender3d, setCanRender3d] = useState(webglAvailable)
  const dropTo2d = useCallback(() => setCanRender3d(false), [])
  const time = useRef<HTMLSpanElement>(null)
  const speed = useRef<HTMLSpanElement>(null)
  const height = useRef<HTMLSpanElement>(null)

  // Written straight to the page: these change on every frame of the replay.
  const showFrame = useCallback((state: PathPoint) => {
    if (time.current) time.current.textContent = formatNumber(state.t, 2)
    if (speed.current) speed.current.textContent = formatNumber(state.speed / MPH_TO_MS, 1)
    if (height.current) height.current.textContent = formatNumber(state.z, 2)
  }, [])

  const peak = useRef<HTMLParagraphElement>(null)
  // The label is plain page content, moved to wherever the top of the arc is drawn.
  const placePeak = useCallback((left: number, top: number, reached: boolean) => {
    if (!peak.current) return
    peak.current.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px) translate(-50%, -50%)`
    peak.current.style.opacity = reached ? '1' : '0'
  }, [])

  const profile = <TrajectoryProfile shot={shot} />

  return (
    <Card className={cx('flex flex-col overflow-hidden', className)} aria-labelledby="trajectory-title">
      <div className="p-5 pb-0 sm:p-6 sm:pb-0">
        <CardHeading
          id="trajectory-title"
          title={canRender3d ? '3D trajectory' : 'Trajectory'}
          detail={canRender3d ? 'Drag to look around' : 'Side view'}
          action={
            canRender3d ? <Segmented label="Camera view" options={CAMERA_VIEWS} value={view} onChange={setView} /> : null
          }
        />
      </div>

      <div className="relative mt-4 h-[19rem] overflow-hidden sm:h-[26rem] lg:h-[28rem]">
        <div className="absolute inset-0 bg-[radial-gradient(70%_80%_at_50%_45%,rgb(198_241_53/0.05),transparent_70%)]" />
        {canRender3d ? (
          <SceneBoundary fallback={profile} onFail={dropTo2d}>
            <Suspense fallback={<div aria-hidden className="skeleton absolute inset-0" />}>
              <TrajectoryScene shot={shot} view={view} replay={replay} onFrame={showFrame} onPeak={placePeak} />
            </Suspense>
          </SceneBoundary>
        ) : (
          profile
        )}

        {canRender3d ? (
          <>
            {marksPeak(shot) ? (
              // Shown once the replay reaches the top of the arc. The same figure is in the list below.
              <p
                key={shot.id}
                ref={peak}
                aria-hidden
                className="pointer-events-none absolute top-0 left-0 rounded-full border border-white/15 bg-black/70 px-2 py-0.5 text-[0.6875rem] font-medium whitespace-nowrap opacity-0 backdrop-blur transition-opacity duration-300"
              >
                Peak {formatNumber(shot.apex.z, 2)} m
              </p>
            ) : null}
            <dl className="pointer-events-none absolute bottom-3 left-3 flex gap-4 rounded-2xl border border-white/10 bg-black/55 px-3.5 py-2 backdrop-blur-md sm:bottom-4 sm:left-4">
              {(
                [
                  ['Time', time, formatNumber(shot.flightTimeS, 2), 's'],
                  ['Speed', speed, formatNumber(shot.path[shot.path.length - 1].speed / MPH_TO_MS, 1), 'mph'],
                  ['Height', height, formatNumber(shot.entry.z, 2), 'm'],
                ] as const
              ).map(([label, ref, settled, unit]) => (
                <div key={label}>
                  <dt className="text-[0.625rem] font-semibold tracking-[0.12em] text-ink-3 uppercase">{label}</dt>
                  <dd className="figure text-sm font-medium">
                    <span ref={ref}>{settled}</span>
                    <span className="ml-1 text-xs text-ink-3">{unit}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <button
              type="button"
              onClick={() => setReplay((count) => count + 1)}
              className="absolute right-3 bottom-3 flex min-h-10 items-center gap-2 rounded-full border border-white/10 bg-black/55 px-3.5 text-sm font-medium backdrop-blur-md transition-colors hover:bg-black/75 sm:right-4 sm:bottom-4"
            >
              <RotateCcw aria-hidden className="size-4" />
              Replay
            </button>
          </>
        ) : null}
      </div>

      <div className="space-y-4 p-5 sm:p-6">
        <CoachNote key={shot.id} className="animate-fade">
          {trajectoryNote(shot)}
        </CoachNote>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 sm:grid-cols-4">
          {flightFacts(shot).map((fact) => (
            <div key={fact.label}>
              <dt className="text-xs text-ink-3">{fact.label}</dt>
              <dd className="figure mt-0.5 text-lg font-medium">{fact.value}</dd>
            </div>
          ))}
        </dl>
        {canRender3d ? (
          <p className="text-xs text-ink-3">The replay runs at {formatNumber(REPLAY_SPEED * 100)}% of real speed.</p>
        ) : null}
      </div>
    </Card>
  )
}
