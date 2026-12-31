import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check } from '../packages/core/src/index.ts'
import { InputError, type Doc } from '../packages/core/src/types.ts'
import { requestMarkdown, summary } from '../packages/reports/src/index.ts'

const file = { type:'file', name:'/package-lock.json' }
const props = [
  {name:'aquasecurity:trivy:Class', value:'lang-pkgs'},
  {name:'aquasecurity:trivy:Type', value:'npm'},
]
const app = { type:'application', name:'package-lock.json', properties:props }
const notes = ['Class: lang-pkgs','Type: npm'].map(comment => ({
  annotator:'Tool: trivy-0.77.0', annotationType:'OTHER', comment,
}))
const pack = { SPDXID:'SPDXRef-App', name:'package-lock.json', primaryPackagePurpose:'APPLICATION', annotations:notes }
const cyclone = (components: Doc[], extra: Doc = {}) =>
  check(JSON.stringify({bomFormat:'CycloneDX', specVersion:'1.7', components, ...extra}))
const spdx = (packages: Doc[], extra: Doc = {}) =>
  check(JSON.stringify({spdxVersion:'SPDX-2.3', packages, ...extra}))

test('lock rows are excluded only from component checks and counts, retaining child and sibling paths', () => {
  const child = {type:'library', name:'child', 'bom-ref':'child'}
  const r = cyclone([{...file, 'bom-ref':'file', components:[child]},
    {...app, name:'subdir\\package-lock.json'}, {type:'library', name:'sibling'}],
    {dependencies:[{ref:'file', dependsOn:['child']}]})
  assert.equal(r.componentCount, 2)
  assert.equal(r.excludedLockfileCount, 2)
  assert.deepEqual(r.findings.find(f => f.id === 'CMP-01')?.locations,
    ['/components/0/components/0/version','/components/2/version'])
  assert(!r.findings.some(f => f.id === 'REL-01'))
  for (const text of [summary(r), requestMarkdown(r)]) {
    assert.match(text, /잠금 파일 2개/)
    assert(!text.includes('package-lock.json'))
  }
})

test('file names, lookalikes, incomplete Trivy evidence and package identifiers cannot hide a library', () => {
  for (const entry of [
    {...app, type:'library'}, {...app, properties:null}, {...app, properties:[props[0],null]},
    {...app, properties:[props[1],{name:props[0].name, value:'os-pkgs'}]},
    {...file, name:'Package-lock.json'}, {...file, name:'my-package-lock.json'},
    {...file, name:'package-lock.json.old'}, {...file, name:'yarn.lock'},
    {...file, isExternal:true}, {...file, isExternal:'true'}, {...file, versionRange:'bogus'},
    {...file, purl:'pkg:npm/sample'}, {...file, cpe:'x'}, {...file, version:''},
  ]) {
    const r = cyclone([entry])
    assert.equal(r.componentCount, 1)
    assert(!Object.hasOwn(r,'excludedLockfileCount'))
    assert.equal(r.exitCode, 1)
  }
  assert.equal(cyclone([{...file, version:'1.0'}]).componentCount, 1)
  assert.equal(cyclone([], {metadata:{component:file}}).findings.find(f => f.id === 'DOC-01')?.state,'missing')
})

test('SPDX requires both npm markers from the same Trivy tool and preserves every described product', () => {
  const extra = {relationships:[{relationshipType:'DESCRIBES', spdxElementId:'SPDXRef-DOCUMENT', relatedSpdxElement:pack.SPDXID}]}
  assert.equal(spdx([pack], extra).productCount, 1)
  assert.equal(spdx([pack], extra).excludedLockfileCount, undefined)
  const other = {...pack, SPDXID:'SPDXRef-Second'}
  const multi = spdx([pack,other], {...extra, documentDescribes:[other.SPDXID]})
  assert.equal(multi.componentCount, 2)
  assert.equal(multi.excludedLockfileCount, undefined)
  for (const change of [
    {primaryPackagePurpose:'LIBRARY'}, {annotations:'trivy'}, {annotations:[null,notes[1]]},
    {annotations:[notes[0],{...notes[1], annotator:'Tool: trivy-0.76.0'}]},
    {annotations:notes.map(a => ({...a,annotator:'Person: trivy-0.77.0'}))},
    {annotations:notes.map(a => ({...a,annotationType:'REVIEW'}))},
    {externalRefs:[{referenceType:'purl', referenceLocator:'pkg:npm/pkg'}]}, {externalRefs:{}}, {versionInfo:''},
  ]) {
    const r = spdx([{...pack,...change}])
    assert.equal(r.componentCount, 1)
    assert.equal(r.exitCode, 1)
  }
})

test('excluded rows still participate in privacy review, ID collisions and dangling references', () => {
  const description = 'https://name:PRIVATE_MARKER@example.org/lib.git'
  const r = cyclone([{...file, description, 'bom-ref':'same'}, {...app, 'bom-ref':'same'}],
    {dependencies:[{ref:'same', provides:['absent']}]})
  assert.equal(r.excludedLockfileCount, 2)
  assert.equal(r.componentCount, 0)
  assert(!r.findings.some(f => f.id.startsWith('CMP-')))
  assert.deepEqual(r.findings.filter(f => f.level === 'block').map(f => f.reason),
    ['id_collision','unresolved_local_ref','embedded_credential'])
  const s = spdx([{...pack, description}], {relationships:[{spdxElementId:pack.SPDXID,
    relationshipType:'DEPENDS_ON', relatedSpdxElement:'SPDXRef-Missing'}]})
  assert.equal(s.excludedLockfileCount, 1)
  assert.deepEqual(s.findings.filter(f => f.level === 'block').map(f => f.id), ['REL-01','SHR-01'])
  for (const doc of [r,s]) assert(!JSON.stringify(doc).includes('PRIVATE_MARKER'))
})

test('raw component limits apply before lockfile detection', () => {
  assert.throws(() => cyclone(Array(10001).fill(file)), e => e instanceof InputError && e.code === 'COMPONENTS')
})
