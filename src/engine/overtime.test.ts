import { describe, expect, it } from 'vitest'
import {
  allocateCaliforniaDay,
  allocateCaliforniaWeek,
  allocateFederalWeek,
  seventhConsecutiveDates,
} from './overtime'
import type { DayHours } from './types'

function day(date: string, hoursWorked: number): DayHours {
  return {
    date,
    hoursWorked,
    spanStartMs: null,
    spanEndMs: null,
    mealCountAtLeast30: 1,
    mealMinutes: 30,
    shifts: [],
  }
}

describe('federal weekly overtime', () => {
  it('pays straight time at or under 40 hours', () => {
    expect(allocateFederalWeek(40)).toEqual({ regularHours: 40, otHours: 0, dtHours: 0 })
    expect(allocateFederalWeek(36.5)).toEqual({ regularHours: 36.5, otHours: 0, dtHours: 0 })
  })

  it('pays 1.5x for hours over 40 in a workweek', () => {
    expect(allocateFederalWeek(44)).toEqual({ regularHours: 40, otHours: 4, dtHours: 0 })
  })
})

describe('California daily overtime', () => {
  it('pays 1.5x after 8 hours and 2.0x after 12 hours', () => {
    expect(allocateCaliforniaDay(8, false)).toEqual({ regularHours: 8, otHours: 0, dtHours: 0 })
    expect(allocateCaliforniaDay(9.5, false)).toEqual({ regularHours: 8, otHours: 1.5, dtHours: 0 })
    expect(allocateCaliforniaDay(13.5, false)).toEqual({ regularHours: 8, otHours: 4, dtHours: 1.5 })
  })

  it('pays 7th consecutive day premiums instead of ordinary daily overtime', () => {
    expect(allocateCaliforniaDay(8, true)).toEqual({ regularHours: 0, otHours: 8, dtHours: 0 })
    expect(allocateCaliforniaDay(10, true)).toEqual({ regularHours: 0, otHours: 8, dtHours: 2 })
  })
})

describe('California weekly overtime without pyramiding', () => {
  it('converts 6x8 straight-time weeks into 8 hours of weekly overtime', () => {
    const days = [
      day('2026-12-06', 8),
      day('2026-12-07', 8),
      day('2026-12-08', 8),
      day('2026-12-09', 8),
      day('2026-12-10', 8),
      day('2026-12-11', 8),
    ]
    const week = allocateCaliforniaWeek(days, '2026-12-06')
    expect(week.regularHours).toBe(40)
    expect(week.otHours).toBe(8)
    expect(week.dtHours).toBe(0)
  })

  it('does not recount daily overtime toward the weekly 40-hour trigger', () => {
    const days = [
      day('2026-12-07', 9),
      day('2026-12-08', 9),
      day('2026-12-09', 9),
      day('2026-12-10', 9),
      day('2026-12-11', 9),
    ]
    const week = allocateCaliforniaWeek(days, '2026-12-06')
    expect(week.regularHours).toBe(40)
    expect(week.otHours).toBe(5)
    expect(week.dtHours).toBe(0)
  })

  it('adds weekly overtime on top of 7th-day premiums without pyramiding', () => {
    const days = [
      day('2026-12-06', 8),
      day('2026-12-07', 8),
      day('2026-12-08', 8),
      day('2026-12-09', 8),
      day('2026-12-10', 8),
      day('2026-12-11', 8),
      day('2026-12-12', 8),
    ]
    expect(seventhConsecutiveDates(days, '2026-12-06').has('2026-12-12')).toBe(true)
    const week = allocateCaliforniaWeek(days, '2026-12-06')
    expect(week.regularHours).toBe(40)
    expect(week.otHours).toBe(16)
    expect(week.dtHours).toBe(0)
    expect(week.seventhDayDates).toEqual(['2026-12-12'])
  })
})
