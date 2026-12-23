import {
  CA_MEAL_FIRST_AFTER,
  CA_MEAL_SECOND_AFTER,
  COMPANY_NAME,
  IMPLAUSIBLE_SHIFT_HOURS,
  JURISDICTION_LABEL,
  MEAL_MIN_MINUTES,
  NEAR_OT_HIGH,
  NEAR_OT_LOW,
  NY_SPREAD_HOURS,
  minimumWageFor,
} from './constants'
import {
  allocateCaliforniaDay,
  allocateCaliforniaWeek,
  allocateFederalWeekFromDays,
  groupDaysByWeek,
  seventhConsecutiveDates,
} from './overtime'
import { groupDays, resolveShift } from './shifts'
import {
  formatDateTime,
  formatTime,
  hoursBetween,
  roundHours,
  roundMoney,
  tryParseLocalDateTime,
} from './time'
import type {
  AuditOptions,
  AuditResult,
  DayHours,
  Employee,
  EmployeePayroll,
  Finding,
  Jurisdiction,
  PayPeriod,
  Punch,
  ResolvedShift,
  StateBreakdown,
} from './types'

function findingId(parts: Array<string | undefined>): string {
  return parts.filter(Boolean).join(':')
}

function formatPunchClock(value: string | null): string {
  if (!value) return '—'
  const ms = tryParseLocalDateTime(value)
  return ms == null ? value : formatTime(ms)
}

function money(hours: number, rate: number): number {
  return roundMoney(hours * rate)
}

function describeShift(shift: ResolvedShift): string {
  const punch = shift.punch
  const inn = shift.clockInMs != null ? formatTime(shift.clockInMs) : 'missing in'
  const out = shift.clockOutMs != null ? formatTime(shift.clockOutMs) : 'missing out'
  const meals =
    punch.meals.length === 0
      ? 'no meal recorded'
      : punch.meals.map((meal) => `${meal.minutes} min meal`).join(', ')
  return `${inn}–${out} (${roundHours(shift.hoursWorked)} hrs worked, ${meals})`
}

function employeesFromPunches(punches: Punch[]): Employee[] {
  const map = new Map<string, Employee>()
  for (const punch of punches) {
    if (map.has(punch.employeeId)) continue
    map.set(punch.employeeId, {
      id: punch.employeeId,
      name: punch.employeeName,
      locationId: punch.locationId,
      locationName: punch.locationName,
      jurisdiction: punch.jurisdiction,
      nyRegion: punch.nyRegion,
      hourlyRate: punch.hourlyRate,
      role: punch.role ?? 'Hourly associate',
    })
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name))
}

function inferPayPeriod(punches: Punch[], weekStartsOn: number, options: AuditOptions): PayPeriod {
  const dates = punches.map((punch) => punch.date).filter(Boolean).sort()
  const start = options.payPeriodStart ?? dates[0] ?? '2026-12-06'
  const end = options.payPeriodEnd ?? dates[dates.length - 1] ?? '2026-12-19'
  return { start, end, weekStartsOn }
}

function punchKey(punch: Punch): string {
  return [
    punch.employeeId,
    punch.date,
    punch.clockIn ?? '',
    punch.clockOut ?? '',
    punch.meals.map((meal) => `${meal.start ?? ''}-${meal.end ?? ''}-${meal.minutes}`).join('|'),
  ].join('::')
}

