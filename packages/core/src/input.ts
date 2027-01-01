import { InputError, type Doc, type Format } from './types.ts'

export const MAX_BYTES = 10 * 1024 * 1024
const MAX_DEPTH = 64
const MAX_COMPLEXITY = 1_000_000
const MAX_COMPONENTS = 10_000
const MAX_RELATIONS = 50_000
// A Map compares strictly. An object would also accept the number 1.5.
const CYCLONEDX = new Map<unknown, Format>([['1.5', 'CycloneDX-1.5'], ['1.6', 'CycloneDX-1.6'], ['1.7', 'CycloneDX-1.7']])

function decode(input: string | Uint8Array): string {
  if (typeof input === 'string') {
    // UTF-16 code units are a lower bound for the byte length, including pairs.
    if (input.length > MAX_BYTES || new TextEncoder().encode(input).length > MAX_BYTES) {
      throw new InputError('SIZE')
    }
    return input.startsWith('\uFEFF') ? input.slice(1) : input
  }
  if (input.byteLength > MAX_BYTES) throw new InputError('SIZE')
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(input)
  } catch {
    throw new InputError('UTF8')
  }
}

// JSON.parse discards earlier duplicate keys, even when a name was escaped.
// Check depth and structural work before allocating the parsed document.
function preflight(text: string): void {
  const stack: Array<Set<string> | null> = []
  let work = 0
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"') {
      const start = i
      let escaped = false
      while (++i < text.length && text[i] !== '"') {
        if (text[i] === '\\') {
          escaped = true
          i++
        }
      }
      if (i >= text.length) throw new InputError('JSON')
      const keys = stack[stack.length - 1]
      if (!keys) continue
      let next = i + 1
      while (next < text.length && /[ \t\r\n]/.test(text[next])) next++
      if (text[next] !== ':') continue
      const key = escaped ? JSON.parse(text.slice(start, i + 1)) : text.slice(start + 1, i)
      if (keys.has(key)) throw new InputError('DUPLICATE_KEY')
      keys.add(key)
    } else if (c === '[' || c === '{') {
      if (stack.length >= MAX_DEPTH) throw new InputError('DEPTH')
      if (++work > MAX_COMPLEXITY) throw new InputError('COMPLEXITY')
      stack.push(c === '{' ? new Set<string>() : null)
    } else if (c === ']' || c === '}') {
      if (!stack.length || (stack.pop() === null) !== (c === ']')) throw new InputError('JSON')
    } else if (c === ',' && ++work > MAX_COMPLEXITY) {
      throw new InputError('COMPLEXITY')
    }
  }
}

function object(value: unknown): asserts value is Doc {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new InputError('STRUCTURE')
}

function list(value: unknown): unknown[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new InputError('STRUCTURE')
  return value
}

function records(value: unknown): Doc[] {
  const entries = list(value)
  for (const entry of entries) object(entry)
  return entries as Doc[]
}

function strings(value: unknown): string[] {
  const entries = list(value)
  for (const entry of entries) {
    if (typeof entry !== 'string') throw new InputError('STRUCTURE')
  }
  return entries as string[]
}

function checkSpdx(doc: Doc): void {
  if (records(doc.packages).length > MAX_COMPONENTS) throw new InputError('COMPONENTS')
  if (records(doc.relationships).length > MAX_RELATIONS ||
      strings(doc.documentDescribes).length > MAX_RELATIONS) throw new InputError('RELATIONS')
  records(doc.files)
  records(doc.snippets)
  if (doc.creationInfo !== undefined) {
    object(doc.creationInfo)
    strings(doc.creationInfo.creators)
  }
}

function checkCyclone(doc: Doc): void {
  let componentCount = 0
  function components(parent: Doc): void {
    const children = records(parent.components)
    componentCount += children.length
    if (componentCount > MAX_COMPONENTS) throw new InputError('COMPONENTS')
    for (const child of children) components(child)
  }
  function services(parent: Doc): void {
    for (const service of records(parent.services)) services(service)
  }
  components(doc)
  services(doc)
  if (doc.metadata !== undefined) {
    object(doc.metadata)
    const { component, tools } = doc.metadata
    if (component !== undefined) {
      object(component)
      components(component)
    }
    if (tools !== undefined) {
      if (Array.isArray(tools)) records(tools)
      else {
        object(tools)
        components(tools)
        services(tools)
      }
    }
  }
  const dependencies = records(doc.dependencies)
  if (dependencies.length > MAX_RELATIONS) throw new InputError('RELATIONS')
  let edges = 0
  for (const dependency of dependencies) {
    edges += strings(dependency.dependsOn).length + strings(dependency.provides).length
    if (edges > MAX_RELATIONS) throw new InputError('RELATIONS')
  }
}

export function parseInput(input: string | Uint8Array): { doc: Doc; format: Format } {
  const text = decode(input)
  let raw: unknown
  try {
    preflight(text)
    raw = JSON.parse(text)
  } catch (error) {
    // JSON.parse errors may contain fragments of the original SBOM.
    if (error instanceof InputError) throw error
    throw new InputError('JSON')
  }
  object(raw)
  if (raw.sbom_url !== undefined && raw.sbom === undefined) throw new InputError('NOT_READY')
  let doc = raw
  if (raw.sbom !== undefined) {
    if (Object.keys(raw).length !== 1 || !raw.sbom || typeof raw.sbom !== 'object' ||
        Array.isArray(raw.sbom) || raw.sbom.spdxVersion === undefined || raw.sbom.sbom !== undefined) {
      throw new InputError('WRAPPER')
    }
    doc = raw.sbom
  }
  if (doc.spdxVersion !== undefined && doc.bomFormat !== undefined) throw new InputError('FORMAT')
  if (doc.spdxVersion !== undefined) {
    if (doc.spdxVersion !== 'SPDX-2.3') throw new InputError('VERSION')
    checkSpdx(doc)
    return { doc, format: 'SPDX-2.3' }
  }
  if (doc.bomFormat === 'CycloneDX') {
    const format = CYCLONEDX.get(doc.specVersion)
    if (!format) throw new InputError('VERSION')
    checkCyclone(doc)
    return { doc, format }
  }
  throw new InputError('FORMAT')
}
