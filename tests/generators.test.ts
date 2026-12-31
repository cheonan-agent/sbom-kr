import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { check, compare } from '../packages/core/src/index.ts'
import { PROFILES, type Report, type RuleId } from '../packages/core/src/types.ts'
import { comparisonMarkdown, comparisonSummary, requestMarkdown, summary } from '../packages/reports/src/index.ts'
import { generatorFixtures } from '../scripts/generator-fixtures.mjs'

const cli = fileURLToPath(new URL('../dist/cli.mjs', import.meta.url))
const {version} = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const schema = JSON.parse(readFileSync(new URL('../contracts/report.schema.json', import.meta.url), 'utf8'))
const comparisonSchema = JSON.parse(readFileSync(new URL('../contracts/comparison.schema.json', import.meta.url), 'utf8'))
const ajv = new Ajv2020({strict:false}).addSchema(schema, 'report.schema.json')
const validate = ajv.getSchema('report.schema.json')!
const validateComparison = ajv.compile(comparisonSchema)
const sensitive = /PRIVATE_MARKER|pkg:npm|registry\.npmjs\.org|\/tmp\/|\/home\/|@esbuild|express-app|aquasecurity|OWASP Foundation/

function verifyCli(file: string, args: string[], expected: {exitCode:number}) {
  const run = spawnSync(process.execPath, [cli, 'check', file, ...args, '--json'],
    {encoding:'utf8', timeout:15000, windowsHide:true})
  assert.ifError(run.error)
  assert.equal(run.status, expected.exitCode)
  assert.equal(run.stderr, '')
  assert.doesNotMatch(run.stdout, sensitive)
  assert.deepEqual(JSON.parse(run.stdout), expected)
}

function verifyCisa(report: Report, tool: string, spdx: boolean) {
  const count = report.componentCount
  const syftOrTrivy = tool === 'syft' || tool === 'trivy'
  assert.equal(report.applied.length, 17)
  for (const id of ['CMP-02','CMP-04','EVD-02'] as const) assert(!report.applied.includes(id))
  for (const id of ['CMP-06','CMP-07','DOC-03','DOC-04','DOC-05','DOC-06','REL-02'] as const) {
    assert(report.applied.includes(id))
  }
  assert(report.findings.every(f => report.applied.includes(f.id)))
  // Count the product, but never the lockfile. Trivy SPDX explicitly uses
  // NOASSERTION for the product license and the dependencies' suppliers.
  const missing = (id: RuleId, n = 1) => [id, 'missing', 'not_provided', n]
  const unknown = (id: RuleId, n = 1) => [id, 'unknown', 'no_assertion', n]
  const expected = [
    ...(syftOrTrivy ? [spdx ? unknown('CMP-03') : missing('CMP-03')] : []),
    missing('CMP-05', syftOrTrivy ? count + 1 : 1),
    ...(spdx ? [missing('CMP-06'), unknown('CMP-06', count)] : [missing('CMP-06', count + 1)]),
    ...(tool === 'cdxgen' ? [] : [missing('CMP-07')]),
    ...(syftOrTrivy ? [missing('DOC-01')] : []),
    ...(syftOrTrivy && !spdx ? [missing('DOC-03'), missing('DOC-04')] : []),
    // These tools write their own name or vendor as the author when nobody is named.
    ...(tool === 'bomlens' || tool === 'cdxgen' || (tool === 'trivy' && spdx) ? [['DOC-03','manual','author_review',1]] : []),
    ...(spdx ? [
      ['DOC-04','manual','context_evidence',1],
      ['DOC-05','manual','revision_evidence',1],
    ] : []),
    ['DOC-06','manual','signature_evidence',1],
    ['EVD-01','manual','release_evidence',1],
  ]
  assert.deepEqual(report.findings.map(f => [f.id, f.state, f.reason, f.count]), expected)
}

// Exercise the original generator bytes in both the source engine and the
// distributable CLI. No changes to the spec versions or component arrays.
for (const {name, bytes} of generatorFixtures()) {
  test('pinned generator SBOM — ' + name, t => {
    const [app, tool, kind] = name.split('.')
    const spdx = kind === 'spdx'
    const format = spdx ? 'SPDX-2.3' : tool === 'trivy' ? 'CycloneDX-1.7' : 'CycloneDX-1.6'
    const hasLock = tool === 'syft' || tool === 'trivy'
    // Syft records the project itself as a versioned library. Preserve it.
    const count = (app === 'sbom-kr' ? 37 : 68) + (tool === 'syft' ? 1 : 0)
    const dir = mkdtempSync(join(tmpdir(), 'sbom-kr-generator-'))
    const file = join(dir, 'PRIVATE_MARKER-' + name)
    writeFileSync(file, bytes, {flag: 'wx'})
    t.after(() => { unlinkSync(file); rmdirSync(dir) })

    const reports: Report[] = []
    for (const profile of PROFILES) {
      const report = check(bytes, profile)
      reports.push(report)
      assert(validate(report), JSON.stringify(validate.errors))
      assert.equal(report.schemaVersion, '1')
      assert.equal(report.engineVersion, version)
      assert.equal(report.profile, profile)
      assert.equal(report.format, format)
      assert.equal(report.productCount, 1)
      assert.equal(report.componentCount, count)
      assert.equal(report.excludedLockfileCount, hasLock ? 1 : undefined)
      const {findings} = report
      assert(!findings.some(f => ['CMP-01', 'CMP-02', 'REL-01'].includes(f.id)))
      assert.equal(findings.find(f => f.id === 'EVD-02')?.count, profile === 'skai-2026' ? count : undefined)
      if (profile === 'cisa-2026') {
        verifyCisa(report, tool, spdx)
      } else {
        assert(!findings.some(f => f.id === 'CMP-03'))
        assert.equal(findings.find(f => f.id === 'CMP-05')?.count, hasLock ? count : undefined)
        // Trivy SPDX uses NOASSERTION, which must stay a review item.
        const suppliers = findings.filter(f => f.id === 'CMP-04')
        assert.equal(suppliers.length, 1)
        assert.equal(suppliers[0].count, count)
        assert.equal(suppliers[0].state, spdx ? 'unknown' : 'missing')
      }
      const blockers = profile === 'skt-example' && hasLock ? ['DOC-01'] :
        profile === 'skai-2026' && !spdx ? ['CMP-04'] : []
      assert.deepEqual(findings.filter(f => f.level === 'block').map(f => f.id), blockers)
      assert.equal(report.exitCode, blockers.length ? 1 : 0)

      verifyCli(file, ['--profile', profile], report)
      for (const text of [summary(report), requestMarkdown(report)]) assert.doesNotMatch(text, sensitive)
    }
    const comparison = compare(bytes)
    assert(validateComparison(comparison), JSON.stringify(validateComparison.errors))
    assert.deepEqual(comparison.reports, reports)
    assert.equal(comparison.engineVersion, version)
    assert.equal(comparison.policyVersion, reports[0].policyVersion)
    assert.equal(comparison.format, format)
    assert.equal(comparison.productCount, 1)
    assert.equal(comparison.componentCount, count)
    assert.equal(comparison.excludedLockfileCount, hasLock ? 1 : undefined)
    assert.equal(comparison.exitCode, 1) // SKT or SKAI blocks at least one rule on each original.
    verifyCli(file, ['--compare'], comparison)
    for (const text of [comparisonSummary(comparison), comparisonMarkdown(comparison)]) {
      assert.doesNotMatch(text, sensitive)
      assert.equal(text.includes('파일 항목 1개'), hasLock)
    }
    assert.deepEqual(readFileSync(file), bytes)
  })
}
