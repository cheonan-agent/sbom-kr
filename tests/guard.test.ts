import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_BYTES, parseInput } from '../packages/core/src/input.ts'
import { inspectPrivacy, safeLocation } from '../packages/core/src/privacy.ts'
import { InputError } from '../packages/core/src/types.ts'

const spdx = { spdxVersion: 'SPDX-2.3', packages: [] }
const cdx = { bomFormat: 'CycloneDX', specVersion: '1.6' }
const parse = (doc: unknown) => parseInput(JSON.stringify(doc))
const rejects = (input: string | Uint8Array, code: string) => {
  assert.throws(() => parseInput(input), (err: unknown) =>
    err instanceof InputError && err.code === code && !String(err).includes('PRIVATE_MARKER'))
}

test('plain UTF-8, BOM and legacy GitHub response yield the same SPDX input', () => {
  const bytes = new TextEncoder().encode('\ufeff' + JSON.stringify(spdx))
  const expected = { doc: spdx, format: 'SPDX-2.3' }
  assert.deepEqual(parseInput(bytes), expected)
  assert.deepEqual(parse({ sbom: spdx }), expected)
  assert.deepEqual(parse(spdx), expected)
  assert.equal(parse(cdx).format, 'CycloneDX-1.6')
})

test('rejects ambiguous envelopes, polling responses, unsupported versions and formats', () => {
  rejects(JSON.stringify({ ...cdx, sbom: spdx }), 'WRAPPER')
  rejects(JSON.stringify({ sbom: { sbom: spdx } }), 'WRAPPER')
  rejects(JSON.stringify({ sbom_url: 'https://PRIVATE_MARKER.invalid/' }), 'NOT_READY')
  rejects(JSON.stringify({ ...cdx, ...spdx }), 'FORMAT')
  rejects('{"foo":"PRIVATE_MARKER"}', 'FORMAT')
  rejects('{"spdxVersion":"SPDX-3.0"}', 'VERSION')
  rejects('{"bomFormat":"CycloneDX","specVersion":"1.1"}', 'VERSION')
})

test('malformed JSON, UTF-8, and escaped duplicate keys do not reveal the input', () => {
  rejects('{"PRIVATE_MARKER":', 'JSON')
  rejects('{"x":"\\uZZZZPRIVATE_MARKER"}', 'JSON')
  rejects('{"\\uZZZZPRIVATE_MARKER":1}', 'JSON')
  rejects(Uint8Array.of(0xc3, 0x28), 'UTF8')
  rejects('{"x":{"k":1,"\\u006b":"PRIVATE_MARKER"}}', 'DUPLICATE_KEY')
  rejects('{"PRIVATE_MARKER":1,"PRIVATE_MARKER":1}', 'DUPLICATE_KEY')
  assert.doesNotThrow(() => parse({ ...spdx, a: { x: '"key":[{\\' }, b: { x: 2 } }))
})

test('checks the byte limit even for multibyte strings', () => {
  assert.doesNotThrow(() => parseInput(JSON.stringify(spdx).padEnd(MAX_BYTES)))
  rejects('한'.repeat(Math.floor(MAX_BYTES / 3) + 1), 'SIZE')
  rejects(new Uint8Array(MAX_BYTES + 1), 'SIZE')
})

test('bounded JSON depth and structural work before decoding the whole object', () => {
  const nested = (n: number) => '{"spdxVersion":"SPDX-2.3","ext":' + '['.repeat(n) + ']'.repeat(n) + '}'
  assert.doesNotThrow(() => parseInput(nested(63)))
  rejects(nested(64), 'DEPTH')
  rejects('[' + '0,'.repeat(1_000_000) + '0]', 'COMPLEXITY')
})

test('counts top-level and nested components, including those in the product', () => {
  const components = Array(9_999).fill({})
  const doc = { ...cdx, metadata: { component: { components: [{ components }] } } }
  assert.doesNotThrow(() => parse(doc))
  rejects(JSON.stringify({ ...doc, components: [{}] }), 'COMPONENTS')
  rejects(JSON.stringify({ ...spdx, packages: Array(10_001).fill({}) }), 'COMPONENTS')
})

