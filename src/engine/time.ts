const MS_PER_HOUR = 3_600_000
const MS_PER_MINUTE = 60_000
const MS_PER_DAY = 86_400_000

export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function parseLocalDateTime(value: string): number {
  const trimmed = value.trim()
  const iso = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/,
  )
  if (iso) {
    const year = Number(iso[1])
    const month = Number(iso[2])
    const day = Number(iso[3])
    const hour = Number(iso[4] ?? '0')
    const minute = Number(iso[5] ?? '0')
    const second = Number(iso[6] ?? '0')
    return new Date(year, month - 1, day, hour, minute, second).getTime()
  }

  const us = trimmed.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM|am|pm)?)?$/,
  )
  if (us) {
    const month = Number(us[1])
    const day = Number(us[2])
    const year = Number(us[3])
    let hour = Number(us[4] ?? '0')
    const minute = Number(us[5] ?? '0')
    const second = Number(us[6] ?? '0')
    const meridiem = us[7]?.toUpperCase()
    if (meridiem === 'PM' && hour < 12) hour += 12
    if (meridiem === 'AM' && hour === 12) hour = 0
    return new Date(year, month - 1, day, hour, minute, second).getTime()
  }

  const parsed = Date.parse(trimmed)
  if (!Number.isNaN(parsed)) return parsed
  throw new Error(`Unrecognized date/time: ${value}`)
}

export function tryParseLocalDateTime(value: string | null | undefined): number | null {
  if (!value || !value.trim()) return null
  try {
    return parseLocalDateTime(value)
  } catch {
    return null
  }
}

export function formatDate(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function formatTime(ms: number): string {
  const d = new Date(ms)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function formatDateTime(ms: number): string {
  return `${formatDate(ms)} ${formatTime(ms)}`
}

export function startOfDay(ms: number): number {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

export function addDays(dateIso: string, days: number): string {
  const ms = parseLocalDateTime(`${dateIso}T00:00:00`)
  return formatDate(ms + days * MS_PER_DAY)
}

export function compareDate(a: string, b: string): number {
  return a.localeCompare(b)
}

export function hoursBetween(startMs: number, endMs: number): number {
  return (endMs - startMs) / MS_PER_HOUR
}

export function minutesBetween(startMs: number, endMs: number): number {
  return (endMs - startMs) / MS_PER_MINUTE
}

export function roundHours(hours: number): number {
  return Math.round(hours * 100) / 100
}

export function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100
}

export function weekStartFor(dateIso: string, weekStartsOn: number): string {
  const ms = parseLocalDateTime(`${dateIso}T00:00:00`)
  const day = new Date(ms).getDay()
  const delta = (day - weekStartsOn + 7) % 7
  return formatDate(ms - delta * MS_PER_DAY)
}

export function eachDateInclusive(start: string, end: string): string[] {
  const dates: string[] = []
  let cursor = start
  while (compareDate(cursor, end) <= 0) {
    dates.push(cursor)
    cursor = addDays(cursor, 1)
  }
  return dates
}

export function combineDateAndTime(dateIso: string, timeValue: string): string {
  const time = timeValue.trim()
  if (!time) return ''
  if (time.includes('T') || /^\d{4}-\d{2}-\d{2}/.test(time) || /^\d{1,2}\/\d{1,2}\/\d{4}/.test(time)) {
    const ms = parseLocalDateTime(time)
    return `${formatDate(ms)}T${formatTime(ms)}:00`
  }

  const twelve = time.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM|am|pm)$/)
  if (twelve) {
    let hour = Number(twelve[1])
    const minute = Number(twelve[2])
    const meridiem = twelve[4].toUpperCase()
    if (meridiem === 'PM' && hour < 12) hour += 12
    if (meridiem === 'AM' && hour === 12) hour = 0
    return `${normalizeDate(dateIso)}T${pad2(hour)}:${pad2(minute)}:00`
  }

  const twentyFour = time.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
  if (twentyFour) {
    return `${normalizeDate(dateIso)}T${pad2(Number(twentyFour[1]))}:${pad2(Number(twentyFour[2]))}:00`
  }

  const ms = parseLocalDateTime(`${normalizeDate(dateIso)} ${time}`)
  return `${formatDate(ms)}T${formatTime(ms)}:00`
}

export function normalizeDate(value: string): string {
  const ms = parseLocalDateTime(value.includes('T') || value.includes(' ') ? value : `${value}T00:00:00`)
  return formatDate(ms)
}

export function splitIntervalByDay(
  startMs: number,
  endMs: number,
): Array<{ date: string; startMs: number; endMs: number }> {
  const parts: Array<{ date: string; startMs: number; endMs: number }> = []
  let cursor = startMs
  while (cursor < endMs) {
    const dayStart = startOfDay(cursor)
    const nextDay = dayStart + MS_PER_DAY
    const sliceEnd = Math.min(endMs, nextDay)
    parts.push({ date: formatDate(cursor), startMs: cursor, endMs: sliceEnd })
    cursor = sliceEnd
  }
  return parts
}

export { MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE }
