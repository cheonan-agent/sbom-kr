import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check } from '../packages/core/src/index.ts'
import { PROFILES, type Doc } from '../packages/core/src/types.ts'
import { action, requestMarkdown } from '../packages/reports/src/index.ts'

const cdx = (extra: Doc) => JSON.stringify({bomFormat:'CycloneDX', specVersion:'1.6', ...extra})
const library = (version: unknown) => ({type:'library', name:'lib', version})
const reasons = (doc: string, id: string, profile = PROFILES[0]) =>
  check(doc, profile).findings.filter(f => f.id === id).map(f => f.reason)

test('ranges, moving labels and placeholder words do not pass as an exact version', () => {
  for (const version of ['^5.0.0','~1.2','~> 1.2','>=1.0 <2.0','1.0 <2.0','1.0.0 || 2.0.0','1.2.3, >= 1.2','1.x','3.*.*','2.X-dev',
    '*','[1.0,2.0)','(,1.5]','1.0.+','1.0 - 2.0','${project.version}','vers:npm/1.0','latest','trunk','(devel)','UNKNOWN','n/a']) {
    assert.deepEqual(reasons(cdx({components:[library(version)]}), 'CMP-01'), ['field_uncertain'], version)
  }
  for (const version of ['main','Master','HEAD','refs/heads/stable']) {
    assert.deepEqual(reasons(cdx({components:[library(version)]}), 'CMP-01'), ['branch_ref'], version)
  }
})

test('exact versions of common ecosystems, including commits, are not questioned', () => {
  for (const version of ['1.0.0','=1.0','==2.1','v2','0','1.0.0-rc.1','2.0.0+build.5','1.2.3.RELEASE','[1.0]','1!2.0','1.0.0-SNAPSHOT',
    '1:1.2.3-4ubuntu1~22.04','1.0.0~beta2','5.14.0-427.el9_4','10.0.17763.1','1.0.x86','refs/tags/v1.0','v0.0.0-20260102030405-abcdefabcdef',
    '3f1a2b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f01']) {
    assert.deepEqual(reasons(cdx({components:[library(version)]}), 'CMP-01'), [], version)
  }
})

test('an inexact version is reviewed in every profile, with a step that fits its kind', () => {
  const doc = cdx({metadata:{component:{type:'application', name:'app', version:'1.x'}}, components:[library('^1.0'), library('main')]})
  for (const profile of PROFILES) {
    const r = check(doc, profile)
    const rows = r.findings.filter(f => ['CMP-01','DOC-01'].includes(f.id))
    assert.deepEqual(rows.map(f => [f.id, f.reason, f.level, f.locations]), [
      ['CMP-01','branch_ref','warn',['/components/1/version']],
      ['CMP-01','field_uncertain','warn',['/components/0/version']],
      ['DOC-01','field_uncertain','warn',['/metadata/component/version']],
    ])
    assert.equal(new Set(rows.map(f => action(f, profile))).size, 3)
    assert(!requestMarkdown(r).includes('^1.0'))
  }
})

test('placeholder words in the tool, supplier and license fields need a review', () => {
  const part = {...library('1.0'), supplier:{name:'Unknown'}, licenses:[{license:{name:'UNKNOWN'}}]}
  const doc = cdx({metadata:{timestamp:'2026-12-31T00:00:00Z', tools:{components:[{type:'application', name:'gen', version:'unknown'}]}},
    components:[part]})
  for (const id of ['DOC-02','CMP-03','CMP-04']) assert.deepEqual(reasons(doc, id), ['field_uncertain'], id)
  const spdx = JSON.stringify({spdxVersion:'SPDX-2.3', packages:[{SPDXID:'SPDXRef-a', name:'a', versionInfo:'1',
    supplier:'Organization: unknown', licenseDeclared:'UNKNOWN', licenseConcluded:'NOASSERTION'}]})
  for (const id of ['CMP-03','CMP-04']) assert.deepEqual(reasons(spdx, id), ['field_uncertain'], id)
})

test('an inventory without components asks the build owner about the collection', () => {
  const file = {type:'file', name:'Cargo.lock', hashes:[{alg:'SHA-256', content:'a'.repeat(64)}]}
  for (const [doc, location] of [[cdx({components:[]}), '/components'], [cdx({}), '/components'], [cdx({components:[file]}), '/components'],
    [JSON.stringify({spdxVersion:'SPDX-2.3', packages:[]}), '/packages']]) {
    const rows = check(doc).findings.filter(f => f.id === 'EVD-01' && f.state === 'missing')
    assert.deepEqual(rows.map(f => [f.owner, f.level, f.locations]), [['build','warn',[location]]])
    assert.match(action(rows[0]), /집계되지 않았습니다/)
  }
  assert(!check(cdx({components:[library('1.0')]})).findings.some(f => f.id === 'EVD-01' && f.state === 'missing'))
})
