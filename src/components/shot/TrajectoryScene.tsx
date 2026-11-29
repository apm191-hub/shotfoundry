import { Line, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ComponentRef } from 'react'
import { DoubleSide, PerspectiveCamera, Vector3, type Mesh } from 'three'
import { BALL, FIELD, GOAL, START_RADIUS, ZONES, type ZoneId } from '../../lib/field'
import { indexAt, stateAt, type PathPoint, type Shot } from '../../lib/shotModel'
import { marksPeak, REPLAY_SPEED, type CameraView } from './trajectoryViews'

type Point = [number, number, number]
type LineRef = ComponentRef<typeof Line>

const VOLT = '#c6f135'
const CHALK = '#f3f5f8'
const TURF = ['#173529', '#132c22']
const BOARD = '#0c1813'

/** Seconds the ball waits on its spot before a replay starts. */
const LEAD_IN_S = 0.45
const POST_RADIUS = 0.06
/** How far above the top of the arc its label floats, in meters. */
const PEAK_LABEL_LIFT = 0.42

const FIELD_OF_VIEW = 34

/** The dark board the pitch sits on, as a margin around it in meters. */
const APRON = { side: 0.6, behindGoal: 1.6 }

/** A tracker position (x across, y toward the goal, z up) in scene coordinates (y up, z toward the shooter). */
const toScene = (x: number, y: number, z: number) => new Vector3(x, z, FIELD.depth / 2 - y)

const BOARD_CORNERS = [-1, 1].flatMap((side) => [
  toScene(side * (FIELD.halfWidth + APRON.side), -APRON.side, 0),
  toScene(side * (FIELD.halfWidth + APRON.side), FIELD.depth + APRON.behindGoal, 0),
])
const FAR_CORNERS = [BOARD_CORNERS[1], BOARD_CORNERS[3]]
const CROSSBAR_ENDS = [-1, 1].map((side) => toScene(side * (GOAL.halfWidth + POST_RADIUS), GOAL.y, GOAL.height + 0.12))
/** Room above the pitch for the highest arcs. */
const HEADROOM = toScene(0, 8.5, 3.1)

interface Shot3dView {
  /** Where the camera looks, in scene coordinates. */
  target: Vector3
  /** Direction from the target to the camera. Its distance is fitted to the canvas. */
  from: Vector3
  /** Points that must stay in frame. */
  keep: Vector3[]
}

const VIEWS: Record<CameraView, Shot3dView> = {
  wide: {
    target: new Vector3(-0.7, -0.5, -0.3),
    from: new Vector3(9.7, 8, 14.3),
    keep: [...BOARD_CORNERS, ...CROSSBAR_ENDS, HEADROOM],
  },
  side: {
    target: new Vector3(0, 0.8, -0.5),
    from: new Vector3(17, 2, 0),
    keep: [...BOARD_CORNERS, ...CROSSBAR_ENDS, HEADROOM],
  },
  top: {
    target: new Vector3(0, 0, -0.5),
    from: new Vector3(0, 21, 0.1),
    keep: BOARD_CORNERS,
  },
  behind: {
    target: new Vector3(0, 0.2, -2),
    from: new Vector3(0, 3.4, 15),
    keep: [toScene(-1.6, -0.2, 0), toScene(1.6, -0.2, 0), ...FAR_CORNERS, ...CROSSBAR_ENDS, HEADROOM],
  },
}

/** How much of the canvas the scene may fill, as a share of the half-width and half-height. */
const SAFE = { x: 0.93, top: 0.86, bottom: 0.9 }

const probe = new PerspectiveCamera(FIELD_OF_VIEW)
const projected = new Vector3()

/** The closest camera spot along a view's direction that keeps its points in frame. */
function cameraSpot(view: Shot3dView, aspect: number): Vector3 {
  probe.aspect = aspect
  probe.updateProjectionMatrix()
  const inFrame = (scale: number) => {
    probe.position.copy(view.from).multiplyScalar(scale).add(view.target)
    probe.lookAt(view.target)
    probe.updateMatrixWorld()
    return view.keep.every((point) => {
      projected.copy(point).project(probe)
      return projected.z < 1 && Math.abs(projected.x) <= SAFE.x && projected.y <= SAFE.top && projected.y >= -SAFE.bottom
    })
  }
  let near = 0.2
  let far = 6
  for (let step = 0; step < 20; step += 1) {
    const middle = (near + far) / 2
    if (inFrame(middle)) far = middle
    else near = middle
  }
  return view.from.clone().multiplyScalar(far).add(view.target)
}

interface Controls {
  target: Vector3
  /** The element the controls listen on. */
  domElement: HTMLElement | null
  update: () => void
}