function collectUniversalFindings(
  punches: Punch[],
  resolved: ResolvedShift[],
): { findings: Finding[]; usable: ResolvedShift[] } {
  const findings: Finding[] = []
  const seen = new Map<string, Punch>()
  const duplicateIds = new Set<string>()

  for (const punch of punches) {
    const key = punchKey(punch)
    const prior = seen.get(key)
    if (prior) {
      duplicateIds.add(punch.id)
      findings.push({
        id: findingId(['duplicate', punch.employeeId, punch.id]),
        kind: 'duplicate_punch',
        severity: 'Critical',
        jurisdiction: punch.jurisdiction,
        employeeId: punch.employeeId,
        employeeName: punch.employeeName,
        locationName: punch.locationName,
        ruleRef: 'FLSA recordkeeping / payroll hygiene',
        title: 'Duplicate punch row',
        detail:
          'This row matches another punch for the same employee, date, and clock times. Duplicate rows inflate hours if imported into payroll.',
        shiftDetails: `${formatPunchClock(punch.clockIn)}–${formatPunchClock(punch.clockOut)} (source row ${punch.sourceRow ?? 'n/a'})`,
        exposureUsd: 0,
        date: punch.date,
      })
    } else {
      seen.set(key, punch)
    }
  }

  const usable: ResolvedShift[] = []
  for (const shift of resolved) {
    if (duplicateIds.has(shift.punch.id)) continue
    const punch = shift.punch

    if (!punch.clockIn) {
      findings.push({
        id: findingId(['missing-in', punch.employeeId, punch.id]),
        kind: 'missing_clock_in',
        severity: 'Critical',
        jurisdiction: punch.jurisdiction,
        employeeId: punch.employeeId,
        employeeName: punch.employeeName,
        locationName: punch.locationName,
        ruleRef: 'FLSA 29 C.F.R. § 516.2 recordkeeping',
        title: 'Missing clock-in punch',
        detail: 'Hours cannot be computed until the missing clock-in is reconstructed or the row is voided.',
        shiftDetails: describeShift(shift),
        exposureUsd: 0,
        date: punch.date,
      })
    }

    if (!punch.clockOut) {
      findings.push({
        id: findingId(['missing-out', punch.employeeId, punch.id]),
        kind: 'missing_clock_out',
        severity: 'Critical',
        jurisdiction: punch.jurisdiction,
        employeeId: punch.employeeId,
        employeeName: punch.employeeName,
        locationName: punch.locationName,
        ruleRef: 'FLSA 29 C.F.R. § 516.2 recordkeeping',
        title: 'Missing clock-out punch',
        detail: 'Hours cannot be computed until the missing clock-out is reconstructed or the row is voided.',
        shiftDetails: describeShift(shift),
        exposureUsd: 0,
        date: punch.date,
      })
    }

    if (shift.complete && shift.spanHours > IMPLAUSIBLE_SHIFT_HOURS) {
      findings.push({
        id: findingId(['long-shift', punch.employeeId, punch.id]),
        kind: 'implausible_shift',
        severity: 'Critical',
        jurisdiction: punch.jurisdiction,
        employeeId: punch.employeeId,
        employeeName: punch.employeeName,
        locationName: punch.locationName,
        ruleRef: 'Pre-payroll exception — forgotten punch risk',
        title: 'Implausibly long single shift',
        detail: `This shift spans ${roundHours(shift.spanHours)} hours, above the 16-hour forgotten-punch threshold. Confirm the punches before paying.`,
        shiftDetails: describeShift(shift),
        exposureUsd: money(Math.max(0, shift.hoursWorked - 8), punch.hourlyRate),
        date: punch.date,
      })
    }

    for (const meal of punch.meals) {
      if (meal.minutes > 0 && meal.minutes < MEAL_MIN_MINUTES) {
        findings.push({
          id: findingId(['short-meal', punch.employeeId, punch.id, String(meal.minutes)]),
          kind: 'short_meal',
          severity: 'Warning',
          jurisdiction: punch.jurisdiction,
          employeeId: punch.employeeId,
          employeeName: punch.employeeName,
          locationName: punch.locationName,
          ruleRef: punch.jurisdiction === 'CA' ? 'CA Lab. Code § 512' : 'Timesheet meal completeness',
          title: 'Short or incomplete meal break',
          detail: `A ${meal.minutes}-minute meal was recorded. Meal periods used as unpaid time are expected to be at least 30 minutes.`,
          shiftDetails: describeShift(shift),
          exposureUsd: 0,
          date: punch.date,
        })
      }
    }

    if (shift.complete) usable.push(shift)
  }

  const byEmployee = new Map<string, ResolvedShift[]>()
  for (const shift of usable) {
    const list = byEmployee.get(shift.punch.employeeId) ?? []
    list.push(shift)
    byEmployee.set(shift.punch.employeeId, list)
  }

  for (const shifts of byEmployee.values()) {
    const ordered = [...shifts].sort((a, b) => (a.clockInMs ?? 0) - (b.clockInMs ?? 0))
    for (let i = 0; i < ordered.length; i += 1) {
      for (let j = i + 1; j < ordered.length; j += 1) {
        const a = ordered[i]
        const b = ordered[j]
        if (a.clockInMs == null || a.clockOutMs == null || b.clockInMs == null || b.clockOutMs == null) {
          continue
        }
        if (b.clockInMs >= a.clockOutMs) break
        if (a.clockInMs < b.clockOutMs && b.clockInMs < a.clockOutMs) {
          findings.push({
            id: findingId(['overlap', a.punch.employeeId, a.punch.id, b.punch.id]),
            kind: 'overlapping_shifts',
            severity: 'Critical',
            jurisdiction: a.punch.jurisdiction,
            employeeId: a.punch.employeeId,
            employeeName: a.punch.employeeName,
            locationName: a.punch.locationName,
            ruleRef: 'Pre-payroll exception — overlapping punches',
            title: 'Overlapping shifts',
            detail: 'Two shifts for the same employee overlap in time. Payroll hours would double-count the overlap.',
            shiftDetails: `${describeShift(a)} overlaps ${describeShift(b)}`,
            exposureUsd: 0,
            date: a.punch.date,
          })
        }
      }
    }
  }

  return { findings, usable }
}

