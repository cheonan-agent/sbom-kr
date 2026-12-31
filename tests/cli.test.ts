import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Report } from '../packages/core/src/types.ts'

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
  assert.match(invoke(0, '--help').stdout, /check.*로컬/)
  assert.equal(invoke(0, '--version').stdout.trim(), '0.2.0')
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
  assert(!existsSync(out))
  writeFileSync(file, Buffer.alloc(10 * 1024 * 1024 + 1))
  assert.match(invoke(2, 'check', file).stderr, /\[SIZE\]/)
  assert.match(invoke(2, 'demo', '--out', file).stderr, /\[OUT\]/)
})

test('ambiguous and unknown options are refused without quoting user data', () => {
  for (const args of [[], ['check'], ['demo', 'PRIVATE_MARKER'], ['check', 'x', '--unknown=PRIVATE_MARKER'],
    ['demo', '--profile', 'base', '--profile', 'skai-2026'], ['demo', '--out']]) {
    assert.match(invoke(2, ...args).stderr, /\[USAGE\]/)
  }
  assert.match(invoke(2, 'demo', '--profile', 'PRIVATE_MARKER').stderr, /\[PROFILE\]/)
  assert.match(invoke(2, 'check', 'https://PRIVATE_MARKER.invalid/test').stderr, /\[IO\]/)
})
