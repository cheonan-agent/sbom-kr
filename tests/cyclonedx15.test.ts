import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { check } from '../packages/core/src/index.ts'
import { InputError, PROFILES, type Doc, type Profile, type RuleId } from '../packages/core/src/types.ts'
import { requestMarkdown, summary } from '../packages/reports/src/index.ts'

const read = (path: string) => JSON.parse(readFileSync(new URL('../contracts/' + path, import.meta.url), 'utf8'))
const validate = new Ajv2020({strict: false}).compile(read('report.schema.json'))
// The supplier example uses only fields that 1.5, 1.6 and 1.7 share.
const fixture = (specVersion: unknown = '1.5'): Doc => ({...read('inputs/supplier.cdx.json'), specVersion})
function inspect(doc: Doc, profile: Profile = 'cisa-2026') {
  const report = check(JSON.stringify(doc), profile)
  assert(validate(report), JSON.stringify(validate.errors))
  return report
}
const issues = (doc: Doc, id: RuleId, profile?: Profile) =>
  inspect(doc, profile).findings.filter(f => f.id === id).map(f => [f.reason, ...f.locations])

test('1.5 is accepted only as the exact specVersion string', () => {
  assert.equal(inspect(fixture()).format, 'CycloneDX-1.5')
  for (const specVersion of [1.5, '1.5.0', '1.5 ', '1.4', ['1.5']]) {
    assert.throws(() => inspect(fixture(specVersion)), e => e instanceof InputError && e.code === 'VERSION')
  }
})

test('1.5 and 1.6 get the same findings on every profile, apart from the name of the producer field', () => {
  for (const profile of PROFILES) {
    const report = JSON.stringify(inspect(fixture(), profile))
      .replace('CycloneDX-1.5', 'CycloneDX-1.6').replaceAll('/author"', '/manufacturer"')
    assert.deepEqual(JSON.parse(report), inspect(fixture('1.6'), profile))
  }
})

test('a 1.5 component names its producer in author, not in the fields added by 1.6', () => {
  const doc = fixture()
  const [supplied, bare] = doc.components
  doc.metadata.component.author = 'Example vendor'
  assert.deepEqual(issues(doc, 'CMP-06'),
    [['producer_unconfirmed','/components/0/supplier'], ['not_provided','/components/1/author']])
  supplied.author = bare.author = 'Example developers'
  assert.deepEqual(issues(doc, 'CMP-06'), [])
  for (const [author, reason] of [['NOASSERTION','no_assertion'], ['unknown','field_uncertain'],
    [' ','not_provided'], [{name:'Example developers'},'malformed']]) {
    bare.author = author
    assert.deepEqual(issues(doc, 'CMP-06'), [[reason,'/components/1/author']])
  }
  delete bare.author
  bare.manufacturer = {name:'Example vendor'}
  bare.authors = [{name:'Example developers'}]
  assert.deepEqual(issues(doc, 'CMP-06'), [['not_provided','/components/1/author']])
})

test('metadata.manufacture is the producer of the product, not of its components or of the SBOM', () => {
  const doc = fixture()
  const { metadata, components } = doc
  for (const part of components) part.author = 'Example developers'
  assert.deepEqual(issues(doc, 'CMP-06'), [['not_provided','/metadata/component/author']])
  for (const [manufacture, reason, location] of [[{},'not_provided','/name'], ['Example vendor','malformed',''],
    [{name:'NOASSERTION'},'no_assertion','/name']]) {
    metadata.manufacture = manufacture
    assert.deepEqual(issues(doc, 'CMP-06'), [[reason,'/metadata/manufacture' + location]])
  }
  // An unknown author was stated, so an empty manufacture must not turn it into a missing one.
  metadata.component.author = 'unknown'
  metadata.manufacture = {}
  assert.deepEqual(issues(doc, 'CMP-06'), [['field_uncertain','/metadata/component/author']])
  metadata.manufacture = {name:'Example vendor'}
  assert.deepEqual(issues(doc, 'CMP-06'), [])
  delete components[1].author
  assert.deepEqual(issues(doc, 'CMP-06'), [['not_provided','/components/1/author']])
  // Only metadata.authors names the author of a 1.5 SBOM.
  metadata.manufacturer = {name:'Example vendor'}
  assert.deepEqual(issues(doc, 'DOC-03'), [['not_provided','/metadata/authors']])
  metadata.authors = [{name:'Release team'}]
  assert.deepEqual(issues(doc, 'DOC-03'), [])
})