function workdayHours(shifts: ResolvedShift[], date: string): number {
  return shifts
    .filter((shift) => shift.complete && shift.workDate === date)
    .reduce((sum, shift) => sum + shift.hoursWorked, 0)
}

function mealCountForWorkday(shifts: ResolvedShift[], date: string): number {
  return shifts
    .filter((shift) => shift.complete && shift.workDate === date)
    .reduce(
      (sum, shift) => sum + shift.punch.meals.filter((meal) => meal.minutes >= MEAL_MIN_MINUTES).length,
      0,
    )
}

function collectCaliforniaFindings(
  employeeShifts: ResolvedShift[],
  days: DayHours[],
  weekStartsOn: number,
): Finding[] {
  const findings: Finding[] = []
  if (employeeShifts.length === 0) return findings
  const sample = employeeShifts[0].punch
  const weeks = groupDaysByWeek(days, weekStartsOn)

  for (const [weekStart, weekDays] of weeks) {
    const seventh = seventhConsecutiveDates(weekDays, weekStart)
    const allocation = allocateCaliforniaWeek(weekDays, weekStart)

    for (const day of weekDays) {
      const isSeventh = seventh.has(day.date)
      const buckets = allocateCaliforniaDay(day.hoursWorked, isSeventh)
      const hours = roundHours(day.hoursWorked)
      if (isSeventh && day.hoursWorked > 0) {
        findings.push({
          id: findingId(['ca-7th', sample.employeeId, day.date]),
          kind: 'ca_seventh_day',
          severity: 'Compliance Risk',
          jurisdiction: 'CA',
          employeeId: sample.employeeId,
          employeeName: sample.employeeName,
          locationName: sample.locationName,
          ruleRef: 'CA Lab. Code § 510',
          title: '7th consecutive workday premium',
          detail: `${hours} hours on the 7th consecutive workday: first 8 hours at 1.5x and hours over 8 at 2.0x.`,
          shiftDetails: day.shifts.map(describeShift).join(' · '),
          exposureUsd: money(buckets.otHours, sample.hourlyRate * 0.5) + money(buckets.dtHours, sample.hourlyRate),
          date: day.date,
          weekStart,
        })
      } else {
        if (buckets.otHours > 0) {
          findings.push({
            id: findingId(['ca-daily-ot', sample.employeeId, day.date]),
            kind: 'ca_daily_ot',
            severity: 'Compliance Risk',
            jurisdiction: 'CA',
            employeeId: sample.employeeId,
            employeeName: sample.employeeName,
            locationName: sample.locationName,
            ruleRef: 'CA Lab. Code § 510',
            title: 'California daily overtime',
            detail: `${hours} hours worked on ${day.date}. Hours over 8 and up to 12 are payable at 1.5x.`,
            shiftDetails: day.shifts.map(describeShift).join(' · '),
            exposureUsd: money(buckets.otHours, sample.hourlyRate * 0.5),
            date: day.date,
            weekStart,
          })
        }
        if (buckets.dtHours > 0) {
          findings.push({
            id: findingId(['ca-daily-dt', sample.employeeId, day.date]),
            kind: 'ca_daily_dt',
            severity: 'Compliance Risk',
            jurisdiction: 'CA',
            employeeId: sample.employeeId,
            employeeName: sample.employeeName,
            locationName: sample.locationName,
            ruleRef: 'CA Lab. Code § 510',
            title: 'California daily double-time',
            detail: `${hours} hours worked on ${day.date}. Hours over 12 are payable at 2.0x.`,
            shiftDetails: day.shifts.map(describeShift).join(' · '),
            exposureUsd: money(buckets.dtHours, sample.hourlyRate),
            date: day.date,
            weekStart,
          })
        }
      }
    }

    const straightAfterDaily = weekDays.reduce((sum, day) => {
      const buckets = allocateCaliforniaDay(day.hoursWorked, seventh.has(day.date))
      return sum + buckets.regularHours
    }, 0)
    if (straightAfterDaily > 40) {
      const weeklyOt = straightAfterDaily - 40
      findings.push({
        id: findingId(['ca-weekly-ot', sample.employeeId, weekStart]),
        kind: 'ca_weekly_ot',
        severity: 'Compliance Risk',
        jurisdiction: 'CA',
        employeeId: sample.employeeId,
        employeeName: sample.employeeName,
        locationName: sample.locationName,
        ruleRef: 'CA Lab. Code § 510',
        title: 'California weekly overtime',
        detail: `${roundHours(straightAfterDaily)} straight-time hours remain after daily and 7th-day premiums. ${roundHours(weeklyOt)} hours over 40 are payable at 1.5x without pyramiding daily overtime.`,
        shiftDetails: `Workweek starting ${weekStart}: ${allocation.hoursWorked} hours worked.`,
        exposureUsd: money(weeklyOt, sample.hourlyRate * 0.5),
        weekStart,
      })
    }
  }

  const dates = [...new Set(employeeShifts.map((shift) => shift.workDate))].sort()
  for (const date of dates) {
    const hours = workdayHours(employeeShifts, date)
    const meals = mealCountForWorkday(employeeShifts, date)
    const dayShifts = employeeShifts.filter((shift) => shift.workDate === date)
    if (hours > CA_MEAL_FIRST_AFTER && meals < 1) {
      findings.push({
        id: findingId(['ca-meal-1', sample.employeeId, date]),
        kind: 'ca_meal_first',
        severity: 'Compliance Risk',
        jurisdiction: 'CA',
        employeeId: sample.employeeId,
        employeeName: sample.employeeName,
        locationName: sample.locationName,
        ruleRef: 'CA Lab. Code § 226.7 / § 512',
        title: 'Meal break penalty risk',
        detail: `${roundHours(hours)} hours worked without a recorded meal of at least 30 minutes. Exposure is 1 hour of premium pay at the regular rate. A waiver may apply only if the work period is 6 hours or less and both parties agreed.`,
        shiftDetails: dayShifts.map(describeShift).join(' · '),
        exposureUsd: money(1, sample.hourlyRate),
        date,
      })
    }
    if (hours > CA_MEAL_SECOND_AFTER && meals < 2) {
      findings.push({
        id: findingId(['ca-meal-2', sample.employeeId, date]),
        kind: 'ca_meal_second',
        severity: 'Compliance Risk',
        jurisdiction: 'CA',
        employeeId: sample.employeeId,
        employeeName: sample.employeeName,
        locationName: sample.locationName,
        ruleRef: 'CA Lab. Code § 226.7 / § 512',
        title: 'Second meal break penalty risk',
        detail: `${roundHours(hours)} hours worked without a second recorded meal of at least 30 minutes. Exposure is 1 hour of premium pay. A second-meal waiver may apply only if total hours are 12 or fewer and the first meal was taken.`,
        shiftDetails: dayShifts.map(describeShift).join(' · '),
        exposureUsd: money(1, sample.hourlyRate),
        date,
      })
    }
  }

  return findings
}

