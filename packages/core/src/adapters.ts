import { type Doc, type Flag } from './types.ts'

export type Entry = { data: Doc; path: string }
export type Inventory = {
  products: Entry[]
  components: Entry[]
  relations: Flag[]
  duplicateIds: ReadonlySet<string>
  excludedLockfileCount: number
}

export function object(value: unknown): value is Doc {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function entries(values: Doc[] = [], parent: string): Entry[] {
  return values.map((data, index) => ({ data, path: parent + '/' + index }))
}

// Syft and Trivy add a row for each file in which they found packages: a lock
// file, a manifest, an archive or a compiled binary. The packages, including the
// main module of a binary, have rows of their own that are still checked.
// A filename alone is never enough to exempt an application or a library.
function fileRecord(data: Doc, spdx: boolean): boolean {
  if (typeof data.name !== 'string' || !data.name.trim()) return false
  if (['version', 'versionInfo', 'versionRange', 'purl', 'cpe'].some(k => Object.hasOwn(data, k))) return false
  if (data.isExternal !== undefined && data.isExternal !== false) return false
  if (data.externalRefs !== undefined && (!Array.isArray(data.externalRefs) || data.externalRefs.length)) return false
  if (spdx) {
    if (data.primaryPackagePurpose !== 'APPLICATION' || !Array.isArray(data.annotations)) return false
    const classes = new Set<string>()
    const types = new Set<string>()
    for (const a of data.annotations) {
      if (!object(a) || a.annotationType !== 'OTHER' || typeof a.annotator !== 'string' ||
          !/^Tool: trivy-\d+\.\d+\.\d+$/.test(a.annotator) || typeof a.comment !== 'string') continue
      if (a.comment === 'Class: lang-pkgs') classes.add(a.annotator)
      if (/^Type: \S/.test(a.comment)) types.add(a.annotator)
    }
    return [...classes].some(tool => types.has(tool))
  }
  if (data.type === 'file') {
    if (/(?:^|[\\/])package-lock\.json$/.test(data.name)) return true
    // A scanner identifies a file by its hash alone. Once someone names a supplier
    // or a license for it, the file is a deliverable that also needs a version.
    const declared = ['group', 'supplier', 'manufacturer', 'publisher', 'author', 'authors', 'licenses']
    return Array.isArray(data.hashes) && data.hashes.some(h => object(h) && typeof h.content === 'string' && h.content) &&
      !declared.some(k => Object.hasOwn(data, k))
  }
  if (data.type !== 'application' || !Array.isArray(data.properties)) return false
  const has = (key: string, value: RegExp) => data.properties.some((p: unknown) =>
    object(p) && p.name === 'aquasecurity:trivy:' + key && typeof p.value === 'string' && value.test(p.value))
  return has('Class', /^lang-pkgs$/) && has('Type', /\S/)
}

// Filter after reference validation and traversal. Retain original pointers,
// children and all described packages when a document has several roots.
function inventory(products: Entry[], candidates: Entry[], refs: References, spdx: boolean): Inventory {
  const roots = new Set(products)
  const components = candidates.filter(entry => roots.has(entry) || !fileRecord(entry.data, spdx))
  return { products, components, relations: refs.flags, duplicateIds: refs.duplicateIds,
    excludedLockfileCount: candidates.length - components.length }
}

// Only structural paths leave the engine. IDs themselves can contain private URLs.
class References {
  readonly ids = new Set<string>()
  readonly duplicateIds = new Set<string>()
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
    else if (this.ids.has(id)) {
      this.duplicateIds.add(id)
      this.report(path, 'id_collision')
    }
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
  return inventory(products, components, refs, true)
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
  function indexTree(values: Doc[] = [], parent: string, key = 'services') {
    for (const [index, item] of values.entries()) {
      const path = parent + '/' + index
      refs.define(item['bom-ref'], path + '/bom-ref', true)
      indexTree(item[key], path + '/' + key, key)
    }
  }
  indexTree(doc.services, '/services')
  const tools = doc.metadata?.tools
  if (object(tools)) {
    indexTree(tools.components, '/metadata/tools/components', 'components')
    indexTree(tools.services, '/metadata/tools/services')
  }
  for (const { data, path } of entries(doc.dependencies, '/dependencies')) {
    refs.check([data.ref, ...(data.dependsOn ?? []), ...(data.provides ?? [])], path, /^urn:cdx:/i)
  }
  return inventory(products, components, refs, false)
}
