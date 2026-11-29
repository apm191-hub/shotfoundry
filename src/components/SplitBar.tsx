import { cx } from '../lib/cx'
import type { SharePart } from '../lib/insights'

/** How shots split three ways, with one part picked out. */
export function SplitBar({ label, parts }: { label: string; parts: SharePart[] }) {
  return (
    <div>
      <p className="text-xs text-ink-3">{label}</p>
      <div aria-hidden className="mt-2 flex h-2 gap-0.5">
        {parts.map((part) => (
          <span
            key={part.name}
            className={cx('min-w-1 rounded-full', part.hit ? 'bg-volt' : 'bg-white/15')}
            style={{ flexGrow: part.share, flexBasis: 0 }}
          />
        ))}
      </div>
      <ul className="mt-2 grid grid-cols-3 text-xs">
        {parts.map((part, index) => (
          <li
            key={part.name}
            className={cx(
              part.hit ? 'font-semibold text-ink' : 'text-ink-3',
              index === 1 && 'text-center',
              index === 2 && 'text-right',
            )}
          >
            {part.name} <span className="tabular-nums">{Math.round(part.share)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
