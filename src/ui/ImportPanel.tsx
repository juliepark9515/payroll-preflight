import { useMemo, useState } from 'react'
import { downloadText } from '../engine/csv'
import {
  CANONICAL_FIELDS,
  CANONICAL_TEMPLATE_CSV,
  DEPUTY_TEMPLATE_CSV,
  HOMEBASE_TEMPLATE_CSV,
  SQUARE_TEMPLATE_CSV,
  SWIPECLOCK_TEMPLATE_CSV,
  TOAST_TEMPLATE_CSV,
  autoDetectMapping,
  detectVendor,
  parseTable,
  rowsToPunches,
  type CanonicalField,
  type ColumnMapping,
  type MappingDefaults,
  type ParsedTable,
} from '../engine/mapper'
import type { Jurisdiction, NyRegion, Punch } from '../engine/types'

interface ImportPanelProps {
  onApply: (punches: Punch[], sourceLabel: string) => void
  onLoadSample: () => void
}

const FIELD_LABELS: Record<CanonicalField, string> = {
  employee_id: 'Employee ID',
  employee_name: 'Employee name',
  date: 'Work date',
  clock_in: 'Clock in',
  clock_out: 'Clock out',
  meal_start: 'Meal start',
  meal_end: 'Meal end',
  meal_minutes: 'Meal minutes',
  second_meal_start: 'Second meal start',
  second_meal_end: 'Second meal end',
  second_meal_minutes: 'Second meal minutes',
  hourly_rate: 'Hourly rate',
  location: 'Location',
  state: 'State / jurisdiction',
  role: 'Role',
}

