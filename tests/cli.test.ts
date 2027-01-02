import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { closeSync, existsSync, mkdtempSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PROFILES, type Comparison, type Report } from '../packages/core/src/types.ts'
import { comparisonRows } from '../packages/reports/src/index.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const cli = join(root, 'dist', 'cli.mjs')
const inputs = join(root, 'contracts', 'inputs')
const expected = join(root, 'contracts', 'expected')

function sandbox(t: TestContext) {
  const base = resolve(tmpdir())
  const dir = mkdtempSync(join(base, 'sbom-kr-cli-'))
  t.after(() => {
    assert.equal(dirname(resolve(dir)), base)
    rmSync(dir, { recursive: true, force: true })
  })
  return dir
}

function invoke(code: number, ...args: string[]) {
  const result = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 15000 })
  assert.ifError(result.error)
  const { stdout, stderr } = result
  assert.equal(result.status, code, stdout + stderr)
  assert(!/PRIVATE_MARKER|synthetic-user/.test(stdout + stderr))
  if (code === 2) {
    assert.equal(stdout, '')
    assert.match(stderr, /\[[A-Z_]+\]/)
  } else assert.equal(stderr, '')
  return { stdout, stderr }
}

test('Korean CLI help and version are usable without input', () => {
  assert.match(invoke(0, '-h').stdout, /사용|도움말/)
  const help = invoke(0, '--help').stdout
  assert.match(help, /check.*로컬/)
  assert.match(help, /compare.*로컬/)
  assert.match(help, /cisa-2026/)
  assert.equal(invoke(0, '--version').stdout.trim(), '0.4.1')
})

test('demo and check return 0 for warnings and 1 for blocking findings', () => {
  const file = join(inputs, 'supplier.cdx.json')
  for (const [profile, code] of [['skt-example', 0], ['skai-2026', 1]] as const) {
    const golden = JSON.parse(readFileSync(join(expected, 'supplier.' + profile + '.json'), 'utf8'))
    const demo = invoke(code, 'demo', '--profile', profile, '--json')
    const check = invoke(code, 'check', file, '--json', '--profile=' + profile)
    assert.deepEqual(JSON.parse(demo.stdout), golden)
    assert.equal(demo.stdout, check.stdout)
  }
  assert.match(invoke(0, 'demo').stdout, /[가-힣]/)
})

test('a credential in a canonical purl qualifier blocks the file without being echoed', t => {
  const file = join(sandbox(t), 'sbom.json')
  const doc = JSON.parse(readFileSync(join(inputs, 'supplier.cdx.json'), 'utf8'))
  doc.components[0].purl += '?vcs_url=' + encodeURIComponent('git+https://name:PRIVATE_MARKER@example.org/lib.git')
  writeFileSync(file, JSON.stringify(doc))
  const report: Report = JSON.parse(invoke(1, 'check', file, '--json').stdout)
  assert.deepEqual(report.findings.filter(f => f.level === 'block').map(f => [f.id, f.locations]),
    [['SHR-01', ['/components/0/purl']]])
  const comparison: Comparison = JSON.parse(invoke(1, 'compare', file, '--json').stdout)
  for (const r of comparison.reports) {
    assert.deepEqual(r.findings.find(f => f.id === 'SHR-01')?.locations, ['/components/0/purl'])
    assert.equal(r.exitCode, 1)
  }
})

