import { useEffect, useRef, useState } from 'react'

const DURATION_MS = 800

/** A figure that rolls to its new value when the value changes. */
export function AnimatedNumber({ value, format }: { value: number; format: (value: number) => string }) {
  const [shown, setShown] = useState(value)
  const current = useRef(value)

  useEffect(() => {
    const from = current.current
    if (from === value) return
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : DURATION_MS
    const began = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const progress = duration ? Math.min(1, (now - began) / duration) : 1
      const eased = 1 - (1 - progress) ** 3
      current.current = from + (value - from) * eased
      setShown(current.current)
      if (progress < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value])

  return (
    <>
      <span aria-hidden>{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  )
}
