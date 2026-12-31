import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { check } from '../packages/core/src/index.ts'
import type { Doc, RuleId } from '../packages/core/src/types.ts'
import { requestMarkdown, summary } from '../packages/reports/src/index.ts'

const fixture = (name = 'supplier.cdx'): Doc =>
  JSON.parse(readFileSync(new URL('../contracts/inputs/' + name + '.json', import.meta.url), 'utf8'))
const inspect = (doc: Doc) => check(JSON.stringify(doc), 'cisa-2026')
const issues = (doc: Doc, id: RuleId) => inspect(doc).findings.filter(f => f.id === id)
const reason = (doc: Doc, id: RuleId) => issues(doc, id).map(f => f.reason)

test('CISA includes the one target once and keeps product/version distinct from SBOM revision', () => {
  const doc = fixture()
  const product = doc.metadata.component
  const report = inspect(doc)
  assert.equal(report.componentCount, 2)
  for (const id of ['CMP-03','CMP-05','CMP-07']) {
    const found = report.findings.filter(f => f.id === id)
    assert.equal(found.length, 1)
    assert.equal(found[0].count, 1)
    assert.match(found[0].locations[0], /^\/metadata\/component\//)
  }
  delete doc.version
  assert.deepEqual(reason(doc,'DOC-05'), ['not_provided'])
  assert.deepEqual(reason(doc,'DOC-01'), [])
  for (const v of [0, -1, '1', 1.5, null]) {
    doc.version = v
    assert.deepEqual(reason(doc,'DOC-05'), ['malformed'])
  }
  doc.version = 2
  delete product.version
  assert.deepEqual(reason(doc,'DOC-05'), [])
  assert.deepEqual(reason(doc,'DOC-01'), ['not_provided'])
  assert.deepEqual(reason(doc,'CMP-01'), [])
  delete doc.components[0].version
  assert.equal(inspect(doc).exitCode, 1)
})

test('CISA distinguishes the author from the tool and a delivery organization', () => {
  const doc = fixture()
  const m = doc.metadata
  assert.deepEqual(reason(doc,'DOC-03'), ['not_provided'])
  m.authors = [{name:'Example-Generator 1.0.0'}]
  assert.deepEqual(reason(doc,'DOC-03'), ['author_review'])
  m.authors.push({name:'Quality team'})
  assert.deepEqual(reason(doc,'DOC-03'), [])
  m.authors = [{name:'NOASSERTION'}]
  assert.deepEqual(reason(doc,'DOC-03'), ['no_assertion'])
  m.manufacturer = {name:'Quality team'}
  assert.deepEqual(reason(doc,'DOC-03'), [])
  const spdx = fixture('repo.spdx')
  const creators = spdx.creationInfo.creators
  assert.deepEqual(reason(spdx,'DOC-03'), ['not_provided'])
  creators.push('Organization: example-exporter (contact@example.org)')
  assert.deepEqual(reason(spdx,'DOC-03'), ['author_review'])
  assert.equal(issues(spdx,'SHR-03')[0].count, 1)
  creators.push('Person: Example')
  assert.deepEqual(reason(spdx,'DOC-03'), [])
})

test('the vendor of a scanner is not evidence of authorship unless someone else is named too', () => {
  const doc = fixture()
  const m = doc.metadata
  m.tools = {components:[{type:'application', name:'syft', version:'1.58.0', author:'anchore'}]}
  for (const name of ['anchore','Anchore, Inc']) {
    m.authors = [{name}]
    assert.deepEqual(reason(doc,'DOC-03'), ['author_review'])
  }
  m.tools = {components:[{type:'application', name:'generator', publisher:'Example Foundation',
    manufacturer:{name:'Example Org'}, authors:[{name:'Example Developer'}]}]}
  for (const name of ['Example Foundation','example  org','EXAMPLE DEVELOPER']) {
    m.authors = [{name}]
    assert.deepEqual(reason(doc,'DOC-03'), ['author_review'])
  }
  m.authors = [{name:'anchore'}]
  assert.deepEqual(reason(doc,'DOC-03'), [])
  const spdx = fixture('repo.spdx')
  for (const creators of [['Tool: syft-1.58.0','Organization: Anchore, Inc'], ['Organization: aquasecurity','Tool: trivy-0.77.0']]) {
    spdx.creationInfo.creators = creators
    assert.deepEqual(reason(spdx,'DOC-03'), ['author_review'])
    creators.push('Person: Release manager')
    assert.deepEqual(reason(spdx,'DOC-03'), [])
  }
  spdx.creationInfo.creators = ['Tool: exporter-1.0','Organization: Anchore, Inc']
  assert.deepEqual(reason(spdx,'DOC-03'), [])
})

test('CISA checks context notation and never claims signature validity or absence of detached signatures', () => {
  const doc = fixture()
  assert.deepEqual(reason(doc,'DOC-04'), ['not_provided'])
  for (const stage of [{phase:'pre-build'}, {phase:'build'}, {phase:'post-build'}]) {
    doc.metadata.lifecycles = [stage]
    assert.deepEqual(reason(doc,'DOC-04'), [])
  }
  for (const stage of [{phase:'discovery'}, {name:'Custom build'}]) {
    doc.metadata.lifecycles = [stage]
    assert.deepEqual(reason(doc,'DOC-04'), ['context_evidence'])
  }
  for (const stages of [true, [null], [{phase:'unsupported'}], [{phase:'build',name:'duplicate'}]]) {
    doc.metadata.lifecycles = stages
    assert.deepEqual(reason(doc,'DOC-04'), ['malformed'])
  }
  assert.deepEqual(reason(doc,'DOC-06'), ['signature_evidence'])
  for (const empty of [false, [], {}, null]) {
    doc.signature = empty
    assert.deepEqual(reason(doc,'DOC-06'), ['malformed'])
  }
  doc.signature = {algorithm:'PRIVATE_MARKER', value:'PRIVATE_MARKER'}
  const sig = issues(doc,'DOC-06')[0]
  assert.deepEqual([sig.state,sig.reason,sig.level], ['manual','signature_unverified','warn'])
  const spdx = fixture('repo.spdx')
  spdx.creationInfo.comment = 'post-build'
  spdx.signature = doc.signature
  assert.deepEqual(reason(spdx,'DOC-04'), ['context_evidence'])
  assert.deepEqual(reason(spdx,'DOC-05'), ['revision_evidence'])
  assert.deepEqual(reason(spdx,'DOC-06'), ['signature_evidence'])
})

test('supplier alone is evidence to review, explicit producers are independent of CMP-04', () => {
  const doc = fixture()
  doc.metadata.component.manufacturer = {name:'Maker'}
  doc.components[1].authors = [{name:'Developer'}]
  assert.deepEqual(reason(doc,'CMP-06'), ['producer_unconfirmed'])
  doc.components[0].manufacturer = {name:'Maker'}
  assert.deepEqual(reason(doc,'CMP-06'), [])
  assert.equal(check(JSON.stringify(doc),'skai-2026').exitCode, 1)
  doc.components[1].authors = 'not a list'
  assert.deepEqual(reason(doc,'CMP-06'), ['malformed'])
  const spdx = fixture('repo.spdx')
  spdx.packages[0].originator = 'Organization: Creator'
  assert.deepEqual(reason(spdx,'CMP-06'), ['no_assertion'])
  spdx.packages[1].supplier = 'Organization: Distributor'
  assert.deepEqual(reason(spdx,'CMP-06'), ['producer_unconfirmed'])
  spdx.packages[1].originator = 'NONE'
  assert.deepEqual(reason(spdx,'CMP-06'), ['explicit_none'])
  spdx.packages[1].originator = 'Person: NOASSERTION (contact@example.org)'
  assert.deepEqual(reason(spdx,'CMP-06'), ['no_assertion'])
  spdx.packages[1].originator = 'Person: Developer'
  assert.deepEqual(reason(spdx,'CMP-06'), [])
})

test('CPE can stand alone in CISA while the existing PURL check remains unchanged', () => {
  const doc = fixture()
  doc.metadata.component.purl = 'pkg:npm/example@1.2.0'
  const part = doc.components[1]
  delete part.purl
  const uri = 'cpe:/a:vendor:tool:1.0'
  const formatted = 'cpe:2.3:a:vendor:tool:1.0:*:*:*:*:*:*:*'
  for (const value of [uri,formatted,formatted.replace('tool','other\\:tool')]) {
    part.cpe = value
    assert.deepEqual(reason(doc,'CMP-07'), [])
    assert.equal(check(JSON.stringify(doc)).findings.find(f => f.id === 'CMP-02')?.count, 1)
  }
  for (const value of ['cpe:2.3:a:too:short', 'cpe:/a::', 'cpe:/a:*:*', formatted + ':*', 5]) {
    part.cpe = value
    assert.deepEqual(reason(doc,'CMP-07'), ['malformed'])
  }
  delete part.cpe
  part.swid = {tagId:'other-identifier'}
  assert.deepEqual(reason(doc,'CMP-07'), ['identifier_review'])
  const spdx = fixture('repo.spdx')
  spdx.packages[0].externalRefs = [{referenceType:'cpe22Type',referenceLocator:uri}]
  const ref = {referenceType:'cpe23Type',referenceLocator:formatted}
  spdx.packages[1].externalRefs = [ref]
  assert.deepEqual(reason(spdx,'CMP-07'), [])
  ref.referenceLocator = uri
  assert.deepEqual(reason(spdx,'CMP-07'), ['malformed'])
})

test('CISA requests dependency evidence only for inventories with components and no known local dependency', () => {
  const doc = fixture()
  assert.deepEqual(reason(doc,'REL-02'), [])
  doc.metadata.tools.components[0]['bom-ref'] = 'lib-one'
  assert.deepEqual(reason(doc,'REL-01'), ['id_collision'])
  assert.deepEqual(reason(doc,'REL-02'), ['dependency_evidence'])
  doc.metadata.tools.components[0]['bom-ref'] = 'scanner'
  for (const id of [undefined,'app','scanner','absent']) {
    doc.dependencies = [{ref:'app',dependsOn:id ? [id] : []}]
    assert.deepEqual(reason(doc,'REL-02'), ['dependency_evidence'])
    assert.equal(inspect(doc).exitCode, id === 'absent' ? 1 : 0)
  }
  delete doc.dependencies
  assert.deepEqual(reason(doc,'REL-02'), ['dependency_evidence'])
  doc.components = []
  assert.deepEqual(reason(doc,'REL-02'), [])
  const spdx = fixture('repo.spdx')
  const dep = spdx.relationships.pop()
  assert.deepEqual(reason(spdx,'REL-02'), ['dependency_evidence'])
  spdx.relationships.push({...dep, relationshipType:'RUNTIME_DEPENDENCY_OF'})
  assert.deepEqual(reason(spdx,'REL-02'), [])
  spdx.documentDescribes = ['SPDXRef-Repository','SPDXRef-Library']
  assert.equal(inspect(spdx).productCount, 2)
  assert.equal(issues(spdx,'CMP-05')[0].count, 2)
})

test('no raw names, signature content or identifier values in CISA output', () => {
  const doc = fixture()
  doc.metadata.authors = [{name:'PRIVATE_MARKER'}]
  doc.metadata.lifecycles = [{name:'PRIVATE_MARKER'}]
  doc.metadata.component.manufacturer = {name:'PRIVATE_MARKER'}
  doc.metadata.component.cpe = 'PRIVATE_MARKER'
  doc.signature = {value:'PRIVATE_MARKER@example.org'}
  const report = inspect(doc)
  assert(report.findings.some(f => f.id === 'SHR-03'))
  for (const text of [JSON.stringify(report),summary(report),requestMarkdown(report)]) {
    assert.doesNotMatch(text, /PRIVATE_MARKER|example\.org/)
  }
})