/** Moves the camera to the chosen view, and lets the visitor turn the scene by dragging. */
function CameraRig({ view }: { view: CameraView }) {
  const camera = useThree((state) => state.camera)
  const controls = useThree((state) => state.controls) as unknown as Controls | null
  const invalidate = useThree((state) => state.invalidate)
  const aspect = useThree((state) => state.size.width / state.size.height)
  const destination = useRef<{ position: Vector3; target: Vector3 } | null>(null)
  const placed = useRef(false)

  useEffect(() => {
    destination.current = { target: VIEWS[view].target, position: cameraSpot(VIEWS[view], aspect) }
    invalidate()
    // Also runs when the controls arrive, so the first placement is not missed.
  }, [view, aspect, invalidate, controls])

  useEffect(() => {
    // Orbit controls claim every touch on their element. Hand vertical swipes back so the page still scrolls.
    controls?.domElement?.style.setProperty('touch-action', 'pan-y')
  }, [controls])

  useFrame((_, delta) => {
    const goal = destination.current
    if (!goal || !controls) return
    // The first placement is immediate. Later ones glide.
    const ease = placed.current ? 1 - Math.exp(-7 * Math.min(delta, 0.05)) : 1
    camera.position.lerp(goal.position, ease)
    controls.target.lerp(goal.target, ease)
    if (camera.position.distanceTo(goal.position) < 0.02) {
      camera.position.copy(goal.position)
      controls.target.copy(goal.target)
      destination.current = null
      placed.current = true
    } else {
      invalidate()
    }
    controls.update()
  })

  return (
    <OrbitControls
      makeDefault
      enablePan={false}
      enableZoom={false}
      enableDamping
      dampingFactor={0.12}
      rotateSpeed={0.6}
      minPolarAngle={0.04}
      maxPolarAngle={Math.PI / 2 - 0.04}
      onStart={() => {
        // A drag takes over from a glide in progress.
        destination.current = null
        placed.current = true
      }}
    />
  )
}

const OUTLINE: Point[] = [
  [-FIELD.halfWidth, 0, 0.01],
  [FIELD.halfWidth, 0, 0.01],
  [FIELD.halfWidth, FIELD.depth, 0.01],
  [-FIELD.halfWidth, FIELD.depth, 0.01],
  [-FIELD.halfWidth, 0, 0.01],
]

/** The half circle every shot starts inside. */
const LAUNCH_ARC: Point[] = Array.from({ length: 41 }, (_, index) => {
  const bearing = (Math.PI * index) / 40
  return [START_RADIUS * Math.cos(bearing), START_RADIUS * Math.sin(bearing), 0.01]
})

const BANDS = 10
const BAND_DEPTH = FIELD.depth / BANDS

const BOARD_DEPTH = FIELD.depth + APRON.side + APRON.behindGoal

function Pitch() {
  return (
    <group>
      <mesh position={[0, BOARD_DEPTH / 2 - APRON.side, -0.02]}>
        <planeGeometry args={[FIELD.width + 2 * APRON.side, BOARD_DEPTH]} />
        <meshBasicMaterial color={BOARD} />
      </mesh>
      {Array.from({ length: BANDS }, (_, band) => (
        <mesh key={band} position={[0, (band + 0.5) * BAND_DEPTH, 0]}>
          <planeGeometry args={[FIELD.width, BAND_DEPTH]} />
          <meshBasicMaterial color={TURF[band % 2]} />
        </mesh>
      ))}
      <Line points={OUTLINE} color={CHALK} lineWidth={1.5} transparent opacity={0.5} />
      <Line points={LAUNCH_ARC} color={CHALK} lineWidth={1.2} transparent opacity={0.35} />
    </group>
  )
}

const NET_DEPTH = 1.3
const NET_BACK_HEIGHT = 2

/** Line segments for a net that slopes down from the crossbar to a lower back panel. */
function buildNet(): Float32Array {
  const left = -GOAL.halfWidth
  const right = GOAL.halfWidth
  const front = GOAL.y
  const back = GOAL.y + NET_DEPTH
  const segments: number[] = []
  const add = (from: Point, to: Point) => segments.push(...from, ...to)
  const columns = 24
  const rows = 8
  const slices = 4

  for (let column = 0; column <= columns; column += 1) {
    const x = left + ((right - left) * column) / columns
    add([x, back, 0], [x, back, NET_BACK_HEIGHT])
    add([x, back, NET_BACK_HEIGHT], [x, front, GOAL.height])
  }
  for (let row = 0; row <= rows; row += 1) {
    const share = row / rows
    add([left, back, NET_BACK_HEIGHT * share], [right, back, NET_BACK_HEIGHT * share])
    for (const x of [left, right]) add([x, front, GOAL.height * share], [x, back, NET_BACK_HEIGHT * share])
  }
  for (let slice = 1; slice <= slices; slice += 1) {
    const share = slice / slices
    const y = front + NET_DEPTH * share
    const top = GOAL.height + (NET_BACK_HEIGHT - GOAL.height) * share
    if (slice < slices) add([left, y, top], [right, y, top])
    for (const x of [left, right]) add([x, y, 0], [x, y, top])
  }
  return new Float32Array(segments)
}

