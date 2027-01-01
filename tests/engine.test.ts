import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { evaluate } from '../packages/core/src/evaluate.ts'
import type { Doc, Profile, RuleId } from '../packages/core/src/types.ts'

function fixture(name: string): Doc {
  return JSON.parse(readFileSync(new URL('../contracts/inputs/' + name + '.json', import.meta.url), 'utf8'))
}
const spdxDoc = () => fixture('repo.spdx')
const cycloneDoc = () => fixture('supplier.cdx')
const run = (doc: Doc, profile: Profile = 'base') =>
  evaluate(doc, doc.spdxVersion ? 'SPDX-2.3' : 'CycloneDX-1.6', profile)
const findings = (doc: Doc, id: RuleId, profile?: Profile) =>
  run(doc, profile).flags.filter(flag => flag.id === id)

test('SPDX describes the repository, never the first arbitrary package', () => {
  const doc = spdxDoc()
  doc.packages.reverse()
  const root = doc.packages[1].SPDXID
  const forward = run(doc)
  assert.equal(forward.productCount, 1)
  assert.equal(forward.componentCount, 1)
  assert.equal(findings(doc, 'DOC-01')[0].location, '/packages/1/versionInfo')
  doc.relationships = [{ relationshipType: 'DESCRIBED_BY', spdxElementId: root, relatedSpdxElement: doc.SPDXID }]
  assert.deepEqual(run(doc), forward)
  doc.relationships = []
  doc.documentDescribes = [root]
  assert.deepEqual(run(doc), forward)
  for (const described of [[], doc.packages.map((p: Doc) => p.SPDXID)]) {
    doc.documentDescribes = described
    assert.equal(run(doc).componentCount, 2)
    assert.equal(findings(doc, 'DOC-01')[0].state, 'unknown')
  }
})

test('SPDX shorthand and explicit relationships identify the same product only once', () => {
  const doc = spdxDoc()
  const expected = run(doc)
  const root = doc.packages[0].SPDXID
  doc.documentDescribes = [root]
  assert.deepEqual(run(doc), expected)
  doc.relationships[0] = {spdxElementId:root, relationshipType:'DESCRIBED_BY', relatedSpdxElement:doc.SPDXID}
  assert.deepEqual(run(doc), expected)
})

test('branch labels stay unverified and release evidence is always required', () => {
  const doc = spdxDoc()
  for (const version of ['main', 'master', 'HEAD', 'refs/heads/stable']) {
    doc.packages[0].versionInfo = version
    assert.equal(findings(doc, 'DOC-01', 'skt-example')[0].reason, 'branch_ref')
  }
  doc.packages[0].versionInfo = 'v1.3.4'
  assert.deepEqual(findings(doc, 'DOC-01'), [])
  doc.packages.pop()
  doc.relationships.pop()
  assert.equal(run(doc).componentCount, 0)
  assert.equal(findings(doc, 'EVD-01')[0].state, 'manual')
})

test('multiple creators, legacy tool arrays and timestamps are distinguished', () => {
  const doc = spdxDoc()
  doc.creationInfo.creators = ['Person: Name', 'Tool: Example-Dependency-Graph']
  assert.equal(findings(doc, 'DOC-02', 'skt-example')[0].state, 'unknown')
  doc.creationInfo.creators.push('Tool: protobom-v0.0.0-20261218144205-example+dirty')
  assert.deepEqual(findings(doc, 'DOC-02'), [])
  const cdx = cycloneDoc()
  cdx.metadata.tools = [{ name: 'scanner', version: '2' }]
  assert.deepEqual(findings(cdx, 'DOC-02'), [])
  cdx.metadata.timestamp = '2026-02-29T08:25:00Z'
  assert.equal(findings(cdx, 'DOC-02', 'skt-example')[0].level, 'block')
  cdx.metadata.timestamp = '2024-02-29T08:25:00+09:00'
  delete cdx.metadata.tools
  assert.equal(findings(cdx, 'DOC-02')[0].state, 'missing')
})

test('CDX nested components count once, tools and services remain out of scope', () => {
  const doc = cycloneDoc()
  doc.metadata.component.components = [{ name: 'inside-root', version: '1' }]
  doc.components[0].components = [{ name: 'inside-component' }]
  doc.metadata.tools.components[0]['bom-ref'] = 'tool'
  doc.services = [{ 'bom-ref': 'service', services: [{ 'bom-ref': 'inner' }] }]
  doc.dependencies[2].dependsOn = ['lib-one', 'lib-one', 'tool', 'service', 'inner']
  assert.equal(run(doc).componentCount, 4)
  assert.equal(findings(doc, 'CMP-01')[0].location, '/components/0/components/0/version')
  assert.deepEqual(findings(doc, 'REL-01'), [])
})

