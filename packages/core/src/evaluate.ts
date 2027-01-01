import { cdxInventory, spdxInventory } from './adapters.ts'
import { author, context, dependencyEvidence, identification, producer, revision, signature } from './cisa.ts'
import { checksum, identifier, identity, license, missing, provenance, supplier, unclear } from './fields.ts'
import type { Doc, Format, Profile, Flag, Observation } from './types.ts'

// Keep a factual observation separate from the consequences for this recipient.
function level(profile: Profile, id: Flag['id'], state: Flag['state']): Flag['level'] {
  if (state === 'unknown' || state === 'manual') return 'warn'
  if (id === 'CMP-01') return 'block'
  if (profile === 'skt-example' && ['DOC-01', 'DOC-02', 'CMP-02'].includes(id)) return 'block'
  if (profile === 'skai-2026' && ['CMP-03', 'CMP-04'].includes(id)) return 'block'
  return 'warn'
}

export function inventoryFor(doc: Doc, format: Format) {
  return format === 'SPDX-2.3' ? spdxInventory(doc) : cdxInventory(doc)
}

export function evaluate(doc: Doc, format: Format, profile: Profile, inventory = inventoryFor(doc, format)) {
  const spdx = format === 'SPDX-2.3'
  const cisa = profile === 'cisa-2026'
  const { products, components, relations, excludedLockfileCount } = inventory
  const flags = relations.slice()
  function emit(id: Flag['id'], owner: Flag['owner'], issue?: Observation) {
    if (!issue) return
    flags.push({ id, owner, ...issue, level: level(profile, id, issue.state) })
  }

  const product = products.length === 1 ? identity(products[0]!, format, true) :
    spdx ? unclear('/packages') : missing('/metadata/component')
  emit('DOC-01', 'release', product)
  emit('DOC-02', 'build', provenance(doc, spdx))
  // A single SBOM cannot prove what is in the delivered binary.
  emit('EVD-01', 'release', { state: 'manual', reason: 'release_evidence', location: '' })
  // An empty list can be true, but it is also what a failed collection looks like.
  if (!components.length) emit('EVD-01', 'build', missing(spdx ? '/packages' : '/components'))

  if (cisa) {
    emit('DOC-03', 'release', author(doc, format))
    emit('DOC-04', 'build', context(doc, spdx))
    emit('DOC-05', 'release', revision(doc, spdx))
    emit('DOC-06', 'security', signature(doc, spdx))
    emit('REL-02', 'build', dependencyEvidence(doc, spdx, inventory))
  }

  // Only a unique root is outside components. CISA's component data also
  // covers that target, but its name and version are already handled by DOC-01.
  const target = cisa && products.length === 1 ? products[0] : undefined
  for (const component of target ? [target, ...components] : components) {
    if (component !== target) emit('CMP-01', 'build', identity(component, format))
    if (cisa) {
      emit('CMP-06', 'supplier', producer(component, format, component === target ? doc.metadata?.manufacture : undefined))
      emit('CMP-07', 'build', identification(component, spdx))
    } else {
      const purl = identifier(component, spdx)
      if (profile === 'skt-example' && purl?.state === 'missing') {
        emit('CMP-02', 'supplier', { state: 'manual', reason: 'purl_exception', location: purl.location })
      } else emit('CMP-02', 'build', purl)
      emit('CMP-04', 'supplier', supplier(component, spdx))
    }
    emit('CMP-03', 'legal', license(component, spdx))
    emit('CMP-05', 'build', checksum(component, spdx))
    if (profile === 'skai-2026') {
      emit('EVD-02', 'supplier', { state: 'manual', reason: 'eol_evidence', location: component.path })
    }
  }

  return { productCount: products.length, componentCount: components.length, excludedLockfileCount, flags }
}