test('compare and --compare produce the same four reports as individual profile runs', () => {
  const file = join(inputs, 'supplier.cdx.json')
  const json = invoke(1, 'demo', '--compare', '--json').stdout
  assert.equal(invoke(1, 'compare', file, '--json').stdout, json)
  assert.equal(invoke(1, 'check', file, '--json', '--compare').stdout, json)
  const result: Comparison = JSON.parse(json)
  assert.equal(result.exitCode, 1)
  assert.deepEqual(result.reports.map(r => r.profile), PROFILES)
  for (const report of result.reports) {
    const single = invoke(report.exitCode, 'demo', '--profile', report.profile, '--json')
    assert.deepEqual(report, JSON.parse(single.stdout))
  }
  const rows = comparisonRows(result)
  assert.deepEqual(rows.map(r => r.id), [...new Set(result.reports.flatMap(r => r.applied))].sort())
  assert.deepEqual(rows.find(r => r.id === 'CMP-04')?.cells, [
    {status:'warn',count:1}, {status:'warn',count:1},
    {status:'block',count:1,blocks:1}, {status:'na',count:0},
  ])
  assert.deepEqual(rows.find(r => r.id === 'REL-01')?.cells[0], {status:'clear',count:0})
  const text = invoke(1, 'demo', '--compare').stdout
  assert.match(text, /기준별 비교/)
  assert.match(text, /CISA 2026/)
  assert.match(text, /CMP-04 부품별 공급자.*검토 1건.*차단 1건.*미적용/)
  assert.match(text, /지적 없음/)
})

test('comparison exits 0 for warnings alone and saves only redacted comparison files', t => {
  const dir = sandbox(t)
  const file = join(dir, 'PRIVATE_MARKER.json')
  const out = join(dir, '비교 결과')
  const doc = JSON.parse(readFileSync(join(inputs, 'supplier.cdx.json'), 'utf8'))
  doc.components[1].supplier = {name:'PRIVATE_MARKER'}
  doc.metadata.authors = [{name:'PRIVATE_MARKER'}]
  doc.metadata.lifecycles = [{phase:'build'}]
  const product = doc.metadata.component
  product.purl = 'pkg:npm/example-app@1.2.0'
  product.licenses = doc.components[0].licenses
  product.hashes = doc.components[0].hashes
  for (const item of [product, ...doc.components]) item.manufacturer = {name:'PRIVATE_MARKER'}
  const source = JSON.stringify(doc)
  writeFileSync(file, source)
  const { stdout } = invoke(0, 'compare', file, '--json', '--out', out)
  assert.equal(JSON.parse(stdout).exitCode, 0)
  assert.deepEqual(readdirSync(out).sort(), ['comparison.json', 'comparison.md'])
  assert.equal(readFileSync(join(out, 'comparison.json'), 'utf8'), stdout)
  const md = readFileSync(join(out, 'comparison.md'), 'utf8')
  assert.match(md, /\| 검사 기준 \| 기본 점검 \| SKT 공급사 예시 \| 의료기기 입찰 예시 \| CISA 2026 \|/)
  assert.match(md, /DOC-06 작성자 서명.*미적용.*검토/)
  assert(!/PRIVATE_MARKER|synthetic-user|demo-one|lib-two|example-app/.test(md + stdout))
  assert.match(invoke(2, 'compare', file, '--out', out).stderr, /\[OUT\]/)
  assert.equal(readFileSync(join(out, 'comparison.md'), 'utf8'), md)
  assert.equal(readFileSync(file, 'utf8'), source)
})

test('comparison cells retain mixed findings while using the highest severity', t => {
  const file = join(sandbox(t), 'input.json')
  const doc = JSON.parse(readFileSync(join(inputs, 'supplier.cdx.json'), 'utf8'))
  doc.components[0].purl = 'PRIVATE_MARKER'
  delete doc.components[1].purl
  writeFileSync(file, JSON.stringify(doc))
  const result: Comparison = JSON.parse(invoke(1, 'compare', file, '--json').stdout)
  const row = comparisonRows(result).find(r => r.id === 'CMP-02')
  assert.deepEqual(row?.cells[1], {status:'block',count:2,blocks:1})
  assert(invoke(1, 'compare', file).stdout.includes('차단 1건 / 검토 1건'))
})

