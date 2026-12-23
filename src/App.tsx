import { useEffect, useMemo, useState } from 'react'
import { SAMPLE_PAY_PERIOD, SAMPLE_PUNCHES } from './data/sample'
import { runAudit } from './engine/audit'
import type { Punch } from './engine/types'
import { Dashboard } from './ui/Dashboard'
import { ImportPanel } from './ui/ImportPanel'
import { Playbook } from './ui/Playbook'
import { Register } from './ui/Register'
import { Triage } from './ui/Triage'
import './index.css'

type Tab = 'dashboard' | 'exceptions' | 'payroll' | 'import' | 'playbook'

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'exceptions', label: 'Exceptions' },
  { id: 'payroll', label: 'Payroll' },
  { id: 'import', label: 'Import' },
  { id: 'playbook', label: 'Playbook' },
]

const RESOLVED_KEY = 'payroll-preflight:resolved'

function loadResolved(): Set<string> {
  try {
    const raw = localStorage.getItem(RESOLVED_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as string[]
    return new Set(parsed)
  } catch {
    return new Set()
  }
}

export default function App() {
  const [tab, setTab] = useState<Tab>('dashboard')
  const [punches, setPunches] = useState<Punch[]>(SAMPLE_PUNCHES)
  const [sourceLabel, setSourceLabel] = useState('Northstar synthetic sample')
  const [resolvedIds, setResolvedIds] = useState<Set<string>>(() => loadResolved())

  const audit = useMemo(
    () =>
      runAudit(punches, {
        weekStartsOn: SAMPLE_PAY_PERIOD.weekStartsOn,
        payPeriodStart: punches === SAMPLE_PUNCHES ? SAMPLE_PAY_PERIOD.start : undefined,
        payPeriodEnd: punches === SAMPLE_PUNCHES ? SAMPLE_PAY_PERIOD.end : undefined,
      }),
    [punches],
  )

  useEffect(() => {
    localStorage.setItem(RESOLVED_KEY, JSON.stringify([...resolvedIds]))
  }, [resolvedIds])

  function toggleResolved(id: string) {
    setResolvedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="brand-kicker">Browser-only pre-payroll auditor</p>
          <h1>Payroll Preflight</h1>
          <p className="muted">
            {audit.companyName} · {sourceLabel} · {audit.employees.length}{' '}
            {audit.employees.length === 1 ? 'employee' : 'employees'}
          </p>
        </div>
        <div className="topbar-meta">
          <span className="privacy-chip">Zero network egress</span>
          <span>
            Pay period {audit.payPeriod.start} – {audit.payPeriod.end}
          </span>
        </div>
      </header>

      <aside className="disclaimer" role="note">
        Payroll Preflight is a pre-payroll audit aid for timesheets and wage-and-hour checks. It is
        not legal advice, not a payroll processor, and not a substitute for counsel or a state labor
        agency. Confirm every finding before paying employees.
      </aside>

      <nav className="tabs" aria-label="Primary">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={tab === item.id ? 'active' : ''}
            onClick={() => setTab(item.id)}
          >
            {item.label}
            {item.id === 'exceptions' ? ` (${audit.findings.length})` : ''}
          </button>
        ))}
      </nav>

      <main>
        {tab === 'dashboard' ? <Dashboard audit={audit} /> : null}
        {tab === 'exceptions' ? (
          <Triage audit={audit} resolvedIds={resolvedIds} onToggleResolved={toggleResolved} />
        ) : null}
        {tab === 'payroll' ? <Register audit={audit} resolvedIds={resolvedIds} /> : null}
        {tab === 'import' ? (
          <ImportPanel
            onApply={(next, label) => {
              setPunches(next)
              setSourceLabel(label)
              setTab('dashboard')
            }}
            onLoadSample={() => {
              setPunches(SAMPLE_PUNCHES)
              setSourceLabel('Northstar synthetic sample')
              setTab('dashboard')
            }}
          />
        ) : null}
        {tab === 'playbook' ? <Playbook /> : null}
      </main>
    </div>
  )
}