test('relationship limits cover both edge arrays and relationship objects', () => {
  const row = { ref: 'r', dependsOn: Array(50_000).fill('a') }
  assert.doesNotThrow(() => parse({ ...cdx, dependencies: [row] }))
  rejects(JSON.stringify({ ...cdx, dependencies: [{ ...row, provides: ['b'] }] }), 'RELATIONS')
  rejects(JSON.stringify({ ...spdx, relationships: Array(50_001).fill({}) }), 'RELATIONS')
})

test('wrong container types fail closed, incomplete objects can still be evaluated', () => {
  for (const value of [
    { ...spdx, packages: [null] }, { ...spdx, relationships: {} },
    { ...spdx, creationInfo: { creators: [null] } }, { ...cdx, metadata: { component: [] } },
    { ...cdx, components: [{ components: [{ components: null }] }] },
    { ...cdx, services: [{ services: ['x'] }] }, { ...cdx, dependencies: [{ dependsOn: 'all' }] },
  ]) rejects(JSON.stringify(value), 'STRUCTURE')
  assert.doesNotThrow(() => parse({ ...cdx, components: [{}] }))
})

test('embedded credentials block while internal hosts warn, without a password/email double hit', () => {
  const flags = inspectPrivacy({ components: [{ description: 'see https://test:PRIVATE_MARKER@pkg.internal:8999/a' }] })
  assert.deepEqual(flags.map(f => [f.id, f.level, f.location]), [
    ['SHR-01', 'block', '/components/0/description'], ['SHR-02', 'warn', '/components/0/description'],
  ])
  assert(!JSON.stringify(flags).includes('PRIVATE_MARKER'))
  const triple = inspectPrivacy({ description: 'https://name:pwd@office.local/ and person+test@example.org' })
  assert.deepEqual(triple.map(f => f.id).sort(), ['SHR-01', 'SHR-02', 'SHR-03'])
  const url = inspectPrivacy({ url: 'https://user:password@192.168.0.1/dir' })
  assert.deepEqual(url.map(f => f.id).sort(), ['SHR-01', 'SHR-02'])
  assert.equal(inspectPrivacy({ purl: 'pkg:npm/foo@next.release?url=https://example.local/' })[0]?.id, 'SHR-02')
})

test('credentials block without a user name, as a token, and in percent-encoded purl qualifiers', () => {
  const token = 'ghp_' + 'a1B2c3'.repeat(6)
  const secret = 'git+https://name:PRIVATE_MARKER@example.org/lib.git'
  for (const url of [
    'pkg:npm/lib@1.0.0?vcs_url=' + encodeURIComponent(secret),
    'pkg:npm/lib@1.0.0?download_url=' + encodeURIComponent('https://git@example.org/a') + '&vcs_url=' + encodeURIComponent(secret),
    'pkg:npm/lib@1.0.0?vcs_url=git+https://name:PRIVATE_MARKER%40example.org/lib.git',
    'pkg:npm/lib@' + encodeURIComponent(secret), 'pkg:npm/lib@' + encodeURIComponent(secret).replace(/%3A/g, ':') + '?type=git',
    'redis://:PRIVATE_MARKER@cache.example.org:6379/0', 'https://' + token + '@example.org/lib.git',
    'https://' + token + ':@example.org/lib.git', 'https://name:PRIVATE%2FMARKER@example.org/lib.git',
    'https://name:PRIVATE&MARKER@example.org/?q=%20', 'BASE_https://name:PRIVATE_MARKER@example.org/',
    'https://example.org,https://name:PRIVATE_MARKER@example.org/',
  ]) assert.deepEqual(inspectPrivacy({ url }).map(f => [f.id, f.level]), [['SHR-01', 'block']])
})

