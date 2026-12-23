import type { Jurisdiction, MealBreak, NyRegion, Punch } from './types'
import { combineDateAndTime, normalizeDate, tryParseLocalDateTime } from './time'
import { parseCsv } from './csv'

export const CANONICAL_FIELDS = [
  'employee_id',
  'employee_name',
  'date',
  'clock_in',
  'clock_out',
  'meal_start',
  'meal_end',
  'meal_minutes',
  'second_meal_start',
  'second_meal_end',
  'second_meal_minutes',
  'hourly_rate',
  'location',
  'state',
  'role',
] as const

export type CanonicalField = (typeof CANONICAL_FIELDS)[number]

export type ColumnMapping = Partial<Record<CanonicalField, string>>

export interface MappingDefaults {
  jurisdiction: Jurisdiction
  nyRegion: NyRegion
  hourlyRate: number
  locationName: string
}

export interface ParsedTable {
  headers: string[]
  rows: string[][]
  sourceName: string
}

const ALIASES: Record<CanonicalField, string[]> = {
  employee_id: [
    'employee_id',
    'employee id',
    'emp id',
    'empid',
    'employee number',
    'employee_number',
    'worker id',
    'staff id',
    'user id',
    'payroll id',
    'id',
  ],
  employee_name: [
    'employee_name',
    'employee name',
    'employee',
    'name',
    'full name',
    'staff name',
    'worker',
    'team member',
  ],
  date: ['date', 'work date', 'shift date', 'punch date', 'day', 'business date'],
  clock_in: [
    'clock_in',
    'clock in',
    'clockin',
    'in',
    'in time',
    'time in',
    'start',
    'start time',
    'punch in',
    'clock in time',
    'shift start',
  ],
  clock_out: [
    'clock_out',
    'clock out',
    'clockout',
    'out',
    'out time',
    'time out',
    'end',
    'end time',
    'punch out',
    'clock out time',
    'shift end',
  ],
  meal_start: ['meal_start', 'meal start', 'break start', 'lunch start', 'meal out'],
  meal_end: ['meal_end', 'meal end', 'break end', 'lunch end', 'meal in'],
  meal_minutes: [
    'meal_minutes',
    'meal minutes',
    'break minutes',
    'break',
    'unpaid break',
    'unpaid break minutes',
    'meal break',
    'lunch minutes',
    'break duration',
  ],
  second_meal_start: ['second_meal_start', 'second meal start', 'meal 2 start'],
  second_meal_end: ['second_meal_end', 'second meal end', 'meal 2 end'],
  second_meal_minutes: ['second_meal_minutes', 'second meal minutes', 'meal 2 minutes'],
  hourly_rate: ['hourly_rate', 'hourly rate', 'rate', 'wage', 'pay rate', 'hourly wage', 'base rate'],
  location: ['location', 'site', 'store', 'department', 'workplace', 'location name'],
  state: ['state', 'jurisdiction', 'region', 'work state'],
  role: ['role', 'job', 'job title', 'position', 'title'],
}

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ')
}

export function parseTable(text: string, sourceName: string): ParsedTable {
  const rows = parseCsv(text)
  if (rows.length === 0) {
    return { headers: [], rows: [], sourceName }
  }
  return {
    headers: rows[0].map((header) => header.trim()),
    rows: rows.slice(1),
    sourceName,
  }
}

export function autoDetectMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {}
  const used = new Set<string>()
  const normalized = headers.map((header) => ({ header, key: normalizeHeader(header) }))

  for (const field of CANONICAL_FIELDS) {
    const aliases = ALIASES[field].map(normalizeHeader)
    const exact = normalized.find((item) => !used.has(item.header) && aliases.includes(item.key))
    if (exact) {
      mapping[field] = exact.header
      used.add(exact.header)
    }
  }
  return mapping
}

export function detectVendor(headers: string[]): string {
  const keys = headers.map(normalizeHeader).join('|')
  if (keys.includes('clock in time') || keys.includes('unpaid break')) return 'Square-style'
  if (keys.includes('clock in') && keys.includes('clock out') && keys.includes('break')) return 'Homebase-style'
  if (keys.includes('in time') && keys.includes('out time')) return 'Toast-style'
  if (keys.includes('punch in') || keys.includes('swipeclock')) return 'SwipeClock-style'
  if (keys.includes('mealbreak') || keys.includes('shift start')) return 'Deputy-style'
  if (CANONICAL_FIELDS.every((field) => headers.includes(field) || field.startsWith('second_'))) {
    return 'Payroll Preflight canonical'
  }
  return 'Custom spreadsheet'
}

function cell(row: string[], headers: string[], header: string | undefined): string {
  if (!header) return ''
  const index = headers.indexOf(header)
  if (index < 0) return ''
  return (row[index] ?? '').trim()
}

function parseJurisdiction(value: string, fallback: Jurisdiction): Jurisdiction {
  const key = value.trim().toUpperCase()
  if (!key) return fallback
  if (key === 'CA' || key === 'CALIFORNIA') return 'CA'
  if (key === 'NY' || key === 'NEW YORK') return 'NY'
  if (key === 'TX' || key === 'TEXAS' || key === 'FEDERAL' || key === 'FLSA' || key === 'US') {
    return 'FEDERAL'
  }
  return fallback
}

function parseNyRegion(location: string, fallback: NyRegion): NyRegion {
  const key = location.toLowerCase()
  if (/(brooklyn|queens|bronx|manhattan|staten|nyc|new york city)/.test(key)) return 'NYC'
  if (/(nassau|suffolk|westchester|long island)/.test(key)) return 'DOWNSTATE'
  if (/(albany|buffalo|rochester|syracuse|remainder)/.test(key)) return 'REMAINDER'
  return fallback
}

