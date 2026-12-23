# Payroll Preflight

Payroll Preflight is a clean-room, open-source, 100% browser-only pre-payroll timesheet and U.S. state wage-and-hour compliance auditor for small-business employers, store managers, and bookkeepers.

It is industry-agnostic: retail, hospitality, clinics, warehouses, and local services can all drop in hourly punches and review overtime, meal, and spread-of-hours exposure before payroll is submitted.

**Live app:** [https://juliepark9515.github.io/payroll-preflight/](https://juliepark9515.github.io/payroll-preflight/)  
**Source:** [https://github.com/juliepark9515/payroll-preflight](https://github.com/juliepark9515/payroll-preflight)

## Privacy

All processing happens in the browser. Employee names, shifts, and wages never leave the user's device. The app ships with synthetic sample data so it works on first load without an upload.

## What it audits

- **Federal FLSA** (`29 U.S.C. § 207`): weekly overtime after 40 hours at 1.5x
- **California** (`CA Lab. Code § 510`, `§ 226.7`, `§ 512`): daily overtime, daily double-time, weekly overtime without pyramiding, 7th consecutive workday premiums, and meal-break penalty risk
- **New York** (`12 NYCRR § 142-2.2`, `§ 142-2.4`, `§ 142-2.18`): weekly overtime and spread-of-hours exposure
- **Universal timesheet exceptions**: missing punches, overlapping shifts, implausibly long shifts, duplicate rows, near-overtime alerts, and short meal breaks

The sample company is the fictional **Northstar Local Retail & Services**, with 18 hourly employees across Austin (Federal/TX), Oakland (California), and Brooklyn (New York) for the pay period 2026-12-06 through 2026-12-19.

## Disclaimer

Payroll Preflight is a pre-payroll audit aid. It is **not legal advice**, not a payroll processor, and not a substitute for counsel, a payroll provider, or a state labor agency. Confirm every finding before paying employees.

## App modules

1. **Executive dashboard** — readiness score, regular / 1.5x / 2.0x hours, estimated gross payroll, critical blockers, compliance-risk exposure, and state breakdown charts
2. **Exception triage queue** — filter by severity, jurisdiction, and employee; each finding shows shift details, the statutory reference, estimated exposure, and a manager-reviewed toggle
3. **Payroll register and exports** — per-employee hours and estimated gross pay, plus a payroll-ready CSV for Gusto / ADP / QuickBooks Payroll and an audit exception report
4. **CSV upload and column mapper** — drag-and-drop import with auto-detection for Homebase, Square, Toast, SwipeClock, Deputy, and custom spreadsheets
5. **State rules playbook** — plain-English Federal, California, and New York guidance, export instructions, and a weekly pre-payroll checklist

## Local development

```bash
npm install
npm test
npm run dev
```

Production build for local preview:

```bash
npm run build
npm run preview
```

GitHub Pages build (`base` = `/payroll-preflight/`):

```bash
npm run build:pages
```

Local `dev` and `preview` use `base` = `/`.

## Example CSVs

Synthetic files live in [`examples/`](examples/):

- `northstar-canonical.csv` — full Northstar pay period in the canonical schema
- `homebase-export.csv`, `square-export.csv`, `toast-export.csv`, `swipeclock-export.csv`, `deputy-export.csv`
- `custom-spreadsheet.csv`

Canonical columns:

`employee_id, employee_name, date, clock_in, clock_out, meal_start, meal_end, meal_minutes, second_meal_start, second_meal_end, second_meal_minutes, hourly_rate, location, state, role`

## Tests

The deterministic audit engine is covered by Vitest:

```bash
npm test
```

## License

[MIT](LICENSE)
