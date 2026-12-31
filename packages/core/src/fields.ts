import { PackageURL } from 'packageurl-js'
import { object, type Entry } from './adapters.ts'
import type { Doc, Flag, Format } from './types.ts'

// An absent issue means the field is present. Never retain the observed value.
type Issue = Pick<Flag, 'state' | 'reason' | 'location'>
type Result = Issue | undefined

export const missing = (location: string): Issue => ({ state: 'missing', reason: 'not_provided', location })
export const invalid = (location: string): Issue => ({ state: 'invalid', reason: 'malformed', location })
export const unclear = (location: string, reason: Issue['reason'] = 'field_uncertain'): Issue =>
  ({ state: 'unknown', reason, location })

function empty(value: unknown): boolean {
  return value == null || (typeof value === 'string' && !value.trim()) ||
    (Array.isArray(value) && !value.length) || (object(value) && !Object.keys(value).length)
}

export function field(value: unknown, location: string): Result {
  if (empty(value)) return missing(location)
  if (typeof value !== 'string') return invalid(location)
  if (value.trim() === 'NOASSERTION') return unclear(location, 'no_assertion')
  if (value.trim() === 'NONE') return unclear(location, 'explicit_none')
}

// Generators and people also write a word, such as Syft's UNKNOWN, where SPDX has
// NOASSERTION. Stating the gap is correct, but the value still needs a review.
export function known(value: unknown, location: string): Result {
  const issue = field(value, location)
  if (issue) return issue
  if (/^(?:unknown|unspecified|withheld|redacted|n\/a)$/i.test((value as string).trim())) return unclear(location)
}

const rank = { invalid: 3, missing: 2, unknown: 1, manual: 0, flagged: 0 }

// Multiple required fields share one rule. Use the most actionable finding.
function worst(a: Result, b: Result): Result {
  return !a || (b && rank[b.state] > rank[a.state]) ? b : a
}

// For alternative sources (licenses, checksums, tools) a single concrete
// declaration suffices. Otherwise retain the strongest available explanation.
function alternative(items: unknown, location: string, inspect: (item: Doc) => Result): Result {
  if (empty(items)) return missing(location)
  if (!Array.isArray(items)) return invalid(location)
  let issue: Result
  for (const item of items) {
    const result = object(item) ? inspect(item) : invalid(location)
    if (!result) return
    issue = worst(issue, result)
  }
  return issue
}

