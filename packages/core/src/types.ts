export type Doc = Record<string, any>
export const PROFILES = ['base', 'skt-example', 'skai-2026', 'cisa-2026'] as const
export type Profile = (typeof PROFILES)[number]
export type Format = 'SPDX-2.3' | 'CycloneDX-1.5' | 'CycloneDX-1.6' | 'CycloneDX-1.7'
export const RULES = [
  'CMP-01','CMP-02','CMP-03','CMP-04','CMP-05','CMP-06','CMP-07',
  'DOC-01','DOC-02','DOC-03','DOC-04','DOC-05','DOC-06',
  'EVD-01','EVD-02','REL-01','REL-02','SHR-01','SHR-02','SHR-03',
] as const
export type RuleId = (typeof RULES)[number]
export function appliedRules(profile: Profile): RuleId[] {
  const cisa = profile === 'cisa-2026'
  return RULES.filter(id => {
    switch (id) {
      case 'CMP-02': case 'CMP-04': return !cisa
      case 'CMP-06': case 'CMP-07': case 'DOC-03': case 'DOC-04':
      case 'DOC-05': case 'DOC-06': case 'REL-02': return cisa
      case 'EVD-02': return profile === 'skai-2026'
      default: return true
    }
  })
}
export type State = 'missing'|'invalid'|'unknown'|'manual'|'flagged'
export type Level = 'warn'|'block'
export type Reason = 'not_provided'|'no_assertion'|'explicit_none'|'branch_ref'|'field_uncertain'|'malformed'|'purl_exception'|'id_collision'|'unresolved_local_ref'|'release_evidence'|'eol_evidence'|'embedded_credential'|'private_host'|'home_path'|'email'|'external_version_range'
  |'producer_unconfirmed'|'identifier_review'|'author_review'|'context_evidence'
  |'revision_evidence'|'signature_evidence'|'signature_unverified'|'dependency_evidence'
export type Owner = 'release'|'build'|'supplier'|'security'|'legal'
export type Flag = { id: RuleId; state: State; level: Level; reason: Reason; owner: Owner; location: string }
export type Observation = Pick<Flag, 'state' | 'reason' | 'location'>
export type Finding = Omit<Flag,'location'> & {count:number;locations:string[]}
export type ReportHeader = {
  schemaVersion:'1'; engineVersion:string; policyVersion:string; format:Format
  componentCount:number; productCount:number; excludedLockfileCount?:number
}
export type Report = ReportHeader & {
  profile:Profile; applied:RuleId[]; findings:Finding[]; exitCode:0|1
}
export type Comparison = ReportHeader & { reports: Report[]; exitCode: 0|1 }
export class InputError extends Error {
  code: string
  constructor(code: string) {
    super(code)
    this.code = code
    this.name = 'InputError'
  }
}
