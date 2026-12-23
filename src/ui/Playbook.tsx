export function Playbook() {
  return (
    <section className="stack playbook">
      <article className="panel">
        <p className="eyebrow">Employer playbook</p>
        <h2>Plain-English wage rules used by this auditor</h2>
        <p>
          Payroll Preflight applies a deterministic subset of federal, California, and New York
          wage-and-hour rules to hourly timesheets. It is a pre-payroll audit aid for store managers
          and bookkeepers. It is not legal advice, and it does not replace counsel, a payroll
          provider, or a state labor agency.
        </p>
      </article>

      <article className="panel">
        <h3>Federal FLSA — 29 U.S.C. § 207</h3>
        <ul>
          <li>Covered nonexempt employees earn overtime after 40 hours in a workweek.</li>
          <li>The overtime rate is at least 1.5 times the regular rate.</li>
          <li>Texas locations in the sample company follow this federal weekly rule.</li>
          <li>The federal minimum wage used for floor checks is $7.25 per hour.</li>
        </ul>
      </article>

      <article className="panel">
        <h3>California — Lab. Code § 510 and § 226.7</h3>
        <ul>
          <li>Daily overtime: hours over 8 and up to 12 in a workday at 1.5x.</li>
          <li>Daily double-time: hours over 12 in a workday at 2.0x.</li>
          <li>
            Weekly overtime: straight-time hours over 40 at 1.5x. Daily overtime hours are not
            counted again toward the weekly 40-hour trigger.
          </li>
          <li>
            Seventh consecutive workday in a workweek: first 8 hours at 1.5x, hours over 8 at 2.0x.
          </li>
          <li>
            Meal periods: more than 5 hours worked generally requires a 30-minute meal; more than 10
            hours generally requires a second meal. A missing or short meal flags 1 hour of premium
            pay exposure under § 226.7. Limited waivers can apply for short shifts and are noted in
            the finding text.
          </li>
          <li>The 2026 California statewide minimum wage used here is $16.90 per hour.</li>
        </ul>
      </article>

      <article className="panel">
        <h3>New York — 12 NYCRR § 142-2.2 and § 142-2.4</h3>
        <ul>
          <li>Weekly overtime after 40 hours at 1.5x, consistent with the Miscellaneous Wage Order.</li>
          <li>
            Spread of hours: if the span from first clock-in to last clock-out exceeds 10 hours, flag
            1 extra hour at the applicable New York minimum wage.
          </li>
          <li>
            2026 minimum wages used here: $17.00 in New York City, Long Island, and Westchester;
            $16.00 in the remainder of the state.
          </li>
        </ul>
      </article>

      <article className="panel">
        <h3>Universal pre-payroll checks</h3>
        <ul>
          <li>Missing clock-in or clock-out punches</li>
          <li>Overlapping shifts for the same employee</li>
          <li>Single shifts longer than 16 hours</li>
          <li>Duplicate punch rows</li>
          <li>Near-overtime alerts for 36–40 hours in a workweek</li>
          <li>Recorded meal breaks shorter than 30 minutes</li>
        </ul>
      </article>

      <article className="panel">
        <h3>CSV export instructions</h3>
        <ol>
          <li>Clear critical blockers in the exception queue, or document why a row is being paid.</li>
          <li>Open Payroll and download the payroll-ready clean summary CSV.</li>
          <li>
            Import that file into Gusto, ADP, or QuickBooks Payroll using employee ID or name as the
            match key.
          </li>
          <li>Download the audit exception report for the manager file.</li>
        </ol>
      </article>

      <article className="panel">
        <h3>Weekly pre-payroll checklist</h3>
        <ol>
          <li>Confirm every shift has a clock-in and clock-out.</li>
          <li>Repair overlapping, duplicate, or implausibly long punches.</li>
          <li>Review California meal records for shifts over 5 and 10 hours.</li>
          <li>Check New York spreads over 10 hours and add the spread premium if owed.</li>
          <li>Look at 36–40 hour weeks and rebalance remaining shifts if overtime is avoidable.</li>
          <li>Confirm hourly rates meet the federal, California, or New York floor that applies.</li>
          <li>Export the clean summary only after the readiness score and blockers are acceptable.</li>
        </ol>
      </article>
    </section>
  )
}
