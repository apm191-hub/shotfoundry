/**
 * The pitch, in the tracker's coordinates.
 *
 * x runs across the box from -5 to 5 m, y runs from the back line (0) to the
 * goal line (11 m), and z is height. The goal is centered on the goal line.
 */

export const FIELD = { width: 10, depth: 11, halfWidth: 5 } as const

export const GOAL = { width: 7.32, height: 2.44, halfWidth: 3.66, y: 11 } as const

export const BALL = { radius: 0.11, massKg: 0.43 } as const

/** Every shot starts within this distance of the midpoint of the back line. */
export const START_RADIUS = 1

export type ZoneRow = 'upper' | 'middle' | 'lower'
export type ZoneCol = 'left' | 'middle' | 'right'

export type ZoneId =
  | 'upper-left'
  | 'upper-middle'
  | 'upper-right'
  | 'middle-left'
  | 'center'
  | 'middle-right'
  | 'lower-left'
  | 'lower-middle'
  | 'lower-right'

export interface Zone {
  id: ZoneId
  row: ZoneRow
  col: ZoneCol
  label: string
  xMin: number
  xMax: number
  zMin: number
  zMax: number
}

const COL_WIDTH = GOAL.width / 3
const ROW_HEIGHT = GOAL.height / 3

const ROWS: ZoneRow[] = ['upper', 'middle', 'lower']
const COLS: ZoneCol[] = ['left', 'middle', 'right']

const ZONE_NAMES: Record<ZoneRow, Record<ZoneCol, { id: ZoneId; label: string }>> = {
  upper: {
    left: { id: 'upper-left', label: 'Upper left' },
    middle: { id: 'upper-middle', label: 'Upper middle' },
    right: { id: 'upper-right', label: 'Upper right' },
  },
  middle: {
    left: { id: 'middle-left', label: 'Middle left' },
    middle: { id: 'center', label: 'Center' },
    right: { id: 'middle-right', label: 'Middle right' },
  },
  lower: {
    left: { id: 'lower-left', label: 'Lower left' },
    middle: { id: 'lower-middle', label: 'Lower middle' },
    right: { id: 'lower-right', label: 'Lower right' },
  },
}

/** Zones in reading order: top row first, left to right, as the shooter sees the goal. */
export const ZONE_LIST: Zone[] = ROWS.flatMap((row, rowIndex) =>
  COLS.map((col, colIndex) => ({
    ...ZONE_NAMES[row][col],
    row,
    col,
    xMin: -GOAL.halfWidth + colIndex * COL_WIDTH,
    xMax: -GOAL.halfWidth + (colIndex + 1) * COL_WIDTH,
    zMin: GOAL.height - (rowIndex + 1) * ROW_HEIGHT,
    zMax: GOAL.height - rowIndex * ROW_HEIGHT,
  })),
)

export const ZONES = Object.fromEntries(ZONE_LIST.map((zone) => [zone.id, zone])) as Record<ZoneId, Zone>

/** The zone a ball center falls in on the goal plane, or null if it misses the goal mouth. */
export function zoneAt(x: number, z: number): ZoneId | null {
  if (Math.abs(x) > GOAL.halfWidth || z < 0 || z > GOAL.height) return null
  const col = Math.min(2, Math.floor((x + GOAL.halfWidth) / COL_WIDTH))
  const row = Math.min(2, Math.floor((GOAL.height - z) / ROW_HEIGHT))
  return ZONE_NAMES[ROWS[row]][COLS[col]].id
}

/**
 * Where the 100 logged shots finish, in percent. This is the nine-zone penalty
 * heatmap guide.
 */
export const HISTORY_ZONE_SHARE: Record<ZoneId, number> = {
  'upper-left': 8.33,
  'middle-left': 8.33,
  'lower-left': 25,
  'upper-middle': 2.78,
  center: 8.33,
  'lower-middle': 8.33,
  'upper-right': 11.11,
  'middle-right': 11.11,
  'lower-right': 16.67,
}

/**
 * Where a newly added shot finishes, in percent. A new shot is always a low
 * arch, so only the middle and lower rows appear. The six figures add to
 * 93.77, so they are applied as relative weights.
 */
export const NEW_SHOT_ZONE_SHARE: Partial<Record<ZoneId, number>> = {
  'middle-left': 16.33,
  'lower-left': 25,
  center: 11.11,
  'lower-middle': 8.33,
  'middle-right': 16.33,
  'lower-right': 16.67,
}
