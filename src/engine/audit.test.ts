import { describe, expect, it } from 'vitest'
import { runAudit } from './audit'
import { SAMPLE_EMPLOYEES, SAMPLE_PAY_PERIOD, SAMPLE_PUNCHES } from '../data/sample'
import type { Punch } from './types'

function punch(partial: Partial<Punch> & Pick<Punch, 'id' | 'employeeId' | 'date'>): Punch {
  return {
    employeeName: partial.employeeName ?? 'Test Employee',
    locationId: partial.locationId ?? 'test',
    locationName: partial.locationName ?? 'Test Location',
    jurisdiction: partial.jurisdiction ?? 'FEDERAL',
    nyRegion: partial.nyRegion,
    clockIn: partial.clockIn ?? `${partial.date}T08:00:00`,
    clockOut: partial.clockOut ?? `${partial.date}T16:30:00`,
    meals: partial.meals ?? [
      { start: `${partial.date}T12:00:00`, end: `${partial.date}T12:30:00`, minutes: 30 },
    ],
    hourlyRate: partial.hourlyRate ?? 20,
    role: partial.role ?? 'Associate',
    ...partial,
  }
}

describe('universal exception checks', () => {
  it('flags missing punches, overlaps, duplicates, long shifts, short meals, and near overtime', () => {
    const punches: Punch[] = [
      punch({ id: 'a', employeeId: 'E1', date: '2026-12-07', clockOut: null }),
      punch({ id: 'b', employeeId: 'E2', date: '2026-12-07' }),
      punch({
        id: 'c',
        employeeId: 'E2',
        date: '2026-12-07',
        clockIn: '2026-12-07T15:00:00',
        clockOut: '2026-12-07T19:00:00',
        meals: [],
      }),
      punch({ id: 'd', employeeId: 'E3', date: '2026-12-07' }),
      punch({ id: 'e', employeeId: 'E3', date: '2026-12-07' }),
      punch({
        id: 'f',
        employeeId: 'E4',
        date: '2026-12-07',
        clockIn: '2026-12-07T06:00:00',
        clockOut: '2026-12-07T23:30:00',
      }),
      punch({
        id: 'g',
        employeeId: 'E5',
        date: '2026-12-07',
        meals: [{ start: '2026-12-07T12:00:00', end: '2026-12-07T12:20:00', minutes: 20 }],
      }),
      punch({ id: 'h1', employeeId: 'E6', date: '2026-12-07' }),
      punch({ id: 'h2', employeeId: 'E6', date: '2026-12-08' }),
      punch({ id: 'h3', employeeId: 'E6', date: '2026-12-09' }),
      punch({ id: 'h4', employeeId: 'E6', date: '2026-12-10' }),
      punch({
        id: 'h5',
        employeeId: 'E6',
        date: '2026-12-11',
        clockOut: '2026-12-11T14:30:00',
        meals: [],
      }),
    ]

    const audit = runAudit(punches, { weekStartsOn: 0 })
    const kinds = new Set(audit.findings.map((finding) => finding.kind))
    expect(kinds.has('missing_clock_out')).toBe(true)
    expect(kinds.has('overlapping_shifts')).toBe(true)
    expect(kinds.has('duplicate_punch')).toBe(true)
    expect(kinds.has('implausible_shift')).toBe(true)
    expect(kinds.has('short_meal')).toBe(true)
    expect(kinds.has('near_overtime')).toBe(true)
    expect(audit.findings.some((finding) => finding.shiftDetails.includes('T08:00:00'))).toBe(false)
    expect(audit.totals.criticalBlockers).toBeGreaterThan(0)
    expect(audit.totals.readinessScore).toBeGreaterThanOrEqual(0)
    expect(audit.totals.readinessScore).toBeLessThanOrEqual(100)
  })
})

describe('California meal and overtime findings', () => {
  it('flags a first meal violation after more than 5 hours and a second meal after more than 10', () => {
    const punches: Punch[] = [
      punch({
        id: 'm1',
        employeeId: 'CA1',
        employeeName: 'Chris Delgado',
        jurisdiction: 'CA',
        date: '2026-12-07',
        clockIn: '2026-12-07T08:00:00',
        clockOut: '2026-12-07T16:30:00',
        meals: [],
        hourlyRate: 17.5,
      }),
      punch({
        id: 'm2',
        employeeId: 'CA2',
        employeeName: 'Riley Thompson',
        jurisdiction: 'CA',
        date: '2026-12-08',
        clockIn: '2026-12-08T08:00:00',
        clockOut: '2026-12-08T19:30:00',
        hourlyRate: 18,
      }),
    ]
    const audit = runAudit(punches, { weekStartsOn: 0 })
    expect(audit.findings.some((finding) => finding.kind === 'ca_meal_first')).toBe(true)
    expect(audit.findings.some((finding) => finding.kind === 'ca_meal_second')).toBe(true)
    const chris = audit.payroll.find((row) => row.employeeId === 'CA1')
    expect(chris?.mealPenaltyHours).toBe(1)
    expect(chris?.estimatedGross).toBeCloseTo(8.5 * 17.5 + 0.5 * 17.5 * 0.5 + 17.5, 2)
  })

  it('does not require a meal at exactly 5 hours worked', () => {
    const audit = runAudit(
      [
        punch({
          id: 'five',
          employeeId: 'CA3',
          jurisdiction: 'CA',
          date: '2026-12-07',
          clockIn: '2026-12-07T08:00:00',
          clockOut: '2026-12-07T13:00:00',
          meals: [],
        }),
      ],
      { weekStartsOn: 0 },
    )
    expect(audit.findings.some((finding) => finding.kind === 'ca_meal_first')).toBe(false)
  })
})

