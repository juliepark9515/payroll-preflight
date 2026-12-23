import type { Employee, Jurisdiction, MealBreak, NyRegion, Punch } from '../engine/types'
import { COMPANY_NAME } from '../engine/constants'

export const SAMPLE_PAY_PERIOD = {
  start: '2026-12-06',
  end: '2026-12-19',
  weekStartsOn: 0,
}

const LOCATIONS = {
  tx: {
    locationId: 'austin-warehouse',
    locationName: 'Northstar Austin Warehouse',
    jurisdiction: 'FEDERAL' as Jurisdiction,
  },
  ca: {
    locationId: 'oakland-clinic-retail',
    locationName: 'Northstar Oakland Clinic & Retail',
    jurisdiction: 'CA' as Jurisdiction,
  },
  ny: {
    locationId: 'brooklyn-market',
    locationName: 'Northstar Brooklyn Market',
    jurisdiction: 'NY' as Jurisdiction,
    nyRegion: 'NYC' as NyRegion,
  },
}

export const SAMPLE_EMPLOYEES: Employee[] = [
  { id: 'NS-TX-01', name: 'Maya Chen', role: 'Warehouse lead', hourlyRate: 18.5, ...LOCATIONS.tx },
  { id: 'NS-TX-02', name: 'Jordan Hale', role: 'Picker', hourlyRate: 15, ...LOCATIONS.tx },
  { id: 'NS-TX-03', name: 'Priya Nair', role: 'Receiver', hourlyRate: 16.25, ...LOCATIONS.tx },
  { id: 'NS-TX-04', name: 'Luis Ortega', role: 'Packer', hourlyRate: 14.5, ...LOCATIONS.tx },
  { id: 'NS-TX-05', name: 'Sam Whitaker', role: 'Inventory clerk', hourlyRate: 17, ...LOCATIONS.tx },
  { id: 'NS-TX-06', name: 'Avery Brooks', role: 'Driver helper', hourlyRate: 15.75, ...LOCATIONS.tx },
  { id: 'NS-CA-01', name: 'Elena Vasquez', role: 'Clinic coordinator', hourlyRate: 22, ...LOCATIONS.ca },
  { id: 'NS-CA-02', name: 'Noah Kim', role: 'Retail associate', hourlyRate: 18.5, ...LOCATIONS.ca },
  { id: 'NS-CA-03', name: 'Fatima Rahman', role: 'Medical assistant', hourlyRate: 19.25, ...LOCATIONS.ca },
  { id: 'NS-CA-04', name: 'Chris Delgado', role: 'Front desk', hourlyRate: 17.5, ...LOCATIONS.ca },
  { id: 'NS-CA-05', name: 'Harper Singh', role: 'Stock lead', hourlyRate: 20, ...LOCATIONS.ca },
  { id: 'NS-CA-06', name: 'Riley Thompson', role: 'Evening associate', hourlyRate: 18, ...LOCATIONS.ca },
  { id: 'NS-NY-01', name: 'Amara Okonkwo', role: 'Shift lead', hourlyRate: 21, ...LOCATIONS.ny },
  { id: 'NS-NY-02', name: 'Benito Cruz', role: 'Market associate', hourlyRate: 18, ...LOCATIONS.ny },
  { id: 'NS-NY-03', name: 'Sophie Laurent', role: 'Cashier', hourlyRate: 19.5, ...LOCATIONS.ny },
  { id: 'NS-NY-04', name: 'Malik Johnson', role: 'Stocker', hourlyRate: 17.5, ...LOCATIONS.ny },
  { id: 'NS-NY-05', name: 'Dana Petrov', role: 'Closer', hourlyRate: 20.25, ...LOCATIONS.ny },
  { id: 'NS-NY-06', name: 'Owen Bradley', role: 'Floor associate', hourlyRate: 18.75, ...LOCATIONS.ny },
]

let punchSeq = 0

