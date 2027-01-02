import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generatorFixtures } from './generator-fixtures.mjs'

const prefix = process.argv[2] || ''
assert(isAbsolute(prefix), 'Expected an absolute npm install --prefix directory')
const packageName = '@cheonan-agent/sbom-kr'
const version = '0.4.1'
const root = fileURLToPath(new URL('../', import.meta.url))
const dist = join(root, 'dist')
const dir = join(prefix, 'node_modules', packageName)
const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
assert(pkg.name === packageName && pkg.version === version && pkg.bin?.['sbom-kr'] === 'cli.mjs', 'Wrong package or bin')
const hash = filename => createHash('sha256').update(readFileSync(filename)).digest('hex')
const sums = readFileSync(join(dist, 'SHA256SUMS'), 'utf8').trim().split(/\r?\n/)
for (const name of ['cli.mjs', 'LICENSE', 'THIRD-PARTY-NOTICES.txt']) {
  const sum = hash(join(dir, name))
  assert(sums.includes(sum+'  '+name) && sum === hash(join(dist,name)), 'Installed package file mismatch')
}

const windows = process.platform === 'win32'
const cmd = windows ? 'node_modules\\.bin\\sbom-kr.cmd' : './node_modules/.bin/sbom-kr'
function command(installed, args) {
  // Only fixed commands, pinned profile names and local generated file names reach cmd.exe.
  assert(args.every(arg => /^[A-Za-z0-9.\\/_-]+$/.test(arg)), 'Invalid test argument')
  return !installed ? [process.execPath, join(dist,'cli.mjs'), ...args] :
    windows ? [process.env.ComSpec || 'cmd.exe', '/d', '/c', cmd, ...args] : [cmd, ...args]
}
function execute(installed, args) {
  const [exe, ...argv] = command(installed, args)
  const result = spawnSync(exe, argv, {cwd: prefix, timeout:15000, encoding:'utf8', windowsHide:true})
  assert(!result.error && Number.isInteger(result.status), 'CLI did not finish normally')
  return result
}
function check(args, code, error = '[JSON]') {
  const actual = execute(true, args)
  const expected = execute(false, args)
  assert(actual.status === code && expected.status === code, 'Unexpected CLI exit')
  assert(actual.stdout === expected.stdout && actual.stderr === expected.stderr, 'CLI output mismatch')
  if (code === 2) {
    assert(actual.stdout === '' && actual.stderr.includes(error) && !actual.stderr.includes('PRIVATE_MARKER'))
    return
  }
  assert(actual.stderr === '', 'Unexpected diagnostic')
  if (args[0] === '--version') {
    assert(actual.stdout.trim() === version, 'Version mismatch')
    return
  }
  let report
  try {report = JSON.parse(actual.stdout)} catch {throw Error('Bad CLI JSON')}
  assert(report.engineVersion === version && report.policyVersion === version && report.exitCode === code)
  return report
}
check(['--version'], 0)
check(['demo','--json'], 0)

