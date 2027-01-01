import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compare } from '../packages/core/src/index.ts'

const fixture = readFileSync(new URL('../contracts/inputs/supplier.cdx.json', import.meta.url), 'utf8')

for (const specVersion of ['1.5', '1.6', '1.7']) {
  test(`CycloneDX ${specVersion} accepts a service as the sole SBOM generator`, () => {
    const doc = { ...JSON.parse(fixture), specVersion }
    const baseline = compare(JSON.stringify(doc))
    doc.metadata.tools = { services: [{ 'bom-ref': 'generator', name: 'scanner', version: '1.0.0' }] }
    assert.deepEqual(compare(JSON.stringify(doc)), baseline)
    // A tool service can be referenced without becoming a shipped component.
    doc.dependencies[0].dependsOn.push('generator')
    const complete = compare(JSON.stringify(doc))
    assert.deepEqual(complete, baseline)

    delete doc.metadata.tools.services[0].version
    const incomplete = compare(JSON.stringify(doc))
    assert.deepEqual([incomplete.productCount, incomplete.componentCount], [1, 2])
    for (const [i, report] of incomplete.reports.entries()) {
      const issues = report.findings.filter(f => f.id === 'DOC-02')
      assert.deepEqual(issues.map(f => [f.state, f.reason, ...f.locations]),
        [['missing', 'not_provided', '/metadata/tools']], report.profile)
      assert.deepEqual(report.findings.filter(f => f.id !== 'DOC-02'), complete.reports[i]!.findings)
    }
  })
}