function collectFederalOrNyOtFindings(
  employeeShifts: ResolvedShift[],
  days: DayHours[],
  weekStartsOn: number,
  jurisdiction: Jurisdiction,
): Finding[] {
  const findings: Finding[] = []
  if (employeeShifts.length === 0) return findings
  const sample = employeeShifts[0].punch
  const weeks = groupDaysByWeek(days, weekStartsOn)
  const isNy = jurisdiction === 'NY'

  for (const [weekStart, weekDays] of weeks) {
    const allocation = allocateFederalWeekFromDays(weekDays, weekStart)
    if (allocation.hoursWorked >= NEAR_OT_LOW && allocation.hoursWorked <= NEAR_OT_HIGH) {
      findings.push({
        id: findingId(['near-ot', sample.employeeId, weekStart]),
        kind: 'near_overtime',
        severity: 'Warning',
        jurisdiction,
        employeeId: sample.employeeId,
        employeeName: sample.employeeName,
        locationName: sample.locationName,
        ruleRef: isNy ? '12 NYCRR § 142-2.2' : '29 U.S.C. § 207',
        title: 'Near-overtime alert',
        detail: `${allocation.hoursWorked} hours in the workweek starting ${weekStart}. Rebalance remaining shifts before the week crosses 40 hours.`,
        shiftDetails: `Hours worked: ${allocation.hoursWorked}`,
        exposureUsd: 0,
        weekStart,
      })
    }
    if (allocation.otHours > 0) {
      findings.push({
        id: findingId([isNy ? 'ny-weekly-ot' : 'fed-weekly-ot', sample.employeeId, weekStart]),
        kind: isNy ? 'ny_weekly_ot' : 'federal_weekly_ot',
        severity: 'Compliance Risk',
        jurisdiction,
        employeeId: sample.employeeId,
        employeeName: sample.employeeName,
        locationName: sample.locationName,
        ruleRef: isNy ? '12 NYCRR § 142-2.2' : '29 U.S.C. § 207',
        title: isNy ? 'New York weekly overtime' : 'Federal weekly overtime',
        detail: `${allocation.hoursWorked} hours in the workweek starting ${weekStart}. ${allocation.otHours} hours over 40 are payable at 1.5x.`,
        shiftDetails: `Regular ${allocation.regularHours} · OT ${allocation.otHours}`,
        exposureUsd: money(allocation.otHours, sample.hourlyRate * 0.5),
        weekStart,
      })
    }
  }

  return findings
}

