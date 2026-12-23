import type { AuditResult, Finding } from './types'
import { toCsv } from './csv'

export function payrollSummaryCsv(audit: AuditResult): string {
  const rows: Array<Array<string | number>> = [
    [
      'employee_id',
      'employee_name',
      'role',
      'location',
      'jurisdiction',
      'hourly_rate',
      'regular_hours',
      'ot_1_5_hours',
      'dt_2_0_hours',
      'meal_penalty_hours',
      'spread_penalty_hours',
      'estimated_gross',
    ],
  ]
  for (const row of audit.payroll) {
    rows.push([
      row.employeeId,
      row.employeeName,
      row.role,
      row.locationName,
      row.jurisdiction,
      row.hourlyRate.toFixed(2),
      row.regularHours.toFixed(2),
      row.otHours.toFixed(2),
      row.dtHours.toFixed(2),
      row.mealPenaltyHours.toFixed(2),
      row.spreadPenaltyHours.toFixed(2),
      row.estimatedGross.toFixed(2),
    ])
  }
  return toCsv(rows)
}

export function exceptionReportCsv(audit: AuditResult, resolvedIds: Set<string>): string {
  const rows: Array<Array<string | number>> = [
    [
      'severity',
      'jurisdiction',
      'employee_id',
      'employee_name',
      'location',
      'date',
      'week_start',
      'rule_ref',
      'title',
      'detail',
      'shift_details',
      'exposure_usd',
      'manager_resolved',
    ],
  ]
  for (const finding of audit.findings) {
    rows.push(findingRow(finding, resolvedIds.has(finding.id)))
  }
  return toCsv(rows)
}

function findingRow(finding: Finding, resolved: boolean): Array<string | number> {
  return [
    finding.severity,
    finding.jurisdiction,
    finding.employeeId,
    finding.employeeName,
    finding.locationName,
    finding.date ?? '',
    finding.weekStart ?? '',
    finding.ruleRef,
    finding.title,
    finding.detail,
    finding.shiftDetails,
    finding.exposureUsd.toFixed(2),
    resolved ? 'yes' : 'no',
  ]
}

export function punchesToCanonicalCsv(audit: AuditResult): string {
  const rows: Array<Array<string | number>> = [
    [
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
    ],
  ]
  for (const punch of audit.punches) {
    const first = punch.meals[0]
    const second = punch.meals[1]
    rows.push([
      punch.employeeId,
      punch.employeeName,
      punch.date,
      punch.clockIn ?? '',
      punch.clockOut ?? '',
      first?.start ?? '',
      first?.end ?? '',
      first?.minutes ?? '',
      second?.start ?? '',
      second?.end ?? '',
      second?.minutes ?? '',
      punch.hourlyRate.toFixed(2),
      punch.locationName,
      punch.jurisdiction === 'FEDERAL' ? 'TX' : punch.jurisdiction,
      punch.role ?? '',
    ])
  }
  return toCsv(rows)
}
