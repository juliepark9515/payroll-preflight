import {
  CA_DAILY_DT_AFTER,
  CA_DAILY_OT_AFTER,
  WEEKLY_OT_THRESHOLD,
} from './constants'
import type { DayHours, HourBuckets, WeekAllocation } from './types'
import { addDays, roundHours, weekStartFor } from './time'

function emptyBuckets(): HourBuckets {
  return { regularHours: 0, otHours: 0, dtHours: 0 }
}

export function allocateFederalWeek(hoursWorked: number): HourBuckets {
  const hours = Math.max(0, hoursWorked)
  if (hours <= WEEKLY_OT_THRESHOLD) {
    return { regularHours: hours, otHours: 0, dtHours: 0 }
  }
  return {
    regularHours: WEEKLY_OT_THRESHOLD,
    otHours: hours - WEEKLY_OT_THRESHOLD,
    dtHours: 0,
  }
}

export function allocateCaliforniaDay(
  hoursWorked: number,
  isSeventhConsecutiveDay: boolean,
): HourBuckets {
  const hours = Math.max(0, hoursWorked)
  if (isSeventhConsecutiveDay) {
    return {
      regularHours: 0,
      otHours: Math.min(hours, CA_DAILY_OT_AFTER),
      dtHours: Math.max(0, hours - CA_DAILY_OT_AFTER),
    }
  }
  return {
    regularHours: Math.min(hours, CA_DAILY_OT_AFTER),
    otHours: Math.min(Math.max(0, hours - CA_DAILY_OT_AFTER), CA_DAILY_DT_AFTER - CA_DAILY_OT_AFTER),
    dtHours: Math.max(0, hours - CA_DAILY_DT_AFTER),
  }
}

export function seventhConsecutiveDates(days: DayHours[], weekStart: string): Set<string> {
  const worked = new Set(days.filter((day) => day.hoursWorked > 0).map((day) => day.date))
  const seventh = new Set<string>()
  let streak = 0
  for (let i = 0; i < 7; i += 1) {
    const date = addDays(weekStart, i)
    if (worked.has(date)) {
      streak += 1
      if (streak === 7) seventh.add(date)
    } else {
      streak = 0
    }
  }
  return seventh
}

export function allocateCaliforniaWeek(
  days: DayHours[],
  weekStart: string,
): WeekAllocation {
  const seventh = seventhConsecutiveDates(days, weekStart)
  const daily = emptyBuckets()
  let hoursWorked = 0

  for (const day of days) {
    hoursWorked += day.hoursWorked
    const buckets = allocateCaliforniaDay(day.hoursWorked, seventh.has(day.date))
    daily.regularHours += buckets.regularHours
    daily.otHours += buckets.otHours
    daily.dtHours += buckets.dtHours
  }

  let regularHours = daily.regularHours
  let otHours = daily.otHours
  if (regularHours > WEEKLY_OT_THRESHOLD) {
    const weeklyOt = regularHours - WEEKLY_OT_THRESHOLD
    regularHours -= weeklyOt
    otHours += weeklyOt
  }

  return {
    weekStart,
    hoursWorked: roundHours(hoursWorked),
    regularHours: roundHours(regularHours),
    otHours: roundHours(otHours),
    dtHours: roundHours(daily.dtHours),
    seventhDayDates: [...seventh],
  }
}

export function groupDaysByWeek(days: DayHours[], weekStartsOn: number): Map<string, DayHours[]> {
  const weeks = new Map<string, DayHours[]>()
  for (const day of days) {
    const weekStart = weekStartFor(day.date, weekStartsOn)
    const list = weeks.get(weekStart) ?? []
    list.push(day)
    weeks.set(weekStart, list)
  }
  return weeks
}

export function allocateFederalWeekFromDays(days: DayHours[], weekStart: string): WeekAllocation {
  const hoursWorked = days.reduce((sum, day) => sum + day.hoursWorked, 0)
  const buckets = allocateFederalWeek(hoursWorked)
  return {
    weekStart,
    hoursWorked: roundHours(hoursWorked),
    regularHours: roundHours(buckets.regularHours),
    otHours: roundHours(buckets.otHours),
    dtHours: 0,
    seventhDayDates: [],
  }
}