describe('New York spread of hours', () => {
  it('flags a workday span over 10 hours and ignores a 10-hour span', () => {
    const audit = runAudit(
      [
        punch({
          id: 'ny1',
          employeeId: 'NY1',
          jurisdiction: 'NY',
          nyRegion: 'NYC',
          date: '2026-12-07',
          clockIn: '2026-12-07T08:00:00',
          clockOut: '2026-12-07T19:00:00',
          meals: [{ start: '2026-12-07T12:00:00', end: '2026-12-07T13:00:00', minutes: 60 }],
          hourlyRate: 21,
        }),
        punch({
          id: 'ny2',
          employeeId: 'NY2',
          jurisdiction: 'NY',
          nyRegion: 'NYC',
          date: '2026-12-07',
          clockIn: '2026-12-07T08:00:00',
          clockOut: '2026-12-07T18:00:00',
          meals: [],
          hourlyRate: 21,
        }),
      ],
      { weekStartsOn: 0 },
    )
    const spread = audit.findings.filter((finding) => finding.kind === 'ny_spread_of_hours')
    expect(spread).toHaveLength(1)
    expect(spread[0].employeeId).toBe('NY1')
    expect(spread[0].exposureUsd).toBe(17)
    const ny1 = audit.payroll.find((row) => row.employeeId === 'NY1')
    expect(ny1?.spreadPenaltyHours).toBe(1)
    expect(ny1?.estimatedGross).toBeCloseTo(10 * 21 + 17, 2)
  })
})

describe('Texas locations follow federal weekly overtime only', () => {
  it('does not create California daily overtime for 9-hour Texas days', () => {
    const punches = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'].map(
      (date, index) =>
        punch({
          id: `tx-${index}`,
          employeeId: 'TX1',
          jurisdiction: 'FEDERAL',
          date,
          clockIn: `${date}T08:00:00`,
          clockOut: `${date}T17:30:00`,
        }),
    )
    const audit = runAudit(punches, { weekStartsOn: 0 })
    expect(audit.findings.some((finding) => finding.kind === 'ca_daily_ot')).toBe(false)
    expect(audit.findings.some((finding) => finding.kind === 'federal_weekly_ot')).toBe(true)
    const row = audit.payroll[0]
    expect(row.regularHours).toBe(40)
    expect(row.otHours).toBe(5)
    expect(row.dtHours).toBe(0)
  })
})

describe('Northstar synthetic sample', () => {
  it('loads 18 employees and surfaces the seeded blockers and state risks', () => {
    const audit = runAudit(SAMPLE_PUNCHES, {
      weekStartsOn: SAMPLE_PAY_PERIOD.weekStartsOn,
      payPeriodStart: SAMPLE_PAY_PERIOD.start,
      payPeriodEnd: SAMPLE_PAY_PERIOD.end,
    })
    expect(SAMPLE_EMPLOYEES).toHaveLength(18)
    expect(audit.employees).toHaveLength(18)
    expect(audit.findings.some((finding) => finding.kind === 'missing_clock_out')).toBe(true)
    expect(audit.findings.some((finding) => finding.kind === 'missing_clock_in')).toBe(true)
    expect(audit.findings.some((finding) => finding.kind === 'overlapping_shifts')).toBe(true)
    expect(audit.findings.some((finding) => finding.kind === 'duplicate_punch')).toBe(true)
    expect(audit.findings.some((finding) => finding.kind === 'implausible_shift')).toBe(true)
    expect(audit.findings.some((finding) => finding.kind === 'ca_daily_ot')).toBe(true)
    expect(audit.findings.some((finding) => finding.kind === 'ca_daily_dt')).toBe(true)
    expect(audit.findings.some((finding) => finding.kind === 'ca_seventh_day')).toBe(true)
    expect(audit.findings.some((finding) => finding.kind === 'ca_weekly_ot')).toBe(true)
    expect(audit.findings.some((finding) => finding.kind === 'ca_meal_first')).toBe(true)
    expect(audit.findings.some((finding) => finding.kind === 'ca_meal_second')).toBe(true)
    expect(audit.findings.some((finding) => finding.kind === 'ny_spread_of_hours')).toBe(true)
    expect(audit.findings.some((finding) => finding.kind === 'ny_weekly_ot')).toBe(true)
    expect(audit.findings.some((finding) => finding.kind === 'federal_weekly_ot')).toBe(true)
    expect(audit.totals.estimatedGross).toBeGreaterThan(0)
    expect(audit.byState).toHaveLength(3)
    expect(audit.totals.readinessScore).toBeGreaterThan(0)
    expect(audit.totals.readinessScore).toBeLessThan(80)
  })
})