/** The two inner lines each way that split the goal mouth into nine zones. */
function buildZoneLines(): Float32Array {
  const segments: number[] = []
  for (const share of [1 / 3, 2 / 3]) {
    const x = -GOAL.halfWidth + GOAL.width * share
    const z = GOAL.height * share
    segments.push(x, GOAL.y, 0, x, GOAL.y, GOAL.height)
    segments.push(-GOAL.halfWidth, GOAL.y, z, GOAL.halfWidth, GOAL.y, z)
  }
  return new Float32Array(segments)
}

const NET = buildNet()
const ZONE_LINES = buildZoneLines()

function Goal({ zone: zoneId }: { zone: ZoneId }) {
  const zone = ZONES[zoneId]
  const postHeight = GOAL.height + 2 * POST_RADIUS

  return (
    <group>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * (GOAL.halfWidth + POST_RADIUS), GOAL.y, postHeight / 2]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[POST_RADIUS, POST_RADIUS, postHeight, 16]} />
          <meshBasicMaterial color={CHALK} />
        </mesh>
      ))}
      <mesh position={[0, GOAL.y, GOAL.height + POST_RADIUS]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[POST_RADIUS, POST_RADIUS, GOAL.width + 4 * POST_RADIUS, 16]} />
        <meshBasicMaterial color={CHALK} />
      </mesh>

      <lineSegments>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[NET, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color={CHALK} transparent opacity={0.13} />
      </lineSegments>
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[ZONE_LINES, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color={CHALK} transparent opacity={0.3} />
      </lineSegments>

      {/* The zone this shot finished in. */}
      <mesh
        position={[(zone.xMin + zone.xMax) / 2, GOAL.y + 0.02, (zone.zMin + zone.zMax) / 2]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[zone.xMax - zone.xMin, zone.zMax - zone.zMin]} />
        <meshBasicMaterial color={VOLT} transparent opacity={0.17} side={DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  )
}

interface FlightProps {
  shot: Shot
  replay: number
  onFrame: (state: PathPoint, finished: boolean) => void
  onPeak: (left: number, top: number, reached: boolean) => void
}

/** The ball and the path it draws, replayed in slow motion. */
function Flight({ shot, replay, onFrame, onPeak }: FlightProps) {
  const invalidate = useThree((state) => state.invalidate)
  /** Seconds of flight shown so far. Negative while the ball waits on its spot. */
  const clock = useRef(0)
  const settled = useRef(false)
  const peakReached = useRef(false)
  const path = useRef<LineRef>(null)
  const glow = useRef<LineRef>(null)
  const trace = useRef<LineRef>(null)
  const ball = useRef<Mesh>(null)
  const ballShadow = useRef<Mesh>(null)
  const entryRing = useRef<Mesh>(null)
  const bounceRings = useRef<(Mesh | null)[]>([])

  const points = useMemo(() => shot.path.map((point): Point => [point.x, point.y, point.z]), [shot])
  const groundPoints = useMemo(() => shot.path.map((point): Point => [point.x, point.y, 0.02]), [shot])

  /** When the ball reaches each bounce, and the peak of its flight. */
  const moments = useMemo(() => {
    const timeAt = (y: number) => shot.path.find((point) => point.y >= y)?.t ?? shot.flightTimeS
    return { bounces: shot.bounces.map((bounce) => timeAt(bounce.y)), peak: timeAt(shot.apex.y) }
  }, [shot])

  const showPeak = marksPeak(shot)
  /** Where the peak label floats: just above the top of the arc. */
  const labelSpot = useMemo(() => toScene(shot.apex.x, shot.apex.y, shot.apex.z + PEAK_LABEL_LIFT), [shot])

  const lastReplay = useRef(replay)
  useEffect(() => {
    // With reduced motion on, a shot opens on its finished flight. Pressing Replay still plays it: that is a request.
    const asked = replay !== lastReplay.current
    lastReplay.current = replay
    const still = !asked && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    clock.current = still ? shot.flightTimeS : -LEAD_IN_S * REPLAY_SPEED
    settled.current = false
    invalidate()
  }, [shot, replay, invalidate])

  useFrame((_, delta) => {
    if (settled.current) return
    clock.current = Math.min(shot.flightTimeS, clock.current + Math.min(delta, 0.05) * REPLAY_SPEED)
    const time = Math.max(0, clock.current)
    const finished = clock.current >= shot.flightTimeS
    const state = stateAt(shot.path, time)

    ball.current?.position.set(state.x, state.y, state.z)
    ballShadow.current?.position.set(state.x, state.y, 0.03)
    const drawn = indexAt(shot.path, time)
    for (const line of [path, glow, trace]) {
      if (line.current) line.current.geometry.instanceCount = drawn
    }
    bounceRings.current.forEach((ring, index) => {
      if (ring) ring.visible = time >= moments.bounces[index]
    })
    if (entryRing.current) entryRing.current.visible = finished
    peakReached.current = time >= moments.peak

    onFrame(state, finished)
    if (finished) settled.current = true
    else invalidate()
  })

  // Runs on every drawn frame, so the label follows the arc while the camera moves.
  useFrame(({ camera, size }) => {
    if (!showPeak) return
    camera.updateMatrixWorld()
    projected.copy(labelSpot).project(camera)
    onPeak(((projected.x + 1) / 2) * size.width, ((1 - projected.y) / 2) * size.height, peakReached.current)
  })

  return (
    <group>
      <mesh position={[shot.start.x, shot.start.y, 0.025]}>
        <ringGeometry args={[0.17, 0.21, 40]} />
        <meshBasicMaterial color={CHALK} transparent opacity={0.55} />
      </mesh>

      <Line ref={trace} points={groundPoints} color="#000000" lineWidth={3} transparent opacity={0.38} depthWrite={false} />
      <Line ref={glow} points={points} color={VOLT} lineWidth={11} transparent opacity={0.16} depthWrite={false} />
      <Line ref={path} points={points} color={VOLT} lineWidth={3.2} />

      {shot.bounces.map((bounce, index) => (
        <mesh
          key={index}
          ref={(mesh) => {
            bounceRings.current[index] = mesh
          }}
          position={[bounce.x, bounce.y, 0.035]}
        >
          <ringGeometry args={[0.1, 0.16, 32]} />
          <meshBasicMaterial color={CHALK} transparent opacity={0.75} />
        </mesh>
      ))}

      {showPeak ? (
        <Line
          points={[
            [shot.apex.x, shot.apex.y, 0.03],
            [shot.apex.x, shot.apex.y, shot.apex.z],
          ]}
          color={CHALK}
          lineWidth={1}
          transparent
          opacity={0.4}
          dashed
          dashSize={0.07}
          gapSize={0.07}
        />
      ) : null}

      <mesh ref={entryRing} position={[shot.entry.x, GOAL.y - 0.01, shot.entry.z]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.2, 0.26, 48]} />
        <meshBasicMaterial color={VOLT} side={DoubleSide} />
      </mesh>

      <mesh ref={ballShadow} position={[shot.start.x, shot.start.y, 0.03]}>
        <circleGeometry args={[BALL.radius * 1.15, 24]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.45} depthWrite={false} />
      </mesh>
      <mesh ref={ball} position={[shot.start.x, shot.start.y, shot.start.z]}>
        <sphereGeometry args={[BALL.radius, 32, 24]} />
        <meshStandardMaterial color="#ffffff" roughness={0.4} />
      </mesh>
    </group>
  )
}

