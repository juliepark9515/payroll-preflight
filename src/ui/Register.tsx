import type { AuditResult } from '../engine/types'
import { downloadText } from '../engine/csv'
import { exceptionReportCsv, payrollSummaryCsv } from '../engine/exports'
import { formatHours, formatMoney } from '../format'

interface RegisterProps {
  audit: AuditResult
  resolvedIds: Set<string>
}

export function Register({ audit, resolvedIds }: RegisterProps) {
  return (
    <section className="stack">
      <article className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Payroll register</p>
            <h2>Per-employee hours and estimated gross pay</h2>
          </div>
          <div className="button-row">
            <button
              type="button"
              onClick={() =>
                downloadText('payroll-preflight-clean-summary.csv', payrollSummaryCsv(audit))
              }
            >
              Export payroll-ready CSV
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() =>
                downloadText(
                  'payroll-preflight-exception-report.csv',
                  exceptionReportCsv(audit, resolvedIds),
                )
              }
            >
              Export exception report
            </button>
          </div>
        </div>
        <p className="muted">
          Clean summary is formatted for Gusto, ADP, or QuickBooks Payroll handoff. Meal and spread
          penalty hours are listed separately from worked hours.
        </p>
        <div className="table-wrap desktop-table">
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Location</th>
                <th>Rate</th>
                <th>Regular</th>
                <th>1.5x OT</th>
                <th>2.0x DT</th>
                <th>Meal / spread</th>
                <th>Est. gross</th>
              </tr>
            </thead>
            <tbody>
              {audit.payroll.map((row) => (
                <tr key={row.employeeId}>
                  <td>
                    <strong>{row.employeeName}</strong>
                    <span className="sub">{row.role}</span>
                  </td>
                  <td>
                    {row.locationName}
                    <span className="sub">{row.jurisdiction === 'FEDERAL' ? 'Federal / TX' : row.jurisdiction}</span>
                  </td>
                  <td>{formatMoney(row.hourlyRate)}</td>
                  <td>{formatHours(row.regularHours)}</td>
                  <td>{formatHours(row.otHours)}</td>
                  <td>{formatHours(row.dtHours)}</td>
                  <td>
                    {formatHours(row.mealPenaltyHours + row.spreadPenaltyHours)}
                    <span className="sub">
                      meal {row.mealPenaltyHours} · spread {row.spreadPenaltyHours}
                    </span>
                  </td>
                  <td>{formatMoney(row.estimatedGross)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mobile-cards">
          {audit.payroll.map((row) => (
            <article className="pay-card" key={row.employeeId}>
              <header>
                <strong>{row.employeeName}</strong>
                <span>{formatMoney(row.estimatedGross)}</span>
              </header>
              <p>
                {row.locationName} · {row.jurisdiction === 'FEDERAL' ? 'Federal / TX' : row.jurisdiction}
              </p>
              <dl>
                <div>
                  <dt>Regular</dt>
                  <dd>{formatHours(row.regularHours)}</dd>
                </div>
                <div>
                  <dt>1.5x OT</dt>
                  <dd>{formatHours(row.otHours)}</dd>
                </div>
                <div>
                  <dt>2.0x DT</dt>
                  <dd>{formatHours(row.dtHours)}</dd>
                </div>
                <div>
                  <dt>Penalties</dt>
                  <dd>{formatHours(row.mealPenaltyHours + row.spreadPenaltyHours)}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </article>
    </section>
  )
}
