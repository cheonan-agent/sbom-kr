import { InputError, type Doc, type Flag } from './types.ts'

// Report paths are data too. Never include arbitrary extension keys in a report.
const PUBLIC_KEYS = new Set([
  'packages', 'components', 'component', 'metadata', 'properties', 'value', 'name',
  'versionInfo', 'version', 'checksums', 'hashes', 'purl', 'supplier', 'licenses',
  'licenseDeclared', 'licenseConcluded', 'externalRefs', 'relationships', 'dependencies',
  'creationInfo', 'timestamp', 'created', 'tools', 'creators', 'documentDescribes',
  'SPDXID', 'bom-ref', 'ref', 'dependsOn', 'externalReferences', 'url', 'email',
  'authors', 'description', 'downloadLocation', 'referenceLocator', 'type', 'files',
  'services', 'copyrightText',
])

export function safeLocation(path: string): string {
  if (!path.startsWith('/')) return ''
  const safe: string[] = []
  for (const part of path.slice(1).split('/')) {
    if (!PUBLIC_KEYS.has(part) && !/^(?:0|[1-9][0-9]{0,5})$/.test(part)) break
    safe.push(part)
  }
  return safe.length ? '/' + safe.join('/') : ''
}

// Deliberately conservative heuristics, not a complete secret or mailbox parser.
const EMAIL = /(?:^|[^a-z0-9._+%-])[a-z0-9_%+-][a-z0-9._+%-]{0,63}@(?:[a-z0-9][a-z0-9-]{0,62}\.){1,32}[a-z]{2,63}(?![a-z0-9-]|\.[a-z0-9])/i
const HOME = /(?:^|[\s"'(=:;,]|file:\/\/)(?:[a-z]:[\\/]users[\\/]|\/(?:home|users)\/)[^\\/\s]+/i
const INTERNAL = /[a-z0-9]\.(?:internal|local)(?![a-z0-9_-]|\.[a-z0-9_-])/i
const PRIVATE_IP = /(?:^|[^a-z0-9_.-])((?:10|172\.(?:1[6-9]|2[0-9]|3[01])|192\.168)(?:\.\d{1,3}){2,3})(?![a-z0-9_-]|\.\d)/gi

function privateAddress(text: string): boolean {
  if (INTERNAL.test(text)) return true
  // Four-part release numbers are common, so do not interpret package version
  // markers as an address. Validate both the octet count and the numeric range.
  for (const match of text.matchAll(PRIVATE_IP)) {
    const parts = match[1].split('.')
    if (parts.length === 4 && parts.every(p => Number(p) <= 255)) return true
  }
  return false
}

function contactFlags(text: string): { credential: boolean; email: boolean } {
  // Exclude URL authority sections from email detection. A URL password must
  // never be reported as someone's email. URL parsing performs no network I/O.
  let start = 0
  let email = false
  let credential = false
  for (const match of text.matchAll(/\b[a-z][a-z0-9+.-]{0,31}:\/\/[^\s<>"/?#\\]+/gi)) {
    if (!match[0].includes('@')) continue
    email ||= EMAIL.test(text.slice(start, match.index))
    start = match.index + match[0].length
    if (!credential) {
      try {
        const url = new URL(match[0])
        credential = Boolean(url.username && url.password)
      } catch {
        // Malformed URLs can still contain a literal user/password pair.
        credential = /:\/\/[^:@]+:[^@]+@/.test(match[0])
      }
    }
  }
  return { credential, email: email || EMAIL.test(text.slice(start)) }
}

export function inspectPrivacy(doc: Doc): Flag[] {
  const flags: Flag[] = []
  function add(location: string, id: Flag['id'], reason: Flag['reason']): void {
    if (flags.length >= 50_000) throw new InputError('PRIVACY_LIMIT')
    flags.push({
      id, reason, location, owner: 'security', state: 'flagged',
      level: id === 'SHR-01' ? 'block' : 'warn',
    })
  }
  function check(value: string, location: string, key: string): void {
    // PURL versions and SCP-style Git remotes use @ for a non-email purpose.
    // Preserve qualifiers and fragments: these may contain repository URLs.
    if (value.startsWith('pkg:')) value = value.replace(/^pkg:[a-z][\w.+-]*\/[^\s?#:]+(?=[?#]|$)/i, '')
    if (value.includes('@') && !/^git@[\w.-]+:[^\s@]+$/i.test(value)) {
      const { credential, email } = contactFlags(value)
      if (credential) add(location, 'SHR-01', 'embedded_credential')
      if (email) add(location, 'SHR-03', 'email')
    }
    if ((value.includes('/') || value.includes('\\')) && HOME.test(value)) {
      add(location, 'SHR-02', 'home_path')
    } else if (value.includes('.') && !(['version', 'versionInfo'].includes(key) && /^\d+(\.\d+){3}$/.test(value)) &&
               privateAddress(value)) {
      add(location, 'SHR-02', 'private_host')
    }
  }

  // parseInput bounds the depth. After an unknown key, keep scanning the value
  // but freeze its pointer at the nearest safe parent (also for numeric keys).
  function visit(value: unknown, location: string, frozen: boolean, key: string): void {
    if (typeof value === 'string') {
      check(value, location, key)
    } else if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        visit(value[i], frozen ? location : location + '/' + i, frozen, '')
      }
    } else if (value !== null && typeof value === 'object') {
      for (const field of Object.keys(value)) {
        const truncate = frozen || !PUBLIC_KEYS.has(field)
        visit((value as Doc)[field], truncate ? location : location + '/' + field, truncate, field)
      }
    }
  }
  visit(doc, '', false, '')
  return flags
}