test('the producer names that 1.6 deprecated do not change a 1.6 or 1.7 report', () => {
  for (const version of ['1.6','1.7']) {
    const doc = fixture(version)
    const before = inspect(doc)
    doc.metadata.manufacture = {name:'Example vendor'}
    for (const part of [doc.metadata.component, ...doc.components]) part.author = 'Example developers'
    assert.deepEqual(inspect(doc), before)
  }
})

test('the output of npm sbom passes the default check as it is', () => {
  // Reduced from npm 11.13.0, which writes the older list form of tools.
  const component = (type: string, name: string, more: Doc) => ({'bom-ref':name + '@1.0.0', type, name, version:'1.0.0',
    scope:'required', purl:'pkg:npm/' + name + '@1.0.0', ...more})
  const doc = {
    $schema:'http://cyclonedx.org/schema/bom-1.5.schema.json', bomFormat:'CycloneDX', specVersion:'1.5',
    serialNumber:'urn:uuid:3e671687-395b-41f5-a30f-a58921a69b79', version:1,
    metadata:{ timestamp:'2027-01-01T00:00:00.000Z', lifecycles:[{phase:'build'}],
      tools:[{vendor:'npm', name:'cli', version:'11.13.0'}],
      component:component('application', 'example-app', {properties:[], externalReferences:[]}) },
    components:[component('library', 'example-lib', { author:'Example <developer@example.org>',
      properties:[{name:'cdx:npm:package:path', value:'node_modules/example-lib'}],
      hashes:[{alg:'SHA-512', content:'a'.repeat(128)}], licenses:[{license:{id:'MIT'}}] })],
    dependencies:[{ref:'example-app@1.0.0', dependsOn:['example-lib@1.0.0']}, {ref:'example-lib@1.0.0', dependsOn:[]}],
  }
  const report = inspect(doc, 'base')
  assert.deepEqual([report.exitCode, report.productCount, report.componentCount], [0, 1, 1])
  assert.deepEqual(report.findings.map(f => [f.id, f.reason]),
    [['CMP-04','not_provided'], ['EVD-01','release_evidence'], ['SHR-03','email']])
  assert.deepEqual(issues(doc, 'DOC-02'), [])
  assert.deepEqual(issues(doc, 'DOC-04'), [])
  assert.deepEqual(issues(doc, 'CMP-06'), [['not_provided','/metadata/component/author']])
  doc.metadata.tools[0].version = ''
  assert.deepEqual(issues(doc, 'DOC-02'), [['not_provided','/metadata/tools']])
})

test('a 1.7 version range does not replace the version of a 1.5 component', () => {
  const doc = fixture()
  delete doc.components[0].version
  Object.assign(doc.components[0], {isExternal:true, versionRange:'vers:npm/>=2.0.0|<5.0.0'})
  for (const profile of PROFILES) {
    assert.deepEqual(issues(doc, 'CMP-01', profile), [['not_provided','/components/0/version']])
    assert.equal(inspect(doc, profile).exitCode, 1)
  }
})

test('names in the 1.5 producer fields never reach the output', () => {
  const doc = fixture()
  doc.metadata.manufacture = {name:'PRIVATE_MARKER', contact:[{email:'PRIVATE_MARKER@example.org'}]}
  doc.metadata.component.author = ['PRIVATE_MARKER']
  doc.components[0].author = 'PRIVATE_MARKER <PRIVATE_MARKER@example.org>'
  const report = inspect(doc)
  assert.deepEqual(issues(doc, 'SHR-03'), [['email','/components/0','/metadata']])
  for (const text of [JSON.stringify(report), summary(report), requestMarkdown(report)]) {
    assert.doesNotMatch(text, /PRIVATE_MARKER|example\.org/)
  }
})
