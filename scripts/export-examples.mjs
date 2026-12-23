import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const examples = join(root, 'examples')

const server = await createServer({
  root,
  server: { middlewareMode: true },
  appType: 'custom',
})

try {
  const sample = await server.ssrLoadModule('/src/data/sample.ts')
  const auditMod = await server.ssrLoadModule('/src/engine/audit.ts')
  const exportsMod = await server.ssrLoadModule('/src/engine/exports.ts')
  const mapper = await server.ssrLoadModule('/src/engine/mapper.ts')

  mkdirSync(examples, { recursive: true })
  const audit = auditMod.runAudit(sample.SAMPLE_PUNCHES, {
    weekStartsOn: sample.SAMPLE_PAY_PERIOD.weekStartsOn,
    payPeriodStart: sample.SAMPLE_PAY_PERIOD.start,
    payPeriodEnd: sample.SAMPLE_PAY_PERIOD.end,
  })

  writeFileSync(join(examples, 'northstar-canonical.csv'), exportsMod.punchesToCanonicalCsv(audit))
  writeFileSync(join(examples, 'homebase-export.csv'), mapper.HOMEBASE_TEMPLATE_CSV)
  writeFileSync(join(examples, 'square-export.csv'), mapper.SQUARE_TEMPLATE_CSV)
  writeFileSync(join(examples, 'toast-export.csv'), mapper.TOAST_TEMPLATE_CSV)
  writeFileSync(join(examples, 'swipeclock-export.csv'), mapper.SWIPECLOCK_TEMPLATE_CSV)
  writeFileSync(join(examples, 'deputy-export.csv'), mapper.DEPUTY_TEMPLATE_CSV)
  writeFileSync(
    join(examples, 'custom-spreadsheet.csv'),
    `Staff Name,Work Day,Start,End,Lunch Mins,Store,ST,Rate
Elena Vasquez,12/07/2026,8:00 AM,6:00 PM,30,Oakland Clinic,CA,22.00
Jordan Hale,12/07/2026,8:00 AM,4:30 PM,30,Austin Warehouse,TX,15.00
Amara Okonkwo,12/11/2026,8:00 AM,7:00 PM,60,Brooklyn Market,NY,21.00
`,
  )
  console.log(`Wrote example CSVs to ${examples}`)
} finally {
  await server.close()
}