const temp = mkdtempSync(join(prefix,'check041-'))
const file = join(basename(temp),'input.json')
const path = join(prefix,file)
function withInput(bytes, run) {
  writeFileSync(path, bytes, {flag:'wx'})
  try {
    run()
    assert(readFileSync(path).equals(bytes), 'Input bytes changed')
  } finally {
    unlinkSync(path)
  }
}
const counts = {base:[0,0], 'skt-example':[0,0], 'skai-2026':[0,0], 'cisa-2026':[0,0]}
const profiles = Object.keys(counts)
const inputs = generatorFixtures()
assert.equal(inputs.length,10)
function roundtrip(args, code, name, json, md, expected, pattern) {
  const out = join(basename(temp),name)
  const directory = join(prefix,out)
  const run = execute(true,[...args,'--out',out,'--json'])
  assert.equal(run.status,code)
  assert.equal(run.stderr,'')
  const jsonPath = join(directory,json)
  const mdPath = join(directory,md)
  assert.deepEqual(readdirSync(directory).sort(),[json,md].sort())
  const savedJson = readFileSync(jsonPath,'utf8')
  const savedMd = readFileSync(mdPath,'utf8')
  assert.equal(run.stdout,savedJson)
  assert.deepEqual(JSON.parse(savedJson),expected)
  assert.match(savedMd,pattern)
  assert.doesNotMatch(savedMd+savedJson,/example-app|demo-one|demo-two|synthetic-user|PRIVATE_MARKER/)
  const repeated = execute(true,[...args,'--out',out,'--json'])
  assert.equal(repeated.status,2)
  assert.match(repeated.stderr,/\[OUT\]/)
  assert.equal(readFileSync(jsonPath,'utf8'),savedJson)
  assert.equal(readFileSync(mdPath,'utf8'),savedMd)
  unlinkSync(jsonPath)
  unlinkSync(mdPath)
  rmdirSync(directory)
}
const cisa = check(['demo','--profile','cisa-2026','--json'],0)
assert.deepEqual(cisa,JSON.parse(readFileSync(join(root,'contracts','expected','supplier.cisa-2026.json'),'utf8')))
assert.equal(cisa.applied.length,17)
assert.equal(cisa.findings.filter(f=>f.id==='CMP-06').reduce((n,f)=>n+f.count,0),3)
assert(cisa.findings.some(f=>f.id==='DOC-06' && f.reason==='signature_evidence'))
const demo = check(['demo','--compare','--json'],1)
assert.deepEqual(demo.reports.map(r=>r.profile),profiles)
assert.deepEqual(demo.reports.map(r=>r.exitCode),[0,0,1,0])
assert.deepEqual(demo.reports[3],cisa)
const readable = execute(true,['demo','--compare'])
assert.equal(readable.status,1)
assert.match(readable.stdout,/CMP-04 부품별 공급자.*검토 1건.*차단 1건.*미적용/)
assert.match(readable.stdout,/CMP-06 부품 생산자.*미적용.*검토 3건/)
const cisaText = execute(true,['demo','--profile','cisa-2026'])
assert.equal(cisaText.status,0)
assert.match(cisaText.stdout,/CISA 2026/)
withInput(readFileSync(join(root,'contracts','inputs','supplier.cdx.json')),()=>{
  assert.deepEqual(check(['check',file,'--compare','--json'],1),demo)
  roundtrip(['check',file,'--profile','cisa-2026'],0,'cisa','report.json','request.md',cisa,/CISA 2026/)
  roundtrip(['compare',file],1,'compare','comparison.json','comparison.md',demo,/CMP-04 부품별 공급자.*검토 1건.*차단 1건.*미적용/)
})
const fixed = JSON.parse(readFileSync(join(root,'contracts','inputs','supplier.cdx.json'),'utf8'))
fixed.components[1].supplier = {name:'PRIVATE_MARKER'}
withInput(Buffer.from(JSON.stringify(fixed)),()=>{
  const result = check(['compare',file,'--json'],0)
  assert.deepEqual(result.reports.map(r=>r.exitCode),[0,0,0,0])
  assert(!JSON.stringify(result).includes('PRIVATE_MARKER'))
})
for(const {name,bytes} of inputs) {
  const [app, tool, kind] = name.split('.')
  const lock = tool==='syft' || tool==='trivy'
  const n = (app==='express-app' ? 68 : 37) + Number(tool==='syft')
  const format = kind==='spdx' ? 'SPDX-2.3' : tool==='trivy' ? 'CycloneDX-1.7' : 'CycloneDX-1.6'
  withInput(bytes,()=>{
    const reports = profiles.map(profile=>{
      const code = Number((profile==='skt-example' && lock) || (profile==='skai-2026' && kind!=='spdx'))
      const r = check(['check',file,'--profile',profile,'--json'],code)
      assert(r.profile===profile && r.format===format && r.componentCount===n)
      assert.equal(r.excludedLockfileCount,lock?1:undefined)
      if(profile==='cisa-2026') {
        assert(r.findings.some(f=>f.id==='DOC-06' && f.reason==='signature_evidence'))
        assert(r.findings.some(f=>f.id==='CMP-06' && f.level==='warn'))
      }
      counts[profile][code]++
      return r
    })
    assert.deepEqual(check(['compare',file,'--json'],1).reports,reports)
  })
}
assert.deepEqual(counts,{base:[10,0], 'skt-example':[4,6], 'skai-2026':[2,8], 'cisa-2026':[10,0]})
withInput(readFileSync(join(root,'fixtures','express.redacted.spdx.json')),()=>{
  const reports = profiles.map(profile=>{
    const r = check(['check',file,'--profile',profile,'--json'],Number(profile==='skai-2026'))
    assert(r.profile===profile && r.format==='SPDX-2.3' && r.componentCount===57)
    return r
  })
  assert.deepEqual(check(['compare',file,'--json'],1).reports,reports)
})
// What 0.3.1 changed, checked on the installed command with synthetic input.
const cdx = components => Buffer.from(JSON.stringify({bomFormat:'CycloneDX',specVersion:'1.6',version:1,components}))
const library = extra => ({type:'library',name:'example-lib',version:'1.2.3',...extra})
const rows = (r, id) => r.findings.filter(f=>f.id===id)
const changes = {
  'file record of another ecosystem is not a component': [0,
    [library(), {type:'file',name:'/requirements.txt',hashes:[{alg:'SHA-1',content:'0'.repeat(40)}]}],
    r=>r.componentCount===1 && r.excludedLockfileCount===1 && !rows(r,'CMP-01').length],
  'inexact versions need a review and do not block': [0,
    [library({version:'^1.2.3'}), library({version:'UNKNOWN'})],
    r=>rows(r,'CMP-01').length===1 && rows(r,'CMP-01').every(f=>f.level==='warn' && f.reason==='field_uncertain' && f.count===2)],
  'missing version still blocks': [1,
    [library({version:undefined})], r=>rows(r,'CMP-01').some(f=>f.level==='block')],
  'empty inventory needs a review': [0,
    [], r=>rows(r,'EVD-01').some(f=>f.state==='missing' && f.level==='warn')],
  'password in a connection string blocks': [1,
    [library({description:'jdbc:mysql://db.example.org/app?user=name&password=PRIVATE_MARKER'})],
    r=>rows(r,'SHR-01').some(f=>f.level==='block') && !JSON.stringify(r).includes('PRIVATE_MARKER')],
  'image digest is not a credential': [0,
    [library({description:'docker://example-app:1.0@sha256:'+'a'.repeat(64)})],
    r=>!rows(r,'SHR-01').length],
}
for(const [name,[code,components,expected]] of Object.entries(changes)) {
  withInput(cdx(components),()=>{
    const r = check(['check',file,'--json'],code)
    assert(expected(r),name)
  })
}
// What 0.4.0 added: CycloneDX 1.5, which names producers in other fields than 1.6.
const supplier = (specVersion, edit = () => {}) => {
  const doc = JSON.parse(readFileSync(join(root,'contracts','inputs','supplier.cdx.json'),'utf8'))
  edit(Object.assign(doc,{specVersion}))
  return Buffer.from(JSON.stringify(doc))
}
const producers = reports => rows(reports[3],'CMP-06').flatMap(f=>f.locations)
function compare15(edit, code) {
  let reports
  withInput(supplier('1.5',edit),()=>{reports = check(['compare',file,'--json'],code).reports})
  assert(reports.every(r=>r.format==='CycloneDX-1.5'))
  assert(!JSON.stringify(reports).includes('PRIVATE_MARKER'))
  return reports
}
const plain = compare15(undefined,1)
withInput(supplier('1.6'),()=>{
  const same = JSON.stringify(plain).replaceAll('CycloneDX-1.5','CycloneDX-1.6').replaceAll('/author"','/manufacturer"')
  assert.deepEqual(JSON.parse(same),check(['compare',file,'--json'],1).reports)
})
assert.deepEqual(producers(plain).sort(),['/components/0/supplier','/components/1/author','/metadata/component/author'])
assert.deepEqual(producers(compare15(doc=>{
  doc.metadata.manufacture = {name:'PRIVATE_MARKER'}
  for(const part of doc.components) part.author = 'PRIVATE_MARKER'
},1)),[])
// The fields that 1.6 introduced do not name a producer in a 1.5 file.
assert.equal(producers(compare15(doc=>{
  for(const part of [doc.metadata.component,...doc.components]) part.manufacturer = {name:'PRIVATE_MARKER'}
},1)).length,3)
withInput(supplier('1.5'),()=>{
  roundtrip(['check',file,'--profile','cisa-2026'],0,'cisa15','report.json','request.md',plain[3],/CISA 2026/)
})
for(const specVersion of ['1.4',1.5,'1.5.0']) {
  withInput(supplier(specVersion,doc=>{doc.metadata.component.name = 'PRIVATE_MARKER'}),()=>{
    check(['check',file,'--json'],2,'[VERSION]')
  })
}
// What 0.4.1 changed: SHR-01 finds more forms, but no variables or public identifiers.
const id = length => 'a1B2c3D4e5F6'.repeat(8).slice(0,length)
const credentials = {
  'Server=db.example.org; User Id=app; Password=PRIVATE_MARKER7;': 1,
  'Password=PRIVATE_MARKER7;Server=db.example.org;User Id=app': 1,
  'host=db.example.org user=app password=PRIVATE_MARKER7 dbname=app': 1,
  ['https://example.org/?password='+encodeURIComponent('가나다 ')+'PRIVATE_MARKER7']: 1,
  ['ghs_1234567_eyJ'+id(40)+'.eyJ'+id(40)+'.'+id(43)]: 1,
  ['glrt-'+id(20)]: 1, ['dckr_oat_'+id(27)]: 1, ['xapp-1-A0123456789-1234567890123-'+id(64)]: 1,
  ['-----BEGIN PGP PRIVATE KEY '+'BLOCK-----']: 1,
  'Server=db.example.org; Password=${PRIVATE_MARKER};': 0,
  'host=db.example.org user=app password=$PRIVATE_MARKER': 0,
  'System.Data, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b77a5c561934e089': 0,
}
for(const [description,code] of Object.entries(credentials)) {
  withInput(cdx([library({description})]),()=>{
    const r = check(['check',file,'--json'],code)
    assert.equal(rows(r,'SHR-01').length,code)
    assert(!JSON.stringify(r).includes('PRIVATE_MARKER'))
  })
}
// A result that standard output does not accept must not look like a finished check.
function unwritten(status, stderr) {
  assert.equal(status,2)
  assert.match(stderr,/^sbom-kr · \[STDOUT\] [^\r\n]+\r?\n$/)
}
const [exe, ...argv] = command(true,['demo','--json'])
const child = spawn(exe,argv,{cwd:prefix,stdio:['ignore','pipe','pipe'],timeout:15000,windowsHide:true})
child.stdout.destroy()
let stderr = ''
child.stderr.setEncoding('utf8').on('data',text=>{stderr += text})
unwritten((await once(child,'close'))[0],stderr)
if(existsSync('/dev/full')) {
  const full = openSync('/dev/full','w')
  for(const args of [['demo'],['demo','--json']]) {
    const [exe, ...argv] = command(true,args)
    const r = spawnSync(exe,argv,{cwd:prefix,stdio:['ignore',full,'pipe'],timeout:15000,encoding:'utf8'})
    unwritten(r.status,r.stderr)
  }
  closeSync(full)
}
withInput(Buffer.from('{"PRIVATE_MARKER":'),()=>{
  check(['check',file,'--profile','cisa-2026','--json'],2)
  check(['compare',file,'--json'],2)
})
rmdirSync(temp)
console.log(JSON.stringify({packageName,version,bin:cmd,cliSha256:hash(join(dir,'cli.mjs')),filesVerified:3,
  cisaGolden:true,applied:cisa.applied.length,demoExits:demo.reports.map(r=>r.exitCode),markdownAndJson:true,overwriteRefused:true,
  originals:inputs.length,profileExits:counts,generatorPairs:40,generatorComparisons:10,expressPairs:4,
  expressComparisons:1,changesOf031:Object.keys(changes).length,cycloneDX15:true,credentialForms:Object.keys(credentials).length,unwrittenOutput:2,refusedVersions:3,comparisonExitCodes:[0,1,2],malformedExit:2}))