test('new output directory contains a redacted report and a request without changing the input', t => {
  const dir = sandbox(t)
  const file = join(dir, 'PRIVATE_MARKER 납품 자료.json')
  const source = readFileSync(join(inputs, 'repo.spdx.json'))
  writeFileSync(file, source)
  const out = join(dir, 'PRIVATE_MARKER 보고서')
  const { stdout } = invoke(0, 'check', file, '--json', '--out', out)
  const report = join(out, 'report.json')
  assert.equal(readFileSync(report, 'utf8'), stdout)
  assert.deepEqual(JSON.parse(stdout), JSON.parse(readFileSync(join(expected, 'repo.base.json'), 'utf8')))
  const request = readFileSync(join(out, 'request.md'), 'utf8')
  assert.match(request, /[가-힣]/)
  assert(!/PRIVATE_MARKER|demo-one|example\/sbom-demo/.test(request + stdout))
  writeFileSync(report, 'do not overwrite')
  assert.match(invoke(2, 'check', file, '--out', out).stderr, /\[OUT\]/)
  assert.equal(readFileSync(report, 'utf8'), 'do not overwrite')
  assert.deepEqual(readFileSync(file), source)
})

test('I/O, invalid JSON and oversize errors never leak paths or produce a report', t => {
  const dir = sandbox(t)
  const file = join(dir, 'PRIVATE_MARKER.json')
  const out = join(dir, 'result')
  assert.match(invoke(2, 'check', file).stderr, /\[IO\]/)
  assert.match(invoke(2, 'check', dir).stderr, /\[IO\]/)
  writeFileSync(file, '{"PRIVATE_MARKER":')
  assert.match(invoke(2, 'check', file, '--json', '--out', out).stderr, /\[JSON\]/)
  assert.match(invoke(2, 'compare', file, '--json', '--out', out).stderr, /\[JSON\]/)
  assert(!existsSync(out))
  writeFileSync(file, Buffer.alloc(10 * 1024 * 1024 + 1))
  assert.match(invoke(2, 'check', file).stderr, /\[SIZE\]/)
  assert.match(invoke(2, 'demo', '--out', file).stderr, /\[OUT\]/)
})

test('a result that standard output does not accept exits 2 instead of looking like a verdict', async t => {
  const message = /^sbom-kr · \[STDOUT\] [^\n]+\n$/
  const child = spawn(process.execPath, [cli, 'demo', '--json'], { stdio: ['ignore', 'pipe', 'pipe'], timeout: 15000 })
  child.stdout.destroy()
  let stderr = ''
  child.stderr.setEncoding('utf8').on('data', text => { stderr += text })
  const [status] = await once(child, 'close')
  assert.equal(status, 2, stderr)
  assert.match(stderr, message)

  if (!existsSync('/dev/full')) return
  const full = openSync('/dev/full', 'w')
  t.after(() => closeSync(full))
  for (const args of [['demo'], ['demo', '--json'], ['demo', '--profile', 'skai-2026'], ['demo', '--compare', '--json'],
    ['demo', '--out', join(sandbox(t), 'result')], ['--version']]) {
    const result = spawnSync(process.execPath, [cli, ...args], { stdio: ['ignore', full, 'pipe'], encoding: 'utf8', timeout: 15000 })
    assert.equal(result.status, 2, args.join(' ') + '\n' + result.stderr)
    assert.match(result.stderr, message)
  }
})

test('ambiguous and unknown options are refused without quoting user data', () => {
  for (const args of [[], ['check'], ['demo', 'PRIVATE_MARKER'], ['check', 'x', '--unknown=PRIVATE_MARKER'],
    ['compare'], ['compare', 'x', 'y'], ['compare', 'x', '--profile', 'base'],
    ['compare', 'x', '--compare'], ['demo', '--compare', '--compare'],
    ['demo', '--compare', '--profile', 'base'], ['check', 'x', '--profile=cisa-2026', '--compare'],
    ['demo', '--profile', 'base', '--profile', 'skai-2026'], ['demo', '--out']]) {
    assert.match(invoke(2, ...args).stderr, /\[USAGE\]/)
  }
  assert.match(invoke(2, 'demo', '--profile', 'PRIVATE_MARKER').stderr, /\[PROFILE\]/)
  assert.match(invoke(2, 'check', 'https://PRIVATE_MARKER.invalid/test').stderr, /\[IO\]/)
  assert.match(invoke(2, 'compare', 'https://PRIVATE_MARKER.invalid/test').stderr, /\[IO\]/)
})
