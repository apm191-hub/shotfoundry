import { useCallback, useEffect, useRef, type PointerEvent } from 'react'
import type { Pixel } from '../lib/analyze'

interface ConeClicksProps {
  file: File
  points: Pixel[]
  onChange: (points: Pixel[]) => void
}

interface Frame {
  image: HTMLCanvasElement
  width: number
  height: number
}

/** The first frame of one camera, with the six cone clicks mapped back to raw pixels. */
export function ConeClicks({ file, points, onChange }: ConeClicksProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frameRef = useRef<Frame | null>(null)
  const pointsRef = useRef(points)
  useEffect(() => {
    pointsRef.current = points
  }, [points])

  const paint = useCallback(() => {
    const canvas = canvasRef.current
    const frame = frameRef.current
    if (!canvas || !frame) return
    const bounds = canvas.getBoundingClientRect()
    if (bounds.width < 2 || bounds.height < 2) return
    const ratio = window.devicePixelRatio || 1
    canvas.width = Math.round(bounds.width * ratio)
    canvas.height = Math.round(bounds.height * ratio)
    const context = canvas.getContext('2d')
    if (!context) return
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, bounds.width, bounds.height)
    const scale = Math.min(bounds.width / frame.width, bounds.height / frame.height)
    const drawnWidth = frame.width * scale
    const drawnHeight = frame.height * scale
    const offsetX = (bounds.width - drawnWidth) / 2
    const offsetY = (bounds.height - drawnHeight) / 2
    context.drawImage(frame.image, offsetX, offsetY, drawnWidth, drawnHeight)
    pointsRef.current.forEach((point, index) => {
      const x = offsetX + point[0] * scale
      const y = offsetY + point[1] * scale
      context.beginPath()
      context.fillStyle = '#c6f135'
      context.arc(x, y, 7, 0, Math.PI * 2)
      context.fill()
      context.fillStyle = '#111'
      context.font = '700 11px sans-serif'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText(String(index + 1), x, y + 0.5)
    })
  }, [])

  useEffect(() => {
    const video = document.createElement('video')
    const address = URL.createObjectURL(file)
    video.preload = 'auto'
    video.muted = true
    video.playsInline = true
    video.src = address
    let cancelled = false

    const capture = () => {
      if (cancelled || !video.videoWidth) return
      const image = document.createElement('canvas')
      image.width = video.videoWidth
      image.height = video.videoHeight
      image.getContext('2d')?.drawImage(video, 0, 0)
      frameRef.current = { image, width: video.videoWidth, height: video.videoHeight }
      paint()
    }

    video.addEventListener('loadeddata', () => {
      if (video.currentTime === 0) capture()
      else video.currentTime = 0
    })
    video.addEventListener('seeked', capture)

    const observer = new ResizeObserver(() => paint())
    if (canvasRef.current) observer.observe(canvasRef.current)
    return () => {
      cancelled = true
      observer.disconnect()
      URL.revokeObjectURL(address)
      video.src = ''
    }
  }, [file, paint])

  useEffect(() => {
    paint()
  }, [paint, points])

  const addPoint = (event: PointerEvent<HTMLCanvasElement>) => {
    if (points.length >= 6) return
    const canvas = canvasRef.current
    const frame = frameRef.current
    if (!canvas || !frame) return
    const bounds = canvas.getBoundingClientRect()
    const scale = Math.min(bounds.width / frame.width, bounds.height / frame.height)
    const offsetX = (bounds.width - frame.width * scale) / 2
    const offsetY = (bounds.height - frame.height * scale) / 2
    const x = (event.clientX - bounds.left - offsetX) / scale
    const y = (event.clientY - bounds.top - offsetY) / scale
    if (x < 0 || y < 0 || x > frame.width || y > frame.height) return
    onChange([...points, [x, y]])
  }

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={addPoint}
      className="aspect-[4/3] w-full cursor-crosshair rounded-2xl bg-black"
      aria-label="First frame. Click the six cones in order."
    />
  )
}
