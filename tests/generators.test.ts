import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { check } from '../packages/core/src/index.ts'
import { PROFILES } from '../packages/core/src/types.ts'
import { requestMarkdown, summary } from '../packages/reports/src/index.ts'
import { generatorFixtures } from '../scripts/generator-fixtures.mjs'

const cli = fileURLToPath(new URL('../dist/cli.mjs', import.meta.url))
const {version} = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const schema = JSON.parse(readFileSync(new URL('../contracts/report.schema.json', import.meta.url), 'utf8'))
const validate = new Ajv2020({strict: false}).compile(schema)

// Exercise the original generator bytes in both the source engine and the
// distributable CLI. No changes to the spec versions or component arrays.
for (const {name, bytes} of generatorFixtures()) {
  test('pinned generator SBOM — ' + name, t => {
    const [app, tool, kind] = name.split('.')
    const spdx = kind === 'spdx'
    const format = spdx ? 'SPDX-2.3' : tool === 'trivy' ? 'CycloneDX-1.7' : 'CycloneDX-1.6'
    const hasLock = tool === 'syft' || tool === 'trivy'
    // Syft records the project itself as a versioned library. Preserve it.
    const count = (app === 'sbom-kr' ? 37 : 68) + (tool === 'syft' ? 1 : 0)
    const dir = mkdtempSync(join(tmpdir(), 'sbom-kr-generator-'))
    const file = join(dir, 'PRIVATE_MARKER-' + name)
    writeFileSync(file, bytes, {flag: 'wx'})
    t.after(() => { unlinkSync(file); rmdirSync(dir) })

    for (const profile of PROFILES) {
      const report = check(bytes, profile)
      assert(validate(report), JSON.stringify(validate.errors))
      assert.equal(report.schemaVersion, '1')
      assert.equal(report.engineVersion, version)
      assert.equal(report.profile, profile)
      assert.equal(report.format, format)
      assert.equal(report.productCount, 1)
      assert.equal(report.componentCount, count)
      assert.equal(report.excludedLockfileCount, hasLock ? 1 : undefined)
      const {findings} = report
      assert(!findings.some(f => ['CMP-01', 'CMP-02', 'CMP-03', 'REL-01'].includes(f.id)))
      assert.equal(findings.find(f => f.id === 'CMP-05')?.count, hasLock ? count : undefined)
      assert.equal(findings.find(f => f.id === 'EVD-02')?.count, profile === 'skai-2026' ? count : undefined)
      // Trivy SPDX uses NOASSERTION, which must stay a review item.
      const suppliers = findings.filter(f => f.id === 'CMP-04')
      assert.equal(suppliers.length, 1)
      assert.equal(suppliers[0].count, count)
      assert.equal(suppliers[0].state, spdx ? 'unknown' : 'missing')
      const blockers = profile === 'skt-example' && hasLock ? ['DOC-01'] :
        profile === 'skai-2026' && !spdx ? ['CMP-04'] : []
      assert.deepEqual(findings.filter(f => f.level === 'block').map(f => f.id), blockers)
      assert.equal(report.exitCode, blockers.length ? 1 : 0)

      const run = spawnSync(process.execPath, [cli, 'check', file, '--profile', profile, '--json'],
        {encoding: 'utf8', timeout: 15000, windowsHide: true})
      assert.ifError(run.error)
      assert.equal(run.status, report.exitCode)
      assert.equal(run.stderr, '')
      for (const text of [run.stdout, summary(report), requestMarkdown(report)]) {
        assert.doesNotMatch(text, /PRIVATE_MARKER|pkg:npm|registry\.npmjs\.org|\/tmp\/|\/home\/|@esbuild|express-app/)
      }
      assert.deepEqual(JSON.parse(run.stdout), report)
    }
    assert.deepEqual(readFileSync(file), bytes)
  })
}
