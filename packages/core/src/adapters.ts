import { type Doc, type Flag } from './types.ts'

export type Entry = { data: Doc; path: string }
export type Inventory = {
  products: Entry[]
  components: Entry[]
  relations: Flag[]
}

export function object(value: unknown): value is Doc {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function entries(values: Doc[] = [], parent: string): Entry[] {
  return values.map((data, index) => ({ data, path: parent + '/' + index }))
}

// Only structural paths leave the engine. IDs themselves can contain private URLs.
class References {
  readonly ids = new Set<string>()
  readonly flags: Flag[] = []

  report(location: string, reason: Flag['reason']) {
    const uncertain = reason === 'field_uncertain'
    this.flags.push({
      id: 'REL-01', owner: 'build', reason, location,
      state: uncertain ? 'unknown' : 'invalid', level: uncertain ? 'warn' : 'block',
    })
  }

  define(id: unknown, path: string, optional = false) {
    if (optional && id === undefined) return
    if (typeof id !== 'string' || !id.trim()) this.report(path, 'malformed')
    else if (this.ids.has(id)) this.report(path, 'id_collision')
    else this.ids.add(id)
  }

  // A row can reference many targets. Report just one issue, preferring a
  // definite local error over an opaque reference to a different document.
  check(values: unknown[], path: string, external: RegExp) {
    let uncertain = false
    for (const value of values) {
      if (typeof value !== 'string' || !value.trim()) return this.report(path, 'malformed')
      if (this.ids.has(value)) continue
      if (external.test(value)) uncertain = true
      else return this.report(path, 'unresolved_local_ref')
    }
    if (uncertain) this.report(path, 'field_uncertain')
  }
}

export function spdxInventory(doc: Doc): Inventory {
  const refs = new References()
  const packages = entries(doc.packages, '/packages')
  const docId = doc.SPDXID ?? 'SPDXRef-DOCUMENT'
  refs.define(docId, '/SPDXID')
  for (const { data, path } of packages) {
    refs.define(data.SPDXID, path + '/SPDXID')
  }
  for (const [index, file] of (doc.files ?? []).entries()) {
    refs.define(file.SPDXID, '/files/' + index + '/SPDXID')
  }
  // The public output vocabulary deliberately excludes snippet paths.
  for (const snippet of doc.snippets ?? []) refs.define(snippet.SPDXID, '')
  const described = new Set<string>()
  const outside = /^(?:DocumentRef-|NONE$|NOASSERTION$)/
  for (const [index, id] of (doc.documentDescribes ?? []).entries()) {
    refs.check([id], '/documentDescribes/' + index, outside)
    described.add(id)
  }
  for (const { data, path } of entries(doc.relationships, '/relationships')) {
    const { spdxElementId: left, relatedSpdxElement: right, relationshipType: type } = data
    // Both ends are checked symmetrically, including DEPENDENCY_OF and DEPENDS_ON.
    refs.check([left, right], path, outside)
    if (left === docId && type === 'DESCRIBES') described.add(right)
    if (right === docId && type === 'DESCRIBED_BY') described.add(left)
  }
  const products = packages.filter(({ data }) =>
    typeof data.SPDXID === 'string' && data.SPDXID.trim() && described.has(data.SPDXID))
  // Multiple described packages do not identify a unique root.
  const components = products.length === 1 ? packages.filter(item => item !== products[0]) : packages
  return { products, components, relations: refs.flags }
}

export function cdxInventory(doc: Doc): Inventory {
  const refs = new References()
  const root = doc.metadata?.component
  const products = root ? [{ data: root, path: '/metadata/component' }] : []
  const components = entries(doc.components, '/components')
  if (root) components.push(...entries(root.components, '/metadata/component/components'))
  // Traverse containment only. Dependency cycles must not duplicate packages.
  for (let i = 0; i < components.length; i++) {
    const { data, path } = components[i]!
    components.push(...entries(data.components, path + '/components'))
  }
  for (const { data, path } of [...products, ...components]) {
    refs.define(data['bom-ref'], path + '/bom-ref', true)
  }
  // Services and tool components can be dependency targets, not shipped libraries.
  function indexServices(values: Doc[] = [], parent: string) {
    for (const [index, service] of values.entries()) {
      const path = parent + '/' + index
      refs.define(service['bom-ref'], path + '/bom-ref', true)
      indexServices(service.services, path + '/services')
    }
  }
  indexServices(doc.services, '/services')
  const tools = doc.metadata?.tools
  if (object(tools)) {
    for (const key of ['components', 'services']) {
      if (!Array.isArray(tools[key])) continue
      for (const { data, path } of entries(tools[key], '/metadata/tools/' + key)) {
        if (object(data)) refs.define(data['bom-ref'], path + '/bom-ref', true)
      }
    }
  }
  for (const { data, path } of entries(doc.dependencies, '/dependencies')) {
    refs.check([data.ref, ...(data.dependsOn ?? []), ...(data.provides ?? [])], path, /^urn:cdx:/i)
  }
  return { products, components, relations: refs.flags }
}