export interface TrajectorySceneProps {
  shot: Shot
  view: CameraView
  /** Change this to replay the flight from the start. */
  replay: number
  /** Called on every frame of a replay with where the ball is. */
  onFrame: (state: PathPoint, finished: boolean) => void
  /**
   * Called on every drawn frame of a shot with a marked peak: where its label
   * belongs, in pixels from the top left of the scene, and whether the ball has got there.
   */
  onPeak: (left: number, top: number, reached: boolean) => void
}

/** The pitch, the goal, and one shot's flight, in 3D. */
export default function TrajectoryScene({ shot, view, replay, onFrame, onPeak }: TrajectorySceneProps) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ fov: FIELD_OF_VIEW, near: 0.1, far: 200 }}
      gl={{ antialias: true, alpha: true }}
    >
      <ambientLight intensity={1.5} />
      <directionalLight position={[5, 12, 8]} intensity={1.6} />
      <CameraRig view={view} />
      {/* Inside this group, positions use the tracker's axes: x across, y toward the goal, z up. */}
      <group position={[0, 0, FIELD.depth / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <Pitch />
        <Goal zone={shot.zone} />
        <Flight shot={shot} replay={replay} onFrame={onFrame} onPeak={onPeak} />
      </group>
    </Canvas>
  )
}
