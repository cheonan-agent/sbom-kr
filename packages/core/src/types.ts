export type Doc = Record<string, any>
export const PROFILES = ['base', 'skt-example', 'skai-2026'] as const
export type Profile = (typeof PROFILES)[number]
export type Format = 'SPDX-2.3' | 'CycloneDX-1.6' | 'CycloneDX-1.7'
export const RULES = ['CMP-01','CMP-02','CMP-03','CMP-04','CMP-05','DOC-01','DOC-02','EVD-01','EVD-02','REL-01','SHR-01','SHR-02','SHR-03'] as const
export type RuleId = (typeof RULES)[number]
export type State = 'missing'|'invalid'|'unknown'|'manual'|'flagged'
export type Level = 'warn'|'block'
export type Reason = 'not_provided'|'no_assertion'|'explicit_none'|'branch_ref'|'field_uncertain'|'malformed'|'purl_exception'|'id_collision'|'unresolved_local_ref'|'release_evidence'|'eol_evidence'|'embedded_credential'|'private_host'|'home_path'|'email'|'external_version_range'
export type Owner = 'release'|'build'|'supplier'|'security'|'legal'
export type Flag = { id: RuleId; state: State; level: Level; reason: Reason; owner: Owner; location: string }
export type Finding = Omit<Flag,'location'> & {count:number;locations:string[]}
export type Report = {
  schemaVersion:'1'; engineVersion:string; policyVersion:string; profile:Profile; format:Format
  componentCount:number; productCount:number; excludedLockfileCount?:number
  applied:RuleId[]; findings:Finding[]; exitCode:0|1
}
export class InputError extends Error {
  code: string
  constructor(code: string) {
    super(code)
    this.code = code
    this.name = 'InputError'
  }
}