function collectCaliforniaNearOt(
  employeeShifts: ResolvedShift[],
  days: DayHours[],
  weekStartsOn: number,
): Finding[] {
  const findings: Finding[] = []
  if (employeeShifts.length === 0) return findings
  const sample = employeeShifts[0].punch
  const weeks = groupDaysByWeek(days, weekStartsOn)
  for (const [weekStart, weekDays] of weeks) {
    const hours = roundHours(weekDays.reduce((sum, day) => sum + day.hoursWorked, 0))
    if (hours >= NEAR_OT_LOW && hours <= NEAR_OT_HIGH) {
      findings.push({
        id: findingId(['near-ot', sample.employeeId, weekStart]),
        kind: 'near_overtime',
        severity: 'Warning',
        jurisdiction: 'CA',
        employeeId: sample.employeeId,
        employeeName: sample.employeeName,
        locationName: sample.locationName,
        ruleRef: 'CA Lab. Code § 510',
        title: 'Near-overtime alert',
        detail: `${hours} hours in the workweek starting ${weekStart}. California daily overtime may already apply; keep weekly hours from crossing 40 straight-time hours.`,
        shiftDetails: `Hours worked: ${hours}`,
        exposureUsd: 0,
        weekStart,
      })
    }
  }
  return findings
}

function collectNySpreadFindings(employeeShifts: ResolvedShift[]): Finding[] {
  const findings: Finding[] = []
  if (employeeShifts.length === 0) return findings
  const sample = employeeShifts[0].punch
  const minWage = minimumWageFor('NY', sample.nyRegion ?? 'NYC')
  const dates = [...new Set(employeeShifts.map((shift) => shift.workDate))].sort()

  for (const date of dates) {
    const dayShifts = employeeShifts.filter((shift) => shift.complete && shift.workDate === date)
    if (dayShifts.length === 0) continue
    const start = Math.min(...dayShifts.map((shift) => shift.clockInMs ?? Number.POSITIVE_INFINITY))
    const end = Math.max(...dayShifts.map((shift) => shift.clockOutMs ?? 0))
    const spread = hoursBetween(start, end)
    if (spread > NY_SPREAD_HOURS) {
      findings.push({
        id: findingId(['ny-spread', sample.employeeId, date]),
        kind: 'ny_spread_of_hours',
        severity: 'Compliance Risk',
        jurisdiction: 'NY',
        employeeId: sample.employeeId,
        employeeName: sample.employeeName,
        locationName: sample.locationName,
        ruleRef: '12 NYCRR § 142-2.4 / § 142-2.18',
        title: 'Spread of hours premium',
        detail: `Workday span from first clock-in to last clock-out is ${roundHours(spread)} hours (${formatDateTime(start)} to ${formatDateTime(end)}). New York requires one extra hour at the basic minimum wage when the spread exceeds 10 hours.`,
        shiftDetails: dayShifts.map(describeShift).join(' · '),
        exposureUsd: money(1, minWage),
        date,
      })
    }
  }

  return findings
}

