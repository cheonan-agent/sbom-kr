import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generatorFixtures } from './generator-fixtures.mjs'

const prefix = process.argv[2] || ''
assert(isAbsolute(prefix), 'Expected an absolute npm install --prefix directory')
const packageName = '@cheonan-agent/sbom-kr'
const version = '0.2.0'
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
function execute(installed, args) {
  // Only fixed commands, pinned profile names and local generated file names reach cmd.exe.
  assert(args.every(arg => /^[A-Za-z0-9.\\/_-]+$/.test(arg)), 'Invalid test argument')
  const [exe, ...argv] = !installed ? [process.execPath, join(dist,'cli.mjs'), ...args] :
    windows ? [process.env.ComSpec || 'cmd.exe', '/d', '/c', cmd, ...args] : [cmd, ...args]
  const result = spawnSync(exe, argv, {cwd: prefix, timeout:15000, encoding:'utf8', windowsHide:true})
  assert(!result.error && Number.isInteger(result.status), 'CLI did not finish normally')
  return result
}
function check(args, code) {
  const actual = execute(true, args)
  const expected = execute(false, args)
  assert(actual.status === code && expected.status === code, 'Unexpected CLI exit')
  assert(actual.stdout === expected.stdout && actual.stderr === expected.stderr, 'CLI output mismatch')
  if (code === 2) {
    assert(actual.stdout === '' && actual.stderr.includes('[JSON]') && !actual.stderr.includes('PRIVATE_MARKER'))
    return
  }
  assert(actual.stderr === '', 'Unexpected diagnostic')
  if (args[0] === '--version') {
    assert(actual.stdout.trim() === version, 'Version mismatch')
    return
  }
  let report
  try {report = JSON.parse(actual.stdout)} catch {throw Error('Bad CLI JSON')}
  assert(report.engineVersion === version && report.exitCode === code)
  return report
}
check(['--version'], 0)
check(['demo','--json'], 0)

const temp = mkdtempSync(join(prefix,'check020-'))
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
const counts = {base:[0,0], 'skt-example':[0,0], 'skai-2026':[0,0]}
const inputs = generatorFixtures()
assert(inputs.length === 10)
try {
  for (const {name,bytes} of inputs) {
    const [app, tool, kind] = name.split('.')
    const lock = tool==='syft' || tool==='trivy'
    const n = (app==='express-app' ? 68 : 37) + Number(tool==='syft')
    const format = kind==='spdx' ? 'SPDX-2.3' : tool==='trivy' ? 'CycloneDX-1.7' : 'CycloneDX-1.6'
    withInput(bytes, () => {
      for (const profile of Object.keys(counts)) {
        const code = Number((profile==='skt-example' && lock) || (profile==='skai-2026' && kind!=='spdx'))
        const r = check(['check', file, '--profile', profile, '--json'], code)
        assert(r.profile === profile && r.format === format && r.componentCount === n)
        assert(r.excludedLockfileCount === (lock ? 1 : undefined))
        counts[profile][code]++
      }
    })
  }
  withInput(readFileSync(join(root,'fixtures','express.redacted.spdx.json')), () => {
    for (const profile of Object.keys(counts)) {
      const r = check(['check',file,'--profile',profile,'--json'], Number(profile==='skai-2026'))
      assert(r.profile === profile && r.format === 'SPDX-2.3' && r.componentCount === 57)
    }
  })
  withInput(Buffer.from('{"PRIVATE_MARKER":'), () => check(['check',file,'--json'],2))
} finally {
  rmdirSync(temp)
}
console.log(JSON.stringify({packageName,version,bin:cmd,cliSha256:hash(join(dir,'cli.mjs')),filesVerified:3,
  demo:true,originals:inputs.length,profileExits:counts,generatorPairs:30,expressPairs:3,malformedExit:2}))
