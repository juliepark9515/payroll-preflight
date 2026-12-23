import type { Jurisdiction, NyRegion } from './types'

export const FEDERAL_MIN_WAGE = 7.25
export const CA_MIN_WAGE_2026 = 16.9
export const NY_MIN_WAGE_2026: Record<NyRegion, number> = {
  NYC: 17,
  DOWNSTATE: 17,
  REMAINDER: 16,
}

export const WEEKLY_OT_THRESHOLD = 40
export const NEAR_OT_LOW = 36
export const NEAR_OT_HIGH = 40
export const CA_DAILY_OT_AFTER = 8
export const CA_DAILY_DT_AFTER = 12
export const CA_MEAL_FIRST_AFTER = 5
export const CA_MEAL_SECOND_AFTER = 10
export const MEAL_MIN_MINUTES = 30
export const NY_SPREAD_HOURS = 10
export const IMPLAUSIBLE_SHIFT_HOURS = 16

export const COMPANY_NAME = 'Northstar Local Retail & Services'

export const JURISDICTION_LABEL: Record<Jurisdiction, string> = {
  FEDERAL: 'Federal / TX',
  CA: 'California',
  NY: 'New York',
}

export function minimumWageFor(
  jurisdiction: Jurisdiction,
  nyRegion: NyRegion = 'NYC',
): number {
  if (jurisdiction === 'CA') return CA_MIN_WAGE_2026
  if (jurisdiction === 'NY') return NY_MIN_WAGE_2026[nyRegion]
  return FEDERAL_MIN_WAGE
}
