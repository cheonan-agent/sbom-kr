// CISA 2026 (v2.1) data-field review. An observation contains only a fixed
// reason and a structural path. No lookup, signature verification or inference
// of the identity of a producer from the delivery organization is performed.
import { object, type Entry, type Inventory } from './adapters.ts'
import { field, identifier, invalid, known, missing, supplier, unclear } from './fields.ts'
import type { Doc, Format, Observation, Reason } from './types.ts'

type Result = Observation | undefined
const manual = (location: string, reason: Reason): Observation => ({state:'manual', location, reason})

// Strip the optional contact only for name checks. Privacy scans the original.
function partyName(value: string) {
  const name = value.trim().replace(/^(?:Organization|Person):\s*/i, '')
  const at = name.lastIndexOf('(')
  if (at >= 0 && name.endsWith(')') && name.includes('@', at)) return name.slice(0, at).trim()
  return name
}

// A CycloneDX organization or person is an object with a name.
function party(value: unknown, location: string): Result {
  return object(value) ? known(value.name, location + '/name') :
    value === undefined ? missing(location) : invalid(location)
}

// Pass metadata.manufacture for the product only.
export function producer(entry: Entry, format: Format, manufacture?: unknown): Result {
  const {data, path} = entry
  const spdx = format === 'SPDX-2.3'
  let issue: Result
  if (spdx) {
    const loc = path + '/originator'
    const origin = data.originator
    issue = typeof origin === 'string' ? known(partyName(origin), loc) : field(origin, loc)
    if (!issue && !/^(?:Organization|Person):/i.test(origin.trim())) issue = unclear(loc)
  } else if (format === 'CycloneDX-1.5') {
    // 1.5 has one string here, and the metadata can name the maker of the product.
    // 1.6 deprecated both in favor of manufacturer and authors, which 1.5 lacks.
    issue = known(data.author, path + '/author')
    if (issue && manufacture !== undefined) {
      const problem = party(manufacture, '/metadata/manufacture')
      if (!problem) return
      if (issue.state === 'missing') issue = problem
    }
  } else {
    issue = party(data.manufacturer, path + '/manufacturer')
    if (data.authors !== undefined) {
      if (!Array.isArray(data.authors) && issue) issue = invalid(path + '/authors')
      else if (issue) {
        for (const [i, person] of data.authors.entries()) {
          const at = path + '/authors/' + i
          const problem = party(person, at)
          if (!problem) return
          if (issue.state === 'missing') issue = problem
        }
      }
    }
  }
  if (!issue || issue.state !== 'missing') return issue
  const delivery = supplier(entry, spdx)
  if (!delivery) return manual(path + '/supplier', 'producer_unconfirmed')
  return delivery.state === 'unknown' ? delivery : issue
}

// Recognize the outer shape of CPE URI and formatted-string bindings. A
// backslash can escape a colon in a 2.3 field. This is not a dictionary match.
function cpe(value: unknown, path: string, type?: string): Result {
  const issue = field(value, path)
  if (issue) return issue
  const text = value as string
  if (text.length > 4096 || /\s/.test(text)) return invalid(path)
  if (type !== 'cpe23type' && text.startsWith('cpe:/')) {
    const parts = text.slice(5).split(':')
    return parts.length >= 3 && parts.length <= 7 && /^[aho]$/.test(parts[0]) &&
      parts[1] && parts[2] && !/^[*-]$/.test(parts[2]) ? undefined : invalid(path)
  }
  if (type === 'cpe22type' || !text.startsWith('cpe:2.3:')) return invalid(path)
  const parts = text.slice(8).replace(/\\./g, '_').split(':')
  if (parts.length !== 11 || !/^[aho]$/.test(parts[0]) || parts.some(p => !p || p.includes('\\')) ||
      /^[*-]$/.test(parts[2])) return invalid(path)
}

export function identification(entry: Entry, spdx: boolean): Result {
  const {data, path} = entry
  const purl = identifier(entry, spdx)
  if (!purl) return
  let fallback: Result
  if (spdx && Array.isArray(data.externalRefs)) {
    for (const [i, ref] of data.externalRefs.entries()) {
      if (!object(ref) || typeof ref.referenceType !== 'string') continue
      const type = ref.referenceType.toLowerCase()
      const at = path + '/externalRefs/' + i + '/referenceLocator'
      if (type === 'cpe22type' || type === 'cpe23type') {
        const issue = cpe(ref.referenceLocator, at, type)
        if (!issue) return
        fallback = issue
      } else if (['swh','gitoid','swid','uuid'].includes(type) && !field(ref.referenceLocator, at)) {
        fallback ??= manual(at, 'identifier_review')
      }
    }
  } else if (!spdx) {
    if (data.cpe !== undefined) {
      fallback = cpe(data.cpe, path + '/cpe')
      if (!fallback) return
    }
    if (object(data.swid) && !field(data.swid.tagId, path + '/swid')) {
      fallback ??= manual(path + '/swid', 'identifier_review')
    }
    for (const key of ['swhid', 'omniborId']) {
      if (Array.isArray(data[key]) && data[key].some((id: unknown) => !field(id, path))) {
        fallback ??= manual(path, 'identifier_review')
      }
    }
  }
  return purl.state === 'missing' ? fallback ?? purl : purl
}

// The author is the entity that operates the tool. A name that matches the tool or
// its vendor is ambiguous, because generators fill it in when nobody is named.
// SPDX has no vendor field, so list the creators that these two write by default.
const defaultCreators: Record<string, string> = { syft: 'anchore, inc', trivy: 'aquasecurity' }