test('CDX reference collisions and broken links block once per bad object', () => {
  const doc = cycloneDoc()
  doc.components.push({ 'bom-ref': 'app' })
  doc.dependencies.push({ ref: 'wrong', dependsOn: ['unknown-a', 'unknown-b'] })
  assert.deepEqual(findings(doc, 'REL-01').map(x => [x.reason, x.location, x.level]), [
    ['id_collision', '/components/2/bom-ref', 'block'],
    ['unresolved_local_ref', '/dependencies/3', 'block'],
  ])
})

test('SPDX local files, external references and unresolved targets are different cases', () => {
  const doc = spdxDoc()
  doc.files = [{ SPDXID: 'SPDXRef-File' }]
  for (const ref of ['SPDXRef-File', 'DocumentRef-Other:SPDXRef-Library', 'SPDXRef-Absent']) {
    doc.relationships.push({ spdxElementId: ref, relationshipType: 'DEPENDENCY_OF', relatedSpdxElement: doc.packages[0].SPDXID })
  }
  assert.deepEqual(findings(doc, 'REL-01').map(x => [x.state, x.level]), [['unknown', 'warn'], ['invalid', 'block']])
})

test('SPDX declared and concluded licenses do not overwrite each other', () => {
  const doc = spdxDoc()
  const part = doc.packages[1]
  assert.deepEqual(findings(doc, 'CMP-03'), [])
  part.licenseConcluded = 'Apache-2.0'
  assert.equal(findings(doc, 'CMP-03', 'skai-2026')[0].state, 'unknown')
  delete part.licenseDeclared
  for (const [value, expected] of [['NONE','explicit_none'], ['NOASSERTION','no_assertion'], [' ','not_provided']]) {
    part.licenseConcluded = value
    assert.equal(findings(doc, 'CMP-03')[0].reason, expected)
  }
})

test('product supplier does not backfill components, recipient policy changes only consequences', () => {
  const doc = cycloneDoc()
  const before = run(doc)
  delete doc.metadata.supplier
  assert.deepEqual(run(doc), before)
  assert.equal(findings(doc, 'CMP-04', 'skt-example')[0].level, 'warn')
  assert.equal(findings(doc, 'CMP-04', 'skai-2026')[0].level, 'block')
  doc.components[1].supplier = { name: 'Example' }
  assert.deepEqual(findings(doc, 'CMP-04', 'skai-2026'), [])
  assert.equal(findings(doc, 'EVD-02', 'skai-2026').length, 2)
  assert.deepEqual(findings(doc, 'EVD-02', 'base'), [])
})

test('missing PURL requires exception review, malformed identifiers block SKT only', () => {
  const doc = cycloneDoc()
  const part = doc.components[0]
  delete part.purl
  assert.equal(findings(doc, 'CMP-02', 'skt-example')[0].reason, 'purl_exception')
  assert.equal(findings(doc, 'CMP-02')[0].state, 'missing')
  for (const bad of ['pkg:maven/foo@1', 'pkg:rpm/bar@3', 'pkg:npm/no space', 'PRIVATE_MARKER']) {
    part.purl = bad
    assert.equal(findings(doc, 'CMP-02', 'skt-example')[0].level, 'block')
    assert.equal(findings(doc, 'CMP-02')[0].level, 'warn')
    assert(!JSON.stringify(run(doc)).includes('PRIVATE_MARKER'))
  }
  for (const valid of ['pkg:maven/org.example/example@1', 'pkg:npm/%40scope/lib@1.0.0']) {
    part.purl = valid
    assert.deepEqual(findings(doc, 'CMP-02'), [])
  }
})

test('SHA-2 syntax is checked, unsupported algorithms stay unknown', () => {
  const doc = spdxDoc()
  const part = doc.packages[1]
  part.checksums = [{ algorithm: 'SHA1', checksumValue: 'a'.repeat(40) }]
  assert.equal(findings(doc, 'CMP-05')[0].state, 'unknown')
  part.checksums.push({ algorithm: 'SHA256', checksumValue: 'x'.repeat(64) })
  assert.equal(findings(doc, 'CMP-05')[0].state, 'invalid')
  part.checksums.push({ algorithm: 'SHA512', checksumValue: 'a'.repeat(128) })
  assert.deepEqual(findings(doc, 'CMP-05'), [])
})

test('one problem per component per rule, precedence invalid over missing', () => {
  const doc = cycloneDoc()
  doc.components = [{ name: '', version: 3, hashes: [null], supplier: false, licenses: [42], purl: {} }]
  const issues = run(doc).flags.filter(x => x.id.startsWith('CMP-'))
  assert.equal(issues.length, 5)
  assert.equal(issues.find(x => x.id === 'CMP-01')?.state, 'invalid')
  assert.equal(issues.find(x => x.id === 'CMP-01')?.location, '/components/0/version')
})
