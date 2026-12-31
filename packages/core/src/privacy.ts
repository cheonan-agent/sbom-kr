import { InputError, type Doc, type Flag } from './types.ts'

// Report paths are data too. Never include arbitrary extension keys in a report.
const PUBLIC_KEYS = new Set([
  'packages', 'components', 'component', 'metadata', 'properties', 'value', 'name',
  'versionInfo', 'version', 'versionRange', 'isExternal', 'checksums', 'hashes', 'purl', 'supplier', 'licenses',
  'licenseDeclared', 'licenseConcluded', 'externalRefs', 'relationships', 'dependencies',
  'creationInfo', 'timestamp', 'created', 'tools', 'creators', 'documentDescribes',
  'SPDXID', 'bom-ref', 'ref', 'dependsOn', 'externalReferences', 'url', 'email',
  'authors', 'description', 'downloadLocation', 'referenceLocator', 'type', 'files',
  'services', 'copyrightText',
])

// Fixed rule locations only. Do not expand the vocabulary of the raw input scan.
const POLICY_KEYS = new Set(['originator','manufacturer','cpe','signature','lifecycles','swid'])
export function safeLocation(path: string): string {
  if (!path.startsWith('/')) return ''
  const safe: string[] = []
  for (const part of path.slice(1).split('/')) {
    if (!PUBLIC_KEYS.has(part) && !POLICY_KEYS.has(part) && !/^(?:0|[1-9][0-9]{0,5})$/.test(part)) break
    safe.push(part)
  }
  return safe.length ? '/' + safe.join('/') : ''
}

// Deliberately conservative heuristics, not a complete secret or mailbox parser.
// An SCP-style Git remote such as git@host:path is not a mailbox.
const EMAIL = /(?:^|[^a-z0-9._+%-])(?!git@[\w.-]+:[^\s@])[a-z0-9_%+-][a-z0-9._+%-]{0,63}@(?:[a-z0-9][a-z0-9-]{0,62}\.){1,32}[a-z]{2,63}(?![a-z0-9-]|\.[a-z0-9])/i
// Drive paths can have doubled separators or a mount prefix, as in /mnt/c/Users.
const HOME = /(?:^|[\s"'(=:;,@]|file:\/\/)(?:[a-z]:[\\/]+users[\\/]+|(?:(?:\/(?:mnt|cygdrive))?\/[a-z])?\/(?:home|users)\/)[^\\/\s]+/i
const INTERNAL = /[a-z0-9]\.(?:internal|local)(?![a-z0-9_-]|\.[a-z0-9_-])/i
const PRIVATE_IP = /(?:^|[^a-z0-9_.-])((?:10|172\.(?:1[6-9]|2[0-9]|3[01])|192\.168)(?:\.\d{1,3}){2,3})(?![a-z0-9_-]|\.\d)/gi
// As in the URL standard, the last @ of an authority ends the user information.
const USERINFO = /(?<![a-z])[a-z][a-z0-9+.-]{0,31}:\/\/([^\s<>"/?#\\]*)@/gi
// Some services accept an access token as the user name, without a password.
const TOKEN = /(?:^|[_-])(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{20}/i
// A version with a slash or backslash, also encoded, is a URL or a path to check.
const PURL_VERSION = /^(pkg:[a-z][\w.+-]*\/[^\s?#:]+)@(?![^\s?#:@/]*%(?:2f|5c))[^\s?#:@/]+(?=[?#]|$)/i

// Purl qualifiers and query strings hold percent-encoded URLs. An unencoded &
// ends one value: replace it before an encoded & can be mistaken for it.
function decoded(text: string): string {
  if (!/%[0-7][0-9a-f]/i.test(text)) return text
  // Decoding runs of ASCII escapes cannot fail and avoids a call per character.
  return text.replace(/&/g, ' ').replace(/(?:%[0-7][0-9a-f]){1,64}/gi, decodeURIComponent)
}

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

function contactFlags(text: string, nested = false): { credential: boolean; email: boolean } {
  // Exclude URL user information from email detection. A URL password must
  // never be reported as someone's email.
  let start = 0
  let email = false
  let credential = false
  function outside(end?: number): void {
    const part = text.slice(start, end)
    // Decoding can join a mailbox to the URL before it, so read both forms.
    email ||= EMAIL.test(part)
    const plain = nested ? part : decoded(part)
    if (plain === part) return
    const inner = contactFlags(plain, true)
    email ||= inner.email
    credential ||= inner.credential
  }
  for (const match of text.matchAll(USERINFO)) {
    outside(match.index)
    start = match.index + match[0].length
    // The user name may be empty. Only the first colon separates the password.
    credential ||= /:./.test(match[1]) || TOKEN.test(match[1])
  }
  outside()
  return { credential, email }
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
    // A purl version also follows an @ and can look like a mail domain or an
    // address. Keep the rest: a Go namespace is a host, qualifiers hold URLs.
    if (value.startsWith('pkg:')) value = value.replace(PURL_VERSION, '$1')
    const plain = decoded(value)
    if (plain.includes('@')) {
      const { credential, email } = contactFlags(value)
      if (credential) add(location, 'SHR-01', 'embedded_credential')
      if (email) add(location, 'SHR-03', 'email')
    }
    if ((plain.includes('/') || plain.includes('\\')) && HOME.test(plain)) {
      add(location, 'SHR-02', 'home_path')
    } else if (plain.includes('.') && !(['version', 'versionInfo'].includes(key) && /^\d+(\.\d+){3}$/.test(plain)) &&
               privateAddress(plain)) {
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
