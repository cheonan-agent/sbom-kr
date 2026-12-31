import { closeSync, constants, fstatSync, mkdirSync, openSync, readSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { check, errorMessage, VERSION } from '../../../packages/core/src/index.ts'
import { MAX_BYTES } from '../../../packages/core/src/input.ts'
import { InputError, PROFILES, type Profile } from '../../../packages/core/src/types.ts'
import { requestMarkdown, summary } from '../../../packages/reports/src/index.ts'
import sample from '../../../contracts/inputs/supplier.cdx.json' with { type: 'json' }

const help = [
  'sbom-kr · SBOM 제출 전 점검',
  '',
  '  sbom-kr demo [옵션]',
  '  sbom-kr check <로컬 JSON 파일> [옵션]',
  '',
  '  --profile <기준>   ' + PROFILES.join(' | ') + ' (기본 base)',
  '  --out <새 폴더>    report.json 및 request.md 저장. 기존 폴더는 사용할 수 없습니다.',
  '  --json             표준 출력에 검사 결과 JSON만 표시',
  '  -h, --help         도움말',
  '  --version          버전',
  '',
  '지원 형식  SPDX 2.3 JSON, CycloneDX 1.6·1.7 JSON (최대 10 MiB)',
  '종료 코드  0 차단 없음 · 1 차단 항목 있음 · 2 입력 또는 실행 오류',
  '미확인 항목은 담당자가 검토해 주세요. 이 도구는 공식 인증을 제공하지 않습니다.',
].join('\n')

function options(args: string[]) {
  try {
    const parsed = parseArgs({
      args, tokens: true, allowPositionals: true,
      options: { profile: { type: 'string' }, out: { type: 'string' }, json: { type: 'boolean' } },
    })
    const names = parsed.tokens.flatMap(token => token.kind === 'option' ? [token.name] : [])
    if (new Set(names).size !== names.length || parsed.values.out === '') throw new InputError('USAGE')
    return parsed
  } catch {
    // Node argument errors can contain paths and entire user arguments.
    throw new InputError('USAGE')
  }
}

// Do not pass remote paths or URL-like input to filesystem APIs.
function local(path: string): boolean {
  return !/^(?:[\\/]{2}|[a-z][a-z\d+.-]+:)/i.test(path)
}

function readLocal(path: string): Uint8Array {
  if (!local(path)) throw new InputError('IO')
  try {
    // Check the opened descriptor and enforce the limit again while reading.
    const fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK)
    try {
      const info = fstatSync(fd)
      if (!info.isFile()) throw new InputError('IO')
      if (info.size > MAX_BYTES) throw new InputError('SIZE')
      const buffer = Buffer.alloc(info.size + 1)
      let used = 0
      while (used < buffer.length) {
        const bytes = readSync(fd, buffer, used, buffer.length - used, null)
        if (!bytes) break
        used += bytes
      }
      if (used !== info.size) throw new InputError('IO')
      return buffer.subarray(0, used)
    } finally {
      closeSync(fd)
    }
  } catch (error) {
    throw error instanceof InputError ? error : new InputError('IO')
  }
}

function save(dir: string, json: string, markdown: string) {
  if (!local(dir)) throw new InputError('OUT')
  try {
    // Default non-recursive mkdir fails even for an existing empty directory.
    mkdirSync(dir, { mode: 0o700 })
    const exclusive = { flag: 'wx', mode: 0o600 }
    writeFileSync(join(dir, 'report.json'), json, exclusive)
    writeFileSync(join(dir, 'request.md'), markdown, exclusive)
  } catch {
    throw new InputError('OUT')
  }
}

function main(args: string[]): number {
  if (args.length === 1 && ['-h', '--help', '--version'].includes(args[0])) {
    console.log(args[0] === '--version' ? VERSION : help)
    return 0
  }
  const { positionals, values } = options(args)
  const [command, file] = positionals
  if (!(command === 'demo' && positionals.length === 1) &&
      !(command === 'check' && positionals.length === 2 && file)) throw new InputError('USAGE')
  const profile = values.profile ?? 'base'
  if (!PROFILES.includes(profile as Profile)) throw new InputError('PROFILE')

  const report = check(command === 'demo' ? JSON.stringify(sample) : readLocal(file), profile as Profile)
  const json = JSON.stringify(report, null, 2) + '\n'
  if (values.out) save(values.out, json, requestMarkdown(report))
  if (values.json) process.stdout.write(json)
  else {
    console.log(summary(report))
    if (values.out) console.log('보고서를 저장했습니다. report.json · request.md')
  }
  return report.exitCode
}

try {
  process.exitCode = main(process.argv.slice(2))
} catch (error) {
  process.exitCode = 2
  console.error('sbom-kr · ' + errorMessage(error))
}
