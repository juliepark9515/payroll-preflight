import type { DayHours, MealBreak, Punch, ResolvedShift, WorkSegment } from './types'
import {
  formatDate,
  hoursBetween,
  minutesBetween,
  splitIntervalByDay,
  tryParseLocalDateTime,
} from './time'

function mealInterval(
  meal: MealBreak,
  clockInMs: number,
  clockOutMs: number,
): { startMs: number; endMs: number } | null {
  if (meal.start && meal.end) {
    const startMs = tryParseLocalDateTime(meal.start)
    const endMs = tryParseLocalDateTime(meal.end)
    if (startMs == null || endMs == null || endMs <= startMs) return null
    return {
      startMs: Math.max(startMs, clockInMs),
      endMs: Math.min(endMs, clockOutMs),
    }
  }
  if (meal.minutes <= 0) return null
  const span = clockOutMs - clockInMs
  const mealMs = meal.minutes * 60_000
  if (mealMs >= span) return { startMs: clockInMs, endMs: clockOutMs }
  const mid = clockInMs + span / 2
  return { startMs: mid - mealMs / 2, endMs: mid + mealMs / 2 }
}

function subtractMeals(
  clockInMs: number,
  clockOutMs: number,
  meals: MealBreak[],
): WorkSegment[] {
  const blocks = meals
    .map((meal) => mealInterval(meal, clockInMs, clockOutMs))
    .filter((block): block is { startMs: number; endMs: number } => block != null)
    .sort((a, b) => a.startMs - b.startMs)

  const merged: Array<{ startMs: number; endMs: number }> = []
  for (const block of blocks) {
    const last = merged[merged.length - 1]
    if (last && block.startMs <= last.endMs) {
      last.endMs = Math.max(last.endMs, block.endMs)
    } else {
      merged.push({ ...block })
    }
  }

  const segments: WorkSegment[] = []
  let cursor = clockInMs
  for (const block of merged) {
    if (block.startMs > cursor) {
      segments.push({ startMs: cursor, endMs: block.startMs })
    }
    cursor = Math.max(cursor, block.endMs)
  }
  if (cursor < clockOutMs) {
    segments.push({ startMs: cursor, endMs: clockOutMs })
  }
  return segments
}

export function resolveShift(punch: Punch): ResolvedShift {
  const clockInMs = tryParseLocalDateTime(punch.clockIn)
  let clockOutMs = tryParseLocalDateTime(punch.clockOut)

  if (clockInMs != null && clockOutMs != null && clockOutMs <= clockInMs) {
    clockOutMs += 24 * 60 * 60 * 1000
  }

  const complete = clockInMs != null && clockOutMs != null && clockOutMs > clockInMs
  const mealMinutes = punch.meals.reduce((sum, meal) => sum + Math.max(0, meal.minutes), 0)
  const unpaidMealMinutes = punch.meals
    .filter((meal) => meal.minutes >= 20)
    .reduce((sum, meal) => sum + meal.minutes, 0)

  if (!complete || clockInMs == null || clockOutMs == null) {
    return {
      punch,
      complete: false,
      clockInMs,
      clockOutMs,
      spanHours: 0,
      mealMinutes,
      unpaidMealMinutes,
      hoursWorked: 0,
      workDate: punch.date,
      segments: [],
    }
  }

  const segments = subtractMeals(clockInMs, clockOutMs, punch.meals.filter((m) => m.minutes >= 20))
  const hoursWorked = segments.reduce((sum, seg) => sum + hoursBetween(seg.startMs, seg.endMs), 0)

  return {
    punch,
    complete: true,
    clockInMs,
    clockOutMs,
    spanHours: hoursBetween(clockInMs, clockOutMs),
    mealMinutes,
    unpaidMealMinutes,
    hoursWorked,
    workDate: punch.date || formatDate(clockInMs),
    segments,
  }
}

export function hoursByCalendarDate(shift: ResolvedShift): Map<string, number> {
  const map = new Map<string, number>()
  if (!shift.complete) return map
  for (const segment of shift.segments) {
    for (const part of splitIntervalByDay(segment.startMs, segment.endMs)) {
      map.set(part.date, (map.get(part.date) ?? 0) + hoursBetween(part.startMs, part.endMs))
    }
  }
  return map
}

export function groupDays(shifts: ResolvedShift[]): DayHours[] {
  const byDate = new Map<string, DayHours>()

  const ensure = (date: string): DayHours => {
    const existing = byDate.get(date)
    if (existing) return existing
    const created: DayHours = {
      date,
      hoursWorked: 0,
      spanStartMs: null,
      spanEndMs: null,
      mealCountAtLeast30: 0,
      mealMinutes: 0,
      shifts: [],
    }
    byDate.set(date, created)
    return created
  }

  for (const shift of shifts) {
    if (!shift.complete || shift.clockInMs == null || shift.clockOutMs == null) continue
    const day = ensure(shift.workDate)
    day.shifts.push(shift)
    day.mealMinutes += shift.mealMinutes
    day.mealCountAtLeast30 += shift.punch.meals.filter((meal) => meal.minutes >= 30).length
    day.spanStartMs =
      day.spanStartMs == null ? shift.clockInMs : Math.min(day.spanStartMs, shift.clockInMs)
    day.spanEndMs =
      day.spanEndMs == null ? shift.clockOutMs : Math.max(day.spanEndMs, shift.clockOutMs)

    const allocated = hoursByCalendarDate(shift)
    for (const [date, hours] of allocated) {
      const target = ensure(date)
      target.hoursWorked += hours
      if (!target.shifts.includes(shift)) target.shifts.push(shift)
    }
  }

  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function mealDurationMinutes(meal: MealBreak): number {
  if (meal.start && meal.end) {
    const startMs = tryParseLocalDateTime(meal.start)
    const endMs = tryParseLocalDateTime(meal.end)
    if (startMs != null && endMs != null && endMs > startMs) {
      return minutesBetween(startMs, endMs)
    }
  }
  return meal.minutes
}
