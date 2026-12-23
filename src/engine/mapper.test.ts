import { describe, expect, it } from 'vitest'
import { parseCsv, toCsv } from './csv'
import {
  autoDetectMapping,
  detectVendor,
  HOMEBASE_TEMPLATE_CSV,
  parseTable,
  rowsToPunches,
  SQUARE_TEMPLATE_CSV,
} from './mapper'
import { runAudit } from './audit'

describe('CSV parsing and column mapping', () => {
  it('parses quoted commas and escaped quotes', () => {
    const rows = parseCsv('name,note\n"Vasquez, Elena","said ""ok"""\n')
    expect(rows).toEqual([
      ['name', 'note'],
      ['Vasquez, Elena', 'said "ok"'],
    ])
    expect(toCsv(rows)).toContain('"Vasquez, Elena"')
  })

  it('auto-detects Homebase and Square headers', () => {
    const homebase = parseTable(HOMEBASE_TEMPLATE_CSV, 'homebase.csv')
    expect(detectVendor(homebase.headers)).toBe('Homebase-style')
    expect(autoDetectMapping(homebase.headers)).toMatchObject({
      employee_name: 'Name',
      date: 'Date',
      clock_in: 'Clock In',
      clock_out: 'Clock Out',
      meal_minutes: 'Break',
      location: 'Location',
    })

    const square = parseTable(SQUARE_TEMPLATE_CSV, 'square.csv')
    expect(detectVendor(square.headers)).toBe('Square-style')
    const punches = rowsToPunches(square, autoDetectMapping(square.headers), {
      jurisdiction: 'FEDERAL',
      nyRegion: 'NYC',
      hourlyRate: 15,
      locationName: 'Austin',
    })
    expect(punches).toHaveLength(1)
    expect(punches[0].employeeName).toBe('Jordan Hale')
    expect(punches[0].clockIn).toBe('2026-12-07T09:00:00')
    expect(punches[0].meals[0].minutes).toBe(30)
    const audit = runAudit(punches)
    expect(audit.payroll[0].totalHours).toBe(8)
  })
})
