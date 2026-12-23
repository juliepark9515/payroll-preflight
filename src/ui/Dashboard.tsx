import type { AuditResult } from '../engine/types'
import { formatHours, formatMoney } from '../format'

interface DashboardProps {
  audit: AuditResult
}

function ScoreRing({ score }: { score: number }) {
  const radius = 54
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (score / 100) * circumference
  const tone = score >= 85 ? 'good' : score >= 60 ? 'watch' : 'risk'
  return (
    <div className={`score-ring ${tone}`} aria-label={`Payroll readiness score ${score} out of 100`}>
      <svg viewBox="0 0 140 140" role="img">
        <circle className="track" cx="70" cy="70" r={radius} />
        <circle
          className="value"
          cx="70"
          cy="70"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="score-copy">
        <strong>{score}</strong>
        <span>Readiness</span>
      </div>
    </div>
  )
}

export function Dashboard({ audit }: DashboardProps) {
  const maxHours = Math.max(
    1,
    ...audit.byState.map((row) => row.regularHours + row.otHours + row.dtHours),
  )

  return (
    <section className="stack">
      <div className="hero-grid">
        <article className="panel score-panel">
          <p className="eyebrow">Payroll readiness</p>
          <ScoreRing score={audit.totals.readinessScore} />
          <p className="muted">
            Score starts at 100 and drops for critical blockers, compliance-risk findings, and
            warnings. Each category has a capped deduction. Resolve timesheet defects before
            exporting payroll.
          </p>
        </article>
        <div className="kpi-grid">
          <Kpi label="Regular hours" value={formatHours(audit.totals.regularHours)} />
          <Kpi label="1.5x overtime hours" value={formatHours(audit.totals.otHours)} />
          <Kpi label="2.0x double-time hours" value={formatHours(audit.totals.dtHours)} />
          <Kpi label="Estimated gross payroll" value={formatMoney(audit.totals.estimatedGross)} />
          <Kpi
            label="Critical blockers"
            value={String(audit.totals.criticalBlockers)}
            tone={audit.totals.criticalBlockers ? 'risk' : 'good'}
          />
          <Kpi
            label="Compliance risk exposure"
            value={formatMoney(audit.totals.complianceExposure)}
            tone={audit.totals.complianceExposure ? 'watch' : 'good'}
          />
        </div>
      </div>

      <article className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">State breakdown</p>
            <h2>Hours and estimated gross by jurisdiction</h2>
          </div>
          <p className="muted">
            {audit.payPeriod.start} to {audit.payPeriod.end} · workweek starts Sunday
          </p>
        </div>
        <div className="state-chart">
          {audit.byState.map((row) => {
            const total = row.regularHours + row.otHours + row.dtHours
            return (
              <div className="state-row" key={row.jurisdiction}>
                <div className="state-meta">
                  <strong>{row.label}</strong>
                  <span>
                    {row.employeeCount} {row.employeeCount === 1 ? 'employee' : 'employees'} ·{' '}
                    {formatMoney(row.estimatedGross)}
                  </span>
                </div>
                <div className="bar-track" aria-hidden="true">
                  <span
                    className="bar regular"
                    style={{ width: `${(row.regularHours / maxHours) * 100}%` }}
                  />
                  <span className="bar ot" style={{ width: `${(row.otHours / maxHours) * 100}%` }} />
                  <span className="bar dt" style={{ width: `${(row.dtHours / maxHours) * 100}%` }} />
                </div>
                <div className="state-hours">
                  <span>Reg {formatHours(row.regularHours)}</span>
                  <span>OT {formatHours(row.otHours)}</span>
                  <span>DT {formatHours(row.dtHours)}</span>
                  <span>{formatHours(total)} total</span>
                </div>
              </div>
            )
          })}
        </div>
        <ul className="legend">
          <li>
            <i className="swatch regular" /> Regular
          </li>
          <li>
            <i className="swatch ot" /> 1.5x OT
          </li>
          <li>
            <i className="swatch dt" /> 2.0x DT
          </li>
        </ul>
      </article>
    </section>
  )
}

function Kpi({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone?: 'good' | 'watch' | 'risk'
}) {
  return (
    <article className={`kpi ${tone ?? ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  )
}