function collectMinWageFindings(employees: Employee[]): Finding[] {
  const findings: Finding[] = []
  for (const employee of employees) {
    const floor = minimumWageFor(employee.jurisdiction, employee.nyRegion ?? 'NYC')
    if (employee.hourlyRate + 1e-9 < floor) {
      findings.push({
        id: findingId(['min-wage', employee.id]),
        kind: 'below_minimum_wage',
        severity: 'Compliance Risk',
        jurisdiction: employee.jurisdiction,
        employeeId: employee.id,
        employeeName: employee.name,
        locationName: employee.locationName,
        ruleRef:
          employee.jurisdiction === 'CA'
            ? 'CA statewide minimum wage (2026)'
            : employee.jurisdiction === 'NY'
              ? 'NY Labor Law minimum wage (2026)'
              : 'FLSA 29 U.S.C. § 206',
        title: 'Hourly rate below applicable minimum wage',
        detail: `${employee.name} is listed at $${employee.hourlyRate.toFixed(2)}/hr, below the ${JURISDICTION_LABEL[employee.jurisdiction]} floor of $${floor.toFixed(2)}/hr used by this auditor.`,
        shiftDetails: `${employee.locationName} · ${employee.role}`,
        exposureUsd: 0,
      })
    }
  }
  return findings
}

function payrollForEmployee(
  employee: Employee,
  days: DayHours[],
  shifts: ResolvedShift[],
  weekStartsOn: number,
  findings: Finding[],
): EmployeePayroll {
  const weeks = groupDaysByWeek(days, weekStartsOn)
  let regularHours = 0
  let otHours = 0
  let dtHours = 0

  for (const [weekStart, weekDays] of weeks) {
    const allocation =
      employee.jurisdiction === 'CA'
        ? allocateCaliforniaWeek(weekDays, weekStart)
        : allocateFederalWeekFromDays(weekDays, weekStart)
    regularHours += allocation.regularHours
    otHours += allocation.otHours
    dtHours += allocation.dtHours
  }

  const mealPenaltyHours = new Set(
    findings
      .filter(
        (finding) =>
          finding.employeeId === employee.id &&
          (finding.kind === 'ca_meal_first' || finding.kind === 'ca_meal_second'),
      )
      .map((finding) => finding.date ?? finding.id),
  ).size
  const spreadPenaltyHours = findings.filter(
    (finding) => finding.employeeId === employee.id && finding.kind === 'ny_spread_of_hours',
  ).length

  const minWage = minimumWageFor(employee.jurisdiction, employee.nyRegion ?? 'NYC')
  const estimatedGross = roundMoney(
    regularHours * employee.hourlyRate +
      otHours * employee.hourlyRate * 1.5 +
      dtHours * employee.hourlyRate * 2 +
      mealPenaltyHours * employee.hourlyRate +
      spreadPenaltyHours * minWage,
  )

  const totalHours = roundHours(shifts.reduce((sum, shift) => sum + shift.hoursWorked, 0))

  return {
    employeeId: employee.id,
    employeeName: employee.name,
    role: employee.role,
    locationName: employee.locationName,
    jurisdiction: employee.jurisdiction,
    hourlyRate: employee.hourlyRate,
    regularHours: roundHours(regularHours),
    otHours: roundHours(otHours),
    dtHours: roundHours(dtHours),
    mealPenaltyHours,
    spreadPenaltyHours,
    totalHours,
    estimatedGross,
  }
}

export function readinessScore(findings: Finding[]): number {
  const critical = findings.filter((finding) => finding.severity === 'Critical').length
  const risks = findings.filter((finding) => finding.severity === 'Compliance Risk').length
  const warnings = findings.filter((finding) => finding.severity === 'Warning').length
  const score = 100 - Math.min(36, critical * 6) - Math.min(24, risks * 1.5) - Math.min(10, warnings * 0.5)
  return Math.max(0, Math.min(100, Math.round(score)))
}

