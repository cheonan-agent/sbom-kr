// Compare exactly the two flat npm v3 lockfiles shipped with this experiment.
// Use Node built-ins only. Reject other layouts instead of guessing resolution.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const base = fileURLToPath(new URL('.', import.meta.url))
const cli = join(base, '../../dist/cli.mjs')
const [input, output] = process.argv.slice(2)
if (!input || !output) throw Error('Usage: node compare.mjs INVENTORY_DIR NEW_RESULTS_DIR')
const json = path => JSON.parse(readFileSync(path, 'utf8'))
const sha256 = path => createHash('sha256').update(readFileSync(path)).digest('hex')
const difference = (left, right) => [...left].filter(v => !right.has(v)).sort()
const union = (a, b) => [...new Set([...a, ...b])]
const outputNames = new Set()
const components = []
const summaries = []
const checks = []
const edgeDiffs = []
const readManifest = (path, allowed) => {
  const sums = new Map()
  for (const line of readFileSync(path, 'utf8').trim().split(/\r?\n/)) {
    const [, hash, name] = /^([0-9a-f]{64})  (.+)$/.exec(line) ?? []
    assert(allowed.has(name) && !sums.has(name), 'Unexpected checksum entry')
    sums.set(name, hash)
  }
  assert.equal(sums.size, allowed.size, 'Incomplete checksum list')
  return sums
}
const cases = ['sbom-kr', 'express-app']
const generators = ['syft', 'trivy', 'cdxgen', 'bomlens']
const files = new Set(['cdx', ...cases.map(c => 'inputs/' + c)].flatMap(dir =>
  ['package.json','package-lock.json'].map(f => dir + '/' + f)))
for (const [file, hash] of readManifest(join(input,'inputs.sha256'), files)) {
  assert.equal(sha256(join(base, file + '.in')), hash, 'Different input: ' + file)
}
for (const name of cases) {
  for (const tool of generators) outputNames.add(name + '.' + tool + '.cdx.json')
  outputNames.add(name + '.trivy.spdx.json')
}
const hashes = readManifest(join(input,'outputs.sha256'), outputNames)
const present = value => typeof value === 'string' && !/^(?:NOASSERTION|NONE|UNKNOWN)?$/i.test(value.trim())

function lockFor(name) {
  const lock = json(join(base,'inputs',name,'package-lock.json.in'))
  assert.equal(lock.lockfileVersion, 3)
  const ref = new Map()
  const ids = new Map()
  for (const [path, rec] of Object.entries(lock.packages)) {
    if (!path) continue
    assert(/^node_modules\/(?:@[^/]+\/)?[^/]+$/.test(path) && !rec.link && !rec.name)
    assert(!rec.peerDependencies && rec.integrity.startsWith('sha512-'))
    const npm = path.slice('node_modules/'.length)
    const id = npm + '@' + rec.version
    ids.set(npm, id)
    ref.set(id, rec)
  }
  const edges = new Set()
  for (const [id, rec] of ref) {
    for (const child of Object.keys({...rec.dependencies, ...rec.optionalDependencies})) {
      assert(ids.has(child), 'A dependency is not locked')
      edges.add(id + ' -> ' + ids.get(child))
    }
  }
  return {ref, edges, root: lock.name + '@' + lock.version}
}

