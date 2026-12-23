export type Jurisdiction = 'FEDERAL' | 'CA' | 'NY'

export type NyRegion = 'NYC' | 'DOWNSTATE' | 'REMAINDER'

export type Severity = 'Critical' | 'Compliance Risk' | 'Warning'

export type FindingKind =
  | 'missing_clock_in'
  | 'missing_clock_out'
  | 'overlapping_shifts'
  | 'implausible_shift'
  | 'duplicate_punch'
  | 'near_overtime'
  | 'short_meal'
  | 'ca_daily_ot'
  | 'ca_daily_dt'
  | 'ca_weekly_ot'
  | 'ca_seventh_day'
  | 'ca_meal_first'
  | 'ca_meal_second'
  | 'ny_weekly_ot'
  | 'ny_spread_of_hours'
  | 'federal_weekly_ot'
  | 'below_minimum_wage'

export interface MealBreak {
  start: string | null
  end: string | null
  minutes: number
}

export interface Employee {
  id: string
  name: string
  locationId: string
  locationName: string
  jurisdiction: Jurisdiction
  nyRegion?: NyRegion
  hourlyRate: number
  role: string
}

export interface Punch {
  id: string
  employeeId: string
  employeeName: string
  locationId: string
  locationName: string
  jurisdiction: Jurisdiction
  nyRegion?: NyRegion
  date: string
  clockIn: string | null
  clockOut: string | null
  meals: MealBreak[]
  hourlyRate: number
  role?: string
  sourceRow?: number
}

export interface WorkSegment {
  startMs: number
  endMs: number
}

export interface ResolvedShift {
  punch: Punch
  complete: boolean
  clockInMs: number | null
  clockOutMs: number | null
  spanHours: number
  mealMinutes: number
  unpaidMealMinutes: number
  hoursWorked: number
  workDate: string
  segments: WorkSegment[]
}

export interface DayHours {
  date: string
  hoursWorked: number
  spanStartMs: number | null
  spanEndMs: number | null
  mealCountAtLeast30: number
  mealMinutes: number
  shifts: ResolvedShift[]
}

export interface HourBuckets {
  regularHours: number
  otHours: number
  dtHours: number
}

export interface WeekAllocation extends HourBuckets {
  weekStart: string
  hoursWorked: number
  seventhDayDates: string[]
}

export interface Finding {
  id: string
  kind: FindingKind
  severity: Severity
  jurisdiction: Jurisdiction
  employeeId: string
  employeeName: string
  locationName: string
  ruleRef: string
  title: string
  detail: string
  shiftDetails: string
  exposureUsd: number
  date?: string
  weekStart?: string
}

export interface EmployeePayroll {
  employeeId: string
  employeeName: string
  role: string
  locationName: string
  jurisdiction: Jurisdiction
  hourlyRate: number
  regularHours: number
  otHours: number
  dtHours: number
  mealPenaltyHours: number
  spreadPenaltyHours: number
  totalHours: number
  estimatedGross: number
}

export interface StateBreakdown {
  jurisdiction: Jurisdiction
  label: string
  employeeCount: number
  regularHours: number
  otHours: number
  dtHours: number
  estimatedGross: number
  findingCount: number
  exposureUsd: number
}

export interface AuditTotals {
  regularHours: number
  otHours: number
  dtHours: number
  mealPenaltyHours: number
  spreadPenaltyHours: number
  estimatedGross: number
  complianceExposure: number
  criticalBlockers: number
  complianceRisks: number
  warnings: number
  readinessScore: number
}

export interface PayPeriod {
  start: string
  end: string
  weekStartsOn: number
}

export interface AuditResult {
  companyName: string
  payPeriod: PayPeriod
  findings: Finding[]
  payroll: EmployeePayroll[]
  totals: AuditTotals
  byState: StateBreakdown[]
  employees: Employee[]
  punches: Punch[]
}

export interface AuditOptions {
  companyName?: string
  weekStartsOn?: number
  payPeriodStart?: string
  payPeriodEnd?: string
}