// Basic VERS shape only. Resolving a range against the deployment environment
// and evaluating ecosystem-specific constraints require separate evidence.
function externalRange(value: unknown): boolean {
  if (typeof value !== 'string' || value.length > 4096 || !/^vers:[a-z][a-z0-9.+-]*\//.test(value)) return false
  const constraints = value.slice(value.indexOf('/') + 1).trim()
  return constraints === '*' || constraints.split('|').every(part =>
    /^(?:<=|>=|!=|<|>|=)?\s*[^\s<>=!|/*]+$/.test(part.trim()))
}

// An exact version identifies one delivery. These forms do not: ranges of package
// managers, wildcards and variables that were never resolved. A leading = does.
const BRANCH = /^(?:main$|master$|HEAD$|refs\/(?:heads|remotes)\/)/i
const RANGE = /^(?:[\^~!*]|vers:|[[(][^,]*,)|[<>]|\|\||,\s*[=~!^]|\.[*x+](?:[.-]|$)|\s-\s+v?\d|\$\{/i

export function identity({ data, path }: Entry, format: Format, product = false): Result {
  const attr = format === 'SPDX-2.3' ? 'versionInfo' : 'version'
  const version = data[attr]
  let versionIssue = field(version, path + '/' + attr)
  if (format === 'CycloneDX-1.7') {
    if (data.isExternal !== undefined && (typeof data.isExternal !== 'boolean' || (product && data.isExternal))) {
      return invalid(path + '/isExternal')
    }
    if (data.versionRange !== undefined) {
      const location = path + '/versionRange'
      versionIssue = data.isExternal === true && version === undefined && externalRange(data.versionRange)
        ? { state: 'manual', reason: 'external_version_range', location } : invalid(location)
    }
  }
  if (!versionIssue) {
    const text = version.trim()
    if (BRANCH.test(text)) versionIssue = unclear(path + '/' + attr, 'branch_ref')
    // A word without any digit, such as UNKNOWN or latest, names no version either.
    else if (!/\d/.test(text) || RANGE.test(text)) versionIssue = unclear(path + '/' + attr)
  }
  return worst(field(data.name, path + '/name'), versionIssue)
}

function timestamp(value: string, location: string): Result {
  const issue = field(value, location)
  if (issue) return issue
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value) ||
      Number.isNaN(Date.parse(value)) || Number(value.slice(11,13)) > 23) return invalid(location)
  // Date.parse alone normalizes February 30 into March.
  const day = value.slice(0, 10)
  if (new Date(day).toISOString().slice(0, 10) !== day) return invalid(location)
}

function tool(doc: Doc, spdx: boolean): Result {
  if (spdx) {
    const path = '/creationInfo/creators'
    const creators = doc.creationInfo?.creators
    if (empty(creators)) return missing(path)
    if (!Array.isArray(creators)) return invalid(path)
    let found = false
    for (const value of creators) {
      if (typeof value !== 'string' || !value.startsWith('Tool:')) continue
      const token = value.slice(5).trim()
      if (!token) continue
      found = true
      // A name containing dashes is not evidence of a version.
      if (token.slice(1).search(/[- /@]v?\d+(?:\.\d+)+(?:[-+.\s]|$)/i) !== -1) return
    }
    return found ? unclear(path) : missing(path)
  }
  const tools = doc.metadata?.tools
  const path = '/metadata/tools'
  if (!empty(tools) && !object(tools) && !Array.isArray(tools)) return invalid(path)
  const items = Array.isArray(tools) ? tools : [...(tools?.components ?? []), ...(tools?.services ?? [])]
  return alternative(items, path,
    item => worst(known(item.name, path), known(item.version, path)))
}

export function provenance(doc: Doc, spdx: boolean): Result {
  const time = spdx ? timestamp(doc.creationInfo?.created, '/creationInfo/created') :
    timestamp(doc.metadata?.timestamp, '/metadata/timestamp')
  return worst(time, tool(doc, spdx))
}

// packageurl-js enforces the Maven and Swift namespaces. These additional
// package families need a publishing organization or a distribution.
const namespaced = new Set(['bitbucket', 'composer', 'deb', 'github', 'gitlab', 'rpm'])

function inspectPurl(value: string, path: string): Result {
  const problem = field(value, path)
  if (problem) return problem
  if (value.length > 8192) return unclear(path)
  if (/\s/.test(value) || !/^pkg:[a-z][a-z0-9.+-]*\//i.test(value)) return invalid(path)
  try {
    const purl = PackageURL.fromString(value)
    if (!purl.name.trim() || (namespaced.has(purl.type) && !purl.namespace?.trim())) return invalid(path)
    if (purl.type === 'generic') return unclear(path)
  } catch {
    // A library error may contain the entire private package identifier.
    return invalid(path)
  }
}

export function identifier({ data, path }: Entry, spdx: boolean): Result {
  if (!spdx) return inspectPurl(data.purl, path + '/purl')
  const loc = path + '/externalRefs'
  if (empty(data.externalRefs)) return missing(loc)
  if (!Array.isArray(data.externalRefs)) return invalid(loc)
  let issue: Result
  for (const [index, ref] of data.externalRefs.entries()) {
    if (!object(ref)) return invalid(loc)
    if (typeof ref.referenceType !== 'string' || ref.referenceType.toLowerCase() !== 'purl') continue
    const result = inspectPurl(ref.referenceLocator, loc + '/' + index + '/referenceLocator')
    if (!result) return
    issue = worst(issue, result)
  }
  return issue ?? missing(loc)
}

export function license({ data, path }: Entry, spdx: boolean): Result {
  const loc = path + '/licenses'
  if (!spdx) {
    return alternative(data.licenses, loc, item => {
      if (!empty(item.expression)) return known(item.expression, loc)
      if (empty(item.license)) return missing(loc)
      if (!object(item.license)) return invalid(loc)
      return known(empty(item.license.id) ? item.license.name : item.license.id, loc)
    })
  }
  const declared = known(data.licenseDeclared, path + '/licenseDeclared')
  const concluded = known(data.licenseConcluded, path + '/licenseConcluded')
  if (!declared && !concluded && data.licenseDeclared.trim() !== data.licenseConcluded.trim()) {
    return unclear(path + '/licenseConcluded')
  }
  if (!declared || !concluded) return
  if (declared.state === 'invalid' || concluded.state === 'invalid') return worst(declared, concluded)
  return declared.state !== 'missing' || concluded.state === 'missing' ? declared : concluded
}

export function supplier({ data, path }: Entry, spdx: boolean): Result {
  const loc = path + '/supplier'
  const source = data.supplier
  if (empty(source)) return missing(loc)
  if (spdx) {
    if (typeof source !== 'string') return invalid(loc)
    return known(source.trim().replace(/^(?:Person|Organization):\s*/i, ''), loc)
  }
  return object(source) ? known(source.name, loc + '/name') : invalid(loc)
}

export function checksum({ data, path }: Entry, spdx: boolean): Result {
  const attr = spdx ? 'checksums' : 'hashes'
  const loc = path + '/' + attr
  return alternative(data[attr], loc, item => {
    const algorithm = spdx ? item.algorithm : item.alg
    const value = spdx ? item.checksumValue : item.content
    if (typeof algorithm !== 'string' || !algorithm.trim()) return invalid(loc)
    const bits = /^SHA-?(256|384|512)$/i.exec(algorithm)
    if (!bits) return unclear(loc)
    if (typeof value !== 'string' || value.length !== Number(bits[1]) / 4 ||
        !/^[a-f\d]+$/i.test(value)) return invalid(loc)
  })
}
