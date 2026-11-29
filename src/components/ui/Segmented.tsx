import { cx } from '../../lib/cx'

interface SegmentedProps<T extends string> {
  /** What the choice controls, for screen readers. */
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  className?: string
}

/** A row of mutually exclusive choices. */
export function Segmented<T extends string>({ label, options, value, onChange, className }: SegmentedProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cx('inline-flex rounded-full border border-line bg-bg/60 p-1', className)}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={cx(
              'min-h-9 flex-1 rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors',
              selected ? 'bg-ink text-bg' : 'text-ink-2 hover:text-ink',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
