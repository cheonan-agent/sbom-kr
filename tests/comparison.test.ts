import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { check, compare } from '../packages/core/src/index.ts'
import { InputError, PROFILES, RULES } from '../packages/core/src/types.ts'
import { comparisonRows } from '../packages/reports/src/index.ts'

test('comparison counts all occurrences across reasons, not just the sample locations', () => {
  const source = JSON.stringify({
    bomFormat:'CycloneDX', specVersion:'1.7',
    components:Array.from({length:16}, (_, i) => ({
      type:'library', name:'part-' + i, version:'1.0',
      ...(i < 3 ? {supplier:{name:'PRIVATE_MARKER'}} : {}),
    })),
  })
  const comparison = compare(source)
  const {reports} = comparison
  assert.deepEqual(reports.map(r => r.profile), ['base','skt-example','skai-2026','cisa-2026'])
  assert.deepEqual(reports.map(r => r.applied.length), [12,12,13,17])
  const producers = reports[3].findings.filter(f => f.id === 'CMP-06')
  assert.deepEqual(producers.map(f => [f.reason, f.count, f.locations.length]), [
    ['producer_unconfirmed',3,3], ['not_provided',13,10],
  ])
  const rows = comparisonRows(comparison)
  assert.deepEqual(rows.map(row => row.id), RULES)
  const na = {status:'na',count:0}
  assert.deepEqual(rows.find(row => row.id === 'CMP-06')?.cells, [na,na,na,{status:'warn',count:16}])
  assert.deepEqual(rows.find(row => row.id === 'EVD-02')?.cells, [na,na,{status:'warn',count:16},na])
  assert.doesNotMatch(JSON.stringify(comparison), /PRIVATE_MARKER|part-/)
})

test('lockfile-only input retains graph and privacy blocks without creating component findings', () => {
  const source = JSON.stringify({
    bomFormat:'CycloneDX', specVersion:'1.6',
    components:[{type:'file', name:'package-lock.json', 'bom-ref':'file',
      description:'https://name:PRIVATE_MARKER@example.org/lib.git'}],
    dependencies:[{ref:'file', dependsOn:['absent']}],
  })
  const comparison = compare(source)
  assert.equal(comparison.componentCount, 0)
  assert.equal(comparison.excludedLockfileCount, 1)
  assert.equal(comparison.exitCode, 1)
  assert.deepEqual(comparison.reports, PROFILES.map(p => check(source,p)))
  for (const r of comparison.reports) {
    const blocks = r.profile === 'skt-example' ? ['DOC-01','DOC-02','REL-01','SHR-01'] : ['REL-01','SHR-01']
    assert.deepEqual(r.findings.filter(f => f.level === 'block').map(f => f.id), blocks)
    assert(!r.findings.some(f => f.id.startsWith('CMP-') || f.id === 'REL-02'))
  }
  assert.doesNotMatch(JSON.stringify(comparison), /PRIVATE_MARKER|package-lock|example\.org/)
  // Sharing one source scan must not share mutable locations across policies.
  const privacy = comparison.reports.map(r => r.findings.find(f => f.id === 'SHR-01')!)
  privacy[0].locations.length = 0
  for (const f of privacy.slice(1)) assert.deepEqual(f.locations, ['/components/0/description'])
})

test('comparison rejects invalid inputs without emitting partial reports', () => {
  for (const [text, code] of [
    ['{"PRIVATE_MARKER":', 'JSON'],
    ['{"bomFormat":"CycloneDX","specVersion":"1.5"}', 'VERSION'],
    ['{"sbom":1,"sbom":2}', 'DUPLICATE_KEY'],
  ]) {
    assert.throws(() => compare(text), e =>
      e instanceof InputError && e.code === code && !String(e).includes('PRIVATE_MARKER'))
  }
})

test('comparison schema enforces policy order, aggregate exit code and nested report privacy', () => {
  const load = (file: string) => JSON.parse(readFileSync(new URL('../contracts/' + file, import.meta.url), 'utf8'))
  const validate = new Ajv2020({strict:false})
    .addSchema(load('report.schema.json'), 'report.schema.json')
    .compile(load('comparison.schema.json'))
  const doc = load('inputs/supplier.cdx.json')
  const blocked = compare(JSON.stringify(doc))
  assert(validate(blocked), JSON.stringify(validate.errors))
  assert.deepEqual(blocked.reports.map(r => r.exitCode), [0,0,1,0])
  assert.equal(blocked.exitCode, 1)
  const {reports} = blocked
  assert(!validate({...blocked, reports:reports.slice(0,3)}))
  assert(!validate({...blocked, reports:[...reports, reports[0]]}))
  assert(!validate({...blocked, reports:[...reports].reverse()}))
  assert(!validate({...blocked, reports:[reports[0],reports[0],reports[2],reports[3]]}))
  assert(!validate({...blocked, rawDocument:doc}))
  assert(!validate({...blocked, exitCode:0}))
  const altered = structuredClone(blocked)
  altered.reports[3].findings[0].locations = ['/components/0/PRIVATE_MARKER']
  assert(!validate(altered))

  doc.components[1].supplier = {name:'Other vendor'}
  const warnings = compare(JSON.stringify(doc))
  assert.equal(warnings.exitCode, 0)
  assert(validate(warnings), JSON.stringify(validate.errors))
  assert(!validate({...warnings, exitCode:1}))
})