function meal(date: string, start: string, end: string, minutes: number): MealBreak {
  return {
    start: `${date}T${start}:00`,
    end: `${date}T${end}:00`,
    minutes,
  }
}

function punch(
  employee: Employee,
  date: string,
  clockIn: string | null,
  clockOut: string | null,
  meals: MealBreak[] = [],
): Punch {
  punchSeq += 1
  return {
    id: `${employee.id}-${date}-${punchSeq}`,
    employeeId: employee.id,
    employeeName: employee.name,
    locationId: employee.locationId,
    locationName: employee.locationName,
    jurisdiction: employee.jurisdiction,
    nyRegion: employee.nyRegion,
    date,
    clockIn: clockIn ? `${date}T${clockIn}:00` : null,
    clockOut: clockOut ? `${date}T${clockOut}:00` : null,
    meals,
    hourlyRate: employee.hourlyRate,
    role: employee.role,
    sourceRow: punchSeq + 1,
  }
}

function standardMeal(date: string): MealBreak[] {
  return [meal(date, '12:00', '12:30', 30)]
}

function byId(id: string): Employee {
  const employee = SAMPLE_EMPLOYEES.find((item) => item.id === id)
  if (!employee) throw new Error(`Missing sample employee ${id}`)
  return employee
}

function buildSamplePunches(): Punch[] {
  punchSeq = 0
  const rows: Punch[] = []
  const add = (...items: Punch[]) => {
    rows.push(...items)
  }

  const maya = byId('NS-TX-01')
  const jordan = byId('NS-TX-02')
  const priya = byId('NS-TX-03')
  const luis = byId('NS-TX-04')
  const sam = byId('NS-TX-05')
  const avery = byId('NS-TX-06')
  const elena = byId('NS-CA-01')
  const noah = byId('NS-CA-02')
  const fatima = byId('NS-CA-03')
  const chris = byId('NS-CA-04')
  const harper = byId('NS-CA-05')
  const riley = byId('NS-CA-06')
  const amara = byId('NS-NY-01')
  const benito = byId('NS-NY-02')
  const sophie = byId('NS-NY-03')
  const malik = byId('NS-NY-04')
  const dana = byId('NS-NY-05')
  const owen = byId('NS-NY-06')

  const weekdays = [
    '2026-12-07',
    '2026-12-08',
    '2026-12-09',
    '2026-12-10',
    '2026-12-11',
    '2026-12-14',
    '2026-12-15',
    '2026-12-16',
    '2026-12-17',
    '2026-12-18',
  ]

  for (const date of weekdays) {
    add(punch(maya, date, '08:00', '16:30', standardMeal(date)))
    add(punch(sophie, date, '09:00', '17:30', standardMeal(date)))
  }

  for (const date of ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']) {
    add(punch(jordan, date, '08:00', '16:30', standardMeal(date)))
  }
  add(punch(jordan, '2026-12-12', '10:00', '14:00'))
  for (const date of ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']) {
    add(punch(jordan, date, '08:00', '16:30', standardMeal(date)))
  }

  for (const date of ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10']) {
    add(punch(priya, date, '08:00', '16:30', standardMeal(date)))
  }
  add(punch(priya, '2026-12-11', '08:00', '14:30', standardMeal('2026-12-11')))
  for (const date of ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']) {
    add(punch(priya, date, '08:00', '16:30', standardMeal(date)))
  }

  for (const date of weekdays) {
    if (date === '2026-12-09') {
      add(punch(luis, date, '08:00', null, standardMeal(date)))
    } else {
      add(punch(luis, date, '07:30', '16:00', standardMeal(date)))
    }
  }

  for (const date of weekdays) {
    add(punch(sam, date, '08:00', '16:30', standardMeal(date)))
  }
  add(punch(sam, '2026-12-10', '15:00', '19:00'))

  for (const date of weekdays) {
    if (date === '2026-12-15') {
      add(punch(avery, date, '08:00', '16:20', [meal(date, '12:00', '12:20', 20)]))
    } else {
      add(punch(avery, date, '08:00', '16:30', standardMeal(date)))
    }
  }

  for (const date of ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-14', '2026-12-15']) {
    add(punch(elena, date, '08:00', '18:00', standardMeal(date)))
  }
  for (const date of ['2026-12-10', '2026-12-11', '2026-12-16', '2026-12-17', '2026-12-18']) {
    add(punch(elena, date, '08:00', '16:30', standardMeal(date)))
  }

  for (const date of weekdays) {
    if (date === '2026-12-16') {
      add(
        punch(noah, date, '06:30', '21:00', [
          meal(date, '11:00', '11:30', 30),
          meal(date, '16:30', '17:00', 30),
        ]),
      )
    } else {
      add(punch(noah, date, '09:00', '17:30', standardMeal(date)))
    }
  }

  for (const date of [
    '2026-12-06',
    '2026-12-07',
    '2026-12-08',
    '2026-12-09',
    '2026-12-10',
    '2026-12-11',
    '2026-12-12',
  ]) {
    add(punch(fatima, date, '08:00', '16:30', standardMeal(date)))
  }
  for (const date of ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']) {
    add(punch(fatima, date, '08:00', '16:30', standardMeal(date)))
  }

  for (const date of weekdays) {
    if (date === '2026-12-07') {
      add(punch(chris, date, '08:00', '16:30'))
    } else {
      add(punch(chris, date, '08:00', '16:30', standardMeal(date)))
    }
  }

  for (const date of [
    '2026-12-06',
    '2026-12-07',
    '2026-12-08',
    '2026-12-09',
    '2026-12-10',
    '2026-12-11',
  ]) {
    add(punch(harper, date, '08:00', '16:30', standardMeal(date)))
  }
  for (const date of ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']) {
    add(punch(harper, date, '08:00', '16:30', standardMeal(date)))
  }

  for (const date of weekdays) {
    if (date === '2026-12-18') {
      add(punch(riley, date, '08:00', '19:30', standardMeal(date)))
    } else {
      add(punch(riley, date, '11:00', '19:30', standardMeal(date)))
    }
  }

  for (const date of weekdays) {
    if (date === '2026-12-11') {
      add(punch(amara, date, '08:00', '19:00', [meal(date, '12:00', '13:00', 60)]))
    } else {
      add(punch(amara, date, '08:00', '16:30', standardMeal(date)))
    }
  }

  for (const date of ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']) {
    add(punch(benito, date, '10:00', '18:30', standardMeal(date)))
  }
  add(punch(benito, '2026-12-12', '10:00', '15:00'))
  for (const date of ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']) {
    add(punch(benito, date, '10:00', '18:30', standardMeal(date)))
  }

  for (const date of weekdays) {
    add(punch(malik, date, '07:00', '15:30', standardMeal(date)))
  }
  add(punch(malik, '2026-12-08', '07:00', '15:30', standardMeal('2026-12-08')))

  for (const date of weekdays) {
    if (date === '2026-12-17') {
      add(punch(dana, date, '06:00', '23:30', [meal(date, '12:00', '12:30', 30)]))
    } else {
      add(punch(dana, date, '12:00', '20:30', standardMeal(date)))
    }
  }

  for (const date of ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10']) {
    add(punch(owen, date, '09:00', '17:30', standardMeal(date)))
  }
  add(punch(owen, '2026-12-11', '09:00', '14:30'))
  add(punch(owen, '2026-12-14', null, '17:30', standardMeal('2026-12-14')))
  for (const date of ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']) {
    add(punch(owen, date, '09:00', '17:30', standardMeal(date)))
  }

  return rows
}

export const SAMPLE_PUNCHES: Punch[] = buildSamplePunches()

export const SAMPLE_COMPANY = {
  name: COMPANY_NAME,
  payPeriod: SAMPLE_PAY_PERIOD,
  employees: SAMPLE_EMPLOYEES,
  punches: SAMPLE_PUNCHES,
}
