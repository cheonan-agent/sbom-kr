// Run with "node scripts/bench.mjs". All data is synthetic and stays in memory.
import assert from 'node:assert/strict'
import { cpus, arch, platform, release, totalmem } from 'node:os'
import { performance } from 'node:perf_hooks'
import { check } from '../packages/core/src/index.ts'

const componentCount = 5000
const warmups = 3
const iterations = 20
const profile = 'base'
const targetMs = 3000

// A deterministic dependency tree with 100 missing suppliers exercises both
// the reference checks and finding aggregation. Hash values are placeholders.
function fixture() {
  const components = []
  const dependencies = [{ ref: 'product', dependsOn: [] }]
  for (let i = 1; i <= componentCount; i++) {
    const name = 'demo-library-' + i
    const version = '1.0.0'
    components.push({
      type: 'library', 'bom-ref': name, name, version,
      purl: 'pkg:npm/' + name + '@' + version,
      supplier: i % 50 === 0 ? undefined : { name: 'Example Components' },
      licenses: [{ license: { id: 'MIT' } }],
      hashes: [{ alg: 'SHA-256', content: i.toString(16).padStart(64, '0') }],
    })
    dependencies[Math.floor((i - 1) / 10)].dependsOn.push(name)
    dependencies.push({ ref: name, dependsOn: [] })
  }
  return new TextEncoder().encode(JSON.stringify({
    bomFormat: 'CycloneDX', specVersion: '1.6', version: 1,
    metadata: {
      timestamp: '2026-12-31T00:00:00Z',
      tools: { components: [{ type: 'application', name: 'fixture', version: '1.0.0' }] },
      component: { type: 'application', 'bom-ref': 'product', name: 'demo-app', version: '1.0.0' },
    },
    components, dependencies,
  }, null, 2))
}

const input = fixture()
assert.ok(input.byteLength > 0 && input.byteLength <= 5 * 1024 * 1024)
let reference
let engineVersion
let policyVersion

function measure() {
  // Time UTF-8 decoding, parsing, evaluation, aggregation and serialization.
  // Fixture creation, process startup, assertions and stdout are excluded.
  const start = performance.now()
  const report = check(input, profile)
  const serialized = JSON.stringify(report)
  const elapsed = performance.now() - start

  assert.equal(report.format, 'CycloneDX-1.6')
  assert.equal(report.profile, profile)
  assert.equal(report.componentCount, componentCount)
  assert.equal(report.productCount, 1)
  assert.equal(report.exitCode, 0)
  assert.equal(report.findings.find(f => f.id === 'CMP-04')?.count, 100)
  assert.equal(report.findings.find(f => f.id === 'EVD-01')?.count, 1)
  reference ??= serialized
  assert.equal(serialized, reference, 'Report changed between identical runs')
  engineVersion = report.engineVersion
  policyVersion = report.policyVersion
  return Number(elapsed.toFixed(3))
}

for (let i = 0; i < warmups; i++) measure()
const samplesMs = Array.from({ length: iterations }, measure)
const sorted = [...samplesMs].sort((a, b) => a - b)
const nearestRank = q => sorted[Math.ceil(q * sorted.length) - 1]
const cpu = cpus()
const p95Ms = nearestRank(0.95)

// The target is descriptive. A slower machine still gets a complete report.
console.log(JSON.stringify({
  environment: {
    os: platform(), release: release(), arch: arch(), node: process.version,
    cpu: cpu[0]?.model ?? 'unknown', logicalCpus: cpu.length, ramBytes: totalmem(),
  },
  workload: {
    engineVersion, policyVersion, profile, synthetic: true, format: 'CycloneDX-1.6',
    componentCount, missingSuppliers: 100, inputBytes: input.byteLength,
  },
  warmups, iterations, percentileMethod: 'nearest-rank',
  p50Ms: nearestRank(0.50), p95Ms, targetMs, meetsTarget: p95Ms <= targetMs, samplesMs,
}, null, 2))