test('credentials block with raw special characters, in connection strings and as bare tokens', () => {
  const secret = 'PRIVATE_MARKER'
  const token = 'ghp_' + 'a1B2c3'.repeat(6)
  const long = 'a1b2c3d4e5f6a7b8c9d0'
  for (const url of [
    'http://DOMAIN\\name:' + secret + '@proxy.example.org:8080', 'postgres://name:p#' + secret + '@db.example.org:5432/app',
    'postgres://name:p/' + secret + '@db.example.org/app', 'mongodb://name:p?' + secret + '@db.example.org/app',
    'postgres://name:p/' + secret + '@db:5432/app', 'jdbc:oracle:thin:name/' + secret + '@db.example.org:1521:ORCL',
    'jdbc:oracle:thin:name/' + secret + '@//db.example.org:1521/app', 'jdbc:mysql://db.example.org/app?user=name&password=' + secret,
    'jdbc:sqlserver://db.example.org;user=name;password=' + secret, 'https://example.org/lib.tgz?access_token=' + token,
    'https://example.org/lib.zip?sv=2026-01-01&sig=' + long + '%3D', 'https://example.org/lib?X-Amz-Signature=' + long,
    'pkg:npm/lib@1.0.0?repository_url=https://example.org&vcs_url=git%2Bhttps%3A%2F%2Fname%3A' + secret + '@example.org/lib.git',
    'pkg:npm/lib@1.0.0?download_url=' + encodeURIComponent('https://example.org/?next=' +
      encodeURIComponent('https://name:' + secret + '@example.org/')),
    'GITHUB_TOKEN=' + token, 'pkg:npm/lib@' + token, 'AKIA' + 'A1B2C3D4E5F6G7H8', '-----BEGIN OPENSSH PRIVATE KEY-----',
    encodeURIComponent('-----BEGIN PRIVATE KEY-----'),
  ]) assert.deepEqual(inspectPrivacy({ url }).map(f => [f.id, f.level]), [['SHR-01', 'block']], url)
})

test('connection strings block with spaces, with the password first and as separate pairs', () => {
  const secret = 'PRIVATE_MARKER7'
  const long = 'a1b2c3d4e5f6a7b8c9d0'
  for (const value of [
    'Server=db.example.org; User Id=app; Password=' + secret + ';', 'Server=db.example.org;User Id=app;Password = ' + secret,
    'Password=' + secret + ';Server=db.example.org;User Id=app', 'Driver={ODBC}; Server=db.example.org; Uid=app; Pwd=' + secret,
    'Data Source=app.accdb;Jet OLEDB:Database Password=' + secret, 'Server=db.example.org;\n  Password=' + secret,
    'host=db.example.org port=5432 user=app password=' + secret + ' dbname=app', "host=db user='a b' password='" + secret + "'",
    'password=' + secret + ' host=db.example.org', 'host = db user = app password = ' + secret, 'cache.example.org:6380,password=' + secret + ',ssl=True',
    'Server=db; Password=pass#1;', 'Server=db; Password=,a&b;', 'user=app password={a9!x host=db',
    'PlainLoginModule required username="app" password="' + secret + '";', 'DB_PASSWORD=' + secret, 'DB_PASSWORD=\\"' + secret + '\\"',
    'jdbc:postgresql://db.example.org/app?user=app&sslpassword=' + secret,
    'pkg:generic/lib@1.0.0?note=' + encodeURIComponent('Server=db.example.org; Password=' + secret),
    'https://example.org/?accessToken=' + long, 'https://example.org/#access_token=' + long,
    'Endpoint=https://example.org; Client Secret=' + long, 'clientId="app" clientSecret="' + long + '"',
  ]) assert.deepEqual(inspectPrivacy({ value }).map(f => [f.id, f.level]), [['SHR-01', 'block']], value)
})

test('percent-encoded passwords block whichever letter they start with', () => {
  for (const password of ['가나다123', 'étoile-42', '密码-42', 'пароль42', '%가나다']) {
    const value = encodeURIComponent(password)
    for (const url of [
      'https://example.org/?password=' + value, 'jdbc:postgresql://db.example.org/app?user=app&password=' + value,
      'jdbc:oracle:thin:app/' + value + '@db.example.org:1521:ORCL', 'https://app:' + value + '#1@db.example.org/app',
      'Server=db.example.org; Password=' + value,
    ]) assert.deepEqual(inspectPrivacy({ url }).map(f => f.id), ['SHR-01'], url)
  }
  for (const value of ['%DB_PASS%', '%PASSWORD%', '%25PASSWORD%25', '%EA_PASS%']) {
    assert.deepEqual(inspectPrivacy({ value: 'https://example.org/?password=' + value }), [], value)
  }
})

