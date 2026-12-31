import type {Comparison, Report, RuleId, Owner, Finding, Profile, Reason} from '../../core/src/types.ts'

export const profileNames:Record<Profile,string> = {
  base:'기본 점검', 'skt-example':'SKT 공급사 예시', 'skai-2026':'의료기기 입찰 예시', 'cisa-2026':'CISA 2026'
}
export const owners:Record<Owner,string> = {
  supplier:'공급사', release:'릴리스 담당자', build:'빌드 담당자', security:'보안 담당자', legal:'라이선스 담당자'
}
export const titles:Record<RuleId,string> = {
  'CMP-01':'부품 이름·버전', 'CMP-02':'패키지 식별자(PURL)', 'CMP-03':'라이선스 정보',
  'CMP-04':'부품별 공급자', 'CMP-05':'부품 해시', 'CMP-06':'부품 생산자', 'CMP-07':'부품 식별자',
  'DOC-01':'제품 이름·버전', 'DOC-02':'생성 일시·도구',
  'DOC-03':'SBOM 작성자', 'DOC-04':'생성 단계', 'DOC-05':'SBOM 개정 번호', 'DOC-06':'작성자 서명',
  'EVD-01':'배포본 대조', 'EVD-02':'지원 종료 근거', 'REL-01':'내부 참조 관계', 'REL-02':'의존 관계 기재',
  'SHR-01':'인증정보 후보', 'SHR-02':'내부 주소·개인 경로 후보', 'SHR-03':'이메일 후보'
}
const actions:Record<RuleId,string> = {
  'CMP-01':'빌드 기록과 잠금 파일에서 각 부품의 정확한 이름과 버전을 확인해 주세요.',
  'CMP-02':'패키지 생태계와 네임스페이스를 확인해 올바른 PURL을 기재해 주세요.',
  'CMP-03':'배포한 버전의 라이선스 원문과 식별자를 대조해 정보를 보완해 주세요.',
  'CMP-04':'개별 부품의 공급자를 확인해 주세요. 제품 공급자를 일괄 복사하지 마세요.',
  'CMP-05':'배포한 부품의 SHA-256·384·512 중 하나를 확보해 표기를 확인해 주세요.',
  'CMP-06':'제품이나 부품을 만든 조직 또는 개발자를 확인해 주세요. 유통사가 생산자와 같은지도 확인하세요.',
  'CMP-07':'제품이나 부품을 식별할 수 있는 PURL 또는 CPE를 확인하고, 다른 식별자가 있다면 함께 기재해 주세요.',
  'DOC-01':'제출 대상 제품의 명칭과 실제 출시 버전을 확인해 주세요.',
  'DOC-02':'생성 기록에서 생성 일시, 도구명과 도구 버전을 확인해 주세요.',
  'DOC-03':'SBOM을 작성한 사람이나 조직의 이름을 확인해 주세요.',
  'DOC-04':'빌드 전·중·후 중 어느 단계에서 수집했는지 생성 기록과 대조해 주세요.',
  'DOC-05':'SBOM 자체의 개정 번호와 변경 이력을 확인해 주세요. 제품 버전과 구분하세요.',
  'DOC-06':'SBOM 작성자의 서명과 별도 서명 파일의 제공 여부를 확인해 주세요.',
  'EVD-01':'실제 납품 빌드의 직접·전이 의존성과 목록을 대조하고 빌드 ID와 검증 결과를 준비해 주세요.',
  'EVD-02':'각 부품 버전의 지원 종료 여부와 근거가 되는 공급사 자료를 준비해 주세요.',
  'REL-01':'문서 안의 고유 ID와 의존 관계 양쪽의 참조를 대조해 주세요.',
  'REL-02':'직접·전이 의존 관계를 빌드 기록과 대조하고, 관계가 없다면 그 근거를 남겨 주세요.',
  'SHR-01':'외부 공유를 멈추고 비밀번호·토큰·개인키가 실제 값인지 확인하세요. 실제 비밀이라면 사내 대응 절차에 따라 교체 여부를 결정하세요.',
  'SHR-02':'내부 정보가 외부에 필요한지 확인하고 불필요한 경우 생성 단계에서 제외해 주세요.',
  'SHR-03':'연락처 공개 범위와 저작권 고지 의무를 함께 확인하세요. 저작권 문구는 일괄 삭제하지 마세요.'
}
export const reasons:Record<Reason,string> = {
  producer_unconfirmed:'생산자 확인 필요',identifier_review:'다른 식별자 확인',author_review:'작성자 확인 필요',
  context_evidence:'생성 단계 근거 필요',revision_evidence:'개정 이력 필요',
  signature_evidence:'서명 근거 필요',signature_unverified:'서명 미검증',dependency_evidence:'의존 관계 확인 필요',
  external_version_range:'외부 부품의 버전 범위',
  not_provided:'미기재', no_assertion:'판단 유보',explicit_none:'없음으로 명시',branch_ref:'브랜치 값 확인',field_uncertain:'추가 확인',
  malformed:'형식 오류',purl_exception:'예외 여부 확인',id_collision:'ID 중복',unresolved_local_ref:'참조 대상 없음',release_evidence:'빌드 근거 필요',
  eol_evidence:'지원 자료 필요',embedded_credential:'인증정보 포함',private_host:'내부 주소',home_path:'사용자 홈 경로',email:'공개 범위 검토'
}
export const categoryNames={block:'필수 보완',privacy:'공개 전 검토',quality:'기재 검토',manual:'별도 확인'}
export type Category = keyof typeof categoryNames
export function category(f:Finding):Category {
  if(f.level==='block') return 'block'
  if(f.id.startsWith('SHR')) return 'privacy'
  if(f.state==='manual') return 'manual'
  return 'quality'
}
export function action(f:Finding,profile?:Profile):string {
  if(f.reason==='producer_unconfirmed') return '기재된 공급자가 실제 생산자인지 확인하고, 개발 주체가 다르면 그 이름을 별도로 기록해 주세요.'
  if(f.reason==='identifier_review') return '기재된 식별자로 해당 제품이나 부품을 구별할 수 있는지 확인해 주세요.'
  if(f.reason==='author_review') return '생성 도구나 도구 제조사의 이름이 작성자로 기록됐는지 확인하고, SBOM을 작성한 조직이나 사람을 기재해 주세요.'
  if(f.reason==='signature_unverified') return '서명 항목을 발견했습니다. 별도 검증 도구로 서명의 유효성과 작성자 신원을 확인해 주세요.'
  if(profile==='cisa-2026' && f.id==='CMP-03') return '제품과 부품의 라이선스 식별자 또는 조건을 원문과 대조해 주세요.'
  if(profile==='cisa-2026' && f.id==='CMP-05') return '실행 가능한 제품·부품의 해시 값과 알고리즘을 확인하세요. 산출물에 접근할 수 없다면 미확인 사유를 적어 주세요.'
  if(f.reason==='external_version_range') return '실행 환경에서 제공하는 부품의 실제 버전이 지정된 범위에 드는지 확인해 주세요.'
  if(f.reason==='purl_exception') return '자체 개발 부품 등 PURL 예외인지 확인하고 해당 근거를 남겨 주세요.'
  if(f.reason==='branch_ref') return f.id==='CMP-01'
    ?'브랜치명이 버전으로 기록되어 있습니다. 실제 사용한 부품의 버전이나 커밋을 확인해 주세요.'
    :'브랜치명이 기록되어 있습니다. 납품한 릴리스 태그 또는 빌드 번호를 확인해 주세요.'
  if(f.id==='CMP-01'&&f.reason==='field_uncertain') return '버전이 범위, 변수 또는 ‘알 수 없음’ 같은 표시로 기록되어 있습니다. 실제 포함된 버전을 확인하고, 확인할 수 없다면 그 사유를 남겨 주세요.'
  if(f.id==='DOC-01'&&f.reason==='field_uncertain') return '제품 버전이 범위나 ‘알 수 없음’ 같은 표시로 기록되어 있습니다. 납품한 릴리스의 정확한 버전을 확인해 주세요.'
  // An empty list may be correct, but it is also what a failed collection looks like.
  if(f.id==='EVD-01'&&f.state==='missing') return '부품이 하나도 집계되지 않았습니다. 수집 범위와 생성 설정을 확인하고, 의존성이 실제로 없다면 그 근거를 남겨 주세요.'
  return actions[f.id]
}
export function basis(f:Finding,p:Profile):string {
  if (f.id.startsWith('SHR')) return 'sbom-kr 공개 전 점검 정책 · 실제 공개 필요성은 별도 검토'
  if (f.id==='REL-01') return 'sbom-kr 문서 내부 참조 일관성 점검'
  if (p==='cisa-2026') return 'CISA 2026 SBOM 최소 요소 v2.1(2026-07-29) 8~13·19쪽 참고 · 비공식 점검'
  if (p==='skai-2026' && ['CMP-01','CMP-03','CMP-04','EVD-01','EVD-02'].includes(f.id)) return '스카이엑스 제안요청서(2026.10.30) 13~14쪽 참고'
  if (p==='skt-example') return 'SK텔레콤 공급사 제출 가이드 1~5절 및 BomLens 공개 기준 참고'
  return 'sbom-kr 기본 권고 · 제출처의 요구사항을 별도로 확인하세요.'
}
export function positions(f:Finding):string {
  return f.locations.map(s=>s||'문서 전체').join(', ')+(f.locations.length<f.count?' (대표 위치)':'')
}
export const disclaimer='비공식 참고용 · 선택 항목만 검사하며 납품 승인, 취약점 유무, 배포본 일치를 보증하지 않습니다.'
export const cisaScope='CISA 2026은 제품 후보가 하나일 때 라이선스·해시·생산자·식별자 검사에 제품도 포함합니다.'
function lockfileNote(count:number):string {
  return '파일 항목 '+count+'개(잠금 파일 등)를 부품 집계에서 제외했습니다. 참조 관계와 공개 전 검토에는 포함했습니다.'
}
export function summary(r:Report):string {
  const rows=['sbom-kr '+r.engineVersion+'  /  '+profileNames[r.profile]+'  /  '+r.format,
    '제품 후보 '+r.productCount+'개 · 부품 '+r.componentCount+'개 · 적용 규칙 '+r.applied.length+'개',
    r.exitCode?'보완 필요 (종료 1)':'차단 항목 없음 (종료 0)']
  if(r.excludedLockfileCount) rows.push(lockfileNote(r.excludedLockfileCount))
  if(r.profile==='cisa-2026') rows.push(cisaScope)
  for(const f of r.findings){
    rows.push('','['+categoryNames[category(f)]+'] '+f.id+' '+titles[f.id]+' · '+reasons[f.reason]+' '+f.count+'건',
      '  '+positions(f),'  '+owners[f.owner]+' — '+action(f,r.profile))
  }
  if(!r.componentCount) rows.push('부품이 없습니다. 수집 범위와 내보내기 설정을 확인하세요.')
  return [...rows,'',disclaimer,''].join('\n')
}
export function requestMarkdown(r:Report,only?:Owner):string {
  const lines=['# SBOM 보완 요청 초안','',profileNames[r.profile]+' · '+r.format+' · 기준 버전 '+r.policyVersion,'',disclaimer,'']
  if(r.excludedLockfileCount) lines.push(lockfileNote(r.excludedLockfileCount),'')
  if(r.profile==='cisa-2026') lines.push(cisaScope,'')
  if(!r.componentCount) lines.push('부품이 집계되지 않았습니다. 수집 범위를 확인해 주세요.','')
  for(const who of Object.keys(owners) as Owner[]){
    if(only&&who!==only) continue
    const items=r.findings.filter(f=>f.owner===who)
    if(!items.length) continue
    lines.push('## '+owners[who]+' 확인 사항','')
    for(const f of items) lines.push('- **'+f.id+' '+titles[f.id]+'** · '+categoryNames[category(f)]+' · '+reasons[f.reason]+' '+f.count+'건',
      '  - '+action(f,r.profile),'  - 위치 · '+positions(f),'  - 근거 · '+basis(f,r.profile))
    lines.push('')
  }
  lines.push('수신자에게 필요한 문단만 검토 후 전달하세요. 원본 파일은 포함하지 않았습니다.','')
  return lines.join('\n')
}