// Do not take the existence of a tool entry itself as evidence of authorship.
export function author(doc: Doc, format: Format): Result {
  const spdx = format === 'SPDX-2.3'
  const loc = spdx ? '/creationInfo/creators' : '/metadata/authors'
  const tools = new Set<string>()
  function normalized(value: string) { return value.trim().toLowerCase().replace(/\s+/g, ' ') }
  function addTool(name: string) {
    tools.add(name)
    if (Object.hasOwn(defaultCreators, name)) tools.add(defaultCreators[name])
  }
  let issue = missing(loc)
  function candidate(value: unknown, at: string): boolean {
    const problem = known(value, at)
    if (problem) {
      if (issue.state === 'missing') issue = problem
      return false
    }
    const name = normalized(value as string)
    if (tools.has(name) || /^tool:/.test(name)) {
      issue = manual(at, 'author_review')
      return false
    }
    return true
  }
  if (spdx) {
    const creators: string[] = doc.creationInfo?.creators ?? []
    for (const creator of creators) {
      if (!creator.startsWith('Tool:')) continue
      const name = normalized(creator.slice(5))
      addTool(name)
      addTool(name.replace(/[- /@]v?\d+(?:\.\d+)+.*$/, ''))
    }
    for (const [i, creator] of creators.entries()) {
      if (/^(?:Person|Organization):/i.test(creator.trim()) && candidate(partyName(creator), loc + '/' + i)) return
    }
  } else {
    const meta = doc.metadata ?? {}
    const list = meta.tools
    for (const t of Array.isArray(list) ? list : [...(list?.components ?? []), ...(list?.services ?? [])]) {
      if (typeof t.name !== 'string') continue
      const name = normalized(t.name)
      addTool(name)
      for (const vendor of [t.vendor, t.author, t.publisher, t.group, t.manufacturer?.name, t.supplier?.name,
        t.provider?.name, ...(Array.isArray(t.authors) ? t.authors.map((a: unknown) => object(a) && a.name) : [])]) {
        if (typeof vendor === 'string' && vendor.trim()) tools.add(normalized(vendor))
      }
      if (typeof t.version === 'string') {
        for (const sep of [' ', '-', '@']) tools.add(name + sep + normalized(t.version))
      }
    }
    // New in 1.6. The manufacture of 1.5 is the maker of the product, not of the SBOM.
    if (meta.manufacturer !== undefined && format !== 'CycloneDX-1.5') {
      if (!object(meta.manufacturer)) issue = invalid('/metadata/manufacturer')
      else if (candidate(meta.manufacturer.name, '/metadata/manufacturer/name')) return
    }
    if (meta.authors !== undefined && !Array.isArray(meta.authors)) return invalid(loc)
    for (const [i, person] of (meta.authors ?? []).entries()) {
      if (object(person) && candidate(person.name, loc + '/' + i + '/name')) return
      if (!object(person) && issue.state === 'missing') issue = invalid(loc + '/' + i)
    }
  }
  return issue
}

const buildPhases = new Set(['pre-build','build','post-build'])
const otherPhases = new Set(['design','operations','discovery','decommission'])
export function context(doc: Doc, spdx: boolean): Result {
  if (spdx) return manual('/creationInfo', 'context_evidence')
  const loc = '/metadata/lifecycles'
  const stages = doc.metadata?.lifecycles
  if (stages === undefined || (Array.isArray(stages) && !stages.length)) return missing(loc)
  if (!Array.isArray(stages)) return invalid(loc)
  let review = false
  for (const stage of stages) {
    if (!object(stage)) continue
    if (stage.name === undefined && buildPhases.has(stage.phase)) return
    if (stage.name === undefined && otherPhases.has(stage.phase)) review = true
    if (stage.phase === undefined && !known(stage.name, loc)) review = true
  }
  return review ? manual(loc, 'context_evidence') : invalid(loc)
}

export function revision(doc: Doc, spdx: boolean): Result {
  if (spdx) return manual('', 'revision_evidence')
  if (doc.version === undefined) return missing('/version')
  if (!Number.isSafeInteger(doc.version) || doc.version < 1) return invalid('/version')
}

export function signature(doc: Doc, spdx: boolean): Observation {
  if (spdx || doc.signature === undefined) return manual(spdx ? '' : '/signature', 'signature_evidence')
  if (!object(doc.signature) || !Object.keys(doc.signature).length) return invalid('/signature')
  return manual('/signature', 'signature_unverified')
}

const dependencyTypes = new Set(['DEPENDS_ON','DEPENDENCY_OF','BUILD_DEPENDENCY_OF','DEV_DEPENDENCY_OF',
  'OPTIONAL_DEPENDENCY_OF','PROVIDED_DEPENDENCY_OF','RUNTIME_DEPENDENCY_OF','TEST_DEPENDENCY_OF'])
export function dependencyEvidence(doc: Doc, spdx: boolean, inventory: Inventory): Result {
  if (!inventory.components.length) return
  const ids = new Set<string>()
  for (const entry of [...inventory.products, ...inventory.components]) {
    const id = entry.data[spdx ? 'SPDXID' : 'bom-ref']
    if (typeof id === 'string' && id.trim() && !inventory.duplicateIds.has(id)) ids.add(id)
  }
  const edge = (a: string, b: string) => a !== b && ids.has(a) && ids.has(b)
  if (spdx) {
    for (const r of doc.relationships ?? []) {
      if (dependencyTypes.has(r.relationshipType) && edge(r.spdxElementId, r.relatedSpdxElement)) return
    }
  } else {
    for (const r of doc.dependencies ?? []) {
      if (r.dependsOn?.some((id: string) => edge(r.ref, id))) return
    }
  }
  return manual(spdx ? '/relationships' : '/dependencies', 'dependency_evidence')
}
