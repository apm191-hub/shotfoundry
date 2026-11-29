import { Footprints, Target, Zap, type LucideIcon } from 'lucide-react'
import { cx } from '../../lib/cx'
import { plural } from '../../lib/format'
import { recommendations, type RecommendationTag, type ShotContext } from '../../lib/insights'
import { CARD } from '../ui/Card'

const TAG_STYLE: Record<RecommendationTag, { icon: LucideIcon; color: string }> = {
  Power: { icon: Zap, color: 'var(--color-velocity)' },
  Technique: { icon: Footprints, color: 'var(--color-angle)' },
  Placement: { icon: Target, color: 'var(--color-volt)' },
}

/** What to work on next, from this shot and the ones before it. */
export function Recommendations({ ctx }: { ctx: ShotContext }) {
  const advice = recommendations(ctx)

  return (
    <section aria-labelledby="advice-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="advice-title" className="font-display text-2xl font-semibold tracking-tight">
          For your next rep
        </h2>
        <p className="text-sm text-ink-3">
          {ctx.prior.length
            ? `From this shot and the ${plural(ctx.prior.length, 'shot')} before it`
            : 'From this shot'}
        </p>
      </div>

      <ul key={ctx.shot.id} className={cx('mt-4 grid gap-3 sm:gap-4', advice.length > 1 && 'md:grid-cols-3')}>
        {advice.map((item, index) => {
          const { icon: Icon, color } = TAG_STYLE[item.tag]
          return (
            <li
              key={item.tag}
              className={cx(CARD, 'relative animate-rise overflow-hidden p-5 sm:p-6')}
              style={{ animationDelay: `${index * 70}ms` }}
            >
              <span aria-hidden className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, ${color}, transparent 70%)` }} />
              <p className="eyebrow flex items-center gap-2" style={{ color }}>
                <Icon aria-hidden className="size-4" />
                {item.tag}
              </p>
              <h3 className="mt-3 font-display text-xl leading-snug font-semibold tracking-tight">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-2">{item.body}</p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
