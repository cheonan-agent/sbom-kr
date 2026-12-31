import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { check } from '../packages/core/src/index.ts'
import { InputError, PROFILES, type Doc } from '../packages/core/src/types.ts'
import { action } from '../packages/reports/src/index.ts'

const cdx = { bomFormat: 'CycloneDX', specVersion: '1.7' }
const external = { type: 'library', name: 'runtime', isExternal: true, versionRange: 'vers:npm/>=2.0.0|<5.0.0' }
const validate = new Ajv2020({strict: false}).compile(
  JSON.parse(readFileSync(new URL('../contracts/report.schema.json', import.meta.url), 'utf8')))
const inspect = (doc: Doc) => check(JSON.stringify({ ...cdx, ...doc }))

test('only supported CycloneDX specVersion strings are accepted, never silently downgraded', () => {
  assert.equal(inspect({ version: 12 }).format, 'CycloneDX-1.7')
  assert.equal(inspect({ specVersion: '1.6' }).format, 'CycloneDX-1.6')
  for (const specVersion of [1.7, '1.7.0', '1.7 ', '1.8', undefined, null]) {
    assert.throws(() => inspect({ specVersion }), e => e instanceof InputError && e.code === 'VERSION')
  }
  for (const doc of [{components:[null]}, {dependencies:[{provides:'not-an-array'}]},
    {metadata:{tools:{services:[{services:[1]}]}}}]) {
    assert.throws(() => inspect(doc), e => e instanceof InputError && e.code === 'STRUCTURE')
  }
})

test('1.7 service tools identify the generator and nested references without inflating the inventory', () => {
  const metadata = {
    timestamp: '2026-12-31T00:00:00Z', component: {name:'app', version:'1', 'bom-ref':'app'},
    tools: {
      services: [{ name:'scanner', version:'2', services:[{'bom-ref':'inner-service'}] }],
      components: [{ name:'helper', components:[{'bom-ref':'inner-tool'}] }],
    },
  }
  const r = inspect({metadata, dependencies:[{ref:'app', dependsOn:['inner-tool'], provides:['inner-service']}]})
  assert.equal(r.componentCount, 0)
  // The usual evidence request must not hide that no component was collected.
  assert.deepEqual(r.findings.map(f => [f.id, f.state, f.owner]), [['EVD-01','manual','release'],['EVD-01','missing','build']])
})

test('external VERS constraints call for deployment evidence on every profile', () => {
  for (const profile of PROFILES) {
    const r = check(JSON.stringify({...cdx, components:[external,
      {...external, versionRange:'vers:gem/>=2.2.0|!= 2.2.1|<2.3.0'},
      {name:'fixed', isExternal:true, version:'1.0'}]}), profile)
    assert(validate(r), JSON.stringify(validate.errors))
    const rows = r.findings.filter(f => f.id === 'CMP-01')
    assert.deepEqual(rows, [{ id:'CMP-01', state:'manual', level:'warn', reason:'external_version_range',
      owner:'build', count:2, locations:['/components/0/versionRange','/components/1/versionRange'] }])
    assert.match(action(rows[0]), /실행 환경/)
    assert.equal(r.componentCount, 3)
  }
})

test('only external 1.7 components with a range alone can defer an exact version', () => {
  for (const change of [{isExternal:false}, {isExternal:'true'}, {isExternal:undefined}, {version:'2'},
    {version:null}, {name:''}, ...[undefined, null, 42, '', '>=2', 'vers:npm/', 'vers:npm/>=',
      'vers:npm/1||3', 'vers:npm/' + 'a'.repeat(4096)].map(versionRange => ({versionRange}))]) {
    const r = inspect({components:[{...external, ...change}]})
    assert.equal(r.exitCode, 1)
    assert(r.findings.some(f => f.id === 'CMP-01' && f.level === 'block'))
    assert(validate(r))
  }
  assert.equal(inspect({specVersion:'1.6', components:[external]}).exitCode, 1)
  const root = inspect({metadata:{component:external}})
  assert(validate(root))
  assert.deepEqual(root.findings.find(f => f.id === 'DOC-01')?.locations, ['/metadata/component/isExternal'])
})
