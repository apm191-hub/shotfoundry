/** The ShotFoundry mark: a ball leaving on its arc. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <rect width="32" height="32" rx="8" fill="var(--color-volt)" />
      <path
        d="M6.5 24.5c3-9.5 8.5-14 14.5-13.5"
        fill="none"
        stroke="var(--color-on-volt)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle cx="23" cy="11.5" r="3.6" fill="var(--color-on-volt)" />
    </svg>
  )
}