export function ImportPanel({ onApply, onLoadSample }: ImportPanelProps) {
  const [table, setTable] = useState<ParsedTable | null>(null)
  const [mapping, setMapping] = useState<ColumnMapping>({})
  const [error, setError] = useState<string | null>(null)
  const [defaults, setDefaults] = useState<MappingDefaults>({
    jurisdiction: 'FEDERAL',
    nyRegion: 'NYC',
    hourlyRate: 16,
    locationName: 'Uploaded location',
  })
  const [dragOver, setDragOver] = useState(false)

  const vendor = table ? detectVendor(table.headers) : null
  const preview = useMemo(() => table?.rows.slice(0, 5) ?? [], [table])

  async function ingestFile(file: File) {
    setError(null)
    try {
      const text = await file.text()
      const parsed = parseTable(text, file.name)
      if (parsed.headers.length === 0) {
        setError('The file did not contain a header row.')
        return
      }
      setTable(parsed)
      setMapping(autoDetectMapping(parsed.headers))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to read that CSV.')
    }
  }

  function applyMapping() {
    if (!table) return
    if (!mapping.clock_in && !mapping.clock_out && !mapping.date) {
      setError('Map at least a date or clock-in column before importing.')
      return
    }
    const punches = rowsToPunches(table, mapping, defaults)
    onApply(punches, table.sourceName)
  }

  return (
    <section className="stack">
      <article className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Timesheet import</p>
            <h2>Upload a CSV and map columns locally</h2>
          </div>
          <button type="button" className="secondary" onClick={onLoadSample}>
            Reload Northstar sample
          </button>
        </div>
        <p className="muted">
          Files stay in this browser. Payroll Preflight never uploads employee names, punches, or
          wages.
        </p>
        <label
          className={`dropzone ${dragOver ? 'active' : ''}`}
          onDragOver={(event) => {
            event.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragOver(false)
            const file = event.dataTransfer.files[0]
            if (file) void ingestFile(file)
          }}
        >
          <strong>Drop a CSV here or choose a file</strong>
          <span>Homebase, Square, Toast, SwipeClock, Deputy, or a custom spreadsheet</span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void ingestFile(file)
            }}
          />
        </label>
        {error ? <p className="error">{error}</p> : null}
      </article>

      <article className="panel">
        <p className="eyebrow">Sample templates</p>
        <h2>Download a starter CSV</h2>
        <div className="button-row wrap">
          <TemplateButton filename="payroll-preflight-canonical.csv" csv={CANONICAL_TEMPLATE_CSV} label="Canonical" />
          <TemplateButton filename="homebase-sample.csv" csv={HOMEBASE_TEMPLATE_CSV} label="Homebase" />
          <TemplateButton filename="square-sample.csv" csv={SQUARE_TEMPLATE_CSV} label="Square" />
          <TemplateButton filename="toast-sample.csv" csv={TOAST_TEMPLATE_CSV} label="Toast" />
          <TemplateButton filename="swipeclock-sample.csv" csv={SWIPECLOCK_TEMPLATE_CSV} label="SwipeClock" />
          <TemplateButton filename="deputy-sample.csv" csv={DEPUTY_TEMPLATE_CSV} label="Deputy" />
        </div>
      </article>

      {table ? (
        <article className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Column mapper</p>
              <h2>
                {table.sourceName} · {vendor} · {table.rows.length} rows
              </h2>
            </div>
            <button type="button" onClick={applyMapping}>
              Run audit on mapped punches
            </button>
          </div>
          <div className="mapper-grid">
            {CANONICAL_FIELDS.map((field) => (
              <label key={field}>
                {FIELD_LABELS[field]}
                <select
                  value={mapping[field] ?? ''}
                  onChange={(event) =>
                    setMapping((current) => ({
                      ...current,
                      [field]: event.target.value || undefined,
                    }))
                  }
                >
                  <option value="">Not mapped</option>
                  {table.headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <div className="defaults-grid">
            <label>
              Default jurisdiction
              <select
                value={defaults.jurisdiction}
                onChange={(event) =>
                  setDefaults((current) => ({
                    ...current,
                    jurisdiction: event.target.value as Jurisdiction,
                  }))
                }
              >
                <option value="FEDERAL">Federal / TX</option>
                <option value="CA">California</option>
                <option value="NY">New York</option>
              </select>
            </label>
            <label>
              Default NY region
              <select
                value={defaults.nyRegion}
                onChange={(event) =>
                  setDefaults((current) => ({
                    ...current,
                    nyRegion: event.target.value as NyRegion,
                  }))
                }
              >
                <option value="NYC">New York City</option>
                <option value="DOWNSTATE">Long Island / Westchester</option>
                <option value="REMAINDER">Remainder of NY</option>
              </select>
            </label>
            <label>
              Default hourly rate
              <input
                type="number"
                min="0"
                step="0.01"
                value={defaults.hourlyRate}
                onChange={(event) =>
                  setDefaults((current) => ({
                    ...current,
                    hourlyRate: Number(event.target.value),
                  }))
                }
              />
            </label>
            <label>
              Default location
              <input
                value={defaults.locationName}
                onChange={(event) =>
                  setDefaults((current) => ({ ...current, locationName: event.target.value }))
                }
              />
            </label>
          </div>
          <div className="table-wrap desktop-table">
            <table>
              <thead>
                <tr>
                  {table.headers.map((header) => (
                    <th key={header}>{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.map((row, index) => (
                  <tr key={index}>
                    {table.headers.map((header, cellIndex) => (
                      <td key={header}>{row[cellIndex]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mobile-cards">
            {preview.map((row, index) => (
              <article className="pay-card" key={index}>
                <dl>
                  {table.headers.map((header, cellIndex) => (
                    <div key={header}>
                      <dt>{header}</dt>
                      <dd>{row[cellIndex] || '—'}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}
          </div>
        </article>
      ) : null}
    </section>
  )
}

function TemplateButton({ filename, csv, label }: { filename: string; csv: string; label: string }) {
  return (
    <button type="button" className="secondary" onClick={() => downloadText(filename, csv)}>
      {label} template
    </button>
  )
}
