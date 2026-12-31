import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { check } from '../packages/core/src/index.ts'
import { PROFILES, type Doc, type Report } from '../packages/core/src/types.ts'
import { requestMarkdown, summary } from '../packages/reports/src/index.ts'

const read = (path: string) => readFileSync(new URL('../contracts/' + path, import.meta.url))
const load = (path: string): Doc => JSON.parse(read(path).toString('utf8'))
const validate = new Ajv2020({ strict: false, allErrors: true }).compile(load('report.schema.json'))

function assertContract(report: Report) {
  assert(validate(report), JSON.stringify(validate.errors))
  for (const finding of report.findings) {
    assert(report.applied.includes(finding.id))
    assert.deepEqual(finding.locations, [...new Set(finding.locations)].sort())
    assert(finding.locations.length <= Math.min(10, finding.count))
  }
  assert.equal(report.exitCode, report.findings.some(f => f.level === 'block') ? 1 : 0)
}

for (const [input, profile, golden] of [
  ['repo.spdx', 'base', 'repo.base'],
  ['supplier.cdx', 'skt-example', 'supplier.skt-example'],
  ['supplier.cdx', 'skai-2026', 'supplier.skai-2026'],
  ['supplier.cdx', 'cisa-2026', 'supplier.cisa-2026'],
] as const) {
  test('report schema and exact contract — ' + golden, () => {
    const bytes = read('inputs/' + input + '.json')
    const report = check(bytes, profile)
    assertContract(report)
    assert.deepEqual(report, load('expected/' + golden + '.json'))
    assert.equal(JSON.stringify(report), JSON.stringify(check(bytes.toString('utf8'), profile)))
  })
}

test('legacy GitHub envelope has no effect on pointers, owner requests or diagnostics', () => {
  const bytes = read('inputs/repo.spdx.json')
  const wrapped = JSON.stringify({ sbom: JSON.parse(bytes.toString('utf8')) })
  for (const profile of PROFILES) {
    const raw = check(bytes, profile)
    const viaWrapper = check(wrapped, profile)
    assertContract(viaWrapper)
    assert.deepEqual(viaWrapper, raw)
    assert.equal(requestMarkdown(viaWrapper), requestMarkdown(raw))
    assert.equal(summary(viaWrapper), summary(raw))
  }
})

test('schema rejects invalid exit codes, unknown fields and unsafe pointers', () => {
  const warning = load('expected/supplier.skt-example.json')
  const blocked = load('expected/supplier.skai-2026.json')
  assert(!validate({ ...warning, exitCode: 1 }))
  assert(!validate({ ...blocked, exitCode: 0 }))
  assert(!validate({ ...blocked, exitCode: 2 }))
  assert(!validate({ ...blocked, rawDocument: {} }))
  for (const change of [
    { rawValue: 'PRIVATE_MARKER' }, { id: 'UNKNOWN' }, { count: 0 },
    { locations: ['/packages/0/PRIVATE_MARKER'] }, { locations: ['', ''] },
    { locations: Array.from({ length: 11 }, (_, i) => '/components/' + i) },
  ]) {
    const altered = structuredClone(blocked)
    Object.assign(altered.findings[0], change)
    assert(!validate(altered))
  }
})

test('correcting component supplier clears only the related warning or block', () => {
  for (const profile of PROFILES) {
    const doc = load('inputs/supplier.cdx.json')
    const original = check(JSON.stringify(doc), profile)
    doc.metadata.supplier.name = 'Other delivery company'
    assert.deepEqual(check(JSON.stringify(doc), profile), original)
    doc.components[1].supplier = { name: 'Component vendor' }
    const revised = check(JSON.stringify(doc), profile)
    assertContract(revised)
    assert.equal(revised.exitCode, 0)
    if (profile === 'cisa-2026') {
      assert(!revised.applied.includes('CMP-04'))
      assert.deepEqual(revised.findings.filter(f => f.id !== 'CMP-06'), original.findings.filter(f => f.id !== 'CMP-06'))
      assert.equal(revised.findings.find(f => f.reason === 'producer_unconfirmed')?.count, 2)
      assert.deepEqual(revised.findings.find(f => f.id === 'CMP-06' && f.state === 'missing')?.locations,
        ['/metadata/component/manufacturer'])
      continue
    }
    assert.deepEqual(revised.findings, original.findings.filter(f => f.id !== 'CMP-04'))
    assert.doesNotMatch(requestMarkdown(revised, 'supplier'), /CMP-04/)
    if (profile === 'skai-2026') assert.match(requestMarkdown(revised, 'supplier'), /EVD-02/)
  }
})

test('multiple exposures are counted independently and the safe location list is capped', () => {
  const doc = load('inputs/repo.spdx.json')
  const properties = Array.from({ length: 18 }, (_, i) => ({ value: 'person' + i + '@example.org' }))
  doc.properties = properties
  doc.packages[1].privateExtension = properties
  const report = check(JSON.stringify(doc))
  assertContract(report)
  const emails = report.findings.find(f => f.id === 'SHR-03')!
  assert.equal(emails.count, 36)
  assert.deepEqual(emails.locations, [
    '/packages/1', ...properties.map((_, i) => '/properties/' + i + '/value').sort().slice(0, 9),
  ])
})

test('no untrusted values reach shared JSON, summary or individual Markdown requests', () => {
  const doc = load('inputs/supplier.cdx.json')
  doc.metadata.properties[0].value = '/home/PRIVATE_MARKER/build'
  doc.components[0].description = 'https://name:PRIVATE_MARKER@host.internal'
  doc.components[0].PRIVATE_MARKER = { email: 'PRIVATE_MARKER@example.org' }
  doc.components[1].name = '<span>PRIVATE_MARKER</span>'
  for (const profile of PROFILES) {
    const report = check(JSON.stringify(doc), profile)
    assertContract(report)
    assert.equal(report.exitCode, 1)
    assert.equal(report.findings.find(f => f.id === 'SHR-01')?.level, 'block')
    const text = summary(report)
    const all = requestMarkdown(report)
    const security = requestMarkdown(report, 'security')
    const supplier = requestMarkdown(report, 'supplier')
    for (const output of [JSON.stringify(report), text, all, security, supplier]) {
      assert.doesNotMatch(output, /PRIVATE_MARKER|host\.internal|example\.org|demo-one|Example Publisher|<span>/)
    }
    for (const id of ['SHR-01', 'SHR-02', 'SHR-03']) {
      assert(text.includes(id) && all.includes(id) && security.includes(id))
      assert(!supplier.includes(id))
    }
    const vendorRule = profile === 'cisa-2026' ? 'CMP-06' : 'CMP-04'
    assert(!security.includes(vendorRule))
    assert(supplier.includes(vendorRule))
    const renamed = check(JSON.stringify(doc).replaceAll('PRIVATE_MARKER', 'PRIVATE_RENAMED'), profile)
    assert.deepEqual(renamed, report)
  }
})