test('every token kind of the listed services and every private key header blocks', () => {
  const id = (length: number) => 'a1B2c3D4e5F6'.repeat(8).slice(0, length)
  const jwt = 'eyJhbGciOiJSUzI1NiJ9.eyJpc3MiOiJleGFtcGxlIn0.' + id(43)
  for (const token of [
    'ghp_' + id(36), 'gho_' + id(36), 'ghu_' + id(36), 'ghs_' + id(36), 'ghr_' + id(76), 'ghs_1234567_' + jwt, 'ghs_' + jwt,
    'github_pat_' + id(22) + '_' + id(59),
    ...['glpat', 'gloas', 'gldt', 'glrt', 'glrtr', 'gljsrt', 'glptt', 'glft', 'glimt', 'glagent', 'glwt', 'glsoat', 'glffct', 'glhcat']
      .map(prefix => prefix + '-' + id(20)), 'glcbt-64_' + id(20), 'glrt-t1_' + id(20),
    'npm_' + id(36), 'pypi-AgEIcHlwaS5vcmc' + id(40), 'pypi-AgENdGVzdC5weXBpLm9yZw' + id(40), 'dckr_pat_' + id(27), 'dckr_oat_' + id(27),
    'xoxb-123456789012-123456789012-' + id(24), 'xoxe.xoxp-1-' + id(40), 'xoxe-1-' + id(40), 'xwfp-123456789012-' + id(24),
    'xapp-1-A0123456789-1234567890123-' + id(64), 'xoxe.xapp-1-' + id(40), 'AKIA' + 'A1B2C3D4E5F6G7H8', 'ASIA' + 'A1B2C3D4E5F6G7H8',
    '-----BEGIN RSA PRIVATE KEY-----', '-----BEGIN ENCRYPTED PRIVATE KEY-----', '-----BEGIN PGP PRIVATE KEY BLOCK-----',
    '---- BEGIN SSH2 ENCRYPTED PRIVATE KEY ----', 'PuTTY-User-Key-File-3: ssh-ed25519',
  ]) for (const value of [token, 'used ' + token + ' for checkout', encodeURIComponent(token)]) {
    assert.deepEqual(inspectPrivacy({ value }).map(f => [f.id, f.level]), [['SHR-01', 'block']], value)
  }
})

test('a raw special character in the password blocks also in first place or when a short host name follows', () => {
  const secret = 'PRIVATE_MARKER'
  for (const url of ['https://app:/' + secret + '@db.example.org/app', 'mysql://app:/' + secret + '@db.example.org/app',
    'postgres://app:p#' + secret + '@db', 'redis://:p/' + secret + '@localhost', 'mongodb+srv://app:p?a@' + secret + '@db',
    'amqps://app:p/' + secret + '@[::1]']) {
    assert.deepEqual(inspectPrivacy({ url }).map(f => f.id), ['SHR-01'], url)
  }
  for (const url of ['postgres://db:5432/app?contact=@team', 'mysql://db.example.org/app@replica', 'redis://cache:6379/0#a@b',
    'mqtt://broker:topic/@', 'amqp://queue:orders/a,https://name@server', 'file://C:/repo/node_modules/@scope/lib/index.js']) {
    assert.deepEqual(inspectPrivacy({ url }), [], url)
  }
})

