import type {Report, RuleId, Owner, Finding, Profile, Reason} from '../../core/src/types.ts'

export const profileNames:Record<Profile,string> = {
  base:'기본 점검', 'skt-example':'SKT 공급사 예시', 'skai-2026':'의료기기 입찰 예시'
}
export const owners:Record<Owner,string> = {
  supplier:'공급사', release:'릴리스 담당자', build:'빌드 담당자', security:'보안 담당자', legal:'라이선스 담당자'
}
export const titles:Record<RuleId,string> = {
  'CMP-01':'부품 이름·버전', 'CMP-02':'패키지 식별자(PURL)', 'CMP-03':'라이선스 정보',
  'CMP-04':'부품별 공급자', 'CMP-05':'부품 해시', 'DOC-01':'제품 이름·버전',
  'DOC-02':'생성 일시·도구', 'EVD-01':'배포본 대조', 'EVD-02':'지원 종료 근거',
  'REL-01':'내부 참조 관계', 'SHR-01':'인증정보 포함 URL 후보', 'SHR-02':'내부 주소·개인 경로 후보', 'SHR-03':'이메일 후보'
}
const actions:Record<RuleId,string> = {
  'CMP-01':'빌드 기록과 잠금 파일에서 각 부품의 정확한 이름과 버전을 확인해 주세요.',
  'CMP-02':'패키지 생태계와 네임스페이스를 확인해 올바른 PURL을 기재해 주세요.',
  'CMP-03':'배포한 버전의 라이선스 원문과 식별자를 대조해 정보를 보완해 주세요.',
  'CMP-04':'개별 부품의 공급자를 확인해 주세요. 제품 공급자를 일괄 복사하지 마세요.',
  'CMP-05':'배포한 부품의 SHA-256·384·512 중 하나를 확보해 표기를 확인해 주세요.',
  'DOC-01':'제출 대상 제품의 명칭과 실제 출시 버전을 확인해 주세요.',
  'DOC-02':'생성 기록에서 생성 일시, 도구명과 도구 버전을 확인해 주세요.',
  'EVD-01':'실제 납품 빌드의 직접·전이 의존성과 목록을 대조하고 빌드 ID와 검증 결과를 준비해 주세요.',
  'EVD-02':'각 부품 버전의 지원 종료 여부와 근거가 되는 공급사 자료를 준비해 주세요.',
  'REL-01':'문서 안의 고유 ID와 의존 관계 양쪽의 참조를 대조해 주세요.',
  'SHR-01':'외부 공유를 멈추고 URL의 사용자 정보가 필요한지 확인하세요. 실제 비밀이라면 사내 대응 절차를 따르세요.',
  'SHR-02':'내부 정보가 외부에 필요한지 확인하고 불필요한 경우 생성 단계에서 제외해 주세요.',
  'SHR-03':'연락처 공개 범위와 저작권 고지 의무를 함께 확인하세요. 저작권 문구는 일괄 삭제하지 마세요.'
}
export const reasons:Record<Reason,string> = {
  external_version_range:'외부 부품의 버전 범위',
  not_provided:'미기재', no_assertion:'판단 유보',explicit_none:'없음으로 명시',branch_ref:'브랜치 값 확인',field_uncertain:'추가 확인',
  malformed:'형식 오류',purl_exception:'예외 여부 확인',id_collision:'ID 중복',unresolved_local_ref:'참조 대상 없음',release_evidence:'빌드 근거 필요',
  eol_evidence:'지원 자료 필요',embedded_credential:'사용자 정보 포함',private_host:'내부 주소',home_path:'사용자 홈 경로',email:'공개 범위 검토'
}
export const categoryNames={block:'필수 보완',privacy:'공개 전 검토',quality:'기재 검토',manual:'별도 확인'}
export type Category = keyof typeof categoryNames
export function category(f:Finding):Category {
  if(f.level==='block') return 'block'
  if(f.id.startsWith('SHR')) return 'privacy'
  if(f.state==='manual') return 'manual'
  return 'quality'
}
export function action(f:Finding):string {
  if(f.reason==='external_version_range') return '실행 환경에서 제공하는 부품의 실제 버전이 지정된 범위에 드는지 확인해 주세요.'
  if(f.reason==='purl_exception') return '자체 개발 부품 등 PURL 예외인지 확인하고 해당 근거를 남겨 주세요.'
  if(f.reason==='branch_ref') return '브랜치명이 기록되어 있습니다. 납품한 릴리스 태그 또는 빌드 번호를 확인해 주세요.'
  return actions[f.id]
}
export function basis(f:Finding,p:Profile):string {
  if (f.id.startsWith('SHR')) return 'sbom-kr 공개 전 점검 정책 · 실제 공개 필요성은 별도 검토'
  if (f.id==='REL-01') return 'sbom-kr 문서 내부 참조 일관성 점검'
  if (p==='skai-2026' && ['CMP-01','CMP-03','CMP-04','EVD-01','EVD-02'].includes(f.id)) return '스카이엑스 제안요청서(2026.10.30) 13~14쪽 참고'
  if (p==='skt-example') return 'SK텔레콤 공급사 제출 가이드 1~5절 및 BomLens 공개 기준 참고'
  return 'sbom-kr 기본 권고 · 제출처의 요구사항을 별도로 확인하세요.'
}
export function positions(f:Finding):string {
  return f.locations.map(s=>s||'문서 전체').join(', ')+(f.locations.length<f.count?' (대표 위치)':'')
}
export const disclaimer='비공식 참고용 · 선택 항목만 검사하며 납품 승인, 취약점 유무, 배포본 일치를 보증하지 않습니다.'
function lockfileNote(count:number):string {
  return '잠금 파일 '+count+'개를 부품 집계에서 제외했습니다. 참조 관계와 공개 전 검토에는 포함했습니다.'
}
export function summary(r:Report):string {
  const rows=['sbom-kr '+r.engineVersion+'  /  '+profileNames[r.profile]+'  /  '+r.format,
    '제품 후보 '+r.productCount+'개 · 부품 '+r.componentCount+'개 · 적용 규칙 '+r.applied.length+'개',
    r.exitCode?'보완 필요 (종료 1)':'차단 항목 없음 (종료 0)']
  if(r.excludedLockfileCount) rows.push(lockfileNote(r.excludedLockfileCount))
  for(const f of r.findings){
    rows.push('','['+categoryNames[category(f)]+'] '+f.id+' '+titles[f.id]+' · '+reasons[f.reason]+' '+f.count+'건',
      '  '+positions(f),'  '+owners[f.owner]+' — '+action(f))
  }
  if(!r.componentCount) rows.push('부품이 없습니다. 수집 범위와 내보내기 설정을 확인하세요.')
  return [...rows,'',disclaimer,''].join('\n')
}
export function requestMarkdown(r:Report,only?:Owner):string {
  const lines=['# SBOM 보완 요청 초안','',profileNames[r.profile]+' · '+r.format+' · 기준 버전 '+r.policyVersion,'',disclaimer,'']
  if(r.excludedLockfileCount) lines.push(lockfileNote(r.excludedLockfileCount),'')
  if(!r.componentCount) lines.push('부품이 집계되지 않았습니다. 수집 범위를 확인해 주세요.','')
  for(const who of Object.keys(owners) as Owner[]){
    if(only&&who!==only) continue
    const items=r.findings.filter(f=>f.owner===who)
    if(!items.length) continue
    lines.push('## '+owners[who]+' 확인 사항','')
    for(const f of items) lines.push('- **'+f.id+' '+titles[f.id]+'** · '+categoryNames[category(f)]+' · '+reasons[f.reason]+' '+f.count+'건',
      '  - '+action(f),'  - 위치 · '+positions(f),'  - 근거 · '+basis(f,r.profile))
    lines.push('')
  }
  lines.push('수신자에게 필요한 문단만 검토 후 전달하세요. 원본 파일은 포함하지 않았습니다.','')
  return lines.join('\n')
}
