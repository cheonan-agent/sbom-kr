import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { check } from '../packages/core/src/index.ts'
import { parseInput } from '../packages/core/src/input.ts'
import { PROFILES, type Doc, type Profile } from '../packages/core/src/types.ts'
import { summary, requestMarkdown } from '../packages/reports/src/index.ts'

// Pinned Express exports. Do not use a current, potentially different HEAD as
// a substitute. Never put paths, report values or source objects in test diffs.
function load(path: string | URL) {
  try {
    const bytes = readFileSync(path)
    const { doc } = parseInput(bytes)
    return { bytes, doc }
  } catch {
    throw new Error('Unable to read the pinned GitHub SPDX export')
  }
}

function inspect(bytes: Uint8Array, profile: Profile) {
  try {
    const report = check(bytes, profile)
    const outputs = [JSON.stringify(report), summary(report), requestMarkdown(report)]
    if (outputs.some(text => text.includes('@'))) throw new Error()
    return report
  } catch {
    throw new Error('GitHub export review failed or exposed a contact address')
  }
}

function verify(input: string | URL) {
  const { bytes, doc } = load(input)
  const packages: Doc[] = doc.packages ?? []
  assert.equal(packages.length, 58)
  assert.equal(doc.relationships?.length, 58)
  const root = packages.findIndex(p => p.versionInfo === 'master')
  assert(root >= 0, 'expected a branch-labelled root')
  const contacts = packages.flatMap((part, i) =>
    typeof part.copyrightText === 'string' && part.copyrightText.includes('@')
      ? ['/packages/' + i + '/copyrightText'] : []).sort()
  assert.equal(contacts.length, 3)
  for (const profile of PROFILES) {
    const report = inspect(bytes, profile)
    const strict = profile === 'skai-2026'
    assert.equal(report.productCount, 1)
    assert.equal(report.componentCount, 57)
    assert.equal(report.exitCode, strict ? 1 : 0)
    const expected = [
      ['CMP-03', 'missing', 'not_provided', 9, strict ? 'block' : 'warn'],
      ['CMP-04', 'missing', 'not_provided', 57, strict ? 'block' : 'warn'],
      ['CMP-05', 'missing', 'not_provided', 57, 'warn'],
      ['DOC-01', 'unknown', 'branch_ref', 1, 'warn'],
      ['EVD-01', 'manual', 'release_evidence', 1, 'warn'],
      ...(strict ? [['EVD-02', 'manual', 'eol_evidence', 57, 'warn']] : []),
      ['SHR-03', 'flagged', 'email', 3, 'warn'],
    ]
    const facts = report.findings.map(f => [f.id, f.state, f.reason, f.count, f.level])
    assert(isDeepStrictEqual(facts, expected), profile + ': unexpected finding counts or decisions')
    const locations = (id: string) => report.findings.find(f => f.id === id)?.locations
    assert(isDeepStrictEqual(locations('DOC-01'), ['/packages/' + root + '/versionInfo']),
      'branch warning must point to the repository')
    assert(isDeepStrictEqual(locations('SHR-03'), contacts),
      'contact warnings must match exactly the three copyright fields')
  }
}

const ui = process.env.SBOM_KR_UI
const api = process.env.SBOM_KR_API
if (ui && api) {
  test('GitHub UI export — profile decisions and privacy', () => verify(ui))
  test('GitHub API export — profile decisions and privacy', () => verify(api))
  test('GitHub UI and API contain the same packages and relationships regardless of order', () => {
    const a = load(ui).doc
    const b = load(api).doc
    for (const key of ['packages', 'relationships']) {
      assert(Array.isArray(a[key]) && Array.isArray(b[key]), key + ' absent')
      // Node compares Set members by deeply equal content, without depending
      // on array order. Different export timestamps and namespaces are ignored.
      const matches = isDeepStrictEqual(new Set(a[key]), new Set(b[key]))
      assert(matches, 'GitHub export mismatch in ' + key)
    }
  })
} else {
  test('Redacted GitHub UI fixture — profile decisions and privacy', () => {
    verify(new URL('../fixtures/express.redacted.spdx.json', import.meta.url))
  })
}