test('ports, image digests, Git references, templates and masked values are not credentials', () => {
  const digest = 'sha256:' + 'a1'.repeat(32)
  for (const url of [
    'https://example.org:8443/@scope/lib', 'https://example.org:443?mirror=@scope', 'http://[::1]:8080/@scope/lib',
    'git+ssh://example.org:org/lib.git@v1.0.0', 'git+ssh://example.org:org/lib@v1.0.0', 'ssh://git@example.org:org/lib.git',
    'docker://alpine:3.20@' + digest, 'docker://alpine:latest@' + digest, 'pkg:oci/alpine@' + encodeURIComponent(digest),
    'jdbc:oracle:thin:@//db.example.org:1521/app', 'jdbc:oracle:thin:${user}/${secret}@db',
    'https://example.org/?password=<password>', 'https://example.org/?password=%7Bpassword%7D', 'jdbc:sqlserver://db;password=****',
    'https://example.org/badge.svg?token=ABC123XYZ9', 'https://example.org/?token=YOUR_ACCESS_TOKEN_12', 'npm_config_registry',
    '-----BEGIN CERTIFICATE-----', '-----BEGIN PUBLIC KEY-----',
  ]) assert.deepEqual(inspectPrivacy({ url }), [], url)
})

test('variables, code, assembly names and package names are not credentials', () => {
  for (const value of [
    'DB_PASSWORD=$DB_PASSWORD', 'DB_PASSWORD="$db_password"', 'DB_PASSWORD=${{ secrets.DB_PASSWORD }}', 'DB_PASSWORD=\\"${DB_PASSWORD}\\"',
    'PASSWORD=$(openssl rand -hex 16)', 'PASSWORD=ci-$(date +%s)', '$env:PASSWORD', 'PASSWORD=$env:PASSWORD', 'x=1 -password=env://ADMIN_PW',
    'DB_PASSWORD=/run/secrets/db_password', 'host=$HOST user=$USER password=$1', 'user=%s password=%s', 'user=%(user)s password=%(password)s',
    'Server=db; Password=***;', 'Server=db; Password=<password>;', 'Server=db; Password={password};', 'Server=db; Password=%PASSWORD%;',
    'Server=db; Password=your_password;', 'Server=db; Password=;Database=app', 'cache:6380,password=,ssl=True', 'cache:6380,password=xxxx,ssl=True',
    'user=app password= dbname=app', "user=app password='' dbname=app", 'password=null', 'password=', 'https://example.org/?user=app&amp;password=&amp;host=db',
    'UPDATE users SET name=?, password=? WHERE id=?', 'UPDATE users SET name=:name, password=:password', 'name=@name, password=@password',
    'if (a == b && password == "x")', '; string password = passwordBox.Password;', '; options.Password = Configuration["db"];',
    'PWD=/work/app', 'HOME=/root PWD=/work OLDPWD=/work/app', 'PWD=C:\\work\\app', 'password must have 8 characters, see /docs?topic=password',
    'System.Data, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b77a5c561934e089', 'name=lib;PublicKeyToken=b77a5c561934e089',
    'passwd=1:4.13+dfsg1-4ubuntu3.2', 'base-passwd=3.6.3build1', 'zxcvbn-password==1.2.3', 'x=1 example-token=1.2.3=py39h06a4308_0',
    'accessToken=ask-the-platform-team',
    'next token = the value from the last page', 'xapp-symbolic-icons-common', 'glrt-detection-algorithms-for-radar', 'glft-something',
    'ghs_hazard_statement_codes_and_pictograms_2026', '-----BEGIN PGP PUBLIC KEY BLOCK-----', '---- BEGIN SSH2 PUBLIC KEY ----',
  ]) assert.deepEqual(inspectPrivacy({ value }), [], value)
})

test('plain user names and Git remotes are not credentials or mailboxes, also when encoded', () => {
  for (const url of [
    'https://name@example.org/lib.git', 'https://name:@example.org/lib.git',
    'https://build-server-for-production@example.org/lib.git',
    'pkg:npm/lib@1.0.0?vcs_url=' + encodeURIComponent('git+ssh://git@example.org/lib.git'),
    'pkg:npm/lib@1.0.0?vcs_url=' + encodeURIComponent('git@example.org:org/lib.git'),
  ]) assert.deepEqual(inspectPrivacy({ url }), [])
  for (const url of ['https://example.org/?contact=person%40example.org', 'https%3A%2F%2Fexample.org,person@example.org']) {
    assert.deepEqual(inspectPrivacy({ url }).map(f => f.id), ['SHR-03'])
  }
})