function compare(name, tool, doc, lock) {
  const {ref, edges, root} = lock
  assert.equal(doc.bomFormat, 'CycloneDX')
  assert(doc.components.length > 0 && !doc.components.some(c => c.components?.length))
  const ids = new Map()
  const found = new Map()
  const excluded = []
  for (const c of doc.components) {
    const raw = c.purl?.split(/[?#]/, 1)[0]
    const key = raw?.startsWith('pkg:npm/') ? decodeURIComponent(raw.slice(8)) : null
    if (!key || key === root) {
      // On these fixed inputs the only extra rows are the root and the lockfile.
      assert(key === root || /^\/?package-lock\.json$/.test(c.name), 'Review additional component')
      excluded.push(key === root ? 'root' : 'lockfile')
      continue
    }
    assert(key.endsWith('@' + c.version) && c['bom-ref'] && !ids.has(c['bom-ref']))
    assert(!found.has(key), 'Duplicate package: review aggregation')
    ids.set(c['bom-ref'], key)
    found.set(key, c)
  }
  const actual = new Set()
  for (const row of doc.dependencies ?? []) {
    if (!ids.has(row.ref)) continue
    for (const child of row.dependsOn ?? []) {
      if (ids.has(child)) actual.add(ids.get(row.ref) + ' -> ' + ids.get(child))
    }
  }
  const missing = difference(edges, actual)
  const extra = difference(actual, edges)
  edgeDiffs.push({name,tool,missing,extra})
  const rows = []
  for (const key of union(ref.keys(), found.keys()).sort()) {
    const pkg = ref.get(key)
    const c = found.get(key)
    const licenses = (c?.licenses ?? []).flatMap(l => [l.expression,l.license?.id,l.license?.name]).filter(present)
    const digest = pkg && Buffer.from(pkg.integrity.slice(7),'base64').toString('hex')
    const sha = (c?.hashes ?? []).filter(h => h.alg === 'SHA-512')
    const row = {
      name, tool, key, locked: !!pkg, emitted: !!c, dev: !!pkg?.dev, optional: !!pkg?.optional,
      scope: c?.scope ?? '', license: licenses.length > 0, supplier: present(c?.supplier?.name),
      sha512: sha.length > 0, matches: !!digest && sha.length > 0 && sha.every(h => h.content.toLowerCase() === digest)
    }
    components.push(row)
    if (pkg && c) rows.push(row)
  }
  const count = key => rows.filter(row => row[key]).length
  summaries.push({
    name, tool, spec: doc.specVersion, raw: doc.components.length, excluded: excluded.sort().join('+'),
    locked: ref.size, matched: rows.length, unexpected: found.size - rows.length,
    dev: count('dev'), optional: count('optional'), license: count('license'), supplier: count('supplier'),
    sha512: count('sha512'), matchedSHA512: count('matches'), lockedEdges: edges.size,
    matchedEdges: edges.size - missing.length, extraEdges: extra.length
  })
}

// The CLI receives the original bytes, including project and lockfile rows.
for (const file of outputNames) {
  const path = join(input, file)
  assert.equal(sha256(path), hashes.get(file), 'Changed output: ' + file)
  const [name, tool, format] = file.split('.')
  const doc = json(path)
  if (format === 'cdx') compare(name, tool, doc, lockFor(name))
  const res = spawnSync(process.execPath, [cli, 'check', resolve(path), '--profile', 'base', '--json'],
    {encoding:'utf8', maxBuffer:4*1024*1024})
  let reasons = []
  if (res.status === 2) {
    assert(res.stderr.includes('[VERSION]') && doc.specVersion === '1.7', 'Unexpected input error')
    reasons = ['VERSION']
  } else {
    assert([0,1].includes(res.status))
    const report = JSON.parse(res.stdout)
    assert.equal(report.exitCode, res.status)
    for (const row of report.findings.filter(f => f.level === 'block')) {
      reasons.push(row.id + ' ' + row.locations.join(' '))
    }
  }
  checks.push({file, spec: doc.specVersion ?? doc.spdxVersion, exitCode: res.status,
    reason: reasons.join(' | '), sha256: hashes.get(file)})
}

function csv(file, rows) {
  const fields = Object.keys(rows[0])
  const lines = [fields,...rows.map(r => fields.map(k => r[k]))]
  const encode = v => /[",\r\n]/.test(String(v)) ? '"' + String(v).replaceAll('"','""') + '"' : String(v)
  writeFileSync(join(output,file), lines.map(r => r.map(encode).join(',')).join('\n') + '\n', {flag:'wx'})
}
mkdirSync(output)
csv('summary.csv', summaries)
csv('packages.csv', components)
csv('checks.csv', checks)
writeFileSync(join(output,'edges.json'),JSON.stringify(edgeDiffs,null,2)+'\n',{flag:'wx'})
console.table(summaries)
