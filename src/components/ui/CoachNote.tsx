import { Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'

/** A line from the coach, marked so it reads as guidance rather than data. */
export function CoachNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cx('flex gap-2 text-sm leading-relaxed text-ink-2', className)}>
      <Sparkles aria-hidden className="mt-[0.2rem] size-3.5 shrink-0 text-volt" />
      <span>{children}</span>
    </p>
  )
}
