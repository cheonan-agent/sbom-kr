// Reproduce the regression CSV with the released v0.2.0 CLI and the current build.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generatorFixtures } from './generator-fixtures.mjs'

const [baseline, current = fileURLToPath(new URL('../dist/cli.mjs', import.meta.url))] = process.argv.slice(2)
assert(baseline, 'Usage: node scripts/regress.mjs path/to/v0.2.0/cli.mjs [current/cli.mjs]')
const hash = b => createHash('sha256').update(b).digest('hex')
assert.equal(hash(readFileSync(baseline)), '503a68655e2a99e14b0b87683cc8be1cbf1d7c77cdf8bc30d537066369350d15')
const profiles = ['base', 'skt-example', 'skai-2026', 'cisa-2026']
const rows = ['file,sha256,format,components,products,excludedLockfiles,profile,exitCode,block,warn,manualWithinWarn,compareExitCode,compareMatches,unchangedFrom020']
function run(script, file, profile) {
  const args = profile ? ['check', file, '--profile', profile] : ['compare', file]
  const result = spawnSync(process.execPath, [script, ...args, '--json'],
    {encoding:'utf8', windowsHide:true, timeout:15000})
  assert.ifError(result.error)
  assert.equal(result.stderr, '')
  assert([0,1].includes(result.status))
  const report = JSON.parse(result.stdout)
  assert.equal(report.exitCode, result.status)
  return report
}

const inputs = generatorFixtures()
const dir = mkdtempSync(join(tmpdir(), 'sbom-kr-regression-'))
try {
  for (const {name, bytes} of inputs) {
    const file = join(dir, name)
    writeFileSync(file, bytes, {flag:'wx'})
    try {
      const comparison = run(current, file)
      assert.deepEqual(comparison.reports.map(r => r.profile), profiles)
      assert.equal(comparison.exitCode, Math.max(...comparison.reports.map(r => r.exitCode)))
      for (const [i, profile] of profiles.entries()) {
        const report = run(current, file, profile)
        assert.deepEqual(report, comparison.reports[i])
        assert.equal(report.engineVersion, '0.4.0')
        assert.equal(report.policyVersion, '0.4.0')
        const prior = profile !== 'cisa-2026'
        if (prior) {
          assert.deepEqual(run(baseline, file, profile), {...report, engineVersion:'0.2.0', policyVersion:'0.2.0'})
        }
        const count = key => report.findings.reduce((n, f) => n + (f.level === key || f.state === key ? f.count : 0), 0)
        rows.push([name, hash(bytes), report.format, report.componentCount, report.productCount,
          report.excludedLockfileCount ?? 0, profile, report.exitCode, count('block'), count('warn'),
          count('manual'), comparison.exitCode, 'yes', prior ? 'yes' : 'n/a'].join(','))
      }
      assert.deepEqual(readFileSync(file), bytes)
    } finally {
      unlinkSync(file)
    }
  }
} finally {
  rmdirSync(dir)
}
process.stdout.write(rows.join('\n') + '\n')
