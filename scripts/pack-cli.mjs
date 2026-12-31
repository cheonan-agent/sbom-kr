import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

// The CLI already bundles its dependencies. Keep the private development
// manifest and all non-CLI build products out of the published package.
const { version, description, license, engines } = JSON.parse(await readFile('package.json', 'utf8'))
const files = ['cli.mjs', 'LICENSE', 'THIRD-PARTY-NOTICES.txt']
const manifest = {
  name: '@cheonan-agent/sbom-kr',
  version, description, license, engines,
  repository: { type: 'git', url: 'git+https://github.com/cheonan-agent/sbom-kr.git' },
  publishConfig: { registry: 'https://npm.pkg.github.com' },
  bin: { 'sbom-kr': 'cli.mjs' },
  files,
}

const base = resolve(tmpdir())
const stage = await mkdtemp(join(base, 'sbom-kr-pack-'))
try {
  for (const file of files) await copyFile(join('dist', file), join(stage, file))
  await writeFile(join(stage, 'package.json'), JSON.stringify(manifest, null, 2) + '\n')
  const [pack] = JSON.parse(execFileSync(process.execPath, [
    process.env.npm_execpath, 'pack', '--ignore-scripts', '--json',
  ], { cwd: stage, encoding: 'utf8' }))
  assert.equal(pack.name, manifest.name)
  assert.equal(pack.version, version)
  assert.deepEqual(pack.files.map(file => file.path).sort(), [...files, 'package.json'].sort())
  await copyFile(join(stage, pack.filename), 'dist/sbom-kr-cli.tgz')
  console.log(`Packed ${pack.name}@${version} in dist/sbom-kr-cli.tgz`)
} finally {
  assert.equal(dirname(resolve(stage)), base)
  await rm(stage, { recursive: true, force: true })
}