type Cell = {status:'na'|'clear'|'warn'; count:number} | {status:'block'; count:number; blocks:number}

// Cells follow report order. Different reasons can share a rule, with a mix
// of warnings and blockers. Count every occurrence, including hidden locations.
export function comparisonRows(c:Comparison): {id:RuleId; cells:Cell[]}[] {
  const ids=[...new Set(c.reports.flatMap(r=>r.applied))].sort()
  return ids.map(id=>({
    id,
    cells:c.reports.map((r):Cell=>{
      if(!r.applied.includes(id)) return {status:'na',count:0}
      const findings=r.findings.filter(f=>f.id===id)
      if(!findings.length) return {status:'clear',count:0}
      const count=findings.reduce((total,f)=>total+f.count,0)
      const blocks=findings.reduce((total,f)=>total+(f.level==='block'?f.count:0),0)
      return blocks ? {status:'block',count,blocks} : {status:'warn',count}
    }),
  }))
}

const statusNames = {na:'미적용',clear:'지적 없음',warn:'검토',block:'차단'}
export function cellText(cell:Cell,blockLabel='차단') {
  if(cell.status==='block'){
    const warnings=cell.count-cell.blocks
    return blockLabel+' '+cell.blocks+'건'+(warnings?' / 검토 '+warnings+'건':'')
  }
  return statusNames[cell.status]+(cell.count?' '+cell.count+'건':'')
}

