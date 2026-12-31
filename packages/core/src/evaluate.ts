import { cdxInventory, spdxInventory } from './adapters.ts'
import { checksum, identifier, identity, license, missing, provenance, supplier, unclear } from './fields.ts'
import type { Doc, Format, Profile, Flag } from './types.ts'

type Observation = Pick<Flag, 'state' | 'reason' | 'location'>

// Keep a factual observation separate from the consequences for this recipient.
function level(profile: Profile, id: Flag['id'], state: Flag['state']): Flag['level'] {
  if (state === 'unknown' || state === 'manual') return 'warn'
  if (id === 'CMP-01') return 'block'
  if (profile === 'skt-example' && ['DOC-01', 'DOC-02', 'CMP-02'].includes(id)) return 'block'
  if (profile === 'skai-2026' && ['CMP-03', 'CMP-04'].includes(id)) return 'block'
  return 'warn'
}

export function evaluate(doc: Doc, format: Format, profile: Profile) {
  const spdx = format === 'SPDX-2.3'
  const { products, components, relations, excludedLockfileCount } = spdx ? spdxInventory(doc) : cdxInventory(doc)
  const flags: Flag[] = relations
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

  for (const component of components) {
    emit('CMP-01', 'build', identity(component, format))
    const purl = identifier(component, spdx)
    if (profile === 'skt-example' && purl?.state === 'missing') {
      emit('CMP-02', 'supplier', { state: 'manual', reason: 'purl_exception', location: purl.location })
    } else emit('CMP-02', 'build', purl)
    emit('CMP-03', 'legal', license(component, spdx))
    emit('CMP-04', 'supplier', supplier(component, spdx))
    emit('CMP-05', 'build', checksum(component, spdx))
    if (profile === 'skai-2026') {
      emit('EVD-02', 'supplier', { state: 'manual', reason: 'eol_evidence', location: component.path })
    }
  }

  return { productCount: products.length, componentCount: components.length, excludedLockfileCount, flags }
}
