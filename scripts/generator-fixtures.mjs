import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const archive = fileURLToPath(new URL('../experiments/generators/npm-inventories.zip', import.meta.url))
const archiveHash = '506beaffb244b6c59a8fff2d430e70453aca655ea3de9e3961d3057282802327'
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

// Read only the pinned CI artifact. Stream each allowlisted member to stdout so
// archive paths are never used as filesystem destinations.
function readMember(name) {
  const windows = process.platform === 'win32'
  return execFileSync(windows ? 'tar.exe' : 'unzip', [windows ? '-xOf' : '-p', archive, name],
    { maxBuffer: 1024 * 1024, timeout: 10000, windowsHide: true })
}

export function generatorFixtures() {
  assert.equal(sha256(readFileSync(archive)), archiveHash, 'Unexpected generator archive')
  const sums = readMember('outputs.sha256').toString('utf8').trim().split(/\r?\n/)
  const formats = ['syft.cdx', 'trivy.cdx', 'trivy.spdx', 'cdxgen.cdx', 'bomlens.cdx']
  const names = ['sbom-kr', 'express-app'].flatMap(app => formats.map(format => app + '.' + format + '.json'))
  assert.equal(sums.length, names.length)
  return names.map(name => {
    const bytes = readMember(name)
    assert(sums.includes(sha256(bytes) + '  ' + name), 'Generator output hash mismatch: ' + name)
    return { name, bytes }
  })
}