function stateBreakdown(
  payroll: EmployeePayroll[],
  findings: Finding[],
  employees: Employee[],
): StateBreakdown[] {
  const jurisdictions: Jurisdiction[] = ['FEDERAL', 'CA', 'NY']
  return jurisdictions.map((jurisdiction) => {
    const rows = payroll.filter((row) => row.jurisdiction === jurisdiction)
    const stateFindings = findings.filter((finding) => finding.jurisdiction === jurisdiction)
    return {
      jurisdiction,
      label: JURISDICTION_LABEL[jurisdiction],
      employeeCount: employees.filter((employee) => employee.jurisdiction === jurisdiction).length,
      regularHours: roundHours(rows.reduce((sum, row) => sum + row.regularHours, 0)),
      otHours: roundHours(rows.reduce((sum, row) => sum + row.otHours, 0)),
      dtHours: roundHours(rows.reduce((sum, row) => sum + row.dtHours, 0)),
      estimatedGross: roundMoney(rows.reduce((sum, row) => sum + row.estimatedGross, 0)),
      findingCount: stateFindings.length,
      exposureUsd: roundMoney(stateFindings.reduce((sum, finding) => sum + finding.exposureUsd, 0)),
    }
  })
}

export function runAudit(punches: Punch[], options: AuditOptions = {}): AuditResult {
  const weekStartsOn = options.weekStartsOn ?? 0
  const employees = employeesFromPunches(punches)
  const resolved = punches.map(resolveShift)
  const { findings: universal, usable } = collectUniversalFindings(punches, resolved)
  const findings: Finding[] = [...universal, ...collectMinWageFindings(employees)]

  const payroll: EmployeePayroll[] = []

  for (const employee of employees) {
    const employeeShifts = usable.filter((shift) => shift.punch.employeeId === employee.id)
    const days = groupDays(employeeShifts)

    if (employee.jurisdiction === 'CA') {
      findings.push(...collectCaliforniaFindings(employeeShifts, days, weekStartsOn))
      findings.push(...collectCaliforniaNearOt(employeeShifts, days, weekStartsOn))
    } else {
      findings.push(
        ...collectFederalOrNyOtFindings(employeeShifts, days, weekStartsOn, employee.jurisdiction),
      )
    }

    if (employee.jurisdiction === 'NY') {
      findings.push(...collectNySpreadFindings(employeeShifts))
    }

    payroll.push(payrollForEmployee(employee, days, employeeShifts, weekStartsOn, findings))
  }

  findings.sort((a, b) => {
    const rank = { Critical: 0, 'Compliance Risk': 1, Warning: 2 }
    const severity = rank[a.severity] - rank[b.severity]
    if (severity !== 0) return severity
    return a.employeeName.localeCompare(b.employeeName) || (a.date ?? '').localeCompare(b.date ?? '')
  })

  const totals = {
    regularHours: roundHours(payroll.reduce((sum, row) => sum + row.regularHours, 0)),
    otHours: roundHours(payroll.reduce((sum, row) => sum + row.otHours, 0)),
    dtHours: roundHours(payroll.reduce((sum, row) => sum + row.dtHours, 0)),
    mealPenaltyHours: payroll.reduce((sum, row) => sum + row.mealPenaltyHours, 0),
    spreadPenaltyHours: payroll.reduce((sum, row) => sum + row.spreadPenaltyHours, 0),
    estimatedGross: roundMoney(payroll.reduce((sum, row) => sum + row.estimatedGross, 0)),
    complianceExposure: roundMoney(findings.reduce((sum, finding) => sum + finding.exposureUsd, 0)),
    criticalBlockers: findings.filter((finding) => finding.severity === 'Critical').length,
    complianceRisks: findings.filter((finding) => finding.severity === 'Compliance Risk').length,
    warnings: findings.filter((finding) => finding.severity === 'Warning').length,
    readinessScore: readinessScore(findings),
  }

  return {
    companyName: options.companyName ?? COMPANY_NAME,
    payPeriod: inferPayPeriod(punches, weekStartsOn, options),
    findings,
    payroll,
    totals,
    byState: stateBreakdown(payroll, findings, employees),
    employees,
    punches,
  }
}
