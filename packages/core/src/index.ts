import { evaluate, inventoryFor } from './evaluate.ts'
import { parseInput } from './input.ts'
import { inspectPrivacy, safeLocation } from './privacy.ts'
import { appliedRules, PROFILES, InputError, type Flag, type Finding, type Profile, type Report, type Comparison, type ReportHeader } from './types.ts'

export const VERSION = '0.4.1'
export const POLICY_VERSION = '0.4.1'

const errors: Record<string, string> = {
  SIZE:'파일 크기가 10 MiB를 초과했습니다.', UTF8:'UTF-8 인코딩으로 다시 저장하세요.',
  JSON:'JSON 구문을 확인하세요.', DUPLICATE_KEY:'같은 객체에 중복된 키가 있습니다.',
  DEPTH:'JSON 중첩은 64단계까지 지원합니다.', COMPLEXITY:'JSON의 구조가 처리 한도를 넘었습니다.',
  COMPONENTS:'패키지 또는 구성요소는 10,000개까지 지원합니다.', RELATIONS:'관계는 50,000개까지 지원합니다.',
  STRUCTURE:'SBOM 필드의 형식이나 배열 구조를 확인하세요.', FORMAT:'SPDX 2.3 또는 CycloneDX 1.5·1.6·1.7 JSON 파일을 선택하세요.',
  VERSION:'이 버전은 지원하지 않습니다. SPDX 2.3 또는 CycloneDX 1.5·1.6·1.7 JSON을 사용하세요.',
  WRAPPER:'sbom 래퍼 안에 SPDX 문서 한 개만 포함하세요.',
  NOT_READY:'생성 대기 응답입니다. GitHub에서 완성된 SBOM 파일을 내려받으세요.',
  PRIVACY_LIMIT:'공개 전 검토 대상이 50,000건을 초과했습니다.',
  IO:'입력 파일 또는 읽기 권한을 확인하세요.', OUT:'출력할 새 폴더 경로와 쓰기 권한을 확인하세요. 기존 폴더에는 쓰지 않습니다.',
  STDOUT:'결과를 표준 출력에 끝까지 쓰지 못했습니다. 디스크의 남은 공간과 출력을 받는 명령을 확인하세요.',
  USAGE:'사용법은 --help로 확인하세요.', PROFILE:PROFILES.join(', ')+' 중 하나를 지정하세요.',
  INTERNAL:'검사를 완료하지 못했습니다. 파일 형식이나 실행 환경을 확인하세요.'
}

export function errorMessage(e:unknown): string {
  const code=e instanceof InputError && Object.hasOwn(errors,e.code) ? e.code : 'INTERNAL'
  return '['+code+'] '+errors[code]
}

// The only channel from the untrusted document to a report. No raw document
// values, user-controlled keys, or library error messages are serialized.
function group(flags:Flag[]): Finding[] {
  const groups=new Map<string, {finding:Finding;paths:Set<string>}>()
  for (const {id,state,level,reason,owner,location} of flags) {
    const key=[id,state,level,reason,owner].join('|')
    const bucket=groups.get(key) ?? {finding:{id,state,level,reason,owner,count:0,locations:[]},paths:new Set<string>()}
    bucket.finding.count++
    bucket.paths.add(safeLocation(location))
    groups.set(key,bucket)
  }
  return [...groups.keys()].sort().map(k=>{
    const {finding,paths}=groups.get(k)!
    return {...finding, locations:[...paths].sort().slice(0,10)}
  })
}

// Parse, index and scan the input once even when comparing all policies.
function prepare(input:Uint8Array|string) {
  const {doc,format}=parseInput(input)
  const inventory=inventoryFor(doc,format)
  const privacy=group(inspectPrivacy(doc))
  const {excludedLockfileCount}=inventory
  const versions={schemaVersion:'1' as const,engineVersion:VERSION,policyVersion:POLICY_VERSION}
  const counts={
    format,
    componentCount:inventory.components.length,productCount:inventory.products.length,
    ...(excludedLockfileCount ? {excludedLockfileCount} : {}),
  }
  const header:ReportHeader={...versions,...counts}
  function report(profile:Profile):Report {
    const {flags}=evaluate(doc,format,profile,inventory)
    // SHR rules sort after component, document, evidence and relation findings.
    const findings=group(flags).concat(privacy.map(f=>({...f,locations:[...f.locations]})))
    return {...versions,profile,...counts,applied:appliedRules(profile),findings,
      exitCode:findings.some(f=>f.level==='block')?1:0}
  }
  return {header,report}
}

export function check(input:Uint8Array|string,profile:Profile='base'):Report {
  if (!PROFILES.includes(profile)) throw new InputError('PROFILE')
  return prepare(input).report(profile)
}

export function compare(input:Uint8Array|string):Comparison {
  const {header,report}=prepare(input)
  const reports=PROFILES.map(report)
  return {...header,reports,exitCode:reports.some(r=>r.exitCode===1)?1:0}
}
