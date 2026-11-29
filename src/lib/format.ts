/** Dates and numbers as the interface prints them. */

const LOCALE = 'en-US'

const dayFormat = new Intl.DateTimeFormat(LOCALE, { month: 'short', day: 'numeric' })
const weekdayFormat = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', month: 'short', day: 'numeric' })
const longDateFormat = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat(LOCALE, { hour: 'numeric', minute: '2-digit' })
const monthFormat = new Intl.DateTimeFormat(LOCALE, { month: 'short' })

/** "Nov 29" */
export const formatDay = (time: number) => dayFormat.format(time)

/** "Sun, Nov 29" */
export const formatWeekday = (time: number) => weekdayFormat.format(time)

/** "Sunday, November 29, 2026" */
export const formatLongDate = (time: number) => longDateFormat.format(time)

/** "2:41 PM" */
export const formatTime = (time: number) => timeFormat.format(time)

/** "Nov 23 – 29", or "Oct 31 – Nov 29" across months. */
export function formatRange(start: number, end: number): string {
  const a = new Date(start)
  const b = new Date(end)
  if (a.getTime() === b.getTime()) return formatDay(start)
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) {
    return `${monthFormat.format(a)} ${a.getDate()} – ${b.getDate()}`
  }
  return `${formatDay(start)} – ${formatDay(end)}`
}

/** "Today", "Yesterday", or "5 days ago", counted in calendar days. */
export function relativeDay(time: number, now: number = Date.now()): string {
  const day = (value: number) => {
    const date = new Date(value)
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  }
  const days = Math.round((day(now) - day(time)) / 86_400_000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return `${days} days ago`
}

/** A number with thousands separators and a fixed count of decimals. */
export function formatNumber(value: number, decimals = 0): string {
  return value.toLocaleString(LOCALE, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

/** A change with its sign spelled out: "+3.1" or "−3.1". */
export function formatSigned(value: number, decimals = 0): string {
  const rounded = Number(value.toFixed(decimals))
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : ''
  return `${sign}${formatNumber(Math.abs(rounded), decimals)}`
}

/** "1st", "2nd", "3rd", "11th". */
export function ordinal(value: number): string {
  const tens = value % 100
  if (tens >= 11 && tens <= 13) return `${value}th`
  const suffix = ['th', 'st', 'nd', 'rd'][value % 10] ?? 'th'
  return `${value}${suffix}`
}

export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`
