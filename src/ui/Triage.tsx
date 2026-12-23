import { useMemo, useState } from 'react'
import type { AuditResult, Finding, Jurisdiction, Severity } from '../engine/types'
import { formatMoney } from '../format'

interface TriageProps {
  audit: AuditResult
  resolvedIds: Set<string>
  onToggleResolved: (id: string) => void
}

const SEVERITIES: Array<Severity | 'All'> = ['All', 'Critical', 'Compliance Risk', 'Warning']
const JURISDICTIONS: Array<Jurisdiction | 'All'> = ['All', 'FEDERAL', 'CA', 'NY']

export function Triage({ audit, resolvedIds, onToggleResolved }: TriageProps) {
  const [severity, setSeverity] = useState<Severity | 'All'>('All')
  const [jurisdiction, setJurisdiction] = useState<Jurisdiction | 'All'>('All')
  const [employeeId, setEmployeeId] = useState('All')
  const [hideResolved, setHideResolved] = useState(false)

  const findings = useMemo(() => {
    return audit.findings.filter((finding) => {
      if (severity !== 'All' && finding.severity !== severity) return false
      if (jurisdiction !== 'All' && finding.jurisdiction !== jurisdiction) return false
      if (employeeId !== 'All' && finding.employeeId !== employeeId) return false
      if (hideResolved && resolvedIds.has(finding.id)) return false
      return true
    })
  }, [audit.findings, employeeId, hideResolved, jurisdiction, resolvedIds, severity])

  return (
    <section className="stack">
      <article className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Exception triage</p>
            <h2>Review blockers before payroll is submitted</h2>
          </div>
          <p className="muted">
            {findings.length} showing · {resolvedIds.size} marked reviewed
          </p>
        </div>
        <div className="filters">
          <label>
            Severity
            <select value={severity} onChange={(event) => setSeverity(event.target.value as Severity | 'All')}>
              {SEVERITIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label>
            Jurisdiction
            <select
              value={jurisdiction}
              onChange={(event) => setJurisdiction(event.target.value as Jurisdiction | 'All')}
            >
              {JURISDICTIONS.map((item) => (
                <option key={item} value={item}>
                  {item === 'FEDERAL' ? 'Federal / TX' : item === 'All' ? 'All' : item}
                </option>
              ))}
            </select>
          </label>
          <label>
            Employee
            <select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}>
              <option value="All">All employees</option>
              {audit.employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name}
                </option>
              ))}
            </select>
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={hideResolved}
              onChange={(event) => setHideResolved(event.target.checked)}
            />
            Hide reviewed
          </label>
        </div>
      </article>

      <div className="finding-list">
        {findings.length === 0 ? (
          <article className="panel empty">No findings match the current filters.</article>
        ) : (
          findings.map((finding) => (
            <FindingCard
              key={finding.id}
              finding={finding}
              resolved={resolvedIds.has(finding.id)}
              onToggle={() => onToggleResolved(finding.id)}
            />
          ))
        )}
      </div>
    </section>
  )
}

function FindingCard({
  finding,
  resolved,
  onToggle,
}: {
  finding: Finding
  resolved: boolean
  onToggle: () => void
}) {
  return (
    <article className={`finding ${finding.severity.replace(' ', '-').toLowerCase()} ${resolved ? 'resolved' : ''}`}>
      <header>
        <div>
          <span className={`pill ${finding.severity.replace(' ', '-').toLowerCase()}`}>{finding.severity}</span>
          <span className="pill ghost">{finding.jurisdiction === 'FEDERAL' ? 'Federal / TX' : finding.jurisdiction}</span>
          <h3>{finding.title}</h3>
          <p className="muted">
            {finding.employeeName} · {finding.locationName}
            {finding.date ? ` · ${finding.date}` : ''}
            {finding.weekStart ? ` · week of ${finding.weekStart}` : ''}
          </p>
        </div>
        <label className="checkbox review-toggle">
          <input type="checkbox" checked={resolved} onChange={onToggle} />
          Manager reviewed
        </label>
      </header>
      <p>{finding.detail}</p>
      <dl className="finding-meta">
        <div>
          <dt>Shift details</dt>
          <dd>{finding.shiftDetails}</dd>
        </div>
        <div>
          <dt>Rule reference</dt>
          <dd>{finding.ruleRef}</dd>
        </div>
        <div>
          <dt>Estimated exposure</dt>
          <dd>{formatMoney(finding.exposureUsd)}</dd>
        </div>
      </dl>
    </article>
  )
}
