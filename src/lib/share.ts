/**
 * A share link reproduces shots without a server.
 *
 * History is fixed by the day it is anchored to. An added shot is the measured
 * record, shortened so the link can carry it. The link also says how many of
 * the most recent shots to show.
 */

import { generateHistory, startOfDay } from './history'
import type { Shot } from './shotModel'
import { isShot } from './shotRecord'

export const SHARE_MIN = 1
export const SHARE_MAX = 100

export interface ShareUpload {
  shot: Shot
}

export interface ShareRequest {
  /** How many of the most recent shots the link shows, from 1 to 100. */
  count: number
  /** The day the logged history is counted back from. */
  anchor: Date
  /** Present when the shared shots include the one added from videos. */
  upload: ShareUpload | null
}

const SHARE_PATH_POINTS = 40

/** The measured shot, if this row came from the two videos. */
export function uploadOf(shot: Shot): ShareUpload | null {
  if (shot.source !== 'upload') return null
  return { shot }
}

function shorten(shot: Shot): Shot {
  if (shot.path.length <= SHARE_PATH_POINTS) return shot
  const last = shot.path.length - 1
  const picked = new Set<number>([0, last])
  for (let index = 1; index < SHARE_PATH_POINTS - 1; index += 1) {
    picked.add(Math.round((last * index) / (SHARE_PATH_POINTS - 1)))
  }
  const path = [...picked].sort((left, right) => left - right).map((index) => shot.path[index])
  return { ...shot, path }
}

function encodeShot(shot: Shot): string {
  const bytes = new TextEncoder().encode(JSON.stringify(shorten(shot)))
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decodeShot(value: string): Shot | null {
  try {
    const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes))
    return isShot(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function formatAnchor(day: Date): string {
  const anchor = startOfDay(day)
  const month = String(anchor.getMonth() + 1).padStart(2, '0')
  const date = String(anchor.getDate()).padStart(2, '0')
  return `${anchor.getFullYear()}${month}${date}`
}

function parseAnchor(value: string): Date | null {
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const date = Number(match[3])
  const day = new Date(year, month - 1, date)
  if (day.getFullYear() !== year || day.getMonth() !== month - 1 || day.getDate() !== date) return null
  return day
}

function parseUpload(value: string | null): ShareUpload | null | undefined {
  if (!value) return null
  if (!value.startsWith('m.')) return undefined
  const shot = decodeShot(value.slice(2))
  return shot ? { shot } : undefined
}

/** The link's request for the most recent `count` shots in the log. */
export function shareRequest(shots: readonly Shot[], anchor: Date, count: number): ShareRequest {
  const safe = Math.min(SHARE_MAX, Math.max(SHARE_MIN, Math.round(count)))
  const window = shots.slice(-safe)
  return { count: safe, anchor: startOfDay(anchor), upload: window.reduce<ShareUpload | null>((found, shot) => found ?? uploadOf(shot), null) }
}

/** Hash path, including its query, for a request. */
export function shareHash(request: ShareRequest): string {
  const params = new URLSearchParams()
  params.set('n', String(request.count))
  params.set('a', formatAnchor(request.anchor))
  if (request.upload) params.set('u', `m.${encodeShot(request.upload.shot)}`)
  return `/share?${params.toString()}`
}

/** Absolute link a person can send. Uses the page it is built on. */
export function shareUrl(request: ShareRequest): string {
  const url = new URL(window.location.href)
  url.search = ''
  url.hash = shareHash(request)
  return url.toString()
}

/** Reads a share link's query. Returns null when it is missing or damaged. */
export function parseShareParams(params: URLSearchParams): ShareRequest | null {
  const count = Number(params.get('n'))
  const anchor = parseAnchor(params.get('a') ?? '')
  const upload = parseUpload(params.get('u'))
  if (!Number.isInteger(count) || count < SHARE_MIN || count > SHARE_MAX || !anchor || upload === undefined) return null
  return { count, anchor, upload }
}

export interface SharedShots {
  /** The whole log the shared shots belong to, oldest first. */
  shots: Shot[]
  /** The shots the link actually shares, oldest first. */
  focus: Shot[]
}

/** Rebuilds the shots a link names. Nothing is written to the visitor's log. */
export function resolveShare(request: ShareRequest): SharedShots {
  const history = generateHistory(request.anchor)
  const added = request.upload ? request.upload.shot : null
  const shots = added ? [...history, added] : history
  return { shots, focus: shots.slice(-request.count) }
}