function parseMinutes(value: string): number {
  if (!value) return 0
  if (/^\d+(\.\d+)?$/.test(value)) return Number(value)
  const hm = value.match(/^(\d+):(\d{2})$/)
  if (hm) return Number(hm[1]) * 60 + Number(hm[2])
  return 0
}

function buildMeal(
  date: string,
  startRaw: string,
  endRaw: string,
  minutesRaw: string,
): MealBreak | null {
  const minutesFromField = parseMinutes(minutesRaw)
  let start: string | null = null
  let end: string | null = null
  if (startRaw) start = combineDateAndTime(date, startRaw)
  if (endRaw) end = combineDateAndTime(date, endRaw)
  let minutes = minutesFromField
  if (start && end) {
    const startMs = tryParseLocalDateTime(start)
    const endMs = tryParseLocalDateTime(end)
    if (startMs != null && endMs != null && endMs > startMs) {
      minutes = (endMs - startMs) / 60_000
    }
  }
  if (!start && !end && minutes <= 0) return null
  return { start, end, minutes }
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function rowsToPunches(
  table: ParsedTable,
  mapping: ColumnMapping,
  defaults: MappingDefaults,
): Punch[] {
  const punches: Punch[] = []

  table.rows.forEach((row, index) => {
    const name = cell(row, table.headers, mapping.employee_name)
    const rawId = cell(row, table.headers, mapping.employee_id)
    const employeeName = name || rawId || `Unknown employee ${index + 1}`
    const employeeId = rawId || slug(employeeName) || `row-${index + 1}`
    const dateRaw = cell(row, table.headers, mapping.date)
    const clockInRaw = cell(row, table.headers, mapping.clock_in)
    const clockOutRaw = cell(row, table.headers, mapping.clock_out)
    const locationName = cell(row, table.headers, mapping.location) || defaults.locationName
    const stateRaw = cell(row, table.headers, mapping.state)
    const jurisdiction = parseJurisdiction(stateRaw, defaults.jurisdiction)
    const rateRaw = cell(row, table.headers, mapping.hourly_rate)
    const hourlyRate = rateRaw ? Number(rateRaw.replace(/[$,]/g, '')) : defaults.hourlyRate
    const role = cell(row, table.headers, mapping.role) || undefined

    let date = ''
    try {
      if (dateRaw) date = normalizeDate(dateRaw)
      else if (clockInRaw) date = normalizeDate(clockInRaw)
    } catch {
      date = dateRaw
    }

    let clockIn: string | null = null
    let clockOut: string | null = null
    try {
      if (clockInRaw) clockIn = date ? combineDateAndTime(date, clockInRaw) : clockInRaw
    } catch {
      clockIn = clockInRaw
    }
    try {
      if (clockOutRaw) clockOut = date ? combineDateAndTime(date, clockOutRaw) : clockOutRaw
    } catch {
      clockOut = clockOutRaw
    }

    const meals: MealBreak[] = []
    const first = buildMeal(
      date,
      cell(row, table.headers, mapping.meal_start),
      cell(row, table.headers, mapping.meal_end),
      cell(row, table.headers, mapping.meal_minutes),
    )
    if (first) meals.push(first)
    const second = buildMeal(
      date,
      cell(row, table.headers, mapping.second_meal_start),
      cell(row, table.headers, mapping.second_meal_end),
      cell(row, table.headers, mapping.second_meal_minutes),
    )
    if (second) meals.push(second)

    punches.push({
      id: `${employeeId}-${date}-${index + 2}`,
      employeeId,
      employeeName,
      locationId: slug(locationName) || 'uploaded',
      locationName,
      jurisdiction,
      nyRegion: jurisdiction === 'NY' ? parseNyRegion(locationName, defaults.nyRegion) : undefined,
      date,
      clockIn,
      clockOut,
      meals,
      hourlyRate: Number.isFinite(hourlyRate) ? hourlyRate : defaults.hourlyRate,
      role,
      sourceRow: index + 2,
    })
  })

  return punches
}

export const CANONICAL_TEMPLATE_CSV = `${CANONICAL_FIELDS.join(',')}
NS-CA-01,Elena Vasquez,2026-12-07,2026-12-07T08:00:00,2026-12-07T17:30:00,2026-12-07T12:00:00,2026-12-07T12:30:00,30,,,,22.00,Northstar Oakland Clinic & Retail,CA,Clinic coordinator
`

export const HOMEBASE_TEMPLATE_CSV = `Name,Date,Clock In,Clock Out,Break,Location
Elena Vasquez,12/07/2026,8:00 AM,5:30 PM,30,Oakland
`

export const SQUARE_TEMPLATE_CSV = `Employee,Date,Clock In Time,Clock Out Time,Unpaid Break,Hourly Rate
Jordan Hale,2026-12-07,09:00,17:30,30,15.00
`

export const TOAST_TEMPLATE_CSV = `Employee Name,Job,In Time,Out Time,Break Minutes
Amara Okonkwo,Shift lead,8:00 AM,7:00 PM,60
`

export const SWIPECLOCK_TEMPLATE_CSV = `Employee ID,Employee,Date,In,Out,Lunch Minutes
NS-TX-02,Jordan Hale,12/07/2026,9:00 AM,5:30 PM,30
`

export const DEPUTY_TEMPLATE_CSV = `Employee,Start,End,Mealbreak,Area
Fatima Rahman,2026-12-07 08:00:00,2026-12-07 16:30:00,30,Oakland
`
