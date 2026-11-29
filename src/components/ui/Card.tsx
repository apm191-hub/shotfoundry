import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../../lib/cx'

export const CARD = 'rounded-3xl border border-line bg-surface shadow-[inset_0_1px_0_rgb(255_255_255/0.035)]'

export function Card({ className, ...props }: ComponentProps<'section'>) {
  return <section className={cx(CARD, className)} {...props} />
}

interface CardHeadingProps {
  title: string
  /** Shown under the title in quieter text. */
  detail?: ReactNode
  /** Controls that sit opposite the title. */
  action?: ReactNode
  id?: string
}

export function CardHeading({ title, detail, action, id }: CardHeadingProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h2 id={id} className="font-display text-lg font-semibold tracking-tight">
          {title}
        </h2>
        {detail ? <p className="mt-0.5 text-sm text-ink-3">{detail}</p> : null}
      </div>
      {action}
    </div>
  )
}