test('home paths, RFC1918 addresses and local hostnames are classified once per rule per string', () => {
  const paths = ['C:\\Users\\example\\Desktop', 'D:/Users/example/dev', '/home/example/dir', 'file:///Users/me/sample',
    'C:\\\\Users\\\\example\\\\dev', '/mnt/c/Users/example/dev', '/c/Users/example/dev',
    'pkg:generic/lib@1.0.0?download_url=' + encodeURIComponent('file:///home/example/lib.tgz'),
    'pkg:npm/lib@' + encodeURIComponent('/home/example/lib'), 'pkg:npm/lib@' + encodeURIComponent('C:\\Users\\example\\lib')]
  const hosts = ['10.0.0.1', '172.16.0.1', '172.31.0.1:99', '192.168.0.1', 'example.LOCAL', 'https://pkg.internal',
    'pkg:golang/git.example.internal/team/lib@v1.0.0', 'pkg:golang/10.1.2.3/team/lib@v1.0.0',
    'pkg:generic/lib@1.0.0?download_url=' + encodeURIComponent('http://10.1.2.3/lib.tgz')]
  for (const path of paths) assert.equal(inspectPrivacy({ name: path })[0]?.reason, 'home_path')
  for (const host of hosts) assert.equal(inspectPrivacy({ name: host })[0]?.reason, 'private_host')
  assert.equal(inspectPrivacy({ description: hosts.join(' ') + ' /home/user' }).length, 1)
  assert.equal(inspectPrivacy({ description: 'a@example.org b@example.org' }).length, 1)
})

test('does not promote package versions, local-like public domains, or public URLs to warnings', () => {
  const doc = {
    version: '10.3.4.5', versionInfo: '192.168.1.3',
    references: ['pkg:npm/foo@10.0.0.1', 'pkg:npm/%40scope/library@1.2.3',
      'pkg:npm/foo@next.release', 'git@github.com:org/project',
      'https://example.org/users/jane', 'http://service.internal.example.org/',
      'https://sites.localhost.net', 'git+ssh://git@example.org/project',
      '1.2.3', '172.32.0.1', '10.999.1.1', '192.168.0', '8.8.8.8'],
  }
  assert.deepEqual(inspectPrivacy(doc), [])
})

test('arbitrary keys, numeric object keys and values are never emitted in report paths', () => {
  const flags = inspectPrivacy({
    metadata: { PRIVATE_MARKER: [{ email: 'PRIVATE_MARKER@example.org' }], '123': '/home/PRIVATE_MARKER' },
    ['other/email']: 'PRIVATE_MARKER@sample.org',
    properties: [{ value: 'PRIVATE_MARKER@sample.org' }],
  })
  assert.deepEqual(flags.map(f => f.location).sort(), ['', '/metadata', '/metadata', '/properties/0/value'])
  assert(!JSON.stringify(flags).includes('PRIVATE_MARKER'))
  assert.equal(safeLocation('/components/0/PRIVATE_MARKER/url'), '/components/0')
  assert.equal(safeLocation('/metadata/../../name'), '/metadata')
  assert.equal(safeLocation('untrusted'), '')
})

test('SPDX copyright contacts are reviewable at their exact field without printing the address', () => {
  const flags = inspectPrivacy({ packages: [{ copyrightText: 'Copyright demo-person@example.com' }] })
  assert.equal(flags.length, 1)
  assert.equal(flags[0]?.level, 'warn')
  assert.equal(safeLocation(flags[0]!.location), '/packages/0/copyrightText')
  assert(!JSON.stringify(flags).includes('demo-person'))
})

test('bounds alert volume and processes long single strings without leaking them', () => {
  assert.throws(() => inspectPrivacy({ data: Array(50_001).fill('a@example.org') }), InputError)
  assert.deepEqual(inspectPrivacy({ description: 'x'.repeat(250_000) + '@1.2.3' }), [])
})