function comparisonTable(c:Comparison) {
  const rows=comparisonRows(c)
  return [
    ['검사 기준',...c.reports.map(r=>profileNames[r.profile])],
    ['종료 코드',...c.reports.map(r=>String(r.exitCode))],
    ['차단 규칙 수',...c.reports.map((_,i)=>rows.filter(row=>row.cells[i].status==='block').length+'개')],
    ...rows.map(row=>[row.id+' '+titles[row.id],...row.cells.map(cell=>cellText(cell))]),
  ]
}

function comparisonIntro(c:Comparison) {
  const lines=[
    'sbom-kr '+c.engineVersion+' · 기준 버전 '+c.policyVersion+' · '+c.format,
    '제품 후보 '+c.productCount+'개 · 부품 '+c.componentCount+'개 · '+c.reports.length+'개 기준 비교',
    c.exitCode?'한 기준 이상에서 차단 항목 발견 (종료 1)':'모든 기준에서 차단 항목 없음 (종료 0)',
  ]
  if(c.excludedLockfileCount) lines.push(lockfileNote(c.excludedLockfileCount))
  if(!c.componentCount) lines.push('부품이 없습니다. 수집 범위와 내보내기 설정을 확인하세요.')
  return lines
}

const legend=[
  '각 칸은 규칙별 차단과 검토 건수를 나누어 표시합니다. 검토에는 수동 확인이 포함됩니다.',
  '미적용은 해당 기준에서 검사하지 않은 규칙입니다. 지적 없음은 적용했으나 지적이 없었다는 뜻입니다.',
  cisaScope,
]

export function comparisonMarkdown(c:Comparison):string {
  const [header,...body]=comparisonTable(c)
  const row=(cells:string[])=>'| '+cells.join(' | ')+' |'
  return ['# SBOM 기준별 비교','',...comparisonIntro(c).map(line=>'- '+line),'',
    row(header),row(header.map(()=>'---')),...body.map(row),'',...legend,'',disclaimer,''].join('\n')
}

export function comparisonSummary(c:Comparison):string {
  const table=comparisonTable(c)
  // The table contains fixed Korean labels, ASCII and counts only.
  const width=(s:string)=>s.replace(/[가-힣]/g,'  ').length
  const widths=table[0].map((_,i)=>Math.max(...table.map(row=>width(row[i]))))
  const format=(row:string[])=>row.map((s,i)=>s+' '.repeat(widths[i]-width(s))).join('  ').trimEnd()
  return ['SBOM 기준별 비교',...comparisonIntro(c),'',format(table[0]),widths.map(n=>'-'.repeat(n)).join('  '),
    ...table.slice(1).map(format),'',...legend,'',disclaimer,''].join('\n')
}
