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
const POLICY_KEYS = new Set(['originator','manufacturer','manufacture','author','cpe','signature','lifecycles','swid'])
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
// In docker://name:tag@sha256:digest, the @ belongs to an image reference.
const USERINFO = /(?<![a-z])[a-z][a-z0-9+.-]{0,31}:\/\/([^\s<>"/?#\\]*)@(?!sha(?:256|384|512):[0-9a-f]{32})/gi
// Tools also accept a Windows domain, or a raw / ? # in a password, although the
// URL standard ends the authority there. A short number after the colon is a port
// and a single letter before it a drive, as in file://C:/. Require a host after
// the @, because host:path@ref is also in use.
const DOMAIN_LOGIN = /(?<=[a-z0-9+.-]):\/\/[^\s:/@?#"'<>\\]{0,64}\\[^\s:/@?#"'<>\\]{0,256}:([^\s"'<>@]{1,256})@(?=[a-z0-9[])/gi
const HOST = /(?:[a-z0-9-]{1,63}\.){1,32}[a-z]{2,63}(?![a-z0-9-])|\d{1,3}(?:\.\d{1,3}){3}(?![\d.])|[a-z0-9.-]{1,253}(?::\d|\/)|\[/
const LOOSE_LOGIN = new RegExp(
  /(?<=[a-z0-9+.-]):\/\/(?!\[)[^\s:/@?#"'<>\\]{0,256}:(?!(?<=:\/\/[a-z]:)\/|\d{1,5}(?!\w))/.source +
  /([^\s"'<>@]{1,256})(?<!\.git)@(?!sha(?:256|384|512):)/.source + '(?=' + HOST.source + ')', 'gi')
const ORACLE_LOGIN = /jdbc:oracle:(?:thin|oci8?):[^\s/@"'<>]{1,128}\/([^\s@"'<>]{1,128})@/gi
// Databases, brokers, directories and mail servers have no host:path@ref form. There
// the password can also hold an @, and any host name will do. Stop at the next ://
// to keep a long row of addresses cheap.
const SERVICE_LOGIN = new RegExp(
  /(?<![a-z])(?:postgres(?:ql)?|mysql|mariadb|sqlserver|mssql|mongodb(?:\+srv)?|rediss?|amqps?|mqtts?|ldaps?|smtps?)/.source +
  /:\/\/(?!\[)[^\s:/@?#"'<>\\]{0,256}:(?!\d{1,5}(?!\w))((?:(?!:\/\/)[^\s"'<>]){1,256})@(?=[a-z0-9[])/.source, 'gi')
// Query strings and connection strings can name a secret. Short values of a token
// parameter are often public badge identifiers, so require a long one with a digit.
const PASSWORD_PARAM = /[?&;](?:[a-z0-9]{1,32}[_.-]){0,4}(?:password|passwd|pwd)=([^\s&;"'<>#]{1,512})/gi
const TOKEN_PARAM = /[?&;](?:[a-z0-9]{1,32}[_.-]){0,4}(?:token|sig|signature|api[_-]?key|secret)=([\w%.~+/=-]{16,512})/gi
// Names also run together, as in clientSecret, and connection strings put spaces
// around their signs, name the password first or separate their pairs with spaces or
// commas, as in "host=db user=app password=…". Look back only from a name that an =
// follows: this scan reads the text up to three times.
const setting = (name: string, value: RegExp) => new RegExp('(' + name + ')(?=[ \\t]{0,4}=)' +
  /(?<=(?:^|["'?&#,]|=[ \t]{0,4}[^\s,;=]{0,256}[ \t,])[ \t]{0,8}[\w.-]{1,72}|;[\w\s.:-]{1,72})/.source +
  /(?:=(?!=)|[ \t]{1,4}=[ \t]{1,4})(?:\\?["'])?/.source + '(' + value.source + ')', 'gi')
// A comma or an & can be part of the password, but not before the next name.
const PASSWORD_SETTING = setting('password|passwd|pwd', /(?:[^\s;"'<>,&]|[,&](?![\w .-]{1,40}=|\w{2,8};)){1,512}/)
// PublicKeyToken is a public part of a .NET assembly name.
const TOKEN_SETTING = setting('(?<!publickey)token|api[_-]?key|secret', /[\w%.~+/=-]{16,512}/)
// Access tokens with a fixed prefix and private key headers need no URL around them.
// Package names can start like some of the prefixes, so look at the next characters too.
const SECRET = new RegExp('(?<![A-Za-z0-9])(?:' + [
  /gh[pousr]_(?:[A-Za-z0-9]{36}|(?:\w{1,32}_)?eyJ[\w-]{10})|github_pat_\w{22}/,
  /glpat-[\w-]{20}|gl(?:oas|dt|rt|rtr|cbt|jsrt|ptt|ft|imt|agent|wt|soat|ffct|hcat)-(?=[\w-]{0,19}[0-9A-Z])[\w-]{20}/,
  /npm_[A-Za-z0-9]{36}(?![A-Za-z0-9])|pypi-(?:AgEIcHlwaS5vcmc|AgENdGVzdC5weXBpLm9yZw)[\w-]{16}|dckr_[po]at_[\w-]{20}/,
  /(?:xox[abeprs]|xwfp|(?<=xoxe\.)xapp)-[\w-]{10}|xapp-\d-[A-Z0-9]{6,32}-\d{6}|(?:AKIA|ASIA)[0-9A-Z]{16}(?![0-9A-Z])/,
].map(kind => kind.source).join('|') + ')|' + [
  /-----BEGIN (?:[A-Z0-9]{1,16} ){0,4}PRIVATE KEY(?: BLOCK)?-----/,
  /---- BEGIN SSH2 (?:ENCRYPTED )?PRIVATE KEY ----|PuTTY-User-Key-File-\d/,
].map(kind => kind.source).join('|'))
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

// A template or a masked value shows where a secret goes, but does not hold one.
// The %EA% in %EA%B0%80 is not a variable: two hex digits after it make an escape.
const BLANK = String.raw`%[a-z_]\w*%(?![0-9a-f]{2})|x{3,}$|\.{3}|your[_-]`
const PLACEHOLDER = new RegExp(String.raw`^(?:[<{*]|\$[{(]|${BLANK})`, 'i')
// Scripts and code name a variable, a parameter or a place where a setting has its value.
const END = String.raw`[),.\]}\\]{0,4}$`
const REFERENCE = new RegExp([
  String.raw`\$[{(]`, // ${DB}, ci-$(date)
  String.raw`^(?:${BLANK}|\*(?:\*|$)|\{(?:\{|.*\}|[\w.]*[[(]?$)|%\()`, // %DB%, ****, {password}, %(password)s
  String.raw`^[$:@]?[a-z_./-]{0,64}(?:pass|pwd|secret)[a-z_./-]{0,64}${END}`, // :password, your_password, form.password, /run/secrets/db
  String.raw`^(?:\$[\w:]+|[a-z_][\w.]*[[(]|null|none|true|false|%?\w|\W)?${END}`, // $DB, $env:DB, getenv("DB"), settings["db"], %s, ?
  String.raw`^[a-z][a-z0-9+.-]*:\/\/|^\d+[.:]\d[\w.:+~=-]*$`, // env://DB, the version in passwd=1:4.13 and base-passwd=3.6.3
].join('|'), 'i')
const placeholder = (value: string) => PLACEHOLDER.test(decoded(value))
const reference = (name: string, value: string) => REFERENCE.test(decoded(value)) ||
  (name === 'PWD' && /^(?:[/~]|[a-z]:[\\/])/i.test(value)) // The working directory of a shell.

// Every login form has a colon and an @, so most strings skip these patterns.
const mayHoldLogin = (text: string) => text.includes('@') && text.includes(':')
function credential(text: string): boolean {
  if (mayHoldLogin(text)) {
    for (const match of text.matchAll(USERINFO)) {
      // The user name may be empty. Only the first colon separates the password.
      if (/:./.test(match[1]) || TOKEN.test(match[1])) return true
    }
    for (const pattern of [DOMAIN_LOGIN, LOOSE_LOGIN, ORACLE_LOGIN, SERVICE_LOGIN]) {
      for (const match of text.matchAll(pattern)) if (!placeholder(match[1])) return true
    }
  }
  if (text.includes('=')) {
    for (const match of text.matchAll(PASSWORD_PARAM)) if (!placeholder(match[1])) return true
    for (const [, name, value] of text.matchAll(PASSWORD_SETTING)) if (!reference(name, value)) return true
    for (const match of text.matchAll(TOKEN_PARAM)) if (/\d/.test(match[1]) && !placeholder(match[1])) return true
    for (const [, name, value] of text.matchAll(TOKEN_SETTING)) if (/\d/.test(value) && !reference(name, value)) return true
  }
  return false
}

// Exclude login information from email detection. A password must never be
// reported as someone's email.
function outsideLogins(text: string): string {
  if (!mayHoldLogin(text)) return text
  return [USERINFO, DOMAIN_LOGIN, LOOSE_LOGIN, ORACLE_LOGIN, SERVICE_LOGIN].reduce((rest, pattern) => rest.replace(pattern, ' '), text)
}

function hasEmail(text: string): boolean {
  const raw = outsideLogins(text)
  if (EMAIL.test(raw)) return true
  // Decoding can join a mailbox to the URL before it, so read both forms.
  const plain = decoded(raw)
  return plain !== raw && EMAIL.test(outsideLogins(plain))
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
    const original = value
    if (value.startsWith('pkg:')) value = value.replace(PURL_VERSION, '$1')
    const plain = decoded(value)
    // A URL inside the query of another encoded URL is encoded twice.
    const forms = [...new Set([value, plain, decoded(plain)])]
    if ([original, ...forms].some(text => SECRET.test(text)) || forms.some(text => credential(text))) {
      add(location, 'SHR-01', 'embedded_credential')
    }
    if (plain.includes('@') && hasEmail(value)) add(location, 'SHR-03', 'email')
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
